using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

// Consumes the prepared scenario on a dedicated disposable preview copy, then reseed that copy.
static class PlaygroundScenarioTests
{
    static int checks;
    static void Check(bool ok, string label)
    {
        if (!ok) throw new Exception("Scenario cycle failed: " + label);
        checks++;
        Console.WriteLine("PASS scenario: " + label);
    }
    static async Task<JsonElement> Read(HttpClient c, string url)
    {
        using var r = await c.GetAsync(url);
        if (!r.IsSuccessStatusCode) throw new Exception($"GET {url}: {(int)r.StatusCode}");
        return JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();
    }
    static async Task<HttpResponseMessage> Post(HttpClient c, string url, Dictionary<string,string>? data = null)
    {
        data ??= [];
        var html = await c.GetStringAsync("/index.html");
        var state = Regex.Match(html, "<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>", RegexOptions.Singleline).Groups[1].Value;
        data["__RequestVerificationToken"] = JsonDocument.Parse(state).RootElement.GetProperty("token").GetString()!;
        return await c.PostAsync(url, new FormUrlEncodedContent(data));
    }
    static string V(JsonElement element) => element.GetProperty("version").GetString()!;
    public static async Task Run()
    {
        var target = new SqlConnectionStringBuilder(TestDatabase.ConnectionString).InitialCatalog;
        if (!Regex.IsMatch(target, @"^Kicks_BookingTest_20261218_[a-f0-9]{8}$"))
            throw new InvalidOperationException("This consumes scenario fixtures: use only the dedicated December 18 preview copy.");
        using var factory = new AuthFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        Check(await db.Users.CountAsync() == 34 && await db.Users.AllAsync(u => u.Email!.EndsWith("@kicks.test")), "only prepared accounts on disposable copy");
        using var captain = factory.NewClient(); using var owner = factory.NewClient();
        using var recruiter = factory.NewClient(); using var player = factory.NewClient();
        foreach (var (client, email) in new[] { (captain,"p1"), (owner,"owner1"), (recruiter,"p21"), (player,"p25") })
        {
            using var r = await Post(client, "/Pages/Auth/login.html", new() { ["Email"] = email+"@kicks.test", ["Password"] = "Kicks123" });
            Check(r.StatusCode == HttpStatusCode.Redirect, email+" signs in with published password");
        }
        var fieldPage = await Read(player, "/api/fields");
        Check(fieldPage.GetProperty("total").GetInt32() == 6, "six real named public venues");
        foreach (var f in fieldPage.GetProperty("items").EnumerateArray())
        {
            foreach (var image in f.GetProperty("images").EnumerateArray())
            {
                using var r = await player.GetAsync(image.GetString());
                Check(r.IsSuccessStatusCode && r.Content.Headers.ContentType!.MediaType!.StartsWith("image/"), "public gallery image served");
            }
        }
        var freeGame = await db.OpenGames.SingleAsync(g => g.Title.StartsWith("لمة شمال"));
        using (var r = await Post(player, $"/games/{freeGame.Id}/join")) Check(r.StatusCode == HttpStatusCode.Created, "p25 claims the final free game place");
        Check((await Read(player,$"/api/games/{freeGame.Id}")).GetProperty("status").GetString() == "Full", "joined game becomes full");
        using (var r = await Post(player, $"/games/{freeGame.Id}/leave")) Check(r.IsSuccessStatusCode, "p25 releases the place");
        var paidGame = await db.OpenGames.SingleAsync(g => g.PlayerFee > 0);
        using (var r = await Post(player, $"/games/{paidGame.Id}/join"))
        {
            var json = JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement;
            Check(r.StatusCode == HttpStatusCode.Created && json.GetProperty("paymentUrl").GetString()!.StartsWith('/'), "paid game creates a payment selection link");
        }
        var team = await db.Teams.SingleAsync(t => t.Name == "Salt Rovers");
        var detail = await Read(recruiter, $"/api/teams/{team.Id}");
        var request = detail.GetProperty("requests").EnumerateArray().Single(r => r.GetProperty("status").GetString() == "Pending");
        using (var r = await Post(recruiter, $"/teams/{team.Id}/requests/{request.GetProperty("id").GetInt32()}/accept", new() { ["Version"] = V(request) }))
            Check(r.IsSuccessStatusCode, "p21 accepts the prepared p23 request");
        Check(await db.TeamMembers.CountAsync(m => m.TeamId == team.Id) == 5, "recruiting team reaches exactly five players");
        var cup = await db.Tournaments.SingleAsync(t => t.Name == "كأس عمّان");
        using (var r = await Post(captain, $"/tournaments/{cup.Id}/register")) Check(r.IsSuccessStatusCode, "p1 registers fourth team");
        detail = await Read(owner, $"/api/tournaments/{cup.Id}");
        using (var r = await Post(owner, $"/tournaments/{cup.Id}/draw", new() { ["Version"] = V(detail) }))
            Check(r.IsSuccessStatusCode, "owner1 can shuffle the prepared cup");
        foreach (var index in new[] { 0, 1, 2 })
        {
            detail = await Read(owner, $"/api/tournaments/{cup.Id}");
            var match = detail.GetProperty("matches")[index];
            Check(match.GetProperty("canAdvance").GetBoolean(), "match supports immediate drag winner");
            using var r = await Post(owner, $"/tournaments/{cup.Id}/matches/{match.GetProperty("id").GetInt32()}/advance", new()
            { ["Version"] = V(match), ["WinnerRegistrationId"] = match.GetProperty("slots")[0].GetProperty("registrationId").GetInt32().ToString() });
            Check(r.IsSuccessStatusCode, "drag action advances winner");
        }
        Check((await Read(owner, $"/api/tournaments/{cup.Id}")).GetProperty("champion").ValueKind == JsonValueKind.Object, "final produces champion");
        Console.WriteLine($"Completed {checks} prepared-scenario HTTP assertions. Reseed this disposable copy before use.");
    }
}
