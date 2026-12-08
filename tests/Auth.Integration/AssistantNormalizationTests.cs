using System.Text.Json;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
static class AssistantNormalizationTests
{
 public static void Run(AssistantTurnPlanner planner)
 {
  var json=new JsonSerializerOptions{PropertyNameCaseInsensitive=true};
  AssistantTurnPlan Contradiction()=>JsonSerializer.Deserialize<AssistantTurnPlan>("""{"scope":"kicks","goalSpecific":false,"goal":"find people to play football with","recommendFeatures":true,"intent":"search","kind":"games","missing":["kind","location"],"topic":"game","topics":["game"],"followUp":false,"selection":"none","attributes":[],"changes":[]}""",json)!;
  void Check(bool ok,string label){if(!ok)throw new Exception(label);Console.WriteLine("PASS normalization: "+label);}
  var exact=new AssistantRequest{Message="أنا ساكن بإربد وبحب ألعب كرة قدم، بس ما عندي فريق ولا بعرف ناس ألعب معهم. كيف ممكن أستفيد من موقعكم؟"};var p=Contradiction();var raw=AssistantRawPlan.Capture(p);planner.Normalize(p,exact,new());Check(p.Intent=="guide"&&p.RecommendFeatures&&p.GoalSpecific&&p.Missing.Length==0&&!raw.GoalSpecific&&raw.Missing.Length==2,"captured contradictory JSON becomes recommendation; raw flags preserved");
  p=Contradiction();p.RecommendFeatures=false;p.RequestsResults=true;planner.Normalize(p,exact,new());Check(p.Intent=="guide"&&p.RecommendFeatures&&!p.RequestsResults,"fresh stated need is not a result-request follow-up");
  p=Contradiction();planner.Normalize(p,new(){Message="Show me actual games"},new(){Intent="guide",Goal="play socially in Irbid",Filters=new(){Kind="games",City="Irbid",MaxPrice=20}});Check(p.Intent=="search"&&!p.RecommendFeatures&&p.Missing.Length==0,"explicit actual-results request overrides recommendation");
  p=Contradiction();p.RequestsResults=true;p.FollowUp=true;planner.Normalize(p,new(){Message="Could I see what is available for that?"},new(){Intent="guide",Goal="play socially",Filters=new(){Kind="games",City="Irbid",MaxPrice=20}});Check(p.Intent=="search"&&!p.RecommendFeatures&&p.FollowUp,"semantic results request overrides advice without command keywords");
  p=Contradiction();planner.Normalize(p,new(){Message="قارن بين الفرق وتحديات الفرق"},new());Check(p.Intent=="guide"&&!p.RecommendFeatures&&p.Topics.Contains("teams")&&p.Topics.Contains("challenge"),"feature comparison overrides recommendation");
  p=new(){Intent="clarify",Missing=["kind","location","date"]};planner.Normalize(p,new(){Message="بدي ألعب بتاريخ 2026-12-05"},new());Check(p.Intent=="clarify"&&p.Missing.Contains("kind")&&p.Missing.Contains("location")&&!p.Missing.Contains("date"),"genuine ambiguity retains missing essentials, explicit date is not missing");
  p=Contradiction();p.Scope="outside";planner.Normalize(p,exact,new());Check(p.Scope=="outside"&&p.Intent=="search","scope boundary remains authoritative");
 }
}
