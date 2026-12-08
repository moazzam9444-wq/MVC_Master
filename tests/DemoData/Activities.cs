using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Payments;
using KicksMvc.Services.Tournaments;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static partial class DemoSeed
{
 static async Task Activities(IServiceProvider services,DemoClock clock,Func<int,int,DateTimeOffset> at,DateTimeOffset now,User admin,List<User> owners,List<User> players,List<Field> fields,List<Team> teams)
 {
  var db=services.GetRequiredService<KicksDbContext>();var bookings=services.GetRequiredService<BookingService>();var games=services.GetRequiredService<OpenGameService>();var challenges=services.GetRequiredService<ChallengeService>();var tournaments=services.GetRequiredService<TournamentService>();
  // Legacy demo history is explicitly marked IsDemo. No Stripe success, webhook, or session is fabricated.
  for(int i=0;i<48;i++){
   var f=fields[i%24];var start=at(-30-i/24,i%2==0?15:18);var duration=i%3==0?120:60;var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[i%66].Id,StartsAt=start,DurationMinutes=duration,Price=f.HourlyPrice*duration/60,OwnerNet=f.HourlyPrice*duration/60,Status="Confirmed",CreatedAt=start.AddDays(-5)};db.Bookings.Add(b);await db.SaveChangesAsync();
   if(i%4==3){clock.Now=start.AddDays(-1);db.ChangeTracker.Clear();var d=await bookings.GetAsync(b.Id,b.OwnerId,true);await bookings.ChangeStatusAsync(b.Id,b.OwnerId,true,d!.Version,false);}
   else {clock.Now=now;if(i%4!=2){var d=await bookings.GetAsync(b.Id,b.OwnerId,true);await bookings.ChangeStatusAsync(b.Id,b.OwnerId,true,d!.Version,true);}if(b.Price>0)db.Payments.Add(new(){PayerId=b.UserId,PlatformAdminId=admin.Id,OwnerId=b.OwnerId,BookingId=b.Id,Amount=b.Price,OwnerNet=b.Price,Status="Paid (demo)",IsDemo=true,CreatedAt=start.AddDays(-4)});await db.SaveChangesAsync();}
  }
  Console.WriteLine("48 legacy demo bookings created, including completed, owner-actionable ended, and cancelled history.");
  // Open Games are intentionally free: the implemented creation service never collects a player fee.
  var gameIds=new List<int>();
  for(int i=0;i<34;i++){
   bool past=i>=24&&i<30,cancel=i>=30;var f=fields[i%24];int day=past?-14-(i-24):cancel?10+i-30:1+i;int hour=18;clock.Now=past?at(-45,10):now;
   var input=new GameInput{FieldId=f.Id,Date=DateOnly.FromDateTime(at(day,hour).Date),Hour=hour,DurationMinutes=i%4==0?120:60,Capacity=2*int.Parse(f.Format[..1]),Title=new[]{"مباراة الأصدقاء","سهرة كروية","لقاء نهاية الأسبوع","تحدي المهارات"}[i%4]+" — "+f.City,Level=new[]{"All levels","Casual","Intermediate","Competitive"}[i%4]};Valid(input);
   var q=await games.QuoteGame(f.OwnerId,input);var id=(await games.Create(f.OwnerId,Prop(q,"Token"))).Id;gameIds.Add(id);int count=i%8==7?input.Capacity:Math.Min(input.Capacity-2,4+i%4);
   for(int n=0;n<count;n++)await games.Join(players[(i*3+n)%66].Id,id,new[]{"Goalkeeper","Defender","Midfielder","Forward"}[n%4]);
   if(i%3==0&&count<input.Capacity){var user=players[(i*3+count)%66];await games.Join(user.Id,id,"Midfielder");await games.Leave(user.Id,id);}
   if(cancel)await games.Manage(f.OwnerId,id,Prop(await games.Details(f.OwnerId,id),"Version"),null);
   var record=await db.OpenGames.SingleAsync(g=>g.Id==id);record.CreatedAt=at(Math.Min(-1,day-7),12);await db.SaveChangesAsync();
  }
  clock.Now=now;
  // A game today lets dashboards and "today" searches show useful current activity.
  var todayGame=new GameInput{FieldId=fields[14].Id,Date=DateOnly.FromDateTime(at(0,19).Date),Hour=19,DurationMinutes=60,Capacity=10,Title="لقاء اليوم — Jerash",Level="All levels"};if(at(0,19)>now.AddHours(1)){var q=await games.QuoteGame(fields[14].OwnerId,todayGame);var id=(await games.Create(fields[14].OwnerId,Prop(q,"Token"))).Id;for(int j=0;j<4;j++)await games.Join(players[40+j].Id,id,"Midfielder");gameIds.Add(id);}
  Console.WriteLine("Open Games created through quotes, joins, leaves and owner cancellation.");
  async Task<int> Cup(string name,int field,int day,int capacity,int[] roster,decimal fee=0,int open=-3,int? close=null,int endDayOffset=0){
   var f=fields[field];var input=new TournamentInput{Name=name,FieldId=f.Id,Description="بطولة تجريبية خيالية لاختبار التسجيل والقرعة والنتائج. Fictional demo competition, not a real event.",RegistrationOpensLocal=at(open,12).DateTime,RegistrationClosesLocal=at(close??day-2,12).DateTime,StartsLocal=at(day,13).DateTime,EndsLocal=at(day+endDayOffset,23).DateTime,Capacity=capacity,MatchDurationMinutes=60,EntryFee=fee,Prize="كأس تذكاري تجريبي",Level="All levels"};Valid(input);
   var q=await tournaments.QuoteCreation(f.OwnerId,input);int id=(await tournaments.Create(f.OwnerId,Prop(q,"Token"))).Id;foreach(var ti in roster)await tournaments.Register(teams[ti].CaptainId,id);return id;
  }
  async Task<JsonElement> CupDetail(int id){db.ChangeTracker.Clear();var t=await db.Tournaments.AsNoTracking().SingleAsync(t=>t.Id==id);return Json(await tournaments.Details(t.CreatedBy,id,true,false));}
  async Task Generate(int id){var t=await db.Tournaments.AsNoTracking().SingleAsync(t=>t.Id==id);await tournaments.Generate(t.CreatedBy,id,(await CupDetail(id)).GetProperty("Version").GetString()!);}
  async Task Schedule(int id,int match,int day,int hour){var t=await db.Tournaments.AsNoTracking().SingleAsync(t=>t.Id==id);var m=(await CupDetail(id)).GetProperty("Matches").EnumerateArray().Single(m=>m.GetProperty("Id").GetInt32()==match);await tournaments.Schedule(t.CreatedBy,id,match,new(){Date=DateOnly.FromDateTime(at(day,hour).Date),Hour=hour,DurationMinutes=60,Version=m.GetProperty("Version").GetString()!});}
  async Task Result(int id,int match,bool penalty=false){var t=await db.Tournaments.AsNoTracking().SingleAsync(t=>t.Id==id);var m=(await CupDetail(id)).GetProperty("Matches").EnumerateArray().Single(m=>m.GetProperty("Id").GetInt32()==match);await tournaments.Result(t.CreatedBy,id,match,new(){HomeScore=penalty?2:3,AwayScore=2,HomePenalties=penalty?5:null,AwayPenalties=penalty?4:null,Version=m.GetProperty("Version").GetString()!});}
  var cups=new List<int>();
  clock.Now=at(-24,10);var completed=await Cup("كأس اليرموك الشتوي — Completed",0,-10,4,[0,1,2,3],open:-25,close:-12);cups.Add(completed);await Generate(completed);
  var firstRound=await db.TournamentMatches.Where(m=>m.TournamentId==completed&&m.RoundNumber==1).OrderBy(m=>m.MatchNumber).Select(m=>m.Id).ToArrayAsync();await Schedule(completed,firstRound[0],-10,13);await Schedule(completed,firstRound[1],-10,14);
  clock.Now=at(-10,14);await Result(completed,firstRound[0]);clock.Now=at(-10,15);await Result(completed,firstRound[1],true);int final=await db.TournamentMatches.Where(m=>m.TournamentId==completed&&m.RoundNumber==2).Select(m=>m.Id).SingleAsync();await Schedule(completed,final,-10,16);clock.Now=at(-10,17);await Result(completed,final);
  clock.Now=at(-8,10);var current=await Cup("بطولة العاصمة — In Progress",7,-1,8,Enumerable.Range(0,8).ToArray(),open:-9,close:-3,endDayOffset:2);cups.Add(current);await Generate(current);
  firstRound=await db.TournamentMatches.Where(m=>m.TournamentId==current&&m.RoundNumber==1).OrderBy(m=>m.MatchNumber).Select(m=>m.Id).ToArrayAsync();for(int j=0;j<4;j++)await Schedule(current,firstRound[j],-1,13+j);
  clock.Now=at(-1,18);for(int j=0;j<3;j++)await Result(current,firstRound[j],j==1);int semi=await db.TournamentMatches.Where(m=>m.TournamentId==current&&m.RoundNumber==2&&m.MatchNumber==1).Select(m=>m.Id).SingleAsync();await Schedule(current,semi,0,20);
  clock.Now=now;
  var registration=await Cup("كأس أصدقاء اليرموك — Open Entry",0,14,8,[0,1]);cups.Add(registration);
  var jerash=await Cup("درع جرش — One Place Left",14,9,4,[2,3,4,5]);await tournaments.Withdraw(teams[5].CaptainId,jerash);cups.Add(jerash);
  var draw=await Cup("كأس عجلون المجتمعي — Draw Ready",11,5,4,[0,1,2,3]);cups.Add(draw);await Generate(draw);firstRound=await db.TournamentMatches.Where(m=>m.TournamentId==draw&&m.RoundNumber==1).OrderBy(m=>m.MatchNumber).Select(m=>m.Id).ToArrayAsync();for(int j=0;j<2;j++)await Schedule(draw,firstRound[j],5,13+j);
  var six=await Cup("كأس الزرقاء للسداسيات",9,4,2,[8,9]);cups.Add(six);await Generate(six);var only=await db.TournamentMatches.Where(m=>m.TournamentId==six).Select(m=>m.Id).SingleAsync();await Schedule(six,only,4,18);
  var notOpen=await Cup("كأس العقبة للسباعيات — Opens Later",23,30,4,[],open:7,close:27);cups.Add(notOpen);
  var cancelled=await Cup("كأس مرتفعات السلط — Cancelled",17,12,8,[4],close:10);cups.Add(cancelled);await tournaments.Cancel(fields[17].OwnerId,cancelled,(await CupDetail(cancelled)).GetProperty("Version").GetString()!);
  Console.WriteLine("Tournament registrations, frozen rosters, real generated brackets, fixtures, penalty results, completed and actionable in-progress stages created.");
  // Accepted, pending, declined, withdrawn, expired, and booked proposals use existing captain rules.
  var challengeIds=new List<int>();
  for(int i=0;i<10;i++){
   bool past=i>=7;clock.Now=past?at(-20,10):now;int day=past?-5-(i-7):3+i;int host=i%6,target=(i+1)%6;int? field=i is 1 or 7?fields[3].Id:i==4?fields[0].Id:null;
   var input=new ChallengeInput{TargetTeamId=teams[target].Id,FieldId=field,Date=DateOnly.FromDateTime(at(day,16).Date),Hour=16,DurationMinutes=i%2==0?120:60,Note="مباراة ودية بين فريقين ضمن بيانات العرض التجريبية."};Valid(input);var id=await challenges.Create(teams[host].CaptainId,input);challengeIds.Add(id);
   if(i is 1 or 2 or 4 or 7){await challenges.Respond(teams[target].CaptainId,id,"accept",Prop(await challenges.Detail(teams[target].CaptainId,id),"Version"));}
   else if(i==3)await challenges.Respond(teams[target].CaptainId,id,"reject",Prop(await challenges.Detail(teams[target].CaptainId,id),"Version"));
   else if(i==5)await challenges.Respond(teams[host].CaptainId,id,"withdraw",Prop(await challenges.Detail(teams[host].CaptainId,id),"Version"));
  }
  // Ended team reservations retain their actual Booked/Confirmed history. The current
  // backend has no dedicated challenge completion action; generic booking edits forbid it.
  clock.Now=now;
  // Upcoming free reservations remain genuinely confirmed; priced reservations create only real sandbox holds.
  for(int i=0;i<16;i++){
   var f=fields[i%2==0?3:11];int day=2+i/2;var input=new BookingSlotInput{FieldId=f.Id,Date=DateOnly.FromDateTime(at(day,14).Date),Hour=14,DurationMinutes=i%3==0?120:60};Valid(input);
   if(await FieldOccupancy.Occupied(db,f.Id,at(day,14),at(day,14).AddMinutes(input.DurationMinutes)))continue;
   var quote=await bookings.QuoteAsync(players[66+i%12].Id,input);var b=(await bookings.CreateAsync(players[66+i%12].Id,quote.QuoteToken)).Booking;
   if(i%5==4)await bookings.ChangeStatusAsync(b.Id,f.OwnerId,true,b.Version,false);
  }
  if(at(0,13)>now){var q=await bookings.QuoteAsync(players[66].Id,new(){FieldId=fields[3].Id,Date=DateOnly.FromDateTime(at(0,13).Date),Hour=13,DurationMinutes=60});await bookings.CreateAsync(players[66].Id,q.QuoteToken);}
  // Expiry and cancellation fixtures are generated by actual reservation services, without fake Stripe sessions.
  var sandbox=services.GetRequiredService<SandboxSettings>();sandbox.Rate();
  clock.Now=now.AddHours(-2);var expiredQuote=await bookings.QuoteAsync(players[67].Id,new(){FieldId=fields[0].Id,Date=DateOnly.FromDateTime(at(6,20).Date),Hour=20,DurationMinutes=60});await bookings.CreateAsync(players[67].Id,expiredQuote.QuoteToken);clock.Now=now;db.ChangeTracker.Clear();await services.GetRequiredService<StripePaymentService>().Sweep();
  for(int i=0;i<5;i++){var f=fields[4+i];var q=await bookings.QuoteAsync(players[66+i].Id,new(){FieldId=f.Id,Date=DateOnly.FromDateTime(at(8+i,20).Date),Hour=20,DurationMinutes=i%2==0?120:60});var b=(await bookings.CreateAsync(players[66+i].Id,q.QuoteToken)).Booking;if(i==4)await bookings.ChangeStatusAsync(b.Id,f.OwnerId,true,b.Version,false);}
  var paidCup=await Cup("كأس العاصمة — Sandbox Entry",4,21,8,[0,1],fee:15);cups.Add(paidCup);
  for(int i=0;i<24;i++)db.Feedback.Add(new(){Name=players[i].FullName,Email=players[i].Email!,Rating=3+i%3,Message=new[]{"تجربة الحجز واضحة وسهلة، والتفاصيل ساعدتني أختار الملعب.","المباريات المفتوحة ساعدتني أتعرف على لاعبين وألعب بانتظام.","اقتراح تجريبي: زيادة تنوع الملاعب والمواعيد المسائية.","تنظيم الفريق ومتابعة الحجوزات من مكان واحد عملي ومريح."}[i%4],CreatedAt=now.AddHours(-i*8)});
  var history=await db.Bookings.Where(b=>b.Status=="Completed"||b.Status=="Confirmed").OrderBy(b=>b.Id).Take(20).ToListAsync();foreach(var b in history){db.Messages.Add(new(){SenderId=b.OwnerId,RecipientId=b.UserId,Body="أهلاً! تفاصيل حجزك موجودة في صفحة الحجوزات. بنتمنى لكم مباراة موفقة.",CreatedAt=now.AddHours(-20)});db.Messages.Add(new(){SenderId=b.UserId,RecipientId=b.OwnerId,Body="شكراً، شفت تفاصيل الحجز وبوصل قبل بداية المباراة.",ReadAt=now.AddHours(-3),CreatedAt=now.AddHours(-10)});}
  for(int i=66;i<72;i++)db.Messages.Add(new(){SenderId=admin.Id,RecipientId=players[i].Id,Body="أهلاً في KICKS! فيك تستكشف الملاعب والمباريات المفتوحة من الموقع.",CreatedAt=now.AddHours(-1)});
  foreach(var t in await db.Tournaments.ToListAsync())t.CreatedAt=t.RegistrationOpensAt!.Value.AddDays(-1)<now?t.RegistrationOpensAt.Value.AddDays(-1):now.AddDays(-2);
  foreach(var c in await db.Challenges.ToListAsync())c.CreatedAt=c.StartsAt<now?c.StartsAt.AddDays(-5):now.AddDays(-1);
  foreach(var r in await db.ChallengeRequests.Include(r=>r.Challenge).ToListAsync())r.CreatedAt=r.Challenge.CreatedAt.AddHours(1);
  foreach(var b in await db.Bookings.Where(b=>b.ChallengeId!=null&&b.StartsAt<now).ToListAsync())b.CreatedAt=b.StartsAt.AddDays(-4);
  foreach(var p in await db.GameParticipants.Include(p=>p.Game).ToListAsync())p.CreatedAt=p.Game.CreatedAt.AddHours(1);
  foreach(var r in await db.TournamentRegistrations.Include(r=>r.Tournament).ToListAsync())r.CreatedAt=r.Tournament.RegistrationOpensAt!.Value.AddHours(1);
  foreach(var m in await db.TeamMembers.ToListAsync())m.JoinedAt=at(-55,12);
  foreach(var r in await db.TeamRequests.ToListAsync()){r.CreatedAt=r.Status=="Accepted"?at(-56,12):now.AddDays(-1);if(r.Status=="Accepted")r.ReviewedAt=at(-55,12);}
  await db.SaveChangesAsync();clock.Now=now;
  var manifest=new{Database=Catalog,SeededAt=now,Timezone="Asia/Amman (UTC+03:00)",AccountsFile="accounts.csv",Fields=fields.Select(f=>new{f.Id,f.Name,f.City,f.Format,f.HourlyPrice,f.OwnerId,f.IsArchived}),Teams=teams.Select(t=>new{t.Id,t.Name,t.Format,t.CaptainId}),GameIds=gameIds,Tournaments=cups,Challenges=challengeIds,Recommended=new{Player="player67"+Domain,Captain="player01"+Domain,Rival="player06"+Domain,Owner="owner01"+Domain,InProgressCupOwner="owner04"+Domain,Admin="admin"+Domain},Limitations=new[]{"Open Games are free-only in the implemented service.","No field-review or separate invitation/notification table; feedback, membership requests and unread messages are provided.","Field ratings are illustrative legacy catalog metadata, not aggregated player reviews.","Historical Paid (demo) records are separate from Stripe; no successful Stripe event/session is fabricated.","Ended team bookings retain their history; the current server has no dedicated challenge completion or result action."}};
  Directory.CreateDirectory(Out);await File.WriteAllTextAsync(Path.Combine(Out,"manifest.json"),JsonSerializer.Serialize(manifest,Pretty));Console.WriteLine("Dataset created. Verifying constraints, availability and workflow consistency...");
 }
}


