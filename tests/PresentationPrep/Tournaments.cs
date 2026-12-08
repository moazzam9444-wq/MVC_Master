using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.EntityFrameworkCore;

static partial class PresentationSeed
{
 static async Task Cups(KicksDbContext db,List<User> players,List<Field> fields,List<Team> teams)
 {
  async Task<(Tournament Cup,List<TournamentRegistration> Entries)> Cup(string name,int fi,int day,int capacity,int[] ti,decimal fee=0,string mode="open"){
   var f=fields[fi];var t=new Tournament{CreatedBy=f.OwnerId,FieldId=f.Id,Name=name,Description="بطولة مجتمعية خيالية لعرض KICKS؛ جميع الفرق والنتائج بيانات عرض فقط.",StartsAt=At(day,13),DurationMinutes=mode is "ongoing" or "final"?(14-day)*1440+600:600,RegistrationOpensAt=At(mode=="later"?5:day<0?day-20:-5,12),RegistrationClosesAt=At(day-2,12),MatchDurationMinutes=60,CreationKey=Guid.NewGuid(),Capacity=capacity,EntryFee=fee,Prize="كأس تذكاري تجريبي",System="Single elimination",Level="All levels",CreatedAt=At(day<0?day-25:-15),Status=mode=="cancelled"?"Cancelled":"Scheduled",CancelledAt=mode=="cancelled"?Now.AddDays(-1):null,CancelledBy=mode=="cancelled"?f.OwnerId:null};db.Tournaments.Add(t);await db.SaveChangesAsync();
   var entries=new List<TournamentRegistration>();foreach(var index in ti){var team=teams[index];var captain=players.Single(u=>u.Id==team.CaptainId);var r=new TournamentRegistration{TournamentId=t.Id,TeamId=team.Id,CaptainId=team.CaptainId,TeamNameSnapshot=team.Name,CaptainNameSnapshot=captain.FullName,EmailSnapshot=captain.Email!,Status=mode=="cancelled"?"Withdrawn":mode=="pending"?"Pending":"Registered",PaymentDeadline=mode=="pending"?Now.AddMinutes(30):null,WithdrawnAt=mode=="cancelled"?Now.AddDays(-1):null,WithdrawnBy=mode=="cancelled"?f.OwnerId:null,CreatedAt=mode=="pending"?Now:t.RegistrationOpensAt!.Value.AddHours(1)};db.TournamentRegistrations.Add(r);await db.SaveChangesAsync();foreach(var m in await db.TeamMembers.Where(m=>m.TeamId==team.Id).ToListAsync())db.RegistrationPlayers.Add(new(){RegistrationId=r.Id,UserId=m.UserId,NameSnapshot=players.Single(u=>u.Id==m.UserId).FullName,Position=m.Position});entries.Add(r);if(mode=="pending")await Ledger(db,team.CaptainId,fee,Now,"Pending",registration:r.Id);}
   await db.SaveChangesAsync();return(t,entries);
  }
  async Task Bracket(Tournament t,List<TournamentRegistration> entries,int day,string mode){
   t.DrawStartedAt=At(day-1,10);foreach(var pair in entries.Select((r,i)=>(r,i)))db.TournamentDrawEntries.Add(new(){RegistrationId=pair.r.Id,TournamentId=t.Id,SeedPosition=pair.i+1});await db.SaveChangesAsync();
   int rounds=(int)Math.Log2(entries.Count);List<TournamentMatche> previous=[];
   for(int round=1;round<=rounds;round++){var next=new List<TournamentMatche>();for(int n=0;n<entries.Count/(1<<round);n++){
    bool scored=mode=="completed"||mode=="final"&&round<rounds||mode=="ongoing"&&round==1&&n<3;
    bool scheduled=scored||round==1||mode=="final"&&round==rounds;
    var start=scheduled?At(mode=="ongoing"&&round==1&&n==3?day+1:day,round==1?13+n:round==2&&rounds==3?17+n:20):(DateTimeOffset?)null;
    int? home=round==1?entries[n*2].Id:previous[n*2].WinnerRegistrationId;int? away=round==1?entries[n*2+1].Id:previous[n*2+1].WinnerRegistrationId;
    var m=new TournamentMatche{TournamentId=t.Id,RoundNumber=round,MatchNumber=n+1,Status=scored?"Completed":scheduled?"Scheduled":"Draft",StartsAt=start,DurationMinutes=scheduled?60:null,WinnerRegistrationId=scored?home:null,HomeScore=scored?3:null,AwayScore=scored?1:null,UpdatedBy=scored?t.CreatedBy:null,UpdatedAt=scored?start!.Value.AddHours(1):null};
    if(scored&&round==1&&n==1){m.HomeScore=2;m.AwayScore=2;m.HomePenalties=5;m.AwayPenalties=4;}
    db.TournamentMatches.Add(m);await db.SaveChangesAsync();db.TournamentMatchSlots.AddRange(new TournamentMatchSlot{MatchId=m.Id,TournamentId=t.Id,SlotNumber=1,RegistrationId=home,SourceMatchId=round==1?null:previous[n*2].Id},new TournamentMatchSlot{MatchId=m.Id,TournamentId=t.Id,SlotNumber=2,RegistrationId=away,SourceMatchId=round==1?null:previous[n*2+1].Id});next.Add(m);
   }await db.SaveChangesAsync();previous=next;}
  }
  await Cup("درع جرش — المقعد الأخير",14,21,4,[4,5,6]);
  await Cup("كأس اليرموك — فريقك الجديد",0,28,8,[7,8]);
  await Cup("كأس العاصمة — تسجيل مدفوع",4,25,8,[],10);
  await Cup("كأس النهضة — جاهزة للقرعة",34,7,4,[0,1,2,4]);
  var c=await Cup("دوري النهضة — نتائج ربع النهائي",34,-2,8,[0,1,2,4,5,6,7,8],mode:"ongoing");await Bracket(c.Cup,c.Entries,-2,"ongoing");
  c=await Cup("كأس النهضة — بانتظار نتيجة النهائي",34,-4,4,[0,1,2,4],mode:"final");await Bracket(c.Cup,c.Entries,-4,"final");
  c=await Cup("كأس المدينة — أبطال الموسم",7,-20,8,[0,1,2,4,5,6,7,8]);await Bracket(c.Cup,c.Entries,-20,"completed");
  await Cup("كأس الزرقاء — سداسيات",9,22,4,[12,13]);
  await Cup("كأس العقبة — سباعيات",23,30,4,[16,17]);
  await Cup("كأس الساحل — يفتح قريباً",22,35,8,[],mode:"later");
  await Cup("كأس السلط — تاريخ إلغاء",17,14,4,[10,11],mode:"cancelled");
  await Cup("كأس النخيل — حجز تسجيل معلق",30,24,4,[18],6,mode:"pending");
 }
}
