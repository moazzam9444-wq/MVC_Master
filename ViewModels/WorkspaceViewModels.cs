using System.ComponentModel.DataAnnotations;
namespace KicksMvc.ViewModels;

public sealed record WorkspaceMetric(string Label, int Value, string Note, string Url);
public sealed record WorkspaceRow(string Title, string Detail, DateTimeOffset Date, string Status, string? Url = null, string? Context = null,
    string? Reference = null, string? Person = null, int? Minutes = null, decimal? Amount = null, string? Photo = null);

/// <summary>Names stored as "عربي | English" render both halves; the page shows the one matching its language.</summary>
public static class DisplayName
{
    public static (string En, string Ar, bool Bilingual) Split(string? name)
    {
        var parts = (name ?? "").Split('|', 2, StringSplitOptions.TrimEntries);
        return parts.Length == 2 && parts[0].Length > 0 && parts[1].Length > 0 ? (parts[1], parts[0], true) : ((name ?? "").Trim(), (name ?? "").Trim(), false);
    }

    static readonly Dictionary<string, string> AreasAr = new(StringComparer.OrdinalIgnoreCase) {
        ["Town centre"] = "وسط البلد", ["Residential district"] = "حي سكني", ["University district"] = "منطقة الجامعة",
        ["City centre"] = "وسط المدينة", ["Sports city"] = "المدينة الرياضية" };
    static readonly Dictionary<string, string> CitiesAr = new(StringComparer.OrdinalIgnoreCase) {
        ["Amman"] = "عمّان", ["Irbid"] = "إربد", ["Zarqa"] = "الزرقاء", ["Ajloun"] = "عجلون", ["Jerash"] = "جرش", ["Salt"] = "السلط",
        ["Madaba"] = "مادبا", ["Aqaba"] = "العقبة", ["Mafraq"] = "المفرق", ["Karak"] = "الكرك", ["Tafilah"] = "الطفيلة", ["Ma'an"] = "معان" };

    /// <summary>"Town centre, Irbid" in Arabic; a name with no translation is kept as stored.</summary>
    public static string PlaceAr(string? area, string? city)
    {
        string Ar(Dictionary<string, string> map, string? s) => map.TryGetValue((s ?? "").Trim(), out var ar) ? ar : (s ?? "").Trim();
        return $"{Ar(AreasAr, area)}، {Ar(CitiesAr, city)}";
    }
}
public sealed record WorkspaceOverview(string Role, IReadOnlyList<WorkspaceMetric> Metrics,
    IReadOnlyList<WorkspaceMetric> BookingStatuses, IReadOnlyList<WorkspaceRow> Bookings,
    IReadOnlyList<WorkspaceRow> Activity, string? TeamName, int TeamRequests, bool UpcomingBookings = false);
/// <summary>Ratings: for feedback, how many entries gave 1..5 stars (index 0 = 1 star), across all feedback.</summary>
public sealed record WorkspaceLedger(string Kind, int Page, int Total, IReadOnlyList<WorkspaceRow> Items, IReadOnlyList<int>? Ratings = null);
public sealed class FeedbackInput
{
    [Required, StringLength(100, MinimumLength=2)] public string Name { get; set; } = "";
    [Required, EmailAddress, StringLength(254)] public string Email { get; set; } = "";
    [Range(1,5)] public int Rating { get; set; }
    [Required, StringLength(1500, MinimumLength=10)] public string Message { get; set; } = "";
}
public sealed class MessageInput
{
    [Range(1,int.MaxValue)] public int RecipientId { get; set; }
    [Required, StringLength(2000)] public string Body { get; set; } = "";
}
public sealed class SitePresentationInput
{
    [Required, StringLength(200)] public string Title { get; set; } = "";
    [Required, StringLength(1000)] public string Description { get; set; } = "";
    [StringLength(254)] public string? Contact { get; set; }
    [Required, StringLength(100)] public string City { get; set; } = "";
}

public sealed class CommissionSettingsInput
{
    [Required, Range(typeof(decimal), "0", "100")] public decimal? CommissionRate { get; set; }
    [Required, Range(typeof(decimal), "0", "100")] public decimal? PreviousRate { get; set; }
}
