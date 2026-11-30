using System.Diagnostics;
using System.Text.Json;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
static class AssistantModelProbe
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var s=scope.ServiceProvider;
  using var http=new HttpClient(new SocketsHttpHandler{UseProxy=false}){BaseAddress=new Uri("http://127.0.0.1:11434/"),Timeout=TimeSpan.FromSeconds(125)};
  var config=new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"Assistant:BenchmarkTimeoutSeconds","120"}}).Build();
  var planner=new AssistantPlanner(http,config,s.GetRequiredService<AssistantKnowledgeService>(),s.GetRequiredService<Microsoft.AspNetCore.Hosting.IWebHostEnvironment>(),NullLogger<AssistantPlanner>.Instance);
  var rows=new List<object>();
  foreach(var q in new[]{"شو هو KICKS؟","بدي ملعب سعره اكثر من 30","Why do goalkeepers wear gloves?"})
  {
   var watch=Stopwatch.StartNew();var plan=await planner.Plan(new(){Message=q},default,true,"qwen3:8b");watch.Stop();
   rows.Add(new{question=q,plan,latencyMs=watch.Elapsed.TotalMilliseconds});Console.WriteLine(JsonSerializer.Serialize(rows[^1]));
   File.WriteAllText(Path.Combine(factory.ContentRoot,".local","assistant-intelligence","evaluations","8b-extended-probe.json"),JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true,Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping}));
   if(!plan.SchemaValid)break;
  }
 }
}
