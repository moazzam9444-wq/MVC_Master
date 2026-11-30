using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

// Explicit CLI fixture for real HTTP inference tests. Never referenced by the website.
// Only new, manifest-owned challenge rows are removed; existing demo rows remain untouched.
static class AssistantLiveFixture
{
    public static async Task Run(string action,string path)
    {
        TestDatabase.RequireIsolated();
        using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();
        var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        if(action=="cleanup")
        {
            var manifest=JsonDocument.Parse(File.ReadAllText(path));
            var marker=manifest.RootElement.GetProperty("marker").GetString()!;
            if(!marker.StartsWith("assistant-live-"))throw new Exception("Not an owned test fixture");
            var ids=manifest.RootElement.GetProperty("challenges").EnumerateArray().Select(c=>c.GetProperty("id").GetInt32()).ToArray();
            await using var tx=await db.Database.BeginTransactionAsync();
            var owned=await db.Challenges.Where(c=>ids.Contains(c.Id)&&c.Note==marker&&c.Booking==null).ToListAsync();
            if(owned.Count!=ids.Length)throw new Exception("Fixture changed; refusing cleanup");
            db.ChallengeRequests.RemoveRange(await db.ChallengeRequests.Where(c=>ids.Contains(c.ChallengeId)).ToListAsync());
            db.Challenges.RemoveRange(owned);await db.SaveChangesAsync();await tx.CommitAsync();
            Console.WriteLine($"Removed {owned.Count} owned test challenges only.");return;
        }
        if(action!="setup"||File.Exists(path))throw new Exception("Expected a new fixture manifest");
        var teams=await db.Teams.AsNoTracking().Where(t=>t.Captain.Email!.EndsWith("@kicks-demo.test")).OrderBy(t=>t.Id).Select(t=>new{t.Id,t.Format,t.CaptainId,t.Captain.Email}).ToListAsync();
        var pair=teams.GroupBy(t=>t.Format).First(g=>g.Count()>=2).Take(2).ToArray();var a=pair[0];var b=pair[1];
        var service=scope.ServiceProvider.GetRequiredService<ChallengeService>();
        var markerValue="assistant-live-"+Guid.NewGuid().ToString("N");
        var created=new List<object>();var day=DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime).AddDays(5);
        for(var i=0;i<4;i++)
        {
            var host=i==1?a:b;var target=i==1?b:a;
            var id=await service.Create(host.CaptainId,new(){TargetTeamId=target.Id,Date=day.AddDays(i),Hour=18,Note=markerValue});
            if(i>=2)
            {
                var detail=JsonSerializer.SerializeToElement(await service.Detail(target.CaptainId,id));
                await service.Respond(target.CaptainId,id,i==2?"accept":"reject",detail.GetProperty("Version").GetString()!);
            }
            created.Add(new{id,state=i==2?"accepted":i==3?"rejected":"pending",direction=i==1?"outgoing":"incoming"});
        }
        var read=scope.ServiceProvider.GetRequiredService<AssistantWebsiteReadService>();
        var cups=await read.Tournaments(new(){Kind="tournaments",City="Amman"},null,default,size:100);
        var zero=await db.Fields.AsNoTracking().Where(f=>f.HourlyPrice==0).Select(f=>new{f.Id,f.Name,f.IsArchived,OwnerTestAccount=f.Owner.Email!.EndsWith(".test"),f.Description}).ToArrayAsync();
        var snapshot=new{marker=markerValue,captain=a.Email,otherCaptain=b.Email,outsider=teams.First(t=>t.Id!=a.Id&&t.Id!=b.Id).Email,challenges=created,cups,zeroPriceRecords=zero};
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);File.WriteAllText(path,JsonSerializer.Serialize(snapshot,new JsonSerializerOptions{WriteIndented=true}));
        Console.WriteLine($"Created 4 temporary fieldless challenges using real Create/Respond services. Manifest: {path}");
    }
}

