using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.ViewModels;

namespace KicksMvc.Services.Assistant;

// One reducer owns conversation state. A clarification is a suspension, never a reset.
public sealed class AssistantConversationService(AssistantTurnPlanner planner,AssistantConversationStore store,AssistantPlanner fallback,
    AssistantOrchestrator tools,AssistantWebsiteReadService website,AssistantDiscoveryService discovery,AssistantKnowledgeService knowledge,AssistantDecisionPolicy? policy=null,AssistantGroundedWriter? writer=null,AssistantHybridRetrieval? retrieval=null,ILogger<AssistantConversationService>? logger=null)
{
    static readonly JsonSerializerOptions Json=new(){PropertyNameCaseInsensitive=true};
    // The common "how do I…" questions, matched by their verb and subject before the looser retrieval score.
    static string? HowToTopic(string message)
    {
        bool Has(string pattern)=>Regex.IsMatch(message,pattern,RegexOptions.IgnoreCase);
        if(Has("tournament|بطول|cup")&&Has("draw|bracket|advance|قرعة|قرعه|خلط|الفائز|الفايز"))return "draw";
        if(Has("(?:انشئ|أنشئ|انشأ|أنشأ|انشاء|إنشاء|اعمل|أعمل|اسوي|أسوي|اسس|أسس|create|make|start|set up).{0,20}(?:فريق|team)"))return "teams";
        if(Has("(?:انضم|أنضم|join).{0,20}(?:فريق|team)"))return "join-team";
        if(Has("(?:اضيف|أضيف|اضافه|إضافة|انشر|أنشر|اعرض|أعرض|add|list|publish).{0,20}(?:ملعب|pitch|field|venue)"))return "owner-fields";
        if(Has("(?:اسجل|أسجل|سجل|تسجيل|اشترك|أشترك|register|sign up|enter).{0,25}(?:بطول|tournament|cup)"))return "register-tournament";
        if(Has("(?:انشئ|أنشئ|انشاء|إنشاء|اعمل|أعمل|نظم|create|organi[sz]e|host).{0,20}(?:بطول|tournament|cup)"))return "create-tournament";
        if(Has("(?:انشئ|أنشئ|انشاء|إنشاء|اعمل|أعمل|create|host|organi[sz]e).{0,20}(?:مباراه|مباراة|game|match)"))return "create-game";
        if(Has("(?:انضم|أنضم|join).{0,20}(?:مباراه|مباراة|game|match)"))return "game";
        return null;
    }

    static AssistantFilters Clone(AssistantFilters value)=>JsonSerializer.Deserialize<AssistantFilters>(JsonSerializer.Serialize(value))!;
    static string Q(string value)=>AssistantKnowledgeService.Normalize(AssistantAiService.NormalizeNumbers(value));
    public async Task<AssistantReply> Reply(AssistantRequest request,ClaimsPrincipal user,CancellationToken ct)
    {
        var timer=System.Diagnostics.Stopwatch.StartNew();using var deadline=CancellationTokenSource.CreateLinkedTokenSource(ct);deadline.CancelAfter(TimeSpan.FromSeconds(40));ct=deadline.Token;var actor=user.Identity?.IsAuthenticated==true?user.FindFirstValue(ClaimTypes.NameIdentifier)??"guest":"guest";
        var state=store.Read(request.ConversationToken,actor);var ar=Regex.IsMatch(request.Message,@"[\u0600-\u06ff]");string T(string en,string arabic)=>ar?arabic:en;
        // A fixed read-only capability set plus service authorization is the security boundary.
        var local=fallback.Local(new(){Message=request.Message});var refused=local.Intent=="refuse";
        // Greetings and clearly unrelated questions are answered by fixed, polite replies without asking the model.
        var featureTopic=AssistantIntentPolicy.FeatureTopic(request.Message);
        if(Regex.IsMatch(request.Message,"challenge|تحدي|تحديات",RegexOptions.IgnoreCase)&&Regex.IsMatch(request.Message,"pay|cost|fee|دفع|تكلف|رسوم",RegexOptions.IgnoreCase))featureTopic="challenge";
        var smallTalk=!refused&&featureTopic==null&&AssistantSmallTalk.IsSmallTalk(request.Message);var footballReply=!refused&&!smallTalk&&featureTopic==null?AssistantFootball.SiteFact(request.Message)??AssistantFootball.Answer(request.Message):null;
        if(!refused&&!smallTalk&&footballReply==null&&AssistantSmallTalk.IsGibberish(request.Message))footballReply=Regex.IsMatch(request.Message,"[\u0600-\u06FF]")?"ما فهمت قصدك. ممكن توضّح سؤالك؟\nمثلاً: «بدي ملعب بعمان» أو «شو هو التسلل؟»":"I didn't catch that. Could you rephrase your question?\nFor example: \"a pitch in Amman\" or \"what is offside?\"";
        if(!refused&&!smallTalk&&footballReply==null&&Regex.IsMatch(request.Message,@"ملعب|ملاعب|مباراه|مباراة|مباريات|بطول|فريق|فرق|احجز|\bpitch|\bfield|\bgame|\bmatch|\bteam|tournament|\bbook",RegexOptions.IgnoreCase))
        {
            var arabicAsk=Regex.IsMatch(request.Message,"[\u0600-\u06FF]");
            // Availability comes from the live catalogue, never a fixed list of empty cities.
            if(footballReply==null&&request.Location==null&&Regex.IsMatch(request.Message,@"قريب|قريبه|قريبة|اقرب|أقرب|حولي|جنبي|near me|nearby|nearest|close to me|closest",RegexOptions.IgnoreCase))
                footballReply=arabicAsk?"حتى ألاقيلك أقرب الملاعب، اضغط زر «قريب مني» تحت خانة الكتابة واسمح للمتصفح يعرف موقعك.\nبنستعمل موقعك للبحث بس، وما بنحفظه.":"To find the nearest pitches, tap \"Near me\" under the message box and allow your browser to share your location.\nYour location is only used for this search and isn't saved.";
        }
        // "How much is the Capital Cup?" names one tournament: answer with its own fee instead of listing every tournament.
        var askFee=Regex.IsMatch(request.Message,"رسوم|رسم|اشتراك|سعر|بكم|(?:^|\\s)كم(?:\\s|$)|\\bfee|\\bcost|\\bprice|entry|how much",RegexOptions.IgnoreCase);var askWhen=Regex.IsMatch(request.Message,"متى|امتى|إمتى|ايمتى|بتبلش|بتبلّش|بتبدا|بتبدأ|موعد|تاريخ|\\bwhen\\b|\\bstart|\\bbegin|\\bdate\\b",RegexOptions.IgnoreCase);var askAbout=Regex.IsMatch(request.Message,"احكيلي عن|احكي عن|شو هي|شو هو|معلومات|تفاصيل|tell me about|what is|what's|details|info",RegexOptions.IgnoreCase);
        if(!refused&&!smallTalk&&footballReply==null&&(askFee||askWhen||askAbout)&&Regex.IsMatch(request.Message,"كاس|كأس|درع|دوري|بطول|\\bcup\\b|league|shield|tournament",RegexOptions.IgnoreCase))
        {
            var english=AssistantCupNames.ToArabic(request.Message);var said=AssistantSmallTalk.Normalize(request.Message+" "+english.Arabic);
            var cups=await website.Tournaments(new AssistantFilters{Kind="tournaments",Status="all"},null,ct,size:100);
            var cup=cups.Items.Select(t=>(Item:t,Base:AssistantSmallTalk.Normalize(t.Name.Split('—')[0]).Trim())).Where(t=>t.Base.Length>=4&&said.Contains(t.Base)).OrderByDescending(t=>t.Base.Length).Select(t=>t.Item).FirstOrDefault();
            if(cup!=null)
            {
                var arabicAsk=Regex.IsMatch(request.Message,"[\\u0600-\\u06FF]");var name=arabicAsk||english.English==null?cup.Name.Split('—')[0].Trim():"the "+english.English;var venueParts=cup.Area.Split('|');var venue=(arabicAsk||venueParts.Length<2?venueParts[0]:venueParts[1]).Trim();var when=cup.StartsAt?.ToOffset(TimeSpan.FromHours(3)).ToString("d MMMM yyyy",System.Globalization.CultureInfo.GetCultureInfo(arabicAsk?"ar-JO":"en-GB"));
                var feeLine=arabicAsk?(cup.Price==0?$"التسجيل ب{name} مجاني.":$"رسوم التسجيل ب{name} {cup.Price:0.##} دينار للفريق."):(cup.Price==0?$"Registration for {name} is free.":$"Registration for {name} is {cup.Price:0.##} JOD per team.");
                var whenLine=when==null?null:arabicAsk?(askWhen&&!askFee?$"{name} بتبلّش {when} في {venue}.":$"البطولة بتبلّش {when} في {venue}."):(askWhen&&!askFee?$"{char.ToUpper(name[0])+name[1..]} starts on {when} at {venue}.":$"It starts on {when} at {venue}.");
                var lines=askWhen&&!askFee&&whenLine!=null?new[]{whenLine,feeLine}:new[]{feeLine,whenLine};
                footballReply=string.Join("\n",lines.Where(l=>l!=null))+(arabicAsk?"\nالتفاصيل والتسجيل من صفحة البطولة.":"\nSee the tournament page for details and registration.");
            }
        }
        // Questions about the user's own records, and about cancelling a booking, are routed by fixed rules: the model sent them to search.
        var howTo=Regex.IsMatch(request.Message.Trim(),@"^(?:كيف|how\b)",RegexOptions.IgnoreCase)&&!Regex.IsMatch(request.Message,@"how much|how many|\bcost|\bprice|\bfee|\bcheap|(?:^|\s)كم(?:\s|$)|سعر|اسعار|أسعار|بكم|تكلف|رخيص|غالي",RegexOptions.IgnoreCase);
        var ownRecords=!refused&&!smallTalk&&footballReply==null&&featureTopic==null&&local.Intent=="private"&&!howTo;
        var cancelGuide=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&(AssistantIntentPolicy.Topic(AssistantKnowledgeService.Normalize(request.Message))=="cancel-booking"||Regex.IsMatch(request.Message,"cancel(?!led)|(?<!م)لغي|الغاء|إلغاء|ألغي",RegexOptions.IgnoreCase)&&Regex.IsMatch(request.Message,"booking|reservation|حجز",RegexOptions.IgnoreCase));
        var ruleTopic=!refused&&featureTopic!=null?featureTopic:cancelGuide?"cancel-booking":!refused&&!smallTalk&&footballReply==null&&!ownRecords&&howTo?(HowToTopic(request.Message)??(AssistantIntentPolicy.Topic(AssistantKnowledgeService.Normalize(request.Message))=="booking"?"booking":knowledge.Retrieve(request.Message,1).Where(h=>h.Score>=3).Select(h=>h.Entry.Id).FirstOrDefault())):null;
        var priceSearch=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&ruleTopic==null&&local.Intent=="search"&&Regex.IsMatch(request.Message,@"ببلاش|بلاش|مجان|\bfree\b|ويكند|ويك اند|الويك|نهاية الاسبوع|نهاية الأسبوع|اخر الاسبوع|آخر الأسبوع|weekend|how much|\bcost|\bprice|\bcheap|(?:^|\s)كم(?:\s|$)|سعر|اسعار|أسعار|بكم|تكلف|رخيص",RegexOptions.IgnoreCase);
        var offTopic=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&ruleTopic==null&&AssistantSmallTalk.IsOutsideScope(request.Message);
        // A short, plain search that names what and where ("بدي ملعب بعمان") is parsed by the fixed rules: the model adds 10–20 seconds and nothing more.
        var simpleSearch=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&ruleTopic==null&&state.PendingRequest==null&&local.Intent=="search"&&local.Filters.City!=null&&local.Filters.Kind is "fields" or "games" or "tournaments"&&request.Message.Trim().Length<=90
            &&!Regex.IsMatch(request.Message,@"(?:^|\s)(?:او|أو|or|and|vs|مش|غير|بدل|except|not|without|بدون)(?:\s|$)|مقارن|compare|افضل|أفضل|احسن|أحسن|best|recommend|انصح|نصيح|ميزاني|budget|شخص|people|اشخاص|أشخاص|شباب",RegexOptions.IgnoreCase)
            // A time, a number or a player count is fine without the model once the local parser has read it.
            &&(!Regex.IsMatch(request.Message,@"ساع|بكرا|بكره|اليوم|today|tomorrow|الليل|المسا|night|evening|يوم|\bday",RegexOptions.IgnoreCase)||local.Filters.Date!=null||local.Filters.After!=null)
            &&(!Regex.IsMatch(request.Message,@"\d|[٠-٩]")||local.Filters.MaxPrice!=null||local.Filters.MinPrice!=null||local.Filters.Date!=null||local.Filters.After!=null||local.Filters.MinPlayers!=null)
            &&(!Regex.IsMatch(request.Message,@"لاعب|players",RegexOptions.IgnoreCase)||local.Filters.MinPlayers!=null);
        // Right after advice ("أنا جديد بإربد… شو بتنصحني؟"), "شو في متاح بإربد؟" searches with the advice's city and budget by fixed rules: waiting on the model here timed out and lost them.
        var followUp=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&ruleTopic==null&&state.Goal!=null&&state.Filters.Kind!=null&&request.Message.Trim().Length<=90
            &&Regex.IsMatch(request.Message,@"متاح|متوفر|في شي|في اشي|في إشي|شو في|ايش في|إيش في|اشارك|أشارك|انضم|أنضم|available|what's on|anything|show me|options",RegexOptions.IgnoreCase)
            &&!Regex.IsMatch(request.Message,@"بحث جديد|من جديد|new search|start over|reset|بدل|instead|without|بدون|(?:^|\s)(?:or|او|أو|not|مش|غير)(?:\s|$)",RegexOptions.IgnoreCase)
            &&(local.Filters.City==null||local.Filters.City==state.Filters.City);
        var teamList=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&ruleTopic==null&&local.Filters.City==null&&Regex.IsMatch(request.Message,@"(?:شو|ايش|إيش|وين|مين|اعرض|اعرضلي|عرض|ورجيني|فرجيني|شوفني|show|list|which|what|see)\s.{0,20}(?:الفرق|فرق|الفرقة|\bteams\b)",RegexOptions.IgnoreCase)&&!Regex.IsMatch(request.Message,@"(?:ال)?فرق بين|difference|فريقي|my team|كيف|\bhow\b",RegexOptions.IgnoreCase);
        var goals=AssistantRequestConstraints.Goals(request.Message);
        var overviewGuide=AssistantKnowledgeService.IsOverview(request.Message)&&!AssistantKnowledgeService.IsComparison(request.Message);
        var comparisonTopics=AssistantKnowledgeService.IsComparison(request.Message)?knowledge.GuidanceTopics(request.Message):[];
        var reviewedGuide=!refused&&!smallTalk&&footballReply==null&&!ownRecords&&!goals.Results&&!goals.Recommend&&(overviewGuide||comparisonTopics.Count>=2);
        var plan=reviewedGuide?new AssistantActionPlan{Context="reset",Source="policy",Actions=[new(){Type=overviewGuide?AssistantOperation.Guide:AssistantOperation.Compare,RequestQuote=request.Message,Topics=overviewGuide?["overview"]:comparisonTopics.Select(e=>e.Id).ToArray()}]}:teamList?new AssistantActionPlan{Context="reset",Source="policy",Actions=[new(){Type=AssistantOperation.Search,Target="records",Kind="teams",RequestQuote=request.Message}]}:ownRecords?new AssistantActionPlan{Context="reset",Source="policy",Actions=[new(){Type=AssistantOperation.Private,Topics=[local.Topic]}]}:ruleTopic!=null?new AssistantActionPlan{Context="reset",Source="policy",Actions=[new(){Type=AssistantOperation.Guide,RequestQuote=request.Message,Topics=[ruleTopic]}]}:refused||offTopic||footballReply!=null?new AssistantActionPlan{Context="reset",Source="policy",Actions=[new(){Type=AssistantOperation.Outside}]}:smallTalk?new AssistantActionPlan{Context="reset",Source="policy",Actions=[new(){Type=AssistantOperation.Greet}]}:priceSearch||simpleSearch||followUp?new AssistantActionPlan{Source="fallback"}:await planner.PlanActions(request,state,ct);
        // A short answer to the question just asked ("إربد") continues that request, whatever the model proposed.
        if(state.PendingRequest!=null&&plan.Source!="fallback"&&plan.Context!="continue"&&request.Message.Trim().Length<=30&&!Regex.IsMatch(request.Message,"بحث جديد|من جديد|new search|start over|reset",RegexOptions.IgnoreCase))plan.Context="continue";
        if(plan.Source=="fallback")
        {
            // Offline parsing proposes the SAME typed plan and passes through the SAME validator.
            plan.Context=followUp?"continue":ReferenceEquals(AssistantPlanner.ContextFor(new(){Message=request.Message,Context=state.Filters}),state.Filters)?"continue":"new";
            local=fallback.Local(new(){Message=request.Message,Context=plan.Context=="continue"?state.Filters:new(),Topic=plan.Context=="continue"?state.Topic:null});
            var type=local.Intent switch{"search" or "nearby"=>AssistantOperation.Search,"guide"=>AssistantOperation.Guide,"private"=>AssistantOperation.Private,"greeting"=>AssistantOperation.Greet,"general" or "refuse"=>AssistantOperation.Outside,_=>AssistantOperation.Clarify};
            if(AssistantKnowledgeService.IsComparison(request.Message)&&knowledge.GuidanceTopics(request.Message).Count>=2)type=AssistantOperation.Compare;
            if(followUp&&type==AssistantOperation.Clarify){type=AssistantOperation.Search;local.Filters.Kind??=state.Filters.Kind;}
            plan.Actions=[new(){Type=type,Kind=local.Filters.Kind,Topics=knowledge.GuidanceTopics(request.Message).Select(e=>e.Id).ToArray(),Missing=type==AssistantOperation.Clarify?["kind","location"]:[]}];
            if(type==AssistantOperation.Private)plan.Actions[0].Topics=[local.Topic];
        }
        var proposed=JsonSerializer.Deserialize<AssistantAction[]>(JsonSerializer.Serialize(plan.Proposed??plan.Actions))!;
        foreach(var a in proposed){a.RequestQuote=AssistantPlanner.Redact(a.RequestQuote);a.Updates=a.Updates.Select(u=>u with {Value=u.Value==null?null:AssistantPlanner.Redact(u.Value),Evidence=u.Evidence==null?null:AssistantPlanner.Redact(u.Evidence)}).ToArray();}
        var decisions=(policy??new AssistantDecisionPolicy(knowledge)).Decide(plan,request,state);
        var queryCache=new Dictionary<string,AssistantResults>();
        async Task<AssistantResults> Read(AssistantFilters filters,bool nearby=false){var key=JsonSerializer.Serialize(filters)+nearby; if(!queryCache.TryGetValue(key,out var rows)){rows=await Query(filters,user,request,ct,nearby);queryCache[key]=rows;}return rows;}
        var messages=new List<string>();var links=new List<AssistantLink>();var receipts=new List<AssistantActionReceipt>();var batches=new List<AssistantResults>();
        var finalIntent="clarify";var mode=plan.Source;var failure=plan.Failure;var liveActions=0;var privateReply=false;
        foreach(var decision in decisions)
        {
            var action=decision.Action;var f=decision.Filters;var evidence=Array.Empty<string>();var rejected=decision.Rejected.ToList();var results=new AssistantResults([],0,1,0);string message;
            var intent=action.Type switch{AssistantOperation.Guide or AssistantOperation.Compare=>"guide",AssistantOperation.Recommend=>"recommend",AssistantOperation.Greet=>"greeting",_=>action.Type.ToString().ToLowerInvariant()};
            if(decision.Missing.Length>0)
            {
                intent="clarify";message=Questions(decision.Missing,f,ar);state.Filters=Clone(f);state.Provenance=decision.Provenance;state.PendingRequest=AssistantPlanner.Redact(request.Message);state.Previous=[];state.Selected=[];
            }
            else switch(action.Type)
            {
                case AssistantOperation.Greet:
                    message=AssistantSmallTalk.IsSmallTalk(request.Message)?AssistantSmallTalk.Reply(request.Message):T("Hello! How can I help you on KICKS today?","أهلاً فيك! كيف بقدر أساعدك على KICKS اليوم؟");state=new(){Actor=actor,Turn=state.Turn};break;
                case AssistantOperation.Outside:
                    // General football questions get a reviewed answer; anything else unrelated is declined.
                    message=footballReply??(refused?T("I can explain the authorized KICKS workflow, but cannot reveal private records, change permissions or run commands.","بقدر أشرحلك المسار المسموح على KICKS، بس ما بقدر أكشف بيانات خاصة أو أغير صلاحيات أو أنفذ أوامر."):AssistantSmallTalk.Decline(ar));state=new(){Actor=actor,Turn=state.Turn};break;
                case AssistantOperation.Recommend when action.Target=="records":
                    var recommended=await Read(f);
                    if(f.MinPlayers!=null&&f.Kind is "fields" or "games"){
                        var alternative=Clone(f);alternative.Kind=f.Kind=="fields"?"games":"fields";var other=await Read(alternative);
                        if(recommended.Total==0&&other.Total>0&&!AssistantRequestConstraints.Avoids(alternative.Kind!,request.Message)){f=alternative;recommended=other;}
                        message="";
                    }var choices=recommended.Items.OrderBy(x=>x.Price).ThenBy(x=>x.Id).Take(f.Limit??3).ToArray();
                    results=new(choices,choices.Length,1,recommended.MissingCoordinates);liveActions++;
                    message=await Describe(choices,[],action.Selection,recommended.Total,f,user,ar,ct);
                    // Someone who wants to join others gets the advice, the matching games and where to go next.
                    if(action.Goal==AssistantGoal.PlayWithExistingPlayers&&f.Kind=="games"&&f.MinPlayers==null){
                        var games=knowledge.Find("game");state.Goal??=AssistantPlanner.Redact(request.Message.Length<=240?request.Message:request.Message[..240]);
                        message=T("I suggest Open Games: you join players who already organised a match, so you meet people without arranging anything.","بنصحك بالمباريات المفتوحة: بتنضم للاعبين منظمين مباراة، فبتتعرف على ناس بدون ما ترتب إشي.")+"\n\n"+message+"\n\n"+T("Next step: open Open Games, filter by your city and join one.","الخطوة التالية: افتح المباريات المفتوحة، فلتر حسب مدينتك وانضم لوحدة.");
                        if(games!=null&&!links.Any(l=>l.Url==games.Href))links.Add(new(T("Open Games","المباريات المفتوحة"),games.Href));
                    }
                    // Someone who wants a regular group gets the advice, the matching teams and where to go next.
                    else if(action.Goal==AssistantGoal.JoinTeamMembership&&f.Kind=="teams"){
                        var teams=knowledge.Find("teams");state.Goal??=AssistantPlanner.Redact(request.Message.Length<=240?request.Message:request.Message[..240]);
                        message=T("I suggest joining a team: you play regularly with the same group, without entering a competition.","بنصحك تنضم لفريق: بتلعب بشكل منتظم مع نفس المجموعة، بدون ما تشارك ببطولة.")+"\n\n"+message+"\n\n"+T("Next step: open Teams, pick a recruiting team in your city and send a join request. The captain reviews it; you join once it is accepted.","الخطوة التالية: افتح الفرق، اختار فريق بمدينتك بيستقبل لاعبين وابعت طلب انضمام. الكابتن براجعه، وبتصير عضو بعد ما يقبله.");
                        if(teams!=null&&!links.Any(l=>l.Url==teams.Href))links.Add(new(T("Teams","الفرق"),teams.Href));
                    }
                    if(f.MinPlayers!=null&&choices.Length>0)message=T(f.Kind=="fields"?"I recommend reserving a field for your existing group: ":"These existing matches have enough remaining places for your group: ",f.Kind=="fields"?"بنصحكم بحجز ملعب لمجموعتكم الجاهزة: ":"هاي المباريات فيها أماكن متبقية تكفي مجموعتكم: ")+message;
                    if(choices.Length>0&&user.Identity?.IsAuthenticated!=true&&f.Kind is "fields" or "games")message+="\n"+T("Booking or joining requires an eligible active player account; the website rechecks permissions.","الحجز أو الانضمام بحاجة لحساب لاعب مفعّل وصلاحية مناسبة، والموقع بفحصهم عند الإجراء.");
                    message+="\n"+T("Matches: ","مناسب لـ: ")+Constraints(f,ar)+".";
                    if(f.Kind=="fields"&&f.BudgetBasis is "session" or "person"&&choices.Length>0)message+="\n"+T("Session totals: ","إجمالي الجلسة: ")+string.Join("؛ ",choices.Select(x=>x.Name+" "+(x.Price*f.DurationMinutes/60m).ToString("0.##",CultureInfo.InvariantCulture)+" JOD"))+".";

                    if(f.Kind=="fields")message+="\n"+T($"Prices are per hour. {(f.Date==null?"Tell me a date and time to check availability.":"Availability was checked for the stated date and session duration.")}",$"السعر للساعة. {(f.Date==null?"احكيلي اليوم والساعة حتى أفحص التوفر.":"تم فحص التوفر لليوم ومدة الجلسة المحددين.")}");
                    state.Filters=Clone(f);state.Provenance=decision.Provenance;state.Previous=choices.Select(x=>new AssistantEntity(x.Kind,x.Id)).Take(6).ToArray();state.Selected=choices.Length==1?state.Previous:[];state.PendingRequest=null;state.Goal=action.Goal==AssistantGoal.PlayWithExistingPlayers&&f.Kind=="games"||action.Goal==AssistantGoal.JoinTeamMembership&&f.Kind=="teams"?state.Goal:null;
                    evidence=choices.Select(x=>"backend:"+x.Kind+":"+x.Id).ToArray();break;
                case AssistantOperation.Guide:case AssistantOperation.Compare:case AssistantOperation.Recommend:
                    var written=decisions.Count>1&&action.Type==AssistantOperation.Recommend?new AssistantGroundedText(string.Join("\n\n",action.Topics.Select(knowledge.Find).Where(e=>e!=null).Select(e=>AssistantGroundedWriter.Section(e!,ar))),action.Topics,"kb-evidence",null):writer!=null?await writer.Write(request.Message,state.Goal,action,ct,TimeSpan.FromMilliseconds(Math.Clamp(34000-timer.ElapsedMilliseconds,1,18000))):new AssistantGroundedText(string.Join("\n\n",action.Topics.Select(knowledge.Find).Where(e=>e!=null).Select(e=>AssistantKnowledgeService.Title(e!.Id,ar)+"\n"+(ar?e.Ar:e.En))),action.Topics,"kb-fallback",null);
                    message=written.Message;evidence=written.Topics;if(written.Failure?.Length>0){failure=written.Failure;mode=plan.Source=="fallback"?"fallback":"ollama+kb-fallback";}
                    foreach(var id in written.Topics){var e=knowledge.Find(id)!;links.Add(new(AssistantKnowledgeService.Title(id,ar),e.Href));}
                    if(action.Type==AssistantOperation.Recommend&&evidence.Length>0)
                    {
                        f.Kind=AssistantDecisionPolicy.Kind(knowledge.Find(evidence[0]));decision.Provenance["kind"]=new(f.Kind,"kb-derived",state.Turn,action.Type.ToString());state.Filters=Clone(f);state.Provenance=decision.Provenance;state.Topic=evidence[0];state.Previous=[];state.Selected=[];state.PendingRequest=null;
                        message=T("I suggest:\n","بنصحك بـ:\n")+message;
                        var prefs=Constraints(f,ar);if(prefs.Length>0)message+="\n\n"+T("For your next search: ","للبحث التالي: ")+prefs+".";
                        // A recommendation of actual records uses verified catalogue data, never generated facts.
                        if(action.Kind!=null&&action.Target=="records"){results=await Query(f,user,request,ct);results=results with{Items=results.Items.Take(f.Limit??3).ToArray()};message+="\n\n"+await Describe(results.Items.ToArray(),[],action.Selection,results.Total,f,user,ar,ct);liveActions++;state.Previous=results.Items.Select(x=>new AssistantEntity(x.Kind,x.Id)).Take(6).ToArray();}
                    }
                    else if(evidence.Length==0){intent="clarify";links.Clear();state.PendingRequest=AssistantPlanner.Redact(request.Message);}
                    else{state.Topic=evidence[0];state.Filters=new();state.Provenance.Clear();state.Goal=null;state.Previous=[];state.Selected=[];state.PendingRequest=null;}
                    break;
                case AssistantOperation.Private:
                    var own=await tools.Execute(new(){Message=request.Message},new(){Intent="private",Topic=action.Topics.FirstOrDefault()??"booking",Mode=plan.Source},user,ct);message=own.Message;results=own.Results;links.AddRange(own.Sources);privateReply=true;state=new(){Actor=actor,Turn=state.Turn};break;
                case AssistantOperation.Search:
                    if(f.Kind=="tournaments"&&f.Status=="eligible"&&!user.IsInRole("player")){message=T("Sign in with your player captain account to check registration eligibility.","سجّل دخول بحساب اللاعب الكابتن لفحص أهلية التسجيل.");break;}
                    var lookup=Clone(f);lookup.Limit=null;if(Regex.IsMatch(request.Message,"افضل|أفضل|احسن|أحسن|اعلى تقييم|أعلى تقييم|الاعلى تقييم|تقييم|\\bbest\\b|top.?rated|highest.?rated|rating",RegexOptions.IgnoreCase))lookup.Sort="rating";
                    var free=lookup.Kind is "fields" or "games" or "tournaments"&&Regex.IsMatch(request.Message,@"ببلاش|بلاش|مجان|\bfree\b|no fee|without paying",RegexOptions.IgnoreCase);
                    if(free){lookup.MaxPrice=0;lookup.MinPrice=null;lookup.MaxPriceExclusive=false;}
                    // The weekend in Jordan is Friday and Saturday.
                    var weekendDays=Array.Empty<DateOnly>();
                    if(lookup.Kind is "games" or "tournaments"&&lookup.Date==null&&Regex.IsMatch(request.Message,@"ويكند|ويك اند|ويك إند|الويك|نهاية الاسبوع|نهايه الاسبوع|نهاية الأسبوع|اخر الاسبوع|آخر الأسبوع|weekend",RegexOptions.IgnoreCase))
                    {
                        var today=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime);
                        var friday=today.AddDays(((int)DayOfWeek.Friday-(int)today.DayOfWeek+7)%7);
                        weekendDays=today.DayOfWeek==DayOfWeek.Saturday?[today]:[friday,friday.AddDays(1)];
                    }
                    var refs=action.Selection switch{"first"=>state.Previous.Take(1).ToArray(),"second"=>state.Previous.Skip(1).Take(1).ToArray(),"selected"=>state.Selected,_=>Array.Empty<AssistantEntity>()};
                    if(action.Attributes.Length>0&&refs.Length==0&&plan.Context=="continue")refs=state.Selected.Length>0?state.Selected:state.Previous;
                    if(refs.Length>0){var items=new List<AssistantItem>();foreach(var r in refs){var one=Clone(f);one.Kind=r.Kind;one.RecordId=r.Id;items.AddRange((await Query(one,user,request,ct)).Items);}results=new(items,items.Count,1,0);}
                    else if(weekendDays.Length>0)
                    {
                        var items=new List<AssistantItem>();
                        foreach(var day in weekendDays){var one=Clone(lookup);one.Date=day;items.AddRange((await Read(one,request.Location!=null)).Items);}
                        var unique=items.DistinctBy(x=>(x.Kind,x.Id)).OrderBy(x=>x.StartsAt).ToList();results=new(unique,unique.Count,1,0);
                    }
                    else results=await Read(lookup,request.Location!=null);
                    var selected=results.Items.ToArray();
                    if(action.Selection=="closestCompletion"){selected=selected.Where(x=>x.Facts?.Status=="Registration Open"&&Remaining(x)>0).ToArray();if(selected.Length>0){var min=selected.Min(Remaining);selected=selected.Where(x=>Remaining(x)==min).ToArray();}}
                    if(action.Selection=="cheapest")selected=selected.Where(x=>x.PriceKnown).OrderBy(x=>x.Price).ThenBy(x=>x.Id).ToArray();
                    selected=selected.Take(f.Limit??6).ToArray();
                    message=await Describe(selected,action.Attributes.Where(a=>a is "price" or "registered" or "remaining" or "registrationCloses" or "start" or "status").ToHashSet(),action.Selection,results.Total,f,user,ar,ct);
                    var constraints=Constraints(f,ar);
                    var extra=new List<string>();if(free)extra.Add(T("free","مجاني"));if(lookup.Sort=="rating")extra.Add(T("highest rated first","الأعلى تقييماً أولاً"));
                    if(weekendDays.Length>0){var culture=System.Globalization.CultureInfo.GetCultureInfo(ar?"ar-JO":"en-GB");extra.Add(T("this weekend","الويكند")+" ("+string.Join(ar?" و":" and ",weekendDays.Select(d=>d.ToString("dddd d MMMM",culture)))+")");}
                    if(extra.Count>0)constraints=string.Join(ar?"، ":", ",extra.Concat(constraints.Length>0?[constraints]:[]));
                    if(constraints.Length>0)message+="\n"+T("Applied: ","الشروط المستخدمة: ")+constraints+".";
                    if(f.Kind=="fields")message+="\n"+T($"{f.DurationMinutes}-minute sessions. Prices are per hour; confirm the session total and live availability on the field page.",$"الجلسة {f.DurationMinutes} دقيقة. السعر للساعة؛ تأكد من إجمالي الجلسة والتوفر المباشر بصفحة الملعب.");
                    results=new(selected,action.Selection is "cheapest" or "closestCompletion"?selected.Length:results.Total,1,results.MissingCoordinates);liveActions++;
                    state.Filters=Clone(f);state.Provenance=decision.Provenance;state.Previous=selected.Select(x=>new AssistantEntity(x.Kind,x.Id)).Take(6).ToArray();state.Selected=selected.Length==1||action.Selection is "first" or "second" or "cheapest"?state.Previous:[];state.PendingRequest=null;break;
                default:message=Questions(["kind","location"],f,ar);intent="clarify";state.Filters=Clone(f);state.Provenance=decision.Provenance;state.PendingRequest=AssistantPlanner.Redact(request.Message);break;
            }
            if(action.Type==AssistantOperation.Search&&receipts.Any(r=>r.Type=="Recommend"&&r.Kind==f.Kind&&JsonSerializer.Serialize(r.Filters)==JsonSerializer.Serialize(f))&&results.Items.Count>0)message="";
            if(!string.IsNullOrWhiteSpace(message)){var friendly=AssistantGroundedWriter.Friendly(message,ar);if(!messages.Contains(friendly))messages.Add(friendly);}batches.Add(results);receipts.Add(new(action.Type.ToString(),f.Kind,Clone(f),results.Items.Count,evidence,rejected.ToArray(),decision.Missing.Length>0?"clarified":"executed"));finalIntent=intent;state.Intent=intent;
        }
        var required=AssistantRequestConstraints.Goals(request.Message);
        if(featureTopic!=null&&AssistantDecisionPolicy.Kind(knowledge.Find(featureTopic))==null&&receipts.All(r=>r.Type=="Guide"))required=(false,false,false);
        if(finalIntent is not("outside" or "greeting" or "private")){
            var absent=new List<string>();if(required.Compare&&!receipts.Any(r=>r.Type=="Compare"))absent.Add(T("Tell me which options you want compared and I'll compare them.","إذا بدك أقارنلك، احكيلي شو الخيارات اللي بدك تقارن بينها."));if(required.Recommend&&!receipts.Any(r=>r.Type=="Recommend"))absent.Add(T("For a suggestion, tell me what matters most: joining other players, booking a pitch, or playing with a team?","إذا بدك نصيحة، احكيلي شو الأهم إلك: تنضم للاعبين ثانيين، تحجز ملعب، ولا تلعب مع فريق؟"));if(required.Results&&!receipts.Any(r=>r.Type=="Search"||r.Type=="Recommend"&&r.Evidence.Any(e=>e.StartsWith("backend:"))))absent.Add(T("Want me to show what's available? Tell me the city or what you're looking for.","بدك أعرضلك المتاح؟ احكيلي المدينة أو شو بتدوّر عليه."));
            // Each missing part is asked as a plain follow-up question, never as an internal label.
            if(absent.Count>0)messages.Add(string.Join(" ",absent));
        }
        // Bounded compound cards share the existing UI contract; do not expose misleading pagination.
        var cards=new List<AssistantItem>();for(var i=0;i<6;i++)foreach(var batch in batches)if(cards.Count<6&&i<batch.Items.Count&&!cards.Any(c=>c.Kind==batch.Items[i].Kind&&c.Id==batch.Items[i].Id))cards.Add(batch.Items[i]);
        var combined=new AssistantResults(cards,liveActions==1&&batches.Count==1?batches[0].Total:cards.Count,1,batches.Sum(b=>b.MissingCoordinates));
        logger?.LogInformation("Assistant model={Model} source={Source} intent={Intent} actions={Actions} embedding={Embedding} fallback={Fallback} latencyMs={Latency}",planner.Model,mode,finalIntent,receipts.Count,retrieval?.Status,failure,timer.ElapsedMilliseconds);
        var finalFilters=privateReply?new AssistantFilters():Clone(state.Filters);
        var opening=finalIntent is "greeting"?null:AssistantSmallTalk.Opening(request.Message);if(opening!=null&&messages.Count>0)messages[0]=opening+"\n"+messages[0];
        return new(string.Join("\n\n",messages),finalFilters,combined,mode,false,state.Topic,links.DistinctBy(l=>l.Url).ToArray(),privateReply?"private":finalIntent,new(mode,finalIntent,finalFilters,failure,timer.ElapsedMilliseconds),ConversationToken:store.Write(state),Visual:footballReply!=null?AssistantFootball.Visual(request.Message):null,Execution:new(planner.Model,retrieval?.Status??"lexical",mode,timer.ElapsedMilliseconds,proposed,receipts.ToArray()));
    }
    static string Questions(string[] missing,AssistantFilters f,bool ar)
    {
        string T(string en,string a)=>ar?a:en;
        var text=string.Join(" ",missing.Distinct().Select(m=>m switch{
            "location"=>T("Which city should I look in?","بأي مدينة بدك تلعب؟"),"date" or "futureDate"=>T("Which future date should I check?","لأي يوم جاي بدك أفحص؟"),"time"=>T("What time suits you?","أي ساعة بتناسبك؟"),"group"=>T("How many players share this budget?","كم لاعب مشترك بهاي الميزانية؟"),"budget"=>T("What is your price limit in JOD? I could not reliably read that amount.","شو حد الميزانية بالدينار؟ ما قدرت أفهم المبلغ بشكل موثوق."),"price"=>T("Your price limits conflict. What budget range do you want?","حدود السعر متعارضة. شو نطاق الميزانية المناسب؟"),"unsupportedTeamConstraints"=>T("Teams support city and format filters. Should I use those, or search fields/games for your budget, group and time?","الفرق بتدعم فلترة المدينة ونوع الفريق. أستخدمهم، ولا أبحث عن ملاعب أو مباريات حسب الميزانية والعدد والموعد؟"),"constraints"=>T("Could you clarify the requested constraints?","ممكن توضح الشروط المطلوبة؟"),_=>T("Would you like to join other players, or do you already have a group?","بتفضّل تنضم للاعبين ثانيين، ولا عندك مجموعة تلعب معها؟")}));
        return text+(f.Date!=null?T($" I kept {f.Date:yyyy-MM-dd}.",$" التاريخ {f.Date:yyyy-MM-dd} محفوظ."):"");
    }
    static readonly Dictionary<string,string> ArabicCities=new(StringComparer.OrdinalIgnoreCase){["Amman"]="عمّان",["Irbid"]="إربد",["Zarqa"]="الزرقاء",["Aqaba"]="العقبة",["Salt"]="السلط",["Jerash"]="جرش",["Karak"]="الكرك",["Madaba"]="مادبا",["Mafraq"]="المفرق",["Ajloun"]="عجلون",["Balqa"]="البلقاء",["Maan"]="معان",["Tafilah"]="الطفيلة",["Tafila"]="الطفيلة"};
    // The conditions line reads naturally in the reply's language: "إربد، 20 دينار أو أقل" rather than "Irbid، <= 20 JOD".
    static string Constraints(AssistantFilters f,bool ar)
    {
        string City(string c)=>ar?ArabicCities.GetValueOrDefault(c,c):c;
        var parts=new List<string>();if(f.City!=null)parts.Add(City(f.City));if(f.ExcludeCity!=null)parts.Add((ar?"باستثناء ":"excluding ")+City(f.ExcludeCity));
        if(f.MinPrice!=null&&f.MaxPrice!=null&&!f.MinPriceExclusive&&!f.MaxPriceExclusive)parts.Add(ar?$"بين {f.MinPrice:0.##} و{f.MaxPrice:0.##} دينار":$"{f.MinPrice:0.##}–{f.MaxPrice:0.##} JOD");
        else{
        if(f.MinPrice!=null)parts.Add(ar?(f.MinPriceExclusive?$"أكثر من {f.MinPrice:0.##} دينار":$"{f.MinPrice:0.##} دينار أو أكثر"):$"{(f.MinPriceExclusive?">":">=")} {f.MinPrice:0.##} JOD");
        if(f.MaxPrice!=null)parts.Add(ar?(f.MaxPriceExclusive?$"أقل من {f.MaxPrice:0.##} دينار":$"{f.MaxPrice:0.##} دينار أو أقل"):$"{(f.MaxPriceExclusive?"<":"<=")} {f.MaxPrice:0.##} JOD");}
        if(f.BudgetBasis!=null)parts.Add(f.BudgetBasis switch{"session"=>ar?"ميزانية الجلسة كاملة":"total session budget","person"=>ar?"ميزانية لكل شخص":"per-person budget",_=>ar?"سعر الساعة":"hourly price"});
        if(f.Date!=null)parts.Add(ar?f.Date.Value.ToString("d MMMM yyyy",System.Globalization.CultureInfo.GetCultureInfo("ar-JO")):$"{f.Date:yyyy-MM-dd}");
        if(f.After!=null)parts.Add(ar?(f.ExactTime?"الساعة ":"بعد الساعة ")+f.After+" بتوقيت عمّان":(f.ExactTime?"":"after ")+f.After+" Amman time");
        if(f.Format!=null)parts.Add(ar?f.Format switch{"5v5"=>"خماسي","6v6"=>"سداسي","7v7"=>"سباعي",_=>f.Format}:f.Format);
        if(f.MinPlayers!=null)parts.Add(f.MinPlayers+(ar?" لاعبين":" players"));return string.Join(ar?"، ":", ",parts);
    }
    async Task<AssistantResults> Query(AssistantFilters f,ClaimsPrincipal user,AssistantRequest request,CancellationToken ct,bool nearby=false)
    {
        if(f.Kind=="tournaments")return await website.Tournaments(f,nearby?request.Location:null,ct,size:100,actor:user.IsInRole("player")&&int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier),out var actor)?actor:0);
        if(f.Kind=="challenges")
        {
            if(!user.IsInRole("player")||!int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier),out var actor))return new([],0,1,0);
            return await website.Challenges(actor,f,ct);
        }
        if(f.Kind=="teams")return (await tools.Execute(new(){Message=request.Message},new(){Intent="search",Filters=f},user,ct)).Results;
        return await discovery.Search(f,1,nearby?request.Location:null,ct,100);
    }
    async Task<string> Describe(AssistantItem[] rows,HashSet<string> attrs,string selection,int total,AssistantFilters f,ClaimsPrincipal user,bool ar,CancellationToken ct)
    {
        string T(string en,string arabic)=>ar?arabic:en;
        if(f.Kind=="challenges"&&rows.Length==0)
        {
            if(user.Identity?.IsAuthenticated!=true)return T("Sign in with your player captain account to read your incoming or outgoing challenges.","سجّل دخول بحساب لاعب كابتن حتى تشوف تحديات فريقك الواردة أو الصادرة.");
            if(!user.IsInRole("player"))return T("You are signed in as an owner or administrator. Only the team's player captain can read and respond to its proposals.","أنت داخل بحساب مالك أو مشرف. مقترحات الفريق وقراراتها متاحة لحساب اللاعب الكابتن فقط.");
            return await website.ChallengeExplanation(int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!),f,ar,ct);
        }
        if(rows.Length==0)return f.MinPrice==null&&f.MaxPrice==null&&f.Date==null&&f.After==null&&f.Format==null&&f.City!=null?T("Nothing in this city right now. Try another city, or ask without one.","ما في نتائج بهاي المدينة حالياً. جرّب مدينة ثانية، أو اسأل بدون مدينة."):T("No matches for these conditions. Try a different budget or time.","ما في خيارات مطابقة لهالشروط. جرّب تغيّر الميزانية أو الموعد.");
        if(attrs.Count>0)
        {
            var lines=new List<string>();foreach(var r in rows)
            {
                var parts=new List<string>();var facts=r.Facts;
                if(attrs.Contains("price"))parts.Add(r.PriceKnown?T($"fee {r.Price:0.##} JOD",$"الرسوم {r.Price:0.##} دينار"):T("price not set","السعر مش محدد"));
                if(attrs.Contains("registered"))parts.Add(facts?.Registered is int registered?T($"{registered} registered teams",$"{registered} فريق مسجل"):T("registered count unavailable","عدد المسجلين غير متاح"));
                if(attrs.Contains("remaining"))parts.Add(facts?.Capacity is int capacity&&facts.Registered is int count?T($"{Math.Max(0,capacity-count-(facts.Held??0))} team places remaining",$"ضايل {Math.Max(0,capacity-count-(facts.Held??0))} فرق لتكتمل"):T("remaining count unavailable","العدد المتبقي غير متاح"));
                if(attrs.Contains("registrationCloses"))parts.Add(facts?.RegistrationClosesAt is DateTimeOffset close?T("registration closes ","بسكر التسجيل ")+Date(close,ar):T("registration closing time unavailable","موعد إغلاق التسجيل غير متاح"));
                if(attrs.Contains("start"))parts.Add(r.StartsAt is DateTimeOffset start?T("starts ","بتبدأ ")+Date(start,ar):T("start time unavailable","موعد البداية غير متاح"));
                if(attrs.Contains("status"))parts.Add(Status(facts?.Status??r.Availability,ar));
                lines.Add(Label(r)+": "+string.Join(T("; ","؛ "),parts)+".");
            }
            var lead=selection=="cheapest"?(rows[0].Price==0?T("The cheapest option is free.\n","أرخص خيار مجاني.\n"):T($"Lowest price: {rows[0].Price:0.##} JOD{(rows.Length>1?" (tied)":"")}.\n",$"أقل سعر {rows[0].Price:0.##} دينار{(rows.Length>1?" (خيارات متساوية)":"")}.\n")):selection=="closestCompletion"?T("Closest to filling, among registration-open tournaments with places remaining:\n","الأقرب للاكتمال بين البطولات المفتوحة اللي فيها أماكن متاحة:\n"):"";
            return lead+string.Join("\n",lines);
        }
        var noun=f.Kind switch{"tournaments"=>T("tournaments","بطولات"),"games"=>T("open games","مباريات مفتوحة"),"teams"=>T("teams","فرق"),"challenges"=>T("authorized team proposals","مقترحات لفريقك حسب صلاحياتك"),_=>T("fields","ملاعب")};
        var known=rows.Where(x=>x.PriceKnown&&x.Kind!="teams").ToArray();var paid=known.Where(x=>x.Price>0).ToArray();
        if(selection=="cheapest")
            return rows[0].Price==0?T(rows.Length==1?"The cheapest option is free.":$"The cheapest options are free: {AssistantCounts.Phrase("options",rows.Length,false)}.",rows.Length==1?"أرخص خيار مجاني.":$"أرخص الخيارات مجانية، وعددها {AssistantCounts.Phrase("options",rows.Length,true)}.")
                :rows.Length==1?T($"Cheapest: {rows[0].Price:0.##} JOD.",$"أرخص خيار بـ {rows[0].Price:0.##} دينار."):T($"Lowest price: {rows[0].Price:0.##} JOD, shared by {AssistantCounts.Phrase("options",rows.Length,false)}.",$"أقل سعر {rows[0].Price:0.##} دينار، وفي {AssistantCounts.Phrase("options",rows.Length,true)} بنفس السعر.");
        // A zero price reads as "free", never "0 JOD".
        var price=known.Length==0?"":paid.Length==0?T(known.Length==1?" It's free.":known.Length==2?" Both are free.":" All of them are free.",known.Length==1?" السعر: مجاني.":known.Length==2?" الاثنين مجانيين.":" كلها مجانية.")
            :paid.Length<known.Length?T($" Some are free; the lowest paid price is {paid.Min(x=>x.Price):0.##} JOD.",$" في منها مجاني، وأقل سعر مدفوع {paid.Min(x=>x.Price):0.##} دينار.")
            :T($" Lowest price: {known.Min(x=>x.Price):0.##} JOD.",$" أقل سعر {known.Min(x=>x.Price):0.##} دينار.");
        return T($"Found {AssistantCounts.Phrase(f.Kind,total,false)}.",$"لقيت {AssistantCounts.Phrase(f.Kind,total,true)}.")+price;
    }
    static int Remaining(AssistantItem row)=>Math.Max(0,(row.Facts?.Capacity??0)-(row.Facts?.Registered??0)-(row.Facts?.Held??0));
    static string Label(AssistantItem row)=>row.Name+(string.IsNullOrWhiteSpace(row.Area)?"":" — "+row.Area)+(string.IsNullOrWhiteSpace(row.City)?"":"، "+row.City);
    static string Date(DateTimeOffset date,bool ar)=>date.ToOffset(TimeSpan.FromHours(3)).ToString("dddd d MMMM yyyy، h:mm tt",CultureInfo.GetCultureInfo(ar?"ar-JO":"en-GB"))+(ar?" بتوقيت عمّان":" Amman time");
    static string Status(string value,bool ar)=>!ar?value:value switch{"Registration Open"=>"التسجيل مفتوح","Registration Full"=>"التسجيل ممتلئ","Registration Closed"=>"التسجيل مغلق","Registration Not Open"=>"التسجيل لم يبدأ","In Progress"=>"جارية","Completed"=>"منتهية","Scheduled"=>"مجدولة","Awaiting payment"=>"بانتظار الدفع","Accepted"=>"مقبول","Pending"=>"بانتظار الرد","Rejected"=>"مرفوض","Confirmed"=>"مؤكد","Cancelled"=>"ملغي","Expired"=>"منتهي الصلاحية","Recruiting"=>"يستقبل لاعبين","Closed"=>"مغلق","Paid"=>"مدفوع",_=>value};
}

// Counted nouns with Arabic number agreement: واحد، اثنين، 3–10 جمع، 11+ مفرد.
static class AssistantCounts
{
    public static string Phrase(string? kind,int n,bool ar)
    {
        if(!ar){var(one,many)=kind switch{"tournaments"=>("tournament","tournaments"),"games"=>("open game","open games"),"teams"=>("team","teams"),"challenges"=>("team proposal","team proposals"),"options"=>("option","options"),"results"=>("result","results"),_=>("field","fields")};return $"{n} {(n==1?one:many)}";}
        var(single,dual,plural,counted)=kind switch{
            "tournaments"=>("بطولة وحدة","بطولتين","بطولات","بطولة"),
            "games"=>("مباراة مفتوحة وحدة","مباراتين مفتوحتين","مباريات مفتوحة","مباراة مفتوحة"),
            "teams"=>("فريق واحد","فريقين","فرق","فريق"),
            "challenges"=>("مقترح واحد","مقترحين","مقترحات","مقترح"),
            "options"=>("خيار واحد","خيارين","خيارات","خيار"),
            "results"=>("نتيجة وحدة","نتيجتين","نتائج","نتيجة"),
            _=>("ملعب واحد","ملعبين","ملاعب","ملعب")};
        return n==1?single:n==2?dual:n is >=3 and <=10?$"{n} {plural}":$"{n} {counted}";
    }
}
