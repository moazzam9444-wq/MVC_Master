using System.Text.RegularExpressions;
using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;
// Shared linguistic evidence, parsed once before action reduction. No generated facts or identity.
public static class AssistantRequestConstraints
{
 static string N(string s)=>AssistantKnowledgeService.Normalize(AssistantAiService.NormalizeNumbers(s));
 public static int? Players(string text){var q=N(text);var m=Regex.Match(q,@"(?<!\d)(?<n>\d{1,3})\s*(?:اصحاب|صاحب|اصدقاء|رفاق|زملاء|اشخاص|شخص|نفر|لاعبين|لاعب|شباب|بنات|players?|people|guys|friends?|teammates?)\b|(?:احنا|نحن|عددنا|we are|there are)\s+(?<n>\d{1,3})(?!\d)");return m.Success&&int.TryParse(m.Groups["n"].Value,out var n)&&n is >=2 and <=100?n:null;}
 public static bool Avoids(string kind,string text){var noun=kind=="fields"?"(?:حجز|استئجار|ملعب|rent|reserv|book|pitch|field)":"(?:مباراه مفتوحه|مباريات مفتوحه|open games?|existing matches)";return Regex.IsMatch(N(text),@"(?:بدون|لا نريد|ما بدنا|مش بدنا|do not want|don t want|without|not interested in)\s+(?:\p{L}+\s+){0,3}"+noun);}
 public static AssistantFilters Parse(string text){
  var normalized=Regex.Replace(AssistantAiService.NormalizeNumbers(text),@"(?i)(ميزاني\S*|budget)\s+(?:كلنا|معا|جميعا|all|altogether|in total|for all of us)\s*","$1 ");
  var f=AssistantAiService.RegexInterpret(normalized,new());var q=N(text);f.MinPlayers=Players(text);
  // Format inferred from a player count is not a requested exact pitch format.
  if(!Regex.IsMatch(q,@"خماسي|سداسي|سباعي|[5-7]\s*(?:v|vs|ضد|علي)"))f.Format=null;
  var d=Regex.Match(q,@"(?<n>\d+)\s*(?<u>hours?|minutes?|mins?\b|ساعه|ساعات|دقيقه)");
  f.DurationSpecified=d.Success||Regex.IsMatch(q,"لمده ساعه|لمده ساعتين|لساعه|ساعتين");
  if(d.Success)f.DurationMinutes=int.Parse(d.Groups["n"].Value)*(Regex.IsMatch(d.Groups["u"].Value,"hour|ساع")?60:1);
  if(Regex.IsMatch(q,"ساعتين"))f.DurationMinutes=120;
  if(Regex.IsMatch(q,"للساعه|بالساعه|per hour|hourly"))f.BudgetBasis="hour";
  else if(Regex.IsMatch(q,"للشخص|لكل واحد|per person|each person"))f.BudgetBasis="person";
  else if(f.MinPrice!=null||f.MaxPrice!=null)if(Regex.IsMatch(q,"ميزاني|budget|كلنا|اجمالي|total|altogether|between us|للجلسه"))f.BudgetBasis="session";
  return f;
 }
 public static (bool Compare,bool Recommend,bool Results) Goals(string text){var q=N(text);return(AssistantKnowledgeService.IsComparison(text),Regex.IsMatch(q,@"انصح|تنصح|الانسب|الافضل|recommend|advise|best|suggest"),Regex.IsMatch(q,@"اعرض|ورجي|لاقيل|اعطيني.*(?:خيارات|نتائج)|\b(?:show|find|list|search)\b(?!\s+(?:me\s+)?how)|(?:available|suitable)\s+options"));}
 public static AssistantFilters Shared(string text,AssistantAction[] actions){
  var f=Parse(text);var clauses=actions.Where(a=>AssistantDecisionPolicy.Quoted(text,a.RequestQuote)).Select(a=>Parse(a.RequestQuote)).ToArray();
  var starts=actions.Where(a=>!string.IsNullOrEmpty(a.RequestQuote)).Select(a=>text.IndexOf(a.RequestQuote,StringComparison.Ordinal)).Where(i=>i>=0).ToArray();var prefix=Parse(starts.Length>0?text[..starts.Min()]:"");
  foreach(var name in new[]{"City","Date","After","MinPrice","MaxPrice","MinPlayers"}){var p=typeof(AssistantFilters).GetProperty(name)!;var count=clauses.Select(p.GetValue).Where(x=>x!=null).Distinct().Count();var bound=actions.Any(a=>a.Updates.Any(u=>u.Field.Equals(name,StringComparison.OrdinalIgnoreCase)));if(count>1||actions.Length>1&&bound&&count==0&&p.GetValue(prefix)==null)p.SetValue(f,null);}
  f.Kind=null;f.Search=null;f.Status=null;f.Direction=null;f.RecordId=null;f.Limit=null;return f;
 }
}
