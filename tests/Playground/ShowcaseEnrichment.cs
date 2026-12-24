using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Teams;
using KicksMvc.Services.Fields;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

// Additive operator command. Never deletes or resets the user's demonstration progress.
static class ShowcaseEnrichment
{
    const string Domain = "@kicks.example";
    static readonly DateTimeOffset Now = DateTimeOffset.UtcNow;
    static DateTimeOffset At(int day, int hour) => new(Now.ToOffset(TimeSpan.FromHours(3)).Date.AddDays(day).AddHours(hour), TimeSpan.FromHours(3));

    public static async Task Run(string database)
    {
        ScenarioRefresh.ValidateTarget(database);
        var connection = new SqlConnectionStringBuilder { DataSource = "localhost", InitialCatalog = database, IntegratedSecurity = true, TrustServerCertificate = true }.ConnectionString;
        await using var db = new KicksDbContext(new DbContextOptionsBuilder<KicksDbContext>().UseSqlServer(connection).Options);
        await using var tx = await db.Database.BeginTransactionAsync();
        await Add(db, new PlaygroundEnvironment(Directory.GetCurrentDirectory()));
        await tx.CommitAsync();
        Console.WriteLine($"Enriched {database}; existing accounts, reservations, requests and tournament progress preserved.");
    }

    public static async Task Add(KicksDbContext db, PlaygroundEnvironment env, bool fresh = false)
    {
        var admin = await db.Users.SingleAsync(u => u.Email == "admin" + Domain);
        var role = await db.Roles.SingleAsync(r => r.Name == "player");
        var hasher = new PasswordHasher<User>();
        var logos = new TeamLogoStore(env, new FieldImageStore(env));
        var positions = new[] { "Goalkeeper", "Defender", "Midfielder", "Forward" };

        async Task<User> Account(string key, string name, string city)
        {
            var existing = await db.Users.SingleOrDefaultAsync(u => u.Email == key + Domain);
            if (existing != null) return existing;
            var email = key + Domain;
            var user = new User { UserName = email, Email = email, NormalizedEmail = email.ToUpperInvariant(), NormalizedUserName = email.ToUpperInvariant(), FullName = name, City = city, Address = city, Status = "Active", RequestedRole = "player", EmailConfirmed = true, LockoutEnabled = true, SecurityStamp = Guid.NewGuid().ToString(), ConcurrencyStamp = Guid.NewGuid().ToString(), CreatedAt = At(-48, 12), ReviewedBy = admin.Id, ReviewedAt = At(-47, 12) };
            user.PasswordHash = hasher.HashPassword(user, "Kicks123");
            db.Users.Add(user);
            await db.SaveChangesAsync();
            db.UserRoles.Add(new() { UserId = user.Id, RoleId = role.Id });
            await db.SaveChangesAsync();
            return user;
        }

        var addedPlayers = new List<User>();
        var newTeamIds = new HashSet<int>();
        foreach (var (number, name, initials, city, area, color, missing, bio) in new[] {
            (5, "Salt Rovers", "SR", "Salt", "وسط السلط", "forest", "Defender", "فريق خماسي من السلط يجتمع مساء الجمعة. نبحث عن مدافع يكمل التشكيلة لمبارياتنا الودية."),
            (6, "Zarqa United", "ZU", "Zarqa", "جبل طارق", "gold", "Goalkeeper", "شباب من الزرقاء يجتمعون على روح الفريق واللعب النظيف. نبحث عن حارس مرمى للمباريات المسائية.") })
        {
            var captain = await Account("captin" + number, "Captin" + number, city);
            var members = new List<User> { captain };
            var names = number == 5 ? new[] { "راشد العواملة", "مؤمن النسور", "عمر أبو رمان" } : new[] { "أنس الخلايلة", "قصي العموش", "سند الزيود" };
            for (var i = 0; i < 3; i++) members.Add(await Account("p" + (21 + (number - 5) * 3 + i), names[i], city));
            addedPlayers.AddRange(members);
            if (await db.Teams.AnyAsync(t => t.CaptainId == captain.Id)) continue;
            var file = Path.Combine(env.ContentRootPath, "tests", "PresentationPrep", "assets", $"team-{number:00}.png");
            await using var stream = File.OpenRead(file);
            var upload = new Microsoft.AspNetCore.Http.FormFile(stream, 0, stream.Length, "Photo", Path.GetFileName(file)) { Headers = new Microsoft.AspNetCore.Http.HeaderDictionary(), ContentType = "image/png" };
            var team = new Team { CaptainId = captain.Id, Name = name, Initials = initials, City = city, Area = area, Color = color, Format = "5v5", Level = "Intermediate", Capacity = 5, IsRecruiting = true, Bio = bio, UsualMatchday = "Friday evenings", CreatedAt = At(-39, 15), BadgeUrl = "/media/teams/" + await logos.Save(upload) };
            db.Teams.Add(team);
            await db.SaveChangesAsync();
            newTeamIds.Add(team.Id);
            var available = positions.Where(p => p != missing).ToArray();
            for (var i = 0; i < members.Count; i++) db.TeamMembers.Add(new() { TeamId = team.Id, UserId = members[i].Id, Position = available[i % available.Length], JoinedAt = At(-38, 15) });
            db.TeamRecruitingPositions.Add(new() { TeamId = team.Id, Position = missing });
            await db.SaveChangesAsync();
        }

        var fields = await db.Fields.Include(f => f.Owner).Where(f => f.Owner.Email!.EndsWith(Domain)).ToListAsync();
        var golden = fields.Single(f => f.Name.Contains("Golden Ball"));
        if (!await db.OpenGames.AnyAsync(g => g.Title == "سهرة الكرة الذهبية"))
        {
            var game = new OpenGame { FieldId = golden.Id, OrganizerId = golden.OwnerId, Title = "سهرة الكرة الذهبية", StartsAt = At(6, 19), DurationMinutes = 60, Capacity = 10, PlayerFee = 3, Level = "Casual", Status = "Scheduled", CreatedAt = At(-2, 15) };
            db.OpenGames.Add(game); await db.SaveChangesAsync();
            foreach (var player in addedPlayers)
            {
                var seat = new GameParticipant { WaitingForRoster = true, GameId = game.Id, UserId = player.Id, Position = "Midfielder", Status = "Joined", CreatedAt = At(-1, 15) };
                db.GameParticipants.Add(seat); await db.SaveChangesAsync();

            }
        }

        async Task RecordedPayment(int payer, decimal amount, int? registration = null, int? gameParticipant = null, DateTimeOffset? created = null, int? bookingId = null)
        {
            var payment = new GatewayPayment { PayerId = payer, BookingId = bookingId, RegistrationId = registration, GameParticipantId = gameParticipant, AmountJod = amount, UsdPerJod = 1.4m, AmountUsdCents = (long)(amount * 140), Status = "Cancelled", CreatedAt = created ?? At(-2, 14), HoldExpiresAt = (created ?? At(-2, 14)).AddMinutes(30) };
            db.GatewayPayments.Add(payment);
            db.CliqDemoPayments.Add(new() { PaymentId = payment.Id, MessageId = "KICKS-SHOWCASE-" + Guid.NewGuid().ToString("N"), Status = "SimulatedPaid", Attempts = 1, CreatedAt = payment.CreatedAt, UpdatedAt = payment.CreatedAt.AddMinutes(1) });
            await db.SaveChangesAsync();
        }

        // Rehearse a replacement taking the last spot after the other nine already paid.
        // Use the normal CliQ simulation records, never a live transaction or a bypass in checkout.
        var irbid = fields.Where(f => f.Owner.Email == "owner2" + Domain && f.City == "Irbid").ToList();
        var midan = irbid.Single(f => f.Name.Contains("Al Midan"));
        var kofahi = irbid.Single(f => f.Name.Contains("Kofahi"));
        var wataniya = irbid.Single(f => f.Name.Contains("Wataniya"));
        var emails = new[] { "p7","p8","p9","p10","p12","p13","p17","p18","p19" }.Select(k => k + Domain).ToArray();
        var roster = await db.Users.Where(u => emails.Contains(u.Email!)).OrderBy(u => u.Id).ToListAsync();
        if (roster.Count != 9) throw new InvalidOperationException("Missing Irbid players.");

        async Task CheckSlot(Field venue, DateTimeOffset start, DateTimeOffset end)
        {
            if (await db.Bookings.AnyAsync(b => b.FieldId == venue.Id && b.Status != "Cancelled" && b.StartsAt < end && b.EndsAt > start)
                || await db.OpenGames.AnyAsync(g => g.FieldId == venue.Id && g.Status != "Cancelled" && g.StartsAt < end && g.EndsAt > start)
                || await db.Tournaments.AnyAsync(t => t.FieldId == venue.Id && t.Status != "Cancelled" && t.StartsAt < end && t.EndsAt > start)
                || await db.Challenges.AnyAsync(c => c.FieldId == venue.Id && c.StartsAt < end && c.StartsAt.AddMinutes(c.DurationMinutes) > start))
                throw new InvalidOperationException($"Occupied: {venue.Name} at {start}");
        }
        foreach (var (venue, title, start, paid) in new[] {
            (midan, "ليلة الميدان", At(1, 19), true),
            (kofahi, "قمة الكوفحي", At(2, 21), true),
            (wataniya, "خماسيات الوطنية", At(5, 18), false) })
        {
            if (await db.OpenGames.AnyAsync(g => g.FieldId == venue.Id && g.Title == title)) continue;
            await CheckSlot(venue, start, start.AddHours(1));
            var game = new OpenGame { FieldId = venue.Id, OrganizerId = venue.OwnerId, Title = title, StartsAt = start,
                DurationMinutes = 60, Capacity = 10, PlayerFee = 3, Level = "All levels", Status = "Scheduled", CreatedAt = At(-1, 12) };
            db.OpenGames.Add(game);
            var seats = roster.Take(paid ? 9 : 8).Select((player, i) => new GameParticipant {
                Game = game, UserId = player.Id, Position = positions[i % positions.Length],
                Status = "Joined", WaitingForRoster = !paid, CreatedAt = At(-1, 14)
            }).ToList();
            db.GameParticipants.AddRange(seats);
            await db.SaveChangesAsync();
            if (paid)
                foreach (var seat in seats)
                    await RecordedPayment(seat.UserId, game.PlayerFee, gameParticipant: seat.Id, created: At(-1, 16));
        }

        const string cupName = "كأس إربد";
        if (!await db.Tournaments.AnyAsync(t => t.FieldId == midan.Id && t.Name == cupName))
        {
            await CheckSlot(midan, At(15, 13), At(16, 23));
            var captains = new[] { "captin2" + Domain, "captin3" + Domain, "captin4" + Domain };
            var teams = await db.Teams.Where(t => captains.Contains(t.Captain.Email!) && t.Members.Count == 5).ToArrayAsync();
            if (teams.Length != 3) throw new InvalidOperationException("Expected three complete teams.");
            await Playground.Cup(db, cupName, midan, 15, 1, teams, -2, 13);
        }

        foreach (var (captain, field, day, note) in new[] {
            ("captin3", golden, 8, "ودية الزرقاء المسائية — نبحث عن فريق خماسي، بروح رياضية."),
            ("captin4", fields.Single(f => f.Name.Contains("Wataniya")), 9, "لقاء إربد الودي — تحدٍّ خماسي على ملاعب الوطنية.") })
        {
            var team = await db.Teams.SingleAsync(t => t.Captain.Email == captain + Domain);
            if (await db.Challenges.AnyAsync(c => c.HostTeamId == team.Id && c.Note == note)) continue;
            db.Challenges.Add(new() { HostTeamId = team.Id, PostedBy = team.CaptainId, FieldId = field.Id, City = field.City, Format = "5v5", Level = "Intermediate", StartsAt = At(day, 20), DurationMinutes = 60, QuotedPrice = field.HourlyPrice, PaymentMode = "Legacy full", CostAgreement = "Host team pays", Status = "Open", Note = note, CreatedAt = At(-1, 17) });
        }
        await db.SaveChangesAsync();

        foreach (var live in new[] { false, true })
        {
            var name = live ? "كأس الشمال" : "كأس الوفاء";
            if ((live && !fresh) || await db.Tournaments.AnyAsync(t => t.Name == name)) continue;
            var field = live ? wataniya : kofahi;
            var day = live ? -1 : -16;
            await CheckSlot(field, At(day, 13), At(day + 2, 23));
            var cup = new Tournament { CreatedBy = field.OwnerId, FieldId = field.Id, Name = name, Description = live
                ? "نهائي خماسيات الشمال على ملاعب الوطنية في إربد بين أسود إربد ونجوم الزرقاء."
                : "أربع فرق اجتمعت على ملاعب الكوفحي في إربد. منافسة خماسية انتهت بتتويج Irbid Lions بركلات الترجيح.", StartsAt = At(day, 13), DurationMinutes = 2 * 1440 + 600, RegistrationOpensAt = At(day - 14, 12), RegistrationClosesAt = At(day - 2, 12), MatchDurationMinutes = 60, CreationKey = Guid.NewGuid(), Capacity = 4, EntryFee = 15, Prize = name, System = "Single elimination", Level = "Intermediate", Status = "Scheduled", DrawStartedAt = At(day - 1, 15), CreatedAt = At(day - 15, 12) };
            db.Tournaments.Add(cup); await db.SaveChangesAsync();
            var entries = new List<TournamentRegistration>();
            foreach (var key in new[] { "captin1", "captin2", "captin3", "captin4" })
            {
                var team = await db.Teams.Include(t => t.Captain).Include(t => t.Members).SingleAsync(t => t.Captain.Email == key + Domain);
                var entry = new TournamentRegistration { TournamentId = cup.Id, TeamId = team.Id, CaptainId = team.CaptainId, TeamNameSnapshot = team.Name, CaptainNameSnapshot = team.Captain.FullName, EmailSnapshot = team.Captain.Email!, Status = "Registered", CreatedAt = At(day - 7, 15) };
                db.TournamentRegistrations.Add(entry); await db.SaveChangesAsync();
                var members = team.Members.Select(m => (m.UserId, m.Position)).ToList();
                // Historical roster predates the last vacancy in Amman Falcons.
                if (key == "captin1" && members.Count < 5) members.Add(((await db.Users.SingleAsync(u => u.Email == "p5" + Domain)).Id, "Forward"));
                foreach (var member in members.Take(5)) db.RegistrationPlayers.Add(new() { RegistrationId = entry.Id, UserId = member.UserId, Position = member.Position, NameSnapshot = (await db.Users.SingleAsync(u => u.Id == member.UserId)).FullName });
                db.TournamentDrawEntries.Add(new() { RegistrationId = entry.Id, TournamentId = cup.Id, SeedPosition = entries.Count + 1 });
                await db.SaveChangesAsync(); await RecordedPayment(team.CaptainId, 15, registration: entry.Id, created: entry.CreatedAt); entries.Add(entry);
            }
            var semi1 = new TournamentMatche { TournamentId = cup.Id, RoundNumber = 1, MatchNumber = 1, Status = "Completed", StartsAt = At(day, 17), DurationMinutes = 60, HomeScore = 1, AwayScore = 3, WinnerRegistrationId = entries[1].Id, UpdatedBy = field.OwnerId, UpdatedAt = At(day, 18) };
            var semi2 = new TournamentMatche { TournamentId = cup.Id, RoundNumber = 1, MatchNumber = 2, Status = "Completed", StartsAt = At(day, 19), DurationMinutes = 60, HomeScore = 2, AwayScore = 0, WinnerRegistrationId = entries[2].Id, UpdatedBy = field.OwnerId, UpdatedAt = At(day, 20) };
            db.TournamentMatches.AddRange(semi1, semi2); await db.SaveChangesAsync();
            var final = live ? new TournamentMatche { TournamentId = cup.Id, RoundNumber = 2, MatchNumber = 1, Status = "Draft" }
                : new TournamentMatche { TournamentId = cup.Id, RoundNumber = 2, MatchNumber = 1, Status = "Completed", StartsAt = At(-15, 20), DurationMinutes = 60, HomeScore = 2, AwayScore = 2, HomePenalties = 5, AwayPenalties = 4, WinnerRegistrationId = entries[1].Id, UpdatedBy = field.OwnerId, UpdatedAt = At(-15, 21) };
            db.TournamentMatches.Add(final); await db.SaveChangesAsync();
            foreach (var (match, home, away) in new[] { (semi1, entries[0].Id, entries[1].Id), (semi2, entries[2].Id, entries[3].Id), (final, entries[1].Id, entries[2].Id) })
            {
                db.TournamentMatchSlots.Add(new() { TournamentId = cup.Id, MatchId = match.Id, SlotNumber = 1, RegistrationId = home, SourceMatchId = match == final ? semi1.Id : null });
                db.TournamentMatchSlots.Add(new() { TournamentId = cup.Id, MatchId = match.Id, SlotNumber = 2, RegistrationId = away, SourceMatchId = match == final ? semi2.Id : null });
            }
            await db.SaveChangesAsync();
            if (live) continue;
            for (var i = 0; i < 21; i++)
            {
                var venue = fields[i % fields.Count]; var start = At(-44 + i * 2, 15 + i % 4);
                if (venue.Id == field.Id && start >= cup.StartsAt && start < At(-13, 0)) continue;
                var payer = addedPlayers[i % addedPlayers.Count]; var commission = decimal.Round(venue.HourlyPrice * .1m, 2);
                var booking = new Booking { FieldId = venue.Id, OwnerId = venue.OwnerId, UserId = payer.Id, StartsAt = start, DurationMinutes = 60, Price = venue.HourlyPrice, Status = "Completed", CommissionRate = 10, Commission = commission, OwnerNet = venue.HourlyPrice - commission, CreatedAt = start.AddDays(-2) };
                db.Bookings.Add(booking); await db.SaveChangesAsync();
                db.Payments.Add(new() { BookingId = booking.Id, PayerId = payer.Id, OwnerId = venue.OwnerId, PlatformAdminId = admin.Id, Amount = booking.Price, CommissionRate = 10, Commission = commission, OwnerNet = booking.OwnerNet, Status = "Paid (demo)", IsDemo = true, CreatedAt = booking.CreatedAt.AddHours(1) });
            }
            await db.SaveChangesAsync();
        }

        if (fresh)
        {
            // One-off presentation fixtures. Never recreate a cancelled booking during additive enrichment.
            var schedule = new (Field Field, int Day, int Hour)[] {
                (midan,1,17), (kofahi,1,20), (kofahi,2,18), (midan,2,20),
                (wataniya,3,17), (kofahi,3,19), (midan,4,21), (wataniya,4,17),
                (midan,5,20), (kofahi,6,19), (wataniya,7,21), (kofahi,8,18),
                (midan,-2,20), (midan,-3,19), (kofahi,-4,19), (wataniya,-5,21),
                (midan,-6,18), (kofahi,-7,21), (midan,-9,20), (wataniya,-12,19),
                (midan,-13,21), (midan,-17,19), (kofahi,-21,20), (wataniya,-24,21)
            };
            var history = new List<Booking>();
            var i = 0;
            foreach (var (venue, day, hour) in schedule)
            {
                var start = At(day, hour);
                await CheckSlot(venue, start, start.AddHours(1));
                var fee = decimal.Round(venue.HourlyPrice * .1m, 2);
                var item = new Booking {
                    FieldId = venue.Id, OwnerId = venue.OwnerId, UserId = roster[i++ % roster.Count].Id,
                    StartsAt = start, DurationMinutes = 60, Price = venue.HourlyPrice,
                    Status = day < 0 ? "Completed" : "Confirmed", CommissionRate = 10,
                    Commission = fee, OwnerNet = venue.HourlyPrice - fee, CreatedAt = At(day < 0 ? day - 2 : -1, 11)
                };
                db.Bookings.Add(item);
                if (day < 0) history.Add(item);
            }
            await db.SaveChangesAsync();
            var upcoming = await db.Bookings.Where(b => b.Owner.Email!.EndsWith(Domain) && b.Status == "Confirmed").ToListAsync();
            foreach (var booking in upcoming.Concat(history))
                await RecordedPayment(booking.UserId, booking.Price, bookingId: booking.Id, created: booking.CreatedAt);
        }

        foreach (var key in new[] { "captin5", "captin6" })
        {
            var team = await db.Teams.Include(t => t.Members).SingleAsync(t => t.Captain.Email == key + Domain);
            if (newTeamIds.Contains(team.Id) && (team.Members.Count != 4 || team.Capacity != 5 || !team.IsRecruiting)) throw new InvalidOperationException("Additional squads must start with exactly one available place.");
        }
        Console.WriteLine("Showcase enrichment ready: two additional recruiting teams, six captains, a paid Zarqa game, two open challenges, a completed cup and recent booking history.");
    }
}
