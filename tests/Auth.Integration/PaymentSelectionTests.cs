using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.Services.Tournaments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static class PaymentSelectionTests
{
    public static async Task Run()
    {
        if(!TestDatabase.IsPaymentFixture)throw new Exception("Use the separate payment regression database.");
        Environment.SetEnvironmentVariable("CliqDemo__Enabled","true");
        using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;var db=sp.GetRequiredService<KicksDbContext>();
        var booking=sp.GetRequiredService<BookingService>();var games=sp.GetRequiredService<OpenGameService>();var tournaments=sp.GetRequiredService<TournamentService>();var challenges=sp.GetRequiredService<ChallengeService>();var stripe=sp.GetRequiredService<StripePaymentService>();var cliq=sp.GetRequiredService<CliqDemoPaymentService>();var selection=sp.GetRequiredService<PaymentSelectionService>();
        var teams=await db.Teams.AsNoTracking().Where(t=>t.Format=="5v5"&&t.Captain.Status=="Active").OrderBy(t=>t.Id).Take(2).ToListAsync();var host=teams[0];var other=teams[1];
        var owner=await db.Fields.Select(f=>f.OwnerId).FirstAsync();var f=new Field{OwnerId=owner,Name="Unified payment regression",City="Irbid",Area="Isolated fixture",Description="Disposable test field",HourlyPrice=25,Format="5v5"};db.Fields.Add(f);await db.SaveChangesAsync();
        var day=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date).AddDays(150);var bookingDay=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date).AddDays(40);int? gameId=null,tournamentId=null,challengeId=null;int checks=0;
        void Check(bool value,string name){if(!value)throw new Exception("FAIL "+name);checks++;Console.WriteLine("PASS "+name);}
        JsonElement J(object value)=>JsonSerializer.SerializeToElement(value);
        async Task Reject(Func<Task> action,string name){try{await action();}catch(ActivityException){db.ChangeTracker.Clear();Check(true,name);return;}throw new Exception("Expected rejection: "+name);}
        try
        {
            var q=await booking.QuoteAsync(host.CaptainId,new BookingSlotInput{FieldId=f.Id,Date=bookingDay,Hour=13,DurationMinutes=60});var reservation=await booking.CreateAsync(host.CaptainId,q.QuoteToken);
            var bid=reservation.Booking.Id;var payment=(await stripe.ForBooking(host.CaptainId,bid))!.Value;
            Check(await selection.Resolve(host.CaptainId,new(){BookingId=bid})==payment,"field booking reference resolves to payer's existing obligation");
            var meta=J(await selection.Describe(host.CaptainId,payment));Check(meta.GetProperty("AmountJod").GetDecimal()==25&&meta.GetProperty("Active").GetBoolean(),"shared summary uses SQL JOD price and active hold");
            await Reject(async()=>{await selection.Resolve(other.CaptainId,new(){PaymentId=payment});},"other payer cannot select this payment");
            await Reject(async()=>{await selection.Resolve(host.CaptainId,new(){PaymentId=payment,BookingId=bid});},"ambiguous payment references rejected");
            await Reject(async()=>{await selection.Start(host.CaptainId,payment,"bank");},"unknown provider rejected without starting checkout");
            Check(await selection.Start(host.CaptainId,payment,"cliq")=="/payments/cliq/"+payment,"chosen CliQ provider opens directly");
            await selection.Start(host.CaptainId,payment,"cliq");Check(await db.CliqDemoPayments.CountAsync(c=>c.PaymentId==payment)==1,"repeated continue does not duplicate the payment");
            await cliq.Outcome(host.CaptainId,payment,"failure",0);Check(await db.Bookings.AnyAsync(b=>b.Id==bid&&b.Status=="Pending"),"failed simulation preserves the booking hold");
            await cliq.Outcome(host.CaptainId,payment,"success",1);db.ChangeTracker.Clear();Check(await db.Bookings.AnyAsync(b=>b.Id==bid&&b.Status=="Confirmed")&&await db.GatewayPayments.AnyAsync(p=>p.Id==payment&&p.Status!="Paid"),"simulation retry confirms without a real verified payment");
            await Reject(async()=>{await selection.Start(host.CaptainId,payment,"cliq");},"completed payments cannot restart");
            var gq=J(await games.QuoteGame(owner,new GameInput{FieldId=f.Id,Date=day,Hour=15,DurationMinutes=60,Capacity=10,Level="All levels",PlayerFee=4,Title="Unified payment fixture"}));gameId=(await games.Create(owner,gq.GetProperty("Token").GetString()!)).Id;
            var joined=await games.JoinWithPayment(host.CaptainId,gameId.Value,"Forward");var gamePayment=Guid.Parse(joined.PaymentUrl!.Split('/').Last());await selection.Start(host.CaptainId,gamePayment,"cliq");await cliq.Outcome(host.CaptainId,gamePayment,"cancel",0);db.ChangeTracker.Clear();Check(await db.GameParticipants.AnyAsync(p=>p.GameId==gameId&&p.UserId==host.CaptainId&&p.Status=="Left"),"unified game payment cancellation releases the seat");
            var tq=J(await tournaments.QuoteCreation(owner,new TournamentInput{FieldId=f.Id,Name="Unified payment fixture",RegistrationOpensLocal=day.AddDays(-151).ToDateTime(new TimeOnly(12,0)),RegistrationClosesLocal=day.ToDateTime(new TimeOnly(12,0)),StartsLocal=day.ToDateTime(new TimeOnly(18,0)),EndsLocal=day.AddDays(1).ToDateTime(new TimeOnly(22,0)),MatchDurationMinutes=60,Capacity=4,EntryFee=10}));tournamentId=(await tournaments.Create(owner,tq.GetProperty("Token").GetString()!)).Id;
            await tournaments.Register(host.CaptainId,tournamentId.Value);var entryPayment=(await stripe.ForTournament(host.CaptainId,tournamentId.Value))!.Value;
            Check(await selection.Resolve(host.CaptainId,new(){TournamentId=tournamentId})==entryPayment,"tournament registration uses the same selection reference");await selection.Start(host.CaptainId,entryPayment,"cliq");await cliq.Outcome(host.CaptainId,entryPayment,"expire",0);db.ChangeTracker.Clear();Check(await db.TournamentRegistrations.AnyAsync(r=>r.TournamentId==tournamentId&&r.Status=="Withdrawn"),"expiry releases tournament entry");
            challengeId=await challenges.Create(host.CaptainId,new ChallengeInput{FieldId=f.Id,Date=day.AddDays(2),Hour=18,DurationMinutes=60});await challenges.Apply(other.CaptainId,challengeId.Value,"Fixture application");var detail=J(await challenges.Detail(host.CaptainId,challengeId.Value));await challenges.Respond(host.CaptainId,challengeId.Value,"accept",detail.GetProperty("Version").GetString()!,detail.GetProperty("Requests")[0].GetProperty("Id").GetInt32());
            var cbid=await db.Bookings.Where(b=>b.ChallengeId==challengeId).Select(b=>b.Id).SingleAsync();var cp=(await stripe.ForBooking(host.CaptainId,cbid))!.Value;await selection.Start(host.CaptainId,cp,"cliq");await cliq.Outcome(host.CaptainId,cp,"success",0);db.ChangeTracker.Clear();Check(await db.Challenges.AnyAsync(c=>c.Id==challengeId&&c.Status=="Booked"),"host payment confirms open challenge without changing application rules");
            // Test the real HTTP entry points, authorization, CSRF and server amount validation.
            using var http=factory.NewClient();using var visitor=factory.NewClient();
            async Task<string> Token(){var html=await http.GetStringAsync("/index.html");return JsonDocument.Parse(Regex.Match(html,"<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>",RegexOptions.Singleline).Groups[1].Value).RootElement.GetProperty("token").GetString()!;}
            var email=await db.Users.Where(u=>u.Id==host.CaptainId).Select(u=>u.Email).SingleAsync();using(var login=await http.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",email!},{"Password","KicksDemo2026!"},{"__RequestVerificationToken",await Token()}})))Check(login.StatusCode==HttpStatusCode.Redirect,"isolated demo captain signs into endpoint tests");
            var q2=await booking.QuoteAsync(host.CaptainId,new BookingSlotInput{FieldId=f.Id,Date=bookingDay.AddDays(4),Hour=18,DurationMinutes=60});var b2=await booking.CreateAsync(host.CaptainId,q2.QuoteToken);var p2=(await stripe.ForBooking(host.CaptainId,b2.Booking.Id))!.Value;
            using(var denied=await visitor.GetAsync("/api/payments/selection?PaymentId="+p2))Check(Access.Denied(denied),"anonymous selection access denied");
            using(var denied=await http.PostAsync("/payments/continue",new FormUrlEncodedContent(new Dictionary<string,string>{{"PaymentId",p2.ToString()},{"Method","cliq"}})))Check(denied.StatusCode==HttpStatusCode.BadRequest,"shared continue requires CSRF");
            using(var response=await http.GetAsync("/api/payments/selection?BookingId="+b2.Booking.Id)){var data=JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;Check(response.IsSuccessStatusCode&&data.GetProperty("amountJod").GetDecimal()==25,"HTTP summary returns actual amount and available methods");}
            using(var html=await http.GetAsync("/payments/"+p2))Check(html.IsSuccessStatusCode&&(await html.Content.ReadAsStringAsync()).Contains("data-payment-selection="),"payment retry page renders the shared component");
            using(var response=await http.PostAsync("/payments/continue",new FormUrlEncodedContent(new Dictionary<string,string>{{"PaymentId",p2.ToString()},{"Method","cliq"},{"AmountJod","0.01"},{"PayerId",other.CaptainId.ToString()},{"__RequestVerificationToken",await Token()}}))){var data=JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;Check(response.IsSuccessStatusCode&&data.GetProperty("redirectUrl").GetString()=="/payments/cliq/"+p2,"HTTP continue ignores forged amount and payer and returns selected provider");}
            db.ChangeTracker.Clear();Check(await db.GatewayPayments.AnyAsync(p=>p.Id==p2&&p.AmountJod==25&&p.PayerId==host.CaptainId),"amount and eligibility remain server owned");
            var sq=await booking.QuoteAsync(host.CaptainId,new BookingSlotInput{FieldId=f.Id,Date=bookingDay.AddDays(5),Hour=18,DurationMinutes=60});var sb=await booking.CreateAsync(host.CaptainId,sq.QuoteToken);var sid=(await stripe.ForBooking(host.CaptainId,sb.Booking.Id))!.Value;
            var checkout1=await selection.Start(host.CaptainId,sid,"stripe");var checkout2=await selection.Start(host.CaptainId,sid,"stripe");Check(checkout1=="/payments/"+sid+"/card"&&checkout1==checkout2,"Stripe TEST opens the branded embedded checkout and retries reuse the same session");
            var embedded=J(await stripe.EmbeddedSession(host.CaptainId,sid));
            Check(embedded.GetProperty("clientSecret").GetString()!.StartsWith("cs_test_")&&embedded.GetProperty("publishableKey").GetString()!.StartsWith("pk_test_"),"embedded checkout receives only test-mode client credentials");
            await Reject(async()=>{await stripe.EmbeddedSession(other.CaptainId,sid);},"another payer cannot retrieve the embedded session");
            using(var denied=await http.PostAsync("/payments/"+sid+"/embedded-session",new FormUrlEncodedContent(new Dictionary<string,string>())))
                Check(denied.StatusCode==HttpStatusCode.BadRequest,"embedded client secret requires CSRF");
            var stripeMeta=J(await selection.Describe(host.CaptainId,sid));Check(!stripeMeta.GetProperty("CliqAvailable").GetBoolean()&&stripeMeta.GetProperty("SelectedMethod").GetString()=="stripe","started Stripe hold stays locked to Stripe");
            await Reject(async()=>{await selection.Start(host.CaptainId,sid,"cliq");},"cannot mix simulation with an existing Stripe attempt");
            await stripe.CancelUnpaid(host.CaptainId,sid);db.ChangeTracker.Clear();Check(await db.Bookings.AnyAsync(b=>b.Id==sb.Booking.Id&&b.Status=="Cancelled"),"unpaid Stripe cancellation releases the booking");
            Console.WriteLine($"{checks} unified payment checks passed on isolated SQL; no real charges.");
        }
        finally
        {
            await TestDatabase.ClearNotifications(db);
            db.ChangeTracker.Clear();var paymentIds=await db.GatewayPayments.Where(p=>p.Booking!=null&&p.Booking.FieldId==f.Id||p.GameParticipant!=null&&p.GameParticipant.Game.FieldId==f.Id||p.Registration!=null&&p.Registration.Tournament.FieldId==f.Id).Select(p=>p.Id).ToArrayAsync();
            await db.CliqDemoPayments.Where(c=>paymentIds.Contains(c.PaymentId)).ExecuteDeleteAsync();await db.StripeCheckoutAttempts.Where(a=>paymentIds.Contains(a.PaymentId)).ExecuteDeleteAsync();await db.GatewayPayments.Where(p=>paymentIds.Contains(p.Id)).ExecuteDeleteAsync();
            await db.BookingTeams.Where(t=>t.Booking.FieldId==f.Id).ExecuteDeleteAsync();await db.Bookings.Where(b=>b.FieldId==f.Id).ExecuteDeleteAsync();await db.ChallengeRequests.Where(r=>r.ChallengeId==challengeId).ExecuteDeleteAsync();await db.Challenges.Where(c=>c.Id==challengeId).ExecuteDeleteAsync();
            await db.GameParticipants.Where(p=>p.GameId==gameId).ExecuteDeleteAsync();await db.OpenGames.Where(g=>g.Id==gameId).ExecuteDeleteAsync();await db.RegistrationPlayers.Where(r=>r.Registration.TournamentId==tournamentId).ExecuteDeleteAsync();await db.TournamentRegistrations.Where(r=>r.TournamentId==tournamentId).ExecuteDeleteAsync();await db.Tournaments.Where(t=>t.Id==tournamentId).ExecuteDeleteAsync();await db.Fields.Where(x=>x.Id==f.Id).ExecuteDeleteAsync();
        }
    }
}
