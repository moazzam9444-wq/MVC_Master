using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.EntityFrameworkCore;

static partial class PresentationSeed
{
 static async Task<GatewayPayment> Ledger(KicksDbContext db,int payer,decimal amount,DateTimeOffset created,string status,int? booking=null,int? registration=null,int? participant=null,string? simulation=null)
 {
  var p=new GatewayPayment{PayerId=payer,BookingId=booking,RegistrationId=registration,GameParticipantId=participant,AmountJod=amount,UsdPerJod=1.4m,AmountUsdCents=(long)(amount*140),Status=status,CreatedAt=created,HoldExpiresAt=created.AddMinutes(30)};db.GatewayPayments.Add(p);
  if(simulation!=null)db.CliqDemoPayments.Add(new(){PaymentId=p.Id,MessageId="KICKS-CLIQ-DEMO-PRESENTATION-"+Guid.NewGuid().ToString("N"),Status=simulation,Attempts=1,CreatedAt=created,UpdatedAt=created.AddMinutes(5)});
  await db.SaveChangesAsync();return p;
 }
 static async Task Activities(KicksDbContext db,User admin,List<User> owners,List<User> players,List<Field> fields,List<Team> teams)
 {
  var history=new List<Booking>();
  for(int i=0;i<60;i++){
   var f=fields[i%29];var start=At(-40-i/29,i%2==0?15:18);var amount=f.HourlyPrice*(i%3==0?2:1);
   var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[i%110].Id,StartsAt=start,DurationMinutes=i%3==0?120:60,Price=amount,OwnerNet=amount,Status=i%4==3?"Cancelled":i%4==2?"Confirmed":"Completed",CreatedAt=start.AddDays(-5)};
   if(b.Status=="Cancelled"){b.CancelledAt=start.AddDays(-3);b.CancelledBy=b.UserId;b.CancellationReason="Cancelled";}
   db.Bookings.Add(b);history.Add(b);
  }
  await db.SaveChangesAsync();
  foreach(var b in history.Where(b=>b.Price>0))db.Payments.Add(new(){PayerId=b.UserId,PlatformAdminId=admin.Id,OwnerId=b.OwnerId,BookingId=b.Id,Amount=b.Price,OwnerNet=b.Price,Status=b.Status=="Cancelled"?"Refunded (demo)":"Paid (demo)",IsDemo=true,RefundedAt=b.Status=="Cancelled"?b.StartsAt.AddDays(-2):null,CreatedAt=b.CreatedAt.AddHours(1)});
  // Separate simulated receipts; never fabricate Stripe Paid rows, provider IDs or webhooks.
  for(int i=0;i<6;i++){
   var f=fields[i];var start=At(-15-i,20);var success=i<3;var expired=i==4;
   var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[60+i].Id,StartsAt=start,DurationMinutes=60,Price=f.HourlyPrice,OwnerNet=f.HourlyPrice,Status=success?"Completed":"Cancelled",CreatedAt=start.AddDays(-3),PaymentDeadline=start.AddDays(-3).AddMinutes(30),CancelledAt=success?null:start.AddDays(-3).AddMinutes(30),CancelledBy=success||expired?null:players[60+i].Id,CancellationReason=success?null:expired?"Expired":"Cancelled"};
   // Keep the historical cancellation example on a priced venue.
   if(b.Price==0){b.FieldId=fields[6].Id;b.OwnerId=fields[6].OwnerId;b.Price=fields[6].HourlyPrice;b.OwnerNet=b.Price;}
   db.Bookings.Add(b);await db.SaveChangesAsync();await Ledger(db,b.UserId,b.Price,b.CreatedAt,expired?"Expired":"Cancelled",booking:b.Id,simulation:success?"SimulatedPaid":expired?"Expired":i==3?"Failed":"Cancelled");
  }
  for(int i=0;i<12;i++){var f=fields[i%2==0?3:11];db.Bookings.Add(new(){FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[70+i].Id,StartsAt=At(1+i/2,14),DurationMinutes=60,Status="Confirmed",CreatedAt=Now.AddDays(-1)});}
  for(int i=0;i<2;i++){
   var f=fields[i];var b=new Booking{FieldId=f.Id,OwnerId=f.OwnerId,UserId=players[138+i].Id,StartsAt=At(8+i,19),DurationMinutes=60,Price=f.HourlyPrice,OwnerNet=f.HourlyPrice,Status="Pending",CreatedAt=Now,PaymentDeadline=Now.AddMinutes(30)};db.Bookings.Add(b);await db.SaveChangesAsync();await Ledger(db,b.UserId,b.Price,Now,"Pending",booking:b.Id);
  }
  string[] titles=["ليلة اليرموك — مقعد أخير","ديربي الحصن — مكتملة","سهرة إربد — لقاء مدفوع","لقاء الأصدقاء — لقاء مدفوع","كرة بعد الدوام","مباراة الجيران","دوري الأصدقاء","نجوم الحي"];
  for(int i=0;i<36;i++){
   var f=fields[i%29];var past=i>=32;var cancelled=i==35;var fee=i is 2 or 3?4m:i%7==6?3m:0m;
   var g=new OpenGame{FieldId=f.Id,OrganizerId=f.OwnerId,Title=(i<4?titles[i]:titles[i%8]+" — "+f.City+" "+(i+1)),StartsAt=At(past?-8-(i-32):3+i/3,18),DurationMinutes=i%4==0?120:60,Capacity=int.Parse(f.Format[..1])*2,Level=new[]{"All levels","Casual","Intermediate","Competitive"}[i%4],PlayerFee=fee,Status=cancelled?"Cancelled":"Scheduled",CreatedAt=past?At(-25):Now.AddDays(-3)};
   db.OpenGames.Add(g);await db.SaveChangesAsync();var count=i==0?g.Capacity-1:i==1?g.Capacity:3+i%4;
   for(int n=0;n<count;n++){
    var p=new GameParticipant{GameId=g.Id,UserId=players[(i*7+n)%110].Id,Position=new[]{"Goalkeeper","Defender","Midfielder","Forward"}[n%4],Status=cancelled?"Left":"Joined",CreatedAt=g.CreatedAt.AddHours(1)};db.GameParticipants.Add(p);await db.SaveChangesAsync();
    if(fee>0)await Ledger(db,p.UserId,fee,p.CreatedAt,"Cancelled",participant:p.Id,simulation:cancelled?"Cancelled":"SimulatedPaid");
   }
  }
  await Cups(db,players,fields,teams);
  for(int i=0;i<26;i++){
   var host=teams[i%12];Team? target=i is 4 or 5 or 6 or 7?teams[(i+1)%12]:i>7&&i%3==0?teams[(i+1)%12]:null;
   Field? f=i==1?fields[0]:i==2?fields[3]:i is 5 or 6?fields[11]:null;
   var status=i is 4?"Agreed":i is 5 or 6?"Booked":i==7?"Cancelled":"Open";var day=i==6?-6:i==7?-9:10+i;
   var c=new Challenge{HostTeamId=host.Id,OpponentTeamId=target?.Id,PostedBy=host.CaptainId,FieldId=f?.Id,City=f?.City??host.City,Format=host.Format,Level=host.Level,StartsAt=At(day,16),DurationMinutes=60,PaymentMode="Legacy full",CostAgreement="Host team pays",QuotedPrice=f?.HourlyPrice,Status=status,Note=i==0?"تحدي مفتوح — فريق جاهز ينتظر منافساً لخماسية ودية.":i==3?"تحدي مفتوح — ثلاثة فرق تقدمت؛ الاختيار للكابتن.":"لقاء ودي تجريبي؛ موعد واضح وروح رياضية.",CreatedAt=i is 6 or 7?At(day-5):Now.AddDays(-1)};
   db.Challenges.Add(c);await db.SaveChangesAsync();
   if(target!=null)db.ChallengeRequests.Add(new(){ChallengeId=c.Id,TeamId=target.Id,Status=status is "Agreed" or "Booked"?"Accepted":status=="Cancelled"?"Declined":"Pending",Note="فريقنا جاهز للمباراة بالموعد المحدد.",CreatedAt=c.CreatedAt.AddHours(1)});
   if(i is 1 or 3)foreach(var ti in new[]{0,2,4}.Where(ti=>teams[ti].Id!=host.Id))db.ChallengeRequests.Add(new(){ChallengeId=c.Id,TeamId=teams[ti].Id,Status="Pending",Note="متاحون في الموعد؛ ننتظر اختياركم.",CreatedAt=Now.AddHours(-4)});
   if(status=="Booked"){
    var b=new Booking{FieldId=f!.Id,OwnerId=f.OwnerId,UserId=host.CaptainId,ChallengeId=c.Id,StartsAt=c.StartsAt,DurationMinutes=60,Status=day<0?"Completed":"Confirmed",CreatedAt=c.CreatedAt};db.Bookings.Add(b);await db.SaveChangesAsync();
    db.BookingTeams.AddRange(new BookingTeam{BookingId=b.Id,TeamId=host.Id,CaptainId=host.CaptainId,TeamNameSnapshot=host.Name},new BookingTeam{BookingId=b.Id,TeamId=target!.Id,CaptainId=target.CaptainId,TeamNameSnapshot=target.Name});
   }
  }
  for(int i=0;i<48;i++)db.Feedback.Add(new(){Name=players[i].FullName,Email=players[i].Email!,Rating=3+i%3,Message=new[]{"تفاصيل الملاعب واضحة، خصوصاً الأسعار والموقع.","المباريات المفتوحة ساعدتنا نلعب مع ناس جدد.","تنظيم الفريق وطلبات الانضمام سهل الاستخدام.","عرض المواعيد بتوقيت عمّان مفيد. اقتراح: ملاعب أكثر بالمدن الصغيرة."}[i%4],CreatedAt=Now.AddHours(-12-i*6)});
  foreach(var b in history.Take(25)){db.Messages.Add(new(){SenderId=b.OwnerId,RecipientId=b.UserId,Body="أهلاً! تفاصيل الحجز والموقع موجودة بصفحة حجوزاتك. نتمنى لكم مباراة موفقة.",CreatedAt=Now.AddHours(-18)});db.Messages.Add(new(){SenderId=b.UserId,RecipientId=b.OwnerId,Body="شكراً، وصلتني التفاصيل. بنوصل قبل المباراة بربع ساعة.",CreatedAt=Now.AddHours(-12),ReadAt=Now.AddHours(-6)});}
  foreach(var p in players.Skip(128).Take(12))db.Messages.Add(new(){SenderId=admin.Id,RecipientId=p.Id,Body="أهلاً في KICKS! هذا حساب عرض خيالي. استكشف الملاعب والمباريات، وأكمل خطوات التجربة بنفسك.",CreatedAt=Now.AddHours(-1)});
  db.TeamRequests.Add(new(){TeamId=teams[11].Id,UserId=players.Single(p=>p.Id==teams[11].CaptainId+1).Id,Position="Defender",RequestType="leave",Status="Pending",Message="طلب مغادرة تجريبي ينتظر مراجعة الكابتن.",CreatedAt=Now.AddDays(-1)});
  await db.SaveChangesAsync();await Guide(db,players,owners,fields,teams);
 }
}
