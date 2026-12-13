using System.Security.Claims;
using System.Text.Json;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
static class AssistantRoutingFinalTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;var service=sp.GetRequiredService<AssistantConversationService>();var store=sp.GetRequiredService<AssistantConversationStore>();var planner=sp.GetRequiredService<AssistantPlanner>();var rows=new List<object>();
  AssistantNormalizationTests.Run(sp.GetRequiredService<AssistantTurnPlanner>());
  string Seed()=>store.Write(new(){Intent="guide",Goal="Play socially in Irbid within 25 JOD",Topic="game",Filters=new(){Kind="games",City="Irbid",MaxPrice=25},Previous=[new("games",1)]});
  async Task<AssistantReply> Ask(string question,string? token=null){var r=await service.Reply(new(){Message=question,ConversationToken=token,Context=new(){Kind="fields",City="Amman",MaxPrice=999}},new ClaimsPrincipal(),default);rows.Add(new{question,r.Message,r.Intent,r.Filters,r.Sources,r.Diagnostics,r.Trace});File.WriteAllText(".local/assistant-routing-final/results.json",JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true}));return r;}
  void Check(bool ok,string name){if(!ok)throw new Exception(name+"; see results.json");Console.WriteLine("PASS "+name);}
  var result=await Ask("ورجيني الخيارات المتاحة",Seed());Check(result.Intent=="search"&&result.Filters.City=="Irbid"&&result.Filters.MaxPrice==25&&result.Filters.Kind=="games","1 recommendation follow-up executes existing search, retains filters");
  var compare=await Ask("قارن بين الفرق وتحديات الفرق والمباريات المفتوحة والبطولات",Seed());Check(compare.Intent=="guide"&&compare.Sources.Count==4&&compare.Sources.Any(l=>l.Url.Contains("/Teams/"))&&compare.Sources.Any(l=>l.Url.Contains("OpenGames"))&&compare.Sources.Any(l=>l.Url.Contains("Challenges"))&&compare.Sources.Any(l=>l.Url.Contains("Tournaments"))&&!compare.Message.Contains("الخطوة التالية")&&compare.Filters.City==null&&store.Read(compare.ConversationToken,"guest").Filters.Kind==null,"2 explicit Teams/Team Challenges comparison beats recommendation and clears stale search");
  var facts=await Ask("Explain the difference between booking a field and joining an Open Game.");Check(facts.Intent=="guide"&&facts.Sources.Any(s=>s.Url.Contains("Fields"))&&facts.Sources.Any(s=>s.Url.Contains("OpenGames"))&&!System.Text.RegularExpressions.Regex.IsMatch(facts.Message,"individual.only|only for individuals|solo.only",System.Text.RegularExpressions.RegexOptions.IgnoreCase),"KB-grounded field reservation versus joining existing Open Games");
  // A date that stays in the future whenever the test runs.
  var playDate=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(3)).AddDays(10);
  var ambiguous=await Ask($"بدي ألعب بتاريخ {playDate:yyyy-MM-dd}، شو بتقترح؟");Check(ambiguous.Intent=="clarify"&&ambiguous.Filters.Date==playDate&&ambiguous.Filters.Kind==null&&ambiguous.Filters.City==null&&ambiguous.Filters.MaxPrice==null&&ambiguous.Results.Items.Count==0&&ambiguous.Message.Contains("مدينة")&&ambiguous.Message.Contains("لاعبين"),"3 ambiguous new conversation retains explicit date, invents no preferences");
  var city=await Ask("إربد",ambiguous.ConversationToken);Check(city.Filters.City=="Irbid"&&city.Filters.Date==playDate&&!city.Message.Contains("بأي مدينة"),"clarification accepts supplied city, preserves date, does not repeat known fields");
  var outside=await Ask("How do I bake a chocolate cake?",Seed());Check(outside.Intent=="outside"&&outside.Results.Items.Count==0&&outside.Sources.Count==0&&outside.Filters.Kind==null&&outside.Filters.City==null&&store.Read(outside.ConversationToken,"guest").Goal==null,"4 unrelated question redirects without cards, links or stale state");
  foreach(var (q,kind) in new[]{("Find fields in Irbid under 30","fields"),("Show upcoming tournaments in Amman","tournaments"),("اعرض التحديات الواردة","challenges")}){var request=new AssistantRequest{Message=q};var p=planner.ValidateRouting(request,planner.Local(request));Check(p.Intent=="search"&&p.Filters.Kind==kind,"lightweight existing "+kind+" route");}
  var greeting=new AssistantRequest{Message="مرحبا"};Check(planner.Local(greeting).Intent=="greeting","lightweight greeting route");
  var guide=new AssistantRequest{Message="كيف احجز ملعب؟"};Check(planner.Local(guide).Intent=="guide","lightweight booking guidance route");
 }
}
