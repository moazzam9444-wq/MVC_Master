using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static class OwnerEarningsTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();
  var userIds=new List<int>();var fieldIds=new List<int>();int passed=0,sequence=0;
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);passed++;Console.WriteLine("PASS: "+label);}
  async Task<User> Actor(string role){var email="owner-earnings-"+Guid.NewGuid().ToString("N")+"@example.test";var u=new User{UserName=email,Email=email,FullName="Owner earnings "+role,Status="Active",EmailConfirmed=true};if(!(await users.CreateAsync(u,"OwnerEarnings2026!")).Succeeded)throw new Exception("Fixture creation failed");userIds.Add(u.Id);await users.AddToRoleAsync(u,role);return u;}
  async Task<Field> Venue(User owner){var f=new Field{OwnerId=owner.Id,Name="Isolated earnings pitch",City="Amman",Area="QA",Description="Isolated earnings test",HourlyPrice=20,Format="5v5"};db.Fields.Add(f);await db.SaveChangesAsync();fieldIds.Add(f.Id);return f;}
  async Task<Booking> Row(Field field,User payer,decimal gross,decimal rate,string paymentStatus="Paid",string bookingStatus="Confirmed",bool proof=true,bool review=false,bool cliq=false)
  {
   var fee=decimal.Round(gross*rate/100,2,MidpointRounding.AwayFromZero);
   var b=new Booking{FieldId=field.Id,OwnerId=field.OwnerId,UserId=payer.Id,StartsAt=new DateTimeOffset(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date.AddDays(10+(++sequence)).AddHours(15),TimeSpan.FromHours(3)),DurationMinutes=60,Price=gross,CommissionRate=rate,Commission=fee,OwnerNet=gross-fee,Status=bookingStatus};
   if(bookingStatus=="Cancelled"){b.CancelledAt=DateTimeOffset.UtcNow;b.CancelledBy=payer.Id;b.CancellationReason="Cancelled";}
   db.Bookings.Add(b);await db.SaveChangesAsync();
   var p=new GatewayPayment{BookingId=b.Id,PayerId=payer.Id,AmountJod=gross,UsdPerJod=1.4m,AmountUsdCents=(long)(gross*140),Status=paymentStatus,FinancialReview=review,CreatedAt=DateTimeOffset.UtcNow,HoldExpiresAt=DateTimeOffset.UtcNow.AddMinutes(30),PaidAt=paymentStatus=="Paid"?DateTimeOffset.UtcNow:null};db.GatewayPayments.Add(p);
   if(proof)db.StripeCheckoutAttempts.Add(new(){PaymentId=p.Id,Status="Paid",SessionId="cs_test_fixture_"+p.Id.ToString("N"),PaymentIntentId="pi_test_fixture_"+p.Id.ToString("N"),CreatedAt=DateTimeOffset.UtcNow});
   if(cliq)db.CliqDemoPayments.Add(new(){PaymentId=p.Id,Status="SimulatedPaid",CreatedAt=DateTimeOffset.UtcNow,UpdatedAt=DateTimeOffset.UtcNow});await db.SaveChangesAsync();return b;
  }
  async Task<string> Token(HttpClient c){var h=await c.GetStringAsync("/index.html");return JsonDocument.Parse(Regex.Match(h,"<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>",RegexOptions.Singleline).Groups[1].Value).RootElement.GetProperty("token").GetString()!;}
  async Task<HttpClient> Login(User u){var c=factory.NewClient();using var r=await c.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",u.Email!},{"Password","OwnerEarnings2026!"},{"__RequestVerificationToken",await Token(c)}}));Check(r.StatusCode==HttpStatusCode.Redirect,"existing login");return c;}
  try{
   var a=await Actor("owner");var b=await Actor("owner");var player=await Actor("player");var fa=await Venue(a);var fb=await Venue(b);
   var service=scope.ServiceProvider.GetRequiredService<BookingService>();var admin=scope.ServiceProvider.GetRequiredService<StripePaymentService>();var before=await admin.History(1,false);
   Check((await service.ListAsync(a.Id,true,new())).OwnerEarnings==new BookingEarnings(0,0,0,0),"empty owner revenue renders zero totals");
   var first=await Row(fa,player,20,10);var historical=await Row(fa,player,50,15,bookingStatus:"Completed");await Row(fa,player,30,0);
   for(var i=0;i<13;i++)await Row(fa,player,10,10);var other=await Row(fb,player,100,10);
   await Row(fa,player,99,10,"Pending","Pending",false);await Row(fa,player,99,10,"Pending","Pending",false);await Row(fa,player,99,10,"Expired","Pending",false);await Row(fa,player,99,10,bookingStatus:"Cancelled");await Row(fa,player,99,10,review:true);await Row(fa,player,99,10,proof:false);var simulation=await Row(fa,player,99,10,cliq:true);
   var page=await service.ListAsync(a.Id,true,new());var earnings=page.OwnerEarnings!;
   Check(earnings.PaidBookings==16&&earnings.GrossJod==230m&&earnings.CommissionJod==22.5m&&earnings.NetJod==207.5m,"owner totals sum eligible stored snapshots only");
   Check(earnings.GrossJod==earnings.CommissionJod+earnings.NetJod,"gross equals commission plus owner earnings");
   Check(!page.Items.Any(x=>x.FieldId==fb.Id),"other owner's reservations excluded");
   var next=await service.ListAsync(a.Id,true,new(){Page=2});Check(next.OwnerEarnings==earnings,"totals include all pages and remain stable");
   var filtered=await service.ListAsync(a.Id,true,new(){Search="no-match-earnings"});Check(filtered.Total==0&&filtered.OwnerEarnings==earnings,"all-time totals independent of list search");
   var history=await service.ListAsync(a.Id,true,new(){Period="history"});Check(history.OwnerEarnings==earnings,"list period does not change all-time totals");
   var bPage=await service.ListAsync(b.Id,true,new());Check(bPage.OwnerEarnings!.GrossJod==100m&&bPage.OwnerEarnings.CommissionJod==10m&&bPage.OwnerEarnings.NetJod==90m,"second owner has only their own totals");
   var ledger=await admin.History(1,false);Check(ledger.PlatformCommissionJod-before.PlatformCommissionJod==earnings.CommissionJod+bPage.OwnerEarnings.CommissionJod,"owner commissions reconcile with admin allocation");
   Check(ledger.VenueNetJod-before.VenueNetJod==earnings.NetJod+bPage.OwnerEarnings.NetJod,"owner net earnings reconcile with admin allocation");
   var detail=(await service.GetAsync(historical.Id,a.Id,true))!;Check(detail.CommissionRate==15m&&detail.Commission==7.5m&&detail.OwnerNet==42.5m&&detail.IncludedInOwnerRevenue,"historical percentage and per-booking allocation retained");
   var sim=(await service.GetAsync(simulation.Id,a.Id,true))!;Check(!sim.IncludedInOwnerRevenue&&sim.PaymentStatus.Contains("CliQ"),"CliQ remains labeled and separate even without runtime enablement");
   Check(await service.GetAsync(other.Id,a.Id,true)==null,"owner cannot read another owner's breakdown");
   Check((await service.ListAsync(player.Id,false,new())).OwnerEarnings==null,"player response does not expose owner totals");
   using var client=await Login(a);var html=await client.GetStringAsync("/bookings");Check(html.Contains("Total paid booking revenue")&&html.Contains("Platform commission deducted")&&html.Contains("Net owner earnings"),"owner's existing booking panel renders all three metrics");
   Check(html.Contains("Gross / commission / net")&&html.Contains("Not included in Stripe TEST totals"),"existing rows show breakdown and inclusion state");
   var json=JsonDocument.Parse(await client.GetStringAsync("/bookings/data?OwnerId="+b.Id)).RootElement;Check(json.GetProperty("ownerEarnings").GetProperty("grossJod").GetDecimal()==230,"posted/query owner ID cannot change server owner scope");
   using var playerClient=await Login(player);Check(!(await playerClient.GetStringAsync("/bookings")).Contains("owner-earnings"),"player booking layout unchanged");
   var tableRows=ledger.Items;Check(tableRows.Where(x=>x.BookingId==simulation.Id).Count()==0,"simulation excluded from admin Stripe list");
   var repeat=await service.ListAsync(a.Id,true,new());Check(repeat.OwnerEarnings==earnings,"repeated reads do not create revenue or modify snapshots");
  }finally{
   var bids=await db.Bookings.Where(x=>fieldIds.Contains(x.FieldId)&&userIds.Contains(x.UserId)).Select(x=>x.Id).ToArrayAsync();var pids=await db.GatewayPayments.Where(x=>x.BookingId!=null&&bids.Contains(x.BookingId.Value)).Select(x=>x.Id).ToArrayAsync();
   await db.CliqDemoPayments.Where(x=>pids.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.StripeCheckoutAttempts.Where(x=>pids.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.GatewayPayments.Where(x=>pids.Contains(x.Id)).ExecuteDeleteAsync();await db.Bookings.Where(x=>bids.Contains(x.Id)).ExecuteDeleteAsync();await db.Fields.Where(x=>fieldIds.Contains(x.Id)).ExecuteDeleteAsync();db.ChangeTracker.Clear();
   foreach(var id in userIds){var u=await users.FindByIdAsync(id.ToString());if(u!=null){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}}
  }
  Console.WriteLine("Owner earnings: "+passed+" checks passed. SQL accounting fixtures only; no Stripe transactions.");
 }
}
