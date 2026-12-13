namespace KicksMvc.ViewModels;

// Words a person reads for a booking's payment state. The stored PaymentStatus string stays the source
// (the API, the assistant and the tests read it); this only decides what the dashboards show.
public static class PaymentLabel
{
    public sealed record Text(string En, string Ar, string Tone);

    private static readonly Dictionary<string, Text> Known = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Paid"] = new("Paid", "مدفوع", "paid"),
        ["Pending"] = new("Awaiting payment", "بانتظار الدفع", "pending"),
        ["Expired"] = new("Payment expired", "انتهت مهلة الدفع", "failed"),
        ["Cancelled"] = new("Payment cancelled", "أُلغي الدفع", "failed"),
        ["Failed"] = new("Payment failed", "فشل الدفع", "failed"),
        ["Refunded"] = new("Refunded", "تم الاسترجاع", "none"),
        ["Free"] = new("Free", "مجاني", "none"),
        // No gateway payment record exists for the booking; say only that, not how it will be paid.
        ["Legacy / deferred"] = new("No online payment", "بدون دفع إلكتروني", "none"),
        ["Simulated success"] = new("Paid", "مدفوع", "paid"),
        ["SimulatedPaid"] = new("Paid", "مدفوع", "paid"),
    };

    public static Text For(string? raw, bool financialReview = false)
    {
        raw = raw?.Trim() ?? "";
        const string cliq = "CliQ demo · ";
        Text text;
        if (raw.StartsWith(cliq, StringComparison.Ordinal))
        {
            var inner = Known.GetValueOrDefault(raw[cliq.Length..]) ?? new(raw[cliq.Length..], raw[cliq.Length..], "none");
            text = new(inner.En + " · CliQ demo", inner.Ar + " · تجربة CliQ", inner.Tone);
        }
        else text = Known.GetValueOrDefault(raw) ?? new(raw, raw, "none");
        return financialReview ? new(text.En + " · In financial review", text.Ar + " · قيد المراجعة المالية", "pending") : text;
    }
}
