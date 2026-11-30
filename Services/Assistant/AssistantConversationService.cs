using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.ViewModels;

namespace KicksMvc.Services.Assistant;

// One reducer owns conversation state. A clarification is a suspension, never a reset.
public sealed class AssistantConversationService(AssistantTurnPlanner planner,AssistantConversationStore store,AssistantPlanner fallback,
    AssistantOrchestrator tools,AssistantWebsiteReadService website,AssistantDiscoveryService discovery,AssistantKnowledgeService knowledge)
{
    static readonly JsonSerializerOptions Json=new(){PropertyNameCaseInsensitive=true};
    static AssistantFilters Clone(AssistantFilters value)=>JsonSerializer.Deserialize<AssistantFilters>(JsonSerializer.Serialize(value))!;
    static string Q(string value)=>AssistantKnowledgeService.Normalize(AssistantAiService.NormalizeNumbers(value));
    public async Task<AssistantReply> Reply(AssistantRequest request,ClaimsPrincipal user,CancellationToken ct)
    {
        var timer=System.Diagnostics.Stopwatch.StartNew();var actor=user.Identity?.IsAuthenticated==true?user.FindFirstValue(ClaimTypes.NameIdentifier)??"guest":"guest";
        var state=store.Read(request.ConversationToken,actor);var before=Clone(state.Filters);var q=Q(request.Message);var ar=Regex.IsMatch(request.Message,@"[\u0600-\u06ff]");
        string T(string en,string arabic)=>ar?arabic:en;
        var security=fallback.Local(new(){Message=request.Message}).Intent;
        var modelTimer=System.Diagnostics.Stopwatch.StartNew();var plan=security=="refuse"?new AssistantTurnPlan{Intent="refuse",Mode="policy"}:await planner.Plan(request,state,ct);modelTimer.Stop();
        if(plan.Mode=="fallback")
        {
            var local=fallback.Local(new(){Message=request.Message,Context=state.Filters,Topic=state.Topic});plan.Intent=local.Intent;plan.Kind=local.Filters.Kind;plan.Topic=local.Topic;plan.FollowUp=state.Filters.Kind!=null;
        }
        // An explicit request to retrieve listings must execute the live tool, even after advice.
        var requestedRecords=AssistantAiService.RegexInterpret(request.Message,new());
        if(requestedRecords.Kind!=null&&!knowledge.IsGuidance(request.Message)&&Regex.IsMatch(q,@"\b(?:find|show|list|search)\b|لاقيل|دورلي|ابحث|اعرض|ورجيني"))
        {plan.RecommendFeatures=false;plan.Intent="search";}
        // Guidance exits before the search reducer, pending edits and record reference resolution.
        if(security!="refuse"&&(plan.RecommendFeatures||plan.Intent=="guide"||knowledge.IsGuidance(request.Message)))
        {
            var topics=plan.RecommendFeatures
                ?(plan.Topics.Length>0?plan.Topics:[plan.Topic]).Select(knowledge.Find).Where(e=>e!=null).DistinctBy(e=>e!.Id).Take(2).Select(e=>e!).ToArray()
                :knowledge.GuidanceTopics(request.Message,plan.Topics,plan.Topic);
            if(topics.Count>0)
            {
                if(plan.RecommendFeatures)
                {
                    var preferences=AssistantAiService.RegexInterpret(request.Message,Clone(state.Filters));
                    preferences.RecordId=null;preferences.Search=null;
                    preferences.Kind=(topics[0].Entity??topics[0].Id) switch {"game"=>"games","team" or "teams"=>"teams","tournament"=>"tournaments","challenge"=>"challenges","field" or "field-catalogue" or "booking"=>"fields",_=>state.Filters.Kind};
                    if(Validator.TryValidateObject(preferences,new(preferences),[],true))state.Filters=preferences;
                    if(!string.IsNullOrWhiteSpace(plan.Goal)&&plan.Goal.Length<=240)state.Goal=AssistantPlanner.Redact(plan.Goal);
                    state.PendingRequest=null;state.PendingAttributes=[];state.Previous=[];state.Selected=[];state.Intent="guide";
                }
                var answer=await tools.Execute(new(){Message=request.Message,Context=Clone(state.Filters)},new(){Intent="guide",Topic=topics[0].Id,Topics=topics.Select(e=>e.Id).ToArray(),Mode=plan.Mode,RecommendFeatures=plan.RecommendFeatures,Goal=plan.RecommendFeatures?state.Goal:null},user,ct);
                state.Topic=answer.Topic;
                if(plan.RecommendFeatures)state.Filters.Kind=(knowledge.Find(answer.Topic)?.Entity??answer.Topic) switch {"game"=>"games","team" or "teams"=>"teams","tournament"=>"tournaments","challenge"=>"challenges","field" or "field-catalogue" or "booking"=>"fields",_=>state.Filters.Kind};
                return answer with {Filters=plan.RecommendFeatures?Clone(state.Filters):before,ConversationToken=store.Write(state),Diagnostics=new(answer.Mode,"guide",new(),answer.Mode=="fallback"?answer.Diagnostics?.FallbackReason??plan.Failure??"guidance_synthesis_unavailable":null,timer.ElapsedMilliseconds),Trace=new(planner.Model,plan.Intent,plan.Kind,plan.Changes,[],state.PendingRequest!=null,modelTimer.ElapsedMilliseconds,timer.ElapsedMilliseconds)};
            }
        }
        var operations=new List<FilterChange>();var originalChanges=plan.Changes.ToArray();
        var explicitValues=AssistantAiService.RegexInterpret(request.Message,new());
        var completionSelection=Regex.IsMatch(q,"(?:اقرب|الاكثر|most|closest).*(?:تكتمل|تكمل|اكتمال|امتلا|completion|full|fill)|fewest.*(?:spots|places).*left|nearly full");
        var duration=Regex.Match(q,@"(?<n>1|2|60|120)\s*(?<u>hours?|minutes?|mins?\b|ساعه|ساعات|دقيقه)");
        int? requestedDuration=Regex.IsMatch(q,"ساعتين|two hours")?120:Regex.IsMatch(q,"لمده ساعه|لساعه|ساعه واحده|one hour|an hour")?60:duration.Success?int.Parse(duration.Groups["n"].Value)*(Regex.IsMatch(duration.Groups["u"].Value,"hour|ساع")?60:1):null;
        var temporalEdit=state.Filters.Kind is "fields" or "games"&&(explicitValues.Date!=null||explicitValues.After!=null||requestedDuration!=null);
        bool refer=Regex.IsMatch(q,"نفس|بدل|خلينا|فيهم|فيها|منهم|هناك|هاي الخيارات|هذه الخيارات|قبل شوي|same|instead|actually|those|them|these|cheapest|ارخص");
        var enrollmentDetail=state.Filters.Kind=="tournaments"&&explicitValues.Kind is null or "teams"&&Regex.IsMatch(q,"مسجل|اشترك|متبقي|ضايل|باقي|remaining|registered|spots|deadline|يغلق|بسكر");
        bool newSubject=!enrollmentDetail&&Regex.IsMatch(q,@"(?:شو في|ايش في|بدي|بدنا|find|show|list|search)")&&explicitValues.Kind!=null;
        bool reset=Regex.IsMatch(q,"بحث جديد|new search|start over|reset");
        bool retain=!reset&&(state.PendingRequest!=null||plan.FollowUp||refer||!newSubject&&state.Filters.Kind!=null);
        var f=retain?Clone(state.Filters):new AssistantFilters();
        if(!retain){state.Previous=[];state.Selected=[];state.PendingAttributes=[];state.Goal=null;}
        // Pick the subject before applying edits. Changing a subject must not erase this turn's edits.
        var detailCue=enrollmentDetail||Regex.IsMatch(q,"كم|متي|when|how many|how much|ارخص|اقل تكلف|اقل سعر|cheapest|least expensive|compare|قارن|فيها|فيهم|its ");
        var subject=detailCue&&!newSubject&&state.Filters.Kind!=null?state.Filters.Kind:explicitValues.Kind??(retain?state.Filters.Kind:plan.Kind);
        if(subject!=null&&f.Kind!=null&&subject!=f.Kind){f=new(){City=f.City};state.Selected=[];state.Previous=[];}
        f.Kind=subject;
        if(reset){state.Previous=[];state.Selected=[];state.PendingRequest=null;}
        foreach(var change in plan.Changes)
        {
            if(change.Field=="kind")continue; // Validated subject above, never a second model-selected route.
            if(change.Op is "SET" or "REPLACE"&&change.Value==null)continue; // null is not a removal operation.
            if(!Grounded(change,q,request.Message))continue;
            if(change.Field is "minPrice" or "maxPrice" or "minPriceExclusive" or "maxPriceExclusive"&&!Regex.IsMatch(q,@"(?:ميزاني|budget|دينار|jod|price|under|below|above|over|between|اقل|اكثر|اكتر|يتجاوز|up to).*(?:\d|عشرين|ثلاثين|اربعين)|\d.*(?:دينار|jod)|بدون ميزاني|no budget"))continue;
            if(change.Op=="KEEP"){operations.Add(change);continue;}
            if(change.Op=="CLEAR"&&!reset&&!Removal(change.Field,q)){operations.Add(change with { Op="KEEP",Value=null });continue;}
            if(change.Op is not("SET" or "REPLACE" or "CLEAR"))continue;
            if(Regex.IsMatch(q,"نفس الموعد|same time|same date")&&change.Field is "date" or "after" or "exactTime")continue;
            if(Set(f,change))operations.Add(change);
        }
        var attributes=new HashSet<string>();
        var attributeQuestion=Regex.IsMatch(q,@"(?:كم|متي|when|how many|how much)|(?:رسومها|سعرها|تفاصيلها|its price|its fee)");
        // Attribute vocabulary identifies data to extract, not complete answer sentences.
        if(Regex.IsMatch(q,"كم.*(?:مسجل|اشترك)|registered|signed up"))attributes.Add("registered");
        if(Regex.IsMatch(q,"ضاي[لل]|باقي|متبقي|remaining|spots left|to fill"))attributes.Add("remaining");
        if(Regex.IsMatch(q,"بس[كق]ر|بغلق|يغلق|بسكر|closes?|deadline"))attributes.Add("registrationCloses");
        if(Regex.IsMatch(q,"متي.*(?:بتبل|ببل|بتبد|ببد)|when.*(?:start|begin)"))attributes.Add("start");
        if(attributeQuestion&&Regex.IsMatch(q,"سعر|رسوم|تكلف|price|fee|cost"))attributes.Add("price");
        if(attributeQuestion&&Regex.IsMatch(q,"حالت|status"))attributes.Add("status");
        if(state.PendingRequest!=null&&attributes.Count==0&&state.PendingAttributes.Length>0)
            attributes.UnionWith(state.PendingAttributes);
        var cheapest=Regex.IsMatch(q,"ارخص|اقل تكلف|اقل سعر|cheapest|lowest.price|least expensive");
        var selection=cheapest?"cheapest":Regex.IsMatch(q,"قارن|مقارنه|compare|comparison")?"compare":Regex.IsMatch(q,"كلهم|كلها|كل واحد|each|all of")?"all":"none";
        if(!attributeQuestion&&!cheapest&&!Regex.IsMatch(q,"قارن|مقارنه|compare|comparison|الاول|الثاني|first one|second one"))selection="none";
        if(Regex.IsMatch(q,"الاول|first one"))selection="first";
        else if(Regex.IsMatch(q,"الثاني|second one"))selection="second";
        var isDetail=attributes.Count>0&&!newSubject&&(state.Previous.Length>0||state.Selected.Length>0);
        // Availability edits must query with merged filters, never reload old IDs without their date/duration.
        if(temporalEdit){isDetail=false;selection="none";attributes.Clear();}
        if(completionSelection){selection="closestCompletion";attributes.UnionWith(["price","registered","remaining"]);}
        var kind=isDetail?state.Filters.Kind:subject??f.Kind;
        if(kind!=null&&kind!=f.Kind)
        {
            f.Kind=kind;operations.Add(new("kind","REPLACE",kind));state.Selected=[];
        }
        else if(kind!=null)f.Kind=kind;
        void Explicit(string key,string? value){if(value!=null&&Set(f,new(key,"SET",value)))operations.Add(new(key,"SET",value));}
        Explicit("city",explicitValues.City);Explicit("excludeCity",explicitValues.ExcludeCity);
        foreach(var field in new[]{"city","excludeCity","search","date","after","format","status","direction","limit"})
            if(Removal(field,q)&&Set(f,new(field,"CLEAR",null)))operations.Add(new(field,"CLEAR",null));
        if(explicitValues.ExcludeCity==f.City)f.City=null;
        Explicit("format",explicitValues.Format);Explicit("date",explicitValues.Date?.ToString("yyyy-MM-dd"));
        if(explicitValues.After!=null){Explicit("after",explicitValues.After);Explicit("exactTime",explicitValues.ExactTime.ToString().ToLowerInvariant());}
        else if(state.PendingRequest!=null&&f.After!=null&&Regex.IsMatch(q,"^(?:المسا|مسا|مساء|بالليل|صباح|الصبح|am|pm)[.!؟? ]*$"))
        {
            var hour=int.Parse(f.After[..2]);if(Regex.IsMatch(q,"مسا|مساء|ليل|pm")&&hour<12)hour+=12;
            if(Regex.IsMatch(q,"صباح|صبح|am")&&hour==12)hour=0;
            Explicit("after",$"{hour:00}:"+f.After[3..]);Explicit("exactTime","true");
        }
        var priceBefore=JsonSerializer.Serialize(new{f.MinPrice,f.MaxPrice,f.MinPriceExclusive,f.MaxPriceExclusive});
        AssistantAiService.ApplyPriceComparison(request.Message,f);
        if(priceBefore!=JsonSerializer.Serialize(new{f.MinPrice,f.MaxPrice,f.MinPriceExclusive,f.MaxPriceExclusive}))operations.Add(new("priceBounds","REPLACE",$"{f.MinPrice}:{f.MaxPrice}:{f.MinPriceExclusive}:{f.MaxPriceExclusive}"));
        if(explicitValues.Status!=null&&!isDetail)Explicit("status",explicitValues.Status);
        if(completionSelection&&f.Kind=="tournaments")Explicit("status","open");
        if(Regex.IsMatch(q,"واصل|وارد|مستلم|incoming|received|sent to"))Explicit("direction","incoming");
        else if(Regex.IsMatch(q,"صادر|بعت|مرسل|ارسلت|outgoing|sent by"))Explicit("direction","outgoing");
        if(f.Kind=="challenges")
        {
            if(Regex.IsMatch(q,"لسه.*(?:ما رديت|ما.*رد|ما انقبل|ما وافق)|بانتظار|معلق|pending|unanswered|not.*(?:answered|responded|accepted)"))Explicit("status","pending");
            else if(Regex.IsMatch(q,"مرفوض|رفضت|rejected|declined"))Explicit("status","rejected");
            else if(Regex.IsMatch(q,"مقبول|وافقت|accepted|agreed"))Explicit("status","accepted");
        }
        f.RecordId=null;
        if(f.Kind!="challenges")f.Direction=null;
        if(f.Kind is "fields" or "teams")f.Status=null;
        if(f.Kind is not("fields" or "games")){f.DurationMinutes=60;f.ExactTime=false;}
        else if(requestedDuration is 60 or 120)Explicit("durationMinutes",requestedDuration.Value.ToString());
        var pureGreeting=security=="greeting";
        var hasGreeting=Regex.IsMatch(q,@"^(?:مرحبا|هلا|اهلا|السلام عليكم|hi\b|hello\b|hey\b)");
        var intent=security is "refuse" or "private"?security:pureGreeting?"greeting":plan.Intent;
        if(!completionSelection&&Regex.IsMatch(q,"قريب|اقرب|near me|nearby|closest|nearest")){intent="nearby";f.Kind??="fields";}
        else if(retain&&state.Intent=="nearby"&&intent=="search"&&explicitValues.City==null)intent="nearby";
        if(intent=="greeting"&&!pureGreeting&&f.Kind!=null)intent="search";
        var guidance=security=="guide"&&Regex.IsMatch(q,@"^(?:كيف|how|why|اشرح|ليش)");
        var retrieved=knowledge.Retrieve(request.Message).FirstOrDefault();
        guidance|=!temporalEdit&&!completionSelection&&!AssistantIntentPolicy.GeneralFootball(q)&&retrieved.Score>=3&&Regex.IsMatch(q,@"^(?:كيف|how|where|وين|اشرح|explain|خطوات|guide|دلني)|خطوه بخطوه|step.by.step");
        if(guidance)intent="guide";
        if(f.Kind=="challenges"&&intent is not("refuse" or "private" or "greeting" or "general")&&!guidance)intent="search";
        if(isDetail||selection is "cheapest" or "compare"&&f.Kind!=null)intent="search";
        if(temporalEdit||completionSelection)intent="search";
        if(intent=="clarify"&&f.Kind!=null&&(retain||newSubject))intent=state.Intent is "nearby"?"nearby":"search";
        // Security and conversation policy always win over routing inferred from stale filters.
        if(security is "refuse" or "private" or "greeting")intent=security;
        string? clarification=null;
        if(intent is "search" or "nearby")
        {
            var rawTime=Regex.Match(AssistantAiService.NormalizeNumbers(request.Message).ToLowerInvariant(),@"(?:at|after|الساع[ةه]|بعد)\s*(\d{1,2})(?::(\d{2}))?");
            var rawDate=Regex.Match(request.Message,@"\d{4}-\d{2}-\d{2}");
            if(f.Kind==null)clarification=T("Are you searching for fields, games, teams or tournaments?","بتدور على ملاعب، مباريات، فرق أو بطولات؟");
            else if(Regex.IsMatch(q,"usd|dollars?|eur|euros?|دولار|يورو"))clarification=T("KICKS prices are in JOD. What budget in Jordanian dinars should I use?","أسعار KICKS بالدينار الأردني. كم الميزانية بالدينار؟");
            else if(rawDate.Success&&!DateOnly.TryParseExact(rawDate.Value,"yyyy-MM-dd",out _))clarification=T("That calendar date is invalid. Which date do you mean?","التاريخ غير صالح بالتقويم. أي تاريخ بتقصد؟");
            else if(rawTime.Success&&(int.Parse(rawTime.Groups[1].Value)>23||rawTime.Groups[2].Success&&int.Parse(rawTime.Groups[2].Value)>59))clarification=T("That time is invalid. Please give a time from 00:00 to 23:59.","الساعة غير صالحة. احكيلي وقت بين 00:00 و23:59.");
            else if(!Validator.TryValidateObject(f,new(f),[],true))clarification=T("One filter has an invalid value. Please correct it.","في قيمة فلتر غير صحيحة؛ عدّلها حتى أكمل نفس الطلب.");
            else if(f.MinPrice>f.MaxPrice||f.MinPrice==f.MaxPrice&&f.MinPrice!=null&&(f.MinPriceExclusive||f.MaxPriceExclusive))clarification=T("The price bounds conflict; which budget should I use?","حدود السعر متعارضة؛ كم الميزانية المناسبة؟");
            else if(f.Kind is "fields" or "games")
            {
                var time=Regex.Match(AssistantAiService.NormalizeNumbers(request.Message).ToLowerInvariant(),@"(?:at|الساع[ةه])\s*(\d{1,2})(?::(\d{2}))?");
                if(time.Success&&int.Parse(time.Groups[1].Value)<=12&&!time.Groups[2].Success&&!Regex.IsMatch(q,"مسا|مساء|ليل|صباح|فجر|pm|am"))clarification=T("Is that time AM or PM? I have kept your other filters.","الوقت صباح ولا مسا؟ باقي طلبك محفوظ.");
                else if(f.After!=null&&f.Date==null)clarification=T("Which date? Your field, time and budget filters are saved.","لأي يوم؟ حفظت الملعب والساعة والميزانية.");
                var minutes=Regex.Match(q,@"(\d+)\s*(?:minutes|min\b|دقيقه)");
                if(requestedDuration!=null&&requestedDuration is not(60 or 120)||minutes.Success&&minutes.Groups[1].Value is not("60" or "120"))clarification=T("Choose a 60- or 120-minute session. Other filters are saved.","اختار ساعة أو ساعتين؛ باقي الفلاتر محفوظة.");
            }
        }
        state.Filters=f;
        if(clarification!=null||intent=="clarify")
        {
            state.PendingRequest??=AssistantPlanner.Redact(request.Message);state.Intent=f.Kind==null?state.Intent:"search";
            if(attributes.Count>0)state.PendingAttributes=attributes.ToArray();
            return Finish(new(clarification??T("Please clarify what you want to change; I have kept the current request.","وضحلي شو بدك تغيّر؛ الطلب الحالي محفوظ."),f,new([],0,1,0),plan.Mode,false,state.Topic,[],"clarify"));
        }
        if(intent is "greeting" or "guide" or "private" or "refuse" or "general")
        {
            var local=fallback.Local(new(){Message=request.Message,Context=f,Topic=state.Topic});
            var topic=intent=="private"?local.Topic:intent=="guide"&&retrieved.Score>=3?retrieved.Entry.Id:knowledge.Find(plan.Topic)!=null?plan.Topic:local.Topic;
            var answer=intent=="general"&&plan.Mode=="ollama"
                ?await tools.Reply(new(){Message=request.Message},user,ct)
                :await tools.Execute(new(){Message=request.Message,Context=f,Location=request.Location},new(){Intent=intent,Topic=topic,Mode=plan.Mode},user,ct);
            state.Topic=topic;return Finish(answer with { Filters=f });
        }
        state.PendingRequest=null;state.Intent=intent;state.Topic=plan.Topic;
        var lookup=Clone(f);lookup.Limit=null;
        AssistantResults results;
        var refs=isDetail||selection is "selected" or "first" or "second" or "compare"?state.Selected.Length>0?state.Selected:state.Previous:[];
        if(selection=="cheapest"&&state.Previous.Length>0&&!newSubject)refs=state.Previous;
        if(selection=="closestCompletion"&&state.Previous.Length>0&&!newSubject)refs=state.Previous;
        if(selection is "first" or "second"){var index=selection=="first"?0:1;refs=state.Previous.Skip(index).Take(1).ToArray();}
        if(isDetail&&state.Selected.Length==0&&refs.Length>1&&selection is "none" or "selected"&&!Regex.IsMatch(q,"كلهم|كلها|كل واحد|فيهم|each|all|compare"))
        {
            state.PendingRequest=AssistantPlanner.Redact(request.Message);state.PendingAttributes=attributes.ToArray();
            return Finish(new(T("Which result do you mean? Your search and question are saved.","أي نتيجة بتقصد؟ البحث وسؤالك محفوظين."),f,new([],0,1,0),plan.Mode,false,state.Topic,[],"clarify"));
        }
        if(refs.Length>0)
        {
            var items=new List<AssistantItem>();foreach(var item in refs){var one=await Query(new(){Kind=item.Kind,RecordId=item.Id},user,request,ct);items.AddRange(one.Items);}results=new(items,items.Count,1,0);
        }
        else if(intent=="nearby"&&request.Location==null)results=new([],0,1,0);
        else results=await Query(lookup,user,request,ct,intent=="nearby");
        var selected=results.Items.ToArray();
        if(selection=="closestCompletion")
        {
            selected=selected.Where(x=>x.Kind=="tournaments"&&x.Facts is {Capacity: not null,Registered:not null,Status:"Registration Open"}&&Remaining(x)>0).ToArray();
            if(selected.Length>0){var least=selected.Min(Remaining);selected=selected.Where(x=>Remaining(x)==least).ToArray();}
        }
        if(selection=="cheapest"&&selected.Length>0){var min=selected.Where(x=>x.PriceKnown).Select(x=>x.Price).DefaultIfEmpty().Min();selected=selected.Where(x=>x.PriceKnown&&x.Price==min).ToArray();}
        else if(!isDetail&&selection is not("compare" or "closestCompletion"))selected=selected.Take(f.Limit??6).ToArray();
        if(isDetail&&refs.Length==0&&selected.Length>1&&selection is not("cheapest" or "all" or "compare" or "closestCompletion"))
        {
            state.PendingRequest=AssistantPlanner.Redact(request.Message);
            return Finish(new(T("Which result do you mean? Your search and question are saved.","أي نتيجة بتقصد؟ البحث وسؤالك محفوظين."),f,new([],0,1,0),plan.Mode,false,state.Topic,[],"clarify"));
        }
        if(!isDetail||selection is "cheapest" or "closestCompletion" or "first" or "second")state.Selected=selection is "cheapest" or "closestCompletion" or "first" or "second"||selected.Length==1?selected.Select(x=>new AssistantEntity(x.Kind,x.Id)).Take(6).ToArray():[];
        state.PendingAttributes=[];
        if(!isDetail)state.Previous=results.Items.Select(x=>new AssistantEntity(x.Kind,x.Id)).Take(6).ToArray();
        var message=await Describe(selected,attributes,selection,results.Total,f,user,ar,ct);
        if(f.Kind=="fields"&&intent=="search"&&attributes.Count==0)message+=T($" Checked duration: {f.DurationMinutes} minutes{(requestedDuration==null&&before.Kind==null?" (default)":"")}. Prices are per hour; the booking page confirms the session total.",$" مدة الجلسة المفحوصة {f.DurationMinutes} دقيقة{(requestedDuration==null&&before.Kind==null?" (الافتراضية)":"")}. السعر المعروض للساعة؛ إجمالي الحجز بتأكد بصفحة الملعب.");
        if(intent=="nearby"&&request.Location==null)message=T("Tap Near me to grant location permission, or tell me a city for a city search without distances.","اضغط قريب مني للسماح بالموقع، أو احكيلي مدينة للبحث فيها بدون مسافات.");
        else if(intent=="nearby"&&selected.Length==0&&results.MissingCoordinates>0)message=T($"{results.MissingCoordinates} matching fields have no verified coordinates, so I cannot calculate nearby results. Tell me a city instead.",$"في {results.MissingCoordinates} ملاعب مطابقة بدون إحداثيات مؤكدة، فما بقدر أحدد قربها. احكيلي المدينة للبحث بدون مسافات.");
        if(hasGreeting)message=T("Hello! ","أهلًا! ")+message;
        var responseResults=attributes.Count>0?new AssistantResults([],selected.Length,1,results.MissingCoordinates):new(selected,selection is "cheapest" or "closestCompletion"?selected.Length:results.Total,1,results.MissingCoordinates);
        return Finish(new(message,f,responseResults,plan.Mode,intent=="nearby"&&request.Location==null,state.Topic,[],intent));

        AssistantReply Finish(AssistantReply reply)
        {
            if(reply.Intent is "search" or "nearby")state.Intent=reply.Intent;
            return reply with {ConversationToken=store.Write(state),Diagnostics=new(plan.Mode,reply.Intent,f,plan.Failure,timer.ElapsedMilliseconds),Trace=new(planner.Model,plan.Intent,plan.Kind,originalChanges,operations.ToArray(),state.PendingRequest!=null,modelTimer.ElapsedMilliseconds,timer.ElapsedMilliseconds)};
        }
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
        if(rows.Length==0)return T("No records match these filters. Your city, budget and time are still saved.","ما في نتائج مطابقة لهالشروط. المدينة والميزانية والموعد ما زالوا محفوظين.");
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
            var lead=selection=="cheapest"?T($"Lowest price: {rows[0].Price:0.##} JOD{(rows.Length>1?" (tied)":"")}.\n",$"أقل سعر {rows[0].Price:0.##} دينار{(rows.Length>1?" (خيارات متساوية)":"")}.\n"):selection=="closestCompletion"?T("Closest to filling, among registration-open tournaments with places remaining:\n","الأقرب للاكتمال بين البطولات المفتوحة اللي فيها أماكن متاحة:\n"):"";
            return lead+string.Join("\n",lines);
        }
        var noun=f.Kind switch{"tournaments"=>T("tournaments","بطولات"),"games"=>T("open games","مباريات مفتوحة"),"teams"=>T("teams","فرق"),"challenges"=>T("authorized team proposals","مقترحات لفريقك حسب صلاحياتك"),_=>T("fields","ملاعب")};
        var known=rows.Where(x=>x.PriceKnown&&x.Kind!="teams").ToArray();
        return selection=="cheapest"?T($"Lowest price: {rows[0].Price:0.##} JOD. {rows.Length} option(s) share it.",$"أقل سعر {rows[0].Price:0.##} دينار، وفي {rows.Length} خيارات بنفس السعر."):T($"Found {total} matching {noun}.",$"لقيت {total} {noun} مطابقة.")+(known.Length>0?T($" Minimum listed price: {known.Min(x=>x.Price):0.##} JOD.",$" أقل سعر بين الخيارات المعروضة {known.Min(x=>x.Price):0.##} دينار."):"");
    }
    static int Remaining(AssistantItem row)=>Math.Max(0,(row.Facts?.Capacity??0)-(row.Facts?.Registered??0)-(row.Facts?.Held??0));
    static string Label(AssistantItem row)=>row.Name+(string.IsNullOrWhiteSpace(row.Area)?"":" — "+row.Area)+(string.IsNullOrWhiteSpace(row.City)?"":"، "+row.City);
    static string Date(DateTimeOffset date,bool ar)=>date.ToOffset(TimeSpan.FromHours(3)).ToString("dddd d MMMM yyyy، h:mm tt",CultureInfo.GetCultureInfo(ar?"ar-JO":"en-GB"))+(ar?" بتوقيت عمّان":" Amman time");
    static string Status(string value,bool ar)=>!ar?value:value switch{"Registration Open"=>"التسجيل مفتوح","Registration Full"=>"التسجيل ممتلئ","Registration Closed"=>"التسجيل مغلق","Registration Not Open"=>"التسجيل لم يبدأ","In Progress"=>"جارية","Completed"=>"منتهية","Scheduled"=>"مجدولة","Awaiting payment"=>"بانتظار الدفع","Accepted"=>"مقبول","Pending"=>"بانتظار الرد","Rejected"=>"مرفوض","Confirmed"=>"مؤكد","Cancelled"=>"ملغي","Expired"=>"منتهي الصلاحية","Recruiting"=>"يستقبل لاعبين","Closed"=>"مغلق","Paid"=>"مدفوع",_=>value};
    // A model edit needs evidence in this turn. This prevents a valid JSON response from silently
    // adding a name search, direction, status, limit or booking duration that the user never asked for.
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
