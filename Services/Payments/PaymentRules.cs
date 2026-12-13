namespace KicksMvc.Services.Payments;

public static class PaymentRules
{
    // Stripe will not take a card payment below 0.50 USD. 0.50 JOD stays above that at any realistic exchange rate,
    // so a paid price is either free (0) or at least this much; nothing gets created that nobody can pay for.
    public const decimal MinimumPaidJod = 0.50m;
    public static bool TooSmall(decimal amount) => amount > 0 && amount < MinimumPaidJod;
    public const string Message = "A paid price must be at least 0.50 JOD. Enter 0 to make it free.";
}
