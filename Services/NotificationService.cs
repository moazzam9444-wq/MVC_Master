using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Services;

// Enqueue only. The operation that owns the transaction also owns SaveChanges.
public sealed class NotificationService(KicksDbContext db, int? actor = null)
{
    public const string PlayerBookings = "/Pages/Dashboard/player.html#bookings";
    public const string OwnerBookings = "/Pages/Dashboard/owner.html#bookings";
    public static string Cup(int id) => $"/Pages/Tournaments/tournament-details.html?id={id}";

    public void Notify(IEnumerable<int> userIds, string type, object data, string link)
    {
        if (!link.StartsWith('/') || link.StartsWith("//") || link.Contains('\\') || link.Any(char.IsControl))
            throw new ArgumentException("Expected a local path.", nameof(link));
        var json = JsonSerializer.Serialize(data);
        foreach (var userId in userIds.Distinct().Where(id => id != actor))
            db.Notifications.Add(new Notification { UserId = userId, Type = type, Data = json,
                Link = link, CreatedAt = DateTimeOffset.UtcNow });
    }

    public async Task Admins(string type, object data, string section)
    {
        var ids = await db.UserRoles.Where(u => db.Roles.Any(r => r.Id == u.RoleId && r.Name == "admin")
            && db.Users.Any(a => a.Id == u.UserId && a.Status == "Active")).Select(u => u.UserId).ToListAsync();
        Notify(ids, type, data, "/Pages/Dashboard/admin.html#" + section);
    }

    public Task Review(GatewayPayment p) => Admins("payment.review", new { paymentId = p.Id, amount = p.AmountJod }, "revenue");

    public async Task BookingConfirmed(Booking b)
    {
        var name = await db.Fields.Where(f => f.Id == b.FieldId).Select(f => f.Name).SingleAsync();
        var data = new { id = b.Id, name };
        Notify([b.UserId], "booking.confirmed", data, PlayerBookings);
        Notify([b.OwnerId], "booking.new", data, OwnerBookings);
    }

    public async Task Registered(TournamentRegistration r)
    {
        var cup = await db.Tournaments.Where(t => t.Id == r.TournamentId).Select(t => new { t.Name, t.Field.OwnerId }).SingleAsync();
        Notify([cup.OwnerId], "tournament.registered", new { name = cup.Name, team = r.TeamNameSnapshot }, Cup(r.TournamentId));
    }

    // Payment confirmation is a system event, including asynchronous webhooks.
    public async Task Fulfilled(GatewayPayment payment)
    {
        if (payment.BookingId is int bid) await BookingConfirmed(await db.Bookings.SingleAsync(b => b.Id == bid));
        if (payment.RegistrationId is int rid) await Registered(await db.TournamentRegistrations.SingleAsync(r => r.Id == rid));
    }

    public async Task Tournament(Tournament t, string type, int[]? entries = null, int? winner = null, DateTimeOffset? start = null)
    {
        var rows = await db.TournamentRegistrations.Where(r => r.TournamentId == t.Id && r.Status == "Registered"
            && (entries == null || entries.Contains(r.Id)))
            .Select(r => new { r.Id, r.TeamNameSnapshot, r.Team.CaptainId, Members = r.Players.Select(p => p.UserId).ToList() }).ToListAsync();
        Notify(rows.SelectMany(r => r.Members.Append(r.CaptainId)), type,
            new { name = t.Name, team = rows.Find(r => r.Id == winner)?.TeamNameSnapshot, start }, Cup(t.Id));
    }
}
