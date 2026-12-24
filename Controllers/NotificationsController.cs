using System.Security.Claims;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Controllers;

[Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class NotificationsController(KicksDbContext db) : Controller
{
    IQueryable<Notification> Mine => db.Notifications.Where(n => n.UserId == UserId);
    int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("/notifications/history")]
    public IActionResult Index() => View();

    [HttpGet("/notifications/unread-count")]
    public async Task<IActionResult> Count() => Json(new { unreadCount = await Mine.CountAsync(n => n.ReadAt == null) });

    [HttpGet("/notifications")]
    public async Task<IActionResult> List(int take = 10, int page = 1, string? lang = null)
    {
        if (take is < 1 or > 50 || page is < 1 or > 100000) return BadRequest();
        var ar = (lang ?? Request.Headers.AcceptLanguage.ToString()).StartsWith("ar", StringComparison.OrdinalIgnoreCase);
        var rows = await Mine.AsNoTracking().OrderByDescending(n => n.CreatedAt).ThenByDescending(n => n.Id)
            .Skip((page - 1) * take).Take(take + 1).ToListAsync();
        var items = rows.Take(take).Select(n => new { n.Id, n.Type, n.CreatedAt, n.ReadAt,
            link = Url.IsLocalUrl(n.Link) ? KicksMvc.Services.CleanPageRoutes.Link(n.Link) : "/", text = Render(n, ar) });
        return Json(new { items, hasMore = rows.Count > take, unreadCount = await Mine.CountAsync(n => n.ReadAt == null) });
    }

    [HttpPost("/notifications/{id:long}/read")]
    public async Task<IActionResult> Read(long id)
    {
        var row = Mine.Where(n => n.Id == id);
        if (!await row.AnyAsync()) return NotFound();
        await Mark(row);
        return NoContent();
    }

    [HttpPost("/notifications/read-all")]
    public async Task<IActionResult> ReadAll()
    {
        await Mark(Mine);
        return NoContent();
    }

    static Task<int> Mark(IQueryable<Notification> rows) => rows.Where(n => n.ReadAt == null)
        .ExecuteUpdateAsync(set => set.SetProperty(n => n.ReadAt, DateTimeOffset.UtcNow));

    static string Render(Notification row, bool ar)
    {
        using var json = JsonDocument.Parse(row.Data);
        string Get(string key) => json.RootElement.TryGetProperty(key, out var value) ? value.ToString() : "";
        var name = Get("name");
        var parts = name.Split(" | ");
        if (row.Type.StartsWith("booking.") && parts.Length == 2) name = parts[ar ? 0 : 1];
        var id = Get("id");
        var amount = Get("amount");
        var team = Get("team");
        var time = DateTimeOffset.TryParse(Get("start"), out var start) ? start.ToOffset(TimeSpan.FromHours(3)).ToString("dd/MM HH:mm") : "";
        return row.Type switch
        {
            "booking.new" => ar ? $"حجز جديد رقم {id} في {name}." : $"New booking #{id} at {name}.",
            "booking.confirmed" => ar ? $"تأكّد حجزك رقم {id} في {name}." : $"Your booking #{id} at {name} is confirmed.",
            "booking.cancelled" => ar ? $"انلغى الحجز رقم {id} في {name}." : $"Booking #{id} at {name} was cancelled.",
            "payment.refunded" => ar ? $"تم تسجيل استرداد {amount} دينار." : $"A refund of {amount} JOD was recorded.",
            "payment.review" => ar ? $"دفعة بقيمة {amount} دينار بحاجة لمراجعة." : $"A payment of {amount} JOD needs review.",
            "game.payment" => ar ? $"اكتمل عدد لاعبي {name}. ادفع {amount} دينار خلال 30 دقيقة، قبل {time} بتوقيت عمّان." : $"{name} is full. Pay {amount} JOD within 30 minutes, by {time} Amman time.",
            "game.spots" => ar ? $"مباراة في {name} يوم {time} بتوقيت عمّان. المقاعد المتبقية: {Get("missing")}. انضم الآن!" : $"Game at {name} on {time} Amman time. Spots left: {Get("missing")}. Join now!",
            "team.review" => ar ? $"فريق {name} بانتظار موافقتك." : $"{name} is awaiting team approval.",
            "team.approved" => ar ? $"تمت الموافقة على فريقك {name}." : $"Your team {name} was approved.",
            "game.cancelled" => ar ? $"ألغى المنظّم مباراة {name}." : $"The organizer cancelled {name}.",
            "team.request" => ar ? $"طلب انضمام جديد لفريق {name}." : $"A player asked to join {name}.",
            "team.accepted" => ar ? $"وافق فريق {name} على طلب انضمامك." : $"{name} accepted your join request.",
            "team.declined" => ar ? $"رفض فريق {name} طلب انضمامك." : $"{name} declined your join request.",
            "challenge.request" => ar ? $"طلب فريق {name} المشاركة في تحدّيك." : $"{name} applied to your challenge.",
            "challenge.accepted" => ar ? $"قبل فريق {name} التحدّي." : $"{name} accepted your challenge request.",
            "challenge.declined" => ar ? $"رفض فريق {name} التحدّي." : $"{name} declined your challenge request.",
            "tournament.registered" => ar ? $"سجّل فريق {team} في {name}." : $"{team} registered for {name}.",
            "tournament.draw" => ar ? $"قرعة {name} جاهزة." : $"The draw for {name} is ready.",
            "tournament.scheduled" => ar ? $"موعد مباراتك في {name} يوم {time} بتوقيت عمّان." : $"Your match in {name} is set for {time} Amman time.",
            "tournament.result" => ar ? $"فاز فريق {team} بمباراته في {name}." : $"{team} won their match in {name}.",
            "tournament.cancelled" => ar ? $"ألغى المنظّم بطولة {name}." : $"The organizer cancelled {name}.",
            "account.pending" => ar ? "طلب تسجيل صاحب ملعب بانتظار الموافقة." : "A new field owner is waiting for approval.",
            "account.approved" => ar ? "تمت الموافقة على حسابك." : "Your account was approved.",
            _ => ar ? "إشعار جديد" : "New notification"
        };
    }
}
