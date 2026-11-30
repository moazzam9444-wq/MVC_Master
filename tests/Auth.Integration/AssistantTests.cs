using Microsoft.Extensions.Logging;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.EntityFrameworkCore;
static class AssistantTests
{
 static void Check(bool ok,string label){if(!ok)throw new Exception(label);Console.WriteLine("PASS: "+label);}
 public static async Task Run(bool includeModel=true)
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();
  await using var tx=await db.Database.BeginTransactionAsync();
  var owner=new User{UserName="assistant-qa",Email="assistant-qa@example.test",FullName="Assistant QA",Status="Active",SecurityStamp=Guid.NewGuid().ToString()};db.Users.Add(owner);await db.SaveChangesAsync();
  db.UserRoles.Add(new(){UserId=owner.Id,RoleId=await db.Roles.Where(r=>r.Name=="owner").Select(r=>r.Id).SingleAsync()});
  var venues=Enumerable.Range(1,15).Select(i=>new Field{OwnerId=owner.Id,Name="QA Ground "+i,City="Amman",Area="QA",Description="Isolated test",Format="5v5",HourlyPrice=i,Latitude=31.95m,Longitude=35.91m,LocationPrecision="exact"}).ToArray();db.Fields.AddRange(venues);await db.SaveChangesAsync();
  var discovery=scope.ServiceProvider.GetRequiredService<AssistantDiscoveryService>();
  var results=await discovery.Search(new(){Kind="fields",City="Amman"});Check(results.Total>=15&&results.Items.Count==6,"full SQL search and paginated results");
  var last=await discovery.Search(new(){Kind="fields",City="Amman",Search="QA Ground 15"});Check(last.Items.Any(x=>x.Id==venues[14].Id),"search reaches records beyond legacy first page");
  db.Fields.AddRange(new[]{25m,30m,35m}.Select(price=>new Field{OwnerId=owner.Id,Name="QA Price "+price,City="Amman",Area="QA",Description="Isolated price boundary fixture",Format="5v5",HourlyPrice=price}));await db.SaveChangesAsync();
  var over=AssistantAiService.RegexInterpret("بدي ملعب سعره اكثر من ٣٠",new(){MaxPrice=30});over.Search="QA Price";
  Check(over.MinPrice==30&&over.MinPriceExclusive&&over.MaxPrice==null,"Arabic above-price comparison clears old maximum");
  var expensive=await discovery.Search(over);Check(expensive.Total==1&&expensive.Items.Single().Price==35,"SQL results exclude both 25 and boundary 30 for above 30");
  var inclusive=AssistantAiService.RegexInterpret("fields at least 30",new());inclusive.Search="QA Price";Check((await discovery.Search(inclusive)).Total==2,"inclusive minimum includes boundary 30");
  var under=AssistantAiService.RegexInterpret("اقل من 30",over);Check(under.MinPrice==null&&under.MaxPrice==30&&under.MaxPriceExclusive,"follow-up reverses comparison correctly");Check((await discovery.Search(under)).Items.All(x=>x.Price<30),"strict upper bound excludes boundary");
  var cleared=AssistantAiService.RegexInterpret("بدون ميزانية",over);Check(cleared.MinPrice==null&&cleared.MaxPrice==null,"no budget clears both bounds");
  var day=DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3));var available=await discovery.Search(new(){Kind="fields",Search="QA Ground 15",Date=day,After="21:00"});Check(available.Items.Any(x=>x.Availability.Contains("21:00")),"booking availability from existing BookingService");
  var start=new DateTimeOffset(day.ToDateTime(new TimeOnly(21,0)),TimeSpan.FromHours(3));db.Bookings.Add(new(){FieldId=venues[14].Id,UserId=owner.Id,StartsAt=start,EndsAt=start.AddHours(2),DurationMinutes=120,OwnerId=owner.Id,Price=30,OwnerNet=30,Status="Confirmed"});await db.SaveChangesAsync();
  available=await discovery.Search(new(){Kind="fields",Search="QA Ground 15",Date=day,After="21:00"});Check(available.Total==0,"occupied booking slots excluded");
    venues[0].Latitude=null;venues[0].Longitude=null;venues[0].LocationPrecision="unknown";venues[1].Latitude=32.95m;await db.SaveChangesAsync();
  var near=await discovery.Search(new(){Kind="fields",City="Amman"},1,new(){Latitude=31.95,Longitude=35.91,RadiusKm=5});Check(near.MissingCoordinates>=1&&near.Items.All(x=>x.DistanceKm<5)&&!near.Items.Any(x=>x.Id==venues[0].Id||x.Id==venues[1].Id),"nearby excludes missing and out-of-radius SQL coordinates");
  var input=new FieldInputViewModel{Latitude=91,Longitude=35};var validation=new List<System.ComponentModel.DataAnnotations.ValidationResult>();Check(!System.ComponentModel.DataAnnotations.Validator.TryValidateObject(input,new(input),validation,true),"coordinate ranges validated");
  db.OpenGames.Add(new(){FieldId=venues[2].Id,OrganizerId=owner.Id,Title="QA open game",StartsAt=start,EndsAt=start.AddHours(1),DurationMinutes=60,Capacity=10,Status="Scheduled"});
  db.Tournaments.AddRange(new Tournament{FieldId=venues[2].Id,CreatedBy=owner.Id,Name="QA eligible cup",StartsAt=start,EndsAt=start.AddHours(2),DurationMinutes=120,CreationKey=Guid.NewGuid(),MatchDurationMinutes=60,Capacity=8,EntryFee=10,RegistrationOpensAt=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).AddDays(-1),RegistrationClosesAt=start.AddHours(-1),Status="Scheduled"},new Tournament{FieldId=venues[2].Id,CreatedBy=owner.Id,Name="QA closed cup",StartsAt=start,EndsAt=start.AddHours(2),DurationMinutes=120,CreationKey=Guid.NewGuid(),MatchDurationMinutes=60,Capacity=8,EntryFee=10,RegistrationOpensAt=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).AddDays(-2),RegistrationClosesAt=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).AddDays(-1),Status="Scheduled"});await db.SaveChangesAsync();
  var cups=await discovery.Search(new(){Kind="tournaments",Search="QA eligible cup"});Check(cups.Total==1&&cups.Items[0].Name=="QA eligible cup","registration-open tournament from SQL");Check((await discovery.Search(new(){Kind="tournaments",Search="QA closed cup"})).Total==0,"closed tournament excluded");
  Check((await discovery.Search(new(){Kind="games",Search="QA open game"},1,new(){Latitude=31.95,Longitude=35.91,RadiusKm=5})).Items.Any(x=>x.Name=="QA open game"&&x.DistanceKm==0),"nearby open games inherit exact SQL field position");
  var parsed=AssistantAiService.RegexInterpret("بدي ملعب بعمان بميزانية ٣٠",new());Check(parsed.City=="Amman"&&parsed.MaxPrice==30,"Arabic Regex fallback");Check(AssistantAiService.RegexInterpret("no budget",parsed).MaxPrice==null,"follow-up clears budget");
  var offline=new AssistantAiService(new HttpClient(new SocketsHttpHandler{UseProxy=false,ConnectTimeout=TimeSpan.FromSeconds(2)}){BaseAddress=new Uri("http://127.0.0.1:1/")},new ConfigurationBuilder().Build(),NullLogger<AssistantAiService>.Instance);var fall=await offline.Interpret(new(){Message="fields in Irbid under 20"},default);Check(fall.Fallback&&fall.Filters.City=="Irbid","Ollama failure automatically falls back");
  if(includeModel){
  using var log=Microsoft.Extensions.Logging.LoggerFactory.Create(b=>Microsoft.Extensions.Logging.ConsoleLoggerExtensions.AddConsole(b));var live=new AssistantAiService(new HttpClient(new SocketsHttpHandler{UseProxy=false,ConnectTimeout=TimeSpan.FromSeconds(2)}){BaseAddress=new Uri("http://127.0.0.1:11434/")},new ConfigurationBuilder().Build(),log.CreateLogger<AssistantAiService>());var ar=await live.Interpret(new(){Message="ممكن تلاقيلنا ملعب بعمان ما يزيد عن ثلاثين دينار؟"},default);Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(ar.Filters)+" fallback="+ar.Fallback);Check(!ar.Fallback&&ar.Filters.City=="Amman"&&ar.Filters.MaxPrice==30,"live qwen3 Arabic natural language");
  var en=await live.Interpret(new(){Message="Actually make that Irbid and remove the budget",Context=ar.Filters},default);Check(!en.Fallback&&en.Filters.City=="Irbid"&&en.Filters.MaxPrice==null,"live qwen3 English conversational follow-up");
  var higher=await live.Interpret(new(){Message="بدي ملعب سعره اكثر من 30"},default);Check(!higher.Fallback&&higher.Filters.MinPrice==30&&higher.Filters.MinPriceExclusive&&higher.Filters.MaxPrice==null,"live Ollama request preserves greater-than price direction");
  }else Console.WriteLine("SKIP: live inference checks disabled for CPU-only verification.");
  Check(Math.Abs(AssistantDiscoveryService.Distance(0,0,0,1)-111.1949)<0.01,"Haversine reference distance");
  await tx.RollbackAsync();Console.WriteLine("PASS: SQL fixtures rolled back");
 }
}

