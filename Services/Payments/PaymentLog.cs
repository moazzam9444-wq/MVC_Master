using System.Text.RegularExpressions;
using Stripe;

namespace KicksMvc.Services.Payments;

// One safe line per payment failure: the Stripe error type/code or the exception message,
// with any key-like text masked. No request bodies, headers or stack traces.
public static partial class PaymentLog
{
    [GeneratedRegex(@"(sk|pk|rk|whsec)_(test|live)_[A-Za-z0-9_]+")]
    private static partial Regex Keys();
    public static string Describe(Exception e)
    {
        var text = e is StripeException s
            ? $"Stripe {(int)s.HttpStatusCode} {s.StripeError?.Type}/{s.StripeError?.Code}: {s.StripeError?.Message}"
            : $"{e.GetType().Name}: {e.Message}";
        text = Keys().Replace(text, "$1_$2_[hidden]");
        return text.Length > 400 ? text[..400] : text;
    }
}
