using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services.Payments;

// Booking creation snapshot, never an extra customer charge or a gateway transfer.
public static class BookingCommission
{
    // One eligibility definition for the admin ledger and owner revenue projections.
    // A booking counts when it was paid through Stripe, or through the JoPACC sandbox with a confirmation.
    // The local CliQ simulation never counts. JoPACC is only checked when it is on, because a database
    // that never enabled it has no jopacc_payments table.
    public static IQueryable<GatewayPayment> EligiblePayments(KicksDbContext db, JopaccSettings? jopacc = null)
    {
        var withJopacc = jopacc?.Enabled == true;
        return db.GatewayPayments.AsNoTracking().Where(p => p.Booking != null && p.Status == "Paid" && !p.FinancialReview
            && (p.Booking.Status == "Confirmed" || p.Booking.Status == "Completed")
            && !db.CliqDemoPayments.Any(c => c.PaymentId == p.Id)
            && (p.Attempts.Any(a => a.Status == "Paid" && a.SessionId != null && a.PaymentIntentId != null)
                || (withJopacc && db.JopaccPayments.Any(j => j.PaymentId == p.Id && j.Status == "Paid" && j.ConfirmationId != null))));
    }

    public static async Task Apply(KicksDbContext db, Booking booking)
    {
        var rate = await db.Settings.AsNoTracking().Where(s => s.Id == 1)
            .Select(s => (decimal?)s.CommissionRate).SingleOrDefaultAsync() ?? 10m;
        if (rate is < 0 or > 100 || decimal.Round(rate, 2) != rate)
            throw new InvalidOperationException("Booking commission configuration is invalid.");
        booking.CommissionRate = booking.Price > 0 ? rate : 0;
        booking.Commission = decimal.Round(booking.Price * booking.CommissionRate / 100m, 2, MidpointRounding.AwayFromZero);
        booking.OwnerNet = booking.Price - booking.Commission;
    }
}
