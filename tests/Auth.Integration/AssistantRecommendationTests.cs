using System.Security.Claims;
using System.Text.Json;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.Extensions.DependencyInjection;
static class AssistantRecommendationTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;var service=sp.GetRequiredService<AssistantConversationService>();var store=sp.GetRequiredService<AssistantConversationStore>();var rows=new List<object>();
  async Task<AssistantReply> Ask(string message,string? token=null){var r=await service.Reply(new(){Message=message,ConversationToken=token},new ClaimsPrincipal(),default);rows.Add(new{question=message,r.Message,r.Intent,r.Mode,r.Sources,r.Filters,r.Diagnostics,r.Trace});File.WriteAllText(".local/assistant-recommendation-checkpoint/tests.json",JsonSerializer.Serialize(rows,new JsonSerializerOptions{WriteIndented=true}));return r;}
  var seed=store.Write(new(){Filters=new(){Kind="fields",City="Amman",MaxPrice=12},PendingRequest="old field search"});
  var first=await Ask("أنا جديد بإربد وما بعرف حدا هون، حاب ألعب وأتعرف على ناس بدون ما أنظم مباراة كاملة، وميزانيتي 20 دينار. شو بتنصحني؟",seed);
  // The advice may come from the fixed newcomer rule (recommend) or the model (guide); the content is what matters.
  if(first.Intent is not("guide" or "recommend")||first.Sources.FirstOrDefault()?.Url!="/Pages/OpenGames/open-games.html"||first.Sources.Count>2||!first.Message.Contains("إربد")&&!first.Message.Contains("اربد")&&!first.Message.Contains("Irbid")||!first.Message.Contains("الخطوة التالية")&&!first.Message.Contains("ابدأ من هنا"))throw new Exception("Situation-based recommendation failed; see tests.json");
  if(first.Message.Contains("جميع المباريات")||first.Message.Contains("تطبيق KICKS"))throw new Exception("Invented live availability or native app");
  var context=store.Read(first.ConversationToken,"guest");if(context.Filters.City!="Irbid"||context.Filters.MaxPrice!=20||context.Goal==null||context.PendingRequest!=null)throw new Exception("Recommendation lost explicit preferences/goal");Console.WriteLine("PASS Arabic goal fit, personalized action, city/budget and stored goal");
  var follow=await Ask("تمام، شو في متاح أقدر أشارك فيه بإربد؟",first.ConversationToken);if(follow.Intent!="search"||follow.Filters.City!="Irbid"||follow.Filters.MaxPrice!=20||follow.Results.Items.Any(x=>x.City!="Irbid"||x.Price>20))throw new Exception("Existing follow-up search lost recommendation preferences");Console.WriteLine("PASS follow-up uses existing search with retained city/budget");
  var regular=await Ask("I moved to Amman and want to become part of a regular group of players. I prefer ongoing membership over signing up for an organised competition. What would suit me?");
  if(regular.Intent is not("guide" or "recommend")||regular.Sources.FirstOrDefault()?.Url!="/Pages/Teams/teams.html"||regular.Sources.Any(s=>s.Url.Contains("Tournaments"))||!regular.Message.Contains("Next step:")&&!regular.Message.Contains("Next:"))throw new Exception("Goal must outweigh mentioned competition keywords; see tests.json");if(regular.Message.Contains("As an active player",StringComparison.OrdinalIgnoreCase)||regular.Message.Contains("join directly",StringComparison.OrdinalIgnoreCase)||!regular.Message.Contains("captain",StringComparison.OrdinalIgnoreCase))throw new Exception("Unverified eligibility or approval claim");Console.WriteLine("PASS English long-term goal outweighs feature keywords; relevant next step");
 }
}
