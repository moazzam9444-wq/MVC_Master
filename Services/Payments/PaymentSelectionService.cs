using KicksMvc.Data;
using KicksMvc.Services.Activities;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services.Payments;

// One payer-scoped adapter; the existing providers still own all fulfilment and locking.
public sealed class PaymentSelectionService(KicksDbContext db, StripePaymentService stripe, CliqDemoPaymentService cliq, CliqDemoSettings demo, TimeProvider clock)
{
    public async Task<Guid> Resolve(int actor, PaymentReference reference)
    {
        if ((reference.PaymentId.HasValue?1:0)+(reference.BookingId.HasValue?1:0)+(reference.TournamentId.HasValue?1:0)!=1)
            throw new ActivityException("Choose one payment reference.",400);
        var id=reference.PaymentId ?? (reference.BookingId is int bid?await stripe.ForBooking(actor,bid):await stripe.ForTournament(actor,reference.TournamentId!.Value));
        if(id is not Guid key || await stripe.Find(actor,key) is null)throw new ActivityException("Payment not found.",404);
        return key;
    }

    public async Task<object> Describe(int actor,Guid id)
    {
        var p=await db.GatewayPayments.AsNoTracking().Where(p=>p.Id==id&&p.PayerId==actor).Select(p=>new{
            p.Id,p.AmountJod,p.AmountUsdCents,p.Status,p.HoldExpiresAt,
            Summary=p.Booking!=null?p.Booking.Field.Name:p.GameParticipant!=null?p.GameParticipant.Game.Title:p.Registration!.Tournament.Name,
            StripeStarted=db.StripeCheckoutAttempts.Any(a=>a.PaymentId==p.Id)
        }).SingleOrDefaultAsync()??throw new ActivityException("Payment not found.",404);
        var simulated=demo.Enabled&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==id);
        return new {p.Id,p.AmountJod,p.AmountUsdCents,p.Summary,p.Status,p.HoldExpiresAt,Active=p.Status=="Pending"&&p.HoldExpiresAt>clock.GetUtcNow(),
            StripeAvailable=!simulated,CliqAvailable=demo.Enabled&&!p.StripeStarted,SelectedMethod=simulated?"cliq":p.StripeStarted?"stripe":null};
    }

    public async Task<string> Start(int actor,Guid id,string? method)
    {
        if(method is not ("stripe" or "cliq"))throw new ActivityException("Select Stripe or CliQ.",400);
        var p=await stripe.Find(actor,id)??throw new ActivityException("Payment not found.",404);
        if(p.Status!="Pending"||p.HoldExpiresAt<=clock.GetUtcNow())throw new ActivityException("This payment hold has closed. Review its status.",409);
        if(method=="stripe")return await stripe.Checkout(actor,id,embedded:true);
        await cliq.Start(actor,id);return "/payments/cliq/"+id;
    }
}

public sealed class PaymentReference
{
    public Guid? PaymentId {get;set;}
    public int? BookingId {get;set;}
    public int? TournamentId {get;set;}
    public string? Method {get;set;}
}
