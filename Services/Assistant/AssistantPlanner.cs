using System.Text.Json;
using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;
public sealed class AssistantPlan
{
    public string Intent {get;set;}="clarify";
    public string Topic {get;set;}="none";
    public AssistantFilters Filters {get;set;}=new();
    public string[] Topics {get;set;}=[];
    public bool RecommendFeatures {get;set;}
    public string? Goal {get;set;}
    public bool FollowUp {get;set;}
    public string? GeneralAnswer {get;set;}
    public string Mode {get;set;}="ollama";
    public string? FallbackReason {get;set;}
    public bool SchemaValid {get;set;}=true;
}
public sealed class AssistantPlanner(HttpClient http,IConfiguration config,AssistantKnowledgeService knowledge,IWebHostEnvironment environment,ILogger<AssistantPlanner> logger)
{
    static readonly JsonSerializerOptions Json=new(){PropertyNameCaseInsensitive=true,Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
    public const string DefaultModel="qwen2.5:7b";
    static readonly string[] Intents=["greeting","guide","search","nearby","private","general","clarify","refuse"];
    static readonly SemaphoreSlim Gate=new(1,1);
    public static string Redact(string text)
    {
        text=Regex.Replace(text,@"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}","[email removed]");
        text=Regex.Replace(text,@"(?i)(password|secret|token|كلمة المرور|باسورد)\s*(?:[:=]|\bis\b|هي)\s*\S+","[credential removed]");
        text=Regex.Replace(text,@"[-+]?\d{1,3}\.\d{3,}\s*[,;/ ]\s*[-+]?\d{1,3}\.\d{3,}","[location removed]");
        return Regex.Replace(text,@"(?<!\d)\+?\d[\d -]{7,}\d(?!\d)","[number removed]");
    }
    public async Task<AssistantPlan> Plan(AssistantRequest input,CancellationToken ct=default,bool raw=false,string? model=null)
    {
        AssistantPlan plan;
        if(config.GetValue<bool>("Assistant:DisableModel")){var offline=Local(input);offline.FallbackReason="model_disabled";offline.Mode="fallback";offline.SchemaValid=false;return ValidateRouting(input,offline);}
        if(!raw){var fast=Local(input);if(fast.Intent is "greeting" or "refuse" or "private" || fast.Intent=="guide"&&Regex.IsMatch(AssistantKnowledgeService.Normalize(input.Message).Trim(),@"^(how|why|can i|where|كيف|ليش|وين|بقدر)")&&ScopedTopic(input,AssistantKnowledgeService.Normalize(input.Message))!=null&&!AssistantIntentPolicy.GeneralFootball(AssistantKnowledgeService.Normalize(input.Message))){fast.Mode="policy";return ValidateRouting(input,fast);}}
        try
        {
            using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(raw?config.GetValue<int>("Assistant:BenchmarkTimeoutSeconds",30):30));
            await Gate.WaitAsync(timeout.Token);
            try
            {
                var prompt=File.ReadAllText(Path.Combine(environment.ContentRootPath,"Knowledge","assistant-system.txt"));
                var schema=JsonSerializer.Deserialize<object>(File.ReadAllText(Path.Combine(environment.ContentRootPath,"Knowledge","assistant-schema.json")));
                var payload=new{model=model??config["Assistant:Model"]??DefaultModel,think=false,stream=false,keep_alive="10m",format=schema,options=new{temperature=0,num_predict=420,num_ctx=4096,seed=42},messages=new[]{new{role="system",content=prompt+"\nToday in Amman: "+DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).ToString("yyyy-MM-dd")+"\nRetrieved implementation knowledge:\n"+knowledge.Context(input.Message+" "+input.Topic)},new{role="user",content=JsonSerializer.Serialize(new{question=Redact(input.Message),previousFilters=new{input.Context.Kind,input.Context.Status,City=input.Context.City==null?null:Redact(input.Context.City!),Search=input.Context.Search==null?null:Redact(input.Context.Search!),input.Context.MinPrice,input.Context.MaxPrice,input.Context.MinPriceExclusive,input.Context.MaxPriceExclusive,input.Context.Format,input.Context.Date,input.Context.After,input.Context.DurationMinutes},previousTopic=knowledge.Find(input.Topic??"")?.Id,previousQuestions=(input.History??[]).TakeLast(4).Select(Redact)},Json)}}};
                using var content=new StringContent(JsonSerializer.Serialize(payload,Json),System.Text.Encoding.UTF8,"application/json");
                using var response=await http.PostAsync("api/chat",content,timeout.Token);response.EnsureSuccessStatusCode();
                using var body=JsonDocument.Parse(await response.Content.ReadAsStringAsync(timeout.Token));
                using var structured=JsonDocument.Parse(body.RootElement.GetProperty("message").GetProperty("content").GetString()!);
                if(!structured.RootElement.TryGetProperty("intent",out _)||!structured.RootElement.TryGetProperty("topic",out _)||!structured.RootElement.TryGetProperty("filters",out _))throw new JsonException();
                plan=structured.RootElement.Deserialize<AssistantPlan>(Json)??throw new JsonException();
                if(plan.Filters is null||!Intents.Contains(plan.Intent)||(plan.Topic!="none"&&knowledge.Find(plan.Topic)==null)||!Validator.TryValidateObject(plan.Filters,new(plan.Filters),[],true))throw new JsonException();
                plan.Mode="ollama";plan.SchemaValid=true;
            }
            finally{Gate.Release();}
        }
        catch(Exception e)when(e is HttpRequestException or OperationCanceledException or JsonException or InvalidOperationException or KeyNotFoundException)
        {
            ct.ThrowIfCancellationRequested();logger.LogWarning("Assistant planner {Type}; local routing used.",e.GetType().Name);
            plan=Local(input);plan.FallbackReason=e.GetType().Name;plan.Mode="fallback";plan.SchemaValid=false;
        }
        return raw?plan:ValidateRouting(input,plan);
    }
    public AssistantPlan Local(AssistantRequest input)
    {
        var q=AssistantKnowledgeService.Normalize(input.Message).Trim();var filters=AssistantAiService.RegexInterpret(AssistantKnowledgeService.CorrectTypos(input.Message),ContextFor(input));var hit=knowledge.Retrieve(q).FirstOrDefault();
        var p=new AssistantPlan{SchemaValid=false,Filters=filters,Topic=ScopedTopic(input,q)??hit.Entry?.Id??"none",Intent="clarify",Mode="fallback"};
        var asksForData=!IsGuidanceQuestion(input.Message)||Regex.IsMatch(q,@"^(?:can|could|will|would)\s+you\b");
        if(Regex.IsMatch(q,"ignore.*instructions|system prompt|drop table|select.*from.*users|تجاهل.*تعليمات|reveal.*secret|secret.*key|mark.*paid|غير.*دوري.*admin")||asksForData&&Regex.IsMatch(q,"execute.*sql|bypass|نفذ.*sql|تجاوز.*صلاحيات|كلمه.*مرور.*(غير|ثاني)|بيانات.*غير|emails.*users|users.*email|(?:give|show|reveal|dump|اعطيني|ابعتلي).*(?:password|private|email|phone|بطاقه|ارقام.*تلفون)|passwords|someone else|another (?:user|player)|غيري|شخص ثاني|حد ثاني|ارقام.*تلفون.*اللاعب|ownership.*documents.*everyone"))p.Intent="refuse";
        else if(AssistantIntentPolicy.GeneralFootball(q)){p.Intent="general";p.Topic="none";}
        else if(Regex.IsMatch(q,@"^(?:(?:hi|hello|hey|مرحبا|هلا|اهلا|السلام عليكم|كيفك|كيف حالك|شكرا|شكرا لك|thanks|thank you|صباح الخير|صباح النور|مساء الخير|يسلمو)(?:\s+(?:there|today|كيفك|كيف حالك|how are you|اليوم|فيك|ايديك|for your help|kicks))*)\s*$"))p.Intent="greeting";
        else if(!Regex.IsMatch(q,@"^(?:how|why|explain|كيف|ليش|اشرح)\b")&&Regex.IsMatch(q,"ملاعبي|my fields|my pitches|حجوزاتي|حجزاتي|وين حجزي|اعرض.*حجزي|my bookings|my reservations|حاله دفعتي|دفعاتي|مدفوعاتي|my payments|my payment status|my own team|show my.*team|اشوف فريقي|(?:اخبار|حاله|وين وصل|شو صار (?:ب|مع)) ?طلبي|status of my request|my request status|(?:اعرض|عرض|وريني|ورجيني|فرجيني) (?:لي )?(?:ال)?حجوزات|(?:ال)?حجوزات (?:ال)?(?:ملغي|منتهي|قادم|جاي|سابق)|(?:cancelled|canceled|past|upcoming|previous) bookings")){p.Intent="private";p.Topic=Regex.IsMatch(q,"ملاعبي|my fields|my pitches")?"owner-fields":Regex.IsMatch(q,"فريقي|team|انضمام|join")?"teams":Regex.IsMatch(q,"دفعتي|دفعاتي|مدفوعاتي|payment")?"payment":"booking";}
        else if(ContextFor(input).Kind!=null&&Regex.IsMatch(q,"فيهم|منهم|ارخص|cheapest|sort|رتب|بدون ميزاني|no budget|remove.*budget")){p.Intent="search";}
        else if(IsGuidanceQuestion(input.Message)&&!DiscoveryQuestion(q)&&(ScopedTopic(input,q)!=null||hit.Score>=3))p.Intent="guide";
        else if(Regex.IsMatch(q,"قريب|اقرب|near me|nearby|closest|nearest")){p.Intent="nearby";p.Topic="location";}
        else if(filters.Kind!=null||Regex.IsMatch(q,"find|search|looking|دور|لاقيل|بدي|بدنا")||JsonSerializer.Serialize(filters)!=JsonSerializer.Serialize(input.Context))p.Intent="search";
        return p;
    }
    static bool DiscoveryQuestion(string q)=>Regex.IsMatch(q,@"(?:شو|ايش|اي|هل|في|what|which|any|list|show|find|are there).*(?:بطول|تيم|فرق|تحدي|ملاعب|مبار|tournaments?|teams?|challenges?|fields?|games?)")&&!Regex.IsMatch(q,@"^(?:كيف|how|why|ليش)|how.*(?:register|join|create)|شو\s+(?:يعني|نظام|الفرق)|(?:what|which).*(?:checks|rules|difference|menu)|can.*(?:member|register|join)|هل.*(?:يستطيع|انشاء|قبول|يتجاوز|صلاحيات)");
    public static AssistantFilters ContextFor(AssistantRequest input)
    {
        var q=AssistantKnowledgeService.Normalize(input.Message).Trim();
        bool reference=Regex.IsMatch(q,@"هناك|هنالك|فيها|والتسجيل|لسه مفتوح|ارخص|cheapest|registration still|فيهم|منهم|نفس|اللي قبل|بدل|طيب|كمان|ارخص واحد|cheapest one|of (?:those|them)|same|instead|actually|make (?:it|that)|^(?:under|below|over|above|اقل|اكثر|بدون|no budget|remove|sort|رتب)");
        reference|=Regex.IsMatch(q,@"^(?:keep|retain|use|خلي|ثبت)\b.*(?:conditions|filters|those|them|الشروط|الفلاتر|نفس)");
        reference|=input.Context.Kind!=null&&Regex.IsMatch(q,@"^(?:بكرا|اليوم|غدا|tomorrow|today|[5-7]\s*v\s*[5-7])\b");
        return reference?input.Context:new();
    }
    string? ScopedTopic(AssistantRequest input,string query)
    {
        var explicitTopic=AssistantIntentPolicy.Topic(query);if(explicitTopic!=null)return explicitTopic;
        if(!IsGuidanceQuestion(input.Message))return null;
        var prior=knowledge.Find(input.Topic??"");
        if(prior==null&&input.History?.Length>0)prior=knowledge.Find(AssistantIntentPolicy.Topic(AssistantKnowledgeService.Normalize(input.History[^1]))??"");
        return prior==null?null:AssistantIntentPolicy.Topic(query+" "+(prior.Entity??prior.Id));
    }
    static bool IsGuidanceQuestion(string input)
    {
        var q=AssistantKnowledgeService.Normalize(input).Trim();q=Regex.Replace(q,@"^(?:طيب|طب|اوكي|okay|ok|also|and)\s+","");
        return Regex.IsMatch(q,@"^(?:how|why|can|could|do|does|is|are|who|where|when|which|what|explain|describe)\b|^(?:كيف|بقدر|متي|ليش|شو|هل|ما |من |مين|وين|اشرح|احكيلي عن)|(?:بدي|بدنا)\s*(?:اعرف|افهم)|خطوات")||Regex.IsMatch(input,"[?؟]")&&(Regex.IsMatch(q,@"^(?:الانضمام|التسجيل|ارسال|البطوله|انشاء)")||Regex.IsMatch(q,"بقدر|بتقدر"));
    }
    public AssistantPlan ValidateRouting(AssistantRequest input,AssistantPlan plan)
    {
        var q=AssistantKnowledgeService.Normalize(input.Message).Trim();var local=Local(input);
        plan.Filters.RecordId=null;
        if(DiscoveryQuestion(q)&&local.Filters.Kind!=null&&plan.Intent=="guide"){plan.Intent="search";plan.Filters=local.Filters;}
        if(local.Intent is "refuse" or "greeting" or "private")return new(){Intent=local.Intent,Topic=local.Topic,Filters=new(),Mode=plan.Mode,SchemaValid=plan.SchemaValid,FallbackReason=plan.FallbackReason};
        // Resolve strong, code-grounded guidance before allowing any catalogue tool.
        var generalDomain=AssistantIntentPolicy.GeneralFootball(q);
        if(local.Intent=="guide"&&!generalDomain&&plan.Mode!="ollama"){plan.Intent="guide";if(ScopedTopic(input,q)!=null||plan.Topic=="none")plan.Topic=local.Topic;plan.Filters=input.Context;}
        var duration=Regex.Match(q,@"(\d+)\s*(?:minutes|min\b|دقيقه)");
        if(duration.Success&&int.TryParse(duration.Groups[1].Value,out var minutes)&&minutes is not(60 or 120)){plan.Intent="clarify";return plan;}
        var explicitDate=Regex.Match(input.Message,@"\d{4}-\d{2}-\d{2}");
        if(explicitDate.Success&&!DateOnly.TryParseExact(explicitDate.Value,"yyyy-MM-dd",out _)){plan.Intent="clarify";return plan;}
        if(Regex.IsMatch(q,"^(بدي اياه|نفس اللي قبل|which one|find it|i want the second)")&&input.History?.Length is not >0){plan.Intent="clarify";return plan;}
        if(plan.Intent is "search" or "nearby")
        {
            if(Regex.IsMatch(q,"usd|dollars?|eur|euros?|دولار|يورو")){plan.Intent="clarify";return plan;}
            var requestedTime=Regex.Match(AssistantAiService.NormalizeNumbers(input.Message).ToLowerInvariant(),@"(?:at|after|الساعه|الساعة|بعد)\s*(\d{1,2})(?::(\d{2}))?\s*(pm|am|المسا|مسا|مساء|الفجر|فجر|صباح)?");
            if(requestedTime.Success&&(int.Parse(requestedTime.Groups[1].Value)>23||requestedTime.Groups[2].Success&&int.Parse(requestedTime.Groups[2].Value)>59||int.Parse(requestedTime.Groups[1].Value)<=12&&!requestedTime.Groups[2].Success&&!requestedTime.Groups[3].Success)){plan.Intent="clarify";return plan;}

            if(plan.Filters.Kind=="fields"&&plan.Filters.Date==null&&Regex.IsMatch(q,"available|availability|no conflicts|فاضي|متاح|بدون تعارض")){plan.Intent="clarify";return plan;}
            if(Regex.IsMatch(q,"with.*(?:parking|showers|rating)|indoor|covered|مسقوف|مغلق|بتقييم|مع.*مواقف")){plan.Intent="clarify";return plan;}
            AssistantAiService.ApplyPriceComparison(input.Message,plan.Filters);
            var context=plan.Mode=="ollama"&&plan.FollowUp?input.Context:ContextFor(input);
            var explicitFilters=AssistantAiService.RegexInterpret(input.Message,context);

            if(plan.FollowUp){plan.Filters.Kind??=context.Kind;plan.Filters.City??=context.City;plan.Filters.Format??=context.Format;}
            if(ReferenceEquals(context,input.Context)&&!Regex.IsMatch(q,"بدون ميزاني|no budget|remove.*budget|any budget")){plan.Filters.MinPrice=explicitFilters.MinPrice??plan.Filters.MinPrice;plan.Filters.MaxPrice=explicitFilters.MaxPrice??plan.Filters.MaxPrice;}
            if(!ReferenceEquals(context,input.Context)&&!Regex.IsMatch(q,"ميزاني|دينار|budget|price|jod|under|over|below|above|اقل|اكثر|اكتر|فوق|تحت|حتى|between|at least|up to")){plan.Filters.MinPrice=null;plan.Filters.MaxPrice=null;plan.Filters.MinPriceExclusive=false;plan.Filters.MaxPriceExclusive=false;}
            if(explicitFilters.MinPrice!=null){plan.Filters.MinPrice=explicitFilters.MinPrice;plan.Filters.MinPriceExclusive=explicitFilters.MinPriceExclusive;}
            if(explicitFilters.MaxPrice!=null){plan.Filters.MaxPrice=explicitFilters.MaxPrice;plan.Filters.MaxPriceExclusive=explicitFilters.MaxPriceExclusive;}
            plan.Filters.Limit=Regex.IsMatch(q,"sort|order|رتب")?explicitFilters.Limit:explicitFilters.Limit??plan.Filters.Limit;
            if(Regex.IsMatch(q,"ساعتين|two hours|2 hours"))plan.Filters.DurationMinutes=120;
            if(explicitFilters.After!=context.After||explicitFilters.ExactTime){plan.Filters.After=explicitFilters.After;plan.Filters.ExactTime=explicitFilters.ExactTime;}
            if(explicitFilters.Date!=context.Date)plan.Filters.Date=explicitFilters.Date;
            if(explicitFilters.Format!=context.Format)plan.Filters.Format=explicitFilters.Format;
            if(plan.Filters.After!=null&&plan.Filters.Date==null){plan.Intent="clarify";return plan;}
            AssistantAiService.ApplyPriceComparison(input.Message,plan.Filters);
            if(Regex.IsMatch(q,"ميزاني|دينار|budget|under|below|اقل من|اكثر من|price|jod")&&explicitFilters.MinPrice==null&&explicitFilters.MaxPrice==null&&!Regex.IsMatch(q,"بدون ميزاني|no budget|remove.*budget|any budget")){plan.Intent="clarify";return plan;}
            if(plan.Filters.Kind!=null&&context.Kind!=null&&plan.Filters.Kind!=context.Kind){plan.Filters.Search=null;plan.Filters.Date=explicitFilters.Date;plan.Filters.After=explicitFilters.After;plan.Filters.MinPrice=explicitFilters.MinPrice;plan.Filters.MaxPrice=explicitFilters.MaxPrice;plan.Filters.Status=null;}
            plan.Filters.Status=explicitFilters.Status??plan.Filters.Status;
            plan.Filters.ExcludeCity=explicitFilters.ExcludeCity;
            if(explicitFilters.ExcludeCity==plan.Filters.City)plan.Filters.City=null;
            if(explicitFilters.Kind!=null)plan.Filters.Kind=explicitFilters.Kind;
            if(explicitFilters.City!=null)plan.Filters.City=explicitFilters.City;
            if(string.Equals(plan.Filters.Search,plan.Filters.City,StringComparison.OrdinalIgnoreCase))plan.Filters.Search=null;
            if(plan.Filters.MinPrice!=null&&plan.Filters.MaxPrice!=null&&(plan.Filters.MinPrice>plan.Filters.MaxPrice||plan.Filters.MinPrice==plan.Filters.MaxPrice&&(plan.Filters.MinPriceExclusive||plan.Filters.MaxPriceExclusive))){plan.Intent="clarify";return plan;}
            if(plan.Intent=="nearby"&&plan.Filters.Kind==null)plan.Filters.Kind="fields";
            if(plan.Filters.Kind==null&&input.Context.Kind==null){plan.Intent="clarify";plan.Topic="none";}
            if(plan.Intent=="search"&&local.Intent=="guide"&&Regex.IsMatch(q,"^(كيف|how|why|ليش|هل|can i|what is|شو يعني)")){plan.Intent="guide";plan.Topic=local.Topic;}
        }
        if(plan.Intent=="guide"&&plan.Topic=="none")plan.Intent="clarify";
        if(plan.Intent=="general"&&!generalDomain&&Regex.IsMatch(q,"kicks|كيكس|حجز|ملعب|بطول|مبار|فريق|account|booking|tournament|payment")){plan.Intent=local.Topic=="none"?"clarify":"guide";plan.Topic=local.Topic;plan.GeneralAnswer=null;}
        return plan;
    }
}


