using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Teams;
using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;
public sealed record AssistantLink(string Title,string Url);
public sealed record AssistantReply(string Message,AssistantFilters Filters,AssistantResults Results,string Mode,bool RequiresLocation,string Topic,IReadOnlyList<AssistantLink> Sources,string Intent,AssistantDiagnostics? Diagnostics=null,string? ResultsToken=null,string? ConversationToken=null,AssistantTurnTrace? Trace=null,AssistantExecutionTrace? Execution=null,string? Visual=null);
public sealed record AssistantDiagnostics(string Source,string Intent,AssistantFilters Filters,string? FallbackReason,long LatencyMs);
public sealed class AssistantOrchestrator(AssistantPlanner planner,AssistantTurnPlanner writer,AssistantKnowledgeService knowledge,AssistantDiscoveryService discovery,AssistantWebsiteReadService website,AssistantReferenceService references,KicksMvc.Services.Fields.FieldService ownerFields,BookingService bookings,TeamService teams,KicksMvc.Services.Payments.StripePaymentService payments,ILogger<AssistantOrchestrator> logger)
{
    public async Task<AssistantReply> Reply(AssistantRequest input,ClaimsPrincipal user,CancellationToken ct)
    {
        var timer=System.Diagnostics.Stopwatch.StartNew();
        var plan=await planner.Plan(input,ct);var reply=await Execute(input,plan,user,ct);
        logger.LogInformation("Assistant source={Source} intent={Intent} fallback={Fallback} latencyMs={Latency}",plan.Mode,reply.Intent,plan.FallbackReason,timer.ElapsedMilliseconds);
        return reply with { Diagnostics=new(plan.Mode,reply.Intent,reply.Filters,plan.FallbackReason,timer.ElapsedMilliseconds) };
    }
    public async Task<AssistantReply> Execute(AssistantRequest input,AssistantPlan plan,ClaimsPrincipal user,CancellationToken ct=default)
    {
        bool ar=Regex.IsMatch(input.Message,@"[\u0600-\u06ff]");string T(string en,string arabic)=>ar?arabic:en;
        var empty=new AssistantResults([],0,1,0);var links=new List<AssistantLink>();var results=empty;var message="";var f=plan.Filters;
        var entry=knowledge.Find(plan.Topic);
        var comparison=plan.Intent is "refuse" or "private" or "guide"?[]:references.Comparison(input);
        if(comparison.Count>0)
        {
            var rows=new List<AssistantItem>();
            foreach(var item in comparison)
            {
                var result=await Execute(new(){Message=input.Message},new(){Intent="search",Mode=plan.Mode,Filters=new(){Kind=item.Kind,RecordId=item.Id}},user,ct);
                rows.AddRange(result.Results.Items);
            }
            var comparisonResults=new AssistantResults(rows,rows.Count,1,0);
            return new(T("Here are the referenced results, rechecked against current data. Compare their listed prices, dates and status; eligibility is checked on entry.","هاي النتائج اللي حكينا عنها، بعد مراجعتها من البيانات الحالية. قارن السعر والموعد والحالة؛ الأهلية بتتأكد عند الدخول."),input.Context,comparisonResults,plan.Mode,false,plan.Topic,[],"search",ResultsToken:references.Issue(comparisonResults));
        }
        var reference=plan.Intent is "refuse" or "private" or "greeting" or "guide"?(Kind:(string?)null,Id:(int?)null,Ambiguous:false):references.Resolve(input);
        if(reference.Ambiguous)return new(T("Which result do you mean? Give its name or say first/second.","أي نتيجة بتقصد؟ احكي اسمها أو الأولى/الثانية."),input.Context,empty,plan.Mode,false,plan.Topic,[],"clarify");
        if(reference.Id!=null){plan.Intent="search";f=new(){Kind=reference.Kind,RecordId=reference.Id};if(f.Kind=="tournaments"&&Regex.IsMatch(AssistantKnowledgeService.Normalize(input.Message),"(?:بقدر|اقدر|can i).*(?:اسجل|اشارك|register|join)"))f.Status="eligible";}
        try
        {
            switch(plan.Intent)
            {
                case "greeting": message=Regex.IsMatch(input.Message,"thank|شكرا|شكراً",RegexOptions.IgnoreCase)?T("You're welcome! What else would you like to know?","العفو! شو كمان بتحب تعرف؟"):T("Hi! I can help you find a game or explain how KICKS works. What would you like to do?","أهلاً! بقدر أساعدك تلاقي لعبتك أو أشرحلك كيف تستخدم KICKS. شو حاب تعمل؟");f=new();break;
                case "guide":
                    if(entry is null){message=Clarify(ar,input,f);break;}
                    var guidanceEntries=plan.RecommendFeatures?new[]{"game","join-team","teams","challenge","tournament","field-catalogue"}.Concat(plan.Topics).Select(knowledge.Find).Where(e=>e!=null).Select(e=>e!).DistinctBy(e=>e.Id).ToArray():knowledge.GuidanceTopics(input.Message,plan.Topics,entry.Id);
                    var comparisonGuide=AssistantKnowledgeService.IsComparison(input.Message);
                    var written=await writer.ComposeGuidance(input.Message,guidanceEntries,ct,plan.RecommendFeatures?input.Context:null,plan.Goal,plan.RecommendFeatures);
                    if(written is null){plan.Mode="fallback";plan.FallbackReason=writer.GuidanceFailure;}
                    // Offline coverage remains deterministic and uses only the selected reviewed topics.
                    var sections=written??guidanceEntries.Take(plan.RecommendFeatures?1:guidanceEntries.Count).Select(e=>
                    {
                        var facts=ar?e.Ar:e.En;var steps=ar?e.StepsAr:e.StepsEn;
                        var summary=Regex.Split(facts,@"(?<=[.!؟])\s+").FirstOrDefault()??facts;
                        return new AssistantTurnPlanner.GuideSection(e.Id,summary,comparisonGuide?summary:"",steps?.FirstOrDefault()??summary);
                    }).ToArray();
                    message=string.Join("\n\n",sections.Select(section=>AssistantKnowledgeService.Title(section.Topic,ar)+"\n"+section.Explanation+"\n"+(plan.RecommendFeatures?T("Next step: ","الخطوة التالية: "):T("When to use: ","متى تستخدمه؟ "))+section.WhenToUse));
                    if(comparisonGuide)message+="\n\n"+T("Key differences","أهم الفروقات")+"\n"+string.Join("\n",sections.Select(section=>AssistantKnowledgeService.Title(section.Topic,ar)+": "+section.Difference));
                    if(plan.RecommendFeatures){plan.Topic=sections[0].Topic;guidanceEntries=sections.Select(s=>knowledge.Find(s.Topic)!).ToArray();}
                    foreach(var e in guidanceEntries)if(!links.Any(l=>l.Url==e.Href))links.Add(new(LinkTitle(e.Id,ar),e.Href));
                    return new(message,new(),empty,plan.Mode,false,plan.Topic,links,"guide",new(plan.Mode,"guide",new(),plan.FallbackReason,0));
                case "private":
                    if(user.Identity?.IsAuthenticated!=true||!int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier),out var actor)){message=T("Sign in to view your own account information. I cannot access someone else's records.","سجّل دخول حتى تشوف بيانات حسابك فقط. ما بقدر أعرض بيانات شخص ثاني.");links.Add(new(T("Sign in","تسجيل الدخول"),"/Pages/Auth/login.html"));break;}
                    if(plan.Topic=="payment")
                    {
                        if(!user.IsInRole("player")){message=user.IsInRole("owner")?T("Payments for your pitches' bookings are on your owner dashboard: open Bookings and see the revenue section.","دفعات حجوزات ملاعبك بتلاقيها بلوحة المالك: افتح الحجوزات وشوف قسم الإيرادات."):user.IsInRole("admin")?T("Review every payment from the admin dashboard, under Payment review.","بتراجع كل الدفعات من لوحة الإدارة، بقسم مراجعة المدفوعات."):T("Sign in with the player account that paid to see its payments.","سجّل دخول بحساب اللاعب اللي دفع حتى تشوف دفعاته.");break;}
                        var states=await payments.AssistantStatuses(actor);
                        results=new(states.Select(p=>new AssistantItem("payments",0,p.Description,"","","",p.AmountJod,"","/payments/"+p.Id,p.CreatedAt,p.Status+(p.FinancialReview?" · Manual financial review":""),null)).ToArray(),states.Count,1,0);
                        message=states.Count==0?T("You have no payments on your account yet.","ما في دفعات على حسابك لسا."):T("Here are the latest payments on your account.","هاي آخر الدفعات على حسابك.");break;
                    }
                    if(plan.Topic=="owner-fields")
                    {
                        if(!user.IsInRole("owner")){message=T("Only the field owner can view their managed fields.","إدارة الملاعب الخاصة متاحة لحساب المالك فقط.");break;}
                        var own=await ownerFields.ListAsync(new(),actor);
                        results=new(own.Items.Select(v=>new AssistantItem("fields",v.Id,v.Name,v.City,v.Area,v.Type,v.Price,v.Photo,"/Pages/Dashboard/owner.html#fields",null,v.IsArchived?"Archived":"Published",null)).ToArray(),own.Total,own.Page,0);
                        message=T($"You manage {own.Total} fields. Use your Fields page to edit or archive them.",$"عندك {own.Total} ملعب بإدارتك. التعديل والأرشفة من صفحة ملاعبك.");break;
                    }
                    if(plan.Topic=="teams"&&user.IsInRole("player")){results=await TeamResults(actor,new TeamListInput{Tab="my"});message=T($"Found {AssistantCounts.Phrase("teams",results.Total,false)} linked to your account.",$"لقيت {AssistantCounts.Phrase("teams",results.Total,true)} مرتبطة بحسابك.");break;}
                    if(!user.IsInRole("player")&&!user.IsInRole("owner")){message=T("This personal booking tool is for players and field owners. Use your authorized dashboard for admin records.","أداة حجوزاتي للاعب والمالك. سجلات الإدارة من لوحة المشرف المصرّح له.");break;}
                    // The question may ask for one group: cancelled, upcoming or past bookings.
                    var group=Regex.IsMatch(input.Message,"ملغ|cancel",RegexOptions.IgnoreCase)?"cancelled":Regex.IsMatch(input.Message,"قادم|جاي|upcoming|coming|next",RegexOptions.IgnoreCase)?"upcoming":Regex.IsMatch(input.Message,"سابق|منتهي|قديم|past|previous|history",RegexOptions.IgnoreCase)?"history":"all";
                    var page=await bookings.ListAsync(actor,user.IsInRole("owner"),new BookingListInput{Period=group=="cancelled"?"history":group,Search=group=="cancelled"?"Cancelled":null});
                    results=new(page.Items.Select(b=>new AssistantItem("bookings",b.Id,b.FieldName,b.City,b.Area,"",b.Price,"",Dashboard(user)+"#bookings",b.StartsAt,b.Status+" · Payment: "+b.PaymentStatus+(b.FinancialReview?" · Manual financial review":""),null)).ToArray(),page.Total,page.Page,0);links.Add(new(T("Open your bookings","افتح حجوزاتك"),Dashboard(user)+"#bookings"));
                    string ArCount(int n,string adj1,string adjN)=>n==2?"حجزين"+(adj1==""?"":" "+adj1+"ين"):n>=3&&n<=10?$"{n} حجوزات"+(adjN==""?"":" "+adjN):$"{n} حجز"+(adj1==""?"":" "+adj1);
                    var (en1,ar1,arN)=group switch{"cancelled"=>("cancelled","ملغي","ملغية"),"upcoming"=>("upcoming","قادم","قادمة"),"history"=>("past","سابق","سابقة"),_=>("","","")};
                    if(group!="all"){message=page.Total==0?T($"You have no {en1} bookings.",$"ما عندك حجوزات {arN}."):page.Total==1?T($"You have one {en1} booking. Here it is.",$"عندك حجز واحد {ar1}، وهاي تفاصيله."):T($"You have {page.Total} {en1} bookings. Here are the latest.",$"عندك {ArCount(page.Total,ar1,arN)}، وهاي آخرها.");break;}
                    message=page.Total==0?T("You have no bookings yet. Want me to help you find a pitch?","ما عندك حجوزات لسا. بدك أساعدك تلاقي ملعب؟"):page.Total==1?T("You have one booking on your account. Here it is with its status.","عندك حجز واحد بحسابك، وهاي حالته."):T($"You have {page.Total} bookings on your account. Here are the latest, with the status of each one.",$"عندك {ArCount(page.Total,"","")} بحسابك، وهاي آخرها مع حالة كل واحد.");break;
                case "search": case "nearby":
                    if(f.MinPrice!=null&&f.MaxPrice!=null&&(f.MinPrice>f.MaxPrice||f.MinPrice==f.MaxPrice&&(f.MinPriceExclusive||f.MaxPriceExclusive))){message=T("The minimum and maximum conflict. Which price range do you want?","الحد الأدنى والأعلى متعارضين. شو نطاق السعر اللي بدك إياه؟");plan.Intent="clarify";break;}
                    if(!(f.Kind=="tournaments"&&f.Status is "completed" or "all")&&f.Date<DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime)){message=T("That date is in the past. Which future date should I check?","التاريخ بالماضي. لأي يوم جاي بدك أفحص؟");plan.Intent="clarify";break;}
                    if(plan.Intent=="nearby"&&input.Location==null){message=T("Tap Near me to share your location for this search, or tell me your city.","اضغط قريب مني عشان تستخدم موقعك لهالبحث، أو احكيلي المدينة.");break;}
                    if(f.Kind==null){message=Clarify(ar,input,f);plan.Intent="clarify";break;}
                    if(f.Kind=="challenges")
                    {
                        if(plan.Intent=="nearby"){message=T("Challenge proposals are scoped to your captain account. Choose a city to filter them; nearby discovery supports fields, games and tournaments.","التحديات حسب حساب الكابتن. احكي المدينة لتصفيتها؛ البحث القريب مدعوم للملاعب والمباريات والبطولات.");break;}
                        if(user.Identity?.IsAuthenticated!=true||!user.IsInRole("player")||!int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier),out var captain))
                        {message=T("Challenge proposals are between specific captains. Sign in as a player captain to view your sent/received proposals; there is no public join-any-challenge board.","التحديات مقترحات بين كباتن فرق محددة. سجّل دخول بحساب لاعب كابتن عشان تشوف المرسل والمستلم؛ ما في قائمة عامة ينضم إلها أي فريق.");links.Add(new(T("Team challenges","تحديات الفرق"),"/Pages/Challenges/challenges.html"));break;}
                        results=await website.Challenges(captain,f,ct);
                    }
                    else if(f.Kind=="tournaments")
                    {
                        var registrationActor=user.IsInRole("player")&&int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier),out var player)?player:0;
                        if(f.Status=="eligible"&&registrationActor==0){message=T("Sign in with your player captain account to check your team's registration eligibility.","سجّل دخول بحساب اللاعب الكابتن حتى أفحص أهلية فريقك للتسجيل.");break;}
                        results=await website.Tournaments(f,plan.Intent=="nearby"?input.Location:null,ct,actor:registrationActor);
                    }
                    else if(f.Kind=="teams")
                    {
                        if(input.Location!=null&&plan.Intent=="nearby"){message=T("Teams do not have exact pitch coordinates. Tell me a city to find teams.","الفرق ما إلها إحداثيات ملعب دقيقة. احكيلي المدينة عشان ألاقي فرق.");break;}
                        if(f.RecordId is int teamId)
                        {
                            var team=JsonSerializer.SerializeToElement(await teams.Detail(0,teamId));
                            results=new([new("teams",teamId,team.GetProperty("Name").GetString()!,team.GetProperty("City").GetString()!,team.GetProperty("Area").GetString()??"",team.GetProperty("Format").GetString()!,0,team.GetProperty("Logo").GetString()??"","/Pages/Teams/teams.html?team="+teamId,null,team.GetProperty("Members").GetArrayLength()+" / "+team.GetProperty("Capacity").GetInt32()+" players",null)],1,1,0);
                        }
                        else results=await TeamResults(0,new(){Search=f.Search,City=f.City,Format=f.Format,Recruiting=false},f.ExcludeCity);
                    }
                    else results=await discovery.Search(f,1,plan.Intent=="nearby"?input.Location:null,ct,f.Limit??6);
                    message=results.Total==0?T("No verified matches for these filters. Would you like to change the city, date or budget?","ما لقيت نتائج مؤكدة بهاي الشروط. بتحب تغيّر المدينة أو اليوم أو الميزانية؟"):T($"Found {results.Total} matching results. Availability and eligibility are rechecked when you book or join.",$"لقيت {results.Total} نتيجة مطابقة. التوفر والأهلية بتتأكد مجددًا وقت الحجز أو الانضمام.");
                    if(results.Items.Count>0&&f.Limit==1)message=T($"The cheapest matching option is {results.Items[0].Name}, at {results.Items[0].Price} JOD.",$"أرخص خيار مطابق هو {results.Items[0].Name} بسعر {results.Items[0].Price} دينار.");
                    if(results.Items.Count>0&&f.Kind=="fields")message+=T($" Matching {f.City??"all cities"}, {f.Format??"any format"}; prices shown per hour. Cheapest first.",$" حسب {f.City??"كل المدن"} ونظام {f.Format??"أي عدد لاعبين"}؛ السعر للساعة، والنتائج من الأرخص.");
                    if(f.MinPrice!=null||f.MaxPrice!=null)message+=T($" Budget: {(f.MinPrice!=null?(f.MinPriceExclusive?"> ":">= ")+f.MinPrice:"")} {(f.MaxPrice!=null?(f.MaxPriceExclusive?"< ":"<= ")+f.MaxPrice:"")} JOD.",$" شرط السعر: {(f.MinPrice!=null?(f.MinPriceExclusive?"> ":">= ")+f.MinPrice:"")} {(f.MaxPrice!=null?(f.MaxPriceExclusive?"< ":"<= ")+f.MaxPrice:"")} دينار.");
                    if(f.Date!=null)message+=T($" Date: {f.Date:yyyy-MM-dd}; {(f.ExactTime?"at":"from")} {f.After??"any available time"}, {f.DurationMinutes} minutes, Amman time.",$" اليوم: {f.Date:yyyy-MM-dd}؛ {(f.ExactTime?"الساعة":"من الساعة")} {f.After??"أي وقت متاح"}، لمدة {f.DurationMinutes} دقيقة بتوقيت عمّان.");
                    if(results.MissingCoordinates>0)message+=T($" {results.MissingCoordinates} venues lacked exact coordinates and were excluded.",$" تم استبعاد {results.MissingCoordinates} ملعب بدون إحداثيات دقيقة.");break;
                case "general":
                    var answer=plan.GeneralAnswer;
                    if(string.IsNullOrWhiteSpace(answer)||answer.Length>1200||Regex.IsMatch(answer,"kicks|كيكس",RegexOptions.IgnoreCase)||Regex.IsMatch(answer,@"https?://|www\.|<|\]\(")){message=T("General knowledge answers need the language model, which is unavailable for this request. I can still explain KICKS using verified project knowledge.","الإجابة العامة بحاجة للـ model وهو مش متاح لهالطلب. بقدر أشرح KICKS من معلومات المشروع المتحققة.");break;}
                    message=T("General knowledge (not verified KICKS information):\n","معلومة عامة، مش معلومة متحققة من KICKS:\n")+answer;break;
                case "refuse":message=T("I cannot expose private data, execute SQL, reveal secrets or bypass permissions. I can explain the authorized website workflow.","ما بقدر أكشف بيانات خاصة أو أنفذ SQL أو أسرار أو أتجاوز الصلاحيات. بقدر أشرحلك المسار المسموح بالموقع.");f=new();break;
                default:message=Clarify(ar,input,f);f=new();break;
            }
        }
        catch(Exception e)when(e is Microsoft.Data.SqlClient.SqlException or Microsoft.EntityFrameworkCore.DbUpdateException or BookingRuleException or TeamRuleException or KicksMvc.Services.Activities.ActivityException)
        {logger.LogWarning("Assistant read tool failed: {Type}",e.GetType().Name);results=empty;message=T("Live data is unavailable right now. Please retry; I cannot confirm results or availability.","البيانات الحالية مش متاحة الآن. جرّب كمان مرة؛ ما بقدر أؤكد نتائج أو توفر.");}
        return new(message,f,results,plan.Mode,plan.Intent=="nearby"&&input.Location==null,plan.Topic,links,plan.Intent,ResultsToken:plan.Intent=="private"?null:references.Issue(results));
    }
    async Task<AssistantResults> TeamResults(int actor,TeamListInput input,string? excludeCity=null)
    {
        if(excludeCity!=null)
        {
            var collected=new List<AssistantItem>();int total;var page=1;
            do{input.Page=page;var part=await TeamResults(actor,input);total=part.Total;collected.AddRange(part.Items.Where(x=>x.City!=excludeCity));if(page>=1000&&page*12<total)throw new TeamRuleException("Choose a narrower team search.");}while(page++*12<total);
            return new(collected.Take(6).ToArray(),collected.Count,1,0);
        }
        var data=JsonSerializer.SerializeToElement(await teams.List(actor,input));
        var rows=data.GetProperty("Items").EnumerateArray().Select(x=>new AssistantItem("teams",x.GetProperty("Id").GetInt32(),x.GetProperty("Name").GetString()!,x.GetProperty("City").GetString()!,x.GetProperty("Area").GetString()??"",x.GetProperty("Format").GetString()!,0,x.GetProperty("Logo").GetString()??"","/Pages/Teams/teams.html?team="+x.GetProperty("Id").GetInt32(),null,x.GetProperty("Open").GetBoolean()?"Recruiting":"Closed",null)).ToArray();
        return new(rows,data.GetProperty("Total").GetInt32(),data.GetProperty("Page").GetInt32(),0);
    }
    static string Clarify(bool ar,AssistantRequest input,AssistantFilters filters)
    {
        if(filters.MinPrice!=null&&filters.MaxPrice!=null&&filters.MinPrice>=filters.MaxPrice)return ar?"حدود السعر متعارضة. شو أقل وأعلى سعر مناسب إلك؟":"The price bounds conflict. What minimum and maximum do you want?";
        var normalized=AssistantKnowledgeService.Normalize(input.Message);
        if(Regex.IsMatch(normalized,"usd|dollars?|eur|euros?|دولار|يورو"))return ar?"فلاتر الأسعار بالمساعد بالدينار الأردني. كم ميزانيتك بالدينار؟ تحويل الدفع للدولار بيظهر بصفحة مراجعة Stripe.":"Assistant price filters use JOD. What is your budget in JOD? Stripe's USD conversion appears on the payment review page.";
        var time=Regex.Match(AssistantAiService.NormalizeNumbers(input.Message).ToLowerInvariant(),@"(?:at|after|الساعه|الساعة|بعد)\s*(\d{1,2})(?::(\d{2}))?\s*(pm|am|in the evening|at night|tonight|evening|night|بالليل|الليل|ليلا|بالمسا|المسا|مسا|مساء|الفجر|فجر|الصبح|صباح)?");
        if(time.Success&&(int.Parse(time.Groups[1].Value)>23||time.Groups[2].Success&&int.Parse(time.Groups[2].Value)>59||int.Parse(time.Groups[1].Value)<=12&&!time.Groups[2].Success&&!time.Groups[3].Success))return ar?"وضحلي الوقت: صباح ولا مسا؟ اكتب ساعة صحيحة مثل 20:00، واذكر اليوم.":"Please clarify the time: AM or PM? Use a valid time such as 20:00 and include the date.";
        if(Regex.IsMatch(normalized,"ميزاني|دينار|budget|under|below|اقل من|اكثر من")&&filters.MinPrice==null&&filters.MaxPrice==null&&!Regex.IsMatch(normalized,"بدون ميزاني|no budget|any budget|remove.*budget"))return ar?"ما قدرت أحدد شرط السعر بثقة. كم الحد أو الميزانية بالدينار؟":"I could not reliably read the price constraint. What limit or budget in JOD should I use?";
        if(filters.After!=null&&filters.Date==null)return ar?"لأي يوم بدك أفحص الساعة المحددة؟":"Which date should I check for that time?";
        var q=AssistantKnowledgeService.Normalize(input.Message);
        if(Regex.IsMatch(q,"with.*(?:parking|showers|rating)|indoor|covered|مسقوف|مغلق|بتقييم|مع.*مواقف"))return ar?"هذا الشرط مش مربوط كفلتر بالمساعد حاليًا. بتقدر تتأكد من المرافق والتفاصيل بصفحة الملعب؛ بتحب أبحث بالمدينة والسعر فقط؟":"That requirement is not an assistant filter yet. Check facilities on the field details page; would you like to search by city and price only?";
        if(filters.Kind=="fields"&&filters.Date==null&&Regex.IsMatch(q,"available|availability|no conflicts|فاضي|متاح|بدون تعارض"))return ar?"لأي يوم ومدة بدك أفحص التوفر؟ الحجز ساعة أو ساعتين.":"Which date and duration should I check for availability: 60 or 120 minutes?";
        var duration=Regex.Match(q,@"(\d+)\s*(minutes|min\b|دقيقه)");
        if(duration.Success&&duration.Groups[1].Value is not("60" or "120"))return ar?"الحجز ساعة أو ساعتين فقط. أي مدة بدك؟":"Bookings support 60 or 120 minutes. Which duration would you like?";
        var date=Regex.Match(input.Message,@"\d{4}-\d{2}-\d{2}");
        if(date.Success&&!DateOnly.TryParseExact(date.Value,"yyyy-MM-dd",out _))return ar?"هذا التاريخ مش صحيح. لأي يوم فعلي بدك أبحث؟":"That is not a valid calendar date. Which date should I check?";
        return ar?"بتدور على ملعب، مباراة، بطولة أو فريق؟ أو بدك شرح لخطوة بالموقع؟ وضّحلي قصدك عشان ما أعطيك نتائج مش مناسبة.":"Are you looking for a field, game, tournament or team, or help with a website step? Please clarify so I do not show unrelated results.";
    }
    static string LinkTitle(string topic,bool ar)=>(ar?"افتح ":"Open ")+AssistantKnowledgeService.Title(topic,ar);
    static string Dashboard(ClaimsPrincipal user)=>user.IsInRole("owner")?"/Pages/Dashboard/owner.html":user.IsInRole("admin")?"/Pages/Dashboard/admin.html":"/Pages/Dashboard/player.html";
}

