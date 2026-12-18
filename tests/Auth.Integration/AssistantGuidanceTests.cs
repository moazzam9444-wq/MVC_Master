using System.Security.Claims;
using System.Text.Json;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
static class AssistantGuidanceTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;
  var kb=sp.GetRequiredService<AssistantKnowledgeService>();var store=sp.GetRequiredService<AssistantConversationStore>();var service=sp.GetRequiredService<AssistantConversationService>();
  if(kb.Entries.Select(e=>e.Id).Distinct().Count()!=kb.Entries.Count||new[]{"game","challenge","draw","world-football","notifications","pitch-planner"}.Any(id=>kb.Find(id)==null))throw new Exception("Missing or duplicate reviewed topics");
  var stale=new AssistantConversationState{Filters=new(){Kind="challenges",City="Irbid",MaxPrice=25},Previous=[new("fields",1)],Selected=[new("fields",1)],PendingRequest="previous field search",PendingAttributes=["price"]};
  var rows=new List<object>();
  foreach(var test in new[]{
   // The overview is a short tour of the main public sections, not every page (AssistantGroundedWriter).
   ("احكيلي عن KICKS واشرح كل أقسام الموقع",new[]{"overview","field-catalogue","game","teams","challenge","tournament","world-football","notifications","pitch-planner","contact","navigation"}),
   ("اشرح الفرق بين المباريات المفتوحة والتحديات والبطولات والفرق والملاعب",new[]{"game","challenge","tournament","teams","field-catalogue"}),
   ("Compare Open Games and Tournaments on this website.",new[]{"game","tournament"})
  })
  {
   if(Environment.GetEnvironmentVariable("KICKS_GUIDANCE_CASE")=="multi"&&test.Item2.Length!=5)continue;
   var reply=await service.Reply(new(){Message=test.Item1,ConversationToken=store.Write(stale)},new ClaimsPrincipal(),default);
   File.WriteAllText(".local/assistant-synthesis-checkpoint/last-answer.json",JsonSerializer.Serialize(new{test.Item1,reply.Message,reply.Mode,reply.Diagnostics,reply.Sources}));
   // Guide questions may be answered by the fixed rules without calling the model (no trace or no model in it).
   if(reply.Intent!="guide"||reply.Results.Items.Count!=0||(reply.Trace?.AppliedOperations.Length??0)!=0||reply.Trace?.Model is not(null or "" or "qwen3:8b"))throw new Exception("Wrong tool routing: "+test.Item1+" "+JsonSerializer.Serialize(reply));
   var ar=test.Item1.Any(c=>c>='\u0600'&&c<='\u06ff');
   foreach(var id in test.Item2){var entry=kb.Find(id)!;if(!reply.Message.Contains(AssistantKnowledgeService.Title(id,ar))||!reply.Sources.Any(s=>s.Url==entry.Href))throw new Exception("Missing KB topic "+id+" for "+test.Item1+" "+JsonSerializer.Serialize(reply));}
   // Reviewed guidance remains valid when the model is unavailable or its plan is
   // rejected. Assert the executed evidence, rather than a particular provider label.
   var evidence=reply.Execution?.Executed.Where(e=>e.Status=="executed"&&e.Type is "Guide" or "Compare").SelectMany(e=>e.Evidence).ToHashSet()??[];
   if(test.Item2.Any(id=>!evidence.Contains(id)))throw new Exception("Missing executed guidance evidence: "+JsonSerializer.Serialize(reply));
   if(AssistantKnowledgeService.IsComparison(test.Item1)&&!reply.Message.Contains(ar?"أهم الفروقات":"Key differences"))throw new Exception("Missing comparison differences");
   if(reply.Sources.Count!=test.Item2.Select(id=>kb.Find(id)!.Href).Distinct().Count()||reply.Sources.Any(l=>ar&&System.Text.RegularExpressions.Regex.IsMatch(l.Title,@"\b(?:help|game|field|Open)\b")))throw new Exception("Unrelated or unlocalized links");
   if(kb.Entries.Any(e=>reply.Message.Contains(ar?e.Ar:e.En)))throw new Exception("Pasted KB paragraph");
   if(System.Text.RegularExpressions.Regex.IsMatch(reply.Message,"قاعدة بيانات|قاعدة البيانات|المباريات المفتوحة متاحة للجميع|يمكن لأي شخص الانضمام"))throw new Exception("Technical wording or unsupported broad participation claim");
   if(test.Item2.Contains("game"))
   {
    var gameSection=reply.Message.Split("\n\n").First(s=>s.StartsWith(AssistantKnowledgeService.Title("game",ar)));
    if(!System.Text.RegularExpressions.Regex.IsMatch(AssistantKnowledgeService.Normalize(gameSection),ar?"مفعل|فعال|نشط":"active"))throw new Exception("Open Games eligibility qualifier missing");
   }
   // An explanation starts a new topic and clears the earlier search, as the routing tests also expect.
   var after=store.Read(reply.ConversationToken,"guest");if(after.Filters.City!=null||after.Filters.MaxPrice!=null)throw new Exception("Guidance kept a stale search");
   rows.Add(new{test.Item1,reply.Intent,reply.Mode,reply.Topic,reply.Message,reply.Sources,reply.Diagnostics,reply.Trace});Console.WriteLine("PASS "+test.Item1+" ["+reply.Mode+"]");
  }
  Directory.CreateDirectory(".local/assistant-synthesis-checkpoint");File.WriteAllText(".local/assistant-synthesis-checkpoint/tests.json",JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine($"PASS {rows.Count} focused synthesis scenarios with stale search/pending context; {kb.Entries.Count} reviewed KB topics.");
 }
}
