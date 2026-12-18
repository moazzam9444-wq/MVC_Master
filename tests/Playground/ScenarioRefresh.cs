using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using Microsoft.EntityFrameworkCore;

// Operator-only maintenance. No HTTP endpoint; never permits the presentation database.
static class ScenarioRefresh
{
    public static void ValidateTarget(string database)
    {
        if (database != "Kicks" && !Regex.IsMatch(database, @"^Kicks_BookingTest_20261218_[a-f0-9]{8}$"))
            throw new InvalidOperationException("Only Kicks or a dedicated December 18 scenario preview database is allowed.");
    }

    public static async Task RequireVerifiedBackup(KicksDbContext db, string? path)
    {
        if (path == null) throw new InvalidOperationException("Replacing Kicks requires --backup-manifest from a verified full backup.");
        using var manifest = JsonDocument.Parse(await File.ReadAllTextAsync(path));
        var m = manifest.RootElement;
        var backup = m.GetProperty("DatabaseBackup").GetString()!;
        var uploads = m.GetProperty("UploadsBackup").GetString()!;
        if (m.GetProperty("Database").GetString() != "Kicks" || !m.GetProperty("DatabaseVerified").GetBoolean()
            || !Path.IsPathFullyQualified(backup) || !backup.EndsWith(".bak", StringComparison.OrdinalIgnoreCase) || !File.Exists(uploads)
            || DateTimeOffset.UtcNow - m.GetProperty("CreatedAt").GetDateTimeOffset() > TimeSpan.FromDays(1))
            throw new InvalidOperationException("A recent verified Kicks backup and uploads archive are required.");
        // SQL Server owns backup directory access; VERIFYONLY verifies the file through that service.
        await db.Database.ExecuteSqlRawAsync("RESTORE VERIFYONLY FROM DISK = {0} WITH CHECKSUM;", backup);
        Console.WriteLine("Kicks backup checksum verified again. Replacing all accounts and activity in one transaction; preserving schema/settings/uploads.");
    }

    public static async Task DeleteAllActivity(KicksDbContext db)
    {
        const string sql = """
            DELETE FROM stripe_webhook_events;
            DELETE FROM notifications;
            DELETE FROM feedback;
            DELETE FROM jopacc_payments;
            DELETE FROM cliq_demo_payments;
            DELETE FROM stripe_checkout_attempts;
            DELETE FROM payments;
            DELETE FROM gateway_payments;
            DELETE FROM booking_shares;
            DELETE FROM booking_teams;
            DELETE FROM bookings;
            DELETE FROM tournament_match_slots;
            DELETE FROM tournament_matches;
            DELETE FROM tournament_draw_entries;
            DELETE FROM registration_players;
            DELETE FROM tournament_registrations;
            DELETE FROM meetings;
            DELETE FROM tournaments;
            DELETE FROM game_participants;
            DELETE FROM open_games;
            DELETE FROM challenge_requests;
            DELETE FROM challenges;
            DELETE FROM team_requests;
            DELETE FROM team_recruiting_positions;
            DELETE FROM team_members;
            DELETE FROM teams;
            DELETE FROM field_amenities;
            DELETE FROM field_images;
            DELETE FROM fields;
            DELETE FROM messages;
            DELETE FROM ownership_documents;
            DELETE FROM AspNetUserClaims;
            DELETE FROM AspNetUserLogins;
            DELETE FROM AspNetUserTokens;
            DELETE FROM AspNetUserRoles;
            UPDATE users SET reviewed_by = NULL;
            DELETE FROM users;
            """;
        await db.Database.ExecuteSqlRawAsync(sql);
        db.ChangeTracker.Clear();
    }

    // Runs before commit, so an incomplete scenario rolls back the entire replacement.
    public static async Task ValidateScenario(KicksDbContext db)
    {
        var checks = 0;
        void Check(bool condition, string description)
        {
            if (!condition) throw new InvalidOperationException("Scenario validation failed: " + description);
            checks++;
        }
        Check(await db.Users.CountAsync(u => u.Email!.EndsWith("@kicks.test")) == 34, "34 scenario accounts");
        Check(await db.Fields.CountAsync(f => f.Owner.Email!.EndsWith("@kicks.test")) == 6, "six venues");
        var fields = await db.Fields.Where(f => f.Owner.Email!.EndsWith("@kicks.test")).Include(f => f.Images).ToListAsync();
        Check(fields.All(f => f.LocationPrecision == "exact" && f.Latitude is > 31 and < 33 && f.Longitude is > 35 and < 37), "venue-level pins");
        Check(fields.Select(f => (f.Latitude, f.Longitude)).Distinct().Count() == 6, "six different map pins");
        Check(fields.All(f => f.Images.Count >= 2), "gallery on every venue");
        Check(fields.Select(f => f.Images.OrderBy(i => i.SortOrder).First().StorageUrl).Distinct().Count() == 6, "different covers");
        foreach (var field in fields)
        foreach (var image in field.Images)
            Check(File.Exists(Path.Combine(Directory.GetCurrentDirectory(), "App_Data", "field-images", image.StorageUrl.Split('/').Last())), "gallery bytes exist");
        var teams = await db.Teams.Where(t => t.Captain.Email!.EndsWith("@kicks.test")).Include(t => t.Members).ToListAsync();
        Check(teams.Count == 5, "five teams");
        Check(teams.All(t => t.Members.Any(m => m.UserId == t.CaptainId)), "every captain is on roster");
        Check(teams.Count(t => t.Members.Count == 5 && t.Capacity == 5) == 4, "four full 5v5 teams");
        Check(teams.Count(t => t.Members.Count == 4 && t.Capacity == 5 && t.IsRecruiting) == 1, "one final recruiting place");
        Check(await db.TeamRequests.CountAsync(r => r.Team.Captain.Email!.EndsWith("@kicks.test") && r.Status == "Pending") == 1, "pending team request");
        var free = await db.Users.Where(u => u.Email == "p24@kicks.test" || u.Email == "p25@kicks.test").Select(u => u.Id).ToArrayAsync();
        Check(!await db.TeamMembers.AnyAsync(m => free.Contains(m.UserId)), "manual players are team-free");
        Check(!await db.GameParticipants.AnyAsync(p => free.Contains(p.UserId)), "manual players can join all games");
        var games = await db.OpenGames.Where(g => g.Field.Owner.Email!.EndsWith("@kicks.test")).Include(g => g.Participants).ToListAsync();
        Check(games.Count == 4, "four open games");
        Check(games.All(g => g.StartsAt > DateTimeOffset.UtcNow.AddDays(1)), "fresh future game dates");
        Check(games.All(g => g.Capacity - g.Participants.Count(p => p.Status == "Joined") is 1 or 2), "one or two game places left");
        Check(games.Count(g => g.PlayerFee > 0) == 1, "paid game available");
        var cups = await db.Tournaments.Where(t => t.Field.Owner.Email!.EndsWith("@kicks.test")).Include(t => t.Registrations).Include(t => t.Matches).ToListAsync();
        Check(cups.Count == 3, "three cups");
        Check(cups.Count(t => t.DrawStartedAt == null && t.StartsAt > DateTimeOffset.UtcNow && t.Registrations.Count == 3 && t.Capacity == 4) == 1, "open 3/4 cup before draw");
        Check(cups.Count(t => t.DrawStartedAt != null && t.Matches.Any(m => m.Status == "Scheduled") && t.Matches.Any(m => m.Status == "Draft")) == 1, "running bracket");
        Check(cups.Count(t => t.Matches.Count == 3 && t.Matches.All(m => m.Status == "Completed")) == 1, "finished champion bracket");
        Check(await db.RegistrationPlayers.CountAsync(p => p.Registration.Team.Captain.Email!.EndsWith("@kicks.test")) == 55, "frozen tournament rosters");
        Check(await db.Users.CountAsync(u => u.Email == "owner2@kicks.test" && u.Status == "Pending") == 1, "pending owner approval");
        var bookings = await db.Bookings.Where(b => b.Field.Owner.Email!.EndsWith("@kicks.test")).ToListAsync();
        Check(bookings.Count == 28 && bookings.Count(b => b.Status == "Completed") == 24, "booking history and four future bookings");
        Check(!bookings.Any(b => cups.Any(t => t.FieldId == b.FieldId && b.StartsAt < t.EndsAt && b.StartsAt.AddMinutes(b.DurationMinutes) > t.StartsAt)), "bookings do not overlap tournament reservations");
        Check(!games.Any(g => cups.Any(t => t.FieldId == g.FieldId && g.StartsAt < t.EndsAt && g.StartsAt.AddMinutes(g.DurationMinutes) > t.StartsAt)), "games do not overlap tournament reservations");
        Check(!games.Any(g => bookings.Any(b => b.FieldId == g.FieldId && g.StartsAt < b.StartsAt.AddMinutes(b.DurationMinutes) && g.StartsAt.AddMinutes(g.DurationMinutes) > b.StartsAt)), "games do not overlap bookings");
        Check(games.All(g => g.Capacity == (fields.Single(f => f.Id == g.FieldId).Format == "6v6" ? 12 : 10)), "game capacity matches venue format");
        Check(!await db.TournamentRegistrations.AnyAsync(r => r.Team.Captain.Email!.EndsWith("@kicks.test") && r.Team.Format != r.Tournament.Field.Format), "registered formats match cup venues");
        Console.WriteLine($"Scenario checks: {checks} passed (before commit).");
    }
}
