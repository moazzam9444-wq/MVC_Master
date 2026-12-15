using KicksMvc.Data;
using KicksMvc.Services.Activities;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services.Payments;

// One payer-scoped adapter; the existing providers still own all fulfilment and locking.
public sealed class PaymentSelectionService(KicksDbContext db, StripePaymentService stripe, CliqDemoPaymentService cliq, CliqDemoSettings demo, TimeProvider clock, JopaccPaymentService jopacc, JopaccSettings jopaccSettings)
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
        var viaJopacc=await jopacc.Exists(id);
        // Once a hold starts with one method it stays with that method.
        var selected=simulated?"cliq":viaJopacc?"jopacc":p.StripeStarted?"stripe":null;
        return new {p.Id,p.AmountJod,p.AmountUsdCents,p.Summary,p.Status,p.HoldExpiresAt,Active=p.Status=="Pending"&&p.HoldExpiresAt>clock.GetUtcNow(),
            StripeAvailable=!simulated&&!viaJopacc,CliqAvailable=demo.Enabled&&!p.StripeStarted&&!viaJopacc,
            JopaccAvailable=jopaccSettings.Enabled&&!p.StripeStarted&&!simulated,SelectedMethod=selected};
    }

    public async Task<string> Start(int actor,Guid id,string? method)
    {
        if(method is not ("stripe" or "cliq" or "jopacc"))throw new ActivityException("Select Stripe, CliQ or JoPACC.",400);
        var p=await stripe.Find(actor,id)??throw new ActivityException("Payment not found.",404);
        if(p.Status!="Pending"||p.HoldExpiresAt<=clock.GetUtcNow())throw new ActivityException("This payment hold has closed. Review its status.",409);
        if(method=="stripe")return await stripe.Checkout(actor,id,embedded:true);
        if(method=="jopacc"){await jopacc.Start(actor,id);return "/payments/jopacc/"+id;}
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
