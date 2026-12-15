using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using Microsoft.EntityFrameworkCore;
using Stripe;
using Stripe.Checkout;
using KicksMvc.ViewModels;

namespace KicksMvc.Services.Payments;

public sealed class StripePaymentService(KicksDbContext db, SandboxSettings settings, FieldService fields, TimeProvider clock, CliqDemoSettings? demo = null, ILogger<StripePaymentService>? logger = null, JopaccSettings? jopacc = null)
{
    DateTimeOffset Now=>clock.GetUtcNow();
    string Scope=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(db.Database.GetDbConnection().DataSource+"/"+db.Database.GetDbConnection().Database)));
    public async Task<GatewayPayment?> Find(int actor,Guid id)=>await db.GatewayPayments.AsNoTracking().SingleOrDefaultAsync(p=>p.Id==id&&p.PayerId==actor);
    public async Task<Guid?> ForBooking(int actor,int id)=>await db.GatewayPayments.Where(p=>p.BookingId==id&&p.PayerId==actor).Select(p=>(Guid?)p.Id).SingleOrDefaultAsync();
    public async Task<Guid?> ForTournament(int actor,int id)=>await db.GatewayPayments.Where(p=>p.Registration!=null&&p.Registration.TournamentId==id&&p.PayerId==actor).OrderByDescending(p=>p.CreatedAt).Select(p=>(Guid?)p.Id).FirstOrDefaultAsync();
    // Minimal payer-scoped assistant projection. Never expose account/card/session data.
    public async Task<List<AssistantPaymentStatus>> AssistantStatuses(int actor)
    {
        var rows=await db.GatewayPayments.AsNoTracking().Where(p=>p.PayerId==actor).OrderByDescending(p=>p.CreatedAt).ThenBy(p=>p.Id).Take(12).Select(p=>new AssistantPaymentStatus(p.Id,p.Booking!=null?p.Booking.Field.Name:p.GameParticipant!=null?p.GameParticipant.Game.Title:p.Registration!.Tournament.Name,p.AmountJod,p.Status=="Pending"&&p.HoldExpiresAt<=Now?"Expired":p.Status,p.FinancialReview,p.CreatedAt)).ToListAsync();
        if(demo?.Enabled==true){var ids=rows.Select(p=>p.Id).ToArray();var simulations=await db.CliqDemoPayments.AsNoTracking().Include(c=>c.Payment).Where(c=>ids.Contains(c.PaymentId)).ToDictionaryAsync(c=>c.PaymentId);rows=rows.Select(p=>simulations.TryGetValue(p.Id,out var c)?p with{Status=CliqDemoPayment.Label(CliqDemoPaymentService.EffectiveStatus(c,Now))}:p).ToList();}
        return rows;
    }
    public async Task<PaymentHistoryPage> History(int page,bool review)
    {
        var all=db.GatewayPayments.AsNoTracking();
        all=all.Where(p=>!db.CliqDemoPayments.Any(c=>c.PaymentId==p.Id));
        var query=review?all.Where(p=>p.FinancialReview):all;
        var credited=BookingCommission.EligiblePayments(db,jopacc);
        var total=await query.CountAsync();page=Math.Min(page,Math.Max(1,(int)Math.Ceiling(total/20d)));
        var rows=await query.OrderByDescending(p=>p.CreatedAt).ThenBy(p=>p.Id).Skip((page-1)*20).Take(20)
            .Select(p=>new PaymentHistoryItem(p.Id,p.BookingId,p.RegistrationId,p.Booking!=null?p.Booking.Field.Name:p.GameParticipant!=null?p.GameParticipant.Game.Title:p.Registration!.Tournament.Name,
                db.Users.Where(u=>u.Id==p.PayerId).Select(u=>u.FullName).First(),p.AmountJod,p.AmountUsdCents,p.UsdPerJod,p.Status,p.FinancialReview,p.CreatedAt) {
                CommissionRate=p.Booking==null?null:p.Booking.CommissionRate,Commission=p.Booking==null?null:p.Booking.Commission,OwnerNet=p.Booking==null?null:p.Booking.OwnerNet,
                CommissionCredited=credited.Any(c=>c.Id==p.Id)
            }).ToListAsync();
        if(jopacc?.Enabled==true){var ids=rows.Select(r=>r.Id).ToArray();var viaJopacc=(await db.JopaccPayments.Where(j=>ids.Contains(j.PaymentId)).Select(j=>j.PaymentId).ToListAsync()).ToHashSet();rows=rows.Select(r=>viaJopacc.Contains(r.Id)?r with{ViaJopacc=true}:r).ToList();}
        return new(rows,total,page,20,await all.Where(p=>p.Status=="Paid").SumAsync(p=>(decimal?)p.AmountJod)??0m,await all.CountAsync(p=>p.FinancialReview),review) {
            PlatformCommissionJod=await credited.SumAsync(p=>(decimal?)p.Booking!.Commission)??0m,
            VenueNetJod=await credited.SumAsync(p=>(decimal?)p.Booking!.OwnerNet)??0m
        };
    }

    internal async Task<GatewayPayment> Gate(Guid id)
    {
        var target=await db.GatewayPayments.AsNoTracking().Where(p=>p.Id==id).Select(p=>new{p.BookingId,p.RegistrationId,Field=p.Booking!=null?p.Booking.FieldId:p.GameParticipant!=null?p.GameParticipant.Game.FieldId:p.Registration!.Tournament.FieldId,Tournament=p.Registration!=null?(int?)p.Registration.TournamentId:null,Team=p.Registration!=null?(int?)p.Registration.TeamId:p.Booking!=null&&p.Booking.Challenge!=null?p.Booking.Challenge.HostTeamId:null,Other=p.Booking!=null&&p.Booking.Challenge!=null?p.Booking.Challenge.OpponentTeamId:null}).SingleOrDefaultAsync()??throw new ActivityException("Payment not found.",404);
        // Match registration, challenge and captain-transfer lock ordering: teams -> field -> tournament -> payment.
        foreach(var team in new[]{target.Team,target.Other}.Where(x=>x!=null).Select(x=>x!.Value).Distinct().Order())
            await db.Teams.FromSqlInterpolated($"SELECT * FROM dbo.teams WITH(UPDLOCK,HOLDLOCK) WHERE id={team}").SingleAsync();
        await FieldOccupancy.Lock(db,target.Field);
        if(target.Tournament is int tid)await db.Tournaments.FromSqlInterpolated($"SELECT * FROM dbo.tournaments WITH(UPDLOCK,HOLDLOCK) WHERE id={tid}").SingleAsync();
        var p=await db.GatewayPayments.FromSqlInterpolated($"SELECT * FROM dbo.gateway_payments WITH(UPDLOCK,HOLDLOCK) WHERE Id={id}").SingleAsync();
        return p;
    }
    internal async Task<bool> CanFulfil(GatewayPayment p)
    {
        if(p.Status!="Pending"||p.HoldExpiresAt<=Now||!await db.Users.AnyAsync(u=>u.Id==p.PayerId&&u.Status=="Active")||!await db.UserRoles.AnyAsync(ur=>ur.UserId==p.PayerId&&db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name=="player")))return false;
        if(p.BookingId is int bid)return await db.Bookings.AnyAsync(b=>b.Id==bid&&b.UserId==p.PayerId&&b.Status=="Pending"&&b.PaymentDeadline>Now&&b.StartsAt>Now&&b.Price==p.AmountJod&&fields.PublicFields.Any(f=>f.Id==b.FieldId)&&
            (b.Challenge==null||b.Challenge.Status=="Awaiting payment"&&b.Challenge.HostTeam.CaptainId==p.PayerId&&b.Challenge.HostTeam.Format==b.Field.Format&&b.Challenge.OpponentTeam!=null&&b.Challenge.OpponentTeam.Format==b.Field.Format&&b.Challenge.OpponentTeam.Captain.Status=="Active"));
        if(p.GameParticipantId is int gid)return await IsCurrentGamePayment(p)&&await db.GameParticipants.AnyAsync(g=>g.Id==gid&&g.UserId==p.PayerId&&g.Status=="Pending"&&g.Game.Status=="Scheduled"&&g.Game.StartsAt>Now&&g.Game.PlayerFee==p.AmountJod&&fields.PublicFields.Any(f=>f.Id==g.Game.FieldId)&&g.Game.Participants.Count(x=>x.Status=="Joined"||x.Status=="Pending"&&db.GatewayPayments.Any(payment=>payment.GameParticipantId==x.Id&&payment.Status=="Pending"&&payment.HoldExpiresAt>Now))<=g.Game.Capacity);
        return await db.TournamentRegistrations.AnyAsync(r=>r.Id==p.RegistrationId&&r.Team.CaptainId==p.PayerId&&r.Team.Format==r.Tournament.Field.Format&&r.Status=="Pending"&&r.PaymentDeadline>Now&&r.Tournament.EntryFee==p.AmountJod&&r.Tournament.Status=="Scheduled"&&r.Tournament.DrawStartedAt==null&&r.Tournament.RegistrationClosesAt>Now&&fields.PublicFields.Any(f=>f.Id==r.Tournament.FieldId)&&
            !r.Players.Any(member=>!db.Users.Any(u=>u.Id==member.UserId&&u.Status=="Active"&&db.UserRoles.Any(ur=>ur.UserId==u.Id&&db.Roles.Any(role=>role.Id==ur.RoleId&&role.Name=="player")))));
    }
    // The filtered unique index permits one Pending payment per seat. Read stored state:
    // callers may already have marked the tracked payment Cancelled before releasing it.
    internal async Task<bool> IsCurrentGamePayment(GatewayPayment p)=>p.GameParticipantId!=null&&await db.GatewayPayments.AnyAsync(x=>x.GameParticipantId==p.GameParticipantId&&x.Id==p.Id&&x.Status=="Pending");
    internal async Task ConfirmGameSeat(GatewayPayment p)
    {
        if(p.GameParticipantId is int id)(await db.GameParticipants.SingleAsync(x=>x.Id==id)).Status="Joined";
    }
    internal async Task Release(GatewayPayment p,bool expired)
    {
        if(p.GameParticipantId is int gid&&await IsCurrentGamePayment(p))
        {
            var participant=await db.GameParticipants.SingleAsync(x=>x.Id==gid);
            if(participant.Status=="Pending")participant.Status="Left";
        }
        if(p.BookingId is int bid)
        {
            var b=await db.Bookings.SingleAsync(b=>b.Id==bid);
            if(b.Status=="Pending"){b.Status="Cancelled";b.CancelledAt=Now;b.CancellationReason=expired?"Expired":"Cancelled";if(!expired)b.CancelledBy=p.PayerId;}
            if(b.Status=="Cancelled"&&b.ChallengeId is int cid){var c=await db.Challenges.SingleAsync(c=>c.Id==cid);if(c.Status=="Awaiting payment")c.Status=expired?"Expired":"Cancelled";}
        }
        if(p.RegistrationId is int rid)
        {
            var r=await db.TournamentRegistrations.SingleAsync(r=>r.Id==rid);
            // An older expired payment must never withdraw a newer registration hold.
            if(r.Status=="Pending"&&r.PaymentDeadline==p.HoldExpiresAt){r.Status="Withdrawn";r.WithdrawnAt=Now;if(!expired)r.WithdrawnBy=p.PayerId;}
        }
    }
    // Administrator resolves a payment flagged for review by refunding it. Stripe TEST keys only (SandboxSettings),
    // and the idempotency key makes a repeated click return the same refund instead of paying out twice.
    // Tests replace the Stripe session lookup; when it is null the service always asks Stripe.
    public Func<string,Task<Session>>? SessionLookup { get; set; }
    public async Task<string> Refund(Guid id,int? actor=null)
    {
        await using var tx=await db.Database.BeginTransactionAsync();
        var p=await db.GatewayPayments.FromSqlInterpolated($"SELECT * FROM dbo.gateway_payments WITH(UPDLOCK,HOLDLOCK) WHERE Id={id}").SingleOrDefaultAsync()??throw new ActivityException("Payment not found.",404);
        if(p.Status=="Refunded")throw new ActivityException("This payment was already refunded.");
        if(p.Status!="Paid"||!p.FinancialReview)throw new ActivityException("Only paid payments that need review can be refunded here.");
        string refundId;
        var viaJopacc=jopacc?.Enabled==true&&await db.JopaccPayments.AnyAsync(j=>j.PaymentId==p.Id&&j.Status=="Paid");
        if(await db.CliqDemoPayments.AnyAsync(d=>d.PaymentId==p.Id))refundId="simulated";
        // The JoPACC sandbox has no refund call, so the admin's refund is recorded here only.
        else if(viaJopacc)refundId="jopacc-sandbox";
        else
        {
            var intent=await db.StripeCheckoutAttempts.Where(a=>a.PaymentId==p.Id&&a.Status=="Paid"&&a.PaymentIntentId!=null).Select(a=>a.PaymentIntentId).FirstOrDefaultAsync()
                ??throw new ActivityException("No Stripe payment was found for this record. Check it in the Stripe TEST dashboard.");
            var refund=await settings.Client().V1.Refunds.CreateAsync(new RefundCreateOptions{PaymentIntent=intent,Metadata=new(){["kicks_payment_id"]=p.Id.ToString()}},
                new RequestOptions{IdempotencyKey="kicks-refund-"+p.Id.ToString("N")});
            if(refund.Status is "failed" or "canceled")throw new ActivityException("Stripe did not complete this refund. Check it in the Stripe TEST dashboard.");
            refundId=refund.Id;
        }
        p.Status="Refunded";p.FinancialReview=false;p.RefundedAt=Now;p.RefundId=refundId;
        if(actor is int jopaccAdmin&&viaJopacc)KicksMvc.Services.Notices.Send(db,jopaccAdmin,[p.PayerId],$"Your CliQ payment of {p.AmountJod:0.00} JOD was refunded by the KICKS admin.",$"رجّعلك أدمن KICKS دفعتك عبر CliQ بقيمة {p.AmountJod:0.00} دينار.",Now);
        else if(actor is int admin)KicksMvc.Services.Notices.Send(db,admin,[p.PayerId],$"Your payment of {p.AmountJod:0.00} JOD was refunded by the KICKS admin. Card refunds usually reach your account within 5–10 business days.",$"رجّعلك أدمن KICKS دفعتك بقيمة {p.AmountJod:0.00} دينار. استرجاع البطاقة بيوصل حسابك عادةً خلال 5 لـ 10 أيام عمل.",Now);
        await db.SaveChangesAsync();await tx.CommitAsync();
        return refundId;
    }
    public async Task CancelUnpaid(int actor,Guid id)
    {
        await using var tx=await db.Database.BeginTransactionAsync();var p=await Gate(id);
        if(p.PayerId!=actor)throw new ActivityException("Payment not found.",404);
        if(p.Status=="Paid")throw new ActivityException("Use the booking or tournament cancellation rules. Paid cancellations require manual financial review.");
        if(p.Status=="Pending"){p.Status="Cancelled";await Release(p,false);await db.SaveChangesAsync();}await tx.CommitAsync();
        await CloseSessions(id);
    }
    public async Task<string> Checkout(int actor,Guid id,bool embedded=false)
    {
        settings.SigningSecret();var baseUrl=settings.BaseUrl();var client=settings.Client();
        Guid attemptId;
        DateTimeOffset attemptCreated;
        GatewayPayment snapshot;
        string? existingSession;
        await using(var tx=await db.Database.BeginTransactionAsync())
        {
            var p=await Gate(id);if(p.PayerId!=actor)throw new ActivityException("Payment not found.",404);
            if(demo?.Enabled==true&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==id))throw new ActivityException("This hold uses CliQ local simulation. Open its demo payment page.",409);
            if(jopacc?.Enabled==true&&await db.JopaccPayments.AnyAsync(j=>j.PaymentId==id))throw new ActivityException("This hold uses JoPACC CliQ. Open its payment page.",409);
            if(!await CanFulfil(p))throw new ActivityException("This checkout hold is no longer available. Refresh its status.");
            var attempt=await db.StripeCheckoutAttempts.Where(a=>a.PaymentId==id&&(a.Status=="Creating"||a.Status=="Open")).OrderByDescending(a=>a.CreatedAt).FirstOrDefaultAsync();
            // A session that never opened must have a fresh Stripe creation window.
            // It has no published session URL and cannot be used by the customer.
            if(attempt is {Status:"Creating",SessionId:null}&&attempt.CreatedAt<Now.AddMinutes(-1))
            {
                attempt.Status="Expired";
                attempt=null;
            }
            if(attempt is null){attempt=new(){PaymentId=id,CreatedAt=Now};db.StripeCheckoutAttempts.Add(attempt);await db.SaveChangesAsync();}
            attemptId=attempt.Id;attemptCreated=attempt.CreatedAt;existingSession=attempt.SessionId;snapshot=p;await tx.CommitAsync();
        }
        // Never hold a SQL transaction across the network. Retries always use this durable attempt key.
        Session session;
        try
        {
            var balance=await client.V1.Balance.GetAsync();if(balance.Livemode)throw new ActivityException("Only Stripe sandbox is permitted.",503);
            session=existingSession is not null?await client.V1.Checkout.Sessions.GetAsync(existingSession):await client.V1.Checkout.Sessions.CreateAsync(new SessionCreateOptions
            {
                Mode="payment",AllowedPaymentMethodTypes=["card"],AdaptivePricing=new(){Enabled=false},ClientReferenceId=id.ToString("N"),
                UiMode=embedded?"elements":null,
                SuccessUrl=embedded?null:baseUrl+"/payments/"+id+"?return=success",CancelUrl=embedded?null:baseUrl+"/payments/"+id+"?return=cancel",
                ReturnUrl=embedded?baseUrl+"/payments/"+id+"?return=stripe":null,
                // Stripe requires at least 30 minutes from API creation. SQL owns the exact 30-minute
                // hold; the worker explicitly expires Checkout then. One minute is transport margin.
                ExpiresAt=attemptCreated.AddMinutes(31).UtcDateTime,
                Metadata=new(){{"kicks_payment",id.ToString("N")},{"kicks_attempt",attemptId.ToString("N")},{"kicks_payer",actor.ToString(CultureInfo.InvariantCulture)},{"kicks_scope",Scope}},
                PaymentIntentData=new(){Metadata=new(){{"kicks_payment",id.ToString("N")},{"kicks_attempt",attemptId.ToString("N")},{"kicks_scope",Scope}}},
                LineItems=[new(){Quantity=1,PriceData=new(){Currency="usd",UnitAmount=snapshot.AmountUsdCents,
                    ProductData=new(){Name="KICKS sandbox reservation",Description=$"{snapshot.AmountJod:0.00} JOD at {snapshot.UsdPerJod:0.######} USD/JOD (test only)"}}}]
            },new RequestOptions{IdempotencyKey=(embedded?"kicks-checkout-elements-":"kicks-checkout-")+attemptId.ToString("N")});
        }
        catch(ActivityException){throw;}
        catch(Exception e){logger?.LogError("Stripe checkout could not open for payment {PaymentId}: {Reason}",id,PaymentLog.Describe(e));throw new ActivityException("The payment page could not open. Try again from this page.",503);}
        if(session.Livemode||session.Currency!="usd"||session.AmountTotal!=snapshot.AmountUsdCents||
           (session.UiMode is "elements" or "embedded_page" or "embedded"?string.IsNullOrWhiteSpace(session.ClientSecret):
             string.IsNullOrWhiteSpace(session.Url)||!Uri.TryCreate(session.Url,UriKind.Absolute,out var checkoutUrl)||checkoutUrl.Scheme!="https"||checkoutUrl.Host!="checkout.stripe.com"))
            throw new ActivityException("Stripe returned an unexpected sandbox session.",503);
        db.ChangeTracker.Clear(); // Reload state changed by webhooks/cancellation while the API call was in flight.
        await using(var tx=await db.Database.BeginTransactionAsync())
        {
            var p=await Gate(id);var attempt=await db.StripeCheckoutAttempts.SingleAsync(a=>a.Id==attemptId);
            if(attempt.SessionId is not null&&attempt.SessionId!=session.Id)throw new ActivityException("Checkout reference conflict.");
            attempt.SessionId=session.Id;attempt.PaymentIntentId=session.PaymentIntentId;if(attempt.Status=="Creating")attempt.Status="Open";
            await db.SaveChangesAsync();await tx.CommitAsync();
            if(!await CanFulfil(p)){await CloseSessions(id);throw new ActivityException("The hold ended while checkout was opening. No reservation was confirmed.");}
        }
        return session.UiMode is "elements" or "embedded_page" or "embedded"?"/payments/"+id+"/card":session.Url;
    }
    public async Task<object> EmbeddedSession(int actor,Guid id)
    {
        var p=await Find(actor,id)??throw new ActivityException("Payment not found.",404);
        if(p.Status!="Pending"||p.HoldExpiresAt<=Now)throw new ActivityException("This payment hold has closed. Review its status.",409);
        var attempt=await db.StripeCheckoutAttempts.AsNoTracking().Where(a=>a.PaymentId==id&&a.Status=="Open"&&a.SessionId!=null).OrderByDescending(a=>a.CreatedAt).FirstOrDefaultAsync()
            ??throw new ActivityException("Start checkout from your reservation first.",409);
        var session=await settings.Client().V1.Checkout.Sessions.GetAsync(attempt.SessionId);
        if(!Matches(session,p,attempt,Scope)||session.UiMode is not ("elements" or "embedded_page" or "embedded")||session.Status!="open"||string.IsNullOrWhiteSpace(session.ClientSecret))
            throw new ActivityException("This checkout is unavailable. Review the payment status.",409);
        return new{uiMode=session.UiMode,clientSecret=session.ClientSecret,publishableKey=settings.PublishableKey()};
    }
    static bool Matches(Session s,GatewayPayment p,StripeCheckoutAttempt a,string scope)=>!s.Livemode&&(a.SessionId is null||s.Id==a.SessionId)&&s.ClientReferenceId==p.Id.ToString("N")&&s.AmountTotal==p.AmountUsdCents&&s.Currency==p.Currency&&s.Metadata?.GetValueOrDefault("kicks_payment")==p.Id.ToString("N")&&s.Metadata?.GetValueOrDefault("kicks_attempt")==a.Id.ToString("N")&&s.Metadata?.GetValueOrDefault("kicks_payer")==p.PayerId.ToString(CultureInfo.InvariantCulture)&&s.Metadata?.GetValueOrDefault("kicks_scope")==scope;

    public async Task Receive(Event stripeEvent)
    {
        if(stripeEvent.Livemode)throw new ActivityException("Only test-mode events are accepted.",400);
        // The signed event must match the session bound to our own durable attempt, not just metadata.
        var supplied=stripeEvent.Data.Object as Session;
        var attempt=supplied is null?null:await db.StripeCheckoutAttempts.AsNoTracking().SingleOrDefaultAsync(a=>a.SessionId==supplied.Id);
        if(attempt is null&&supplied is not null&&Guid.TryParse(supplied.Metadata?.GetValueOrDefault("kicks_attempt"),out var recovering))
            attempt=await db.StripeCheckoutAttempts.AsNoTracking().SingleOrDefaultAsync(a=>a.Id==recovering&&a.SessionId==null);
        // Shared sandbox accounts can emit unrelated events. Never write them into this database.
        // A declined card leaves its open Checkout/hold retryable; only a paid Session can fulfil it.
        if(attempt is null)return;
        Session? latest=null;
        if(attempt is not null)
        {
            try{latest=SessionLookup is null?await settings.Client().V1.Checkout.Sessions.GetAsync(supplied!.Id):await SessionLookup(supplied!.Id);}
            catch(Exception e){logger?.LogWarning("Stripe confirmation for event {EventId} failed; Stripe will retry: {Reason}",stripeEvent.Id,PaymentLog.Describe(e));throw new ActivityException("Sandbox confirmation is temporarily unavailable; delivery can be retried.",503);}
        }
        await using var tx=await db.Database.BeginTransactionAsync();
        var eventKey="kicks-stripe-event-"+stripeEvent.Id;
        await db.Database.ExecuteSqlInterpolatedAsync($"DECLARE @result int; EXEC @result=sys.sp_getapplock @Resource={eventKey},@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000; IF @result<0 THROW 51000,'Webhook busy',1;");
        if(await db.StripeWebhookEvents.AnyAsync(w=>w.EventId==stripeEvent.Id)){await tx.CommitAsync();return;}
        var outcome="Unrelated";
        if(attempt is not null&&supplied is not null&&latest is not null)
        {
            var p=await Gate(attempt.PaymentId);var a=await db.StripeCheckoutAttempts.SingleAsync(a=>a.Id==attempt.Id);
            if(a.SessionId is null&&Matches(supplied,p,a,Scope)&&Matches(latest,p,a,Scope))a.SessionId=latest.Id;
            if(!Matches(supplied,p,a,Scope)||!Matches(latest,p,a,Scope))outcome="RejectedReferencesOrAmount";
            else if(p.Status=="Paid")outcome="AlreadyPaid";
            else if(p.Status=="Refunded")outcome="AlreadyRefunded";
            else if(stripeEvent.Type is "checkout.session.completed" or "checkout.session.async_payment_succeeded" && latest.Status=="complete"&&latest.PaymentStatus=="paid"&&!string.IsNullOrWhiteSpace(latest.PaymentIntentId))
            {
                var valid=await CanFulfil(p);
                if(valid)
                {
                    if(p.BookingId is int bid){var b=await db.Bookings.SingleAsync(b=>b.Id==bid);b.Status="Confirmed";
                        if(b.ChallengeId is int cid){var c=await db.Challenges.SingleAsync(c=>c.Id==cid);c.Status="Booked";}}
                    if(p.RegistrationId is int rid){var r=await db.TournamentRegistrations.SingleAsync(r=>r.Id==rid);r.Status="Registered";}
                    await ConfirmGameSeat(p);
                }
                else {await Release(p,true);p.FinancialReview=true;}
                p.Status="Paid";p.PaidAt=Now;a.Status="Paid";a.PaymentIntentId=latest.PaymentIntentId;outcome=valid?"Fulfilled":"PaidNeedsManualReview";
            }
            else if(latest.Status=="expired")
            {
                if(p.Status=="Pending"){await Release(p,true);p.Status="Expired";}a.Status="Expired";outcome="Expired";
            }
            else outcome="AwaitingPayment";
        }
        db.StripeWebhookEvents.Add(new(){EventId=stripeEvent.Id,EventType=stripeEvent.Type,ProcessedAt=Now,Outcome=outcome});
        await db.SaveChangesAsync();await tx.CommitAsync();
    }
    public async Task Sweep()
    {
        var ids=await db.GatewayPayments.AsNoTracking().Where(p=>p.Status=="Pending"&&p.HoldExpiresAt<=Now).OrderBy(p=>p.HoldExpiresAt).Take(50).Select(p=>p.Id).ToListAsync();
        foreach(var id in ids)
        {
            await using var tx=await db.Database.BeginTransactionAsync();var p=await Gate(id);
            if(p.Status=="Pending"&&p.HoldExpiresAt<=Now){await Release(p,true);p.Status="Expired";await db.SaveChangesAsync();}await tx.CommitAsync();
        }
        var close=await db.StripeCheckoutAttempts.AsNoTracking().Where(a=>(a.Status=="Open"||a.Status=="Creating")&&(a.Payment.Status=="Expired"||a.Payment.Status=="Cancelled")).OrderBy(a=>a.CreatedAt).Take(50).Select(a=>a.PaymentId).Distinct().ToListAsync();
        foreach(var id in close)await CloseSessions(id);
    }
    // Best effort, after the cancellation committed. Only payments that are really cancelled are closed; the sweep retries the rest.
    public async Task CloseCancelled(IEnumerable<Guid> ids)
    {
        var list=ids.Distinct().ToList();if(list.Count==0)return;
        var confirmed=await db.GatewayPayments.AsNoTracking().Where(p=>list.Contains(p.Id)&&p.Status=="Cancelled").Select(p=>p.Id).ToListAsync();
        foreach(var id in confirmed)await CloseSessions(id);
    }
    async Task CloseSessions(Guid paymentId)
    {
        var attempts=await db.StripeCheckoutAttempts.AsNoTracking().Where(a=>a.PaymentId==paymentId&&a.Status=="Open"&&a.SessionId!=null).ToListAsync();
        foreach(var a in attempts)
        {
            Session result;try{var client=settings.Client();result=await client.V1.Checkout.Sessions.GetAsync(a.SessionId!);if(result.Status=="open")result=await client.V1.Checkout.Sessions.ExpireAsync(a.SessionId!);}
            catch(Exception e){logger?.LogWarning("Closing checkout for payment {PaymentId} will retry: {Reason}",paymentId,PaymentLog.Describe(e));continue;} // Retry next sweep. Logs only a masked one-line reason; a timeout is never treated as payment success.
            if(result.Livemode)continue;
            if(result.Status=="expired")await db.StripeCheckoutAttempts.Where(x=>x.Id==a.Id&&x.Status=="Open").ExecuteUpdateAsync(s=>s.SetProperty(x=>x.Status,"Expired"));
            // Completed sessions are confirmed only by a signed webhook; no redirect/poll fulfilment.
        }
    }
}
