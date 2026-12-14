using KicksMvc.Data;
using KicksMvc.Models.Entities;

namespace KicksMvc.Services;

// Automatic notices land in the recipient's inbox as a message from the person who acted,
// so the existing messages page shows them and the recipient can reply.
public static class Notices
{
    public static void Send(KicksDbContext db, int from, IEnumerable<int> to, string en, string ar, DateTimeOffset now)
    {
        foreach (var id in to.Distinct())
            if (id != from) db.Messages.Add(new Message { SenderId = from, RecipientId = id, Body = en + "\n\n" + ar, CreatedAt = now });
    }

    public static string When(DateTimeOffset start) => start.ToOffset(TimeSpan.FromHours(3)).ToString("yyyy-MM-dd HH:mm", System.Globalization.CultureInfo.InvariantCulture);
}
