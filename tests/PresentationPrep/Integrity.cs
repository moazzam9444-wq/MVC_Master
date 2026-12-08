using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.Services.Tournaments;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.AspNetCore.Identity;

static partial class PresentationSeed
{
 static async Task Integrity(KicksDbContext db)
 {
  var checks=new List<string>();void Require(bool value,string label){if(!value)throw new Exception("Presentation integrity: "+label);checks.Add(label);}
  Require(await db.Fields.CountAsync()==36&&await db.Teams.CountAsync()==22&&await db.OpenGames.CountAsync()==36&&await db.Challenges.CountAsync()==26&&await db.Tournaments.CountAsync()==12,"Expected fixture quantities");
  Require(!await db.Users.AnyAsync(u=>!u.Email!.EndsWith(Domain)),"Fictional demo identities only");
  var hasher=new PasswordHasher<User>();Require((await db.Users.AsNoTracking().ToListAsync()).All(u=>hasher.VerifyHashedPassword(u,u.PasswordHash!,Password)!=PasswordVerificationResult.Failed),"Every demo password hash verifies without login requests");
  Require(!await db.Teams.AnyAsync(t=>t.Members.Count>t.Capacity||!t.Members.Any(m=>m.UserId==t.CaptainId)||t.Members.Any(m=>m.User.Status!="Active")),"Active captains, valid roster capacity and active members");
  Require(!await db.TeamMembers.GroupBy(m=>m.UserId).AnyAsync(g=>g.Count()>1),"No duplicate team memberships");
  Require(!await db.Bookings.AnyAsync(b=>b.OwnerId!=b.Field.OwnerId||b.Price!=b.Field.HourlyPrice*b.DurationMinutes/60),"Booking ownership and server pricing agree");
  Require(!await db.OpenGames.AnyAsync(g=>g.OrganizerId!=g.Field.OwnerId||g.Participants.Count(p=>p.Status=="Joined")>g.Capacity),"Game ownership and seat capacity agree");
  Require(!await db.TournamentRegistrations.AnyAsync(r=>r.Team.Format!=r.Tournament.Field.Format||r.CaptainId!=r.Team.CaptainId||r.Players.Count< int.Parse("5")),"Tournament format, captain and meaningful roster snapshots");
  Require(!await db.RegistrationPlayers.GroupBy(p=>new{p.Registration.TournamentId,p.UserId}).AnyAsync(g=>g.Count()>1),"No duplicate roster players within a tournament");
  Require(!await db.GatewayPayments.AnyAsync(p=>p.Status=="Paid"||p.PaidAt!=null)&&!await db.StripeCheckoutAttempts.AnyAsync()&&!await db.StripeWebhookEvents.AnyAsync()&&!await db.Payments.AnyAsync(p=>!p.IsDemo),"Zero fabricated Stripe verified payments, sessions or events");
  Require(!await db.GatewayPayments.AnyAsync(p=>p.AmountJod!=(p.BookingId!=null?p.Booking!.Price:p.RegistrationId!=null?p.Registration!.Tournament.EntryFee:p.GameParticipant!.Game.PlayerFee)||p.AmountUsdCents!=(long)(p.AmountJod*140)),"Ledger amounts match their actual payable records");
  Require(!await db.CliqDemoPayments.AnyAsync(c=>!c.IsSimulated||c.Status=="SimulatedPaid"&&c.Payment.Status!="Cancelled"),"CliQ simulations remain separate from Stripe capture state");
  var solo=await db.Users.SingleAsync(u=>u.Email=="player.independent"+Domain);var creator=await db.Users.SingleAsync(u=>u.Email=="team.creator"+Domain);
  Require(!await db.TeamMembers.AnyAsync(m=>m.UserId==solo.Id||m.UserId==creator.Id)&&!await db.GameParticipants.AnyAsync(p=>p.UserId==solo.Id||p.UserId==creator.Id)&&!await db.Bookings.AnyAsync(b=>b.UserId==solo.Id||b.UserId==creator.Id)&&!await db.TeamRequests.AnyAsync(r=>r.UserId==solo.Id||r.UserId==creator.Id),"Dedicated independent and creator accounts have untouched workflows");
  var empty=await db.Users.SingleAsync(u=>u.Email=="owner.empty"+Domain);Require(!await db.Fields.AnyAsync(f=>f.OwnerId==empty.Id),"Dedicated empty owner has no fields");
  var allocations=new List<(int Field,DateTimeOffset Start,DateTimeOffset End,string Label)>();
  allocations.AddRange((await db.Bookings.Where(b=>b.Status!="Cancelled").Select(b=>new{b.Id,b.FieldId,b.StartsAt,b.EndsAt}).ToListAsync()).Select(b=>(b.FieldId,b.StartsAt,b.EndsAt,"booking "+b.Id)));
  allocations.AddRange((await db.OpenGames.Where(g=>g.Status!="Cancelled").Select(g=>new{g.Id,g.FieldId,g.StartsAt,g.EndsAt}).ToListAsync()).Select(g=>(g.FieldId,g.StartsAt,g.EndsAt,"game "+g.Id)));
  allocations.AddRange((await db.TournamentMatches.Where(m=>m.StartsAt!=null&&(m.Status=="Scheduled"||m.Status=="Completed")).Select(m=>new{m.Id,m.Tournament.FieldId,m.StartsAt,m.EndsAt}).ToListAsync()).Select(m=>(m.FieldId,m.StartsAt!.Value,m.EndsAt!.Value,"fixture "+m.Id)));
  Require(!allocations.Any(a=>a.Start.Offset!=TimeSpan.FromHours(3)||a.Start.Minute!=0||a.Start.Hour<13||a.End.Date!=a.Start.Date||a.End.Hour>23),"Full-hour allocations respect 13:00–23:00 Amman hours");
  var conflicts=allocations.SelectMany((a,i)=>allocations.Skip(i+1).Where(b=>a.Field==b.Field&&a.Start<b.End&&b.Start<a.End).Select(b=>a.Label+" / "+b.Label)).ToArray();Require(conflicts.Length==0,"No overlapping field allocations: "+string.Join(",",conflicts));
  var matches=await db.TournamentMatches.Include(m=>m.InputSlots).ToListAsync();var byId=matches.ToDictionary(m=>m.Id);
  Require(matches.All(m=>m.InputSlots.Count==2&&m.InputSlots.All(s=>s.TournamentId==m.TournamentId&&(s.SourceMatchId==null||byId[s.SourceMatchId.Value].RoundNumber==m.RoundNumber-1&&s.RegistrationId==byId[s.SourceMatchId.Value].WinnerRegistrationId))),"Bracket feeder slots and advancement are consistent");
  Require(matches.Where(m=>m.Status=="Completed").All(m=>m.EndsAt<=Now&&m.InputSlots.Any(s=>s.RegistrationId==m.WinnerRegistrationId)),"Historical winners are real entry snapshots from ended fixtures");
  var photos=await db.FieldImages.Select(i=>i.StorageUrl).ToListAsync();Require(photos.All(p=>File.Exists(Path.Combine(Root,"App_Data","field-images",p))),"Every pitch image exists");
  Require((await db.Users.Where(u=>u.AvatarUrl!=null).Select(u=>u.AvatarUrl!).ToListAsync()).All(p=>File.Exists(Path.Combine(Root,"App_Data","field-images",Path.GetFileName(p)))),"Every profile avatar exists");
  Require((await db.Teams.Select(t=>t.BadgeUrl!).ToListAsync()).All(p=>File.Exists(Path.Combine(Root,"App_Data","team-logos",Path.GetFileName(p)))),"Every team logo exists");
  using(var cmd=db.Database.GetDbConnection().CreateCommand()){cmd.Transaction=db.Database.CurrentTransaction?.GetDbTransaction();cmd.CommandText="DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS;";using var r=await cmd.ExecuteReaderAsync();Require(!await r.ReadAsync(),"SQL Server CHECK and foreign-key validation");}
  // Query the existing read services, not just hand-written eligibility predicates. No writers are called.
  var env=new PresentationEnvironment(Root);var protection=new EphemeralDataProtectionProvider();var images=new FieldImageStore(env);var fields=new FieldService(db,protection,images,NullLogger<FieldService>.Instance);var rules=new ActivityRules(protection,TimeProvider.System);var config=new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"CliqDemo:Enabled","true"}}).Build();var reservations=new PaymentReservations(db,new SandboxSettings(config),TimeProvider.System);var cliq=new CliqDemoSettings(config,env);
  var gameService=new OpenGameService(db,fields,rules,protection,reservations);var cups=new TournamentService(db,fields,rules,protection,reservations,cliq);var challenges=new ChallengeService(db,fields,rules,reservations,cliq);
  JsonElement Data(object v)=>JsonSerializer.SerializeToElement(v);var last=Data(await gameService.Details(solo.Id,1));Require(last.GetProperty("CanJoin").GetBoolean()&&last.GetProperty("AvailablePlaces").GetInt32()==1,"Actual game service: independent player can join the final spot");
  var captain=await db.Users.SingleAsync(u=>u.Email=="captain.tournament"+Domain);var cup=Data(await cups.Details(captain.Id,1,false,true));Require(cup.GetProperty("CanRegister").GetBoolean()&&cup.GetProperty("Capacity").GetInt32()-cup.GetProperty("Count").GetInt32()==1,"Actual tournament service: dedicated captain can register for the final slot");
  var organizer=await db.Users.SingleAsync(u=>u.Email=="owner.organizer"+Domain);Require(Data(await cups.Details(organizer.Id,4,true,false)).GetProperty("CanGenerate").GetBoolean(),"Actual tournament service: full event can generate its draw");
  foreach(var id in new[]{5,6})Require(Data(await cups.Details(organizer.Id,id,true,false)).GetProperty("Matches").EnumerateArray().Any(m=>m.GetProperty("CanResult").GetBoolean()),"Actual tournament service: result entry ready for tournament "+id);
  Require(Data(await cups.Details(solo.Id,7,false,true)).GetProperty("Champion").ValueKind!=JsonValueKind.Null,"Actual tournament service: completed championship has a winner");
  var opponent=await db.Users.SingleAsync(u=>u.Email=="captain.opponent"+Domain);Require(Data(await challenges.Detail(opponent.Id,1)).GetProperty("CanApply").GetBoolean(),"Actual challenge service: another captain can apply to the open challenge");
  int availableToday=0;foreach(var f in await fields.PublicFields.Select(f=>f.Id).ToListAsync())foreach(var h in Enumerable.Range(13,10)){if(At(0,h)>Now.AddMinutes(30)&&!await FieldOccupancy.Occupied(db,f,At(0,h),At(0,h).AddHours(1))){availableToday++;break;}}
  Require(availableToday>0,"Real availability service finds bookable fields today");
  var summary=new{Database=Catalog,PreparedAt=Now,AmmanDate=Today.ToString("yyyy-MM-dd"),Players=140,ActiveOwners=15,Administrators=1,Accounts=await db.Users.CountAsync(),PendingAccounts=await db.Users.CountAsync(u=>u.Status=="Pending"),InactiveAccounts=await db.Users.CountAsync(u=>u.Status=="Inactive"),RejectedAccounts=await db.Users.CountAsync(u=>u.Status=="Rejected"),Fields=36,PublicFields=await fields.PublicFields.CountAsync(),Teams=22,RosterMembers=await db.TeamMembers.CountAsync(),IndependentPlayers=140-await db.TeamMembers.CountAsync(),OpenGames=36,JoinableGames=await db.OpenGames.CountAsync(g=>g.StartsAt>Now&&g.Status=="Scheduled"&&g.Participants.Count(p=>p.Status=="Joined")<g.Capacity),GameParticipants=await db.GameParticipants.CountAsync(),Challenges=26,OpenChallengePostings=await db.Challenges.CountAsync(c=>c.Status=="Open"&&c.OpponentTeamId==null),Tournaments=12,Registrations=await db.TournamentRegistrations.CountAsync(),Fixtures=matches.Count,Bookings=await db.Bookings.CountAsync(),BookingStatuses=await db.Bookings.GroupBy(b=>b.Status).Select(g=>new{Status=g.Key,Count=g.Count()}).ToListAsync(),LegacyDemoPayments=await db.Payments.CountAsync(),CliqSimulationRecords=await db.CliqDemoPayments.CountAsync(),StripeVerifiedPayments=0,Messages=await db.Messages.CountAsync(),Feedback=await db.Feedback.CountAsync(),TeamRequests=await db.TeamRequests.CountAsync(),PublicFieldsAvailableToday=availableToday,ReadOnlyChecks=checks.Count,WebsiteWorkflowTestsRun=0};
  await File.WriteAllTextAsync(Path.Combine(Out,"summary.json"),JsonSerializer.Serialize(summary,Pretty));await File.WriteAllTextAsync(Path.Combine(Out,"integrity.json"),JsonSerializer.Serialize(new{Passed=checks,MutationServicesCalled=0},Pretty));Console.WriteLine(JsonSerializer.Serialize(summary,Pretty));
 }
}
