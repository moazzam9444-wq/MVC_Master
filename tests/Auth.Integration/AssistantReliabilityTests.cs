using System.Security.Claims;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
static class AssistantReliabilityTests
{
 sealed class StructuredStub:HttpMessageHandler
 {
  protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)=>Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(new{message=new{content="{\"intent\":\"search\",\"topic\":\"booking\",\"followUp\":true,\"filters\":{\"limit\":1,\"durationMinutes\":60}}"}}))});
 }
 static void Check(bool ok,string label){if(!ok)throw new Exception(label);Console.WriteLine("PASS "+label);}
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;
  var db=sp.GetRequiredService<KicksDbContext>();await using var tx=await db.Database.BeginTransactionAsync();
  var owner=new User{UserName="reliability-qa",Email="reliability@example.test",FullName="QA",Status="Active",SecurityStamp=Guid.NewGuid().ToString()};db.Users.Add(owner);await db.SaveChangesAsync();
  db.UserRoles.Add(new(){UserId=owner.Id,RoleId=await db.Roles.Where(r=>r.Name=="owner").Select(r=>r.Id).SingleAsync()});await db.SaveChangesAsync();
  var fields=new[]{20m,25m,30m}.Select(price=>new Field{OwnerId=owner.Id,Name="Reliability QA "+price,City="Irbid",Area="QA",Description="Rollback fixture",Format="5v5",HourlyPrice=price}).ToArray();db.Fields.AddRange(fields);await db.SaveChangesAsync();
  var knowledge=sp.GetRequiredService<AssistantKnowledgeService>();var env=sp.GetRequiredService<IWebHostEnvironment>();
  var offline=new AssistantPlanner(new HttpClient(){BaseAddress=new Uri("http://127.0.0.1:1/")},new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"Assistant:DisableModel","true"}}).Build(),knowledge,env,NullLogger<AssistantPlanner>.Instance);
  var live=sp.GetRequiredService<AssistantPlanner>();var discovery=sp.GetRequiredService<AssistantDiscoveryService>();
  var day=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime).AddDays(3);
  foreach(var planner in Environment.GetEnvironmentVariable("KICKS_ASSISTANT_OFFLINE_ONLY")=="true"?new[]{offline}:new[]{offline,live})
  {
   var rows=new List<object>();
   async Task<AssistantPlan> Plan(string message,AssistantFilters? context=null,string? topic=null){var timer=System.Diagnostics.Stopwatch.StartNew();var p=await planner.Plan(new(){Message=message,Context=context??new(),Topic=topic});Console.WriteLine(JsonSerializer.Serialize(new{message,p.Intent,p.Topic,p.Filters,p.Mode,p.FallbackReason}));rows.Add(new{message,p.Intent,p.Topic,p.Filters,p.Mode,p.FallbackReason,ms=timer.ElapsedMilliseconds});return p;}
   var search=await Plan("بدي ملعب بإربد سعره أقل من 30 دينار");Check(search.Intent=="search"&&search.Filters.City=="Irbid"&&search.Filters.MaxPrice==30&&search.Filters.MaxPriceExclusive,"strict Arabic search");
   var follow=await Plan("طيب شو أرخص واحد فيهم؟",search.Filters);Check(follow.Intent=="search"&&follow.Filters.Limit==1&&follow.Filters.City=="Irbid"&&follow.Filters.MaxPrice==30,"contextual cheapest selection");follow.Filters.Search="Reliability QA";var cheapest=await discovery.Search(follow.Filters);Check(cheapest.Items.Count==1&&cheapest.Items[0].Price==20,"one cheapest SQL result");
   var greeting=await Plan("مرحبا، كيفك اليوم؟",search.Filters);Check(greeting.Intent=="greeting","greeting does not execute stale search");
   var changed=await Plan("Find fields in Amman",search.Filters);Check(changed.Filters.City=="Amman"&&changed.Filters.MaxPrice==null,"new search clears stale budget");
   var tiny=await Plan("بدي ملعب بإربد سعره أقل من دينارين");Check(tiny.Filters.MaxPrice==2&&tiny.Filters.MaxPriceExclusive,"dual Arabic currency");tiny.Filters.Search="Reliability QA";Check((await discovery.Search(tiny.Filters)).Total==0,"zero results remain zero");
   var recommendation=await Plan("احنا 10 شباب بدنا نلعب طابة بإربد وميزانيتنا خمسة وعشرين دينار، شو بتنصحنا؟");Check(recommendation.Intent=="search"&&recommendation.Filters.MaxPrice==25&&recommendation.Filters.Format=="5v5"&&recommendation.Filters.City=="Irbid","dialect recommendation respects group and budget");
   var guidance=await Plan("أنا جديد عالموقع وما عندي فريق، كيف بقدر ألعب مع ناس ثانيين؟");Check(guidance.Intent=="guide"&&guidance.Topic=="game","Open Games social guidance");
   var evening=await Plan("بدي ملعب بإربد بكرا الساعة 8 المسا");Check(evening.Filters.After=="20:00"&&evening.Filters.ExactTime&&evening.Filters.Date!=null,"Arabic evening exact slot");
   var dawn=await Plan("بدي ملعب بإربد بكرا الساعة 4 الفجر");Check(dawn.Filters.After=="04:00"&&dawn.Filters.ExactTime,"Arabic dawn exact slot");Check((await discovery.Search(dawn.Filters)).Total==0,"closed hours never available");
   var english=await Plan("Find fields in Irbid tomorrow at 8 PM");Check(english.Filters.After=="20:00"&&english.Filters.ExactTime,"English date/time");
   var sort=await Plan("رتبلي الملاعب من الأرخص للأغلى",search.Filters);Check(sort.Intent=="search"&&sort.Filters.Limit==null,"sorting differs from single selection");
   var unseen=await Plan("Show me pitches in Zarqa below 19",search.Filters);Check(unseen.Intent=="search"&&unseen.Filters.City=="Zarqa"&&unseen.Filters.MaxPrice==19,"unseen English search");
   if(planner==live)Check(rows.Any(x=>JsonSerializer.Serialize(x).Contains("ollama")),"live Ollama actually used");Directory.CreateDirectory(".local/assistant-reliability");File.WriteAllText(".local/assistant-reliability/"+(planner==live?"live":"fallback")+".json",JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true}));
  }
  var semantic=new AssistantPlanner(new HttpClient(new StructuredStub()){BaseAddress=new Uri("http://localhost/")},new ConfigurationBuilder().Build(),knowledge,env,NullLogger<AssistantPlanner>.Instance);
  var semanticPlan=await semantic.Plan(new(){Message="Cut that down to the lowest priced option",Context=new(){Kind="fields",City="Irbid",MaxPrice=30,MaxPriceExclusive=true}});
  Check(semanticPlan.FollowUp&&semanticPlan.Filters.City=="Irbid"&&semanticPlan.Filters.MaxPrice==30&&semanticPlan.Filters.MaxPriceExclusive&&semanticPlan.Filters.Limit==1,"structured semantic follow-up outside local vocabulary");
  var unavailable=new AssistantPlanner(new HttpClient(){BaseAddress=new Uri("http://127.0.0.1:1/")},new ConfigurationBuilder().Build(),knowledge,env,NullLogger<AssistantPlanner>.Instance);
  var failed=await unavailable.Plan(new(){Message="fields in Irbid under 20"});Check(failed.Mode=="fallback"&&failed.FallbackReason=="HttpRequestException"&&failed.Filters.MaxPrice==20&&failed.Filters.MaxPriceExclusive,"actual unreachable Ollama preserves strict constraints");
  var exact=new AssistantFilters{Kind="fields",Search="Reliability QA",Date=day,After="20:00",ExactTime=true};Check((await discovery.Search(exact)).Total==3,"open hour available before reservation");
  var start=new DateTimeOffset(day.ToDateTime(new TimeOnly(20,0)),TimeSpan.FromHours(3));db.Bookings.Add(new(){FieldId=fields[0].Id,OwnerId=owner.Id,UserId=owner.Id,StartsAt=start,EndsAt=start.AddHours(2),DurationMinutes=120,Price=40,OwnerNet=40,Status="Confirmed"});await db.SaveChangesAsync();
  Check((await discovery.Search(exact)).Items.All(x=>x.Id!=fields[0].Id),"existing reservation excludes exact slot");exact.After="22:00";exact.DurationMinutes=120;Check((await discovery.Search(exact)).Total==0,"session must finish before closing");
  await tx.RollbackAsync();Console.WriteLine("PASS all fixtures rolled back");
 }
}
