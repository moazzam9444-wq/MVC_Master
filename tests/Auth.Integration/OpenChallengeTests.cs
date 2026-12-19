using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

static class OpenChallengeTests
{
    public static async Task Run()
    {
        if(!TestDatabase.IsPaymentFixture)throw new Exception("Use the isolated community regression database.");
        using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        var config=new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{["Stripe:SandboxOnly"]="true",["Stripe:SecretKey"]="sk_test_isolatedservicefixture",["Stripe:PublishableKey"]="pk_test_isolatedservicefixture",["Stripe:UsdPerJod"]="1.4"}).Build();
        var payments=new PaymentReservations(db,new SandboxSettings(config),TimeProvider.System);
        var service=new ChallengeService(db,scope.ServiceProvider.GetRequiredService<FieldService>(),scope.ServiceProvider.GetRequiredService<ActivityRules>(),payments);
        var teams=await db.Teams.AsNoTracking().Where(t=>t.Format=="5v5"&&t.Captain.Status=="Active").OrderBy(t=>t.Id).Take(4).ToListAsync();
        var host=teams[0];var first=teams[1];var second=teams[2];var outsider=teams[3];
        var wrongFormat=await db.Teams.AsNoTracking().FirstAsync(t=>t.Format!="5v5"&&t.Captain.Status=="Active");
        var member=await db.TeamMembers.Where(m=>m.TeamId==host.Id&&m.UserId!=host.CaptainId).Select(m=>m.UserId).FirstAsync();
        var field=await scope.ServiceProvider.GetRequiredService<FieldService>().PublicFields.FirstAsync(f=>f.Format==host.Format);
        var ids=new List<int>();int checks=0;var day=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date).AddDays(100);
        void Check(bool valid,string name){if(!valid)throw new Exception(name);checks++;Console.WriteLine("PASS "+name);}
        async Task Reject(Func<Task> action,string name){try{await action();}catch(ActivityException){db.ChangeTracker.Clear();Check(true,name);return;}throw new Exception("Expected rejection: "+name);}
        JsonElement Json(object value)=>JsonSerializer.SerializeToElement(value);
        async Task<int> Create(int hour,bool withField=false,int? target=null){var id=await service.Create(host.CaptainId,new ChallengeInput{Date=day,Hour=hour,DurationMinutes=60,TargetTeamId=target,FieldId=withField?field.Id:null,Note="Isolated public challenge"});ids.Add(id);return id;}
        async Task<string> Version(int id)=>Json(await service.Detail(host.CaptainId,id)).GetProperty("Version").GetString()!;
        try
        {
            var id=await Create(17);
            Check(await db.Challenges.AnyAsync(c=>c.Id==id&&c.OpponentTeamId==null&&c.Status=="Open")&&!await db.ChallengeRequests.AnyAsync(r=>r.ChallengeId==id),"publishing does not select an opponent or invent an application");
            Check(Json(await service.Detail(first.CaptainId,id)).GetProperty("CanApply").GetBoolean(),"another matching captain can discover and apply");
            var board=Json(await service.List(first.CaptainId,new ActivityListInput{Mode="browse"}));
            Check(board.GetProperty("Items").EnumerateArray().Any(c=>c.GetProperty("Id").GetInt32()==id),"public posting appears on another captain's board");
            await Reject(()=>service.Apply(member,id,"Not a captain"),"ordinary members cannot apply for a team");
            await Reject(()=>service.Apply(host.CaptainId,id,"Self"),"host cannot apply to its own challenge");
            await Reject(()=>service.Apply(wrongFormat.CaptainId,id,"Wrong format"),"incompatible formats cannot apply");
            await service.Apply(first.CaptainId,id,"First private application");await service.Apply(first.CaptainId,id,"Repeated click");
            Check(await db.ChallengeRequests.CountAsync(r=>r.ChallengeId==id&&r.TeamId==first.Id&&r.Status=="Pending")==1,"duplicate application is idempotent");
            await service.Apply(second.CaptainId,id,"Second private application");
            var applicantView=Json(await service.Detail(first.CaptainId,id));
            Check(applicantView.GetProperty("Requests").ValueKind==JsonValueKind.Null&&applicantView.GetProperty("Version").ValueKind==JsonValueKind.Null&&!applicantView.ToString().Contains("Second private application"),"application notes and host decision tokens remain private");
            var requests=Json(await service.Detail(host.CaptainId,id)).GetProperty("Requests");Check(requests.GetArrayLength()==2,"host receives all submitted teams");
            var firstRequest=await db.ChallengeRequests.SingleAsync(r=>r.ChallengeId==id&&r.TeamId==first.Id&&r.Status=="Pending");
            var version=await Version(id);
            await Reject(()=>service.Respond(first.CaptainId,id,"accept",version,firstRequest.Id),"applicant cannot choose itself as opponent");
            await service.WithdrawApplication(first.CaptainId,id);
            Check(await db.ChallengeRequests.AnyAsync(r=>r.Id==firstRequest.Id&&r.Status=="Withdrawn"),"captain can withdraw its own pending application");
            await service.Apply(first.CaptainId,id,"New application");
            var pendingFirst=await db.ChallengeRequests.SingleAsync(r=>r.ChallengeId==id&&r.TeamId==first.Id&&r.Status=="Pending");
            await service.Respond(host.CaptainId,id,"reject",await Version(id),pendingFirst.Id);
            Check(await db.Challenges.AnyAsync(c=>c.Id==id&&c.Status=="Open"&&c.OpponentTeamId==null),"declining one application keeps the challenge open");
            await service.Apply(first.CaptainId,id,"Available again");
            var chosen=await db.ChallengeRequests.SingleAsync(r=>r.ChallengeId==id&&r.TeamId==second.Id&&r.Status=="Pending");
            var stale=await Version(id);await service.Respond(host.CaptainId,id,"accept",stale,chosen.Id);
            Check(await db.Challenges.AnyAsync(c=>c.Id==id&&c.OpponentTeamId==second.Id&&c.Status=="Agreed")&&!await db.Bookings.AnyAsync(b=>b.ChallengeId==id),"host selects a team without inventing a pitch reservation");
            Check(await db.ChallengeRequests.CountAsync(r=>r.ChallengeId==id&&r.Status=="Accepted")==1&&!await db.ChallengeRequests.AnyAsync(r=>r.ChallengeId==id&&r.Status=="Pending"),"choosing one team closes other pending applications");
            await Reject(()=>service.Respond(host.CaptainId,id,"accept",stale,pendingFirst.Id),"stale choices cannot select a second opponent");
            var closed=await Create(18);await service.Apply(first.CaptainId,closed,null);await service.Respond(host.CaptainId,closed,"withdraw",await Version(closed));
            Check(await db.Challenges.AnyAsync(c=>c.Id==closed&&c.Status=="Cancelled")&&!await db.ChallengeRequests.AnyAsync(r=>r.ChallengeId==closed&&r.Status=="Pending"),"closing a posting withdraws its outstanding applications");
            var booked=await Create(19,true);await service.Apply(first.CaptainId,booked,null);var selected=await db.ChallengeRequests.SingleAsync(r=>r.ChallengeId==booked&&r.Status=="Pending");
            await service.Respond(host.CaptainId,booked,"accept",await Version(booked),selected.Id);
            var booking=await db.Bookings.SingleAsync(b=>b.ChallengeId==booked);
            Check(booking.UserId==host.CaptainId&&booking.Price==field.HourlyPrice&&booking.Status=="Pending"&&await db.GatewayPayments.AnyAsync(p=>p.BookingId==booking.Id&&p.PayerId==host.CaptainId),"selected field uses the existing host payment and booking rules");
            var direct=await Create(20,false,first.Id);
            await Reject(async()=>{await service.Detail(outsider.CaptainId,direct);},"legacy addressed challenges remain private");
            var directView=Json(await service.Detail(first.CaptainId,direct));await service.Respond(first.CaptainId,direct,"accept",directView.GetProperty("Version").GetString()!);
            Check(await db.Challenges.AnyAsync(c=>c.Id==direct&&c.Status=="Agreed"&&c.OpponentTeamId==first.Id),"existing addressed challenge responses remain functional");
            Console.WriteLine($"{checks} focused open-challenge service checks passed.");
        }
        finally
        {
            db.ChangeTracker.Clear();
            await TestDatabase.ClearNotifications(db);
            await db.GatewayPayments.Where(p=>p.Booking!=null&&p.Booking.ChallengeId!=null&&ids.Contains(p.Booking.ChallengeId.Value)).ExecuteDeleteAsync();
            await db.BookingTeams.Where(t=>t.Booking.ChallengeId!=null&&ids.Contains(t.Booking.ChallengeId.Value)).ExecuteDeleteAsync();
            await db.Bookings.Where(b=>b.ChallengeId!=null&&ids.Contains(b.ChallengeId.Value)).ExecuteDeleteAsync();
            await db.ChallengeRequests.Where(r=>ids.Contains(r.ChallengeId)).ExecuteDeleteAsync();
            await db.Challenges.Where(c=>ids.Contains(c.Id)).ExecuteDeleteAsync();
        }
    }
}
