using System.Globalization;
using System.Text.RegularExpressions;

namespace KicksMvc.Services.Assistant;

// Tournament names are stored in Arabic ("كأس العاصمة"). This turns an English mention such as
// "the Capital Cup" into the Arabic words, so the same name match works for both languages.
public static class AssistantCupNames
{
    static readonly Dictionary<string, string> Kinds = new(StringComparer.OrdinalIgnoreCase)
    {
        ["cup"] = "كأس", ["shield"] = "درع", ["league"] = "دوري", ["championship"] = "بطولة", ["trophy"] = "كأس"
    };

    static readonly Dictionary<string, string> Words = new(StringComparer.OrdinalIgnoreCase)
    {
        ["capital"] = "العاصمة", ["amman"] = "عمان", ["irbid"] = "إربد", ["zarqa"] = "الزرقاء", ["aqaba"] = "العقبة",
        ["salt"] = "السلط", ["jerash"] = "جرش", ["karak"] = "الكرك", ["madaba"] = "مادبا", ["mafraq"] = "المفرق",
        ["ajloun"] = "عجلون", ["maan"] = "معان", ["tafila"] = "الطفيلة", ["balqa"] = "البلقاء", ["petra"] = "البتراء",
        ["ramtha"] = "الرمثا", ["husn"] = "الحصن", ["russeifa"] = "الرصيفة", ["yarmouk"] = "اليرموك", ["yarmuk"] = "اليرموك",
        ["nahda"] = "النهضة", ["nahdah"] = "النهضة", ["renaissance"] = "النهضة", ["city"] = "المدينة",
        ["coast"] = "الساحل", ["coastal"] = "الساحل", ["sahel"] = "الساحل", ["palm"] = "النخيل", ["palms"] = "النخيل",
        ["north"] = "الشمال", ["northern"] = "الشمال", ["south"] = "الجنوب", ["southern"] = "الجنوب",
        ["champions"] = "الأبطال", ["stars"] = "النجوم", ["youth"] = "الشباب", ["friendship"] = "الصداقة"
    };

    // "Capital Cup" → ("كأس العاصمة", "Capital Cup"). Unknown words give no Arabic and no English name.
    public static (string Arabic, string? English) ToArabic(string message)
    {
        var match = Regex.Match(message, @"\b([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+(cup|shield|league|championship|trophy)\b", RegexOptions.IgnoreCase);
        if (!match.Success) return ("", null);
        var words = match.Groups[1].Value.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(w => !w.Equals("the", StringComparison.OrdinalIgnoreCase)).ToList();
        var place = words.Select(w => Words.GetValueOrDefault(w)).Where(w => w != null).ToList();
        if (place.Count == 0) return ("", null);
        var title = CultureInfo.InvariantCulture.TextInfo.ToTitleCase(string.Join(" ", words.Append(match.Groups[2].Value)).ToLowerInvariant());
        return ($"{Kinds[match.Groups[2].Value]} {string.Join(" ", place)}", title);
    }
}
