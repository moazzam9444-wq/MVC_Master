using System.Text.RegularExpressions;
namespace KicksMvc.Services.Assistant;
// Domain vocabulary and actions, not evaluation questions or answer strings.
public static class AssistantIntentPolicy
{
    // These sections expose guidance only; they are not catalogue/private-record tools.
    public static string? FeatureTopic(string q)
    {
        q=KicksMvc.Services.Assistant.AssistantKnowledgeService.Normalize(q);
        if(Regex.IsMatch(q,@"\bcliq\b|\bjopacc\b|كليك|جوباك",RegexOptions.IgnoreCase))return Regex.IsMatch(q,"refund|استرداد|استرجاع",RegexOptions.IgnoreCase)?"refund":"payment";
        if(Regex.IsMatch(q,@"world football|football.data|كره القدم العالميه|المباريات الحقيقيه|مباريات حقيقيه|ترتيب (?:الانديه|الدوري|الدوريات)|league (?:table|standings)|real (?:fixtures|matches)",RegexOptions.IgnoreCase))return "world-football";
        if(Regex.IsMatch(q,@"\bnotifications?\b|\bunread\b|اشعار|اشعارات|الجرس|تنبيهات",RegexOptions.IgnoreCase))return "notifications";
        if(Regex.IsMatch(q,@"\bai tools\b|pitch plan|field plan|ادوات الذكاء|تخطيط.*ملعب|مخطط.*ملعب|توليد.*ملعب|ملعب.*(?:ذكاء|اضاءه)|ابعاد.*ملعب",RegexOptions.IgnoreCase))return "pitch-planner";
        return null;
    }
    public static bool GeneralFootball(string q)=>Regex.IsMatch(q,"offside|hat.trick|corner|goalkeeper.*gloves|capital|تسلل|ركله ركنيه|كرت اصفر|كره القدم العاديه|عاصمه|معلومه.*كره القدم|facts? about football");
    public static string? Topic(string q)
    {
        bool Has(string pattern)=>Regex.IsMatch(q,pattern,RegexOptions.IgnoreCase);
        if(FeatureTopic(q) is {} feature)return feature;
        if(Has("challenge|تحدي|تحديات")&&Has("pay|cost|fee|دفع|تكلف|رسوم"))return "challenge";
        if(Has("(?:ما عندي|بدون|مش معي).*فريق|(?:العب|العبوا).*(?:ناس|غيري|ثانيين)|no team|play with (?:other|people)|new.*(?:find|join).*players"))return "game";
        if(Has("استرداد|استرجاع.*(مصاري|فلوس)|برجع.*مصاري|refund|money back|financial review|مراجعه ماليه"))return "refund";
        if(Has("google|جوجل|غوغل|external sign|دخول.*خارجي"))return "google";
        if(Has("gps|near me|nearby|nearest|location|coordinates|driving|قريب|اقرب|احداثيات|مسافه|اذن.*موقع"))return "location";
        if(Has("(?:password|كلم.*مرور).*(?:model|نموذج)|credentials.*model"))return "privacy";
        if(Has("(?:tournament|بطول).*(?:capacity|سعه)|(?:count|capacity).*(?:tournament|بطول)"))return "register-tournament";
        if(Has("(?:open game|مباراه مفتوحه|مباراه).*(?:payment|دفع|free|مجاني)|(?:join|joining).*open game"))return "game";
        if(Has("(?:scheduled|مجدول).*(?:fixture|tournament).*(?:block|pitch)|(?:block|occupancy).*(?:fixture|pitch)"))return "availability";
        if(Has("(?:field|ملعب|ملعبي).*(?:archiv|صور|صوره)|(?:archiv|ارش).*(?:field|ملعب)|مالك.*موقع.*ملعب"))return "owner-fields";
        if(Has("خصوصي|privacy|language model|model.*(data|records)|sql records|password.*model|بيانات.*(مساعد|نموذج)|نموذج.*(بيانات|كلمات)|actor id|execute.*sql"))return "privacy";
        if(Has("رسائل|براسل|message|conversation|contact.*owner|thread|جهات الاتصال|محادث"))return "messages";
        if(Has("دعم|support|feedback|شكوي|شكوى|تواصل"))return "contact";
        if(Has("tournament|بطول|cup")&&Has("(?:who|مين|من).*(?:can|بقدر|يحق).*(?:creat|ينش|انش|نظم)"))return "roles";
        if(Has("صلاحيات|permissions|roles|الفرق بين.*(لاعب|مالك)|دور.*(لاعب|مالك)"))return "roles";
        if(Has("profile|deactivate|account settings|password.*(change|reset)|reset.*password|change.*password|password settings|ملفي|ملف.*شخص|اعدادات|اغير.*مرور|تعديل.*حساب|تعطيل"))return "account";
        if(Has("approve.*account|review.*(documents|ownership)|administrator|admin\\b|admin.*(records|review)|مشرف|ادمن|وثائق"))return "admin";
        if(Has("register.*account|registration.*account|new account|sign.?up|حساب جديد|اعمل حساب|انشاء حساب|بانتظار الموافقه|accounts.*approval|new accounts|التسجيل بصفه|register as|registration.*owner"))return "signup";
        if(Has("login|log in|sign in|دخول|بفوت|افوت|مقفول"))return "login";
        if(Has("gps|near me|nearby|nearest|location|coordinates|driving|قريب|اقرب|احداثيات|مسافه|اذن.*موقع"))return "location";
        if(Has("stripe|payment|pending|paid|ادفع|بدفع|الدفع|دفعة|دفعه|payment hold|reservation.*held"))return "payment";
        if(Has("(?:where|which|وين).*(?:page|menu|صفحه|قائمه)|navigation|لوحه التحكم"))return "navigation";
        bool cup=Has("tournament|بطول|cup|قرعه|bracket|draw|fixtures?"),game=Has("game|مبار|ماتش"),team=Has("team|squad|فريق|فرق|captain|كابتن"),booking=Has("booking|reserve|حجز|pitch|field|ملعب|ملاعب");
        bool join=Has("join|register|registration|enter|roster|entry|accept|approv|انضم|تسجيل|بسجل|قبول|طلب"),leave=Has("leave|leaving|withdraw|transfer|captaincy|انسحب|اطلع|اترك|انسحاب|مغادر|نقل.*(قياد|كابتن)|الكابتنيه"),create=Has("create|creating|host|organize|انش|اعمل|بعمل|اضيف|نظم|إنشاء");
        if(cup){if(Has("how many|كم.*فريق|عدد.*فرق"))return "tournament";if(Has("draw|bracket|draft|fixture|نتيج|نتائج|قرعه|جدول|الفائز|generate"))return "draw";if(join||Has("format.*match|نظام.*يطابق|التسجيل"))return "register-tournament";return "tournament";}
        if(Has("challenge|تحدي|تحديات"))return "challenge";
        if(game){if(leave)return "leave-game";if(create||Has("who.*create|مين.*(يعمل|ينشئ)"))return "create-game";return "game";}
        if(team){if(leave||Has("remove.*member|مين.*(يحذف|يشيل)|ازاله.*عضو"))return "leave-team";if(join&&!create)return "join-team";return "teams";}
        if(booking){if(Has("cancel|الغ|إلغ|لغي|لغيت|cutoff|مهله|booking history|completed booking"))return "cancel-booking";if(Has("available|availability|slot|interval|adjacent|متاح|فاضي|توفر|موعد|مواعيد|ساعه|duration|blocks"))return "availability";if(create||Has("owner.*edit|archive|ارش|عدل|تعديل|stale"))return "owner-fields";return "booking";}
        if(Has("page|menu|navigation|dashboard|صفحه|صفحات|تنقل|القائمه|قائمه|لوحه التحكم"))return "navigation";
        if(Has("kicks|كيكس|this site|الموقع|المنصه"))return "overview";
        return null;
    }
}
