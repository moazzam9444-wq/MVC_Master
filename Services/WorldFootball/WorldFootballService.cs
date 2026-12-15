using System.Text.Json.Nodes;

namespace KicksMvc.Services.WorldFootball;

public record Competition(string Code, string Name, string? Crest);
public record Club(int? Id, string Name, string? Crest);
public record Score(int? Home, int? Away);
public record Fixture(int Id, Competition Competition, int? Matchday, DateTimeOffset Kickoff,
    string Status, Club Home, Club Away, Score Score);
public record Standing(int Position, Club Team, int Played, int Won, int Draw, int Lost,
    int Gd, int Points, string? Form);
public record Table(string? Group, Standing[] Rows);
public record Goal(int? Minute, int? Added, string? Scorer, string? Side);
public record Detail(Fixture Match, string? Venue, string? Referee, Score Half, Goal[] Goals);
public record Player(string Name, string? Position);
public record Profile(Club Team, string? Country, int? Founded, string? Venue, string? Colors, Player[] Squad);
public record MatchPage(Detail Detail, Fixture[] HomeResults, Fixture[] AwayResults);
public record TeamPage(Profile Profile, Fixture[] Next, Fixture[] Results);
public record DayPage(Fixture[] Matches, DateOnly[] Next);

public sealed class WorldFootballService(FootballDataClient api, TimeProvider clock)
{
    public static readonly string[] Codes = ["PL","PD","SA","BL1","FL1","CL","EC","WC","DED","PPL","ELC","BSA"];
    static readonly TimeSpan Amman = TimeSpan.FromHours(3);
    public DateOnly Today => Day(clock.GetUtcNow());
    static DateOnly Day(DateTimeOffset time) => DateOnly.FromDateTime(time.ToOffset(Amman).DateTime);
    static string? Image(JsonNode? value) =>
        Uri.TryCreate(value?.ToString(), UriKind.Absolute, out var u) && u.Scheme == "https"
        && u.Host == "crests.football-data.org" && u.IsDefaultPort && u.UserInfo == "" ? u.AbsoluteUri : null;
    static IEnumerable<JsonNode> Rows(JsonNode? array) => array?.AsArray().OfType<JsonNode>() ?? [];
    static IEnumerable<JsonNode> Required(JsonNode? array) => Rows(array ?? throw new InvalidDataException());
    static Competition League(JsonNode n) => new((string)n["code"]!, (string)n["name"]!, Image(n["emblem"]));
    static Club Team(JsonNode? n) => new((int?)n?["id"], (string?)n?["shortName"] ?? (string?)n?["name"] ?? "—", Image(n?["crest"]));
    static Score ScoreOf(JsonNode? n) => new((int?)n?["home"], (int?)n?["away"]);
    static Fixture Match(JsonNode n)
    {
        var competition = League(n["competition"]!);
        if (!Codes.Contains(competition.Code)) throw new InvalidDataException();
        return new((int)n["id"]!, competition, (int?)n["matchday"], n["utcDate"]!.GetValue<DateTimeOffset>().ToOffset(Amman),
            (string)n["status"]!, Team(n["homeTeam"]), Team(n["awayTeam"]), ScoreOf(n["score"]?["fullTime"]));
    }
    static Fixture[] Games(JsonNode n) => Required(n["matches"]).Where(m => Codes.Contains((string?)m["competition"]?["code"]))
        .Select(Match).OrderBy(m => m.Kickoff).ToArray();

    public Task<Feed<Competition[]>> Competitions() => api.Get("/competitions",
        n => Required(n["competitions"]).Where(c => Codes.Contains((string?)c["code"])).Select(League)
            .OrderBy(c => Array.IndexOf(Codes,c.Code)).ToArray(), _ => TimeSpan.FromDays(1));

    public async Task<Feed<DayPage>> Matches(DateOnly date, string? code)
    {
        var today = Today;
        // UTC dateTo is exclusive. Include the previous evening for 00:00–02:59 in Amman.
        var day = await api.Get($"/matches?dateFrom={date.AddDays(-1):yyyy-MM-dd}&dateTo={date.AddDays(1):yyyy-MM-dd}",
            Games,
            _ => date < today ? TimeSpan.FromHours(6) : date == today ? TimeSpan.FromMinutes(1) : TimeSpan.FromMinutes(10));
        if (day.Data == null) return new(day.State);
        bool Selected(Fixture m) => code == null || m.Competition.Code == code;
        var matches = day.Data.Where(m => Day(m.Kickoff) == date && Selected(m)).ToArray();
        DateOnly[] next = [];
        var end = date.AddDays(7) < today.AddDays(7) ? date.AddDays(7) : today.AddDays(7);
        if (matches.Length == 0 && date < end && day.State == "ok")
        {
            var later = await api.Get($"/matches?dateFrom={date:yyyy-MM-dd}&dateTo={end.AddDays(1):yyyy-MM-dd}",
                Games, _ => TimeSpan.FromMinutes(10));
            next = (later.Data ?? []).Where(Selected).Select(m => Day(m.Kickoff)).Where(d => d > date && d <= end).Distinct().ToArray();
        }
        return new(day.State, new(matches, next), day.Updated);
    }

    public Task<Feed<Table[]>> Standings(string code) => api.Get($"/competitions/{code}/standings",
        n => Required(n["standings"]).Where(t => (string?)t["type"] == "TOTAL").Select(t =>
            new Table((string?)t["group"], Required(t["table"]).Select(r =>
                new Standing((int)r["position"]!, Team(r["team"]), (int)r["playedGames"]!, (int)r["won"]!,
                    (int)r["draw"]!, (int)r["lost"]!, (int)r["goalDifference"]!, (int)r["points"]!, (string?)r["form"])).ToArray())).ToArray(),
        _ => TimeSpan.FromMinutes(10));

    Task<Feed<Fixture[]>> Recent(int? id, bool upcoming = false) => id is not > 0
        ? Task.FromResult(new Feed<Fixture[]>("ok", []))
        : api.Get($"/teams/{id}/matches?status={(upcoming ? "SCHEDULED" : "FINISHED")}&limit=5",
            n => upcoming ? Games(n).Take(5).ToArray() : Games(n).Reverse().Take(5).ToArray(), _ => TimeSpan.FromMinutes(10));

    static Feed<T> Combine<T>(Feed<T> main, Feed<Fixture[]> first, Feed<Fixture[]> second) =>
        new[] { first, second }.Where(x => x.State == "stale").Aggregate(main, (result,x) =>
            result with { State = "stale", Updated = x.Updated < result.Updated ? x.Updated : result.Updated });

    public async Task<Feed<MatchPage>> Details(int id)
    {
        var info = await api.Get($"/matches/{id}", n => new Detail(Match(n), (string?)n["venue"],
            (string?)Rows(n["referees"]).FirstOrDefault(r => (string?)r["type"] == "REFEREE")?["name"],
            ScoreOf(n["score"]?["halfTime"]), Rows(n["goals"]).Select(g => new Goal((int?)g["minute"],
                (int?)g["injuryTime"], (string?)g["scorer"]?["name"], (string?)g["team"]?["name"])).ToArray()),
            d => d.Match.Status == "FINISHED" ? TimeSpan.FromHours(6) : TimeSpan.FromMinutes(1));
        if (info.Data is not { } detail) return new(info.State);
        var home = Recent(detail.Match.Home.Id);
        var away = Recent(detail.Match.Away.Id);
        await Task.WhenAll(home, away);
        return Combine(new Feed<MatchPage>(info.State, new(detail, home.Result.Data ?? [], away.Result.Data ?? []), info.Updated), home.Result, away.Result);
    }

    public async Task<Feed<TeamPage>> ProfileFor(int id)
    {
        var info = await api.Get($"/teams/{id}", n => new Profile(Team(n) with { Name = (string)n["name"]! },
            (string?)n["area"]?["name"], (int?)n["founded"], (string?)n["venue"], (string?)n["clubColors"],
            Rows(n["squad"]).Select(p => new Player((string)p["name"]!, (string?)p["position"])).ToArray()),
            _ => TimeSpan.FromHours(1));
        if (info.Data is not { } profile) return new(info.State);
        var next = Recent(id, true);
        var results = Recent(id);
        await Task.WhenAll(next, results);
        return Combine(new Feed<TeamPage>(info.State, new(profile, next.Result.Data ?? [], results.Result.Data ?? []), info.Updated), next.Result, results.Result);
    }
}
