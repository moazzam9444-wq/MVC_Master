using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static class OwnerProfileTests
{
    const string Route = "/api/owner/profile", Password = "TemporaryProfile2026!";
    static int passed;
    static readonly byte[] Png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jE1sAAAAASUVORK5CYII=");
    static void Check(bool value, string name) { if (!value) throw new Exception("FAIL: " + name); passed++; Console.WriteLine("PASS: " + name); }
    static async Task<string> Token(HttpClient client)
    {
        var html = await client.GetStringAsync("/index.html");
        var state = Regex.Match(html, "<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>", RegexOptions.Singleline);
        return JsonDocument.Parse(state.Groups[1].Value).RootElement.GetProperty("token").GetString()!;
    }
    static async Task Login(HttpClient client, string email)
    {
        using var response = await client.PostAsync("/Pages/Auth/login.html", new FormUrlEncodedContent(new Dictionary<string,string>
            { ["Email"] = email, ["Password"] = Password, ["__RequestVerificationToken"] = await Token(client) }));
        Check(response.StatusCode == HttpStatusCode.Redirect, "Identity login for profile fixture");
    }
    static async Task<JsonElement> Current(HttpClient client) => JsonDocument.Parse(await client.GetStringAsync(Route)).RootElement.Clone();
    static async Task<HttpResponseMessage> Post(HttpClient client, string stamp, Dictionary<string,string>? changes = null,
        byte[]? photo = null, string mime = "image/png", string fileName = "avatar.png", bool csrf = true)
    {
        using var form = new MultipartFormDataContent();
        var data = new Dictionary<string,string> { ["Name"] = "Profile test owner", ["Phone"] = "+962 79 123 4567", ["City"] = "Amman", ["Address"] = "Test address", ["ConcurrencyStamp"] = stamp };
        if (changes != null) foreach (var pair in changes) data[pair.Key] = pair.Value;
        foreach (var pair in data) form.Add(new StringContent(pair.Value), pair.Key);
        if (csrf) form.Add(new StringContent(await Token(client)), "__RequestVerificationToken");
        if (photo != null) { var file = new ByteArrayContent(photo); file.Headers.ContentType = new(mime); form.Add(file, "Avatar", fileName); }
        return await client.PostAsync(Route, form);
    }
    public static async Task Run()
    {
        var marker = "profile-" + Guid.NewGuid().ToString("N");
        using var factory = new AuthFactory(); using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
        var ids = new List<int>();
        try
        {
            await db.Database.OpenConnectionAsync();
            using (var command = db.Database.GetDbConnection().CreateCommand())
            {
                command.CommandText = "SELECT COUNT(*) FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.users') AND name IN ('full_name','phone','city','address','avatar_url','concurrency_stamp')";
                Check(Convert.ToInt32(await command.ExecuteScalarAsync()) == 6, "Existing SQL schema has all six required profile columns; no migration");
            }
            async Task<User> Create(string suffix, string role)
            {
                var user = new User { FullName = "Profile test " + suffix, Email = marker + suffix + "@example.test", UserName = marker + suffix + "@example.test", Status = "Active", LockoutEnabled = true };
                if (!(await users.CreateAsync(user, Password)).Succeeded) throw new Exception("Fixture creation failed");
                ids.Add(user.Id);
                if (!(await users.AddToRoleAsync(user, role)).Succeeded) throw new Exception("Fixture role failed");
                return user;
            }
            var owner = await Create("owner", "owner"); var other = await Create("other", "owner"); var player = await Create("player", "player");
            using var visitor = factory.NewClient(); using var client = factory.NewClient(); using var playerClient = factory.NewClient();
            using (var r = await visitor.GetAsync(Route)) Check((int)r.StatusCode is 302 or 401, "Anonymous profile read rejected");
            using (var r = await Post(visitor, "none")) Check((int)r.StatusCode is 302 or 401, "Anonymous profile write rejected");
            await Login(playerClient, player.Email!);
            using (var r = await playerClient.GetAsync(Route)) Check((int)r.StatusCode is 302 or 403, "Player cannot access owner profile endpoint");
            using (var r = await Post(playerClient, "none")) Check((int)r.StatusCode is 302 or 403, "Player cannot write through owner endpoint");
            await Login(client, owner.Email!);
            var current = await Current(client); string Stamp() => current.GetProperty("concurrencyStamp").GetString()!;
            Check(current.GetProperty("email").GetString() == owner.Email && !current.TryGetProperty("passwordHash", out _) && !current.TryGetProperty("securityStamp", out _), "Profile response contains current account and no credentials");
            using (var r = await Post(client, Stamp(), csrf:false)) Check(r.StatusCode == HttpStatusCode.BadRequest, "Missing CSRF token blocks profile update");
            using (var r = await Post(client, Stamp(), new() { ["Name"] = "  محمد أحمد  ", ["City"] = "  عمّان  ", ["Address"] = "  شارع الجامعة  " })) Check(r.IsSuccessStatusCode, "Arabic profile update saves through authenticated service");
            current = await Current(client);
            Check(current.GetProperty("name").GetString() == "محمد أحمد" && current.GetProperty("city").GetString() == "عمّان" && current.GetProperty("address").GetString() == "شارع الجامعة", "SQL values persist and whitespace is trimmed");
            var oldStamp = Stamp();
            using (var r = await Post(client, Stamp(), new() { ["Name"] = "English Owner" })) Check(r.IsSuccessStatusCode, "English profile update accepted");
            using (var r = await Post(client, oldStamp, new() { ["Name"] = "Lost update" })) Check(r.StatusCode == HttpStatusCode.Conflict, "Stale edit is rejected without overwriting newer changes");
            current = await Current(client);
            foreach (var invalid in new[] { new Dictionary<string,string> { ["Name"] = "  " }, new() { ["Name"] = new string('x',101) }, new() { ["Name"] = "Bad\nName" }, new() { ["Phone"] = "not a number" }, new() { ["Phone"] = "-----" }, new() { ["Phone"] = new string('1',31) }, new() { ["City"] = new string('x',101) }, new() { ["Address"] = new string('x',301) }, new() { ["RemoveAvatar"] = "invalid-bool" } })
            {
                using var r = await Post(client, Stamp(), invalid);
                Check(r.StatusCode == HttpStatusCode.UnprocessableEntity, "Invalid " + invalid.Keys.First() + " rejected by server validation");
            }
            Check((await Current(client)).GetProperty("name").GetString() == "English Owner", "Invalid submissions never change SQL profile");
            using (var r = await Post(client, Stamp(), new() { ["Name"] = "Own profile only", ["Id"] = other.Id.ToString(), ["Email"] = "attacker@example.test", ["Role"] = "admin", ["Status"] = "Inactive", ["AvatarUrl"] = "https://attacker.invalid/photo", ["PasswordHash"] = "forged" })) Check(r.IsSuccessStatusCode, "Overposted account/security properties cannot bind");
            db.ChangeTracker.Clear();
            var persisted = await db.Users.AsNoTracking().SingleAsync(x => x.Id == owner.Id);
            Check(persisted.Email == owner.Email && persisted.Status == "Active" && persisted.AvatarUrl == null && persisted.PasswordHash == owner.PasswordHash && (await users.GetRolesAsync(persisted)).SequenceEqual(new[] {"owner"}), "Email, roles, approval, password and arbitrary avatar URL are unchanged");
            Check((await db.Users.AsNoTracking().SingleAsync(x => x.Id == other.Id)).FullName == other.FullName, "Other owner is untouched despite posted ID");
            current = await Current(client);
            using (var r = await Post(client, Stamp(), photo:Png)) Check(r.IsSuccessStatusCode, "Valid PNG photo saves to existing SQL avatar column");
            current = await Current(client);
            Check(current.GetProperty("avatar").GetString() == "data:image/png;base64," + Convert.ToBase64String(Png), "Saved photo round-trips exactly without public file storage");
            using (var r = await Post(client, Stamp(), photo:"<svg onload='alert(1)'/>"u8.ToArray())) Check(r.StatusCode == HttpStatusCode.UnprocessableEntity, "SVG disguised as PNG is rejected");
            using (var r = await Post(client, Stamp(), photo:Png, mime:"image/jpeg")) Check(r.StatusCode == HttpStatusCode.UnprocessableEntity, "Photo MIME mismatch is rejected");
            using (var r = await Post(client, Stamp(), photo:new byte[204801])) Check(r.StatusCode == HttpStatusCode.UnprocessableEntity, "Photo exceeding 200 KB is rejected");
            using (var r = await Post(client, Stamp(), new() { ["RemoveAvatar"] = "true" }, photo:Png)) Check(r.StatusCode == HttpStatusCode.UnprocessableEntity, "Conflicting upload/removal is rejected");
            using (var r = await Post(client, Stamp(), new() { ["RemoveAvatar"] = "true", ["Phone"] = "", ["City"] = "", ["Address"] = "" })) Check(r.IsSuccessStatusCode, "Owner can remove their photo and clear optional details");
            current = await Current(client);
            Check(new[] {"avatar","phone","city","address"}.All(key => current.GetProperty(key).ValueKind == JsonValueKind.Null), "Cleared values persist as SQL nulls");
            using (var r = await Post(client, Stamp(), new() { ["Name"] = "<script>alert(1)</script>" })) Check(r.IsSuccessStatusCode, "Text is treated as data; UI escaping is verified in browser suite");
            db.ChangeTracker.Clear();
            await db.Users.Where(x => x.Id == owner.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Status,"Inactive"));
            using (var r = await client.GetAsync(Route)) Check((int)r.StatusCode is 302 or 401 or 403, "Inactive owner cannot read profile with existing cookie");
            using (var r = await Post(client, Stamp())) Check((int)r.StatusCode is 302 or 401 or 403, "Inactive owner cannot update profile with existing cookie");
            Console.WriteLine($"PASS: {passed} owner profile integration checks on isolated SQL Server.");
        }
        finally
        {
            db.ChangeTracker.Clear();
            await db.UserRoles.Where(x => ids.Contains(x.UserId)).ExecuteDeleteAsync();
            await db.Users.Where(x => ids.Contains(x.Id) && x.Email!.StartsWith(marker)).ExecuteDeleteAsync();
        }
    }
}
