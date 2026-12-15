using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

// Booking fair-use limits, the booking window, archive protection and closing payments on cancel.
// Uses its own accounts and fields only, and removes them at the end.
static class FairUseTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();
  var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();
  var bookings=scope.ServiceProvider.GetRequiredService<BookingService>();var fields=scope.ServiceProvider.GetRequiredService<FieldService>();
  var reservations=scope.ServiceProvider.GetRequiredService<PaymentReservations>();var stripe=scope.ServiceProvider.GetRequiredService<StripePaymentService>();
  var userIds=new List<int>();var fieldIds=new List<int>();int passed=0;
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);passed++;Console.WriteLine("PASS: "+label);}
  async Task Rejects(Func<Task> act,string contains,string label)
  {
   try{await act();}catch(Exception e)when(e.Message.Contains(contains)){Check(true,label);return;}
   throw new Exception("FAIL: "+label+" (no rejection)");
  }
  async Task<User> Actor(string role)
  {
   var email="fair-use-"+Guid.NewGuid().ToString("N")+"@example.test";var u=new User{UserName=email,Email=email,FullName="Fair use "+role,Status="Active",EmailConfirmed=true};
   if(!(await users.CreateAsync(u,"FairUse2026!x")).Succeeded)throw new Exception("fixture user");await users.AddToRoleAsync(u,role);userIds.Add(u.Id);return u;
  }
  async Task<Field> Venue(User owner,decimal price)
  {
   var f=new Field{OwnerId=owner.Id,Name="Fair use pitch "+fieldIds.Count,City="Amman",Area="QA",Description="Fair use test",HourlyPrice=price,Format="5v5"};
   db.Fields.Add(f);await db.SaveChangesAsync();fieldIds.Add(f.Id);return f;
  }
  var today=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime);var day=today.AddDays(3);
  try
  {
   var owner=await Actor("owner");var player=await Actor("player");
   var paid=new List<Field>();for(var i=0;i<4;i++)paid.Add(await Venue(owner,20));var free=await Venue(owner,0);var empty=await Venue(owner,20);
   async Task<BookingDisplay> Book(Field f,int hour,DateOnly date)
   {
    var quote=await bookings.QuoteAsync(player.Id,new(){FieldId=f.Id,Date=date,Hour=hour,DurationMinutes=60});
    return (await bookings.CreateAsync(player.Id,quote.QuoteToken)).Booking;
   }
   Check((await bookings.QuoteAsync(player.Id,new(){FieldId=free.Id,Date=today.AddDays(BookingService.MaxDaysAhead),Hour=15,DurationMinutes=60})).QuoteToken.Length>0,"a date exactly at the booking window can be quoted");
   await Rejects(()=>bookings.QuoteAsync(player.Id,new(){FieldId=free.Id,Date=today.AddDays(BookingService.MaxDaysAhead+1),Hour=15,DurationMinutes=60}),"days ahead","a date past the booking window cannot be quoted");
   await Rejects(()=>bookings.AvailabilityAsync(free.Id,today.AddDays(BookingService.MaxDaysAhead+1)),"days ahead","availability is not offered past the booking window");
   var holds=new List<BookingDisplay>();for(var i=0;i<BookingService.MaxUnpaidHolds;i++)holds.Add(await Book(paid[i],15,day));
   Check(holds.All(h=>h.Status=="Pending"),"a player can hold up to the unpaid limit");
   await Rejects(()=>Book(paid[3],15,day),"unpaid reservations","one more unpaid hold is refused");
   var extra=BookingService.MaxUpcoming-BookingService.MaxUnpaidHolds;
   for(var i=0;i<extra;i++)Check((await Book(free,15+i,day)).Status=="Confirmed","free reservation "+(i+1)+" is still allowed under the upcoming limit");
   await Rejects(()=>Book(free,15+extra,day),"upcoming reservations","a reservation past the upcoming limit is refused");
   db.ChangeTracker.Clear();var version=(await fields.GetAsync(free.Id,owner.Id))!.Version!;
   await Rejects(()=>fields.SetArchivedAsync(owner.Id,free.Id,version,true),"upcoming reservation","a field with upcoming reservations cannot be archived");
   db.ChangeTracker.Clear();Check(!(await db.Fields.AsNoTracking().SingleAsync(f=>f.Id==free.Id)).IsArchived,"the refused field stays listed");
   db.ChangeTracker.Clear();var emptyVersion=(await fields.GetAsync(empty.Id,owner.Id))!.Version!;
   Check(await fields.SetArchivedAsync(owner.Id,empty.Id,emptyVersion,true),"a field without upcoming reservations can still be archived");
   db.ChangeTracker.Clear();var archivedVersion=(await fields.GetAsync(empty.Id,owner.Id))!.Version!;
   Check(await fields.SetArchivedAsync(owner.Id,empty.Id,archivedVersion,false),"an archived field can always be restored");
   var hold=holds[0];var paymentId=await db.GatewayPayments.Where(p=>p.BookingId==hold.Id).Select(p=>p.Id).SingleAsync();
   Check(await bookings.CancelAsync(hold.Id,owner.Id,true,hold.Version),"the field owner cancels an unpaid hold");
   db.ChangeTracker.Clear();Check(await db.Notifications.AnyAsync(n=>n.UserId==player.Id&&n.Type=="booking.cancelled"&&n.Data.Contains("\"id\":"+hold.Id+",")),"the player gets a notification when the owner cancels their reservation");
   Check(reservations.Cancelled.Contains(paymentId),"the cancelled payment is queued for closing its checkout page");
   await stripe.CloseCancelled(reservations.Cancelled.Append(Guid.NewGuid()));
   db.ChangeTracker.Clear();Check(await db.GatewayPayments.AnyAsync(p=>p.Id==paymentId&&p.Status=="Cancelled"),"closing checkout pages leaves the cancelled payment cancelled");
   Check((await Book(paid[3],15,day)).Status=="Pending","after cancelling, the player can hold another time");
   var own=holds[1];var ownPayment=await db.GatewayPayments.Where(p=>p.BookingId==own.Id).Select(p=>p.Id).SingleAsync();
   Check(own.CanCancel,"the player sees Cancel on their own unpaid hold");
   db.ChangeTracker.Clear();Check(await bookings.CancelAsync(own.Id,player.Id,false,own.Version),"the player cancels their own unpaid hold");
   db.ChangeTracker.Clear();Check(!await db.Notifications.AnyAsync(n=>n.UserId==player.Id&&n.Type=="booking.cancelled"&&n.Data.Contains("\"id\":"+own.Id+",")),"no notice when the player cancels their own reservation");
   db.ChangeTracker.Clear();Check(await db.Bookings.AnyAsync(b=>b.Id==own.Id&&b.Status=="Cancelled")&&await db.GatewayPayments.AnyAsync(p=>p.Id==ownPayment&&p.Status=="Cancelled"),"the hold and its payment are both cancelled");
   Check(reservations.Cancelled.Contains(ownPayment),"its checkout page is queued for closing");
   // Paid prices below Stripe's 0.50 JOD minimum are refused for fields, open games and tournaments; 0 (free) and 0.50 are accepted.
   var games=scope.ServiceProvider.GetRequiredService<KicksMvc.Services.Activities.OpenGameService>();var cups=scope.ServiceProvider.GetRequiredService<KicksMvc.Services.Tournaments.TournamentService>();
   FieldInputViewModel Pitch(decimal price)=>new(){Name="Price floor pitch",City="Amman",Area="QA",Description="Price floor test field",Format="5v5",HourlyPrice=price};
   await Rejects(()=>fields.SaveAsync(owner.Id,null,Pitch(0.10m)),"at least 0.50","a field priced below 0.50 JOD is refused");db.ChangeTracker.Clear();
   foreach(var ok in new[]{0m,0.50m}){var saved=await fields.SaveAsync(owner.Id,null,Pitch(ok));db.ChangeTracker.Clear();Check(saved!=null,"a field priced "+ok+" JOD is saved");fieldIds.Add(saved!.Id);}
   GameInput Game(decimal fee)=>new(){FieldId=empty.Id,Date=day.AddDays(1),Hour=19,DurationMinutes=60,Capacity=10,Level="All levels",Title="Price floor game",PlayerFee=fee};
   await Rejects(()=>games.QuoteGame(owner.Id,Game(0.25m)),"at least 0.50","an open game player price below 0.50 JOD is refused");db.ChangeTracker.Clear();
   Check(await games.QuoteGame(owner.Id,Game(0.50m))!=null,"an open game player price of 0.50 JOD is accepted");db.ChangeTracker.Clear();
   TournamentInput Cup(decimal fee)=>new(){FieldId=empty.Id,Name="Price floor cup",RegistrationOpensLocal=today.AddDays(1).ToDateTime(new TimeOnly(12,0)),RegistrationClosesLocal=today.AddDays(20).ToDateTime(new TimeOnly(12,0)),StartsLocal=today.AddDays(25).ToDateTime(new TimeOnly(18,0)),EndsLocal=today.AddDays(26).ToDateTime(new TimeOnly(22,0)),MatchDurationMinutes=60,Capacity=4,EntryFee=fee};
   await Rejects(()=>cups.QuoteCreation(owner.Id,Cup(0.40m)),"at least 0.50","a tournament entry fee below 0.50 JOD is refused");db.ChangeTracker.Clear();
   Check(await cups.QuoteCreation(owner.Id,Cup(0)) !=null,"a free tournament is accepted");db.ChangeTracker.Clear();
   // Refunds: only paid payments flagged for review, once. CliQ demo payments are marked refunded without Stripe.
   async Task<GatewayPayment> Paid(bool review,bool cliq,int hour)
   {
    var b=new Booking{FieldId=paid[0].Id,OwnerId=owner.Id,UserId=player.Id,StartsAt=new DateTimeOffset(day.AddDays(1).ToDateTime(new TimeOnly(hour,0)),TimeSpan.FromHours(3)),DurationMinutes=60,Price=20,OwnerNet=20,Status="Cancelled",CancelledAt=DateTimeOffset.UtcNow,CancelledBy=owner.Id,CancellationReason="Cancelled"};
    db.Bookings.Add(b);await db.SaveChangesAsync();
    var p=new GatewayPayment{BookingId=b.Id,PayerId=player.Id,AmountJod=20,UsdPerJod=1.41m,AmountUsdCents=2820,Status="Paid",FinancialReview=review,CreatedAt=DateTimeOffset.UtcNow,HoldExpiresAt=DateTimeOffset.UtcNow.AddMinutes(30),PaidAt=DateTimeOffset.UtcNow};
    db.GatewayPayments.Add(p);await db.SaveChangesAsync();
    if(cliq){db.CliqDemoPayments.Add(new(){PaymentId=p.Id,Status="SimulatedPaid",CreatedAt=DateTimeOffset.UtcNow,UpdatedAt=DateTimeOffset.UtcNow});await db.SaveChangesAsync();}
    db.ChangeTracker.Clear();return p;
   }
   var flagged=await Paid(true,true,13);var settled=await Paid(false,true,14);var noProof=await Paid(true,false,16);
   Check(await stripe.Refund(flagged.Id)=="simulated","a flagged CliQ demo payment is refunded without calling Stripe");
   db.ChangeTracker.Clear();var refunded=await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==flagged.Id);
   Check(refunded.Status=="Refunded"&&!refunded.FinancialReview&&refunded.RefundedAt!=null&&refunded.RefundId=="simulated","the refunded payment leaves review and records when it was refunded");
   await Rejects(()=>stripe.Refund(flagged.Id),"already refunded","the same payment cannot be refunded twice");
   await Rejects(()=>stripe.Refund(settled.Id),"need review","a payment that is not in review cannot be refunded here");
   await Rejects(()=>stripe.Refund(noProof.Id),"No Stripe payment","a flagged payment without a Stripe record is not marked refunded");
   db.ChangeTracker.Clear();Check((await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==noProof.Id)).Status=="Paid","that payment stays paid and in review");
   await Rejects(()=>stripe.Refund(Guid.NewGuid()),"not found","an unknown payment is reported as not found");
   // Paid entries on a cancelled tournament or open game go to admin review and can be refunded there.
   {
    var rid=await db.TournamentRegistrations.Where(r=>!db.GatewayPayments.Any(p=>p.Registration!=null&&p.Registration.TournamentId==r.TournamentId)).Select(r=>(int?)r.Id).FirstOrDefaultAsync();
    var gid=await db.GameParticipants.Where(gp=>!db.GatewayPayments.Any(p=>p.GameParticipant!=null&&p.GameParticipant.GameId==gp.GameId)).Select(gp=>(int?)gp.Id).FirstOrDefaultAsync();
    var made=new List<Guid>();
    try
    {
     if(rid is int r)
     {
      var tp=new GatewayPayment{RegistrationId=r,PayerId=player.Id,AmountJod=10,UsdPerJod=1.41m,AmountUsdCents=1410,Status="Paid",CreatedAt=DateTimeOffset.UtcNow,HoldExpiresAt=DateTimeOffset.UtcNow.AddMinutes(30),PaidAt=DateTimeOffset.UtcNow};
      db.GatewayPayments.Add(tp);await db.SaveChangesAsync();made.Add(tp.Id);db.CliqDemoPayments.Add(new(){PaymentId=tp.Id,Status="SimulatedPaid",CreatedAt=DateTimeOffset.UtcNow,UpdatedAt=DateTimeOffset.UtcNow});await db.SaveChangesAsync();
      var tid=await db.TournamentRegistrations.Where(x=>x.Id==r).Select(x=>x.TournamentId).SingleAsync();
      await reservations.Cancel(tournamentId:tid);db.ChangeTracker.Clear();
      Check((await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==tp.Id)) is {Status:"Paid",FinancialReview:true},"a paid team entry on a cancelled tournament goes to admin review");
      Check(await stripe.Refund(tp.Id)=="simulated","the admin can refund that tournament entry");
     }
     if(gid is int g)
     {
      var gp=new GatewayPayment{GameParticipantId=g,PayerId=player.Id,AmountJod=3,UsdPerJod=1.41m,AmountUsdCents=423,Status="Paid",CreatedAt=DateTimeOffset.UtcNow,HoldExpiresAt=DateTimeOffset.UtcNow.AddMinutes(30),PaidAt=DateTimeOffset.UtcNow};
      db.GatewayPayments.Add(gp);await db.SaveChangesAsync();made.Add(gp.Id);db.CliqDemoPayments.Add(new(){PaymentId=gp.Id,Status="SimulatedPaid",CreatedAt=DateTimeOffset.UtcNow,UpdatedAt=DateTimeOffset.UtcNow});await db.SaveChangesAsync();
      var game=await db.GameParticipants.Where(x=>x.Id==g).Select(x=>x.GameId).SingleAsync();
      await reservations.Cancel(gameId:game);db.ChangeTracker.Clear();
      Check((await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==gp.Id)) is {Status:"Paid",FinancialReview:true},"a paid player on a cancelled open game goes to admin review");
      Check(await stripe.Refund(gp.Id,owner.Id)=="simulated","the admin can refund that game payment");
      db.ChangeTracker.Clear();Check(await db.Notifications.AnyAsync(n=>n.UserId==player.Id&&n.Type=="payment.refunded"&&n.Link=="/payments/"+gp.Id),"the payer gets a notification when the admin refunds");
     }
    }
    finally{db.ChangeTracker.Clear();await db.CliqDemoPayments.Where(x=>made.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.GatewayPayments.Where(x=>made.Contains(x.Id)).ExecuteDeleteAsync();}
   }
   factory.ReviewerId=await db.UserRoles.Where(ur=>db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name=="admin")).Select(ur=>ur.UserId).FirstAsync();
   using(var reviewer=factory.NewClient()){reviewer.DefaultRequestHeaders.Add("X-Auth-Test-Reviewer",factory.ReviewerToken);var html=await reviewer.GetStringAsync("/payments/history?review=true");
    Check(html.Contains("data-payment-refund=\""+noProof.Id+"\""),"the admin review list offers Refund for a flagged payment");
    Check(!html.Contains("data-payment-refund=\""+settled.Id+"\"")&&!html.Contains("data-payment-refund=\""+flagged.Id+"\""),"no Refund button on payments that are settled or already refunded");}
   using(var anonymous=factory.NewClient())using(var denied=await anonymous.PostAsync("/payments/"+noProof.Id+"/refund",new FormUrlEncodedContent(new Dictionary<string,string>())))
    Check(!denied.IsSuccessStatusCode,"a visitor cannot call the refund endpoint");
   // A real Stripe TEST payment (Stripe's published test card), refunded through the same code path the admin button uses.
   var settings=scope.ServiceProvider.GetRequiredService<SandboxSettings>();Stripe.StripeClient? client=null;try{client=settings.Client();}catch(KicksMvc.Services.Activities.ActivityException){Console.WriteLine("SKIP: Stripe TEST keys are not configured; real refund not exercised.");}
   if(client!=null)
   {
    var intent=await client.V1.PaymentIntents.CreateAsync(new Stripe.PaymentIntentCreateOptions{Amount=2820,Currency="usd",PaymentMethod="pm_card_visa",Confirm=true,
     AutomaticPaymentMethods=new(){Enabled=true,AllowRedirects="never"},Metadata=new(){["kicks_test"]="fair-use-refund"}});
    Check(!intent.Livemode&&intent.Status=="succeeded","a Stripe TEST payment succeeds with the published test card");
    var real=await Paid(true,false,17);db.StripeCheckoutAttempts.Add(new(){PaymentId=real.Id,Status="Paid",SessionId="cs_test_fairuse_"+real.Id.ToString("N"),PaymentIntentId=intent.Id,CreatedAt=DateTimeOffset.UtcNow});await db.SaveChangesAsync();db.ChangeTracker.Clear();
    var refundId=await stripe.Refund(real.Id);var stripeRefund=await client.V1.Refunds.GetAsync(refundId);
    Check(refundId.StartsWith("re_")&&stripeRefund.PaymentIntentId==intent.Id&&stripeRefund.Amount==2820&&stripeRefund.Status is "succeeded" or "pending","Stripe holds a full refund for that payment");
    db.ChangeTracker.Clear();Check((await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==real.Id)).Status=="Refunded","the payment is marked refunded after Stripe accepts the refund");
    await Rejects(()=>stripe.Refund(real.Id),"already refunded","a second click does not refund again");
    // A late "checkout completed" event from Stripe must not turn the refunded payment back into Paid.
    {
     var attempt=await db.StripeCheckoutAttempts.AsNoTracking().SingleAsync(a=>a.PaymentId==real.Id);var conn=db.Database.GetDbConnection();
     var scopeHash=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(conn.DataSource+"/"+conn.Database)));
     var session=new Stripe.Checkout.Session{Id=attempt.SessionId!,Livemode=false,ClientReferenceId=real.Id.ToString("N"),AmountTotal=2820,Currency="usd",Status="complete",PaymentStatus="paid",PaymentIntentId=intent.Id,
      Metadata=new(){["kicks_payment"]=real.Id.ToString("N"),["kicks_attempt"]=attempt.Id.ToString("N"),["kicks_payer"]=player.Id.ToString(System.Globalization.CultureInfo.InvariantCulture),["kicks_scope"]=scopeHash}};
     var lateId="evt_test_late_"+real.Id.ToString("N");stripe.SessionLookup=_=>Task.FromResult(session);
     try{await stripe.Receive(new Stripe.Event{Id=lateId,Type="checkout.session.completed",Livemode=false,Data=new Stripe.EventData{Object=session}});}finally{stripe.SessionLookup=null;}
     db.ChangeTracker.Clear();var after=await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==real.Id);
     Check(after.Status=="Refunded"&&!after.FinancialReview,"a late Stripe completion event leaves the refunded payment refunded");
     Check(await db.StripeWebhookEvents.AnyAsync(w=>w.EventId==lateId&&w.Outcome=="AlreadyRefunded"),"the late event is recorded as already refunded");
     await db.StripeWebhookEvents.Where(w=>w.EventId==lateId).ExecuteDeleteAsync();
    }
   }
  }
  finally
  {
   db.ChangeTracker.Clear();
   await TestDatabase.ClearNotifications(db);
   await db.Messages.Where(m=>userIds.Contains(m.SenderId)||userIds.Contains(m.RecipientId)).ExecuteDeleteAsync();
   var bids=await db.Bookings.Where(x=>fieldIds.Contains(x.FieldId)).Select(x=>x.Id).ToArrayAsync();
   var pids=await db.GatewayPayments.Where(x=>x.BookingId!=null&&bids.Contains(x.BookingId.Value)).Select(x=>x.Id).ToArrayAsync();
   await db.CliqDemoPayments.Where(x=>pids.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.StripeCheckoutAttempts.Where(x=>pids.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.GatewayPayments.Where(x=>pids.Contains(x.Id)).ExecuteDeleteAsync();
   await db.Bookings.Where(x=>bids.Contains(x.Id)).ExecuteDeleteAsync();await db.Fields.Where(x=>fieldIds.Contains(x.Id)).ExecuteDeleteAsync();
   foreach(var id in userIds){var u=await users.FindByIdAsync(id.ToString());if(u!=null){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}}
  }
  Console.WriteLine("Fair use: "+passed+" checks passed. Isolated fixtures only; one Stripe TEST payment is refunded.");
 }
}
