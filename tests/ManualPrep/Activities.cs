using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.EntityFrameworkCore;

static partial class ManualSeed
{
 static async Task Activities(KicksDbContext db,User admin,List<User> owners,List<User> players,List<Field> fields,List<Team> teams)
 {
  // These are background fixture rows, not calls to website business workflows.
  var history=new List<Booking>();
  for(int i=0;i<52;i++){
   var f=fields[i%29];var start=At(-30-i/29,i%2==0?15:18);var duration=i%3==0?120:60;var amount=f.HourlyPrice*duration/60;
   var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[i%80].Id,StartsAt=start,DurationMinutes=duration,Price=amount,OwnerNet=amount,Status=i%4==3?"Cancelled":i%4==2?"Confirmed":"Completed",CreatedAt=start.AddDays(-5)};
   if(b.Status=="Cancelled"){b.CancelledAt=start.AddDays(-3);b.CancelledBy=b.UserId;b.CancellationReason="Cancelled";}db.Bookings.Add(b);history.Add(b);
  }
  await db.SaveChangesAsync();var cliqHistory=history.Where(b=>b.Status=="Completed"&&b.Price>0).Take(5).ToList();
  foreach(var b in history.Where(b=>b.Price>0&&!cliqHistory.Contains(b)))db.Payments.Add(new(){PayerId=b.UserId,PlatformAdminId=admin.Id,OwnerId=b.OwnerId,BookingId=b.Id,Amount=b.Price,OwnerNet=b.Price,Status=b.Status=="Cancelled"?"Refunded (demo)":"Paid (demo)",IsDemo=true,RefundedAt=b.Status=="Cancelled"?b.StartsAt.AddDays(-2):null,CreatedAt=b.CreatedAt.AddHours(1)});
  foreach(var b in cliqHistory){var p=new GatewayPayment{PayerId=b.UserId,BookingId=b.Id,AmountJod=b.Price,UsdPerJod=1.4m,AmountUsdCents=(long)(b.Price*140),Status="Cancelled",CreatedAt=b.CreatedAt,HoldExpiresAt=b.CreatedAt.AddMinutes(30)};db.GatewayPayments.Add(p);db.CliqDemoPayments.Add(new(){PaymentId=p.Id,MessageId="MANUAL-HISTORY-CLIQ-"+Guid.NewGuid().ToString("N"),Status="SimulatedPaid",Attempts=1,CreatedAt=p.CreatedAt,UpdatedAt=p.CreatedAt.AddMinutes(5)});}
  for(int i=0;i<2;i++){var f=fields[i==0?10:18];var start=At(-20-i,20);var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[50+i].Id,StartsAt=start,DurationMinutes=60,Price=f.HourlyPrice,OwnerNet=f.HourlyPrice,Status="Cancelled",CancellationReason=i==0?"Expired":"Cancelled",CancelledAt=start.AddDays(-2),CancelledBy=i==0?null:players[50+i].Id,PaymentDeadline=start.AddDays(-2),CreatedAt=start.AddDays(-2).AddMinutes(-30)};db.Bookings.Add(b);await db.SaveChangesAsync();db.GatewayPayments.Add(new(){PayerId=b.UserId,BookingId=b.Id,AmountJod=b.Price,UsdPerJod=1.4m,AmountUsdCents=(long)(b.Price*140),Status=i==0?"Expired":"Cancelled",CreatedAt=b.CreatedAt,HoldExpiresAt=b.PaymentDeadline!.Value});}
  for(int i=0;i<14;i++){var f=fields[i%2==0?3:11];var day=2+i/2;db.Bookings.Add(new(){FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[60+i].Id,StartsAt=At(day,i%2==1&&day==4?20:14),DurationMinutes=i%3==0?120:60,Status="Confirmed",CreatedAt=Now.AddDays(-1)});}
  foreach(var fi in new[]{3,11}){var f=fields[fi];db.Bookings.Add(new(){FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[70+fi%2].Id,StartsAt=At(0,14)>Now.AddMinutes(30)?At(0,14):At(1,14),DurationMinutes=60,Status="Confirmed",CreatedAt=Now.AddDays(-1)});}
  for(int i=0;i<3;i++){var f=fields[i];var deadline=DateTimeOffset.FromUnixTimeSeconds(Now.ToUnixTimeSeconds()+1800);var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[i].Id,StartsAt=At(3+i,20),DurationMinutes=60,Price=f.HourlyPrice,OwnerNet=f.HourlyPrice,Status="Pending",PaymentDeadline=deadline,CreatedAt=Now};db.Bookings.Add(b);await db.SaveChangesAsync();db.GatewayPayments.Add(new(){PayerId=b.UserId,BookingId=b.Id,AmountJod=b.Price,UsdPerJod=1.4m,AmountUsdCents=(long)(b.Price*140),HoldExpiresAt=deadline,CreatedAt=Now});}
  for(int i=0;i<32;i++){
   bool past=i>=29;var f=fields[past?20+i-29:i];var day=past?-14-(i-29):i%7+1;var hour=18;if(i==14){day=At(0,19)>Now.AddHours(1)?0:1;hour=19;}
   var start=At(day,hour);var g=new OpenGame{FieldId=f.Id,OrganizerId=f.OwnerId,Title=new[]{"مباراة الأصدقاء","سهرة كروية","لقاء نهاية الأسبوع","كرة للجميع"}[i%4]+" — "+f.City,StartsAt=start,DurationMinutes=i%4==0?120:60,Capacity=2*int.Parse(f.Format[..1]),Level=new[]{"All levels","Casual","Intermediate","Competitive"}[i%4],PlayerFee=0,Status="Scheduled",CreatedAt=past?start.AddDays(-7):Now.AddDays(-3)};db.OpenGames.Add(g);await db.SaveChangesAsync();for(int n=0;n<4+i%3;n++)db.GameParticipants.Add(new(){GameId=g.Id,UserId=players[(i*2+n)%80].Id,Position=new[]{"Goalkeeper","Defender","Midfielder","Forward"}[n%4],Status="Joined",CreatedAt=g.CreatedAt.AddHours(1)});
  }
  var cups=new List<Tournament>();
  async Task<(Tournament Cup,List<TournamentRegistration> Entries)> Cup(string name,int fi,int day,int capacity,int[] ti,decimal fee=0,bool cancelled=false,bool later=false){
   var f=fields[fi];var t=new Tournament{CreatedBy=f.OwnerId,FieldId=f.Id,Name=name,Description="بطولة عرض خيالية لمجتمع كرة القدم. Fictional background competition for manual testing.",StartsAt=At(day,13),DurationMinutes=(day==-1?3*24*60:0)+600,RegistrationOpensAt=At(later?3:day<0?day-20:-5,12),RegistrationClosesAt=At(day-2,12),MatchDurationMinutes=60,CreationKey=Guid.NewGuid(),Capacity=capacity,EntryFee=fee,Prize="كأس تذكاري تجريبي",System="Single elimination",Level="All levels",CreatedAt=At(day<0?day-25:-15),Status=cancelled?"Cancelled":"Scheduled",CancelledAt=cancelled?Now.AddDays(-1):null,CancelledBy=cancelled?f.OwnerId:null};db.Tournaments.Add(t);await db.SaveChangesAsync();var entries=new List<TournamentRegistration>();foreach(var index in ti){var team=teams[index];var captain=players.Single(u=>u.Id==team.CaptainId);var r=new TournamentRegistration{TournamentId=t.Id,TeamId=team.Id,CaptainId=team.CaptainId,TeamNameSnapshot=team.Name,CaptainNameSnapshot=captain.FullName,EmailSnapshot=captain.Email!,Status=cancelled?"Withdrawn":"Registered",WithdrawnAt=cancelled?Now.AddDays(-1):null,WithdrawnBy=cancelled?f.OwnerId:null,CreatedAt=t.RegistrationOpensAt!.Value.AddHours(1)};db.TournamentRegistrations.Add(r);await db.SaveChangesAsync();foreach(var m in await db.TeamMembers.Where(m=>m.TeamId==team.Id).ToListAsync())db.RegistrationPlayers.Add(new(){RegistrationId=r.Id,UserId=m.UserId,NameSnapshot=players.Single(u=>u.Id==m.UserId).FullName,Position=m.Position});entries.Add(r);}await db.SaveChangesAsync();cups.Add(t);return(t,entries);
  }
  async Task Bracket(Tournament t,List<TournamentRegistration> entries,int day,bool completed=false,bool current=false){
   t.DrawStartedAt=completed?At(day-1,10):current?At(-2,10):Now.AddHours(-1);foreach(var pair in entries.Select((r,i)=>(r,i)))db.TournamentDrawEntries.Add(new(){RegistrationId=pair.r.Id,TournamentId=t.Id,SeedPosition=pair.i+1});await db.SaveChangesAsync();
   int rounds=(int)Math.Log2(entries.Count);List<TournamentMatche> previous=[];
   for(int round=1;round<=rounds;round++){var next=new List<TournamentMatche>();for(int n=0;n<entries.Count/(1<<round);n++){
    bool scored=completed||current&&round==1&&n<3;bool scheduled=scored||round==1||current&&round==2&&n==0;
    int hour=round==1?13+n:17;var start=scheduled?(current&&round==2?At(0,20):At(day,hour)):(DateTimeOffset?)null;
    int? home=round==1?entries[n*2].Id:previous[n*2].WinnerRegistrationId;int? away=round==1?entries[n*2+1].Id:previous[n*2+1].WinnerRegistrationId;
    var m=new TournamentMatche{TournamentId=t.Id,RoundNumber=round,MatchNumber=n+1,Status=scored?"Completed":scheduled?"Scheduled":"Draft",StartsAt=start,DurationMinutes=scheduled?60:null,WinnerRegistrationId=scored?home:null,HomeScore=scored?3:null,AwayScore=scored?1:null,UpdatedBy=scored?t.CreatedBy:null,UpdatedAt=scored?start!.Value.AddHours(1):null};
    if(completed&&round==1&&n==1){m.HomeScore=2;m.AwayScore=2;m.HomePenalties=5;m.AwayPenalties=4;}
    db.TournamentMatches.Add(m);await db.SaveChangesAsync();db.TournamentMatchSlots.AddRange(new TournamentMatchSlot{MatchId=m.Id,TournamentId=t.Id,SlotNumber=1,RegistrationId=home,SourceMatchId=round==1?null:previous[n*2].Id},new TournamentMatchSlot{MatchId=m.Id,TournamentId=t.Id,SlotNumber=2,RegistrationId=away,SourceMatchId=round==1?null:previous[n*2+1].Id});next.Add(m);
   }await db.SaveChangesAsync();previous=next;}
  }
  var c=await Cup("كأس اليرموك الشتوي — Completed history",0,-10,4,[0,1,2,3]);await Bracket(c.Cup,c.Entries,-10,completed:true);
  c=await Cup("بطولة العاصمة — In progress",7,-1,8,[0,1,2,3,4,5,6,7]);await Bracket(c.Cup,c.Entries,-1,current:true);
  await Cup("كأس أصدقاء اليرموك — Open registration",0,10,8,[0,1]);
  await Cup("درع جرش — One place available",14,7,4,[2,3,4]);
  c=await Cup("كأس عجلون — Draw ready",11,4,4,[0,1,2,3]);await Bracket(c.Cup,c.Entries,4);
  c=await Cup("كأس الزرقاء للسداسيات",9,5,2,[12,13]);await Bracket(c.Cup,c.Entries,5);
  await Cup("كأس العقبة للسباعيات — Opens later",23,14,4,[],later:true);
  await Cup("كأس العاصمة — Demo payment entry",4,12,8,[],fee:10);
  await Cup("كأس السلط — Cancelled history",17,15,8,[4],cancelled:true);
  for(int i=0;i<24;i++){
   var host=teams[i%8];var target=teams[(i+1)%8];bool booked=i>=20&&i<=22,past=i>=22;var day=past?i==22?-5:-2:3+i;Field? f=booked?fields[i%2==0?3:11]:i<12&&i%3==0?fields[0]:null;
   var status=booked?"Booked":i>=16&&i<20?"Cancelled":i>=12&&i<16?"Agreed":"Open";var requestStatus=booked||status=="Agreed"?"Accepted":i>=16&&i<18?"Declined":i>=18&&i<20?"Withdrawn":"Pending";
   var proposal=new Challenge{HostTeamId=host.Id,OpponentTeamId=target.Id,PostedBy=host.CaptainId,FieldId=f?.Id,City=f?.City??host.City,Format="5v5",Level=host.Level,StartsAt=At(day,16),DurationMinutes=i%3==0?120:60,PaymentMode="Legacy full",CostAgreement="Host team pays",QuotedPrice=f==null?null:f.HourlyPrice*(i%3==0?2:1),Status=status,Note="مباراة ودية خيالية بين فريقين محليين ضمن بيانات العرض.",CreatedAt=past?At(day-8,12):Now.AddDays(-1)};db.Challenges.Add(proposal);await db.SaveChangesAsync();db.ChallengeRequests.Add(new(){ChallengeId=proposal.Id,TeamId=target.Id,Status=requestStatus,Note=proposal.Note,CreatedAt=proposal.CreatedAt.AddMinutes(30)});
   if(booked){var b=new Booking{FieldId=f!.Id,OwnerId=f.OwnerId,UserId=host.CaptainId,ChallengeId=proposal.Id,StartsAt=proposal.StartsAt,DurationMinutes=proposal.DurationMinutes,Price=0,OwnerNet=0,Status="Confirmed",CreatedAt=proposal.CreatedAt};db.Bookings.Add(b);await db.SaveChangesAsync();db.BookingTeams.AddRange(new BookingTeam{BookingId=b.Id,TeamId=host.Id,CaptainId=host.CaptainId,TeamNameSnapshot=host.Name},new BookingTeam{BookingId=b.Id,TeamId=target.Id,CaptainId=target.CaptainId,TeamNameSnapshot=target.Name});}
  }
  for(int i=0;i<32;i++)db.Feedback.Add(new(){Name=players[i].FullName,Email=players[i].Email!,Rating=3+i%3,Message=new[]{"الحجز واضح وسهل، وتفاصيل الملاعب مفيدة.","المباريات المفتوحة فرصة حلوة للعب والتعرف على ناس.","الفرق والمواعيد ساعدتنا ننظم لعبنا خلال الأسبوع.","اقتراح تجريبي: زيادة الملاعب المتاحة في المدن الصغيرة."}[i%4],CreatedAt=Now.AddHours(-12-i*6)});
  foreach(var b in history.Take(20)){db.Messages.Add(new(){SenderId=b.OwnerId,RecipientId=b.UserId,Body="أهلاً! تفاصيل حجزك موجودة بصفحة الحجوزات. بنتمنى لكم مباراة موفقة.",CreatedAt=Now.AddHours(-18)});db.Messages.Add(new(){SenderId=b.UserId,RecipientId=b.OwnerId,Body="شكراً، وصلتني التفاصيل وبوصل قبل المباراة.",CreatedAt=Now.AddHours(-12),ReadAt=Now.AddHours(-6)});}
  foreach(var index in new[]{0,5,90,91,94,95})db.Messages.Add(new(){SenderId=admin.Id,RecipientId=players[index].Id,Body="أهلاً في KICKS! استكشف الملاعب والمباريات المفتوحة واستمتع بوقتك.",CreatedAt=Now.AddHours(-1)});
  await db.SaveChangesAsync();
  Directory.CreateDirectory(Out);await File.WriteAllTextAsync(Path.Combine(Out,"competitions.json"),JsonSerializer.Serialize(cups.Select(t=>new{t.Id,t.Name,t.CreatedBy,t.FieldId,t.StartsAt,t.RegistrationOpensAt,t.RegistrationClosesAt,t.Capacity,t.EntryFee,t.Status}),Pretty));
 }
}
