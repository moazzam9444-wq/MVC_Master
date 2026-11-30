using System.Text.Json;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
static class AssistantLocalEvaluation
{
 public static void Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var planner=scope.ServiceProvider.GetRequiredService<AssistantPlanner>();
  var cases=JsonDocument.Parse(File.ReadAllText(Path.Combine(factory.ContentRoot,"tests/assistant-eval/development.json"))).RootElement.EnumerateArray();var rows=new List<object>();int correct=0,total=0;
  foreach(var c in cases){var options=new JsonSerializerOptions{PropertyNameCaseInsensitive=true};var r=new AssistantRequest{Message=c.GetProperty("message").GetString()!,Context=c.TryGetProperty("context",out var ctx)?ctx.Deserialize<AssistantFilters>(options)!:new()};var p=planner.ValidateRouting(r,planner.Local(r));var e=c.GetProperty("expect");var ok=p.Intent==e.GetProperty("intent").GetString()&&(!e.TryGetProperty("topic",out var t)||p.Topic==t.GetString());if(ok)correct++;total++;rows.Add(new{id=c.GetProperty("id").GetString(),message=r.Message,intent=p.Intent,topic=p.Topic,expected=e,ok});}
  File.WriteAllText(Path.Combine(factory.ContentRoot,".local/assistant-intelligence/local-development-analysis.json"),JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true,Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping}));Console.WriteLine($"LOCAL diagnostics only: {correct}/{total}; general answers intentionally require a model. Held-out not loaded.");
 }
}
