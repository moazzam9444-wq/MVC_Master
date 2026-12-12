using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

static class CommissionTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();
  var ids=new List<int>();int fieldId=0,passed=0;var original=await db.Settings.AsNoTracking().SingleAsync(s=>s.Id==1);
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);passed++;Console.WriteLine("PASS: "+label);}
  async Task<string> Token(HttpClient c){var h=await c.GetStringAsync("/index.html");return JsonDocument.Parse(Regex.Match(h,"<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>",RegexOptions.Singleline).Groups[1].Value).RootElement.GetProperty("token").GetString()!;}
  async Task<User> Actor(string role){var email="commission-"+Guid.NewGuid().ToString("N")+"@example.test";var u=new User{UserName=email,Email=email,FullName="Commission Test "+role,Status="Active",EmailConfirmed=true};Check((await users.CreateAsync(u,"CommissionTest2026!")).Succeeded,"isolated "+role);ids.Add(u.Id);await users.AddToRoleAsync(u,role);return u;}
  async Task<HttpClient> Login(User u){var c=factory.NewClient();using var r=await c.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",u.Email!},{"Password","CommissionTest2026!"},{"__RequestVerificationToken",await Token(c)}}));Check(r.StatusCode==HttpStatusCode.Redirect,"existing login "+u.Id);return c;}
  async Task<HttpResponseMessage> Rate(HttpClient c,string rate,string previous,bool csrf=true){var data=new Dictionary<string,string>{{"CommissionRate",rate},{"PreviousRate",previous}};if(csrf)data["__RequestVerificationToken"]=await Token(c);return await c.PostAsync("/dashboard/settings/commission",new FormUrlEncodedContent(data));}
  try{
   var admin=await Actor("admin");var owner=await Actor("owner");var player=await Actor("player");using var a=await Login(admin);using var o=await Login(owner);using var p=await Login(player);using var guest=factory.NewClient();
   await db.Settings.Where(s=>s.Id==1).ExecuteUpdateAsync(s=>s.SetProperty(x=>x.CommissionRate,10m));
   using(var r=await Rate(guest,"15","10"))Check((int)r.StatusCode is 302 or 401,"anonymous cannot change rate");
   foreach(var c in new[]{p,o}){using var r=await Rate(c,"15","10");Check((int)r.StatusCode is 302 or 403,"non-admin cannot change rate");}
   using(var r=await Rate(a,"15","10",false))Check(r.StatusCode==HttpStatusCode.BadRequest,"rate write requires CSRF");
   foreach(var rate in new[]{"-1","101","10.123","not-a-rate"}){using var r=await Rate(a,rate,"10");Check(r.StatusCode==HttpStatusCode.BadRequest,"invalid rate rejected: "+rate);}
   var field=new Field{OwnerId=owner.Id,Name="Commission isolated pitch",City="Amman",Area="QA",Format="5v5",Description="Isolated test venue",HourlyPrice=20};db.Fields.Add(field);await db.SaveChangesAsync();fieldId=field.Id;
   var config=new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"Stripe:SandboxOnly","true"},{"Stripe:SecretKey","sk_test_isolatedservicefixture"},{"Stripe:PublishableKey","pk_test_isolatedservicefixture"},{"Stripe:UsdPerJod","1.4"}}).Build();
   var sandbox=new SandboxSettings(config);var fields=scope.ServiceProvider.GetRequiredService<FieldService>();var service=new BookingService(db,fields,scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>(),TimeProvider.System,new PaymentReservations(db,sandbox,TimeProvider.System));var gateway=new StripePaymentService(db,sandbox,fields,TimeProvider.System);
   var day=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date).AddDays(7);
   var quote=await service.QuoteAsync(player.Id,new(){FieldId=field.Id,Date=day,Hour=13});var created=await service.CreateAsync(player.Id,quote.QuoteToken);
   var booking=await db.Bookings.SingleAsync(b=>b.Id==created.Booking.Id);Check(booking.Price==20&&booking.CommissionRate==10&&booking.Commission==2&&booking.OwnerNet==18,"20 JOD stays 20; platform 2, owner 18");
   var baseline=await gateway.History(1,false);var payment=await db.GatewayPayments.SingleAsync(g=>g.BookingId==booking.Id);
   Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod,"pending payment gives no new credit");
   using(var r=await Rate(a,"15","10"))Check(r.IsSuccessStatusCode,"admin can save 15 percent");
   using(var r=await Rate(a,"25","10"))Check(r.StatusCode==HttpStatusCode.Conflict,"stale settings do not overwrite");
   var replay=await service.CreateAsync(player.Id,quote.QuoteToken);Check(replay.Replay&&replay.Booking.Id==booking.Id&&replay.Booking.CommissionRate==10,"duplicate booking retains original snapshot after rate change");
   var quote2=await service.QuoteAsync(player.Id,new(){FieldId=field.Id,Date=day,Hour=15});var next=await service.CreateAsync(player.Id,quote2.QuoteToken);var later=await db.Bookings.SingleAsync(b=>b.Id==next.Booking.Id);Check(later.CommissionRate==15&&later.Commission==3&&later.OwnerNet==17,"new bookings use new rate");
   var rounded=new Booking{Price=10.05m};await BookingCommission.Apply(db,rounded);Check(rounded.Commission==1.51m&&rounded.Commission+rounded.OwnerNet==10.05m,"fractional commission rounds and conserves total");
   var free=new Booking{Price=0};await BookingCommission.Apply(db,free);Check(free.Commission==0&&free.CommissionRate==0&&free.OwnerNet==0,"free bookings stay free");
   // Controlled SQL accounting fixture, NOT a Stripe API transaction or verified charge.
   payment.Status="Paid";payment.PaidAt=DateTimeOffset.UtcNow;booking.Status="Confirmed";await db.SaveChangesAsync();
   Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod,"paid flag alone is not verified capture proof");
   var attempt=new StripeCheckoutAttempt{PaymentId=payment.Id,SessionId="cs_test_commission_fixture",PaymentIntentId="pi_test_commission_fixture",Status="Paid",CreatedAt=DateTimeOffset.UtcNow};db.StripeCheckoutAttempts.Add(attempt);await db.SaveChangesAsync();
   Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod+2,"captured accounting fixture credits frozen platform share once");
   Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod+2,"reading ledger again does not duplicate credit");
   payment.FinancialReview=true;await db.SaveChangesAsync();Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod,"financial review excludes allocation");
   payment.FinancialReview=false;booking.Status="Cancelled";await db.SaveChangesAsync();Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod,"cancelled booking excludes allocation");
   booking.Status="Confirmed";db.CliqDemoPayments.Add(new(){PaymentId=payment.Id,Status="SimulatedPaid",CreatedAt=DateTimeOffset.UtcNow,UpdatedAt=DateTimeOffset.UtcNow});await db.SaveChangesAsync();Check((await gateway.History(1,false)).PlatformCommissionJod==baseline.PlatformCommissionJod,"CliQ never counted even when simulation configuration is absent");
   var html=await a.GetStringAsync("/dashboard/settings");Check(html.Contains("commissionSettingsForm")&&html.Contains("PreviousRate"),"admin settings exposes safe rate form");
   using(var r=await p.GetAsync("/payments/history"))Check((int)r.StatusCode is 302 or 403,"allocation ledger is admin only");
  }finally{
   var bids=await db.Bookings.Where(b=>b.FieldId==fieldId&&ids.Contains(b.UserId)).Select(b=>b.Id).ToArrayAsync();var payids=await db.GatewayPayments.Where(g=>g.BookingId!=null&&bids.Contains(g.BookingId.Value)).Select(g=>g.Id).ToArrayAsync();
   await db.CliqDemoPayments.Where(c=>payids.Contains(c.PaymentId)).ExecuteDeleteAsync();await db.StripeCheckoutAttempts.Where(x=>payids.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.GatewayPayments.Where(x=>payids.Contains(x.Id)).ExecuteDeleteAsync();await db.Bookings.Where(b=>bids.Contains(b.Id)).ExecuteDeleteAsync();if(fieldId>0)await db.Fields.Where(f=>f.Id==fieldId).ExecuteDeleteAsync();
   await db.Settings.Where(s=>s.Id==1).ExecuteUpdateAsync(s=>s.SetProperty(x=>x.CommissionRate,original.CommissionRate));
   db.ChangeTracker.Clear();
   foreach(var id in ids){var u=await users.FindByIdAsync(id.ToString());if(u!=null){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}}
  }
  Console.WriteLine("Commission: "+passed+" checks passed; simulated accounting fixtures only.");
 }
}
