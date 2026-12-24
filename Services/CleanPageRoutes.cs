namespace KicksMvc.Services;

// Preserve bookmarks, notifications and in-flight forms from earlier versions.
public static class CleanPageRoutes
{
    public static string Link(string link)
    {
        var path = link.Split('?', '#')[0];
        return Canonical(path) is string clean ? clean + link[path.Length..] : link;
    }
    static readonly Dictionary<string,string> Legacy = new(StringComparer.OrdinalIgnoreCase)
    {
        ["/index.html"] = "/",
        ["/Pages/Auth/login.html"] = "/auth/login",
        ["/Pages/Auth/register.html"] = "/auth/register",
        ["/Pages/Auth/access-denied.html"] = "/auth/access-denied",
        ["/Pages/Fields/fields.html"] = "/fields",
        ["/Pages/Fields/field-details.html"] = "/fields/details",
        ["/Pages/OpenGames/open-games.html"] = "/open-games",
        ["/Pages/OpenGames/game-details.html"] = "/open-games/details",
        ["/Pages/Teams/teams.html"] = "/teams",
        ["/Pages/Teams/team-details.html"] = "/teams/details",
        ["/Pages/Teams/explore.html"] = "/teams/explore",
        ["/Pages/Tournaments/tournaments.html"] = "/tournaments",
        ["/Pages/Tournaments/tournament-details.html"] = "/tournaments/details",
        ["/Pages/Challenges/challenges.html"] = "/challenges",
        ["/Pages/Challenges/challenge-details.html"] = "/challenges/details",
        ["/Pages/Dashboard/player.html"] = "/dashboard/player",
        ["/Pages/Dashboard/owner.html"] = "/dashboard/owner",
        ["/Pages/Dashboard/admin.html"] = "/dashboard/admin",
        ["/Pages/World/world.html"] = "/world-football",
        ["/Pages/World/match.html"] = "/world-football/match",
        ["/Pages/World/team.html"] = "/world-football/team",
        ["/Pages/Notifications/notifications.html"] = "/notifications/history",
        ["/Pages/About/about.html"] = "/about",
        ["/Pages/Contact/contact.html"] = "/contact",
        ["/Pages/Meetings/meeting.html"] = "/meetings/details",
        ["/Pages/Demo/catalogue.html"] = "/demo/catalogue",
        ["/Pages/Demo/demo.html"] = "/demo",
        ["/Pages/Payments/card-preview.html"] = "/payments/card-preview",
        ["/docs/database/database.html"] = "/docs/database",
    };
    public static string? Canonical(string? path)
    {
        if (path is null) return null;
        if (Legacy.TryGetValue(path, out var target)) return target;
        foreach (var prefix in new[] { "/Pages/Auth/accounts", "/Pages/Auth/logout" })
            if (path.Equals(prefix,StringComparison.OrdinalIgnoreCase) || path.StartsWith(prefix + "/",StringComparison.OrdinalIgnoreCase))
                return (prefix.EndsWith("accounts") ? "/accounts" : "/auth/logout") + path[prefix.Length..];
        return null;
    }
}
