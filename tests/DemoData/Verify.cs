using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Services.Bookings;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static partial class DemoSeed
{
 static async Task Verify(IServiceProvider services,DemoClock clock)
 {
  clock.Now=DateTimeOffset.UtcNow;var db=services.GetRequiredService<KicksDbContext>();await Guard(db);
  async Task Check(bool ok,string message){if(!ok)throw new Exception("Verification failed: "+message);Console.WriteLine("PASS "+message);await Task.CompletedTask;}
  await Check(await db.Users.CountAsync(u=>u.Email!.EndsWith(Domain)&&u.Status=="Active"&&db.UserRoles.Any(ur=>ur.UserId==u.Id&&db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name=="player")))==78,"78 active fictional player accounts");
  await Check(!await db.Users.AnyAsync(u=>!u.Email!.EndsWith(Domain)),"no copied non-demo personal accounts");
  await Check(await db.Fields.CountAsync()==25&&await db.Fields.CountAsync(f=>!f.IsArchived)==24,"25 fields, 24 publicly discoverable");
  await Check(await db.Teams.CountAsync()==12&&await db.TeamMembers.CountAsync()==66,"12 teams, 66 unique roster members");
  await Check(!await db.Teams.AnyAsync(t=>!t.Members.Any(m=>m.UserId==t.CaptainId)||t.Members.Count>t.Capacity),"captains belong to valid non-overfull rosters");
  await Check(!await db.OpenGames.AnyAsync(g=>g.PlayerFee!=0||g.Participants.Count(p=>p.Status=="Joined")>g.Capacity),"free Open Games with valid capacities");
  await Check(!await db.Bookings.AnyAsync(b=>b.Price!=b.Field.HourlyPrice*b.DurationMinutes/60||b.OwnerId!=b.Field.OwnerId),"booking prices, durations and field owners agree");
  var bookingTimes=await db.Bookings.Select(b=>new{b.DurationMinutes,b.StartsAt}).ToListAsync();
  await Check(!bookingTimes.Any(b=>b.DurationMinutes!=60&&b.DurationMinutes!=120||b.StartsAt.Offset!=TimeSpan.FromHours(3)||b.StartsAt.Hour<13||b.StartsAt.Hour+b.DurationMinutes/60>23),"Amman offsets and 13:00–23:00 booking hours");
  await Check(!await db.GatewayPayments.AnyAsync(p=>p.Status=="Paid")&&!await db.StripeWebhookEvents.AnyAsync()&&!await db.StripeCheckoutAttempts.AnyAsync(),"no fabricated successful Stripe transactions or sessions");
  await Check(!await db.Payments.AnyAsync(p=>!p.IsDemo),"historical ledger records explicitly marked demo");
  var blocks=new List<(int Field,DateTimeOffset Start,DateTimeOffset End,string Source)>();
  blocks.AddRange(await db.Bookings.Where(b=>b.Status=="Confirmed"||b.Status=="Pending"&&b.PaymentDeadline>clock.Now).Select(b=>new{b.FieldId,b.StartsAt,b.EndsAt,b.Id}).ToListAsync().ContinueWith(t=>t.Result.Select(b=>(b.FieldId,b.StartsAt,b.EndsAt,"booking "+b.Id))));
  blocks.AddRange((await db.OpenGames.Where(g=>g.Status=="Scheduled").Select(g=>new{g.FieldId,g.StartsAt,g.EndsAt,g.Id}).ToListAsync()).Select(g=>(g.FieldId,g.StartsAt,g.EndsAt,"game "+g.Id)));
  blocks.AddRange((await db.TournamentMatches.Where(m=>(m.Status=="Scheduled"||m.Status=="Completed")&&m.StartsAt!=null).Select(m=>new{m.Tournament.FieldId,m.StartsAt,m.EndsAt,m.Id}).ToListAsync()).Select(m=>(m.FieldId,m.StartsAt!.Value,m.EndsAt!.Value,"fixture "+m.Id)));
  var overlap=(from a in blocks.Select((b,i)=>(b,i)) from b in blocks.Select((b,i)=>(b,i)) where a.i<b.i&&a.b.Field==b.b.Field&&a.b.Start<b.b.End&&b.b.Start<a.b.End select a.b.Source+" / "+b.b.Source).FirstOrDefault();await Check(overlap is null,"no overlapping active field allocations"+(overlap is null?"":": "+overlap));
  var tomorrow=DateOnly.FromDateTime(clock.Now.ToOffset(TimeSpan.FromHours(3)).AddDays(1).Date);int free=0;foreach(var id in await db.Fields.Where(f=>!f.IsArchived).Select(f=>f.Id).ToListAsync()){var a=await services.GetRequiredService<BookingService>().AvailabilityAsync(id,tomorrow,60);if(a.Slots.Any(s=>s.Available))free++;}await Check(free>=20,"at least 20 fields have free slots tomorrow");
  await Check(await db.OpenGames.AnyAsync(g=>g.StartsAt>clock.Now&&g.Status=="Scheduled"&&g.Participants.Count(p=>p.Status=="Joined")<g.Capacity),"upcoming games retain open places");
  await Check(await db.Tournaments.AnyAsync(t=>t.StartsAt>clock.Now&&t.RegistrationOpensAt<=clock.Now&&t.RegistrationClosesAt>clock.Now&&t.DrawStartedAt==null&&t.Registrations.Count(r=>r.Status=="Registered")<t.Capacity),"open tournament registration slots remain");
  using(var c=db.Database.GetDbConnection().CreateCommand()){c.CommandText="DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS";using var r=await c.ExecuteReaderAsync();if(await r.ReadAsync())throw new Exception("SQL check/foreign-key constraint violation");}Console.WriteLine("PASS SQL foreign-key and check constraints");
  var summary=new{Database=Catalog,VerifiedAt=clock.Now,Users=await db.Users.CountAsync(),Players=78,Owners=10,Fields=await db.Fields.CountAsync(),Teams=await db.Teams.CountAsync(),Members=await db.TeamMembers.CountAsync(),Requests=await db.TeamRequests.CountAsync(),Bookings=await db.Bookings.CountAsync(),BookingStatuses=await db.Bookings.GroupBy(b=>b.Status).Select(g=>new{Status=g.Key,Count=g.Count()}).ToListAsync(),OpenGames=await db.OpenGames.CountAsync(),Participants=await db.GameParticipants.CountAsync(),Tournaments=await db.Tournaments.CountAsync(),Registrations=await db.TournamentRegistrations.CountAsync(),Matches=await db.TournamentMatches.CountAsync(),MatchStatuses=await db.TournamentMatches.GroupBy(m=>m.Status).Select(g=>new{Status=g.Key,Count=g.Count()}).ToListAsync(),Challenges=await db.Challenges.CountAsync(),ChallengeRequests=await db.ChallengeRequests.CountAsync(),Feedback=await db.Feedback.CountAsync(),Messages=await db.Messages.CountAsync(),LegacyDemoPayments=await db.Payments.CountAsync(),GatewayPaymentStatuses=await db.GatewayPayments.GroupBy(p=>p.Status).Select(g=>new{Status=g.Key,Count=g.Count()}).ToListAsync(),FieldsWithAvailableSlotsTomorrow=free};
  Directory.CreateDirectory(Out);await File.WriteAllTextAsync(Path.Combine(Out,"summary.json"),JsonSerializer.Serialize(summary,Pretty));Console.WriteLine(JsonSerializer.Serialize(summary,Pretty));
 }
}
