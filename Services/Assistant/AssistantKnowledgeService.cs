using System.Text.Json;
using System.Text.RegularExpressions;
namespace KicksMvc.Services.Assistant;
public sealed record AssistantKnowledgeEntry(string Id,string Tags,string En,string Ar,string Href,string[] Evidence,string? Entity=null,string[]? StepsEn=null,string[]? StepsAr=null,string[]? Related=null);
public sealed class AssistantKnowledgeService
{
    public IReadOnlyList<AssistantKnowledgeEntry> Entries {get;}
    readonly Dictionary<string,string[]> tagsById;
    readonly Dictionary<string,string[]> textById;
    readonly Dictionary<string,int> documentFrequency;
    public AssistantKnowledgeService(IWebHostEnvironment environment)
    {
        using var json=JsonDocument.Parse(File.ReadAllText(Path.Combine(environment.ContentRootPath,"Knowledge","assistant-kb.json")));
        Entries=json.RootElement.GetProperty("entries").Deserialize<AssistantKnowledgeEntry[]>(new JsonSerializerOptions{PropertyNameCaseInsensitive=true})!;
        tagsById=Entries.ToDictionary(e=>e.Id,e=>Tokens(e.Id+" "+e.Tags));textById=Entries.ToDictionary(e=>e.Id,e=>Tokens(e.En+" "+e.Ar));documentFrequency=tagsById.Values.SelectMany(x=>x.Distinct()).GroupBy(x=>x).ToDictionary(g=>g.Key,g=>g.Count());
    }
    public AssistantKnowledgeEntry? Find(string id)=>Entries.FirstOrDefault(x=>x.Id==id);
    static readonly string[] Vocabulary=["fields","games","tournaments","bookings","reservations","booking","password","register","captain","refunds","login","pitch","teams","دخول","اذن","البطولات","ملاعب"];
    public static string CorrectTypos(string value)
    {
        value=Regex.Replace(value,@"[\u0640\u064B-\u065F\u0670]","");
        return Regex.Replace(value,@"[\p{L}]+",match=>{var word=match.Value.ToLowerInvariant();if(word.Length<4||Vocabulary.Contains(word)||word.EndsWith('ي')&&Vocabulary.Contains(word[..^1]))return match.Value;var candidates=Vocabulary.Where(x=>OneEdit(word,x)).Take(2).ToArray();return candidates.Length==1?candidates[0]:match.Value;});
    }
    static bool OneEdit(string a,string b)
    {
        if(Math.Abs(a.Length-b.Length)>1)return false;
        if(a.Length==b.Length){var different=Enumerable.Range(0,a.Length).Where(i=>a[i]!=b[i]).ToArray();return different.Length==1||different.Length==2&&different[1]==different[0]+1&&a[different[0]]==b[different[1]]&&a[different[1]]==b[different[0]];}
        var longer=a.Length>b.Length?a:b;var shorter=a.Length>b.Length?b:a;for(int i=0;i<longer.Length;i++)if(longer.Remove(i,1)==shorter)return true;return false;
    }
    public static string Normalize(string s)=>Regex.Replace(CorrectTypos(s.ToLowerInvariant()).Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ى','ي').Replace('ة','ه'),@"[^\p{L}\p{N}\s-]"," ");
    static string[] Tokens(string s)=>Normalize(s).Split(' ',StringSplitOptions.RemoveEmptyEntries).Where(x=>x.Length>1&&!new[]{"the","and","you","what","how","can","with","for","شو","بدي","كيف","علي","في","من","عن","هل"}.Contains(x)).Distinct().ToArray();
    public IReadOnlyList<(AssistantKnowledgeEntry Entry,double Score)> Retrieve(string query,int count=3)
    {
        var tokens=Tokens(query);
        return Entries.Select(entry=>{
            var tags=tagsById[entry.Id];var text=textById[entry.Id];double score=0;
            foreach(var token in tokens){var forms=new[]{token}.Concat(new[]{"وال","بال","لل","ال","و","ل","ب","ف"}.Where(prefix=>token.StartsWith(prefix)&&token.Length-prefix.Length>=3).Select(prefix=>token[prefix.Length..]));
                var matches=tags.Count(t=>forms.Contains(t)||token==t+"s");
                var frequency=documentFrequency.GetValueOrDefault(token);score+=matches*Math.Log(1+(Entries.Count+1d)/(frequency+1))*3;if(text.Contains(token))score+=0.4;}
            return(Entry:entry,Score:score);
        }).Where(x=>x.Score>0).OrderByDescending(x=>x.Score).Take(count).ToArray();
    }
    // Speech acts select knowledge tools; feature nouns alone never imply guidance.
    public static bool IsComparison(string query)=>Regex.IsMatch(Normalize(query),@"\bcompare\b|comparison|difference|versus|\bvs\b|قارن|مقارنه|الفرق بين|فرق بين");
    public static bool IsOverview(string query)
    {
        var q=Normalize(query);
        return Regex.IsMatch(q,"kicks|كيكس|الموقع|المنصه|website|this site|platform")&&Regex.IsMatch(q,@"features|sections|offer|do here|اقسام|فكره|عرفني|بقدم|(?:what is|about|explain|describe)\s+(?:kicks|this (?:site|website)|the (?:site|website)|the platform)|(?:شو|ايش|ما)\s+(?:هو\s+)?(?:kicks|كيكس|الموقع|موقع|المنصه)|(?:احكيلي|اشرحلي|اشرح)\s*(?:عن\s*)?(?:kicks|كيكس|الموقع|المنصه)");
    }
    public bool IsGuidance(string query)
    {
        var q=Normalize(query);
        return IsOverview(query)||IsComparison(query)&&GuidanceTopics(query).Count>=2||Regex.IsMatch(q,@"\bexplain\b|\bdescribe\b|how (?:to|do i|can i|does|do you)|where.*(?:page|menu|section)|usage|instructions|navigation|اشرح|احكيلي عن|كيف.*(?:استخدم|استعمل|احجز|انضم|اسجل|اعمل|انش|بتشتغل)|وين.*(?:صفحه|قسم|قائمه)|خطوات|طريقه");
    }
    public IReadOnlyList<AssistantKnowledgeEntry> GuidanceTopics(string query,IEnumerable<string>? proposed=null,string? topic=null)
    {
        if(IsOverview(query)&&!IsComparison(query))
            return Entries.GroupBy(e=>e.Href.Split('#')[0]).Select(g=>g.OrderByDescending(e=>e.Id is "overview" or "signup" or "contact" or "field-catalogue" or "player-dashboard" or "owner-dashboard" or "admin-records").First()).OrderBy(e=>e.Id=="overview"?0:e.Href.Contains("Dashboard")?4:e.Href.Contains("Auth")?2:e.Id=="messages"?3:1).ToArray();
        var chosen=new List<AssistantKnowledgeEntry>();
        void Add(string? id){var entry=Find(id??"");if(entry!=null&&!chosen.Any(e=>e.Id==entry.Id))chosen.Add(entry);}
        // Retrieve each requested subject separately; a strong first subject must not hide later ones.
        var subject=Regex.Replace(query,@"^.*?(?:\bbetween\b|بين)\s*","",RegexOptions.IgnoreCase);
        var parts=Regex.Split(subject,@"[,،;؛]|\b(?:and|versus|vs|with)\b|\s+و(?=\p{L})",RegexOptions.IgnoreCase).Where(p=>!string.IsNullOrWhiteSpace(p)).ToArray();
        foreach(var part in parts)
        {
            var normalizedPart=Normalize(part);
            // The leading feature noun wins over a relational modifier (e.g. challenges of teams).
            var named=Entries.SelectMany(e=>new[]{Title(e.Id,true),Title(e.Id,false)}.Select(label=>
            {
                var name=Normalize(label);if(name.StartsWith("ال"))name=name[2..];
                var match=Regex.Match(normalizedPart,@"(?<!\p{L})(?:ال)?"+Regex.Escape(name)+@"(?!\p{L})");
                return new{Entry=e,Match=match,Length=name.Length};
            })).Where(x=>x.Match.Success).OrderBy(x=>x.Match.Index).ThenByDescending(x=>x.Length).Select(x=>x.Entry).FirstOrDefault();
            if(IsComparison(query)&&named!=null)Add(named.Id);
            else{var hit=Retrieve(part,1).FirstOrDefault();var scoped=IsComparison(query)?AssistantIntentPolicy.Topic(normalizedPart):null;if(scoped!=null&&Find(scoped)!=null&&hit.Score>0)Add(scoped);else if(hit.Score>=3)Add(hit.Entry.Id);}
        }
        // Proposed topics must have support in the current question; previous context is not evidence.
        var relevant=Retrieve(subject,Entries.Count).Where(h=>h.Score>=3).Select(h=>h.Entry.Id).ToHashSet();
        string Family(AssistantKnowledgeEntry e)=>e.Entity??e.Id.Split('-').Last();
        foreach(var id in proposed??[])
        {
            var candidate=Find(id);if(candidate==null||!relevant.Contains(id))continue;
            if(!chosen.Any(e=>e.Href==candidate.Href||Family(e)==Family(candidate)))Add(id);
        }
        if(chosen.Count==0&&relevant.Contains(topic??""))Add(topic);
        return chosen;
    }
    public static string Title(string topic,bool ar)
    {
        var labels=topic switch
        {
            "overview"=>("Home — KICKS","الرئيسية — KICKS"),"roles"=>("Account roles","أدوار الحسابات"),
            "world-football"=>("World Football","كرة القدم العالمية"),"notifications"=>("Notifications","الإشعارات"),"pitch-planner"=>("AI Tools — Pitch planner","أدوات الذكاء الاصطناعي — تخطيط الملعب"),
            "signup"=>("Create an account","إنشاء حساب"),"login"=>("Sign in","تسجيل الدخول"),"google"=>("Google sign-in","الدخول بحساب Google"),
            "booking"=>("Book a field","حجز ملعب"),"availability"=>("Available times","الأوقات المتاحة"),"cancel-booking"=>("Cancel a booking","إلغاء الحجز"),
            "payment"=>("Payments","الدفع"),"refund"=>("Refunds","استرداد المبلغ"),"game"=>("Open Games","المباريات المفتوحة"),
            "leave-game"=>("Leave a game","الانسحاب من مباراة"),"create-game"=>("Create a game","إنشاء مباراة"),"teams"=>("Teams","الفرق"),
            "join-team"=>("Join a team","الانضمام لفريق"),"leave-team"=>("Leave a team","مغادرة الفريق"),"challenge"=>("Challenges","التحديات"),
            "tournament"=>("Tournaments","البطولات"),"register-tournament"=>("Tournament registration","التسجيل في بطولة"),"draw"=>("Draw and fixtures","القرعة والمباريات"),
            "owner-fields"=>("Manage fields","إدارة الملاعب"),"location"=>("Nearby fields","الملاعب القريبة"),"messages"=>("Messages","الرسائل"),
            "account"=>("Account settings","إعدادات الحساب"),"admin"=>("Administration","الإدارة"),"privacy"=>("Privacy","الخصوصية"),
            "contact"=>("Contact and support","التواصل والدعم"),"navigation"=>("Website navigation","التنقل بالموقع"),"field-catalogue"=>("Fields","الملاعب"),
            "create-tournament"=>("Create a tournament","إنشاء بطولة"),"player-dashboard"=>("Player dashboard","لوحة اللاعب"),
            "owner-dashboard"=>("Owner dashboard","لوحة المالك"),"site-settings"=>("Site settings","إعدادات الموقع"),
            "admin-records"=>("Admin dashboard","لوحة المشرف"),"about-page"=>("About KICKS","عن KICKS"),
            _=>("KICKS help","مساعدة KICKS")
        };
        return ar?labels.Item2:labels.Item1;
    }
    public string Context(string query)=>string.Join("\n",Retrieve(query).Select(x=>$"[{x.Entry.Id}] {x.Entry.En}"));
}
