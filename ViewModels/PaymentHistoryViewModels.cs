namespace KicksMvc.ViewModels;
public sealed record PaymentHistoryItem(Guid Id,int? BookingId,int? RegistrationId,string Description,string Payer,
    decimal AmountJod,long AmountUsdCents,decimal UsdPerJod,string Status,bool FinancialReview,DateTimeOffset CreatedAt)
{
    public decimal? CommissionRate { get; init; }
    public decimal? Commission { get; init; }
    public decimal? OwnerNet { get; init; }
    public bool CommissionCredited { get; init; }
    // Paid with CliQ through the JoPACC sandbox (no Stripe charge, no USD amount).
    public bool ViaJopacc { get; init; }
}
public sealed record PaymentHistoryPage(IReadOnlyList<PaymentHistoryItem> Items,int Total,int Page,int PageSize,
    decimal PaidJod,int ReviewCount,bool ReviewOnly)
{
    public decimal PlatformCommissionJod { get; init; }
    public decimal VenueNetJod { get; init; }
}
