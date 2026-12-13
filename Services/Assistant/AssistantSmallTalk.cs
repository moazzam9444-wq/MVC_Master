using System.Text.RegularExpressions;

namespace KicksMvc.Services.Assistant;

// Handles two kinds of message before any planning: pure small talk (greetings, thanks, goodbyes),
// which gets a polite reply in the user's language, and questions clearly unrelated to KICKS,
// which get a short decline that points back to what the assistant does.
public static class AssistantSmallTalk
{
    const RegexOptions Opt = RegexOptions.CultureInvariant;

    // Each category lists whole phrases; a message counts as small talk only if it is made of these phrases alone.
    static readonly (string Kind, string Pattern)[] Phrases =
    [
        ("salam", @"(?:ال)?سلام عليكم(?: ورحمه الله(?: وبركاته)?)?|السلام|سلام|as?salam(?:u|o)? ?(?:alaikum|alaykum|alykum)|salam|salaam"),
        ("morning", @"صباح الخير|صباح النور|صباحو|good morning|morning"),
        ("evening", @"مساء الخير|مساء النور|مسا الخير|good evening|good afternoon|evening"),
        ("hello", @"مرحبا|مرحبتين|مرحباً|اهلا وسهلا|اهلا|اهلين|هلا والله|هلا|هاي|سلامات|hi|hello|hey|hiya|greetings"),
        ("howareyou", @"كيفك|كيف حالك|كيف الحال|شو اخبارك|شو الاخبار|شلونك|عامل ايه|كيف صحتك|how are you(?: doing)?(?: today)?|how r u|how are things|hows it going|how is it going|whats up|sup"),
        ("thanks", @"شكرا(?: جزيلا| كثير| كتير)?|مشكور|يعطيك العافيه|الله يعطيك العافيه|تسلم|تسلملي|يسلمو|يسلموا|thanks(?: a lot| so much)?|thank you(?: so much| very much)?|thx|appreciate it|cheers"),
        ("name", @"شو اسمك|ايش اسمك|ما اسمك|ما هو اسمك|وش اسمك|مين انت|مين انتا|من انت|انت مين|شو انت|what(?:s| is) your name|whats ur name|who are you|what are you"),
        ("bye", @"مع السلامه|باي|الله معك|بشوفك|bye|goodbye|good bye|see you|see ya|take care"),
    ];

    // Words that may sit around a greeting without changing its meaning ("hi there", "مرحبا يا كيكس").
    const string Filler = @"يا|و|الله|اليوم|today|tonight|كيكس|kicks|بوت|مساعد|صديقي|حبيبي|اخي|خيي|there|bot|assistant|friend|buddy|bro|all|everyone|again|and|you|too|ok|okay|اوكي|تمام";

    static readonly Regex Whole = new("^(?:(?:" + string.Join("|", Phrases.Select(p => p.Pattern)) + "|" + Filler + @")\s*)+$", Opt);

    // Anything that mentions the website's own subjects goes to the normal planner, never to the decline.
    static readonly Regex Domain = new(@"kicks|كيكس|ملعب|ملاعب|مبار|ماتش|حجز|حجوز|بطول|فريق|فرق|تحدي|دفع|سعر|اسعار|تكلف|حساب|تسجيل|دخول|كابتن|لاعب|مالك|موقع|منص|field|pitch|venue|game|match|book|reserv|tournament|team|challenge|payment|\bpay|price|cost|account|sign|log ?in|register|captain|player|squad|owner|website|site|\b\d+ ?v ?\d+\b", Opt);

    // Clear signs of a question about something else: programming, weather, general knowledge, news, entertainment and the like.
    static readonly Regex Outside = new(string.Join("|",
        @"برمج|بايثون|python|javascript|typescript|\bjava\b|جافا|c\+\+|c#|سي شارب|\bhtml\b|\bcss\b|\breact\b|angular|algorithm|خوارزم|coding|programming|developer|linux|\bgit\b|لغه برمجه",
        @"طقس|حال الجو|كيف الجو|درجه الحراره|weather|temperature|forecast",
        @"(?<!ال)عاصمه|capital of|president|رئيس (?:الدوله|الوزراء|امريكا)|سياس|politic|stock|اسهم|بورص|bitcoin|crypto|بيتكوين|عملات رقميه|exchange rate|سعر الصرف",
        @"recipe|وصفه|طبخ|\bcook|translate|ترجم|poem|قصيده|\bشعر\b|joke|نكته|نكت|movie|فيلم|افلام|\bsong|اغنيه|اغاني|\bmath|رياضيات|equation|معادله|homework|واجب|essay|\bمقال",
        @"doctor|طبيب|دواء|medicine|symptom|اعراض|diet|ريجيم|رجيم|horoscope|abraj|ابراج|فتوى|travel|\bسفر|flight|طيران|hotel|فندق",
        @"chatgpt|openai|gemini|who are you made by|من صنعك"), Opt);

    public static string Normalize(string s)
    {
        s = Regex.Replace(s.ToLowerInvariant(), @"[ً-ْـ]", "");
        s = s.Replace('أ', 'ا').Replace('إ', 'ا').Replace('آ', 'ا').Replace('ى', 'ي').Replace('ة', 'ه').Replace("’", "").Replace("'", "");
        return Regex.Replace(Regex.Replace(s, @"[^\p{L}\p{N}\s#+]", " "), @"\s+", " ").Trim();
    }

    public static bool IsSmallTalk(string message)
    {
        var q = Normalize(message);
        return q.Length is > 0 and <= 80 && Whole.IsMatch(q) && Phrases.Any(p => Regex.IsMatch(q, @"(?:^|\s)(?:" + p.Pattern + @")(?:\s|$)", Opt));
    }

    // Keyboard mashing ("asdfgh", "شسيبل"): one or two tokens that run along a keyboard row or pile up consonants.
    static readonly string[] Rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "ضصثقفغعهخحجد", "شسيبلاتنمكط", "ئءؤرلاىةوزظ"];
    public static bool IsGibberish(string message)
    {
        var tokens = message.Trim().ToLowerInvariant().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        if (tokens.Length is 0 or > 2 || Domain.IsMatch(Normalize(message))) return false;
        static bool Mash(string t)
        {
            t = new string(t.Where(char.IsLetter).ToArray());
            if (t.Length < 4) return false;
            if (Rows.Any(r => r.Contains(t) || new string(r.Reverse().ToArray()).Contains(t))) return true;
            return Regex.IsMatch(t, "^[a-z]+$") && Regex.IsMatch(t, "[bcdfghjklmnpqrstvwxz]{5,}");
        }
        return tokens.All(Mash);
    }

    public static bool IsOutsideScope(string message)
    {
        var q = Normalize(message);
        return q.Length > 0 && !Domain.IsMatch(q) && Outside.IsMatch(q) && AssistantIntentPolicy.Topic(AssistantKnowledgeService.Normalize(message)) == null;
    }

    // A reply that answers the greeting itself first, then says briefly what the assistant can do.
    public static string Reply(string message)
    {
        var ar = Regex.IsMatch(message, @"[؀-ۿ]");
        var q = Normalize(message);
        bool Has(string kind) => Regex.IsMatch(q, @"(?:^|\s)(?:" + Phrases.First(p => p.Kind == kind).Pattern + @")(?:\s|$)", Opt);
        string T(string en, string arabic) => ar ? arabic : en;

        var thanks = Has("thanks");
        if (Has("bye"))
            return T((thanks ? "You're very welcome. " : "") + "Goodbye, and enjoy your next game! I'm here whenever you need me.",
                     (thanks ? "العفو، بخدمتك دايماً. " : "") + "مع السلامة، وبالتوفيق بمبارياتك! أنا موجود متى ما احتجتني.");

        var opening = Has("salam") ? T("Wa alaikum assalam, peace be upon you too!", "وعليكم السلام ورحمة الله وبركاته!")
            : Has("morning") ? T("Good morning!", "صباح النور!")
            : Has("evening") ? T("Good evening!", "مساء النور!")
            : Has("hello") ? T("Hello, and welcome!", "أهلاً وسهلاً فيك!")
            : null;
        if (Has("name"))
            return (opening is null ? "" : opening + "\n") + T(
                "I'm the KICKS assistant, the site's built-in helper. I don't have a personal name, but I can help you:\n• find and book a pitch\n• join an open game\n• explore teams, challenges and tournaments\n• answer football questions and rules",
                "أنا مساعد KICKS، المساعد الذكي للموقع. ما إلي اسم شخصي، بس بقدر أساعدك في:\n• إيجاد ملعب وحجزه\n• الانضمام لمباراة مفتوحة\n• الفرق والتحديات والبطولات\n• أسئلة الكورة وقوانينها");
        var howAreYou = Has("howareyou") ? T("I'm doing well, thank you for asking.", "أنا بخير الحمد لله، شكراً على سؤالك.") : null;

        if (thanks && opening is null && howAreYou is null)
            return T("You're very welcome! If there's anything else you need on KICKS, just ask.",
                     "العفو، بخدمتك دايماً! إذا احتجت أي إشي ثاني على KICKS، أنا موجود.");

        var first = string.Join(" ", new[] { opening ?? (howAreYou is null ? T("Hello!", "أهلاً فيك!") : null), howAreYou }.Where(x => x != null));
        return first + "\n" + T(
            "I'm the KICKS assistant, and I can help you:\n• find and book a pitch\n• join an open game\n• explore teams, challenges and tournaments\nWhat would you like to start with?",
            "أنا مساعد KICKS، وبقدر أساعدك في:\n• إيجاد ملعب وحجزه\n• الانضمام لمباراة مفتوحة\n• الفرق والتحديات والبطولات\nشو حابب نبدأ فيه؟");
    }

    static readonly Regex Leading = new(@"^(?:" + string.Join("|", Phrases.Where(p => p.Kind is "salam" or "morning" or "evening" or "hello").Select(p => p.Pattern)) + @")(?:\s|$)", Opt);

    // The greeting line for a message that opens with a greeting and then asks something, or null.
    public static string? Opening(string message)
    {
        var q = Normalize(message);
        if (!Leading.IsMatch(q) || IsSmallTalk(message)) return null;
        var ar = Regex.IsMatch(message, @"[\u0600-\u06ff]");
        bool Starts(string kind) => Regex.IsMatch(q, @"^(?:" + Phrases.First(p => p.Kind == kind).Pattern + @")(?:\s|$)", Opt);
        return Starts("salam") ? (ar ? "وعليكم السلام ورحمة الله!" : "Wa alaikum assalam!")
            : Starts("morning") ? (ar ? "صباح النور!" : "Good morning!")
            : Starts("evening") ? (ar ? "مساء النور!" : "Good evening!")
            : (ar ? "أهلاً فيك!" : "Hello!");
    }

    public static string Decline(bool ar) => ar
        ? "عذراً، هذا السؤال خارج اللي بقدر أساعد فيه. أنا مساعد KICKS ومختص بالموقع فقط:\n• الملاعب والحجوزات\n• المباريات المفتوحة\n• الفرق والتحديات والبطولات\nإذا حابب، بقدر أساعدك تلاقي ملعب أو مباراة."
        : "Sorry, that's outside what I can help with. I'm the KICKS assistant and only cover the website:\n• pitches and bookings\n• open games\n• teams, challenges and tournaments\nIf you like, I can help you find a pitch or a game.";
}
