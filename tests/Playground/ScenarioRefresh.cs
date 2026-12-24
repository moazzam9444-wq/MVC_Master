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
        const string domain = "@kicks.example";
        var users = await db.Users.Where(u => u.Email!.EndsWith(domain)).ToListAsync();
        Check(users.Count == 24, "24 accounts");
        foreach (var (key, city) in new[] { ("owner1", "Amman"), ("owner2", "Irbid"), ("owner3", "Zarqa") })
            Check(users.Any(u => u.Email == key + domain && u.City == city && u.Status == "Active"), key + " active in " + city);
        var fields = await db.Fields.Where(f => f.Owner.Email!.EndsWith(domain)).Include(f => f.Images).Include(f => f.Owner).ToListAsync();
        Check(fields.Count == 7 && fields.All(f => f.HourlyPrice > 0 && f.City == f.Owner.City), "paid venues and correct city ownership");
        Check(fields.All(f => f.Latitude.HasValue && f.Longitude.HasValue && f.Images.Count >= 2), "documented pins and galleries");
        foreach (var image in fields.SelectMany(f => f.Images))
            Check(File.Exists(Path.Combine(Directory.GetCurrentDirectory(), "App_Data", "field-images", image.StorageUrl.Split('/').Last())), "image exists");
        var teams = await db.Teams.Where(t => t.Captain.Email!.EndsWith(domain)).Include(t => t.Members).Include(t => t.Captain).ToListAsync();
        Check(teams.Count == 4 && teams.All(t => t.Members.Any(m => m.UserId == t.CaptainId)), "four valid captains");
        var first = teams.Single(t => t.Captain.Email == "captin1" + domain);
        Check(first.Members.Count == 4 && first.IsRecruiting, "Captin1 needs one player");
        Check(teams.Count(t => t.Members.Count == 5) == 3, "three full teams");
        Check(!await db.TeamRequests.AnyAsync(r => r.Team.Captain.Email!.EndsWith(domain)), "no stale requests");
        var games = await db.OpenGames.Where(g => g.Field.Owner.Email!.EndsWith(domain)).Include(g => g.Participants).ToListAsync();
        Check(games.Count == 2 && games.All(g => g.PlayerFee == 3 && g.StartsAt > DateTimeOffset.UtcNow.AddDays(1)), "two future paid games");
        Check(games.All(g => g.Capacity - g.Participants.Count(p => p.Status == "Joined") is 1 or 2), "one or two seats left");
        var cups = await db.Tournaments.Where(t => t.Field.Owner.Email!.EndsWith(domain)).Include(t => t.Registrations).ToListAsync();
        Check(cups.Count == 1 && cups[0].EntryFee == 15 && cups[0].Registrations.Count == 3 && cups[0].DrawStartedAt == null, "paid cup at three of four places");
        Check(cups[0].Registrations.All(r => r.CaptainId != first.CaptainId), "Captin1 can register");
        Check(await db.RegistrationPlayers.CountAsync(r => r.Registration.Tournament.Field.Owner.Email!.EndsWith(domain)) == 15, "complete registered rosters");
        Check(!await db.Challenges.AnyAsync(c => c.HostTeam.Captain.Email!.EndsWith(domain)), "clean challenge board");
        var bookings = await db.Bookings.Where(b => b.Owner.Email!.EndsWith(domain)).ToListAsync();
        Check(bookings.Count == 8, "six past and two upcoming bookings");
        Check(!games.Any(g => bookings.Any(b => b.FieldId == g.FieldId && b.StartsAt < g.StartsAt.AddMinutes(g.DurationMinutes) && b.StartsAt.AddMinutes(b.DurationMinutes) > g.StartsAt)), "no game booking collision");
        Check(!games.Any(g => cups.Any(t => t.FieldId == g.FieldId && g.StartsAt < t.EndsAt && g.StartsAt.AddMinutes(g.DurationMinutes) > t.StartsAt)), "no game cup collision");
        Console.WriteLine($"Scenario checks: {checks} passed (before commit).");
    }
}
