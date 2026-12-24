using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using KicksMvc.Services.WorldFootball;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

static class WorldFootballTests
{
    const string Token = "test-only-world-header";
    sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now = DateTimeOffset.UtcNow;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    sealed class Fake(Clock clock) : HttpMessageHandler
    {
        public int Calls;
        public bool Fail;
        public bool Header = true;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Interlocked.Increment(ref Calls);
            Header &= request.Headers.GetValues("X-Auth-Token").Single() == Token;
            await Task.Delay(30, ct);
            if (Fail) return new(HttpStatusCode.TooManyRequests) { Content = new StringContent(Token) };
            var path = request.RequestUri!.AbsolutePath[3..];
            var day = clock.Now.ToOffset(TimeSpan.FromHours(3)).Date;
            string[] teams = ["Arsenal", "Chelsea", "Liverpool", "Fulham", "Aston Villa", "Everton", "Barcelona", "Real Madrid", "Napoli", "Roma"];
            object Club(int index) => new { id = index + 1, name = teams[index], crest = "https://example.invalid/bad.svg" };
            var pl = new { code = "PL", name = "Premier League" };
            var pd = new { code = "PD", name = "Primera Division" };
            var sa = new { code = "SA", name = "Serie A" };
            object Game(int i, int hour, string status, int? h, int? a, int offset = 0) => new {
                id = 101+i, competition = i < 6 ? pl : i == 6 ? pd : sa, matchday = 16,
                utcDate = new DateTimeOffset(day.AddHours(hour).AddMinutes(30).AddDays(offset), TimeSpan.Zero),
                status, homeTeam = Club(i), awayTeam = Club(i+1), venue = "Emirates Stadium",
                score = new { fullTime = new { home=h, away=a }, halfTime = new {home=1,away=0} },
                goals = new[] { new {minute=23, scorer=new { name="Alex" }, team=Club(i)} },
                ignored="raw-private-field"
            };
            var games = new[] { Game(0,15,"FINISHED",2,1),Game(2,17,"IN_PLAY",1,1),Game(4,19,"TIMED",null,null),
                Game(6,18,"PAUSED",0,0),Game(8,-2,"FINISHED",3,1),Game(0,21,"TIMED",null,null) };
            object response = path switch {
                "/competitions" => new { competitions = new[] {pl,pd,sa,new { code="OTHER",name="Blocked" }} },
                "/matches" => new {matches=games},
                _ when path.StartsWith("/competitions/") => new { standings = new[] { new { type="TOTAL",
                    table=Enumerable.Range(0,8).Select(i=>new {position=i+1,team=Club(i),playedGames=16,won=12-i,draw=3,lost=1+i,goalDifference=19-i*4,points=39-i*3,form="W,D,W,L,W"}) } } },
                _ when path.StartsWith("/matches/") => games.FirstOrDefault(x=>((dynamic)x).id==int.Parse(path.Split('/')[2])) ?? games[0],
                _ when path.EndsWith("/matches") => new { matches = new[] {Game(0,15,"FINISHED",2,1,-1)} },
                _ => new {id=1,name="Arsenal",venue="Emirates Stadium",clubColors="Red / White",founded=1886,area=new {name="England"},squad=new[]{new {name="Sam",position="Defence"}}}
            };
            return new(HttpStatusCode.OK) { Content = JsonContent.Create(response) };
        }
    }

    public static async Task Run()
    {
        using var baseFactory = new AuthFactory();
        var clock = new Clock();
        var fake = new Fake(clock);
        var day = DateOnly.FromDateTime(clock.Now.ToOffset(TimeSpan.FromHours(3)).Date);
        var date = day.ToString("yyyy-MM-dd");
        var count = 0;
        void Check(bool ok, string label)
        {
            if (!ok) throw new Exception("FAIL " + label);
            Console.WriteLine("PASS " + label);
            count++;
        }
        using var factory = baseFactory.WithWebHostBuilder(b => b.ConfigureTestServices(s => {
            s.AddSingleton<TimeProvider>(clock);
            s.AddSingleton(new FootballDataSettings { Enabled=true, ApiKey=Token });
            s.AddHttpClient<FootballDataClient>().ConfigurePrimaryHttpMessageHandler(()=>fake);
        }));
        using var client = factory.CreateClient();
        async Task<JsonElement> Read(string url)
        {
            using var r = await client.GetAsync("/api/world/"+url);
            var text = await r.Content.ReadAsStringAsync();
            Check(r.IsSuccessStatusCode && !text.Contains(Token) && !text.Contains("raw-private-field") &&
                r.Headers.CacheControl is {Public:true, MaxAge:var age} && age == TimeSpan.FromSeconds(30), "safe public response "+url);
            return JsonSerializer.Deserialize<JsonElement>(text);
        }
        foreach (var path in new[]{"matches?date=bad","matches?date="+day.AddDays(8).ToString("yyyy-MM-dd"),
            "matches?date="+date+"&comp=BAD","standings/XYZ","matches/0","teams/-2","teams/abc"})
            Check((await client.GetAsync("/api/world/"+path)).StatusCode==HttpStatusCode.BadRequest, "reject "+path);
        var list = "matches?date="+date;
        var results = await Task.WhenAll(Read(list), Read(list+"&comp=PL"));
        var games = results[0].GetProperty("data").GetProperty("matches");
        Check(games.GetArrayLength()==5 && games[0].GetProperty("kickoff").GetDateTimeOffset().Hour==1 &&
            games[0].GetProperty("kickoff").GetDateTimeOffset().Offset==TimeSpan.FromHours(3), "Amman midnight boundaries");
        Check(results[1].GetProperty("data").GetProperty("matches").GetArrayLength()==3, "competition filter");
        Check(games[1].GetProperty("home").GetProperty("crest").ValueKind==JsonValueKind.Null,"untrusted crest stripped");
        await Read(list);
        Check(fake.Calls==1 && fake.Header,"single flight and shared cached day");
        Check((await Read("competitions")).GetProperty("data").GetArrayLength()==3,"free competitions only");
        Check((await Read("standings/PL")).GetProperty("data")[0].GetProperty("rows")[0].GetProperty("points").GetInt32()==39,"standings mapping");
        Check((await Read("matches/101")).GetProperty("data").GetProperty("detail").GetProperty("goals")[0].GetProperty("minute").GetInt32()==23,"goals mapping");
        Check((await Read("teams/1")).GetProperty("data").GetProperty("profile").GetProperty("founded").GetInt32()==1886,"team mapping");
        Check((await Read("standings/SA")).GetProperty("state").GetString()=="error" && fake.Calls==8,"ninth call blocked");
        clock.Now=clock.Now.AddSeconds(61);
        fake.Fail=true;
        Check((await Read(list)).GetProperty("state").GetString()=="stale" && fake.Calls==9,"429 fallback after rolling window");
        fake.Fail=false;
        clock.Now=clock.Now.AddSeconds(61);
        for(int i=0;i<8;i++) await Read("standings/"+WorldFootballService.Codes[i+1]);
        Check((await Read(list)).GetProperty("state").GetString()=="stale" && fake.Calls==17,"limit returns stale copy");
        using var disconnected = baseFactory.WithWebHostBuilder(b=>b.ConfigureTestServices(s=>s.AddSingleton(new FootballDataSettings { Enabled=true })));
        using var visitor = disconnected.CreateClient();
        foreach(var page in new[]{"/world-football","/world-football/match?id=1","/world-football/team?id=2"})
        {
            var html=await visitor.GetStringAsync("/world-football/"+page);
            Check(html.Contains("world-football.js") && !html.Contains(Token), "guest page "+page);
        }
        Check((await visitor.GetStringAsync("/api/world/"+list)).Contains("offline"),"missing key");
        Console.WriteLine($"World football: {count} checks passed.");
    }
}
