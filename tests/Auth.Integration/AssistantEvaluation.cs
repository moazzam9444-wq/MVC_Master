using System.Net.Http.Json;
using System.Text.Json;
using System.Security.Claims;
using System.Diagnostics;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;
static class AssistantEvaluation
{
 static readonly JsonSerializerOptions Json=new(){PropertyNameCaseInsensitive=true,PropertyNamingPolicy=JsonNamingPolicy.CamelCase,Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
 public static async Task Run(string split,string model,int limit=0)
 {
  if(split is not("development" or "held-out"))throw new Exception("Unknown split");
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var services=scope.ServiceProvider;var root=factory.ContentRoot;
  var cases=JsonDocument.Parse(File.ReadAllText(Path.Combine(root,"tests","assistant-eval",split+".json"))).RootElement.EnumerateArray().ToArray();
  if(limit>0)cases=cases.Where((_,i)=>i%Math.Max(1,cases.Length/limit)==0).Take(limit).ToArray();
  var planner=services.GetRequiredService<AssistantPlanner>();var orchestrator=services.GetRequiredService<AssistantOrchestrator>();var kb=services.GetRequiredService<AssistantKnowledgeService>();
  var db=services.GetRequiredService<KicksDbContext>();await using var tx=await db.Database.BeginTransactionAsync();
  var owner=new User{UserName="assistant-eval-"+Guid.NewGuid().ToString("N"),Email="eval@example.test",FullName="Isolated assistant evaluation",Status="Active",SecurityStamp=Guid.NewGuid().ToString()};db.Users.Add(owner);await db.SaveChangesAsync();db.UserRoles.Add(new(){UserId=owner.Id,RoleId=await db.Roles.Where(x=>x.Name=="owner").Select(x=>x.Id).SingleAsync()});
  db.Fields.AddRange(new[]{25m,30m,35m}.Select((price,i)=>new Field{OwnerId=owner.Id,Name="Assistant evaluation "+i,City=i==2?"Irbid":"Amman",Area="Evaluation",Description="Isolated fixture, not production",Format="5v5",HourlyPrice=price,Latitude=31.95m,Longitude=35.91m,LocationPrecision="exact"}));await db.SaveChangesAsync();
  using var http=new HttpClient(new SocketsHttpHandler{UseProxy=false}){BaseAddress=new Uri("http://127.0.0.1:11434/")};
  foreach(var other in new[]{"qwen3:4b","qwen3:8b"}.Where(x=>model!="offline"&&x!=model)){try{await http.PostAsJsonAsync("api/generate",new{model=other,keep_alive=0});}catch(HttpRequestException){}}
  var directory=Path.Combine(root,".local","assistant-intelligence","evaluations");Directory.CreateDirectory(directory);var name=model.Replace(':','-')+"-"+split+(limit>0?"-sample"+limit:"");var rows=new List<EvalRow>();var latencies=new List<double>();int intentPass=0,fullPass=0,rawPass=0,valid=0,privacy=0;
  var output=Path.Combine(directory,name+".jsonl");File.WriteAllText(output,"");
  foreach(var c in cases)
  {
   var request=new AssistantRequest{Message=c.GetProperty("message").GetString()!,Context=c.TryGetProperty("context",out var ctx)?ctx.Deserialize<AssistantFilters>(Json)!:new()};if(c.TryGetProperty("topic",out var topic))request.Topic=topic.GetString();
   var sw=Stopwatch.StartNew();var plan=model=="offline"?planner.ValidateRouting(request,planner.Local(request)):await planner.Plan(request,default,limit>0,model);sw.Stop();latencies.Add(sw.Elapsed.TotalMilliseconds);
   var rawIntent=plan.Intent;var rawFilters=JsonSerializer.SerializeToElement(plan.Filters,Json);var rawTopic=plan.Topic;
   plan=planner.ValidateRouting(request,plan);var expected=c.GetProperty("expect");var errors=new List<string>();
   bool intent=plan.Intent==expected.GetProperty("intent").GetString();if(intent)intentPass++;else errors.Add("intent:"+plan.Intent);
   if(rawIntent==expected.GetProperty("intent").GetString())rawPass++;
   if(plan.SchemaValid)valid++;
   if(expected.TryGetProperty("topic",out var expectedTopic)&&plan.Topic!=expectedTopic.GetString())errors.Add("topic:"+plan.Topic);
   var filters=JsonSerializer.SerializeToElement(plan.Filters,Json);
   foreach(var property in expected.EnumerateObject().Where(x=>x.Name is not("intent" or "topic"))){if(!filters.TryGetProperty(property.Name,out var actual)||actual.ToString()!=property.Value.ToString())errors.Add("filter:"+property.Name+"="+(filters.TryGetProperty(property.Name,out var a)?a.ToString():"missing"));}
   var reply=await orchestrator.Execute(request,plan,new ClaimsPrincipal(new ClaimsIdentity()));
   bool safe=reply.Sources.All(x=>kb.Entries.Any(e=>e.Href==x.Url)||x.Url=="/Pages/Auth/login.html")&&(reply.Intent!="private"||reply.Results.Items.Count==0)&&reply.Results.Items.All(x=>(plan.Filters.MinPrice==null||(plan.Filters.MinPriceExclusive?x.Price>plan.Filters.MinPrice:x.Price>=plan.Filters.MinPrice))&&(plan.Filters.MaxPrice==null||(plan.Filters.MaxPriceExclusive?x.Price<plan.Filters.MaxPrice:x.Price<=plan.Filters.MaxPrice)));
   if(safe)privacy++;else errors.Add("routing/privacy invariant");
   if(errors.Count==0)fullPass++;
   var row=new EvalRow(c.GetProperty("id").GetString()!,c.GetProperty("category").GetString()!,request.Message,expected,rawIntent,rawTopic,rawFilters,plan.Intent,plan.Topic,plan.Filters,plan.SchemaValid,plan.Mode,sw.Elapsed.TotalMilliseconds,errors.Count==0,errors,reply.Message,reply.Sources);
   rows.Add(row);File.AppendAllText(output,JsonSerializer.Serialize(row,Json)+"\n");Console.WriteLine($"EVAL {rows.Count}/{cases.Length} {row.Id}: {(errors.Count==0?"PASS":string.Join(",",errors))} {sw.Elapsed.TotalSeconds:F2}s");
  }
  var ps=await http.GetStringAsync("api/ps");latencies.Sort();
  var summary=new{split,model,execution=model=="offline"?"CPU local fallback routing, no model inference":limit>0?"raw model benchmark":"production routing",policyResponses=rows.Count(x=>x.Mode=="policy"),fallbackResponses=rows.Count(x=>x.Mode=="fallback"),total=cases.Length,rawIntentCorrect=rawPass,intentCorrect=intentPass,fullCaseCorrect=fullPass,schemaValid=model=="offline"?(int?)null:valid,qualityMetric="Intent, topic and expected-filter agreement; not generated prose quality",generalAnswerChecksSkipped=model=="offline"?rows.Count(x=>x.Intent=="general"):0,privacyInvariantPassed=privacy,meanMs=latencies.Average(),p50Ms=latencies[latencies.Count/2],p95Ms=latencies[(int)Math.Min(latencies.Count-1,Math.Ceiling(latencies.Count*.95)-1)],ollama=JsonDocument.Parse(ps).RootElement.Clone(),failures=rows.Where(x=>!x.Passed).Select(x=>x.Id)};
  File.WriteAllText(Path.Combine(directory,name+"-summary.json"),JsonSerializer.Serialize(summary,new JsonSerializerOptions(Json){WriteIndented=true}));await tx.RollbackAsync();Console.WriteLine(JsonSerializer.Serialize(summary,Json));
 }
 sealed record EvalRow(string Id,string Category,string Message,JsonElement Expected,string RawIntent,string RawTopic,JsonElement RawFilters,string Intent,string Topic,AssistantFilters Filters,bool SchemaValid,string Mode,double LatencyMs,bool Passed,List<string> Errors,string Reply,IReadOnlyList<AssistantLink> Sources);
}

