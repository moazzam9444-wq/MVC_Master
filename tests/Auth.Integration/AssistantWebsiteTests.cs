using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Security.Claims;

static class AssistantWebsiteTests
{
    public static async Task Run()
    {
        using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var s=scope.ServiceProvider;
        var db=s.GetRequiredService<KicksDbContext>();var planner=s.GetRequiredService<AssistantPlanner>();var website=s.GetRequiredService<AssistantWebsiteReadService>();var orchestrator=s.GetRequiredService<AssistantOrchestrator>();var references=s.GetRequiredService<AssistantReferenceService>();
        var checks=0;void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);checks++;Console.WriteLine("PASS: "+label);}
        AssistantPlan Plan(string q,AssistantFilters? context=null)=>planner.ValidateRouting(new(){Message=q,Context=context??new()},planner.Local(new(){Message=q,Context=context??new()}));
        foreach(var q in new[]{"شو في بطولات فاتحة حالياً؟","ايش في بطولات بإربد لسه التسجيل مفتوح؟","Any tournaments in Amman?","List upcoming competitions and tournaments","شو في فرق بإربد؟","شو في تحديات مفتوحة بعمان؟","في تيمات عاملة تحديات؟"})Check(Plan(q).Intent=="search","Natural live discovery: "+q);
        foreach(var q in new[]{"كيف أسجل فريقي ببطولة؟","How do I accept a challenge?","شو يعني Challenge Me؟","شو الفرق بين اللاعب والمالك؟"})Check(Plan(q).Intent=="guide","Guidance stays separate: "+q);
        foreach(var q in new[]{"مرحبا","hello","thanks"})Check(Plan(q).Intent=="greeting","Natural greeting: "+q);
        foreach(var q in new[]{"بدي ملعب خماسي","ملعب خمس ضد خمس","خمسة على خمسة ملعب","Find 5v5 fields"})Check(Plan(q).Filters.Format=="5v5","Equivalent football formats: "+q);
        foreach(var q in new[]{"ملعب أكثر من ٣٠","fields above ۳۰","بدي ملعب فوق ثلاثين"}){var f=Plan(q).Filters;Check(f.MinPrice==30&&f.MinPriceExclusive&&f.MaxPrice==null,"Strict Arabic/English price: "+q);}
        Check(Plan("Explain creating a game on my field").Intent=="guide","Possessive words do not turn a guidance request into a private record search");
        var exact=Plan("fields exactly 25").Filters;Check(exact.MinPrice==25&&exact.MaxPrice==25&&!exact.MinPriceExclusive&&!exact.MaxPriceExclusive,"Exact price is an inclusive equality");
        var context=new AssistantFilters{Kind="tournaments",City="Amman",Status="open",MaxPrice=30,Search="old name"};
        Check(Plan("لا فرجيني بطولات إربد بدل عمان",context).Filters.City=="Irbid","City correction excludes the replaced city");
        var changed=Plan("طيب في فرق عاملة تحديات هناك؟",context).Filters;
        Check(changed.Kind=="challenges"&&changed.City=="Amman"&&changed.MaxPrice==null&&changed.Search==null&&changed.Status==null,"Cross-topic follow-up retains city and clears stale search constraints");
        Check(Plan("Show games in Zarqa",context).Filters.City=="Zarqa"&&Plan("Show games in Zarqa",context).Filters.MaxPrice==null,"Self-contained search starts fresh");
        var minimum=Plan("طيب شو أرخص وحدة؟",context).Filters;Check(minimum.Kind=="tournaments"&&minimum.City=="Amman"&&minimum.Limit==1,"Cheapest follow-up preserves tournament context");

        await using var transaction=await db.Database.BeginTransactionAsync();var marker="WebQA "+Guid.NewGuid().ToString("N")[..12];
        User Account(string name)=>new(){FullName=marker+name,UserName=Guid.NewGuid().ToString("N"),Email=Guid.NewGuid()+"@example.test",Status="Active",SecurityStamp=Guid.NewGuid().ToString()};
        var owner=Account("owner");var host=Account("host");var target=Account("target");var outsider=Account("outsider");db.Users.AddRange(owner,host,target,outsider);await db.SaveChangesAsync();
        var ownerRole=await db.Roles.Where(r=>r.Name=="owner").Select(r=>r.Id).SingleAsync();var playerRole=await db.Roles.Where(r=>r.Name=="player").Select(r=>r.Id).SingleAsync();
        db.UserRoles.Add(new(){UserId=owner.Id,RoleId=ownerRole});foreach(var p in new[]{host,target,outsider})db.UserRoles.Add(new(){UserId=p.Id,RoleId=playerRole});
        var field=new Field{OwnerId=owner.Id,Name=marker,City="Amman",Area="Isolated QA",Description="Rolled-back website tests",HourlyPrice=25,Format="5v5"};db.Fields.Add(field);await db.SaveChangesAsync();
        var now=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3));var day=now.Date;DateTimeOffset At(int delta)=>new(day.AddDays(delta).AddHours(18),TimeSpan.FromHours(3));
        var cups=new List<Tournament>();
        foreach(var label in new[]{"open","full","future","closed","ongoing","completed"})
        {
            var t=new Tournament{FieldId=field.Id,CreatedBy=owner.Id,Name=marker+" "+label,StartsAt=At(label is "ongoing" or "completed"?-2:10),DurationMinutes=60,MatchDurationMinutes=60,CreationKey=Guid.NewGuid(),RegistrationOpensAt=At(label=="future"?2:-10),RegistrationClosesAt=At(label=="future"?5:label is "ongoing" or "completed"?-3:label=="closed"?-1:8),Capacity=2,EntryFee=0,Level="All levels"};
            if(label is "ongoing" or "completed")t.DrawStartedAt=At(-4);
            db.Tournaments.Add(t);cups.Add(t);
        }
        await db.SaveChangesAsync();var teams=new[]{new Team{CaptainId=host.Id,Name=marker+" A",City="Amman",Area="QA",Bio="QA",Initials="QA"},new Team{CaptainId=target.Id,Name=marker+" B",City="Amman",Area="QA",Bio="QA",Initials="QB"}};db.Teams.AddRange(teams);await db.SaveChangesAsync();db.TeamMembers.AddRange(new(){TeamId=teams[0].Id,UserId=host.Id},new(){TeamId=teams[1].Id,UserId=target.Id});
        foreach(var team in teams)db.TournamentRegistrations.Add(new(){TournamentId=cups[1].Id,TeamId=team.Id,CaptainId=team.CaptainId,TeamNameSnapshot=team.Name,CaptainNameSnapshot="QA",EmailSnapshot="qa@example.test"});
        var winner=new TournamentRegistration{TournamentId=cups[5].Id,TeamId=teams[0].Id,CaptainId=host.Id,TeamNameSnapshot=teams[0].Name,CaptainNameSnapshot="QA",EmailSnapshot="qa@example.test"};db.TournamentRegistrations.Add(winner);await db.SaveChangesAsync();
        db.TournamentMatches.AddRange(new(){TournamentId=cups[4].Id,RoundNumber=1,MatchNumber=1,StartsAt=At(-1),DurationMinutes=60,Status="Scheduled"},new(){TournamentId=cups[5].Id,RoundNumber=1,MatchNumber=1,Status="Completed",IsBye=true,WinnerRegistrationId=winner.Id});await db.SaveChangesAsync();
        async Task<AssistantResults> Cups(string? status)=>await website.Tournaments(new(){Kind="tournaments",Search=marker,Status=status},null,default);
        Check((await Cups(null)).Total==4,"Upcoming includes open, full, not-yet-open and registration-closed future tournaments");
        foreach(var status in new[]{"open","full","ongoing","completed"}){var result=await Cups(status);Check(result.Total==1&&result.Items[0].Id==cups[Array.IndexOf(new[]{"open","full","future","closed","ongoing","completed"},status)].Id,"Derived tournament state: "+status);}
        Check((await Cups("all")).Total==6,"All supported tournament states remain discoverable");
        Check((await website.Tournaments(new(){Kind="tournaments",Search=marker,Status="eligible"},null,default,actor:host.Id)).Total==1,"Registration eligibility uses the real captain, roster, format and registration state");
        host.Status="Inactive";await db.SaveChangesAsync();Check((await website.Tournaments(new(){Kind="tournaments",Search=marker,Status="eligible"},null,default,actor:host.Id)).Total==0,"Inactive roster member cannot pass registration eligibility");host.Status="Active";await db.SaveChangesAsync();
        var ownFields=await orchestrator.Execute(new(){Message="ملاعبي"},new(){Intent="private",Topic="owner-fields"},new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,owner.Id.ToString()),new Claim(ClaimTypes.Role,"owner")],"QA")));Check(ownFields.Results.Total==1&&ownFields.Results.Items.Single().Id==field.Id&&ownFields.ResultsToken==null,"Owner fields are Identity-scoped and never create public reference tokens");
        Check(Plan("show my fields").Intent=="private"&&Plan("show my fields").Topic=="owner-fields","Owner listing routes as a private read, not public discovery");
        Check(Plan("ملاعبي").Intent=="private"&&Plan("ملاعبي").Topic=="owner-fields","Arabic possessive suffix survives typo correction and keeps owner scoping");
        var first=await Cups("open");var token=references.Issue(first);var follow=await orchestrator.Execute(new(){Message="متى بتبلش البطولة؟",Context=new(){Kind="tournaments"},ResultsToken=token},new(){Intent="guide",Topic="tournament"},new());
        // Signed results are reloaded only for comparison questions (AssistantReferenceService); other follow-ups answer from the guide.
        Check(follow.Results.Total==0&&follow.Message.Length>0,"A non-comparison follow-up answers from the guide without reloading records");
        var compare=await orchestrator.Execute(new(){Message="قارن بين النتائج",ResultsToken=references.Issue(await Cups("all"))},new(){Intent="search"},new());Check(compare.Results.Total==6&&compare.Results.Items.Select(x=>x.Id).Distinct().Count()==6,"Comparison reloads only signed public results and keeps completed/full states");
        var unclear=references.Resolve(new(){Message="كم رسوم الاشتراك فيها؟",ResultsToken=references.Issue(await Cups("all"))});Check(unclear.Ambiguous,"Ambiguous multi-result reference asks clarification");
        Check(references.Resolve(new(){Message="متى بتبلش؟",ResultsToken="tampered"}).Ambiguous,"Forged result context rejected");
        var challenge=new Challenge{HostTeamId=teams[0].Id,OpponentTeamId=teams[1].Id,PostedBy=host.Id,FieldId=field.Id,City="Amman",Format="5v5",StartsAt=At(12),QuotedPrice=25,PaymentMode="Legacy full"};db.Challenges.Add(challenge);await db.SaveChangesAsync();db.ChallengeRequests.Add(new(){ChallengeId=challenge.Id,TeamId=teams[1].Id});await db.SaveChangesAsync();
        var filter=new AssistantFilters{Kind="challenges",Status="eligible",Search=marker};
        Check((await website.Challenges(target.Id,filter,default)).Items.Single().Id==challenge.Id,"Only invited captain sees eligible pending challenge");
        Check((await website.Challenges(host.Id,filter,default)).Total==0,"Host cannot accept its own sent proposal");
        Check((await website.Challenges(outsider.Id,filter,default)).Total==0,"Unrelated player cannot enumerate challenge records");
        var anonymous=await orchestrator.Execute(new(){Message="شو في تحديات؟"},new(){Intent="search",Filters=filter},new());Check(anonymous.Results.Total==0&&anonymous.Message.Contains("محددة"),"Anonymous discovery explains targeted challenge workflow without exposing records");
        db.Bookings.Add(new(){FieldId=field.Id,OwnerId=owner.Id,UserId=host.Id,StartsAt=challenge.StartsAt,Price=25,OwnerNet=25});await db.SaveChangesAsync();
        Check((await website.Challenges(target.Id,filter,default)).Total==0,"Real booking occupancy excludes unavailable challenge");
        challenge.FieldId=null;challenge.QuotedPrice=null;await db.SaveChangesAsync();var unpriced=await website.Challenges(target.Id,filter,default);Check(unpriced.Items.Count==1&&!unpriced.Items[0].PriceKnown,"Fieldless targeted proposal remains discoverable without inventing a zero price");
        challenge.StartsAt=At(-2);await db.SaveChangesAsync();Check((await website.Challenges(target.Id,filter,default)).Total==0,"Expired proposals never appear eligible");
        await transaction.RollbackAsync();Console.WriteLine($"Completed {checks} website assistant checks; all SQL fixtures rolled back, no GPU inference.");
    }
}
