using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Services.Payments;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

static partial class DemoSeed
{
 static async Task CliqChecks(DemoFactory factory,IServiceProvider services,DemoClock clock)
 {
  var db=services.GetRequiredService<KicksDbContext>();int checks=0;var now=clock.Now;
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL "+label);Console.WriteLine("PASS "+label);checks++;}
  HttpClient Client()=>factory.CreateClient(new WebApplicationFactoryClientOptions{AllowAutoRedirect=false});
  using var player=Client();using var other=Client();using var guest=Client();using var admin=Client();
  async Task<string> Token(HttpClient http){var html=await http.GetStringAsync("/index.html");var state=Regex.Match(html,"<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>",RegexOptions.Singleline);using var json=JsonDocument.Parse(state.Groups[1].Value);return json.RootElement.GetProperty("token").GetString()!;}
  async Task<HttpResponseMessage> Post(HttpClient http,string path,Dictionary<string,string>? data=null){data??=[];data["__RequestVerificationToken"]=await Token(http);return await http.PostAsync(path,new FormUrlEncodedContent(data));}
  async Task<JsonElement> Json(HttpResponseMessage r){using var d=JsonDocument.Parse(await r.Content.ReadAsStringAsync());return d.RootElement.Clone();}
  foreach(var (http,key) in new[]{(player,"player78"),(other,"player77"),(admin,"admin")}){using var r=await Post(http,"/Pages/Auth/login.html",new(){{"Email",key+Domain},{"Password",Password}});Check(r.StatusCode==HttpStatusCode.Redirect,"normal Identity login: "+key);}
  var paidBefore=await db.GatewayPayments.CountAsync(p=>p.Status=="Paid");var eventsBefore=await db.StripeWebhookEvents.CountAsync();
  var date=DateOnly.FromDateTime(now.ToOffset(TimeSpan.FromHours(3)).Date).AddDays(50+await db.CliqDemoPayments.CountAsync());int hour=13;
  async Task<(int Booking,Guid Payment)> Hold(){using var q=await player.GetAsync($"/bookings/quote?fieldId=1&date={date:yyyy-MM-dd}&hour={hour++}&durationMinutes=60");Check(q.IsSuccessStatusCode,"available SQL-priced slot quote");var quote=await Json(q);using var r=await Post(player,"/bookings",new(){{"QuoteToken",quote.GetProperty("quoteToken").GetString()!},{"Price","0.01"}});Check(r.StatusCode==HttpStatusCode.Created,"pending booking created through endpoint");int id=(await Json(r)).GetProperty("booking").GetProperty("id").GetInt32();var p=await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.BookingId==id);Check(p.AmountJod==18&&p.Currency=="usd"&&p.Status=="Pending","server price and original Stripe ledger preserved");return(id,p.Id);}
  async Task Start(Guid id){using var r=await Post(player,$"/payments/{id}/cliq");Check(r.StatusCode==HttpStatusCode.Redirect,"CliQ demo selected");}
  async Task Outcome(Guid id,string result,int attempt=0){using var r=await Post(player,$"/payments/cliq/{id}/outcome",new(){{"Outcome",result},{"ExpectedAttempt",attempt.ToString()},{"AmountJod","0.01"}});Check(r.StatusCode==HttpStatusCode.Redirect,"simulated outcome accepted: "+result);}
  var success=await Hold();await Start(success.Payment);
  using(var r=await Post(player,$"/payments/{success.Payment}/cliq"))Check(r.StatusCode==HttpStatusCode.Redirect,"duplicate initiation resumes one demo record");
  using(var r=await other.GetAsync($"/payments/cliq/{success.Payment}"))Check(r.StatusCode==HttpStatusCode.NotFound,"other player cannot read the demo receipt");
  using(var r=await Post(other,$"/payments/cliq/{success.Payment}/outcome",new(){{"Outcome","success"},{"ExpectedAttempt","0"}}))Check(r.StatusCode==HttpStatusCode.NotFound,"other player cannot confirm the reservation");
  using(var r=await player.PostAsync($"/payments/cliq/{success.Payment}/outcome",new FormUrlEncodedContent(new Dictionary<string,string>{{"Outcome","success"}})))Check(r.StatusCode==HttpStatusCode.BadRequest,"missing antiforgery token rejected");
  using(var r=await Post(player,$"/payments/{success.Payment}/checkout"))Check((int)r.StatusCode==409,"Stripe checkout cannot race an elected local simulation");
  await Outcome(success.Payment,"success");await Outcome(success.Payment,"success");
  Check(await db.Bookings.AnyAsync(b=>b.Id==success.Booking&&b.Status=="Confirmed")&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==success.Payment&&c.Status=="SimulatedPaid"&&c.Attempts==1&&c.IsSimulated),"success confirms once and is explicitly simulated");
  Check(await db.GatewayPayments.AnyAsync(p=>p.Id==success.Payment&&p.Status=="Cancelled"&&p.PaidAt==null)&&!await db.StripeCheckoutAttempts.AnyAsync(a=>a.PaymentId==success.Payment),"unused Stripe option closed without capture/session");
  using(var r=await player.GetAsync($"/bookings/{success.Booking}"))Check((await Json(r)).GetProperty("paymentStatus").GetString()!.Contains("Simulated success"),"booking read model labels simulated payment");
  using(var r=await player.GetAsync($"/api/payments/cliq/{success.Payment}")){var data=await Json(r);Check(data.GetProperty("isSimulated").GetBoolean()&&!data.GetProperty("settlementVerified").GetBoolean()&&data.GetProperty("amountJod").GetDecimal()==18,"receipt cannot claim bank settlement or accept forged amount");}
  var retry=await Hold();await Start(retry.Payment);await Outcome(retry.Payment,"failure");await Outcome(retry.Payment,"failure");
  Check(await db.Bookings.AnyAsync(b=>b.Id==retry.Booking&&b.Status=="Pending")&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==retry.Payment&&c.Status=="Failed"&&c.Attempts==1),"decline remains retryable; replay does not create an attempt");
  await Outcome(retry.Payment,"success",1);Check(await db.Bookings.AnyAsync(b=>b.Id==retry.Booking&&b.Status=="Confirmed"),"fresh retry succeeds within hold");
  var cancel=await Hold();await Start(cancel.Payment);await Outcome(cancel.Payment,"cancel");
  Check(await db.Bookings.AnyAsync(b=>b.Id==cancel.Booking&&b.Status=="Cancelled")&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==cancel.Payment&&c.Status=="Cancelled"),"cancellation releases reservation and retains demo history");
  var expiry=await Hold();await Start(expiry.Payment);await Outcome(expiry.Payment,"expire");await Outcome(expiry.Payment,"success",1);
  Check(await db.Bookings.AnyAsync(b=>b.Id==expiry.Booking&&b.Status=="Cancelled"&&b.CancellationReason=="Expired")&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==expiry.Payment&&c.Status=="Expired"),"forced demo expiry cannot later confirm");
  var automatic=await Hold();await Start(automatic.Payment);
  var stripeOnly=await Hold();using(var r=await player.GetAsync($"/payments/{stripeOnly.Payment}")){var html=await r.Content.ReadAsStringAsync();Check(r.IsSuccessStatusCode&&html.Contains("Continue to Stripe TEST")&&html.Contains("Continue with CliQ demo"),"both methods appear on unchanged Stripe review flow");}
  using(var r=await Post(player,$"/payments/{stripeOnly.Payment}/cancel"))Check(r.StatusCode==HttpStatusCode.Redirect,"original Stripe unpaid cancellation works");
  Check(await db.Bookings.AnyAsync(b=>b.Id==stripeOnly.Booking&&b.Status=="Cancelled")&&!await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==stripeOnly.Payment),"Stripe-only flow creates no CliQ records");
  using(var r=await player.PostAsync("/payments/stripe/webhook",new StringContent("{\"type\":\"checkout.session.completed\"}",System.Text.Encoding.UTF8,"application/json")))Check(r.StatusCode==HttpStatusCode.BadRequest,"unsigned Stripe webhook still rejected");
  clock.Now=now.AddMinutes(31);await services.GetRequiredService<StripePaymentService>().Sweep();await services.GetRequiredService<CliqDemoPaymentService>().Sweep();
  Check(await db.Bookings.AnyAsync(b=>b.Id==automatic.Booking&&b.Status=="Cancelled")&&await db.CliqDemoPayments.AnyAsync(c=>c.PaymentId==automatic.Payment&&c.Status=="Expired"),"natural worker expiry releases the hold without a browser");
  Check(await db.GatewayPayments.CountAsync(p=>p.Status=="Paid")==paidBefore&&await db.StripeWebhookEvents.CountAsync()==eventsBefore,"no fabricated Stripe payments or webhook events");
  using(var r=await admin.GetAsync("/payments/cliq/history"))Check(r.IsSuccessStatusCode&&(await r.Content.ReadAsStringAsync()).Contains("Simulated success"),"admin can inspect separate simulation history");
  using(var r=await player.GetAsync("/payments/cliq/history"))Check(r.StatusCode==HttpStatusCode.Forbidden||r.StatusCode==HttpStatusCode.Redirect,"players cannot read admin simulation history");
  var configuration=services.GetRequiredService<IConfiguration>();configuration["CliqDemo:Enabled"]="false";using(var r=await player.GetAsync($"/payments/cliq/{success.Payment}"))Check(r.StatusCode==HttpStatusCode.NotFound,"disabled feature fails closed");configuration["CliqDemo:Enabled"]="true";
  var environment=services.GetRequiredService<IHostEnvironment>();environment.EnvironmentName="Production";using(var r=await player.GetAsync($"/payments/cliq/{success.Payment}"))Check(r.StatusCode==HttpStatusCode.NotFound,"simulation cannot run in Production even when enabled");environment.EnvironmentName="Development";
  clock.Now=now;
  using(var captain=Client()){
   using(var login=await Post(captain,"/Pages/Auth/login.html",new(){{"Email","player01"+Domain},{"Password",Password}}))Check(login.StatusCode==HttpStatusCode.Redirect,"captain uses normal login for tournament checkout");
   using(var registered=await Post(captain,"/tournaments/9/register"))Check(registered.IsSuccessStatusCode,"paid tournament entry creates an actual held registration");
   var fee=await db.GatewayPayments.AsNoTracking().Where(p=>p.Registration!=null&&p.Registration.TournamentId==9&&p.PayerId==12&&p.Status=="Pending").SingleAsync();
   using(var started=await Post(captain,$"/payments/{fee.Id}/cliq"))Check(started.StatusCode==HttpStatusCode.Redirect,"tournament fee can choose local CliQ");
   using(var settled=await Post(captain,$"/payments/cliq/{fee.Id}/outcome",new(){{"Outcome","success"},{"ExpectedAttempt","0"}}))Check(settled.StatusCode==HttpStatusCode.Redirect,"tournament demo payment succeeds");
   Check(await db.TournamentRegistrations.AnyAsync(r=>r.Id==fee.RegistrationId&&r.Status=="Registered"),"simulated tournament payment registers the team");
   using(var withdrawn=await Post(captain,"/tournaments/9/withdraw"))Check(withdrawn.IsSuccessStatusCode,"existing tournament withdrawal still works after simulation");
  }
  var preview=await Hold();await Start(preview.Payment);
  await File.WriteAllTextAsync(Path.Combine(Root,".local","cliq-integration","preview.json"),JsonSerializer.Serialize(new{preview.Booking,preview.Payment,Email="player78"+Domain,Url="http://localhost:5621/payments/cliq/"+preview.Payment}));
  Console.WriteLine($"CliQ focused checks passed: {checks}. No real payments executed.");
 }
}
