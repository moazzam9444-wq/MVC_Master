using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace KicksMvc.Services.Bookings;

public sealed class BookingRuleException(string message, bool conflict = false) : Exception(message)
{
    public bool Conflict { get; } = conflict;
}

public sealed class BookingService(KicksDbContext db, FieldService fields, IDataProtectionProvider protection, TimeProvider clock, PaymentReservations payments, CliqDemoSettings? demo = null, IConfiguration? config = null, JopaccSettings? jopacc = null)
{
    private readonly IDataProtector quotes = protection.CreateProtector("Kicks.BookingQuote.v2");
    private readonly IDataProtector versions = protection.CreateProtector("Kicks.BookingVersion.v1");
    private DateTimeOffset Now => clock.GetUtcNow();
    // Fair-use limits: one player cannot hold the catalogue. Challenge bookings follow their own rules and are not counted.
    public const int MaxDaysAhead = 60, MaxUnpaidHolds = 3, MaxUpcoming = 6;
    // Defaults above; Bookings:MaxUnpaidHolds / Bookings:MaxUpcoming can raise them (used by load-style tests).
    int UnpaidLimit => config?.GetValue("Bookings:MaxUnpaidHolds", MaxUnpaidHolds) ?? MaxUnpaidHolds;
    int UpcomingLimit => config?.GetValue("Bookings:MaxUpcoming", MaxUpcoming) ?? MaxUpcoming;
    private void WithinWindow(DateOnly date)
    {
        if (date > DateOnly.FromDateTime(Now.ToOffset(TimeSpan.FromHours(3)).DateTime).AddDays(MaxDaysAhead))
            throw new BookingRuleException($"Bookings open up to {MaxDaysAhead} days ahead. Choose an earlier date.");
    }

    private async Task PlayerLimits(int playerId, decimal price)
    {
        var now = Now;
        var upcoming = db.Bookings.Where(b => b.UserId == playerId && b.ChallengeId == null && b.StartsAt > now
            && (b.Status == "Confirmed" || b.Status == "Pending" && b.PaymentDeadline > now));
        if (price > 0 && await upcoming.CountAsync(b => b.Status == "Pending") >= UnpaidLimit)
            throw new BookingRuleException($"You already have {UnpaidLimit} unpaid reservations. Pay for or cancel one before holding another time.");
        if (await upcoming.CountAsync() >= UpcomingLimit)
            throw new BookingRuleException($"You can have up to {UpcomingLimit} upcoming reservations. Cancel one or wait until one is played.");
    }

    private sealed record QuotePayload(int PlayerId, int FieldId, DateTimeOffset Start, int DurationMinutes, decimal Price, int HistoryWatermark, DateTimeOffset ExpiresAt);
    private static DateTimeOffset Start(DateOnly date, int hour) => new(date.ToDateTime(new TimeOnly(hour, 0)), TimeSpan.FromHours(3));
    private static void ValidateSlot(BookingSlotInput input)
    {
        if (input.Date is null || input.Hour is < 13 or > 22 || input.DurationMinutes is not (60 or 120) || input.FieldId < 1
            || input.Hour + input.DurationMinutes / 60 > 23)
            throw new BookingRuleException("Choose a 1- or 2-hour session starting on a full hour from 13:00 and ending by 23:00 (Amman).");
    }

    private static decimal TotalPrice(decimal hourlyPrice, int durationMinutes)
    {
        var hours = durationMinutes / 60m;
        if (durationMinutes is not (60 or 120) || hourlyPrice < 0 || hourlyPrice > 9999999999.99m / hours)
            throw new BookingRuleException("The reservation price is outside the supported range. Contact the field owner.");
        return decimal.Round(hourlyPrice * hours, 2, MidpointRounding.AwayFromZero);
    }

    private async Task<Field> Eligible(int fieldId)
    {
        var field = await fields.PublicFields.AsNoTracking().SingleOrDefaultAsync(f => f.Id == fieldId);
        return field ?? throw new BookingRuleException("This field is unavailable.", true);
    }

    // All booking creation/status changes and Phase 2 field edits/archive serialize on this row.
    private async Task<Field> LockField(int id) => await FieldOccupancy.Lock(db,id) ?? throw new BookingRuleException("This field is unavailable.", true);
    private Task<bool> Occupied(int fieldId, DateTimeOffset start, DateTimeOffset end) => FieldOccupancy.Occupied(db,fieldId,start,end);

    public async Task<AvailabilityResult> AvailabilityAsync(int fieldId, DateOnly date, int durationMinutes = 60)
    {
        ValidateSlot(new() { FieldId = fieldId, Date = date, Hour = 13, DurationMinutes = durationMinutes });
        var field = await Eligible(fieldId);
        if (date < DateOnly.FromDateTime(Now.ToOffset(TimeSpan.FromHours(3)).DateTime)) throw new BookingRuleException("Choose today or a future date.");
        WithinWindow(date);
        // Everything already on the field that day, from 13:00 to 23:00.
        var start = Start(date, 13);
        var end = Start(date, 23);
        var blocks = await FieldOccupancy.Blocks(db, fieldId, start, end);

        // A start hour is free when it is in the future, a paid slot leaves 30 minutes to pay, and nothing overlaps it.
        return new(fieldId, date, durationMinutes, "Amman (UTC+03:00)",
            Enumerable.Range(13, 11 - durationMinutes / 60).Select(hour =>
            {
                var s = Start(date, hour);
                return new BookingSlot(hour, $"{hour:00}:00",
                    s > Now
                    && (field.HourlyPrice == 0 || s >= Now.AddMinutes(30))
                    && !blocks.Any(b => b.StartsAt < s.AddMinutes(durationMinutes) && b.EndsAt > s));
            }).ToArray(),
            TotalPrice(field.HourlyPrice, durationMinutes),
            "JOD");
    }

    public async Task<BookingQuote> QuoteAsync(int playerId, BookingSlotInput input)
    {
        ValidateSlot(input);
        var start = Start(input.Date!.Value, input.Hour);
        if (start <= Now) throw new BookingRuleException("Choose a future date and time.");
        WithinWindow(input.Date!.Value);
        var field = await Eligible(input.FieldId);
        if (await Occupied(field.Id, start, start.AddMinutes(input.DurationMinutes)))
            throw new BookingRuleException("This slot is no longer available. Choose another time.", true);

        // The newest matching booking id so far. CreateAsync uses it to spot a quote that was already used.
        var watermark = await db.Bookings
            .Where(b => b.UserId == playerId && b.FieldId == field.Id && b.StartsAt == start && b.DurationMinutes == input.DurationMinutes)
            .MaxAsync(b => (int?)b.Id) ?? 0;
        var payload = new QuotePayload(playerId, field.Id, start, input.DurationMinutes, TotalPrice(field.HourlyPrice, input.DurationMinutes), watermark, Now.AddMinutes(15));
        return new(field.Id, field.Name, start, start.AddMinutes(input.DurationMinutes), input.DurationMinutes, payload.Price, "JOD", quotes.Protect(JsonSerializer.Serialize(payload)), payload.ExpiresAt);
    }

    public async Task<(BookingDisplay Booking, bool Replay)> CreateAsync(int playerId, string quoteToken)
    {
        QuotePayload payload;
        try
        {
            payload = JsonSerializer.Deserialize<QuotePayload>(quotes.Unprotect(quoteToken)) ?? throw new CryptographicException();
        }
        catch (Exception error) when (error is CryptographicException or JsonException or ArgumentException)
        {
            throw new BookingRuleException("The reservation quote is invalid. Select the slot again.");
        }
        if (payload.PlayerId != playerId) throw new BookingRuleException("This quote belongs to another session.");
        ValidateSlot(new() { FieldId = payload.FieldId, Date = DateOnly.FromDateTime(payload.Start.DateTime), Hour = payload.Start.Hour, DurationMinutes = payload.DurationMinutes });
        if (payload.Start.Offset != TimeSpan.FromHours(3) || payload.Start.TimeOfDay.Ticks % TimeSpan.TicksPerHour != 0)
            throw new BookingRuleException("The reservation quote has an invalid Amman start time. Select the slot again.");
        await using var transaction = await db.Database.BeginTransactionAsync();
        // Player lock first, then field lock: parallel requests on different fields cannot overshoot the player limits.
        await db.Database.ExecuteSqlInterpolatedAsync($"EXEC sp_getapplock @Resource={"kicks-booking-player-" + playerId}, @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=10000");
        await LockField(payload.FieldId);
        // A signed history watermark makes the first matching persisted result the durable replay result.
        // Cancelled results are returned too: an old confirmation cannot recreate a cancelled booking.
        var previous = await db.Bookings.AsNoTracking()
            .Where(b => b.UserId == playerId
                && b.FieldId == payload.FieldId
                && b.StartsAt == payload.Start
                && b.DurationMinutes == payload.DurationMinutes
                && b.Id > payload.HistoryWatermark)
            .OrderBy(b => b.Id)
            .FirstOrDefaultAsync();
        if (previous is not null)
        {
            await transaction.CommitAsync();
            return ((await GetAsync(previous.Id, playerId, false))!, true);
        }

        // Re-check everything inside the lock: time, limits, price and the slot itself.
        if (payload.ExpiresAt < Now || payload.Start <= Now) throw new BookingRuleException("This quote expired. Select the date and slot again.", true);
        WithinWindow(DateOnly.FromDateTime(payload.Start.DateTime));
        await PlayerLimits(playerId, payload.Price);
        var field = await Eligible(payload.FieldId);
        if (TotalPrice(field.HourlyPrice, payload.DurationMinutes) != payload.Price)
            throw new BookingRuleException("The field price changed. Review the new price before confirming.", true);
        if (await Occupied(field.Id, payload.Start, payload.Start.AddMinutes(payload.DurationMinutes)))
            throw new BookingRuleException("This slot was just reserved. Choose another time.", true);

        // A paid booking starts as "Pending" until the player pays; a free one is confirmed straight away.
        var booking = new Booking
        {
            FieldId = field.Id,
            UserId = playerId,
            OwnerId = field.OwnerId,
            StartsAt = payload.Start,
            DurationMinutes = payload.DurationMinutes,
            Price = payload.Price,
            Status = payload.Price > 0 ? "Pending" : "Confirmed",
            PaymentDeadline = payload.Price > 0 ? payments.Deadline(payload.Start, payload.Price) : null,
            IsSplit = false
        };
        await BookingCommission.Apply(db, booking);
        db.Bookings.Add(booking);
        await db.SaveChangesAsync();
        await payments.Add(booking);
        if (booking.Status == "Confirmed")
        {
            await new NotificationService(db, playerId).BookingConfirmed(booking);
            await db.SaveChangesAsync();
        }
        await transaction.CommitAsync();
        return ((await GetAsync(booking.Id, playerId, false))!, false);
    }

    // The bookings this user may see: an owner sees bookings on their fields, a player sees their own.
    private IQueryable<Booking> Scoped(int userId, bool owner) => owner
        ? db.Bookings.Where(b => b.OwnerId == userId && b.Field.OwnerId == userId)
        : db.Bookings.Where(b => b.UserId == userId);

    // A fingerprint of the booking. A cancel sent with an old fingerprint is rejected.
    private string Stamp(Booking b) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new
    {
        b.Id, b.FieldId, b.OwnerId, b.UserId, b.StartsAt, b.EndsAt, b.DurationMinutes, b.Price, b.Status, b.CancelledBy, b.CancelledAt, b.CancellationReason
    }))));
    private string Version(Booking b) => versions.Protect(Stamp(b));
    // A plain booking (not split-payment, not a team challenge with odd data) that the normal cancel can handle.
    private static bool Simple(Booking b) => !b.IsSplit && b.Shares.Count==0 &&
        (b.ChallengeId is null && b.Teams.Count==0 || b.ChallengeId is not null && b.Teams.Count==2 && b.PaymentDeadline is not null);
    private BookingDisplay Display(Booking b, bool owner) => new(
        b.Id, b.FieldId, b.Field.Name, b.Field.City, b.Field.Area, b.Player.FullName,
        b.StartsAt, b.EndsAt, b.DurationMinutes, b.Price, b.Status, b.EndsAt <= Now,
        // Ordinary reservations remain cancellable until kick-off. Challenges retain their cutoff.
        Simple(b) && (owner
            ? (b.Status is "Pending" or "Confirmed") && b.StartsAt > Now
            : (b.Status == "Pending" && b.StartsAt > Now || b.Status == "Confirmed" && b.StartsAt > Now && (b.ChallengeId == null || b.StartsAt - Now >= TimeSpan.FromHours(3)))),
        Version(b), b.CancellationReason, b.CancelledAt)
    {
        RequiresNoRefundConfirmation = !owner && b.ChallengeId == null && b.Status == "Confirmed" && b.Price > 0,
        CommissionRate = b.CommissionRate,
        Commission = b.Commission,
        OwnerNet = b.OwnerNet
    };
    public async Task<BookingDisplay?> GetAsync(int id, int userId, bool owner)
    {
        var booking = await Scoped(userId, owner).AsNoTracking()
            .Include(b => b.Field)
            .Include(b => b.Player)
            .Include(b => b.Teams)
            .Include(b => b.Shares)
            .AsSplitQuery()
            .SingleOrDefaultAsync(b => b.Id == id);
        if (booking is null) return null;

        var payment = await db.GatewayPayments.AsNoTracking().SingleOrDefaultAsync(p => p.BookingId == id);
        var cliq = (owner || demo?.Enabled == true) && payment != null
            ? await db.CliqDemoPayments.AsNoTracking().SingleOrDefaultAsync(c => c.PaymentId == payment.Id)
            : null;
        var included = owner && await BookingCommission.EligiblePayments(db, jopacc).AnyAsync(p => p.BookingId == id);
        return WithPayment(Display(booking, owner), payment, owner, cliq, included);
    }

    public async Task<BookingPage> ListAsync(int userId, bool owner, BookingListInput input)
    {
        var query = Scoped(userId, owner);
        var now = Now;
        if (input.Period == "upcoming") query = query.Where(b => b.Status != "Cancelled" && b.EndsAt > now);
        if (input.Period == "history") query = query.Where(b => b.Status == "Cancelled" || b.EndsAt <= now);
        if (!string.IsNullOrWhiteSpace(input.Search))
        {
            var term = input.Search.Trim();
            query = query.Where(b => b.Field.Name.Contains(term) || b.Field.City.Contains(term) || b.Status.Contains(term));
        }

        // 12 per page; a page past the end shows the last page.
        var total = await query.CountAsync();
        const int size = 12;
        var page = Math.Min(input.Page, Math.Max(1, (int)Math.Ceiling(total / (double)size)));
        var bookings = await query.AsNoTracking()
            .Include(b => b.Field)
            .Include(b => b.Player)
            .Include(b => b.Teams)
            .Include(b => b.Shares)
            .AsSplitQuery()
            .OrderByDescending(b => b.StartsAt).ThenByDescending(b => b.Id)
            .Skip((page - 1) * size)
            .Take(size)
            .ToListAsync();

        // The payment (and CliQ demo payment) of each booking on this page.
        var ids = bookings.Select(b => b.Id).ToArray();
        var ledger = await db.GatewayPayments.AsNoTracking()
            .Where(p => p.BookingId != null && ids.Contains(p.BookingId.Value))
            .ToDictionaryAsync(p => p.BookingId!.Value);
        var paymentIds = ledger.Values.Select(p => p.Id).ToArray();
        var cliq = owner || demo?.Enabled == true
            ? await db.CliqDemoPayments.AsNoTracking().Where(c => paymentIds.Contains(c.PaymentId)).ToDictionaryAsync(c => c.PaymentId)
            : new Dictionary<Guid, CliqDemoPayment>();

        BookingEarnings? earnings = null;
        var included = new HashSet<int>();
        if(owner)
        {
            // All-time totals, scoped exactly like the owner's booking history, before list filters/paging.
            var accessible = Scoped(userId, true).Select(b => b.Id);
            var paid = BookingCommission.EligiblePayments(db, jopacc).Where(p => accessible.Contains(p.BookingId!.Value));
            earnings = await paid
                .GroupBy(p => 1)
                .Select(g => new BookingEarnings(g.Count(), g.Sum(p => p.Booking!.Price), g.Sum(p => p.Booking!.Commission), g.Sum(p => p.Booking!.OwnerNet)))
                .SingleOrDefaultAsync() ?? new(0, 0, 0, 0);
            included = await paid.Where(p => ids.Contains(p.BookingId!.Value)).Select(p => p.BookingId!.Value).ToHashSetAsync();
        }
        return new(bookings.Select(b =>
        {
            var p = ledger.GetValueOrDefault(b.Id);
            return WithPayment(Display(b, owner), p, owner, p == null ? null : cliq.GetValueOrDefault(p.Id), included.Contains(b.Id));
        }).ToArray(), total, page, size, input.Period)
        {
            OwnerEarnings = earnings
        };
    }

    // Adds the payment details (status, review flag, pay link) to a booking for display.
    private BookingDisplay WithPayment(BookingDisplay b, GatewayPayment? p, bool owner, CliqDemoPayment? cliq = null, bool included = false)
    {
        if (cliq != null) cliq.Payment = p!;
        return b with
        {
            PaymentStatus = cliq != null ? CliqDemoPayment.Label(CliqDemoPaymentService.EffectiveStatus(cliq, Now))
                : p is null ? (b.Price == 0 ? "Free" : "Legacy / deferred")
                : p.Status == "Pending" && p.HoldExpiresAt <= Now ? "Expired"
                : p.Status,
            FinancialReview = p?.FinancialReview == true,
            IncludedInOwnerRevenue = included,
            // Only the player gets a link, and only while the payment can still be made.
            PaymentUrl = !owner && cliq != null ? "/payments/cliq/" + cliq.PaymentId
                : !owner && p?.Status == "Pending" && p.HoldExpiresAt > Now ? "/payments/" + p.Id
                : null
        };
    }

    // A confirmed session becomes "Completed" by itself once it ends; PaymentExpiryWorker runs this every 15 seconds
    // with the site's real clock (static, so a test's fake booking clock can never complete future sessions).
    public static Task<int> CompleteEndedAsync(KicksDbContext db, DateTimeOffset now)
    {
        return db.Bookings
            .Where(b => b.Status == "Confirmed" && b.EndsAt <= now)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.Status, "Completed"));
    }

    public async Task<bool> CancelAsync(int id, int actorId, bool owner, string version, bool acceptNoRefund = false)
    {
        var fieldId = await Scoped(actorId, owner).Where(b => b.Id == id).Select(b => (int?)b.FieldId).SingleOrDefaultAsync();
        if (fieldId is null) return false;
        await using var transaction = await db.Database.BeginTransactionAsync();
        await LockField(fieldId.Value);
        var booking = await Scoped(actorId, owner)
            .Include(b => b.Teams)
            .Include(b => b.Shares)
            .AsSplitQuery()
            .SingleOrDefaultAsync(b => b.Id == id);
        if (booking is null) return false;
        try
        {
            if (versions.Unprotect(version) != Stamp(booking))
                throw new BookingRuleException("This reservation changed. Refresh its details before trying again.", true);
        }
        catch (CryptographicException)
        {
            throw new BookingRuleException("This reservation changed. Refresh its details before trying again.", true);
        }
        if (!Simple(booking))
            throw new BookingRuleException("Team and split-payment reservations must use their dedicated workflow.", true);
        if (booking.Status is not ("Pending" or "Confirmed") || booking.StartsAt <= Now)
            throw new BookingRuleException("Only future active reservations can be cancelled.", true);
        var playerCancellation = !owner && booking.ChallengeId == null;
        if (playerCancellation && booking.Status == "Confirmed" && booking.Price > 0 && !acceptNoRefund)
            throw new BookingRuleException("Confirm cancellation without a refund before continuing.", true);
        if (!owner && booking.ChallengeId != null && booking.Status == "Confirmed" && booking.StartsAt - Now < TimeSpan.FromHours(3))
            throw new BookingRuleException("Players can cancel their own confirmed reservation only when at least 3 hours remain before its Amman start time. Please contact the field owner.", true);

        booking.Status = "Cancelled";
        booking.CancellationReason = "Cancelled";
        booking.CancelledBy = actorId;
        booking.CancelledAt = Now;

        // A challenge booking also cancels its challenge, if the match was still to come.
        if (booking.ChallengeId is int cid)
        {
            var challenge = await db.Challenges.SingleAsync(c => c.Id == cid);
            if (challenge.Status is "Booked" or "Awaiting payment") challenge.Status = "Cancelled";
        }
        await payments.Cancel(bookingId:id, retainBookingPayment:playerCancellation);
        var alerts = new NotificationService(db, actorId);
        var fieldName = await db.Fields.Where(f => f.Id == booking.FieldId).Select(f => f.Name).SingleAsync();
        var data = new { id = booking.Id, name = fieldName };
        alerts.Notify([booking.UserId], "booking.cancelled", data, NotificationService.PlayerBookings);
        alerts.Notify([booking.OwnerId], "booking.cancelled", data, NotificationService.OwnerBookings);

        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return true;
    }
}
