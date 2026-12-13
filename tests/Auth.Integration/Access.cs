using System.Net;

// A request without the right account is refused either by a redirect (page visits) or,
// for script and API calls, by 401 (signed out) / 403 (wrong role) with a JSON message.
static class Access
{
    public static bool Denied(HttpResponseMessage r) =>
        r.StatusCode is HttpStatusCode.Redirect or HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden;
    public static async Task<bool> DeniedAsync(Task<HttpResponseMessage> request) { using var r = await request; return Denied(r); }
}
