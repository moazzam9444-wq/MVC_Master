using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

// Service regressions run only against the explicitly restored disposable catalog.
// No browser workflows, Stripe API calls or changes to the manual-session database.
static class OpenGamePaymentTests
{
    public static async Task Run()
    {
        if(!TestDatabase.IsPaymentFixture)throw new Exception("Use the dedicated paid-game regression database.");
        using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();
        var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        var config=new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?> {
            ["Stripe:SandboxOnly"]="true",["Stripe:SecretKey"]="sk_test_isolatedservicefixture",["Stripe:PublishableKey"]="pk_test_isolatedservicefixture",["Stripe:UsdPerJod"]="1.4",["CliqDemo:Enabled"]="true"
        }).Build();
        var settings=new SandboxSettings(config);var clock=TimeProvider.System;
        var fields=scope.ServiceProvider.GetRequiredService<FieldService>();
        var payments=new PaymentReservations(db,settings,clock);
        var stripe=new StripePaymentService(db,settings,fields,clock);
        var cliq=new CliqDemoPaymentService(db,stripe,new CliqDemoSettings(config,scope.ServiceProvider.GetRequiredService<IHostEnvironment>()),clock);
        var games=new OpenGameService(db,fields,scope.ServiceProvider.GetRequiredService<ActivityRules>(),scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>(),payments);
        var field=await fields.PublicFields.OrderBy(x=>x.Id).FirstAsync();
        var players=await db.Users.Where(u=>u.Status=="Active"&&db.UserRoles.Any(ur=>ur.UserId==u.Id&&db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name=="player"))).OrderBy(u=>u.Id).Take(5).Select(u=>u.Id).ToListAsync();
        var ids=new List<int>();var day=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date).AddDays(70);int checks=0;
        void Check(bool valid,string name){if(!valid)throw new Exception(name);checks++;Console.WriteLine("PASS "+name);}
        async Task Reject(Func<Task> action,string name){try{await action();}catch(ActivityException){Check(true,name);return;}throw new Exception("Expected rejection: "+name);}
        async Task<int> Create(decimal fee,int hour)
        {
            var q=await games.QuoteGame(field.OwnerId,new GameInput{FieldId=field.Id,Date=day,Hour=hour,DurationMinutes=60,Capacity=2,Title="Isolated paid-game regression",Level="Intermediate",PlayerFee=fee});
            var token=JsonSerializer.SerializeToElement(q).GetProperty("Token").GetString()!;
            var id=(await games.Create(field.OwnerId,token)).Id;ids.Add(id);return id;
        }
        Guid Key(string? url)=>Guid.Parse(url!.Split('/').Last());
        try
        {
            var free=await Create(0,18);var freeJoin=await games.JoinWithPayment(players[0],free,"Midfielder");
            Check(freeJoin.PaymentUrl==null&&await db.GameParticipants.AnyAsync(p=>p.GameId==free&&p.UserId==players[0]&&p.Status=="Joined"),"free joining unchanged");
            var paid=await Create(5,19);
            Check(await db.OpenGames.AnyAsync(g=>g.Id==paid&&g.PlayerFee==5&&g.Level=="Intermediate"),"quoted fee and selected level persist");
            var first=await games.JoinWithPayment(players[0],paid,"Goalkeeper");var firstId=Key(first.PaymentUrl);
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[0]&&p.Status=="Pending"),"paid joining holds a seat without confirming");
            var replay=await games.JoinWithPayment(players[0],paid,"Goalkeeper");Check(replay.Replay&&replay.PaymentUrl==first.PaymentUrl,"repeated joins reuse the same hold");
            var payable=await db.GatewayPayments.SingleAsync(p=>p.Id==firstId);payable.AmountJod=6;await db.SaveChangesAsync();
            await Reject(()=>cliq.Start(players[0],firstId),"changed amounts cannot fulfil a game seat");
            payable.AmountJod=5;await db.SaveChangesAsync();
            var second=await games.JoinWithPayment(players[1],paid,"Defender");var secondId=Key(second.PaymentUrl);
            await Reject(async()=>{await games.JoinWithPayment(players[2],paid,"Forward");},"held seats count toward capacity");
            await Reject(()=>cliq.Start(players[1],firstId),"another payer cannot access the hold");
            await cliq.Start(players[0],firstId);await cliq.Outcome(players[0],firstId,"failure",0);
            Check((await cliq.Find(players[0],firstId))!.Status=="Failed"&&await db.GatewayPayments.AnyAsync(p=>p.Id==firstId&&p.Status=="Pending"),"decline keeps the seat retryable");
            await cliq.Outcome(players[0],firstId,"success",1);
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[0]&&p.Status=="Joined"),"CliQ simulation confirms the correct player");
            Check(await db.GatewayPayments.AnyAsync(p=>p.Id==firstId&&p.Status=="Cancelled"&&p.PaidAt==null),"simulation never creates verified Stripe payment");
            await cliq.Start(players[1],secondId);await cliq.Outcome(players[1],secondId,"expire",0);
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[1]&&p.Status=="Left"),"expiry releases the seat");
            var retry=await games.JoinWithPayment(players[1],paid,"Defender");var retryId=Key(retry.PaymentUrl);
            Check(retryId!=secondId,"rejoining creates a fresh payment target");
            var oldPayment=await db.GatewayPayments.AsNoTracking().SingleAsync(p=>p.Id==secondId);
            await (Task)typeof(StripePaymentService).GetMethod("Release",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)!.Invoke(stripe,new object[]{oldPayment,true})!;
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[1]&&p.Status=="Pending"),"late Stripe release cannot remove a newer hold");
            await cliq.Outcome(players[1],secondId,"success",1);
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[1]&&p.Status=="Pending"),"old simulation cannot confirm a newer hold");
            await stripe.CancelUnpaid(players[1],retryId);
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[1]&&p.Status=="Left"),"unpaid cancellation releases the seat");
            var third=await games.JoinWithPayment(players[2],paid,"Forward");var thirdId=Key(third.PaymentUrl);
            await cliq.Start(players[2],thirdId);await cliq.Outcome(players[2],thirdId,"cancel",0);
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==players[2]&&p.Status=="Left"),"CliQ cancellation releases the seat");
            async Task<(int Actor,string? Url)> Race(int actor)
            {
                using var raceScope=factory.Services.CreateScope();var raceDb=raceScope.ServiceProvider.GetRequiredService<KicksDbContext>();
                var service=new OpenGameService(raceDb,raceScope.ServiceProvider.GetRequiredService<FieldService>(),raceScope.ServiceProvider.GetRequiredService<ActivityRules>(),raceScope.ServiceProvider.GetRequiredService<IDataProtectionProvider>(),new PaymentReservations(raceDb,settings,clock));
                try{return(actor,(await service.JoinWithPayment(actor,paid,"Forward")).PaymentUrl);}catch(ActivityException){return(actor,null);}
            }
            var contenders=await Task.WhenAll(Race(players[3]),Race(players[4]));
            Check(contenders.Count(x=>x.Url!=null)==1,"concurrent joins cannot oversell the last seat");
            var winner=contenders.Single(x=>x.Url!=null);var finalId=Key(winner.Url);db.ChangeTracker.Clear();
            var details=JsonSerializer.SerializeToElement(await games.Details(field.OwnerId,paid));
            await games.Manage(field.OwnerId,paid,details.GetProperty("Version").GetString()!,null);
            await Reject(()=>cliq.Start(winner.Actor,finalId),"cancelled games cannot collect payment");
            Check(await db.GameParticipants.AnyAsync(p=>p.GameId==paid&&p.UserId==winner.Actor&&p.Status=="Left"),"owner cancellation releases pending seats");
            await Reject(async()=>{await games.QuoteGame(field.OwnerId,new GameInput{FieldId=field.Id,Date=day,Hour=21,PlayerFee=5.001m});},"fractional fees are not silently rounded");
            Console.WriteLine($"{checks} focused service checks passed; no Stripe API transactions executed.");
        }
        finally
        {
            await TestDatabase.ClearNotifications(db);
            db.ChangeTracker.Clear();
            await db.CliqDemoPayments.Where(p=>p.Payment.GameParticipant!=null&&ids.Contains(p.Payment.GameParticipant.GameId)).ExecuteDeleteAsync();
            await db.GatewayPayments.Where(p=>p.GameParticipant!=null&&ids.Contains(p.GameParticipant.GameId)).ExecuteDeleteAsync();
            await db.GameParticipants.Where(p=>ids.Contains(p.GameId)).ExecuteDeleteAsync();
            await db.OpenGames.Where(g=>ids.Contains(g.Id)).ExecuteDeleteAsync();
        }
    }
}
