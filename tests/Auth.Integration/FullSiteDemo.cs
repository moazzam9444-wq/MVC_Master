using System.Data;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Authentication;
using KicksMvc.Services.Fields;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

// Explicit test-only CLI, excluded from the web assembly. Never runs at site startup.
static class FullSiteDemo
{
    const string Domain = "@kicks-demo.test", Password = "KicksDemo2026!";
    public static async Task Run()
    {
        TestDatabase.RequireIsolated();
        using var factory = new AuthFactory(); using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
        if (await db.Users.AnyAsync(u => u.Email!.EndsWith(Domain)))
        { await Complete(db, users); Console.WriteLine("Demo dataset verified; recruitment uses unassigned players. No duplicates created."); return; }

        // COPY_ONLY backup of this isolated database before the first write.
        await db.Database.OpenConnectionAsync();
        using (var command = db.Database.GetDbConnection().CreateCommand())
        {
            command.CommandText = "SELECT CONVERT(nvarchar(4000),SERVERPROPERTY('InstanceDefaultBackupPath'))";
            var root = Convert.ToString(await command.ExecuteScalarAsync()) ?? throw new Exception("Backup folder unavailable");
            var backup = Path.Combine(root, "KicksDemo_checkpoint_" + Guid.NewGuid().ToString("N") + ".bak");
            command.CommandTimeout = 120;
            command.CommandText = "BACKUP DATABASE [" + db.Database.GetDbConnection().Database.Replace("]", "]]") + "] TO DISK=@path WITH COPY_ONLY, CHECKSUM";
            var parameter = command.CreateParameter(); parameter.ParameterName = "@path"; parameter.Value = backup; command.Parameters.Add(parameter);
            await command.ExecuteNonQueryAsync();
            Console.WriteLine("Safety backup: " + backup);
        }
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var keys = new List<string>();
        string? documentKey = null;
        var imageStore = scope.ServiceProvider.GetRequiredService<FieldImageStore>();
        var day = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date;
        DateTimeOffset At(int days, int hour = 18) => new(day.AddDays(days).AddHours(hour), TimeSpan.FromHours(3));
        try
        {
            async Task<User> Account(string key, string name, string role, string city = "Amman", bool pending = false)
            {
                var u = new User { FullName = "Demo · " + name, UserName = key + Domain, Email = key + Domain,
                    Status = pending ? "Pending" : "Active", RequestedRole = role == "admin" ? null : role,
                    City = city, Address = "Demo profile — " + city, LockoutEnabled = true };
                var result = await users.CreateAsync(u, Password);
                if (!result.Succeeded) throw new Exception(string.Join("; ", result.Errors.Select(e => e.Description)));
                if (!pending && !(await users.AddToRoleAsync(u, role)).Succeeded) throw new Exception("Demo role setup failed");
                return u;
            }
            var admin = await Account("admin", "KICKS Administrator", "admin");
            var owners = new[] { await Account("owner", "Amman Field Owner", "owner"), await Account("owner2", "Irbid Field Owner", "owner", "Irbid"), await Account("owner3", "Zarqa Field Owner", "owner", "Zarqa") };
            var players = new List<User>();
            var names = new[] { "Omar", "Ahmad", "Yousef", "Khaled", "Ali", "Hamza", "Laith", "Zaid", "Sami", "Tareq" };
            for (var i = 0; i < 36; i++) players.Add(await Account(i == 0 ? "player" : "player" + (i + 1), names[i % names.Length] + " " + (i + 1), "player"));
            await Account("pending-player", "Player awaiting review", "player", pending:true);
            var pendingOwner = await Account("pending-owner", "Owner awaiting review", "owner", pending:true);
            var documents = scope.ServiceProvider.GetRequiredService<OwnershipDocumentStore>();
            var proof = "%PDF-1.7\n% DEMO ONLY - NOT A REAL OWNERSHIP DOCUMENT\n%%EOF"u8.ToArray();
            documentKey = await documents.SaveAsync(proof);
            db.OwnershipDocuments.Add(new() { UserId = pendingOwner.Id, StorageUrl = documentKey, FileName = "DEMO-ownership-proof.pdf", MimeType = "application/pdf", ByteSize = proof.Length });

            foreach (var name in new[] { "Floodlights", "Parking", "Changing rooms", "Showers", "Seating", "Water" })
                if (!await db.Amenities.AnyAsync(a => a.Name == name)) db.Amenities.Add(new() { Name = name });
            await db.SaveChangesAsync();
            var amenities = await db.Amenities.OrderBy(a => a.Id).Take(6).ToListAsync();
            var fields = new List<Field>();
            string[] venues = ["Matchday Arena", "Green Pitch", "Night Football", "City Sports Park"];
            for (var i = 0; i < 12; i++)
            {
                var owner = owners[i / 4];
                var field = new Field { OwnerId = owner.Id, Name = "Demo · " + owner.City + " " + venues[i % 4], City = owner.City!, Area = "Demo Sports District",
                    Description = "Demonstration football venue for exploring KICKS. This is a sample listing, not a real business. Coordinates have not been supplied.",
                    Format = new[] { "5v5", "6v6", "7v7" }[i % 3], HourlyPrice = new decimal[] { 20, 25, 35, 45 }[i % 4], Rating = 0,
                    LocationPrecision = "unknown", IsArchived = i == 11 };
                db.Fields.Add(field); await db.SaveChangesAsync(); fields.Add(field);
                var image = await File.ReadAllBytesAsync(Path.Combine(factory.ContentRoot, "wwwroot", "assets", "images", "field1-home.webp"));
                var key = await imageStore.SaveAsync(image, ".webp"); keys.Add(key);
                db.FieldImages.Add(new() { FieldId = field.Id, StorageUrl = key });
                foreach (var amenity in amenities.Take(i % 4 + 2)) db.FieldAmenities.Add(new() { FieldId = field.Id, AmenityId = amenity.Id });
            }
            var teams = new List<Team>();
            string[] teamNames = ["Amman Falcons", "Irbid United", "Zarqa Lions", "Green Strikers", "Night Eagles", "City Rovers"];
            string[] positions = ["Goalkeeper", "Defender", "Midfielder", "Forward", "Defender"];
            for (var i = 0; i < 6; i++)
            {
                var team = new Team { CaptainId = players[i * 5].Id, Name = "Demo · " + teamNames[i], City = owners[i % 3].City!, Area = "Demo District", Bio = "Demo squad for exploring team rosters and recruitment.", Initials = new[] { "AF", "IU", "ZL", "GS", "NE", "CR" }[i], Format = "5v5", Level = i % 2 == 0 ? "Casual" : "Intermediate", UsualMatchday = "Friday evenings", Capacity = 12, Color = "forest" };
                db.Teams.Add(team); await db.SaveChangesAsync(); teams.Add(team);
                for (var j = 0; j < 5; j++) db.TeamMembers.Add(new() { TeamId = team.Id, UserId = players[i * 5 + j].Id, Position = positions[j] });
                db.TeamRecruitingPositions.Add(new() { TeamId = team.Id, Position = "Forward" });
                db.TeamRequests.Add(new() { TeamId = team.Id, UserId = players[30 + i].Id, Position = "Forward", Message = "Demo recruitment enquiry.", RequestType = "join" });
            }
            await db.SaveChangesAsync();
            var bookings = new List<Booking>();
            for (var i = 0; i < 24; i++)
            {
                var f = fields[i % 11]; var completed = i % 3 == 0; var cancelled = i % 3 == 2;
                var b = new Booking { FieldId = f.Id, OwnerId = f.OwnerId, UserId = players[i % 30].Id,
                    StartsAt = At(completed ? -i - 1 : i + 1, 15), Price = f.HourlyPrice, OwnerNet = f.HourlyPrice,
                    Status = completed ? "Completed" : cancelled ? "Cancelled" : "Confirmed",
                    CancellationReason = cancelled ? "Cancelled" : null, CancelledBy = cancelled ? players[i % 30].Id : null, CancelledAt = cancelled ? DateTimeOffset.UtcNow : null };
                db.Bookings.Add(b); bookings.Add(b);
            }
            await db.SaveChangesAsync();
            foreach (var b in bookings.Where(b => b.Status == "Completed")) db.Payments.Add(new() { PayerId = b.UserId, PlatformAdminId = admin.Id, OwnerId = b.OwnerId, BookingId = b.Id, Amount = b.Price, OwnerNet = b.Price, Status = "Paid (demo)", IsDemo = true });
            for (var i = 0; i < 8; i++)
            {
                var f = fields[i];
                var g = new OpenGame { FieldId = f.Id, OrganizerId = f.OwnerId, Title = "Demo · " + f.City + " " + (i % 2 == 0 ? "Friendly Football" : "Evening Match"), StartsAt = At(35 + i, 18), DurationMinutes = 60, Capacity = 10, PlayerFee = 0, Level = "All levels" };
                db.OpenGames.Add(g); await db.SaveChangesAsync();
                for (var j = 0; j < 4; j++) db.GameParticipants.Add(new() { GameId = g.Id, UserId = players[(i + j) % 30].Id, Position = positions[j] });
            }
            for (var i = 0; i < 6; i++)
            {
                var f = fields[i];
                var t = new Tournament { FieldId = f.Id, CreatedBy = f.OwnerId, Name = "Demo · " + f.City + " " + (i % 2 == 0 ? "Community Cup" : "Weekend League"), Description = "Demo competition. Explore registration and squad eligibility using sample accounts.",
                    StartsAt = At(60 + i * 3, 13), DurationMinutes = 600, MatchDurationMinutes = 60, CreationKey = Guid.NewGuid(), RegistrationOpensAt = At(-1, 13), RegistrationClosesAt = At(55 + i * 3, 13),
                    Capacity = i == 0 ? 2 : 8, EntryFee = 0, Prize = "Demo commemorative trophy", Level = "All levels" };
                db.Tournaments.Add(t); await db.SaveChangesAsync();
                // Register only teams with enough players for the field's format.
                if (f.Format == "5v5") for (var j = 0; j < 2; j++)
                {
                    var team = teams[j]; var captain = players[j * 5];
                    var registration = new TournamentRegistration { TournamentId = t.Id, TeamId = team.Id, CaptainId = captain.Id, TeamNameSnapshot = team.Name, CaptainNameSnapshot = captain.FullName, EmailSnapshot = captain.Email! };
                    db.TournamentRegistrations.Add(registration); await db.SaveChangesAsync();
                    for (var n = 0; n < 5; n++) db.RegistrationPlayers.Add(new() { RegistrationId = registration.Id, UserId = players[j * 5 + n].Id, NameSnapshot = players[j * 5 + n].FullName, Position = positions[n] });
                }
            }
            for (var i = 0; i < 6; i++)
            {
                var challengeField = fields.First(f => f.City == teams[i].City && f.Format == "5v5");
                db.Challenges.Add(new() { HostTeamId = teams[i].Id, PostedBy = teams[i].CaptainId, FieldId = challengeField.Id, QuotedPrice = challengeField.HourlyPrice, City = teams[i].City, Format = "5v5", Level = teams[i].Level, StartsAt = At(90 + i, 18), Note = "Demo friendly challenge — looking for an opposing squad." });
                var recipient = players[i].Id;
                db.Messages.Add(new() { SenderId = owners[0].Id, RecipientId = recipient, Body = "Demo conversation: welcome to KICKS! You can review your reservation details from Bookings." });
                db.Messages.Add(new() { SenderId = recipient, RecipientId = owners[0].Id, Body = "Demo reply: thanks, looking forward to the match!", ReadAt = DateTimeOffset.UtcNow });
                db.Feedback.Add(new() { Name = "Demo visitor " + (i + 1), Email = "feedback" + i + Domain, Rating = i % 2 + 4, Message = "Demo feedback for reviewing the administrator feedback interface." });
            }
            await db.SaveChangesAsync();
            // Ensure there are no double-booked active reservations in the new demo fields.
            var fieldIds = fields.Select(f => f.Id).ToArray();
            var overlap = await db.Bookings.AnyAsync(a => fieldIds.Contains(a.FieldId) && a.Status == "Confirmed" && db.Bookings.Any(b => a.Id < b.Id && b.FieldId == a.FieldId && b.Status == "Confirmed" && a.StartsAt < b.EndsAt && b.StartsAt < a.EndsAt));
            if (overlap) throw new Exception("Demo booking overlap verification failed");
            await transaction.CommitAsync();
            Console.WriteLine(JsonSerializer.Serialize(new { accounts = 42, fields = 12, teams = 6, players = 36, bookings = 24, demoPayments = 8, openGames = 8, participants = 32, tournaments = 6, registrations = 4, challenges = 6, messages = 12, feedback = 6,
                owner = "owner" + Domain, player = "player" + Domain, admin = "admin" + Domain, password = Password,
                coordinates = "Not supplied; no fabricated coordinates", database = db.Database.GetDbConnection().Database }));
        }
        catch { foreach (var key in keys) imageStore.Delete(key); if (documentKey is not null) scope.ServiceProvider.GetRequiredService<OwnershipDocumentStore>().Delete(documentKey); throw; }
    }

    static async Task Complete(KicksDbContext db, UserManager<User> users)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var teams = await db.Teams.Where(t => t.Captain.Email!.EndsWith(Domain)).OrderBy(t => t.Id).ToListAsync();
        for (var i = 0; i < teams.Count; i++)
        {
            var email = "player" + (31 + i) + Domain;
            var guest = await users.FindByEmailAsync(email);
            if (guest is null)
            {
                guest = new User { FullName = "Demo · Guest Player " + (i + 1), Email = email, UserName = email, Status = "Active", RequestedRole = "player", City = "Amman", LockoutEnabled = true };
                if (!(await users.CreateAsync(guest, Password)).Succeeded || !(await users.AddToRoleAsync(guest, "player")).Succeeded) throw new Exception("Demo guest setup failed");
            }
            var teamId = teams[i].Id;
            foreach (var request in await db.TeamRequests.Where(r => r.TeamId == teamId && r.RequestType == "join" && r.Status == "Pending").ToListAsync()) request.UserId = guest.Id;
        }
        var firstCup = await db.Tournaments.Where(t => t.Name.StartsWith("Demo ·") && db.Users.Any(u => u.Id == t.CreatedBy && u.Email!.EndsWith(Domain))).OrderBy(t => t.Id).FirstAsync();
        if (await db.TournamentRegistrations.CountAsync(r => r.TournamentId == firstCup.Id) == 2 && firstCup.DrawStartedAt == null) firstCup.Capacity = 2;
        await db.SaveChangesAsync(); await transaction.CommitAsync();
        Console.WriteLine(JsonSerializer.Serialize(new { accounts = await db.Users.CountAsync(u => u.Email!.EndsWith(Domain)), teams = teams.Count, recruitingRequests = 6, freeUnassignedPlayers = 6, firstCupReadyForDraw = true }));
    }
}
