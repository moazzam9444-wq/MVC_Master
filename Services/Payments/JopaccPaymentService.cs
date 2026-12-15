using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services.Payments;

// CliQ payments through the JoPACC sandbox, for every payment hold: field bookings, challenge bookings,
// open game places and tournament entries. The hold (GatewayPayment) and its locking stay owned by
// StripePaymentService; this class only adds JoPACC as a way to pay it.
//
// Rules:
// - The amount always comes from the hold in SQL, never from the browser.
// - One JoPACC row per hold, and it cannot be mixed with a Stripe checkout or the local CliQ simulation.
// - JoPACC accepting the request ("Initiated") is not a payment. The reservation is confirmed only after
//   the confirmation call succeeds AND the status read back from JoPACC matches the hold exactly.
// - No SQL transaction is ever held open across a JoPACC network call.
public sealed class JopaccPaymentService(KicksDbContext db, StripePaymentService holds, JopaccSettings settings, JopaccClient jopacc, TimeProvider clock)
{
    DateTimeOffset Now => clock.GetUtcNow();

    void Enabled()
    {
        if (!settings.Enabled) throw new ActivityException("JoPACC sandbox payments are unavailable.", 404);
    }

    public async Task<JopaccPayment?> Find(int actor, Guid id)
    {
        if (!settings.Enabled) return null;
        return await db.JopaccPayments.AsNoTracking()
            .Include(p => p.Payment).ThenInclude(p => p.Booking)
            .Include(p => p.Payment).ThenInclude(p => p.Registration)
            .Include(p => p.Payment).ThenInclude(p => p.GameParticipant)
            .SingleOrDefaultAsync(p => p.PaymentId == id && p.Payment.PayerId == actor);
    }

    public async Task<bool> Exists(Guid id) => settings.Enabled && await db.JopaccPayments.AnyAsync(p => p.PaymentId == id);

    // The status to show. An unfinished JoPACC payment whose hold has closed shows as Expired or Cancelled.
    public static string EffectiveStatus(JopaccPayment p, DateTimeOffset now)
    {
        if (p.Status is not ("Creating" or "Initiated" or "Confirming" or "Failed")) return p.Status;
        if (p.Payment.Status == "Expired" || p.Payment.HoldExpiresAt <= now) return "Expired";
        if (p.Payment.Status != "Pending") return "Cancelled";
        return p.Status;
    }

    // Step 1: send the payment request to JoPACC. Safe to call again: a request that is already
    // accepted or still being sent is never sent twice. After a failure it sends a new attempt.
    public async Task Start(int actor, Guid id)
    {
        Enabled();
        JopaccPayment row;
        decimal amount;
        string reference;
        await using (var tx = await db.Database.BeginTransactionAsync())
        {
            var payment = await holds.Gate(id);
            if (payment.PayerId != actor) throw new ActivityException("Payment not found.", 404);

            row = await db.JopaccPayments.SingleOrDefaultAsync(p => p.PaymentId == id) ?? new JopaccPayment { PaymentId = id, CreatedAt = Now };
            var stillSending = row.Status == "Creating" && row.Attempts > 0 && row.UpdatedAt > Now.AddMinutes(-1);
            if (row.Status is "Initiated" or "Confirming" or "Paid" || stillSending)
            {
                await tx.CommitAsync();
                return;
            }
            if (!await holds.CanFulfil(payment))
                throw new ActivityException("This reservation hold is no longer available.", 409);
            if (await db.StripeCheckoutAttempts.AnyAsync(a => a.PaymentId == id))
                throw new ActivityException("Stripe checkout has already started for this hold. Cancel it and make a new reservation to pay with JoPACC.", 409);
            if (await db.CliqDemoPayments.AnyAsync(c => c.PaymentId == id))
                throw new ActivityException("This hold uses the local CliQ simulation.", 409);

            if (row.Attempts == 0) db.JopaccPayments.Add(row);
            row.Attempts++;
            row.Status = "Creating";
            row.EndToEndId = $"KICKS-{id:N}-{row.Attempts}";
            row.MessageId = null;
            row.InstructionId = null;
            row.ConfirmationId = null;
            row.LastError = null;
            row.UpdatedAt = Now;
            amount = payment.AmountJod;
            reference = Reference(payment);
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }

        try
        {
            var result = await jopacc.Initiate(amount, row.EndToEndId, reference, JopaccClient.IdempotencyKey(row.EndToEndId + "/initiation"));
            var matches = result.MessageId != "" && result.InstructionId != ""
                && result.EndToEndId == row.EndToEndId && result.Amount == amount && result.Currency == "JOD";
            if (!matches) throw new JopaccException("JoPACC answered with details that do not match this payment.");
            if (!result.IsAccepted) throw new JopaccException("JoPACC refused the payment request.");
            row.MessageId = result.MessageId;
            row.InstructionId = result.InstructionId;
            row.Status = "Initiated";
        }
        catch (JopaccException e)
        {
            row.Status = "Failed";
            row.LastError = e.Message;
        }
        row.UpdatedAt = Now;
        await db.SaveChangesAsync();
    }

    // Step 2: the player approves the payment. KICKS confirms it with JoPACC, reads the payment back,
    // and confirms the reservation only if JoPACC's record matches the hold exactly.
    // Returns false when JoPACC did not confirm it; the hold stays and the player can try again.
    public async Task<bool> Confirm(int actor, Guid id)
    {
        Enabled();
        JopaccPayment row;
        decimal amount;
        await using (var tx = await db.Database.BeginTransactionAsync())
        {
            var payment = await holds.Gate(id);
            if (payment.PayerId != actor) throw new ActivityException("Payment not found.", 404);
            row = await db.JopaccPayments.SingleOrDefaultAsync(p => p.PaymentId == id) ?? throw new ActivityException("JoPACC payment not found.", 404);

            var alreadyConfirming = row.Status == "Confirming" && row.UpdatedAt > Now.AddMinutes(-1);
            if (row.Status == "Paid" || alreadyConfirming)
            {
                await tx.CommitAsync();
                return true;
            }
            if (row.Status is not ("Initiated" or "Confirming"))
                throw new ActivityException("Send the payment request to JoPACC first.", 409);
            if (!await holds.CanFulfil(payment))
                throw new ActivityException("This reservation hold is no longer available.", 409);

            row.Status = "Confirming";
            row.UpdatedAt = Now;
            amount = payment.AmountJod;
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }

        string confirmationId;
        try
        {
            confirmationId = await jopacc.Confirm(amount, row.InstructionId!, JopaccClient.IdempotencyKey(row.EndToEndId + "/confirmation"));
            var status = await jopacc.Status(row.MessageId!);
            var matches = status.MessageId == row.MessageId && status.InstructionId == row.InstructionId
                && status.EndToEndId == row.EndToEndId && status.Amount == amount && status.Currency == "JOD";
            if (!matches) throw new JopaccException("JoPACC's record does not match this payment.");
            if (!status.IsAccepted) throw new JopaccException("JoPACC has not accepted this payment.");
        }
        catch (JopaccException e)
        {
            row.Status = "Initiated";
            row.LastError = e.Message;
            row.UpdatedAt = Now;
            await db.SaveChangesAsync();
            return false;
        }

        await using (var tx = await db.Database.BeginTransactionAsync())
        {
            // Read the hold and the JoPACC row again under the lock: either may have changed during the network calls.
            var payment = await holds.Gate(id);
            await db.Entry(payment).ReloadAsync();
            await db.Entry(row).ReloadAsync();
            if (row.Status == "Paid")
            {
                await tx.CommitAsync();
                return true;
            }

            // Same rule as a Stripe payment: a valid hold is confirmed. If the hold closed while JoPACC
            // was confirming, the money still moved, so the payment is kept and flagged for the admin.
            if (await holds.CanFulfil(payment))
            {
                if (payment.BookingId is int bookingId)
                {
                    var booking = await db.Bookings.SingleAsync(b => b.Id == bookingId);
                    booking.Status = "Confirmed";
                    if (booking.ChallengeId is int challengeId) (await db.Challenges.SingleAsync(c => c.Id == challengeId)).Status = "Booked";
                }
                if (payment.RegistrationId is int registrationId)
                    (await db.TournamentRegistrations.SingleAsync(r => r.Id == registrationId)).Status = "Registered";
                await holds.ConfirmGameSeat(payment);
                await new NotificationService(db).Fulfilled(payment);
            }
            else
            {
                if (payment.Status == "Pending") await holds.Release(payment, true);
                await new NotificationService(db, actor).Review(payment);
                payment.FinancialReview = true;
            }
            payment.Status = "Paid";
            payment.PaidAt = Now;
            row.Status = "Paid";
            row.ConfirmationId = confirmationId;
            row.LastError = null;
            row.UpdatedAt = Now;
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        return true;
    }

    // Runs with the payment expiry worker: unfinished JoPACC payments follow their hold when it closes.
    public async Task Sweep()
    {
        if (!settings.Enabled) return;
        var rows = await db.JopaccPayments.Include(p => p.Payment)
            .Where(p => (p.Status == "Creating" || p.Status == "Initiated" || p.Status == "Failed")
                && (p.Payment.Status != "Pending" || p.Payment.HoldExpiresAt <= Now))
            .Take(100)
            .ToListAsync();
        foreach (var row in rows)
        {
            row.Status = EffectiveStatus(row, Now);
            row.UpdatedAt = Now;
        }
        await db.SaveChangesAsync();
    }

    // What the player is paying for, without any personal details.
    static string Reference(GatewayPayment payment) =>
        payment.BookingId is int bookingId ? $"KICKS booking #{bookingId}"
        : payment.GameParticipantId is int seatId ? $"KICKS open game place #{seatId}"
        : $"KICKS tournament entry #{payment.RegistrationId}";
}
