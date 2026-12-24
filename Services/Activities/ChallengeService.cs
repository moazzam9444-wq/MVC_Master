using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services.Activities;

// Team challenges: a captain posts a challenge (open to all, or aimed at one team), other captains apply,
// and accepting one books the field when the challenge has a pitch.
public sealed class ChallengeService(KicksDbContext db, FieldService fields, ActivityRules rules, KicksMvc.Services.Payments.PaymentReservations payments, KicksMvc.Services.Payments.CliqDemoSettings? cliqSettings = null)
{
    // Locks one or two team rows, always in id order so two requests can't deadlock each other.
    async Task<List<Team>> LockTeams(int first, int? second)
    {
        var result = new List<Team>();
        foreach (var id in new[] { first, second ?? first }.Distinct().Order())
        {
            result.Add(await db.Teams.FromSqlInterpolated($"SELECT * FROM dbo.teams WITH(UPDLOCK,HOLDLOCK) WHERE id={id}").SingleOrDefaultAsync()
                ?? throw new ActivityException("Team not found.", 404));
        }
        return result;
    }

    // The captain must be a member of the team and an active player.
    async Task ValidCaptain(Team t)
    {
        if (!await db.TeamMembers.AnyAsync(m => m.TeamId == t.Id && m.UserId == t.CaptainId)
            || !await db.Users.AnyAsync(u => u.Id == t.CaptainId && u.Status == "Active")
            || !await db.UserRoles.AnyAsync(ur => ur.UserId == t.CaptainId && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == "player")))
            throw new ActivityException("Both teams must have an Active player captain and valid roster.");
    }

    // A fingerprint of the challenge. A response sent with an old fingerprint is rejected.
    string Version(Challenge c) => rules.Version(new { c.Id, c.HostTeamId, c.OpponentTeamId, c.FieldId, c.StartsAt, c.DurationMinutes, c.Status, c.QuotedPrice, c.Note, c.Format });

    // ---------- Posting, applying, responding ----------

    public async Task<int> Create(int actor, ChallengeInput input)
    {
        if (input.FieldId is null) throw new ActivityException("Choose a pitch to set the challenge price.", 400);
        var start = rules.Start(input);
        var hostId = await db.Teams.Where(t => t.CaptainId == actor).Select(t => (int?)t.Id).SingleOrDefaultAsync()
            ?? throw new ActivityException("Only a current team captain may send a challenge.", 403);
        if (hostId == input.TargetTeamId) throw new ActivityException("A team cannot challenge itself.", 400);

        await using var tx = await db.Database.BeginTransactionAsync();
        var locked = await LockTeams(hostId, input.TargetTeamId);
        var host = locked.Single(t => t.Id == hostId);
        var target = locked.SingleOrDefault(t => t.Id == input.TargetTeamId);
        if (host.CaptainId != actor) throw new ActivityException("Your captaincy changed. Refresh.", 403);
        await ValidCaptain(host);
        if (target is not null)
        {
            await ValidCaptain(target);
            if (target.Format != host.Format) throw new ActivityException("Choose a team with the same match format.", 400);
        }

        // No duplicate active challenge between the same teams at the same time.
        var targetId = target?.Id;
        if (await db.Challenges.AnyAsync(c =>
                c.StartsAt == start
                && (c.Status == "Open" || c.Status == "Agreed" || c.Status == "Booked" || c.Status == "Awaiting payment" && c.Booking != null && c.Booking.PaymentDeadline > rules.Now)
                && ((c.HostTeamId == host.Id && c.OpponentTeamId == targetId) || (targetId != null && c.HostTeamId == targetId && c.OpponentTeamId == host.Id))))
            throw new ActivityException("An active challenge already exists for this team and start time.");

        // With a pitch: lock the field, check it is free and fix the price now.
        Field? field = null;
        decimal? price = null;
        if (input.FieldId is int fieldId)
        {
            await FieldOccupancy.Lock(db, fieldId);
            field = await fields.PublicFields.AsNoTracking().SingleOrDefaultAsync(f => f.Id == fieldId)
                ?? throw new ActivityException("Field unavailable.", 404);
            if (field.Format != host.Format) throw new ActivityException("Choose a field matching the team format.", 400);
            if (await FieldOccupancy.Occupied(db, fieldId, start, start.AddMinutes(input.DurationMinutes)))
                throw new ActivityException("The proposed field interval is unavailable.");
            price = ActivityRules.Price(field.HourlyPrice, input.DurationMinutes);
        }

        var challenge = new Challenge
        {
            HostTeamId = host.Id,
            OpponentTeamId = target?.Id,
            PostedBy = actor,
            FieldId = field?.Id,
            StartsAt = start,
            DurationMinutes = input.DurationMinutes,
            City = field?.City ?? host.City,
            Format = host.Format,
            Level = host.Level,
            PaymentMode = "Legacy full",
            QuotedPrice = price,
            Note = input.Note?.Trim()
        };
        db.Challenges.Add(challenge);
        await db.SaveChangesAsync();

        // A challenge aimed at one team starts with that team's request already in.
        if (target is not null)
        {
            db.ChallengeRequests.Add(new() { ChallengeId = challenge.Id, TeamId = target.Id, Note = input.Note?.Trim() });
            await db.SaveChangesAsync();
        }
        await tx.CommitAsync();
        return challenge.Id;
    }

    // A captain applies to an open challenge.
    public async Task Apply(int actor, int id, string? note)
    {
        var hostId = await db.Challenges.Where(c => c.Id == id).Select(c => (int?)c.HostTeamId).SingleOrDefaultAsync()
            ?? throw new ActivityException("Challenge not found.", 404);
        var teamId = await db.Teams.Where(t => t.CaptainId == actor).Select(t => (int?)t.Id).SingleOrDefaultAsync()
            ?? throw new ActivityException("Only a current team captain may apply.", 403);
        if (hostId == teamId) throw new ActivityException("Your team already hosts this challenge.", 400);
        if (note?.Length > 300) throw new ActivityException("Keep the application note within 300 characters.", 400);

        await using var tx = await db.Database.BeginTransactionAsync();
        var teams = await LockTeams(hostId, teamId);
        var host = teams.Single(t => t.Id == hostId);
        var team = teams.Single(t => t.Id == teamId);
        if (team.CaptainId != actor) throw new ActivityException("Your captaincy changed. Refresh.", 403);
        await ValidCaptain(host);
        await ValidCaptain(team);

        var challenge = await db.Challenges.SingleAsync(c => c.Id == id);
        if (challenge.OpponentTeamId != null || challenge.Status != "Open" || challenge.StartsAt <= rules.Now || !rules.Valid(challenge.StartsAt, challenge.DurationMinutes))
            throw new ActivityException("This challenge is no longer accepting applications.");
        if (team.Format != challenge.Format || host.Format != challenge.Format)
            throw new ActivityException("The teams must use the same match format.", 400);

        // Applying twice keeps the one pending application.
        if (!await db.ChallengeRequests.AnyAsync(r => r.ChallengeId == id && r.TeamId == teamId && r.Status == "Pending"))
        {
            new NotificationService(db, actor).Notify([host.CaptainId], "challenge.request", new { name = team.Name }, $"/challenges/details?id={id}");
            db.ChallengeRequests.Add(new() { ChallengeId = id, TeamId = teamId, Note = note?.Trim() });
            await db.SaveChangesAsync();
        }
        await tx.CommitAsync();
    }

    public async Task WithdrawApplication(int actor, int id)
    {
        var hostId = await db.Challenges.Where(c => c.Id == id).Select(c => (int?)c.HostTeamId).SingleOrDefaultAsync()
            ?? throw new ActivityException("Challenge not found.", 404);
        var teamId = await db.Teams.Where(t => t.CaptainId == actor).Select(t => (int?)t.Id).SingleOrDefaultAsync()
            ?? throw new ActivityException("Only a current team captain may withdraw an application.", 403);

        await using var tx = await db.Database.BeginTransactionAsync();
        var teams = await LockTeams(hostId, teamId);
        var team = teams.Single(t => t.Id == teamId);
        if (team.CaptainId != actor) throw new ActivityException("Your captaincy changed. Refresh.", 403);
        await ValidCaptain(team);

        var challenge = await db.Challenges.SingleAsync(c => c.Id == id);
        if (challenge.Status != "Open" || challenge.OpponentTeamId != null || challenge.StartsAt <= rules.Now)
            throw new ActivityException("This challenge is already resolved.");
        var request = await db.ChallengeRequests.SingleOrDefaultAsync(r => r.ChallengeId == id && r.TeamId == teamId && r.Status == "Pending")
            ?? throw new ActivityException("Pending application not found.", 404);

        request.Status = "Withdrawn";
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    // accept / reject: by the host (with requestId, for an application) or by the target team (for a direct challenge).
    // withdraw: the host cancels the whole challenge.
    public async Task Respond(int actor, int id, string decision, string version, int? requestId = null)
    {
        if (decision is not ("accept" or "reject" or "withdraw")) throw new ActivityException("Choose a supported challenge action.", 400);

        var identity = await db.Challenges.AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new { c.HostTeamId, c.OpponentTeamId })
            .SingleOrDefaultAsync()
            ?? throw new ActivityException("Challenge not found.", 404);
        var targetId = requestId is int requestKey
            ? await db.ChallengeRequests.Where(r => r.Id == requestKey && r.ChallengeId == id).Select(r => (int?)r.TeamId).SingleOrDefaultAsync()
                ?? throw new ActivityException("Application not found.", 404)
            : identity.OpponentTeamId;

        await using var tx = await db.Database.BeginTransactionAsync();
        var locked = await LockTeams(identity.HostTeamId, targetId);
        var host = locked.Single(t => t.Id == identity.HostTeamId);
        var target = locked.SingleOrDefault(t => t.Id == targetId);

        // Who may do what (see the comment above this method).
        if (requestId != null
                ? (host.CaptainId != actor || identity.OpponentTeamId != null || decision == "withdraw")
                : decision == "withdraw" ? host.CaptainId != actor : target?.CaptainId != actor)
            throw new ActivityException("Only the authorized current captain may respond.", 403);

        var c = await db.Challenges.SingleAsync(c => c.Id == id);
        rules.Check(version, Version(c));
        if (c.Status != "Open" || c.StartsAt <= rules.Now || !rules.Valid(c.StartsAt, c.DurationMinutes))
            throw new ActivityException("This proposal is resolved or expired.");
        var request = await db.ChallengeRequests.SingleOrDefaultAsync(r =>
            r.ChallengeId == id && r.TeamId == targetId && r.Status == "Pending" && (requestId == null || r.Id == requestId));

        if (decision == "withdraw")
        {
            c.Status = "Cancelled";
            foreach (var pending in await db.ChallengeRequests.Where(r => r.ChallengeId == id && r.Status == "Pending").ToListAsync())
                pending.Status = "Withdrawn";
        }
        else if (decision == "reject")
        {
            if (requestId == null) c.Status = "Cancelled";
            if (request is null) throw new ActivityException("Pending application unavailable.");
            request.Status = "Declined";
        }
        else
        {
            // Accept.
            if (target is null || request is null) throw new ActivityException("Target team unavailable.");
            await ValidCaptain(host);
            await ValidCaptain(target);
            if (host.Format != c.Format || target.Format != c.Format) throw new ActivityException("Team format changed. Send a new proposal.");

            if (c.FieldId is int fieldId)
            {
                // With a pitch: re-check the field and price, then book it for the host team.
                await FieldOccupancy.Lock(db, fieldId);
                var field = await fields.PublicFields.AsNoTracking().SingleOrDefaultAsync(f => f.Id == fieldId)
                    ?? throw new ActivityException("The field or its owner is unavailable.");
                if (field.Format != c.Format) throw new ActivityException("Field format changed. Send a new proposal.");
                var price = ActivityRules.Price(field.HourlyPrice, c.DurationMinutes);
                if (c.QuotedPrice != price) throw new ActivityException("Field price changed. Send a new proposal with the current price.");
                if (await FieldOccupancy.Occupied(db, fieldId, c.StartsAt, c.StartsAt.AddMinutes(c.DurationMinutes)))
                    throw new ActivityException("The field interval was reserved. The challenge was not accepted or booked.");

                var booking = new Booking
                {
                    ChallengeId = c.Id,
                    UserId = host.CaptainId,
                    OwnerId = field.OwnerId,
                    FieldId = field.Id,
                    StartsAt = c.StartsAt,
                    DurationMinutes = c.DurationMinutes,
                    Price = price,
                    IsSplit = false,
                    Status = price > 0 ? "Pending" : "Confirmed",
                    PaymentDeadline = price > 0 ? payments.Deadline(c.StartsAt, price) : null
                };
                c.OpponentTeamId = target.Id;
                await BookingCommission.Apply(db, booking);
                db.Bookings.Add(booking);
                await db.SaveChangesAsync();
                await payments.Add(booking);
                if (price == 0) await new NotificationService(db, actor).BookingConfirmed(booking);
                db.BookingTeams.AddRange(
                    new BookingTeam { BookingId = booking.Id, TeamId = host.Id, CaptainId = host.CaptainId, TeamNameSnapshot = host.Name },
                    new BookingTeam { BookingId = booking.Id, TeamId = target.Id, CaptainId = target.CaptainId, TeamNameSnapshot = target.Name });
                c.Status = price > 0 ? "Awaiting payment" : "Booked";
                c.CostAgreement = "Host team pays";
            }
            else
            {
                // Without a pitch the teams agree on the place themselves.
                c.OpponentTeamId = target.Id;
                c.Status = "Agreed";
            }

            request.Status = "Accepted";
            foreach (var other in await db.ChallengeRequests.Where(r => r.ChallengeId == id && r.Id != request.Id && r.Status == "Pending").ToListAsync())
            {
                other.Status = "Declined";
                var captain = await db.Teams.Where(t => t.Id == other.TeamId).Select(t => t.CaptainId).SingleAsync();
                new NotificationService(db, actor).Notify([captain], "challenge.declined", new { name = host.Name }, $"/challenges/details?id={id}");
            }
        }
        if (decision is "accept" or "reject" && target != null)
            new NotificationService(db, actor).Notify([host.CaptainId, target.CaptainId],
                decision == "accept" ? "challenge.accepted" : "challenge.declined",
                new { name = actor == host.CaptainId ? host.Name : target.Name }, $"/challenges/details?id={id}");

        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    // ---------- Reading (players) ----------

    public async Task<object> Detail(int actor, int id)
    {
        var c = await db.Challenges.AsNoTracking()
            .Include(c => c.HostTeam)
            .Include(c => c.OpponentTeam)
            .Include(c => c.Field)
            .Include(c => c.Booking)
            .Include(c => c.Requests)
            .AsSplitQuery()
            .SingleOrDefaultAsync(c => c.Id == id)
            ?? throw new ActivityException("Challenge not found.", 404);
        return (await Cards(actor, [c])).SingleOrDefault() ?? throw new ActivityException("Challenge not found.", 404);
    }

    // Builds challenge cards with one query per kind of data for the whole page. A challenge the player may not see is left out.
    async Task<List<object>> Cards(int actor, List<Challenge> challenges)
    {
        var now = rules.Now;
        var ownTeam = await db.Teams.AsNoTracking().Where(t => t.CaptainId == actor).Select(t => new { t.Id, t.Format }).SingleOrDefaultAsync();

        // Applications, only for challenges the viewer hosts.
        var hostIds = challenges.Where(c => c.HostTeam.CaptainId == actor).Select(c => c.Id).ToList();
        var requestRows = hostIds.Count == 0
            ? []
            : await db.ChallengeRequests.AsNoTracking()
                .Where(r => hostIds.Contains(r.ChallengeId))
                .OrderBy(r => r.Status == "Pending" ? 0 : 1).ThenByDescending(r => r.Id)
                .Select(r => new { r.ChallengeId, r.Id, r.TeamId, Team = r.Team.Name, r.Team.City, r.Team.Format, r.Team.Level, Players = r.Team.Members.Count, r.Note, r.Status })
                .ToListAsync();

        // Payments, only for bookings the viewer's team is part of.
        var involvedBookings = challenges
            .Where(c => c.Booking != null && (c.HostTeam.CaptainId == actor || c.OpponentTeam?.CaptainId == actor))
            .Select(c => c.Booking!.Id)
            .ToList();
        var paymentRows = involvedBookings.Count == 0
            ? []
            : await db.GatewayPayments.AsNoTracking()
                .Where(p => p.BookingId != null && involvedBookings.Contains(p.BookingId.Value))
                .Select(p => new { BookingId = p.BookingId!.Value, p.Status, p.FinancialReview, p.AmountUsdCents })
                .ToListAsync();

        // CliQ demo payments, when the demo is on.
        var bookingIds = challenges.Where(c => c.Booking != null).Select(c => c.Booking!.Id).ToList();
        var simulations = cliqSettings?.Enabled == true && bookingIds.Count > 0
            ? await db.CliqDemoPayments.AsNoTracking()
                .Where(d => d.Payment.BookingId != null && bookingIds.Contains(d.Payment.BookingId.Value))
                .Select(d => new { BookingId = d.Payment.BookingId!.Value, Demo = d })
                .ToListAsync()
            : [];

        // Bookings the viewer can still pay for.
        var pendingBookings = challenges.Where(c => c.Booking?.Status == "Pending").Select(c => c.Booking!.Id).ToList();
        var payable = pendingBookings.Count == 0
            ? new HashSet<int>()
            : (await db.GatewayPayments
                .Where(p => p.BookingId != null && pendingBookings.Contains(p.BookingId.Value) && p.PayerId == actor && p.Status == "Pending" && p.HoldExpiresAt > now)
                .Select(p => p.BookingId!.Value)
                .ToListAsync()).ToHashSet();

        var cards = new List<object>();
        foreach (var c in challenges)
        {
            var host = c.HostTeam.CaptainId == actor;
            var target = c.OpponentTeam?.CaptainId == actor;
            var ownRequest = ownTeam is null ? null : c.Requests.Where(r => r.TeamId == ownTeam.Id).OrderByDescending(r => r.Id).FirstOrDefault();
            var openPosting = c.OpponentTeamId == null && c.Status == "Open" && c.StartsAt > rules.Now && rules.Valid(c.StartsAt, c.DurationMinutes);

            // Skip challenges the viewer is not part of, unless they are open to everyone.
            if (!host && !target && !openPosting && ownRequest is null) continue;
            var req = c.Requests.FirstOrDefault(r => r.TeamId == c.OpponentTeamId);

            var status = c.Status == "Open" ? (c.StartsAt <= rules.Now ? "Expired" : c.OpponentTeamId == null ? "Open" : "Pending")
                : c.Status is "Agreed" or "Booked" ? "Accepted"
                : req?.Status == "Declined" ? "Rejected"
                : c.Status == "Cancelled" ? "Cancelled"
                : c.Status;
            var requests = host
                ? requestRows.Where(r => r.ChallengeId == c.Id).Take(50).Select(r => new { r.Id, r.TeamId, r.Team, r.City, r.Format, r.Level, r.Players, r.Note, r.Status }).ToList()
                : null;
            var payment = c.Booking is null || (!host && !target)
                ? null
                : paymentRows.Where(p => p.BookingId == c.Booking.Id).Select(p => new { p.Status, p.FinancialReview, p.AmountUsdCents }).SingleOrDefault();
            var simulation = c.Booking == null ? null : simulations.Where(d => d.BookingId == c.Booking.Id).Select(d => d.Demo).SingleOrDefault();
            if (simulation != null && payment != null) payment = new { Status = CliqDemoPayment.Label(simulation.Status), payment.FinancialReview, AmountUsdCents = 0L };

            cards.Add(new
            {
                c.Id,
                Host = c.HostTeam.Name,
                HostBadge = c.HostTeam.BadgeUrl,
                TargetBadge = c.OpponentTeam?.BadgeUrl,
                Target = c.OpponentTeam?.Name,
                c.HostTeamId,
                c.OpponentTeamId,
                c.StartsAt,
                EndsAt = c.StartsAt.AddMinutes(c.DurationMinutes),
                c.DurationMinutes,
                c.FieldId,
                Field = c.Field?.Name,
                c.City,
                c.Format,
                c.Level,
                c.QuotedPrice,
                c.Note,
                Status = status,
                IsHost = host,
                IsTarget = target,
                OpenPosting = openPosting,
                CanApply = openPosting && ownTeam != null && ownTeam.Id != c.HostTeamId && ownTeam.Format == c.Format && ownRequest?.Status != "Pending",
                CanWithdrawApplication = openPosting && ownRequest?.Status == "Pending",
                Requests = requests,
                OwnRequest = ownRequest is null ? null : new { ownRequest.Id, ownRequest.Status },
                CanRespond = target && status == "Pending",
                CanWithdraw = host && (status == "Pending" || status == "Open"),
                Version = host || target ? Version(c) : null,
                Reservation = c.Booking is null || (!host && !target) ? null : new { c.Booking.Id, c.Booking.Status, c.Booking.Price },
                Reserved = c.Booking?.Status == "Confirmed" || c.Booking?.Status == "Pending" && c.Booking.PaymentDeadline > rules.Now,
                PaymentUrl = c.Booking?.Status == "Pending" && payable.Contains(c.Booking.Id) ? "/payments/booking/" + c.Booking.Id : null,
                Payment = payment,
                NoPayment = payment is null
            });
        }
        return cards;
    }

    private static IQueryable<Challenge> Filter(IQueryable<Challenge> query, ActivityListInput input)
    {
        if (input.ChallengeFormat is not null) query = query.Where(c => c.Format == input.ChallengeFormat);
        if (input.ChallengeMinutes is not null) query = query.Where(c => c.DurationMinutes == input.ChallengeMinutes);
        if (input.WithPitch) query = query.Where(c => c.FieldId != null);
        if (!string.IsNullOrWhiteSpace(input.Search))
        {
            var term = input.Search.Trim();
            query = query.Where(c => c.HostTeam.Name.Contains(term)
                || c.OpponentTeam != null && c.OpponentTeam.Name.Contains(term)
                || c.City.Contains(term) || c.Field != null && c.Field.Name.Contains(term));
        }
        return query;
    }

    public async Task<object> List(int actor, ActivityListInput input)
    {
        // The open-posting test mirrors Cards (ActivityRules.Valid), so the total matches the cards shown.
        var q = db.Challenges.AsNoTracking().Where(c =>
            c.OpponentTeamId == null && c.Status == "Open" && c.StartsAt > rules.Now
                && (c.DurationMinutes == 60 || c.DurationMinutes == 120)
                && c.StartsAt.Minute == 0 && c.StartsAt.Second == 0
                && c.StartsAt.Hour >= 13 && c.StartsAt.Hour + c.DurationMinutes / 60 <= 23
            || c.HostTeam.CaptainId == actor
            || c.OpponentTeam != null && c.OpponentTeam.CaptainId == actor
            || c.Requests.Any(r => r.Team.CaptainId == actor));
        if (input.Mode == "sent") q = q.Where(c => c.HostTeam.CaptainId == actor);
        if (input.Mode == "received") q = q.Where(c => c.OpponentTeam != null && c.OpponentTeam.CaptainId == actor || c.Requests.Any(r => r.Team.CaptainId == actor));
        q = Filter(q, input);

        // 12 per page; a page past the end shows the last page.
        var total = await q.CountAsync();
        var page = Math.Min(input.Page, Math.Max(1, (int)Math.Ceiling(total / 12d)));
        var rows = await q
            .OrderByDescending(c => c.Id)
            .Skip((page - 1) * 12)
            .Take(12)
            .Include(c => c.HostTeam)
            .Include(c => c.OpponentTeam)
            .Include(c => c.Field)
            .Include(c => c.Booking)
            .Include(c => c.Requests)
            .AsSplitQuery()
            .ToListAsync();
        var items = await Cards(actor, rows);
        return new
        {
            Items = items,
            Total = total,
            Page = page,
            PageSize = 12,
            OwnTeam = await db.Teams.Where(t => t.CaptainId == actor).Select(t => new { t.Id, t.Name, t.Format }).SingleOrDefaultAsync()
        };
    }

    // ---------- Reading (visitors, owners and admin) ----------

    // Read-only community oversight. Never includes messages, payment links or action tokens.
    // Visitors and owners see open postings only, as an uninvolved player does. Challenges aimed at one team stay private; the admin sees all.
    IQueryable<Challenge> Visible(IQueryable<Challenge> q, bool everything)
    {
        var now = rules.Now;
        return everything ? q : q.Where(c => c.OpponentTeamId == null && c.Status == "Open" && c.StartsAt > now);
    }

    IQueryable<Challenge> ObservationQuery() => db.Challenges.AsNoTracking()
        .Include(c => c.HostTeam)
        .Include(c => c.OpponentTeam)
        .Include(c => c.Field)
        .Include(c => c.Booking)
        .Include(c => c.Requests)
        .AsSplitQuery();

    object Observation(Challenge c)
    {
        var request = c.Requests.FirstOrDefault(r => r.TeamId == c.OpponentTeamId);
        var status = c.Status == "Open" ? (c.StartsAt <= rules.Now ? "Expired" : c.OpponentTeamId == null ? "Open" : "Pending")
            : c.Status is "Agreed" or "Booked" ? "Accepted"
            : request?.Status == "Declined" ? "Rejected"
            : c.Status == "Cancelled" ? "Cancelled"
            : c.Status;
        return new
        {
            c.Id,
            Host = c.HostTeam.Name,
            HostBadge = c.HostTeam.BadgeUrl,
            TargetBadge = c.OpponentTeam?.BadgeUrl,
            Target = c.OpponentTeam?.Name,
            c.StartsAt,
            EndsAt = c.StartsAt.AddMinutes(c.DurationMinutes),
            c.DurationMinutes,
            c.FieldId,
            Field = c.Field?.Name,
            c.City,
            c.Format,
            Status = status,
            OpenPosting = c.OpponentTeamId == null && c.Status == "Open" && c.StartsAt > rules.Now,
            Reserved = c.Booking?.Status == "Confirmed" || c.Booking?.Status == "Pending" && c.Booking.PaymentDeadline > rules.Now,
            ReadOnly = true,
            CanRespond = false,
            CanWithdraw = false
        };
    }

    public async Task<object> Observe(ActivityListInput input, bool everything = false)
    {
        var query = Visible(ObservationQuery(), everything);
        query = Filter(query, input);
        var total = await query.CountAsync();
        var page = Math.Min(input.Page, Math.Max(1, (int)Math.Ceiling(total / 12d)));
        var items = await query.OrderByDescending(c => c.Id).Skip((page - 1) * 12).Take(12).ToListAsync();
        return new { Items = items.Select(Observation), Total = total, Page = page, PageSize = 12, OwnTeam = (object?)null, ReadOnly = true };
    }

    public async Task<object> ObserveDetail(int id, bool everything = false)
    {
        var item = await Visible(ObservationQuery(), everything).SingleOrDefaultAsync(c => c.Id == id)
            ?? throw new ActivityException("Challenge not found.", 404);
        return Observation(item);
    }
}
