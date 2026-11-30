using Microsoft.AspNetCore.DataProtection;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;

// Short-lived, authenticated references to public results. No records or location sent to Ollama.
public sealed class AssistantReferenceService(IDataProtectionProvider provider)
{
    readonly ITimeLimitedDataProtector protector=provider.CreateProtector("Kicks.Assistant.PublicResults.v1").ToTimeLimitedDataProtector();
    sealed record Reference(string Kind,int Id);
    public IReadOnlyList<(string Kind,int Id)> Comparison(AssistantRequest request)
    {
        if(request.ResultsToken==null||!Regex.IsMatch(AssistantKnowledgeService.Normalize(request.Message),"قارن|مقارنه|compare|comparison"))return [];
        try{return (JsonSerializer.Deserialize<Reference[]>(protector.Unprotect(request.ResultsToken))??[]).Take(6).Select(x=>(x.Kind,x.Id)).ToArray();}
        catch(System.Security.Cryptography.CryptographicException){return [];}
        catch(JsonException){return [];}
    }
    public string? Issue(AssistantResults results)
    {
        var rows=results.Items.Where(x=>x.Kind is "fields" or "games" or "tournaments" or "teams").Take(6).Select(x=>new Reference(x.Kind,x.Id)).ToArray();
        return rows.Length==0?null:protector.Protect(JsonSerializer.Serialize(rows),TimeSpan.FromMinutes(20));
    }
    public (string? Kind,int? Id,bool Ambiguous) Resolve(AssistantRequest request)
    {
        var q=AssistantKnowledgeService.Normalize(request.Message);
        if(Regex.IsMatch(q,"قارن|مقارنه|compare|comparison"))return(null,null,false);
        if(!Regex.IsMatch(q,"فيها|فيه|بتبلش|ببلش|مكان ضايل|كم.*(?:رسوم|سعر|فريق|مكان)|متي.*(?:تبد|بتبد|بتبل)|when.*(?:start|begin)|how much|how many|registration.*still|التسجيل.*لسه|first one|second one|الاول|الثاني|details.*(?:it|one)|تفاصيلها"))return(null,null,false);
        if(string.IsNullOrEmpty(request.ResultsToken))return(null,null,false);
        try
        {
            var rows=JsonSerializer.Deserialize<Reference[]>(protector.Unprotect(request.ResultsToken))??[];
            var index=Regex.IsMatch(q,"second|الثاني")?1:Regex.IsMatch(q,"first|الاول")?0:rows.Length==1?0:-1;
            return index>=0&&index<rows.Length?(rows[index].Kind,rows[index].Id,false):(null,null,true);
        }
        catch(System.Security.Cryptography.CryptographicException){return(null,null,true);}
        catch(JsonException){return(null,null,true);}
    }
}
