using System.Net;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static class NavigationTests
{
    static readonly string[] Routes = ["/", "/fields", "/open-games", "/teams", "/challenges", "/tournaments", "/world-football", "/about", "/contact"];
    public static async Task Run()
    {
        using var factory = new AuthFactory();
        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
        var db = scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        var owned = new List<User>(); var count = 0;
        void Check(bool ok, string text) { if (!ok) throw new Exception("Navigation: " + text); count++; Console.WriteLine("PASS navigation: " + text); }
        string Header(string html) => Regex.Match(html, "<header[^>]*data-public-header[^>]*>(.*?)</header>", RegexOptions.Singleline).Value;
        try
        {
            using (var legacyClient = factory.NewClient())
            {
                var pages = typeof(KicksMvc.Services.CleanPageRoutes).GetField("Legacy", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic)!.GetValue(null) as Dictionary<string,string>;
                foreach (var (old, target) in pages!)
                {
                    using var redirect = await legacyClient.GetAsync(old + "?id=123&returnTo=%2Ffields%3Fcity%3DIrbid");
                    Check(redirect.StatusCode == HttpStatusCode.MovedPermanently && redirect.Headers.Location?.OriginalString == target + "?id=123&returnTo=%2Ffields%3Fcity%3DIrbid", "legacy bookmark preserves query " + old);
                }
                using var unsafePost = await legacyClient.PostAsync("/Pages/Auth/login.html", new FormUrlEncodedContent(new Dictionary<string,string>()));
                Check(unsafePost.StatusCode == HttpStatusCode.BadRequest, "legacy POST still requires CSRF");
                using var pageRequest = new HttpRequestMessage(HttpMethod.Get, "/dashboard/owner?tab=fields");
                pageRequest.Headers.Accept.ParseAdd("text/html");
                using var protectedPage = await legacyClient.SendAsync(pageRequest);
                Check(protectedPage.Headers.Location?.ToString().Contains("/auth/login?") == true, "anonymous challenge uses clean login route");
            }
            foreach (var role in new[] { "guest", "player", "owner", "admin" })
            {
                using var client = factory.NewClient();
                if (role != "guest")
                {
                    var email = "nav-check-" + Guid.NewGuid().ToString("N") + "@example.test";
                    var user = new User { UserName = email, Email = email, FullName = "Navigation " + role, Status = "Active", EmailConfirmed = true };
                    Check((await users.CreateAsync(user, "NavigationCheck2026!")).Succeeded, role + " isolated identity"); owned.Add(user);
                    Check((await users.AddToRoleAsync(user, role)).Succeeded, role + " existing role");
                    var form = await client.GetStringAsync("/auth/login");
                    var token = WebUtility.HtmlDecode(Regex.Match(form, "name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value);
                    using var login = await client.PostAsync("/auth/login", new FormUrlEncodedContent(new Dictionary<string,string> { ["Email"] = email, ["Password"] = "NavigationCheck2026!", ["__RequestVerificationToken"] = token }));
                    Check(login.StatusCode == HttpStatusCode.Redirect, role + " real Identity sign-in");
                }
                foreach (var route in Routes)
                {
                    using var response = await client.GetAsync(route);
                    Check(response.IsSuccessStatusCode, role + " nav destination " + route);
                    var header = Header(await response.Content.ReadAsStringAsync());
                    var list = Regex.Match(header, "<ul class=\"premium-links campaign-links\">(.*?)</ul>", RegexOptions.Singleline).Groups[1].Value;
                    var links = Regex.Matches(list, "<a[^>]+href=\"([^\"]+)\"[^>]*>").Select(m => m.Groups[1].Value).ToArray();
                    var expected = role == "guest" ? Routes.Where((_, i) => i is 0 or 1 or 2 or 6 or 7 or 8).ToArray() : Routes;
                    Check(links.SequenceEqual(expected), role + " correct ordered navigation on " + route);
                    var selected = Regex.Matches(list, "<a[^>]+aria-current=\"page\"[^>]*>");
                    Check(expected.Contains(route)
                        ? selected.Count == 1 && selected[0].Value.Contains("href=\"" + route + "\"")
                        : selected.Count == 0, role + " correct active link on " + route);
                }
                var detail = Header(await client.GetStringAsync("/world-football/match?id=1"));
                Check(Regex.IsMatch(detail, "href=\"/world-football\"[^>]+aria-current=\"page\""), role + " match details highlight World Football");
                if (role != "guest")
                {
                    var own = "/dashboard/" + role;
                    using var dashboard = await client.GetAsync(own);
                    Check(dashboard.IsSuccessStatusCode, role + " own dashboard target");
                    foreach (var other in new[] { "player", "owner", "admin" }.Where(r => r != role))
                    {
                        using var wrong = await client.GetAsync("/dashboard/" + other);
                        Check(Access.Denied(wrong), role + " other dashboard remains denied: " + other);
                    }
                }
            }
        }
        finally
        {
            await TestDatabase.ClearNotifications(db);
            foreach (var user in owned) { await users.RemoveFromRolesAsync(user, await users.GetRolesAsync(user)); await users.DeleteAsync(user); }
        }
        Console.WriteLine($"Navigation: {count} integration checks passed; only isolated identities used and removed.");
    }
}
