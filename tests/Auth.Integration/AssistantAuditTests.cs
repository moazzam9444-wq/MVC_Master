using System.Diagnostics;
using System.Security.Claims;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.AspNetCore.Hosting;
using System.Net;
using System.Text.RegularExpressions;

static class AssistantAuditTests
{
 sealed class BrokenEmbedding(string body):IHttpClientFactory
 {
  sealed class Handler(string body):HttpMessageHandler{
   protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)=>Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(body)});
  }
  public HttpClient CreateClient(string name)=>new(new Handler(body)){BaseAddress=new Uri("http://localhost/")};
 }
 public static async Task Run()
 {
  TestDatabase.RequireIsolated();
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;
  var service=sp.GetRequiredService<AssistantConversationService>();var kb=sp.GetRequiredService<AssistantKnowledgeService>();
  var db=sp.GetRequiredService<KicksDbContext>();var checks=0;var rows=new List<object>();
  void Check(bool good,string label){if(!good)throw new Exception("FAIL "+label);checks++;Console.WriteLine("PASS "+label);}
  const string technical=@"\b(?:SQL|JSON|MVC|API|Identity|Ollama|Qwen|Haversine|backend|schema|database|server|BookingService|model)\b|السيرفر|سيرفر|مخرجات النموذج";
  foreach(var entry in kb.Entries){var visible=string.Join(" ",new[]{entry.En,entry.Ar}.Concat(entry.StepsEn??[]).Concat(entry.StepsAr??[]));Check(!Regex.IsMatch(visible,technical,RegexOptions.IgnoreCase),"plain user copy: "+entry.Id);}
  var compound="Explain booking a field versus joining an Open Game, then show me fields in Irbid under 20 JOD.";
  var reduced=new AssistantDecisionPolicy(kb).Decide(new(){Source="fallback",Actions=[new(){Type=AssistantOperation.Compare,Kind="games",Topics=["field-catalogue","game"]}]},new(){Message=compound},new());
  Check(reduced.Any(d=>d.Action.Type==AssistantOperation.Search&&d.Filters.Kind=="fields"&&d.Filters.City=="Irbid"&&d.Filters.MaxPrice==20),"timeout fallback binds compound listing to fields, not comparison subject");
  foreach(var query in new[]{"I want ongoing membership in a regular group of players. What would suit me?","بدي عضوية دائمة بفريق وبدي ناس ألعب معهم، شو بتنصحني؟"}){
   var advice=new AssistantDecisionPolicy(kb).Decide(new(){Actions=[new(){Type=AssistantOperation.Search,Kind="tournaments"}]},new(){Message=query},new());
   Check(advice.All(d=>d.Action.Type==AssistantOperation.Recommend&&d.Action.Topics.Contains("join-team")),"ongoing membership is feature advice: "+query);
  }
  foreach(var json in new[]{"null","[]","{}","{\"message\":null}","{\"message\":{}}","{\"message\":{\"content\":null}}","{\"message\":{\"content\":42}}","{\"message\":{\"content\":\" \"}}"}){
   using var malformed=JsonDocument.Parse(json);var rejected=false;
   try{AssistantModelJson.Content(malformed.RootElement);}catch(JsonException){rejected=true;}
   Check(rejected,"invalid provider envelope: "+json);
  }
  foreach(var json in new[]{"null","[]","{}","{\"embeddings\":null}","{\"embeddings\":[null]}","{\"embeddings\":[[]]}","{\"embeddings\":42}"}){
   var config=new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"Assistant:EmbeddingModel","audit-invalid-"+Guid.NewGuid().ToString("N")}}).Build();
   var retrieval=new AssistantHybridRetrieval(kb,new BrokenEmbedding(json),config,sp.GetRequiredService<IWebHostEnvironment>(),NullLogger<AssistantHybridRetrieval>.Instance);
   var hits=await retrieval.Search("Open Games",default);
   Check(hits.Any(h=>h.Id=="game")&&hits.All(h=>h.Source=="lexical-fallback"),"malformed embeddings keep lexical retrieval: "+json);
  }
  foreach(var test in new[]{
   ("Tell me about World Football","world-football","external"),
   ("اشرح قسم كرة القدم العالمية","world-football","مواعيد"),
   ("Can this chat tell me today's World Football score?","world-football","cannot show current scores directly"),
   ("شو نتائج المباريات الحقيقية بالشات اليوم؟","world-football","ما بقدر يعرض"),
   ("How do I open notifications?","notifications","bell"),
   ("كيف أشوف الإشعارات؟","notifications","الجرس"),
   ("Show my unread notifications","notifications","Signed-in"),
   ("How do I use AI Tools to plan a pitch?","pitch-planner","dimensions"),
   ("كيف أستخدم AI Tools لتخطيط ملعب؟","pitch-planner","المقاسات"),
   ("Is the AI Tools pitch plan a certified construction design?","pitch-planner","not a certified"),
   ("هل مخطط الملعب معتمد للبناء؟","pitch-planner","مش تصميم"),
   ("Where are AI Tools drafts saved?","pitch-planner","browser"),
   ("Who pays for a challenge pitch?","challenge","host captain pays"),
   ("مين بدفع بالتحدي؟","challenge","كابتن الفريق الناشر بدفع"),
   ("Tell me about CliQ and JoPACC payments","payment","JoPACC"),
   ("شو طرق الدفع عبر كليك؟","payment","JoPACC"),
   ("How do I join an Open Game?","game","fee"),
   ("كيف أنضم لمباراة مفتوحة؟","game","رسوم"),
   ("How do I advance winners in a tournament bracket?","draw","drag"),
   ("كيف أعمل خلط البطولة وأحدد الفائز؟","draw","اسحب")
  })
  {
   var clock=Stopwatch.StartNew();var reply=await service.Reply(new(){Message=test.Item1},new ClaimsPrincipal(),default);
   Check(reply.Intent=="guide"&&reply.Sources.Any(s=>s.Url==kb.Find(test.Item2)!.Href),"reviewed source: "+test.Item1+" => "+JsonSerializer.Serialize(new{reply.Intent,reply.Topic,reply.Message,reply.Sources}));
   Check(reply.Message.Contains(test.Item3,StringComparison.OrdinalIgnoreCase),"relevant fact: "+test.Item1+" => "+reply.Message);
   Check(!reply.Results.Items.Any(),"guidance has no invented records: "+test.Item1);
   Check(!Regex.IsMatch(reply.Message,technical,RegexOptions.IgnoreCase),"no technical details in reply: "+test.Item1);
   rows.Add(new{question=test.Item1,reply.Message,reply.Intent,reply.Sources,ms=clock.ElapsedMilliseconds});
  }
  var pitch=sp.GetRequiredService<PitchPlannerService>();
  foreach(var note in new[]{"Entrance on the north, team benches on the west.","المدخل من الشمال ودكك اللاعبين بالجهة الغربية."}){
   var clock=Stopwatch.StartNew();var advice=await pitch.Suggest(new PitchPlannerRequest{Notes=note},default);
   Check(advice.Source=="ai"&&advice.Entrance=="north"&&advice.BenchSide=="west","real model pitch preferences: "+note+" => "+JsonSerializer.Serialize(advice));
   rows.Add(new{question=note,advice,ms=clock.ElapsedMilliseconds});
  }
  // A field added after deployment must be found, even in cities once hardcoded as empty.
  await using var tx=await db.Database.BeginTransactionAsync();var uid=Guid.NewGuid().ToString("N");
  var owner=new User{UserName=uid,Email=uid+"@example.test",FullName="AI audit fixture",Status="Active",SecurityStamp=uid};
  db.Users.Add(owner);await db.SaveChangesAsync();db.UserRoles.Add(new(){UserId=owner.Id,RoleId=await db.Roles.Where(r=>r.Name=="owner").Select(r=>r.Id).SingleAsync()});await db.SaveChangesAsync();
  foreach(var city in new[]{"Tafilah","Ma'an"})
  {
   var field=new Field{OwnerId=owner.Id,Name="AI audit "+uid+city,City=city,Area="Audit",Description="Rollback fixture",Format="5v5",HourlyPrice=17};db.Fields.Add(field);await db.SaveChangesAsync();
   foreach(var query in new[]{"Show fields in "+city,city=="Tafilah"?"بدي ملعب بالطفيلة":"بدي ملعب بمعان"})
   {
    var reply=await service.Reply(new(){Message=query},new ClaimsPrincipal(),default);
    Check(reply.Intent=="search"&&reply.Results.Items.Any(i=>i.Id==field.Id&&i.Kind=="fields"),"live city catalogue: "+query);
    Check(!reply.Message.Contains("nearest cities",StringComparison.OrdinalIgnoreCase)&&!reply.Message.Contains("أقرب مدن"),"no fabricated nearby cities: "+query);
   }
  }
  await tx.RollbackAsync();Directory.CreateDirectory(".local/ai-audit");File.WriteAllText(".local/ai-audit/reviewed-answers.json",JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true}));
  Console.WriteLine($"PASS {checks} AI audit checks; all fixtures rolled back.");
 }
}
