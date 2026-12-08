using System.Text.Json;
using KicksMvc.Data;
using Microsoft.EntityFrameworkCore;

static partial class ManualSeed
{
 static async Task Integrity(KicksDbContext db)
 {
  void Require(bool value,string label){if(!value)throw new Exception("Seed integrity: "+label);}
  Require(await db.Users.CountAsync()==109,"96 players, 12 owners, 1 admin");
  Require(!await db.Users.AnyAsync(u=>!u.Email!.EndsWith(Domain)||u.Status!="Active"),"fictional active background accounts only");
  Require(await db.Fields.CountAsync()==30&&await db.Teams.CountAsync()==18&&await db.Challenges.CountAsync()==24&&await db.Tournaments.CountAsync()==9,"fixture quantities");
  Require(!await db.Teams.AnyAsync(t=>t.Members.Count>t.Capacity||!t.Members.Any(m=>m.UserId==t.CaptainId)),"captain and roster consistency");
  var manualIds=await db.Users.Where(u=>new[]{"player89"+Domain,"player90"+Domain,"player91"+Domain,"player92"+Domain,"player93"+Domain,"player94"+Domain,"player95"+Domain,"player96"+Domain}.Contains(u.Email!)).Select(u=>u.Id).ToListAsync();
  Require(!await db.TeamMembers.AnyAsync(m=>manualIds.Contains(m.UserId))&&!await db.Bookings.AnyAsync(b=>manualIds.Contains(b.UserId))&&!await db.GameParticipants.AnyAsync(p=>manualIds.Contains(p.UserId))&&!await db.TeamRequests.AnyAsync(r=>manualIds.Contains(r.UserId)),"reserved existing accounts have no pre-completed workflows");
  Require(!await db.GatewayPayments.AnyAsync(p=>p.Status=="Paid")&&!await db.StripeWebhookEvents.AnyAsync()&&!await db.StripeCheckoutAttempts.AnyAsync()&&!await db.Payments.AnyAsync(p=>!p.IsDemo),"no fabricated verified payments");
  Require(!await db.Bookings.AnyAsync(b=>b.OwnerId!=b.Field.OwnerId||b.Price!=b.Field.HourlyPrice*b.DurationMinutes/60),"booking ownership and prices");
  var intervals=new List<(int Field,DateTimeOffset Start,DateTimeOffset End)>();
  intervals.AddRange((await db.Bookings.Where(b=>b.Status=="Confirmed"||b.Status=="Pending"&&b.PaymentDeadline>Now).Select(b=>new{b.FieldId,b.StartsAt,b.EndsAt}).ToListAsync()).Select(b=>(b.FieldId,b.StartsAt,b.EndsAt)));
  intervals.AddRange((await db.OpenGames.Where(g=>g.Status=="Scheduled").Select(g=>new{g.FieldId,g.StartsAt,g.EndsAt}).ToListAsync()).Select(g=>(g.FieldId,g.StartsAt,g.EndsAt)));
  intervals.AddRange((await db.TournamentMatches.Where(m=>(m.Status=="Scheduled"||m.Status=="Completed")&&m.StartsAt!=null).Select(m=>new{m.Tournament.FieldId,m.StartsAt,m.EndsAt}).ToListAsync()).Select(m=>(m.FieldId,m.StartsAt!.Value,m.EndsAt!.Value)));
  var conflicts=intervals.SelectMany((a,i)=>intervals.Skip(i+1).Where(b=>a.Field==b.Field&&a.Start<b.End&&b.Start<a.End).Select(b=>$"field {a.Field}: {a.Start:O} / {b.Start:O}")).ToList();
  Require(conflicts.Count==0,"active field allocations do not overlap: "+string.Join("; ",conflicts));
  var fieldPhotos=await db.FieldImages.Select(i=>i.StorageUrl).ToListAsync();Require(fieldPhotos.All(p=>File.Exists(Path.Combine(Root,"App_Data","field-images",p))),"field media exists");
  var badgeUrls=await db.Teams.Select(t=>t.BadgeUrl!).ToListAsync();Require(badgeUrls.All(p=>File.Exists(Path.Combine(Root,"App_Data","team-logos",Path.GetFileName(p)))),"team logos exist");
  int todayAvailable=0;foreach(var field in await db.Fields.Where(f=>!f.IsArchived).Select(f=>f.Id).ToListAsync())if(Enumerable.Range(13,10).Any(hour=>At(0,hour)>Now.AddMinutes(30)&&!intervals.Any(b=>b.Field==field&&b.Start<At(0,hour).AddHours(1)&&b.End>At(0,hour))))todayAvailable++;
  var summary=new{Database=Catalog,PreparedAt=Now,Players=96,Owners=12,Administrators=1,Accounts=109,Fields=30,PublicFields=29,Teams=18,RosterMembers=await db.TeamMembers.CountAsync(),UnaffiliatedPlayers=96-await db.TeamMembers.CountAsync(),OpenGames=await db.OpenGames.CountAsync(),UpcomingJoinableGames=await db.OpenGames.CountAsync(g=>g.StartsAt>Now&&g.Status=="Scheduled"&&g.Participants.Count(p=>p.Status=="Joined")<g.Capacity),GameParticipants=await db.GameParticipants.CountAsync(),Challenges=24,Tournaments=9,TournamentRegistrations=await db.TournamentRegistrations.CountAsync(),Fixtures=await db.TournamentMatches.CountAsync(),Bookings=await db.Bookings.CountAsync(),BookingStatuses=await db.Bookings.GroupBy(b=>b.Status).Select(g=>new{Status=g.Key,Count=g.Count()}).ToListAsync(),Feedback=await db.Feedback.CountAsync(),Messages=await db.Messages.CountAsync(),MembershipRequests=await db.TeamRequests.CountAsync(),LegacyDemoPayments=await db.Payments.CountAsync(),HistoricalCliqSimulations=await db.CliqDemoPayments.CountAsync(),VerifiedStripePaid=0,PublicFieldsWithSlotsToday=todayAvailable,WebsiteWorkflowTestsRun=0};
  await File.WriteAllTextAsync(Path.Combine(Out,"summary.json"),JsonSerializer.Serialize(summary,Pretty));Console.WriteLine(JsonSerializer.Serialize(summary,Pretty));
 }
}
