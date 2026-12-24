using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.ViewModels;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.DataProtection;
using System.Text.Json;
using System.Security.Cryptography;
using KicksMvc.Services.Payments;

namespace KicksMvc.Services.Activities;

// Open games: a field owner opens a session, and players join it one by one (paying per player if it has a fee).
public sealed class OpenGameService(KicksDbContext db, FieldService fields, ActivityRules rules, IDataProtectionProvider protection, PaymentReservations payments)
{
    // Signs the creation quote so the owner can't change it between "review" and "create".
    readonly IDataProtector quotes = protection.CreateProtector("Kicks.OpenGameCreation.v1");

    sealed record Quote(int Actor, int FieldId, DateTimeOffset Start, int Duration, int Capacity, string Title, string Level, int Watermark, DateTimeOffset Expiry, decimal PlayerFee = 0);

    // A fingerprint of the game. A change sent with an old fingerprint is rejected.
    string Version(OpenGame g) => rules.Version(new { g.Id, g.OrganizerId, g.FieldId, g.StartsAt, g.DurationMinutes, g.Capacity, g.Title, g.Level, g.Status });

    async Task<Field> Eligible(int actor, int id) =>
        await fields.PublicFields.AsNoTracking().SingleOrDefaultAsync(f => f.Id == id && f.OwnerId == actor)
        ?? throw new ActivityException("Choose an eligible field that you own.", 404);

    // Locks the user row and checks they are an active player.
    async Task<User> ActivePlayer(int id)
    {
        var user = await db.Users.FromSqlInterpolated($"SELECT * FROM dbo.users WITH(UPDLOCK,HOLDLOCK) WHERE id={id}").SingleOrDefaultAsync();
        if (user?.Status != "Active" || !await db.UserRoles.AnyAsync(ur => ur.UserId == id && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == "player")))
            throw new ActivityException("An Active player account is required.", 403);
        return user;
    }

    // Locks the game's field (so nothing else changes that field meanwhile), then loads the game.
    async Task<OpenGame> Gate(int id)
    {
        var field = await db.OpenGames.Where(g => g.Id == id).Select(g => (int?)g.FieldId).SingleOrDefaultAsync()
            ?? throw new ActivityException("Game not found.", 404);
        await FieldOccupancy.Lock(db, field);
        return await db.OpenGames.SingleAsync(g => g.Id == id);
    }

    public async Task Recruit()
    {
        var now = rules.Now;
        var ids = await db.OpenGames.Where(g => !g.RecruitmentSent && g.Status == "Scheduled"
            && g.StartsAt <= now.AddHours(4) && g.StartsAt > now.AddMinutes(30)
            && fields.PublicFields.Any(f => f.Id == g.FieldId))
            .Select(g => g.Id).ToListAsync();
        foreach (var id in ids)
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            var game = await Gate(id);
            if (game.RecruitmentSent || game.Status != "Scheduled" || game.StartsAt <= rules.Now.AddMinutes(30)) continue;
            await payments.ExpireGameHolds(id);
            var missing = game.Capacity - await db.GameParticipants.CountAsync(p => p.GameId == id && (p.Status == "Joined" || p.Status == "Pending"));
            if (missing <= 0) continue;
            var players = await db.UserRoles.Where(r => db.Roles.Any(role => role.Id == r.RoleId && role.Name == "player")
                && db.Users.Any(u => u.Id == r.UserId && u.Status == "Active")).Select(r => r.UserId).ToListAsync();
            var field = await db.Fields.Where(f => f.Id == game.FieldId).Select(f => f.Name).SingleAsync();
            new NotificationService(db).Notify(players, "game.spots", new { name = field, start = game.StartsAt, missing },
                $"/open-games/details?id={id}#reserve");
            game.RecruitmentSent = true;
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
    }

    static void Owner(OpenGame g, int actor, Field field)
    {
        if (g.OrganizerId != actor || field.OwnerId != actor)
            throw new ActivityException("You may manage only games on your own fields.", 403);
    }

    void Upcoming(OpenGame g)
    {
        if (g.Status != "Scheduled" || g.StartsAt <= rules.Now || !rules.Valid(g.StartsAt, g.DurationMinutes))
            throw new ActivityException("This game has started, ended, been cancelled, or is not joinable.");
    }

    // ---------- Owner: create and manage ----------

    // Step 1 of creating: check the form and return a signed quote to confirm.
    public async Task<object> QuoteGame(int actor, GameInput input)
    {
        var start = rules.Start(input);
        if (input.PlayerFee < KicksMvc.Services.Payments.PaymentRules.MinimumPaidJod || input.PlayerFee > 99999 || decimal.Round(input.PlayerFee, 2) != input.PlayerFee)
            throw new ActivityException("Enter a valid player price with up to two decimal places.", 400);
        if (KicksMvc.Services.Payments.PaymentRules.TooSmall(input.PlayerFee))
            throw new ActivityException(KicksMvc.Services.Payments.PaymentRules.Message, 400);
        // Throws if there isn't enough time left to pay before the game starts.
        if (input.PlayerFee > 0) payments.Deadline(start, input.PlayerFee);

        await using var tx = await db.Database.BeginTransactionAsync();
        await FieldOccupancy.Lock(db, input.FieldId);
        await Eligible(actor, input.FieldId);
        if (await FieldOccupancy.Occupied(db, input.FieldId, start, start.AddMinutes(input.DurationMinutes)))
            throw new ActivityException("This field interval is unavailable.");

        // The newest matching game id so far. Create uses it to spot a quote that was already used.
        var watermark = await db.OpenGames
            .Where(g => g.OrganizerId == actor && g.FieldId == input.FieldId && g.StartsAt == start && g.DurationMinutes == input.DurationMinutes)
            .MaxAsync(g => (int?)g.Id) ?? 0;

        var q = new Quote(actor, input.FieldId, start, input.DurationMinutes, input.Capacity,
            string.IsNullOrWhiteSpace(input.Title) ? "Open game" : input.Title.Trim(),
            input.Level?.Trim() ?? "All levels",
            watermark, rules.Now.AddMinutes(15), input.PlayerFee);
        await tx.CommitAsync();

        return new
        {
            Token = quotes.Protect(JsonSerializer.Serialize(q)),
            StartsAt = q.Start,
            EndsAt = q.Start.AddMinutes(q.Duration),
            DurationMinutes = q.Duration,
            q.Capacity,
            q.PlayerFee,
            Payment = q.PlayerFee > 0 ? "Each player pays online to confirm their place." : "Free to join"
        };
    }

    // Step 2 of creating: save the game from the signed quote. Sending it twice returns the same game.
    public async Task<(int Id, bool Replay)> Create(int actor, string token)
    {
        Quote q;
        try
        {
            q = JsonSerializer.Deserialize<Quote>(quotes.Unprotect(token)) ?? throw new CryptographicException();
        }
        catch (Exception e) when (e is CryptographicException or FormatException or ArgumentException or JsonException)
        {
            throw new ActivityException("Invalid creation quote. Select the session again.", 400);
        }
        if (q.Actor != actor) throw new ActivityException("This quote belongs to another owner.", 403);

        await using var tx = await db.Database.BeginTransactionAsync();
        await FieldOccupancy.Lock(db, q.FieldId);

        var existing = await db.OpenGames
            .Where(g => g.OrganizerId == actor && g.FieldId == q.FieldId && g.StartsAt == q.Start && g.DurationMinutes == q.Duration && g.Id > q.Watermark)
            .OrderBy(g => g.Id)
            .FirstOrDefaultAsync();
        if (existing is not null)
        {
            await tx.CommitAsync();
            return (existing.Id, true);
        }

        if (q.PlayerFee < KicksMvc.Services.Payments.PaymentRules.MinimumPaidJod || q.Expiry < rules.Now || q.Start <= rules.Now || !rules.Valid(q.Start, q.Duration) || q.Capacity is < 2 or > 30)
            throw new ActivityException("This creation quote expired or is invalid.");
        await Eligible(actor, q.FieldId);
        if (await FieldOccupancy.Occupied(db, q.FieldId, q.Start, q.Start.AddMinutes(q.Duration)))
            throw new ActivityException("This field interval was just reserved.");
        if (q.PlayerFee > 0) payments.Deadline(q.Start, q.PlayerFee);

        var game = new OpenGame { OrganizerId = actor, FieldId = q.FieldId, StartsAt = q.Start, DurationMinutes = q.Duration, Capacity = q.Capacity, Title = q.Title, Level = q.Level, PlayerFee = q.PlayerFee };
        db.OpenGames.Add(game);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return (game.Id, false);
    }

    // ---------- Player: join and leave ----------

    public async Task<bool> Join(int actor, int id, string position) => (await JoinWithPayment(actor, id, position)).Replay;

    // Reserve without charging. The final join opens the payment round for the roster.
    public async Task<(bool Replay, string? PaymentUrl)> JoinWithPayment(int actor, int id, string position)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var game = await Gate(id);
        Upcoming(game);
        if (!await fields.PublicFields.AnyAsync(f => f.Id == game.FieldId)) throw new ActivityException("The field or owner is unavailable.");
        await ActivePlayer(actor);
        await payments.ExpireGameHolds(id);

        // Already in, or already holding a place that is still waiting for payment?
        var row = await db.GameParticipants.SingleOrDefaultAsync(p => p.GameId == id && p.UserId == actor);
        if (row?.Status == "Joined")
        {
            await tx.CommitAsync();
            return (true, null);
        }
        if (row?.Status == "Pending")
        {
            var key = await db.GatewayPayments
                .Where(p => p.GameParticipantId == row.Id && p.PayerId == actor && p.Status == "Pending" && p.HoldExpiresAt > rules.Now)
                .Select(p => (Guid?)p.Id)
                .SingleOrDefaultAsync();
            if (key != null)
            {
                await tx.CommitAsync();
                return (true, "/payments/" + key);
            }
            row.Status = "Left";
        }

        if (await db.GameParticipants.CountAsync(p => p.GameId == id && (p.Status == "Joined" || p.Status == "Pending")) >= game.Capacity)
            throw new ActivityException("This game is full.");
        if (game.PlayerFee > 0) payments.Deadline(game.StartsAt, game.PlayerFee);

        if (row is null)
        {
            row = new() { GameId = id, UserId = actor, Position = position };
            db.GameParticipants.Add(row);
        }
        row.Status = "Joined";
        row.WaitingForRoster = game.PlayerFee > 0;
        row.Position = position;
        await db.SaveChangesAsync();

        await payments.OpenRound(game);
        var payment = row.Status == "Pending"
            ? await db.GatewayPayments.Where(p => p.GameParticipantId == row.Id && p.Status == "Pending").Select(p => (Guid?)p.Id).SingleAsync()
            : null;
        await tx.CommitAsync();
        return (false, payment is null ? null : "/payments/" + payment);
    }

    public async Task Leave(int actor, int id)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var g = await Gate(id);
        await ActivePlayer(actor);
        var row = await db.GameParticipants.SingleOrDefaultAsync(p => p.GameId == id && p.UserId == actor)
            ?? throw new ActivityException("Participation not found.", 404);

        if (row.Status == "Left")
        {
            await tx.CommitAsync();
            return;
        }
        Upcoming(g);
        if (g.StartsAt - rules.Now < TimeSpan.FromHours(1))
            throw new ActivityException("Players may leave only when at least one hour remains before the Amman start.");

        await payments.Cancel(gameParticipantId: row.Id);
        row.Status = "Left";
        row.WaitingForRoster = false;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    // input == null cancels the game; otherwise it edits title, capacity and level.
    public async Task Manage(int actor, int id, string version, GameEditInput? input)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var game = await Gate(id);
        Owner(game, actor, await db.Fields.SingleAsync(f => f.Id == game.FieldId));
        rules.Check(version, Version(game));
        Upcoming(game);
        await payments.ExpireGameHolds(id);

        if (input is null)
        {
            // Cancel: tell every player, cancel their payments and release held places.
            var notify = await db.GameParticipants
                .Where(p => p.GameId == id && (p.Status == "Joined" || p.Status == "Pending"))
                .Select(p => p.UserId)
                .ToListAsync();
            new NotificationService(db, actor).Notify(notify, "game.cancelled", new { name = game.Title }, "/open-games");
            game.Status = "Cancelled";
            await payments.Cancel(gameId: id);
            foreach (var participant in await db.GameParticipants.Where(p => p.GameId == id && p.Status == "Pending").ToListAsync())
                participant.Status = "Left";
        }
        else
        {
            await Eligible(actor, game.FieldId);
            if (input.Capacity < await db.GameParticipants.CountAsync(p => p.GameId == id && (p.Status == "Joined" || p.Status == "Pending")))
                throw new ActivityException("Capacity cannot be below the joined and held player count.");
            game.Title = input.Title.Trim();
            if (game.Title.Length == 0) throw new ActivityException("Enter a title.", 400);
            game.Capacity = input.Capacity;
            await payments.OpenRound(game);
            game.Level = input.Level?.Trim() ?? "All levels";
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    // ---------- Reading ----------

    public async Task<object> Details(int actor, int id)
    {
        var g = await db.OpenGames.AsNoTracking().Include(g => g.Field).SingleOrDefaultAsync(g => g.Id == id)
            ?? throw new ActivityException("Game not found.", 404);
        var owner = g.OrganizerId == actor && g.Field.OwnerId == actor;
        var eligible = await fields.PublicFields.AnyAsync(f => f.Id == g.FieldId);
        // A game on a hidden field is only visible to its organizer and its players.
        if (!eligible && !owner && !await db.GameParticipants.AnyAsync(p => p.GameId == id && p.UserId == actor))
            throw new ActivityException("Game not found.", 404);
        return (await Cards(actor, [g]))[0];
    }

    // Builds game cards with one query per kind of data for the whole page, instead of seven queries per game.
    async Task<List<object>> Cards(int actor, List<OpenGame> games)
    {
        var now = rules.Now;
        var ids = games.Select(g => g.Id).ToList();
        var fieldIds = games.Select(g => g.FieldId).Distinct().ToList();

        var publicIds = (await fields.PublicFields.Where(f => fieldIds.Contains(f.Id)).Select(f => f.Id).ToListAsync()).ToHashSet();
        // Joined players per game.
        var joined = await db.GameParticipants
            .Where(p => ids.Contains(p.GameId) && p.Status == "Joined")
            .GroupBy(p => p.GameId)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);
        // The viewer's own place in each game.
        var mineRows = await db.GameParticipants
            .Where(p => ids.Contains(p.GameId) && p.UserId == actor)
            .Select(p => new { p.GameId, p.Status, p.WaitingForRoster })
            .ToListAsync();
        // Places held per game while a payment is still open.
        var heldRows = await db.GameParticipants
            .Where(p => ids.Contains(p.GameId)
                && p.Status == "Pending"
                && db.GatewayPayments.Any(payment => payment.GameParticipantId == p.Id && payment.Status == "Pending" && payment.HoldExpiresAt > now))
            .GroupBy(p => p.GameId)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);
        // The viewer's own open payments.
        var payments = actor > 0
            ? await db.GatewayPayments
                .Where(p => p.GameParticipant != null && ids.Contains(p.GameParticipant.GameId) && p.PayerId == actor && p.Status == "Pending" && p.HoldExpiresAt > now)
                .Select(p => new { p.GameParticipant!.GameId, p.Id, p.Status, p.HoldExpiresAt })
                .ToListAsync()
            : [];
        // The roster, only for games the viewer organizes.
        var ownedIds = games.Where(g => g.OrganizerId == actor && g.Field.OwnerId == actor).Select(g => g.Id).ToList();
        var roster = ownedIds.Count == 0
            ? []
            : await db.GameParticipants
                .Where(p => ownedIds.Contains(p.GameId) && (p.Status == "Joined" || p.Status == "Pending" && db.GatewayPayments.Any(x => x.GameParticipantId == p.Id && x.Status == "Pending" && x.HoldExpiresAt > now)))
                .OrderBy(p => p.Id)
                .Select(p => new { p.GameId, Id = p.UserId, Name = p.User.FullName, p.Position, p.Status })
                .ToListAsync();
        // The first image of each field.
        var images = (await db.FieldImages
                .Where(i => fieldIds.Contains(i.FieldId))
                .OrderBy(i => i.SortOrder).ThenBy(i => i.Id)
                .Select(i => new { i.FieldId, i.StorageUrl })
                .ToListAsync())
            .GroupBy(i => i.FieldId)
            .ToDictionary(x => x.Key, x => x.First().StorageUrl);

        var cards = new List<object>();
        foreach (var g in games)
        {
            var owner = g.OrganizerId == actor && g.Field.OwnerId == actor;
            var eligible = publicIds.Contains(g.FieldId);
            var count = joined.GetValueOrDefault(g.Id);
            var mine = mineRows.Where(r => r.GameId == g.Id).Select(r => r.Status).SingleOrDefault();
            var upcoming = g.StartsAt > rules.Now && g.Status == "Scheduled";
            var held = heldRows.GetValueOrDefault(g.Id);
            var payment = payments.Where(p => p.GameId == g.Id).Select(p => new { p.Id, p.Status, p.HoldExpiresAt }).SingleOrDefault();

            // A held place whose payment has expired counts as left.
            var ownHold = mine == "Pending" && payment?.Status == "Pending" && payment.HoldExpiresAt > rules.Now;
            if (mine == "Pending" && !ownHold) mine = "Left";

            var participants = owner ? roster.Where(p => p.GameId == g.Id).Take(30).Select(p => new { p.Id, p.Name, p.Position, p.Status }).ToList() : null;
            var image = images.GetValueOrDefault(g.FieldId);

            cards.Add(new
            {
                g.Id,
                g.Title,
                g.FieldId,
                Field = g.Field.Name,
                g.Field.City,
                g.Field.Format,
                Image = image is null ? "/assets/images/field1.jpg" : "/media/fields/" + Uri.EscapeDataString(image),
                g.StartsAt,
                g.EndsAt,
                g.DurationMinutes,
                g.Capacity,
                g.Level,
                g.PlayerFee,
                Count = count + held,
                HeldCount = held,
                AvailablePlaces = Math.Max(0, g.Capacity - count - held),
                Joined = mine == "Joined" || ownHold,
                WaitingForRoster = upcoming && mineRows.Any(p => p.GameId == g.Id && p.WaitingForRoster && p.Status == "Joined"),
                PaymentDeadline = payment?.HoldExpiresAt,
                Participation = mine,
                IsOwner = owner,
                Status = g.Status == "Cancelled" ? "Cancelled"
                    : g.EndsAt <= rules.Now ? "Completed"
                    : g.StartsAt <= rules.Now ? "In progress"
                    : count + held >= g.Capacity ? "Full"
                    : "Open",
                CanJoin = eligible
                    && upcoming
                    && rules.Valid(g.StartsAt, g.DurationMinutes)
                    && (g.PlayerFee == 0 || g.StartsAt >= rules.Now.AddMinutes(30))
                    && count + held < g.Capacity
                    && mine != "Joined" && !ownHold,
                CanLeave = upcoming && (mine == "Joined" || ownHold) && g.StartsAt - rules.Now >= TimeSpan.FromHours(1),
                CanManage = owner && upcoming,
                Version = owner ? Version(g) : null,
                Participants = participants,
                NoPayment = g.PlayerFee == 0,
                PaymentUrl = payment is null ? null : "/payments/" + payment.Id,
                PaymentPending = ownHold
            });
        }
        return cards;
    }

    public async Task<object> List(int actor, bool owner, ActivityListInput input)
    {
        // Which games: the owner's own, the ones the player joined, or all upcoming public ones.
        var q = db.OpenGames.AsNoTracking();
        if (input.Mode == "mine")
        {
            if (!owner) throw new ActivityException("Owner access required.", 403);
            q = q.Where(g => g.OrganizerId == actor && g.Field.OwnerId == actor);
        }
        else if (input.Mode == "joined")
            q = q.Where(g => db.GameParticipants.Any(p => p.GameId == g.Id && p.UserId == actor));
        else
            q = q.Where(g => g.Status == "Scheduled" && g.StartsAt > rules.Now && fields.PublicFields.Any(f => f.Id == g.FieldId));

        if (input.Mode == "browse" && input.PaidOnly) q = q.Where(g => g.PlayerFee > 0);
        if (!string.IsNullOrWhiteSpace(input.Search))
        {
            var s = input.Search.Trim();
            q = q.Where(g => g.Title.Contains(s) || g.Field.Name.Contains(s) || g.Field.City.Contains(s));
        }

        // 12 per page; browsing shows the soonest first, the other tabs the latest first.
        var total = await q.CountAsync();
        var page = Math.Min(input.Page, Math.Max(1, (int)Math.Ceiling(total / 12d)));
        var ordered = input.Mode == "browse" ? q.OrderBy(g => g.StartsAt) : q.OrderByDescending(g => g.StartsAt);
        var games = await ordered.ThenBy(g => g.Id).Skip((page - 1) * 12).Take(12).Include(g => g.Field).ToListAsync();
        return new { Items = await Cards(actor, games), Total = total, Page = page, PageSize = 12 };
    }

    // Upcoming games for a dashboard.
    public async Task<object> Summary(int actor, bool owner)
    {
        var q = db.OpenGames.AsNoTracking().Where(g => g.Status == "Scheduled" && g.EndsAt > rules.Now);
        q = owner
            ? q.Where(g => g.OrganizerId == actor && g.Field.OwnerId == actor)
            : q.Where(g => db.GameParticipants.Any(p => p.GameId == g.Id && p.UserId == actor && (p.Status == "Joined" || p.Status == "Pending" && db.GatewayPayments.Any(x => x.GameParticipantId == p.Id && x.Status == "Pending" && x.HoldExpiresAt > rules.Now))));

        var total = await q.CountAsync();
        var participants = await db.GameParticipants.CountAsync(p => (p.Status == "Joined" || p.Status == "Pending" && db.GatewayPayments.Any(x => x.GameParticipantId == p.Id && x.Status == "Pending" && x.HoldExpiresAt > rules.Now)) && q.Any(g => g.Id == p.GameId));
        var byField = owner ? await q.GroupBy(g => g.FieldId).Select(g => new { FieldId = g.Key, Count = g.Count() }).ToListAsync() : null;
        var items = await q.OrderBy(g => g.StartsAt).Take(12).Select(g => new { g.Id, g.Title, g.FieldId, g.StartsAt, g.DurationMinutes }).ToListAsync();
        return new { Total = total, Participants = participants, ByField = byField, Items = items };
    }
}
