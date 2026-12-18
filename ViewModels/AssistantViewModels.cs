using System.ComponentModel.DataAnnotations;
namespace KicksMvc.ViewModels;
public sealed class AssistantFilters
{
    [AllowedValues(null,"fields","games","tournaments","teams","challenges")] public string? Kind {get;set;}
    [AllowedValues(null,"open","upcoming","ongoing","full","completed","all","eligible","pending","accepted","rejected","cancelled","expired")] public string? Status {get;set;}
    [AllowedValues(null,"incoming","outgoing","all")] public string? Direction {get;set;}
    [StringLength(100)] public string? ExcludeCity {get;set;}
    [Range(1,int.MaxValue)] public int? RecordId {get;set;}
    [StringLength(100)] public string? City {get;set;}
    [StringLength(120)] public string? Search {get;set;}
    [Range(0,999999)] public decimal? MinPrice {get;set;}
    public bool MinPriceExclusive {get;set;}
    public bool MaxPriceExclusive {get;set;}
    [Range(0,999999)] public decimal? MaxPrice {get;set;}
    [AllowedValues(null,"5v5","6v6","7v7")] public string? Format {get;set;}
    [Range(2,100)] public int? MinPlayers {get;set;}
    [Range(1,100)] public int? Limit {get;set;}
    [AllowedValues(null,"hour","session","person")] public string? BudgetBasis {get;set;}
    public bool DurationSpecified {get;set;}
    public bool ExactTime {get;set;}
    public DateOnly? Date {get;set;}
    [RegularExpression(@"^(?:[01]\d|2[0-3]):[0-5]\d$")] public string? After {get;set;}
    [AllowedValues(60,120)] public int DurationMinutes {get;set;}=60;
    // "rating" lists the best-rated pitches first; null keeps the cheapest first.
    [AllowedValues(null,"rating")] public string? Sort {get;set;}
}
public sealed class AssistantRequest
{
    [Required,StringLength(500,MinimumLength=1)] public string Message {get;set;}="";
    [Required] public AssistantFilters Context {get;set;}=new();
    [StringLength(40)] public string? Topic {get;set;}
    [MaxLength(6)] public string[]? History {get;set;}
    public DiscoveryLocation? Location {get;set;}
    [StringLength(8000)] public string? ResultsToken {get;set;}
    [StringLength(16000)] public string? ConversationToken {get;set;}
}
public sealed class DiscoveryLocation
{
    [Range(-90,90)] public double Latitude {get;set;}
    [Range(-180,180)] public double Longitude {get;set;}
    [AllowedValues(5,10,15,25,40,50)] public int RadiusKm {get;set;}=40;
}
public sealed record AssistantItemFacts(string Status,int? Registered=null,int? Capacity=null,int? Held=null,DateTimeOffset? RegistrationClosesAt=null,string? Direction=null);
public sealed record AssistantItem(string Kind,int Id,string Name,string City,string Area,string Format,decimal Price,string Image,string Url,DateTimeOffset? StartsAt,string Availability,double? DistanceKm,bool PriceKnown=true,AssistantItemFacts? Facts=null);
public sealed record AssistantResults(IReadOnlyList<AssistantItem> Items,int Total,int Page,int MissingCoordinates);


public sealed record AssistantPaymentStatus(Guid Id,string Description,decimal AmountJod,string Status,bool FinancialReview,DateTimeOffset CreatedAt);
