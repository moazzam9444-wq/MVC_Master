using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;
public sealed record AssistantDecision(AssistantAction Action,AssistantFilters Filters,string[] Missing,string[] Rejected,Dictionary<string,AssistantPreference> Provenance);
// The sole routing/normalization boundary. Models propose; only validated read operations leave here.
public sealed class AssistantDecisionPolicy(AssistantKnowledgeService knowledge)
{
 static readonly JsonSerializerOptions Json=new(){PropertyNameCaseInsensitive=true};
 static AssistantFilters Copy(AssistantFilters f)=>JsonSerializer.Deserialize<AssistantFilters>(JsonSerializer.Serialize(f))!;
 public static bool Quoted(string text,string? quote)=>!string.IsNullOrWhiteSpace(quote)&&Regex.Replace(Q(text),@"\s+","").Contains(Regex.Replace(Q(quote),@"\s+",""),StringComparison.Ordinal);
 // Lower case and one alef form only, without typo correction, for matching fixed phrases.
 static string Plain(string s)=>s.ToLowerInvariant().Replace('أ','ا').Replace('إ','ا').Replace('آ','ا');
 static string Q(string s)=>AssistantKnowledgeService.Normalize(AssistantAiService.NormalizeNumbers(s));
 static readonly string[] Allowed=["city","excludeCity","search","minPrice","maxPrice","minPriceExclusive","maxPriceExclusive","format","date","after","exactTime","durationMinutes","status","direction","limit"];
 public static string? Kind(AssistantKnowledgeEntry? e)=>(e?.Entity??e?.Id) switch {"field" or "field-catalogue" or "booking"=>"fields","game"=>"games","teams" or "team"=>"teams","challenge"=>"challenges","tournament"=>"tournaments",_=>null};
 public IReadOnlyList<AssistantDecision> Decide(AssistantActionPlan plan,AssistantRequest input,AssistantConversationState state)
 {
  var raw=input.Message;var q=Q(raw);var requested=AssistantRequestConstraints.Goals(raw);var shared=AssistantRequestConstraints.Shared(raw,plan.Actions);
  var work=plan.Actions.ToList();
  // A preference for ongoing membership asks which feature fits, rather than
  // requesting a catalogue of teams or an organised competition.
  if(!requested.Results&&!requested.Compare&&Regex.IsMatch(q,"suit me|right for me|feature.*fits|تنصح|بناسبني|يناسبني")
     &&Regex.IsMatch(q,"regular|ongoing|long.term|دائم|منتظم|مستمر")&&Regex.IsMatch(q,"membership|belong|part of|عضويه|انضم")&&Regex.IsMatch(q,"group|team|players|فريق|مجموعه")){
   plan.Context="reset";plan.GoalQuote=AssistantPlanner.Redact(raw);
   work=[new(){Type=AssistantOperation.Recommend,Target="features",Goal=AssistantGoal.JoinTeamMembership,RequestQuote=raw,Topics=["join-team"]}];
  }
  // A compound question's explanation can name a different category from its
  // listing request. Bind the search to its explicit clause, including on model timeout.
  var listingMatch=Regex.Match(raw,@"(?:\bthen\s+|[,،;؛]\s*(?:then\s+)?|(?:ثم|بعدين|وبعدين)\s+)(?<clause>(?:show|find|list|search|اعرض(?:لي)?|ورجيني|لاقيل(?:ي)?)\s+.+)$",RegexOptions.IgnoreCase);
  var listingClause=listingMatch.Success?listingMatch.Groups["clause"].Value:raw;
  var listingKind=listingMatch.Success?AssistantRequestConstraints.Parse(listingClause).Kind:null;
  if(listingKind!=null)foreach(var action in work.Where(a=>a.Type==AssistantOperation.Search)){action.Kind=listingKind;action.RequestQuote=listingClause;}
  // "Show notifications/World Football/AI Tools" names a section, not one of
  // the supported catalogue tools. Keep its reviewed guidance instead of inventing a search.
  if(plan.Source=="policy"&&AssistantIntentPolicy.FeatureTopic(raw) is {} feature&&Kind(knowledge.Find(feature))==null&&work.All(a=>a.Type==AssistantOperation.Guide))requested=(false,false,false);
  if(plan.Source!="policy"&&AssistantKnowledgeService.IsOverview(raw)&&!requested.Compare&&!requested.Results)work=[new(){Type=AssistantOperation.Guide,RequestQuote=raw,Topics=["overview"]}];
  var explicitEdit=AssistantRequestConstraints.Parse(raw);
  if(plan.Source!="policy"&&state.Filters.Kind!=null&&explicitEdit.Kind==null&&!knowledge.IsGuidance(raw)&&ReferenceEquals(AssistantPlanner.ContextFor(new(){Message=raw,Context=state.Filters}),state.Filters)&&(explicitEdit.MinPrice!=null||explicitEdit.MaxPrice!=null||explicitEdit.City!=null||explicitEdit.Date!=null||explicitEdit.After!=null)){
   plan.Context="continue";work=[new(){Type=AssistantOperation.Search,Target="records",Kind=state.Filters.Kind,RequestQuote=raw}];
  }
  if(work.All(a=>a.Type is AssistantOperation.Outside or AssistantOperation.Greet or AssistantOperation.Private))requested=(false,false,false);
  if(requested.Compare&&!work.Any(a=>a.Type==AssistantOperation.Compare))work.Insert(0,new(){Type=AssistantOperation.Compare,RequestQuote=raw,Topics=knowledge.GuidanceTopics(raw).Select(e=>e.Id).ToArray()});
  if(requested.Recommend&&!work.Any(a=>a.Type==AssistantOperation.Recommend))work.Add(new(){Type=AssistantOperation.Recommend,RequestQuote=raw,Kind=shared.MinPlayers>=10?"fields":null});
  if(requested.Results&&!requested.Compare&&!requested.Recommend&&!knowledge.IsGuidance(raw)&&work.Count==1&&work[0].Type is AssistantOperation.Guide or AssistantOperation.Recommend){work[0].Type=AssistantOperation.Search;work[0].Target="records";work[0].Kind??=AssistantRequestConstraints.Parse(raw).Kind;work[0].RequestQuote=raw;}
  if(requested.Results&&!work.Any(a=>a.Type==AssistantOperation.Search||a.Type==AssistantOperation.Private))work.Add(new(){Type=AssistantOperation.Search,Target="records",RequestQuote=listingClause,Kind=listingKind??(shared.MinPlayers>=10?"fields":work.Select(a=>a.Kind).FirstOrDefault(k=>k!=null))});
  if(work.Count>4){work=work.Take(4).ToList();plan.Failure="action_limit_remaining_goals_need_clarification";}
  plan.Actions=work.ToArray();
  var retain=plan.Context=="continue"&&state.Intent is "search" or "recommend" or "clarify" or "guide";
  var original=retain?Copy(state.Filters):new();
  foreach(var prop in typeof(AssistantFilters).GetProperties().Where(p=>p.Name is not("Kind" or "RecordId" or "Status" or "Direction" or "Search" or "Limit"))){var value=prop.GetValue(shared);if(value!=null&&value is not false&&!(prop.Name=="DurationMinutes"&&!shared.DurationSpecified))prop.SetValue(original,value);}
  state.Turn++;if(!retain){state.Filters=new();state.Provenance.Clear();state.Goal=null;state.Previous=[];state.Selected=[];state.PendingRequest=null;state.PendingAttributes=[];}
  foreach(var key in state.Provenance.Keys.ToArray())state.Provenance[key]=state.Provenance[key] with {Origin="retained"};
  if(plan.GoalQuote!=null&&Quoted(raw,plan.GoalQuote)&&plan.GoalQuote.Length<=240)state.Goal=AssistantPlanner.Redact(plan.GoalQuote);
  // Retain a consistent, quote-supported goal when plan review changes unrelated action flags.
  if(state.Goal==null&&Quoted(raw,plan.OriginalGoalQuote)&&plan.OriginalGoalQuote!.Length<=240)state.Goal=AssistantPlanner.Redact(plan.OriginalGoalQuote);
  foreach(var a in plan.Actions.Where(a=>a.Type==AssistantOperation.Recommend)){
   var originalAction=plan.Proposed?.FirstOrDefault(p=>p.Type==AssistantOperation.Recommend&&p.Goal!=AssistantGoal.None&&Quoted(raw,p.RequestQuote));
   if(originalAction!=null&&Quoted(raw,plan.OriginalGoalQuote))a.Goal=originalAction.Goal;
  }
  var merged=new List<AssistantAction>();foreach(var a in plan.Actions.Take(4)){
   if(a.Type is AssistantOperation.Guide or AssistantOperation.Compare&&merged.LastOrDefault()?.Type==a.Type){var previous=merged[^1];previous.Topics=previous.Topics.Concat(a.Topics).Distinct().ToArray();previous.RequestQuote=raw;}
   else merged.Add(a);
  }
  plan.Actions=merged.ToArray();
  var priorProvenance=new Dictionary<string,AssistantPreference>(state.Provenance);
  foreach(var p in typeof(AssistantFilters).GetProperties()){var v=p.GetValue(shared);if(v!=null&&v is not false&&p.Name is not("Kind" or "RecordId" or "Search" or "Status" or "Direction" or "Limit"))priorProvenance[char.ToLowerInvariant(p.Name[0])+p.Name[1..]]=new(Convert.ToString(v,CultureInfo.InvariantCulture),"shared",state.Turn,"request");}
  var decisions=new List<AssistantDecision>();
  foreach(var action in plan.Actions.Take(4))
  {
   var explicitFilters=AssistantRequestConstraints.Parse(plan.Actions.Length==1?raw:Quoted(raw,action.RequestQuote)?action.RequestQuote:"");
   // Explicit listing speech acts are tool contracts, not feature explanations. Validate the
   // quoted action clause, so a comparison elsewhere in a compound turn cannot mask a search.
   var clause=plan.Actions.Length==1?raw:action.RequestQuote;
   var listing=Regex.IsMatch(Q(clause).Trim(),@"^(?:(?:please|can you|could you|would you|then|now|طيب|طب|ممكن|لو سمحت)\s+)*(?:show\b|list\b|find\b|search\b|اعرض|ابحث|دور|ورجيني|لاقيل|اعطيني)");
   if(listing&&explicitFilters.Kind!=null&&!knowledge.IsGuidance(clause)&&!AssistantKnowledgeService.IsComparison(clause)){
    action.Type=AssistantOperation.Search;action.Target="records";action.Kind=explicitFilters.Kind;action.Goal=AssistantGoal.None;action.Topics=[];
   }
   // "What do you suggest?" with no type and no city: ask, instead of keeping a type the model guessed.
   if(action.Type is AssistantOperation.Search or AssistantOperation.Recommend&&original.Kind==null&&explicitFilters.Kind==null&&explicitFilters.City==null&&Regex.IsMatch(Q(clause),"تقترح|اقترح|تنصح|انصح|suggest|recommend"))action.Kind=null;
   var provenance=new Dictionary<string,AssistantPreference>(priorProvenance);var f=Copy(original);f.RecordId=null;var rejected=new List<string>();var accepted=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
   // "I'm new and don't know anyone, I want to play without organising a game. What do you suggest?"
   // is a request for advice about joining others, not a pitch search.
   if(!requested.Results&&(explicitFilters.Kind is null or "games" || explicitFilters.Kind=="teams"&&Regex.IsMatch(Plain(raw),"ما عندي فريق|بدون فريق"))&&Regex.IsMatch(Plain(raw),"تنصح|تقترح|اقترح|انصح|suggest|recommend|advise|كيف.{0,20}استفيد")&&Regex.IsMatch(Plain(raw),@"ما بعرف حدا|ما بعرف حد|ما بعرف ناس|لا بعرف ناس|اتعرف على ناس|اتعرف ع ناس|بدون ما (?:انظم|نظم)|don'?t know anyone|meet (?:new )?people|without organi[sz]ing"))
   {action.Type=AssistantOperation.Recommend;action.Target="features";action.Kind=null;action.Goal=AssistantGoal.PlayWithExistingPlayers;action.Topics=["game"];action.Missing=[];state.Goal??=AssistantPlanner.Redact(raw);}
   if((action.Type==AssistantOperation.Guide||!requested.Results&&action.Type is AssistantOperation.Recommend or AssistantOperation.Search)&&AssistantKnowledgeService.IsComparison(plan.Actions.Length==1?raw:action.RequestQuote)&&knowledge.GuidanceTopics(raw,action.Topics).Count>=2)action.Type=AssistantOperation.Compare;
   if(action.Type==AssistantOperation.Recommend&&shared.MinPlayers!=null&&(requested.Results||requested.Compare)){action.Target="records";action.Kind=shared.MinPlayers>=10&&!AssistantRequestConstraints.Avoids("fields",raw)?"fields":action.Kind??"games";}
   if(action.Type==AssistantOperation.Search&&requested.Recommend&&shared.MinPlayers>=10&&!AssistantRequestConstraints.Avoids("fields",raw))action.Kind="fields";
   if(action.Type==AssistantOperation.Recommend&&state.Goal!=null&&action.Target=="features"){
    var topic=action.Goal switch{AssistantGoal.PlayWithExistingPlayers=>"game",AssistantGoal.JoinTeamMembership=>"join-team",AssistantGoal.ReserveField=>"field-catalogue",AssistantGoal.OrganizeGame=>"create-game",AssistantGoal.CompeteInTournament=>"tournament",AssistantGoal.InviteOpponent=>"challenge",_=>null};
    if(topic!=null)action.Topics=[topic];
   }
   action.Topics=action.Topics.Where(t=>knowledge.Find(t)!=null).Distinct().Take(35).ToArray();
   // Contradictory missing-kind flags cannot defeat a specific goal with a supported feature.
   if(action.Type==AssistantOperation.Clarify&&plan.GoalQuote!=null&&action.Topics.Any(t=>Kind(knowledge.Find(t))!=null))action.Type=AssistantOperation.Recommend;
   if(action.Type is AssistantOperation.Guide or AssistantOperation.Compare)
   {
    var covered=knowledge.GuidanceTopics(raw,action.Topics);
    if(AssistantKnowledgeService.IsOverview(raw))action.Topics=covered.Select(e=>e.Id).ToArray();
    else if(covered.Count>0&&plan.Source!="policy"){
     var selected=action.Topics.Select(knowledge.Find).Where(e=>e!=null&&covered.Any(c=>c.Href==e.Href)).Select(e=>e!).ToList();
     foreach(var e in covered)if(!selected.Any(s=>s.Href==e.Href))selected.Add(e);
     action.Topics=selected.Select(e=>e.Id).Distinct().ToArray();
    }
    if(action.Topics.Length==0){action.Type=AssistantOperation.Clarify;action.Missing=["kind"];}
   }
   if(action.Type==AssistantOperation.Recommend&&action.Topics.Length==0&&action.Kind==null){action.Type=AssistantOperation.Clarify;action.Missing=["kind"];}
   if(action.Type==AssistantOperation.Recommend)action.Kind??=action.Topics.Select(t=>Kind(knowledge.Find(t))).FirstOrDefault(k=>k!=null);
   if(action.Type is AssistantOperation.Search or AssistantOperation.Recommend or AssistantOperation.Clarify)
   {
    action.Kind??=retain?original.Kind:null;f.Kind=action.Kind;
    if(original.Kind!=null&&f.Kind!=original.Kind){f.Search=null;f.Status=null;f.Direction=null;f.Format=null;f.Limit=null;f.ExactTime=false;}
    foreach(var edit in action.Updates)
    {
     if(!Allowed.Contains(edit.Field)||edit.Op is not("SET" or "REPLACE" or "KEEP" or "CLEAR")){rejected.Add(edit.Field+":not_allowed");continue;}
     if(edit.Op=="KEEP")continue;
     var evidence=edit.Evidence;
     if(string.IsNullOrWhiteSpace(evidence)||!Quoted(raw,evidence)||!Grounded(edit,q,raw)||edit.Op=="CLEAR"&&!Removal(edit.Field,q)){rejected.Add(edit.Field+":unsubstantiated");continue;}
     var parsed=AssistantAiService.RegexInterpret(evidence,new());
     var prop=typeof(AssistantFilters).GetProperty(edit.Field,System.Reflection.BindingFlags.Public|System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.IgnoreCase)!;
     var expected=prop.GetValue(parsed);var candidate=Copy(f);
     if(!Set(candidate,edit)||!Validator.TryValidateObject(candidate,new(candidate),[],true)){rejected.Add(edit.Field+":invalid");continue;}
     if(edit.Op!="CLEAR"&&edit.Field is "city" or "excludeCity" or "date" or "after" or "minPrice" or "maxPrice")
     {
      if(expected==null||!Equals(expected,prop.GetValue(candidate))){rejected.Add(edit.Field+":evidence_mismatch");continue;}
     }
     f=candidate;accepted.Add(edit.Field);provenance[edit.Field]=new(edit.Value,edit.Op=="CLEAR"?"cleared":"stated",state.Turn,action.Type.ToString());
    }
    // Shared explicit constraints repair omissions, but never collapse different per-action cities/budgets.
    foreach(var name in new[]{"City","ExcludeCity","Date","After","MinPrice","MaxPrice","Format","Limit","Status","Direction","BudgetBasis","MinPlayers"})
    {
     var prop=typeof(AssistantFilters).GetProperty(name)!;var value=prop.GetValue(explicitFilters);
     if(name=="Status"&&f.Kind is not("tournaments" or "challenges"))continue;
     if(name=="Direction"&&f.Kind!="challenges")continue;
     if(name=="Format"&&!Regex.IsMatch(q,"خماسي|سداسي|سباعي|[5-7]\\s*(?:v|vs|ضد|علي|على)"))continue;
     if(value==null||accepted.Contains(name))continue;
     
     prop.SetValue(f,value);accepted.Add(name);provenance[char.ToLowerInvariant(name[0])+name[1..]]=new(Convert.ToString(value,System.Globalization.CultureInfo.InvariantCulture),"stated",state.Turn,action.Type.ToString());
    }
    if(explicitFilters.After!=null)f.ExactTime=explicitFilters.ExactTime;
    // Comparator semantics are verified on each action's explicit price evidence, independently.
    var priceEvidence=action.Updates.Where(u=>u.Field is "minPrice" or "maxPrice").Select(u=>u.Evidence).Where(e=>!string.IsNullOrWhiteSpace(e)&&Quoted(raw,e!)).Distinct().ToArray();
    void Prices(string text){var price=new AssistantFilters();AssistantAiService.ApplyPriceComparison(text,price);if(price.MinPrice!=null){f.MinPrice=price.MinPrice;f.MinPriceExclusive=price.MinPriceExclusive;}if(price.MaxPrice!=null){f.MaxPrice=price.MaxPrice;f.MaxPriceExclusive=price.MaxPriceExclusive;}}
    foreach(var evidence in priceEvidence)Prices(evidence!);
    Prices(plan.Actions.Length==1?raw:action.RequestQuote);
    if(Removal("minPrice",q)||Removal("maxPrice",q)){f.MinPrice=null;f.MaxPrice=null;f.MinPriceExclusive=false;f.MaxPriceExclusive=false;}
    var duration=Regex.Match(Q(plan.Actions.Length==1?raw:action.RequestQuote),@"(?<n>\d+)\s*(?<unit>hours?|minutes?|mins?\b|ساعه|ساعات|دقيقه)");
    int? requestedMinutes=Regex.IsMatch(q,"ساعتين")?120:duration.Success?int.Parse(duration.Groups["n"].Value,CultureInfo.InvariantCulture)*(Regex.IsMatch(duration.Groups["unit"].Value,"hour|ساع")?60:1):null;
    if(requestedMinutes is 60 or 120)f.DurationMinutes=requestedMinutes.Value;else if(requestedMinutes!=null)rejected.Add("durationMinutes:invalid");
    if(Removal("city",q)){f.City=null;f.ExcludeCity=null;}
    if(Removal("date",q))f.Date=null;if(Removal("after",q)){f.After=null;f.ExactTime=false;}
    if((explicitFilters.MinPlayers??shared.MinPlayers) is int count){f.MinPlayers=count;provenance["minPlayers"]=new(count.ToString(),"shared",state.Turn,action.Type.ToString());}
    else if(action.Players!=null)rejected.Add("players:unsubstantiated");
    if(explicitFilters.DurationSpecified){f.DurationMinutes=explicitFilters.DurationMinutes;f.DurationSpecified=true;}
    if(action.Type==AssistantOperation.Recommend&&explicitFilters.Kind==action.Kind&&(f.MinPlayers!=null||explicitFilters.MinPrice!=null||explicitFilters.MaxPrice!=null||explicitFilters.After!=null||explicitFilters.Format!=null))action.Target="records";
    if(explicitFilters.Limit==1&&Regex.IsMatch(q,"ارخص|cheapest|lowest.price"))action.Selection="cheapest";
    if(action.Selection=="cheapest"&&!Regex.IsMatch(Q(clause),"ارخص|cheapest|lowest.price"))action.Selection="none";
    if(action.Selection=="cheapest")f.Limit??=1;
    if(f.Kind is not("fields" or "games"))f.DurationMinutes=60;
    if(f.Kind=="fields")f.Status=null;
    if(f.Kind!="challenges")f.Direction=null;
   }
   else f=new();
   var hasSearchLocation=f.City!=null || input.Location!=null && f.Kind is ("fields" or "games" or "tournaments");
   var missing=new List<string>();
   if(f.BudgetBasis=="person"&&f.MinPlayers==null)missing.Add("group");
   var records=action.Type==AssistantOperation.Search||action.Type==AssistantOperation.Recommend&&action.Target=="records";
   // "under/over/more than" are a price only when an amount follows ("membership over signing up" is not).
   var priceRequested=Regex.IsMatch(Q(clause),@"ميزاني|\bbudget\b|(?:\bunder\b|\bbelow\b|\bover\b|\babove\b|less than|more than|اقل من|اكثر من)(?=\s+(?:\S+\s+){0,2}?(?:\d|jod\b|jd\b|dinars?\b|دينار|دنانير))");
   if(records&&priceRequested&&!Removal("maxPrice",q)&&!Removal("minPrice",q)&&(f.MinPrice==null&&f.MaxPrice==null||Regex.IsMatch(Q(clause),@"\b(?:hundred|thousand|million)\b|الف|مئه|مائه|مليون")))missing.Add("budget");
   if(records&&plan.Source=="fallback"&&f.Kind is "fields" or "games" or "teams" or "tournaments"&&!hasSearchLocation&&!Removal("city",q)&&!Regex.IsMatch(q,"ببلاش|بلاش|مجان|\\bfree\\b|ويكند|ويك اند|الويك|نهايه الاسبوع|اخر الاسبوع|weekend"))missing.Add("location");
   if((action.Type==AssistantOperation.Search||action.Type==AssistantOperation.Recommend&&action.Target=="records")&&rejected.Any(r=>r.Contains(":invalid")||r.Contains(":evidence_mismatch")&&!accepted.Contains(r.Split(':')[0])))missing.Add("constraints");
   if(action.Type==AssistantOperation.Search&&f.Kind=="teams"&&(f.MinPrice!=null||f.MaxPrice!=null||f.After!=null||f.Date!=null||f.MinPlayers!=null))missing.Add("unsupportedTeamConstraints");
   if(action.Type==AssistantOperation.Search&&f.Kind==null){missing.Add("kind");if(!hasSearchLocation)missing.Add("location");}
   if(action.Type==AssistantOperation.Clarify){if(f.Kind==null)missing.Add("kind");if(!hasSearchLocation)missing.Add("location");}
   // Essential fields come from tool preconditions, never an untrusted model missing array.
   if(action.Type==AssistantOperation.Clarify&&!hasSearchLocation)missing.Add("location");
   if((action.Type==AssistantOperation.Search||action.Type==AssistantOperation.Recommend&&action.Target=="records")&&f.After!=null&&f.Date==null)missing.Add("date");
   if(f.MinPrice>f.MaxPrice||f.MinPrice==f.MaxPrice&&f.MinPrice!=null&&(f.MinPriceExclusive||f.MaxPriceExclusive))missing.Add("price");
   if(f.Date<DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime)&&f.Status is not("all" or "completed"))missing.Add("futureDate");
   if(!Validator.TryValidateObject(f,new(f),[],true)){missing.Add("constraints");f=new(){Kind=f.Kind,City=f.City,Date=f.Date};}
   if(action.Type==AssistantOperation.Clarify&&missing.Count==0&&f.Kind!=null)action.Type=AssistantOperation.Search;
   foreach(var prop in typeof(AssistantFilters).GetProperties().Where(p=>p.Name!="RecordId")){
    var key=char.ToLowerInvariant(prop.Name[0])+prop.Name[1..];var value=prop.GetValue(f);var old=prop.GetValue(original);
    if(value==null){if(old!=null)provenance[key]=new(null,"cleared",state.Turn,action.Type.ToString());else provenance.Remove(key);continue;}
    if(!Equals(value,old)||!provenance.ContainsKey(key))provenance[key]=new(Convert.ToString(value,CultureInfo.InvariantCulture),prop.Name=="Kind"&&action.Type==AssistantOperation.Recommend?"kb-derived":"stated",state.Turn,action.Type.ToString());
   }
   if(decisions.Any(d=>d.Action.Type==action.Type&&d.Action.Selection==action.Selection&&d.Action.Attributes.SequenceEqual(action.Attributes)&&JsonSerializer.Serialize(d.Filters)==JsonSerializer.Serialize(f)))continue;
   decisions.Add(new(action,f,missing.Distinct().ToArray(),rejected.ToArray(),provenance));
   // Later actions in this turn inherit only preferences, never entities or another action's status.
   if(action.Type==AssistantOperation.Recommend){original=Copy(f);priorProvenance=provenance;original.Status=null;original.Direction=null;original.Limit=null;}
  }
  return decisions;
 }
    static bool Grounded(FilterChange edit,string q,string raw)
    {
        if(edit.Op=="KEEP")return true;
        if(edit.Op=="CLEAR")return true; // Explicit removal is checked separately by the reducer.
        return edit.Field switch
        {
            "search"=>edit.Value!=null&&edit.Value.Trim().Length>=3&&q.Contains(Q(edit.Value))&&!Regex.IsMatch(Q(edit.Value),@"^\d|مسا|صباح|tomorrow|today|pm|am")&&Regex.IsMatch(q,"اسمه|اسمها|called|named|\"|«"),
            "status"=>Regex.IsMatch(q,"مفتوح|متاح|ممتل|مكتمل|مغلق|جاري|قادمه|انته|معلق|بانتظار|لسه|رديت|مقبول|مرفوض|وافقت|رفضت|ملغي|منتهي|كل الحالات|open|available|full|closed|ongoing|completed|pending|unanswered|accepted|rejected|declined|cancelled|expired|eligible|all statuses|all states"),
            "direction"=>Regex.IsMatch(q,"واصل|وارد|مستلم|مرسل|بعت|صادر|ارسلت|incoming|outgoing|sent|received|both directions"),
            "durationMinutes"=>Regex.IsMatch(q,"مده|لمده|لساعه|ساعتين|دقيقه|hours?|minutes?|duration"),
            "limit"=>Regex.IsMatch(q,@"(?:اول|فقط|بس|first|only|top)\s*\d"),
            "format"=>Regex.IsMatch(q,"خماسي|سداسي|سباعي|[5-7]|خمسه|سته|سبعه|five|six|seven"),
            "date"=>Regex.IsMatch(q,@"بكرا|بكره|غد|اليوم|بعد|الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت|tomorrow|today|next|sunday|monday|tuesday|wednesday|thursday|friday|saturday|\d{4}-\d{2}-\d{2}"),
            "after" or "exactTime"=>Regex.IsMatch(q,"الساعه|مسا|مساء|صباح|صبح|ليل|at |am|pm|[0-9]:[0-9]"),
            "city" or "excludeCity"=>Regex.IsMatch(q,"عمان|اربد|زرقا|سلط|بلقا|عقبه|جرش|عجلون|مادبا|كرك|طفيله|معان|مفرق|amman|irbid|zarqa|balqa|aqaba|jerash|ajloun|madaba|karak|tafilah|maan|mafraq"),
            _=>true
        };
    }
    static bool Removal(string field,string q)
    {
        var target=field switch
        {
            "city" or "excludeCity"=>"مدينه|مكان|city|cities|location",
            "minPrice" or "maxPrice" or "minPriceExclusive" or "maxPriceExclusive"=>"سعر|ميزاني|price|budget",
            "date"=>"تاريخ|يوم|موعد|date|day",
            "after" or "exactTime"=>"وقت|ساعه|موعد|time|hour",
            "format"=>"عدد|حجم|نوع الملعب|format|players|size",
            "status"=>"حاله|حالات|status|states",
            "direction"=>"اتجاه|direction",
            "search"=>"اسم|name",
            "limit"=>"حد النتائج|limit",
            _=>"(?!)"
        };
        return Regex.IsMatch(q,$"(?:بدون|شيل|الغي|الغاء|كل|اي|remove|clear|any|no|all)\\s+(?:(?:شرط|قيد|فلتر|filter|the)\\s+)?(?:ال)?(?:{target})|(?:{target})\\s+(?:بدون قيد|any|unrestricted)");
    }
    static bool Set(AssistantFilters filters,FilterChange change)
    {
        var prop=typeof(AssistantFilters).GetProperty(change.Field,System.Reflection.BindingFlags.Public|System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.IgnoreCase);
        if(prop==null||change.Field.Equals("recordId",StringComparison.OrdinalIgnoreCase))return false;
        try{object? value=change.Op=="CLEAR"?prop.PropertyType==typeof(int)?60:prop.PropertyType==typeof(bool)?false:null:prop.PropertyType==typeof(string)?change.Value:Nullable.GetUnderlyingType(prop.PropertyType)==typeof(DateOnly)?DateOnly.ParseExact(change.Value!,"yyyy-MM-dd",CultureInfo.InvariantCulture):JsonSerializer.Deserialize(change.Value??"null",prop.PropertyType,Json);prop.SetValue(filters,value);return true;}
        catch(FormatException){return false;}
        catch(Exception e)when(e is JsonException or ArgumentException or System.Reflection.TargetException){return false;}
    }
}
