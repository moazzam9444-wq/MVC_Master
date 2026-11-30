using KicksMvc.Services.Activities;
using KicksMvc.Services.Tournaments;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Bookings;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace KicksMvc.Services.Assistant;

// Read-only adapters. Existing services own public visibility, derived states and Identity scoping.
public sealed class AssistantWebsiteReadService(TournamentService tournaments,ChallengeService challenges,FieldService fields,BookingService bookings,KicksMvc.Data.KicksDbContext db,TimeProvider clock)
{
    static JsonElement Json(object value)=>JsonSerializer.SerializeToElement(value);
    static string Text(JsonElement x,string key)=>x.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":"";
    static bool Flag(JsonElement x,string key)=>x.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.True;
    public async Task<AssistantResults> Tournaments(AssistantFilters f,DiscoveryLocation? location,CancellationToken ct,int resultPage=1,int size=6,int actor=0)
    {
        var rows=new List<AssistantItem>();var page=1;int total,missing=0;
        do
        {
            ct.ThrowIfCancellationRequested();
            var data=Json(await tournaments.List(0,false,new(){Page=page,Search=f.Search??f.City}));total=data.GetProperty("Total").GetInt32();
            foreach(var x in data.GetProperty("Items").EnumerateArray())
            {
                var state=Text(x,"Status");var city=Text(x,"City");var start=x.GetProperty("StartsAt").GetDateTimeOffset();var fee=x.GetProperty("EntryFee").GetDecimal();var id=x.GetProperty("Id").GetInt32();
                if(f.RecordId!=null&&id!=f.RecordId||f.City!=null&&city!=f.City||city==f.ExcludeCity||f.Format!=null&&Text(x,"Format")!=f.Format||!Price(fee,f)||!Date(start,f))continue;
                var status=f.Status??"upcoming";
                if(f.RecordId==null&&!MatchesState(state,start,status))continue;
                // Details supplies the same held-place counts and state used by the actual tournament UI.
                var detail=Json(await tournaments.Details(0,id,false,false));
                if(f.Status=="eligible"&&!await RegistrationEligible(actor,id,ct))continue;
                var count=detail.GetProperty("Count").GetInt32();var held=detail.GetProperty("HeldCount").GetInt32();var capacity=x.GetProperty("Capacity").GetInt32();
                if(status=="open"&&(state!="Registration Open"||count+held>=capacity))continue;
                double? km=null;
                if(location!=null)
                {
                    var venue=await fields.PublicFields.AsNoTracking().SingleOrDefaultAsync(v=>v.Id==x.GetProperty("FieldId").GetInt32(),ct);
                    if(venue?.Latitude==null||venue.Longitude==null||venue.LocationPrecision!="exact"){missing++;continue;}
                    km=AssistantDiscoveryService.Distance(location.Latitude,location.Longitude,(double)venue.Latitude,(double)venue.Longitude);if(km>location.RadiusKm)continue;
                }
                rows.Add(new("tournaments",id,Text(x,"Name"),city,Text(x,"Field"),Text(x,"Format"),fee,Text(x,"Image"),"/Pages/Tournaments/tournament-details.html?id="+id,start,
                    $"{Text(detail,"Status")} · {count}/{capacity} registered · {held} held · {Math.Max(0,capacity-count-held)} remaining · registration closes {Text(detail,"RegistrationClosesAt")}",km,Facts:new(Text(detail,"Status"),count,capacity,held,detail.GetProperty("RegistrationClosesAt").ValueKind==JsonValueKind.String?detail.GetProperty("RegistrationClosesAt").GetDateTimeOffset():null)));
            }
            if(page*12<total&&page>=1000)throw new ActivityException("Search too broad; choose a city.");
        }while(page++*12<total);
        return Page(rows,f,missing,resultPage,size);
    }
    public async Task<string> ChallengeExplanation(int actor,AssistantFilters f,bool ar,CancellationToken ct)
    {
        var captain=await db.Teams.AnyAsync(t=>t.CaptainId==actor,ct);
        if(!captain)return ar?"حسابك لاعب، لكنك مش كابتن فريق حاليًا. الكابتن وحده بشوف المقترحات المرسلة لفريقه وبرد عليها.":"You are a player but not a current team captain. Only the current captain can read and respond to team proposals.";
        return ar?"ما في تحديات مطابقة لحساب فريقك بهاي الحالة والاتجاه. المقترحات القديمة بدون فريق مستلم مش تحديات واردة قابلة للرد.":"No proposals match your captain account, direction and status. Legacy records without a target team are not incoming invitations.";
    }
    public async Task<AssistantResults> Challenges(int actor,AssistantFilters f,CancellationToken ct)
    {
        var rows=new List<AssistantItem>();int page=1,total;
        var mode=f.Direction=="incoming"?"received":f.Direction=="outgoing"?"sent":"browse";
        do
        {
            ct.ThrowIfCancellationRequested();var data=Json(await challenges.List(actor,new(){Page=page,Search=f.Search,Mode=mode}));total=data.GetProperty("Total").GetInt32();
            foreach(var x in data.GetProperty("Items").EnumerateArray())
            {
                var id=x.GetProperty("Id").GetInt32();var start=x.GetProperty("StartsAt").GetDateTimeOffset();var status=Text(x,"Status");
                var wanted=f.Status??"pending";
                if(f.RecordId!=null&&f.RecordId!=id||!Date(start,f))continue;
                if(wanted!="all"&&!(wanted switch{"accepted"=>status=="Accepted"||status=="Awaiting payment","rejected"=>status=="Rejected","expired"=>status=="Expired","cancelled"=>status=="Cancelled",_=>status=="Pending"&&start>clock.GetUtcNow()}))continue;
                var proposal=await db.Challenges.AsNoTracking().SingleAsync(c=>c.Id==id,ct);if(proposal.OpponentTeamId==null)continue;
                if(f.City!=null&&proposal.City!=f.City||proposal.City==f.ExcludeCity||f.Format!=null&&proposal.Format!=f.Format)continue;
                var direction=Flag(x,"IsHost")?"outgoing":"incoming";
                var facts=new AssistantItemFacts(status,Direction:direction);
                if(status=="Pending")
                {
                    var teamIds=new[]{proposal.HostTeamId,proposal.OpponentTeamId.Value};
                    if(await db.Teams.CountAsync(t=>teamIds.Contains(t.Id)&&t.Format==proposal.Format&&t.Captain.Status=="Active"&&t.Members.Any(m=>m.UserId==t.CaptainId)&&db.UserRoles.Any(ur=>ur.UserId==t.CaptainId&&db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name=="player")),ct)!=2)continue;
                    if(f.Status=="eligible"&&!Flag(x,"CanRespond"))continue;
                }
                if(proposal.FieldId is not int fieldId)
                {
                    if(f.MinPrice!=null||f.MaxPrice!=null)continue;
                    rows.Add(new("challenges",id,Text(x,"Host")+" / "+Text(x,"Target"),proposal.City,"",proposal.Format,0,"","/Pages/Challenges/challenges.html",start,status+" · "+direction+" · price not set",null,PriceKnown:false,Facts:facts));continue;
                }
                var venue=await fields.PublicFields.AsNoTracking().SingleOrDefaultAsync(v=>v.Id==fieldId,ct);if(venue==null)continue;
                if(proposal.QuotedPrice is not decimal price||!Price(price,f))continue;
                if(status=="Pending")
                {
                    if(venue.Format!=proposal.Format||price!=ActivityRules.Price(venue.HourlyPrice,proposal.DurationMinutes))continue;
                    var schedule=await bookings.AvailabilityAsync(fieldId,DateOnly.FromDateTime(start.ToOffset(TimeSpan.FromHours(3)).DateTime),proposal.DurationMinutes);
                    if(!schedule.Slots.Any(slot=>slot.Available&&slot.Time==start.ToOffset(TimeSpan.FromHours(3)).ToString("HH:mm")))continue;
                }
                rows.Add(new("challenges",id,Text(x,"Host")+" / "+Text(x,"Target"),proposal.City,venue.Name,proposal.Format,price,"/assets/images/field1-home.webp","/Pages/Challenges/challenges.html",start,status+" · "+direction,null,Facts:facts));
            }
            if(page*12<total&&page>=1000)throw new ActivityException("Search too broad.");
        }while(page++*12<total);
        return Page(rows,f,0);
    }
    async Task<bool> RegistrationEligible(int actor,int id,CancellationToken ct)
    {
        if(actor<=0)return false;
        var detail=Json(await tournaments.Details(actor,id,false,true));if(!Flag(detail,"CanRegister"))return false;
        var team=await db.Teams.AsNoTracking().SingleOrDefaultAsync(t=>t.CaptainId==actor,ct);if(team==null)return false;
        if(!await db.TeamMembers.AnyAsync(m=>m.TeamId==team.Id&&m.UserId==actor,ct))return false;
        var existing=await db.TournamentRegistrations.AsNoTracking().SingleOrDefaultAsync(r=>r.TournamentId==id&&r.TeamId==team.Id,ct);
        if(existing!=null&&await db.GatewayPayments.AnyAsync(p=>p.RegistrationId==existing.Id&&p.Status=="Paid",ct))return false;
        var ids=existing==null?await db.TeamMembers.Where(m=>m.TeamId==team.Id).Select(m=>m.UserId).ToArrayAsync(ct):await db.RegistrationPlayers.Where(p=>p.RegistrationId==existing.Id).Select(p=>p.UserId).ToArrayAsync(ct);
        if(await db.Users.AnyAsync(u=>ids.Contains(u.Id)&&(u.Status!="Active"||!db.UserRoles.Any(ur=>ur.UserId==u.Id&&db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name=="player"))),ct))return false;
        return !await db.RegistrationPlayers.AnyAsync(p=>ids.Contains(p.UserId)&&p.Registration.TournamentId==id&&p.Registration.TeamId!=team.Id&&(p.Registration.Status=="Registered"||p.Registration.Status=="Pending"&&p.Registration.PaymentDeadline>clock.GetUtcNow()),ct);
    }
    bool MatchesState(string state,DateTimeOffset start,string status)=>status switch
    {"all"=>true,"open" or "eligible"=>state=="Registration Open","full"=>state=="Registration Full","ongoing"=>state=="In Progress","completed"=>state=="Completed",_=>start>clock.GetUtcNow()&&state is not("Completed" or "Cancelled" or "Legacy history")};
    static bool Price(decimal p,AssistantFilters f)=>(f.MinPrice==null||(f.MinPriceExclusive?p>f.MinPrice:p>=f.MinPrice))&&(f.MaxPrice==null||(f.MaxPriceExclusive?p<f.MaxPrice:p<=f.MaxPrice));
    static bool Date(DateTimeOffset start,AssistantFilters f){var local=start.ToOffset(TimeSpan.FromHours(3));return(f.Date==null||DateOnly.FromDateTime(local.DateTime)==f.Date)&&(f.After==null||(f.ExactTime?local.ToString("HH:mm")==f.After:string.CompareOrdinal(local.ToString("HH:mm"),f.After)>=0));}
    static AssistantResults Page(List<AssistantItem> rows,AssistantFilters f,int missing,int page=1,int size=6)=>new(rows.OrderBy(x=>x.DistanceKm??0).ThenBy(x=>x.Price).ThenBy(x=>x.Id).Skip((page-1)*size).Take(Math.Min(f.Limit??size,size)).ToArray(),rows.Count,page,missing);
}
