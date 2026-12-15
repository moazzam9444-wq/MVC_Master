using System.Net;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Services;
using Microsoft.EntityFrameworkCore;

static class NotificationTests
{
    public static bool Enabled { get; private set; }
    static int checks;
    static long baseline;
    static void Check(bool ok, string name)
    {
        if (!ok) throw new Exception("Notification assertion failed: " + name);
        Console.WriteLine("PASS notification: " + name);
        checks++;
    }

    public static async Task Run()
    {
        Enabled = true;
        await AuthTests.RunAsync();
        await TeamTests.Run();
        await BookingTests.RunAsync();
        await Phase5Tests.Run();
        await TournamentTests.Run();
        await JopaccTests.Run();
        Console.WriteLine($"Completed {checks} notification assertions.");
    }

    public static async Task Start(KicksDbContext db)
    {
        if (Enabled) baseline = await db.Notifications.MaxAsync(n => (long?)n.Id) ?? 0;
    }

    public static async Task Expect(KicksDbContext db, string type, params int[] recipients)
    {
        if (!Enabled) return;
        var actual = await db.Notifications.Where(n => n.Id > baseline && n.Type == type).Select(n => n.UserId).ToListAsync();
        Check(recipients.Length > 0 && actual.Order().SequenceEqual(recipients.Order()), type + " exact recipients, no duplicates");
    }

    public static async Task Admins(KicksDbContext db, string type)
    {
        if (Enabled) await Expect(db, type, await db.Users.Where(u => u.Status=="Active" &&
            db.UserRoles.Any(r => r.UserId==u.Id && db.Roles.Any(role => role.Id==r.RoleId && role.Name=="admin")))
            .Select(u => u.Id).ToArrayAsync());
    }

    public static async Task Api(KicksDbContext db, HttpClient captain, HttpClient member, HttpClient guest, int cap, int user,
        Func<HttpClient,string,Dictionary<string,string>?,bool,Task<HttpResponseMessage>> post)
    {
        if (!Enabled) return;
        async Task<JsonElement> Get(HttpClient client,string query)
        {
            using var response = await client.GetAsync("/notifications"+query);
            Check(response.IsSuccessStatusCode && response.Headers.CacheControl?.NoStore==true, "authorized no-store "+query);
            return JsonSerializer.Deserialize<JsonElement>(await response.Content.ReadAsStringAsync());
        }
        Check(Access.Denied(await guest.GetAsync("/notifications")), "anonymous denied");
        var en = await Get(member,"?lang=en");
        var ar = await Get(member,"?lang=ar");
        var row = en.GetProperty("items")[0];
        Check(row.GetProperty("text").GetString()!.Contains("accepted") && ar.GetProperty("items")[0].GetProperty("text").GetString()!.Contains("وافق"), "reader language");
        Check(en.GetProperty("unreadCount").GetInt32()==1 && en.GetProperty("items").GetArrayLength()==1, "only own unread item");
        var path = "/notifications/"+row.GetProperty("id")+"/read";
        Check((await post(captain,path,null,true)).StatusCode==HttpStatusCode.NotFound,"cannot mark another user's item");
        Check((await post(member,path,null,false)).StatusCode==HttpStatusCode.BadRequest,"single read requires CSRF");
        Check((await post(member,"/notifications/read-all",null,false)).StatusCode==HttpStatusCode.BadRequest,"bulk read requires CSRF");
        Check((await post(member,path,null,true)).IsSuccessStatusCode && (await Get(member,"/unread-count")).GetProperty("unreadCount").GetInt32()==0,"single read clears badge");
        var service = new NotificationService(db,cap);
        for (int i=0;i<12;i++) service.Notify([cap,user,user],"account.approved",new {},"/");
        await db.SaveChangesAsync();
        var first = await Get(member,"?take=10");
        var last = await Get(member,"?page=2");
        Check(first.GetProperty("items").GetArrayLength()==10 && last.GetProperty("items").GetArrayLength()==3 && first.GetProperty("unreadCount").GetInt32()==12,"paging and recipient deduplication");
        Check((await post(member,"/notifications/read-all",null,true)).IsSuccessStatusCode && (await Get(member,"/unread-count")).GetProperty("unreadCount").GetInt32()==0,"all pages marked read");
        Check((await Get(captain,"/unread-count")).GetProperty("unreadCount").GetInt32()==2,"actor excluded and other inbox preserved");
        Check(!await db.Messages.AnyAsync(m=>m.RecipientId==cap||m.RecipientId==user),"no automatic chats");
        try { service.Notify([user],"account.approved",new {},"//external.invalid"); Check(false,"local links"); }
        catch(ArgumentException) { Check(true,"nonlocal URL rejected"); }
    }
}
