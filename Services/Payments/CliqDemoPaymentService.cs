using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services.Payments;

public sealed class CliqDemoPaymentService(KicksDbContext db, StripePaymentService stripe, CliqDemoSettings settings, TimeProvider clock, JopaccSettings? jopacc = null)
{
    DateTimeOffset Now => clock.GetUtcNow();
    void Enabled() { if (!settings.Enabled) throw new ActivityException("CliQ simulation is unavailable.", 404); }

    public async Task<CliqDemoPayment?> Find(int actor, Guid id)
    {
        Enabled();
        return await db.CliqDemoPayments.AsNoTracking().Include(p => p.Payment).ThenInclude(p=>p.Booking).Include(p=>p.Payment).ThenInclude(p=>p.Registration).Include(p=>p.Payment).ThenInclude(p=>p.GameParticipant).SingleOrDefaultAsync(p => p.PaymentId == id && p.Payment.PayerId == actor);
    }
    public async Task<bool> CanStart(Guid id) => settings.Enabled && !await db.StripeCheckoutAttempts.AnyAsync(a => a.PaymentId == id) && !await UsesJopacc(id);
    // A hold paid or being paid through JoPACC must never also be simulated.
    async Task<bool> UsesJopacc(Guid id) => jopacc?.Enabled == true && await db.JopaccPayments.AnyAsync(j => j.PaymentId == id);

    public static string EffectiveStatus(CliqDemoPayment p, DateTimeOffset now) => p.Status is "Pending" or "Failed"
        ? p.Payment.Status == "Expired" || p.Payment.HoldExpiresAt <= now ? "Expired" : p.Payment.Status != "Pending" ? "Cancelled" : p.Status
        : p.Status;

    public async Task Start(int actor, Guid id)
    {
        Enabled();
        await using var tx = await db.Database.BeginTransactionAsync();
        var payment = await stripe.Gate(id);
        if (payment.PayerId != actor) throw new ActivityException("Payment not found.", 404);
        if (await db.CliqDemoPayments.AnyAsync(p => p.PaymentId == id)) { await tx.CommitAsync(); return; }
        if (!await stripe.CanFulfil(payment)) throw new ActivityException("This reservation hold is no longer available.", 409);
        // Any Stripe attempt may still receive a delayed callback. Never race it with a simulator.
        if (await db.StripeCheckoutAttempts.AnyAsync(a => a.PaymentId == id))
            throw new ActivityException("Stripe checkout has already started. Cancel that unpaid hold and create a new reservation to choose CliQ demo.", 409);
        if (await UsesJopacc(id)) throw new ActivityException("This hold uses JoPACC CliQ. Open its payment page.", 409);
        db.CliqDemoPayments.Add(new() { PaymentId = id, CreatedAt = Now, UpdatedAt = Now });
        await db.SaveChangesAsync(); await tx.CommitAsync();
    }

    public async Task Outcome(int actor, Guid id, string outcome, int expectedAttempt)
    {
        Enabled();
        if (outcome is not ("success" or "failure" or "cancel" or "expire")) throw new ActivityException("Choose a supported demo outcome.", 400);
        await using var tx = await db.Database.BeginTransactionAsync();
        var payment = await stripe.Gate(id);
        if (payment.PayerId != actor) throw new ActivityException("Payment not found.", 404);
        var demo = await db.CliqDemoPayments.SingleOrDefaultAsync(p => p.PaymentId == id) ?? throw new ActivityException("CliQ demo not found.", 404);
        if (demo.Status is not ("Pending" or "Failed") || demo.Attempts != expectedAttempt) { await tx.CommitAsync(); return; }
        if(await db.StripeCheckoutAttempts.AnyAsync(a=>a.PaymentId==id))throw new ActivityException("Stripe checkout already exists for this hold; local simulation cannot confirm it.",409);
        if (await UsesJopacc(id)) throw new ActivityException("This hold uses JoPACC CliQ; local simulation cannot confirm it.", 409);
        if (!await stripe.CanFulfil(payment))
        {
            demo.Status = payment.HoldExpiresAt <= Now || payment.Status == "Expired" ? "Expired" : "Cancelled";
            if (payment.Status == "Pending") { payment.Status = demo.Status; await stripe.Release(payment, demo.Status == "Expired"); }
        }
        else
        {
            demo.Attempts++;
            if (outcome == "failure") demo.Status = "Failed"; // Reservation stays held; a deliberate retry is possible.
            else if (outcome == "success")
            {
                if (payment.BookingId is int bid)
                {
                    var booking = await db.Bookings.SingleAsync(b => b.Id == bid); booking.Status = "Confirmed";
                    if (booking.ChallengeId is int cid) (await db.Challenges.SingleAsync(c => c.Id == cid)).Status = "Booked";
                }
                if (payment.RegistrationId is int rid) (await db.TournamentRegistrations.SingleAsync(r => r.Id == rid)).Status = "Registered";
                await stripe.ConfirmGameSeat(payment);
                await new NotificationService(db).Fulfilled(payment);
                demo.Status = "SimulatedPaid";
                // Close the unused Stripe option. Do NOT create a Paid gateway row/event/capture.
                payment.Status = "Cancelled";
            }
            else
            {
                var expired = outcome == "expire";
                if (expired)
                {
                    var expiry = Now;
                    payment.HoldExpiresAt = expiry;
                    if (payment.BookingId is int bid) (await db.Bookings.SingleAsync(b => b.Id == bid)).PaymentDeadline = expiry;
                    if (payment.RegistrationId is int rid) (await db.TournamentRegistrations.SingleAsync(r => r.Id == rid)).PaymentDeadline = expiry;
                }
                demo.Status = expired ? "Expired" : "Cancelled"; payment.Status = demo.Status;
                await stripe.Release(payment, expired);
            }
        }
        demo.UpdatedAt = Now;
        await db.SaveChangesAsync(); await tx.CommitAsync();
    }

    public async Task Sweep()
    {
        if (!settings.Enabled) return;
        // The existing worker releases expired reservations first. Mirror only nonfinal simulations.
        var rows = await db.CliqDemoPayments.Include(p => p.Payment).Where(p => (p.Status == "Pending" || p.Status == "Failed") &&
            (p.Payment.Status != "Pending" || p.Payment.HoldExpiresAt <= Now)).Take(100).ToListAsync();
        foreach (var row in rows) { row.Status = EffectiveStatus(row, Now); row.UpdatedAt = Now; }
        await db.SaveChangesAsync();
    }

    public async Task<List<CliqDemoPayment>> History()
    {
        Enabled();
        return await db.CliqDemoPayments.AsNoTracking().Include(p => p.Payment).OrderByDescending(p => p.CreatedAt).Take(100).ToListAsync();
    }
}
