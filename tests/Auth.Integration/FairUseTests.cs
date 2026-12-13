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
   Check(await bookings.ChangeStatusAsync(hold.Id,owner.Id,true,hold.Version,false),"the field owner cancels an unpaid hold");
   Check(reservations.Cancelled.Contains(paymentId),"the cancelled payment is queued for closing its checkout page");
   await stripe.CloseCancelled(reservations.Cancelled.Append(Guid.NewGuid()));
   db.ChangeTracker.Clear();Check(await db.GatewayPayments.AnyAsync(p=>p.Id==paymentId&&p.Status=="Cancelled"),"closing checkout pages leaves the cancelled payment cancelled");
   Check((await Book(paid[3],15,day)).Status=="Pending","after cancelling, the player can hold another time");
  }
  finally
  {
   db.ChangeTracker.Clear();
   var bids=await db.Bookings.Where(x=>fieldIds.Contains(x.FieldId)).Select(x=>x.Id).ToArrayAsync();
   var pids=await db.GatewayPayments.Where(x=>x.BookingId!=null&&bids.Contains(x.BookingId.Value)).Select(x=>x.Id).ToArrayAsync();
   await db.StripeCheckoutAttempts.Where(x=>pids.Contains(x.PaymentId)).ExecuteDeleteAsync();await db.GatewayPayments.Where(x=>pids.Contains(x.Id)).ExecuteDeleteAsync();
   await db.Bookings.Where(x=>bids.Contains(x.Id)).ExecuteDeleteAsync();await db.Fields.Where(x=>fieldIds.Contains(x.Id)).ExecuteDeleteAsync();
   foreach(var id in userIds){var u=await users.FindByIdAsync(id.ToString());if(u!=null){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}}
  }
  Console.WriteLine("Fair use: "+passed+" checks passed. Isolated fixtures only; no Stripe transactions.");
 }
}
