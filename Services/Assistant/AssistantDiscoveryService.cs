using KicksMvc.Data;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Bookings;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
namespace KicksMvc.Services.Assistant;
// Public catalogue only. The model never sees these records or a database handle.
public sealed class AssistantDiscoveryService(KicksDbContext db,FieldService fields,BookingService bookings,TimeProvider clock)
{
    public async Task<AssistantResults> Search(AssistantFilters f,int page=1,DiscoveryLocation? location=null,CancellationToken ct=default,int size=6)
    {
        if(f.After!=null&&f.Date==null)return new([],0,page,0);
        var now=clock.GetUtcNow();var query=fields.PublicFields.AsNoTracking();
        if(!string.IsNullOrWhiteSpace(f.City))query=query.Where(x=>x.City==f.City);
        if(f.ExcludeCity!=null)query=query.Where(x=>x.City!=f.ExcludeCity);
        if(f.RecordId!=null&&f.Kind=="fields")query=query.Where(x=>x.Id==f.RecordId);
        if(f.MinPlayers is int players)query=query.Where(x=>x.Format=="5v5"&&players<=10||x.Format=="6v6"&&players<=12||x.Format=="7v7"&&players<=14);
        if(f.Format!=null)query=query.Where(x=>x.Format==f.Format);
        if(!string.IsNullOrWhiteSpace(f.Search)){var s=f.Search.Trim();query=query.Where(x=>x.Name.Contains(s)||x.Area.Contains(s)||x.OpenGames.Any(g=>g.Title.Contains(s))||x.Tournaments.Any(t=>t.Name.Contains(s)));}
        var venues=await query.Include(x=>x.Images).ToListAsync(ct);
        var results=new List<AssistantItem>();int missing=0;var ratings=venues.ToDictionary(v=>v.Id,v=>v.Rating);
        foreach(var field in venues)
        {
            var image=field.Images.OrderBy(x=>x.SortOrder).FirstOrDefault();
            var photo=image==null?"/assets/images/field1-home.webp":"/media/fields/"+Uri.EscapeDataString(image.StorageUrl);
            var venueMatches=string.IsNullOrWhiteSpace(f.Search)||field.Name.Contains(f.Search,StringComparison.OrdinalIgnoreCase)||field.Area.Contains(f.Search,StringComparison.OrdinalIgnoreCase);
            double? km=null;
            if(location!=null){if(field.Latitude is null||field.Longitude is null||field.LocationPrecision!="exact"||Math.Abs((double)field.Latitude)>90||Math.Abs((double)field.Longitude)>180){missing++;continue;}km=Distance(location.Latitude,location.Longitude,(double)field.Latitude,(double)field.Longitude);if(km>location.RadiusKm)continue;}
            if(venueMatches&&(f.Kind is null or "fields")&&PriceMatches(f.BudgetBasis=="hour"||f.BudgetBasis==null?field.HourlyPrice:field.HourlyPrice*f.DurationMinutes/60m/(f.BudgetBasis=="person"?(f.MinPlayers??1):1),f))
            {
                var available="Check live schedule";bool include=true;
                if(f.Date is DateOnly date){try{var a=await bookings.AvailabilityAsync(field.Id,date,f.DurationMinutes);var slots=a.Slots.Where(s=>s.Available&&(f.After==null||(f.ExactTime?s.Time==f.After:string.CompareOrdinal(s.Time,f.After)>=0))).ToArray();include=slots.Length>0;available=string.Join(", ",slots.Select(s=>s.Time))+" · "+f.DurationMinutes+" min";}catch(BookingRuleException){include=false;}}
                if(include)results.Add(new("fields",field.Id,field.Name,field.City,field.Area,field.Format,field.HourlyPrice,photo,"/fields/details?id="+field.Id,null,available,km));
            }
            if(f.Kind is null or "games")
            {
                var games=await db.OpenGames.AsNoTracking().Where(g=>g.FieldId==field.Id&&g.Status=="Scheduled"&&g.StartsAt>now).Select(g=>new{g.Id,g.Title,g.StartsAt,g.Capacity,g.DurationMinutes,Count=g.Participants.Count(p=>(p.Status=="Joined" || p.Status=="Pending" && db.GatewayPayments.Any(pay=>pay.GameParticipantId==p.Id && pay.Status=="Pending" && pay.HoldExpiresAt>now)))}).ToListAsync(ct);
                foreach(var g in games)if((venueMatches||g.Title.Contains(f.Search!,StringComparison.OrdinalIgnoreCase))&&PriceMatches(0,f)&&g.Count+(f.MinPlayers??1)<=g.Capacity&&(!f.DurationSpecified||g.DurationMinutes==f.DurationMinutes)&&(f.RecordId==null||f.RecordId==g.Id)&&Matches(g.StartsAt,f))results.Add(new("games",g.Id,g.Title,field.City,field.Area,field.Format,0,photo,"/open-games/details?id="+g.Id,g.StartsAt,$"{g.Capacity-g.Count} places · free",km));
            }
            if(f.Kind is null or "tournaments")
            {
                var tournaments=await db.Tournaments.AsNoTracking().Where(t=>t.FieldId==field.Id&&t.Status!="Cancelled"&&t.MatchDurationMinutes!=null&&t.DrawStartedAt==null&&t.StartsAt>now&&t.RegistrationOpensAt<=now&&t.RegistrationClosesAt>now&&(t.EntryFee==0||t.RegistrationClosesAt>=now.AddMinutes(30))).Select(t=>new{t.Id,t.Name,t.StartsAt,t.EntryFee,t.Capacity,Count=t.Registrations.Count(r=>r.Status=="Registered"||r.Status=="Pending"&&r.PaymentDeadline>now)}).ToListAsync(ct);
                foreach(var t in tournaments)if((venueMatches||t.Name.Contains(f.Search!,StringComparison.OrdinalIgnoreCase))&&t.Count<t.Capacity&&PriceMatches(t.EntryFee,f)&&Matches(t.StartsAt,f))results.Add(new("tournaments",t.Id,t.Name,field.City,field.Area,field.Format,t.EntryFee,photo,"/tournaments/details?id="+t.Id,t.StartsAt,$"{t.Capacity-t.Count} team places · registration open; captain eligibility checked on entry",km));
            }
        }
        var sorted=location!=null?results.OrderBy(x=>x.DistanceKm).ThenBy(x=>x.Id):f.Sort=="rating"?results.OrderByDescending(x=>x.Kind=="fields"&&ratings.TryGetValue(x.Id,out var r)?r:0).ThenBy(x=>x.Price).ThenBy(x=>x.Id):results.OrderBy(x=>x.Price).ThenBy(x=>x.Id);
        return new(sorted.Skip((page-1)*size).Take(f.Limit is int limit?Math.Min(size,limit):size).ToArray(),results.Count,page,missing);
    }
    static bool PriceMatches(decimal price,AssistantFilters f)=>(f.MinPrice==null||(f.MinPriceExclusive?price>f.MinPrice:price>=f.MinPrice))&&(f.MaxPrice==null||(f.MaxPriceExclusive?price<f.MaxPrice:price<=f.MaxPrice));
    static bool Matches(DateTimeOffset start,AssistantFilters f){var local=start.ToOffset(TimeSpan.FromHours(3));return(f.Date==null||DateOnly.FromDateTime(local.DateTime)==f.Date)&&(f.After==null||(f.ExactTime?local.ToString("HH:mm")==f.After:string.CompareOrdinal(local.ToString("HH:mm"),f.After)>=0));}
    public static double Distance(double lat1,double lon1,double lat2,double lon2){double R(double n)=>n*Math.PI/180;var a=Math.Pow(Math.Sin(R(lat2-lat1)/2),2)+Math.Cos(R(lat1))*Math.Cos(R(lat2))*Math.Pow(Math.Sin(R(lon2-lon1)/2),2);return 6371*2*Math.Asin(Math.Sqrt(Math.Clamp(a,0,1)));}
}




