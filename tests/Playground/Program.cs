// KICKS playground: easy test accounts and ready data in the original "Kicks" database,
// so the whole cycle (booking, teams, open games, challenges, tournaments) can be tried by hand.
//
//   dotnet run --project tests/Playground -- --reset
//
// --reset deletes only playground data (every account ending in @kicks.test and what belongs to it),
// then creates it again with fresh dates. Other accounts in the database are never touched.
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Authentication;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Teams;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

var replaceAll = args.Contains("--replace-all");
string? Option(string name) => Array.IndexOf(args, name) is var i && i >= 0 && i + 1 < args.Length ? args[i + 1] : null;
if (!args.Contains("--reset") && !replaceAll)
{
    Console.WriteLine("Use --reset (scenario accounts only), or --replace-all --database <name> [--backup-manifest <path>].");
    return 1;
}
await Playground.Reset(replaceAll, Option("--database") ?? "Kicks", Option("--backup-manifest"));
return 0;

sealed class PlaygroundEnvironment(string root) : IWebHostEnvironment
{
    public string ApplicationName { get; set; } = "KicksMvc";
    public string EnvironmentName { get; set; } = "Development";
    public string ContentRootPath { get; set; } = root;
    public IFileProvider ContentRootFileProvider { get; set; } = new PhysicalFileProvider(root);
    public string WebRootPath { get; set; } = Path.Combine(root, "wwwroot");
    public IFileProvider WebRootFileProvider { get; set; } = new PhysicalFileProvider(Path.Combine(root, "wwwroot"));
}

static class Playground
{
    static string Database = "Kicks";
    const string Domain = "@kicks.test";
    const string Password = "Kicks123";

    static readonly string Root = Directory.GetCurrentDirectory();
    static readonly string Assets = Path.Combine(Root, "tests", "PresentationPrep", "assets");
    static readonly DateTimeOffset Now = DateTimeOffset.UtcNow;
    static readonly DateTime Today = Now.ToOffset(TimeSpan.FromHours(3)).Date;

    // A time in Amman, `day` days from today.
    static DateTimeOffset At(int day, int hour) => new(Today.AddDays(day).AddHours(hour), TimeSpan.FromHours(3));

    public static async Task Reset(bool replaceAll, string database, string? backupManifest)
    {
        Database = database;
        ScenarioRefresh.ValidateTarget(database);
        var connection = new SqlConnectionStringBuilder { DataSource = "localhost", InitialCatalog = database,
            IntegratedSecurity = true, TrustServerCertificate = true }.ConnectionString;
        using var db = new KicksDbContext(new DbContextOptionsBuilder<KicksDbContext>().UseSqlServer(connection).Options);
        db.Database.SetCommandTimeout(120);
        if (replaceAll && database == "Kicks") await ScenarioRefresh.RequireVerifiedBackup(db, backupManifest);
        var env = new PlaygroundEnvironment(Root);
        var images = new FieldImageStore(env);
        // Files may also be referenced by the presentation database. Retain old uploads.
        await using var tx = await db.Database.BeginTransactionAsync();
        if (replaceAll) await ScenarioRefresh.DeleteAllActivity(db);
        else await DeletePlaygroundData(db);
        await Seed(db, env, images);
        await ScenarioRefresh.ValidateScenario(db);
        await tx.CommitAsync();
        await PrintSummary(db);
    }

    // Deletes, in foreign key order, everything that belongs to a playground account.
    static async Task DeletePlaygroundData(KicksDbContext db)
    {
        const string sql = """
            DECLARE @u TABLE(id int PRIMARY KEY);        INSERT @u SELECT id FROM users WHERE email LIKE '%@kicks.test';
            DECLARE @f TABLE(id int PRIMARY KEY);        INSERT @f SELECT id FROM fields WHERE owner_id IN (SELECT id FROM @u);
            DECLARE @t TABLE(id int PRIMARY KEY);        INSERT @t SELECT id FROM teams WHERE captain_id IN (SELECT id FROM @u);
            DECLARE @tour TABLE(id int PRIMARY KEY);     INSERT @tour SELECT id FROM tournaments WHERE field_id IN (SELECT id FROM @f) OR created_by IN (SELECT id FROM @u);
            DECLARE @g TABLE(id int PRIMARY KEY);        INSERT @g SELECT id FROM open_games WHERE field_id IN (SELECT id FROM @f) OR organizer_id IN (SELECT id FROM @u);
            DECLARE @c TABLE(id int PRIMARY KEY);        INSERT @c SELECT id FROM challenges WHERE host_team_id IN (SELECT id FROM @t) OR opponent_team_id IN (SELECT id FROM @t)
                                                             OR posted_by IN (SELECT id FROM @u) OR field_id IN (SELECT id FROM @f);
            DECLARE @b TABLE(id int PRIMARY KEY);        INSERT @b SELECT id FROM bookings WHERE field_id IN (SELECT id FROM @f) OR user_id IN (SELECT id FROM @u)
                                                             OR owner_id IN (SELECT id FROM @u) OR challenge_id IN (SELECT id FROM @c);
            DECLARE @reg TABLE(id int PRIMARY KEY);      INSERT @reg SELECT id FROM tournament_registrations WHERE tournament_id IN (SELECT id FROM @tour)
                                                             OR team_id IN (SELECT id FROM @t) OR captain_id IN (SELECT id FROM @u);
            DECLARE @gp TABLE(id int PRIMARY KEY);       INSERT @gp SELECT id FROM game_participants WHERE game_id IN (SELECT id FROM @g) OR user_id IN (SELECT id FROM @u);
            DECLARE @pay TABLE(id uniqueidentifier PRIMARY KEY);
            INSERT @pay SELECT Id FROM gateway_payments WHERE BookingId IN (SELECT id FROM @b) OR RegistrationId IN (SELECT id FROM @reg)
                OR GameParticipantId IN (SELECT id FROM @gp) OR PayerId IN (SELECT id FROM @u);

            DELETE FROM notifications WHERE UserId IN (SELECT id FROM @u);
            DELETE FROM feedback WHERE email LIKE '%@kicks.test';
            -- Payments
            DELETE FROM jopacc_payments WHERE PaymentId IN (SELECT id FROM @pay);
            DELETE FROM cliq_demo_payments WHERE PaymentId IN (SELECT id FROM @pay);
            DELETE FROM stripe_checkout_attempts WHERE PaymentId IN (SELECT id FROM @pay);
            DELETE FROM payments WHERE booking_id IN (SELECT id FROM @b) OR registration_id IN (SELECT id FROM @reg) OR game_participant_id IN (SELECT id FROM @gp)
                OR field_id IN (SELECT id FROM @f) OR payer_id IN (SELECT id FROM @u) OR owner_id IN (SELECT id FROM @u) OR platform_admin_id IN (SELECT id FROM @u)
                OR share_id IN (SELECT id FROM booking_shares WHERE booking_id IN (SELECT id FROM @b) OR team_id IN (SELECT id FROM @t) OR payer_id IN (SELECT id FROM @u));
            DELETE FROM gateway_payments WHERE Id IN (SELECT id FROM @pay);

            -- Bookings
            DELETE FROM booking_shares WHERE booking_id IN (SELECT id FROM @b) OR team_id IN (SELECT id FROM @t) OR payer_id IN (SELECT id FROM @u);
            DELETE FROM booking_teams WHERE booking_id IN (SELECT id FROM @b) OR team_id IN (SELECT id FROM @t) OR captain_id IN (SELECT id FROM @u);
            DELETE FROM bookings WHERE id IN (SELECT id FROM @b);

            -- Tournaments
            DELETE FROM tournament_match_slots WHERE tournament_id IN (SELECT id FROM @tour) OR registration_id IN (SELECT id FROM @reg);
            -- Results in other tournaments that point at a deleted team (normally none).
            UPDATE tournament_matches SET winner_registration_id = NULL WHERE winner_registration_id IN (SELECT id FROM @reg) AND tournament_id NOT IN (SELECT id FROM @tour);
            DELETE FROM tournament_matches WHERE tournament_id IN (SELECT id FROM @tour);
            UPDATE tournament_matches SET updated_by = NULL WHERE updated_by IN (SELECT id FROM @u) AND tournament_id NOT IN (SELECT id FROM @tour);
            DELETE FROM tournament_draw_entries WHERE tournament_id IN (SELECT id FROM @tour) OR registration_id IN (SELECT id FROM @reg);
            DELETE FROM registration_players WHERE registration_id IN (SELECT id FROM @reg) OR user_id IN (SELECT id FROM @u);
            DELETE FROM tournament_registrations WHERE id IN (SELECT id FROM @reg);
            DELETE FROM meetings WHERE tournament_id IN (SELECT id FROM @tour) OR organizer_id IN (SELECT id FROM @u);
            DELETE FROM tournaments WHERE id IN (SELECT id FROM @tour);

            -- Open games, challenges, teams
            DELETE FROM game_participants WHERE id IN (SELECT id FROM @gp);
            DELETE FROM open_games WHERE id IN (SELECT id FROM @g);
            DELETE FROM challenge_requests WHERE challenge_id IN (SELECT id FROM @c) OR team_id IN (SELECT id FROM @t);
            DELETE FROM challenges WHERE id IN (SELECT id FROM @c);
            DELETE FROM team_requests WHERE team_id IN (SELECT id FROM @t) OR user_id IN (SELECT id FROM @u) OR reviewed_by IN (SELECT id FROM @u);
            DELETE FROM team_recruiting_positions WHERE team_id IN (SELECT id FROM @t);
            DELETE FROM team_members WHERE team_id IN (SELECT id FROM @t) OR user_id IN (SELECT id FROM @u);
            DELETE FROM teams WHERE id IN (SELECT id FROM @t);

            -- Fields and accounts
            DELETE FROM field_amenities WHERE field_id IN (SELECT id FROM @f);
            DELETE FROM field_images WHERE field_id IN (SELECT id FROM @f);
            DELETE FROM fields WHERE id IN (SELECT id FROM @f);
            DELETE FROM messages WHERE sender_id IN (SELECT id FROM @u) OR recipient_id IN (SELECT id FROM @u);
            DELETE FROM ownership_documents WHERE user_id IN (SELECT id FROM @u);
            DELETE FROM AspNetUserClaims WHERE UserId IN (SELECT id FROM @u);
            DELETE FROM AspNetUserLogins WHERE UserId IN (SELECT id FROM @u);
            DELETE FROM AspNetUserTokens WHERE UserId IN (SELECT id FROM @u);
            DELETE FROM AspNetUserRoles WHERE UserId IN (SELECT id FROM @u);
            UPDATE users SET reviewed_by = NULL WHERE reviewed_by IN (SELECT id FROM @u) AND id NOT IN (SELECT id FROM @u);
            DELETE FROM users WHERE id IN (SELECT id FROM @u);
            """;
        await db.Database.ExecuteSqlRawAsync(sql);
        db.ChangeTracker.Clear();
    }

    static FormFile Upload(string path)
    {
        var stream = new MemoryStream(File.ReadAllBytes(path));
        var type = Path.GetExtension(path).ToLowerInvariant() switch { ".png" => "image/png", ".webp" => "image/webp", _ => "image/jpeg" };
        return new FormFile(stream, 0, stream.Length, "Photo", Path.GetFileName(path)) { Headers = new HeaderDictionary(), ContentType = type };
    }

    static async Task Seed(KicksDbContext db, PlaygroundEnvironment env, FieldImageStore images)
    {
        var roles = await db.Roles.ToDictionaryAsync(r => r.Name!);
        var hasher = new PasswordHasher<User>();
        var logos = new TeamLogoStore(env, images);
        var avatarNumber = 1;

        if (!await db.Settings.AnyAsync())
        {
            db.Settings.Add(new() { Id = 1, Title = "Kicks Football", Description = "Book pitches, join open games and connect with your football community.", City = "Jordan", CommissionRate = 10, ListingFee = 0 });
        }
        foreach (var name in new[] { "Floodlights", "Parking", "Changing rooms", "Showers", "Seating", "Water" })
        {
            if (!await db.Amenities.AnyAsync(a => a.Name == name)) db.Amenities.Add(new() { Name = name });
        }
        await db.SaveChangesAsync();

        // ---------- Accounts ----------
        async Task<User> Account(string key, string name, string role, string city, int? reviewer = null)
        {
            var email = key + Domain;
            var user = new User
            {
                UserName = email, Email = email, NormalizedUserName = email.ToUpperInvariant(), NormalizedEmail = email.ToUpperInvariant(),
                FullName = name, City = city, Address = city, Status = "Active", RequestedRole = role == "admin" ? null : role,
                EmailConfirmed = true, LockoutEnabled = true, SecurityStamp = Guid.NewGuid().ToString(), ConcurrencyStamp = Guid.NewGuid().ToString(),
                CreatedAt = At(-60, 12), ReviewedBy = reviewer, ReviewedAt = reviewer == null ? null : At(-59, 12)
            };
            user.PasswordHash = hasher.HashPassword(user, Password);
            var avatar = Path.Combine(Assets, $"avatar-{avatarNumber++:000}.png");
            if (File.Exists(avatar))
            {
                var (bytes, ext) = await images.ValidateAsync(Upload(avatar));
                user.AvatarUrl = "/media/fields/" + await images.SaveAsync(bytes, ext);
            }
            db.Users.Add(user);
            await db.SaveChangesAsync();
            db.UserRoles.Add(new() { UserId = user.Id, RoleId = roles[role].Id });
            await db.SaveChangesAsync();
            return user;
        }

        var admin = await Account("admin", "أدمن KICKS", "admin", "Amman");
        var owner1 = await Account("owner1", "سامر الحداد", "owner", "Amman", admin.Id);
        var owner3 = await Account("owner3", "خالد المومني", "owner", "Irbid", admin.Id);

        // owner2 signed up as a field owner and waits for the admin to approve the account.
        var owner2 = await Account("owner2", "مراد الحوامدة", "owner", "Zarqa");
        owner2.Status = "Pending";
        db.UserRoles.RemoveRange(await db.UserRoles.Where(r => r.UserId == owner2.Id).ToListAsync());
        var pdf = await File.ReadAllBytesAsync(Path.Combine(Assets, "DEMO-ownership.pdf"));
        db.OwnershipDocuments.Add(new() { UserId = owner2.Id, FileName = "ownership-proof.pdf", MimeType = "application/pdf", ByteSize = pdf.Length, StorageUrl = await new OwnershipDocumentStore(env).SaveAsync(pdf), CreatedAt = At(-1, 12) });
        await db.SaveChangesAsync();

        string[] first = ["عمر", "أحمد", "يوسف", "ليث", "حمزة", "زيد", "سامي", "معتز", "علي", "أنس", "يزن", "عبدالله", "مالك", "قيس", "سيف", "محمد", "فارس", "مروان", "عدي", "هشام", "رائد", "إياد", "نور", "باسل", "طارق", "رامي", "بلال", "كريم", "حسام", "نادر"];
        string[] last = ["الزعبي", "الخطيب", "الرواشدة", "النسور", "العبادي", "الطراونة", "العموش", "الشوابكة", "القضاة", "العياصرة"];
        var players = new List<User>();
        for (var i = 0; i < 30; i++)
        {
            players.Add(await Account($"p{i + 1}", first[i] + " " + last[i % last.Length], "player", (i >= 5 && i < 10 || i >= 15 && i < 20) ? "Irbid" : "Amman", admin.Id));
        }
        User P(int number) => players[number - 1];

        // ---------- Verified venue names/pins, real gallery photos and selected illustrative covers ----------
        var amenities = await db.Amenities.OrderBy(a => a.Id).ToListAsync();
        // Names and pins are from the individually cited listings in venues/sources.json.
        // Covers marked illustrative are deliberately different from the real listing photos.
        var fieldSpecs = new (User Owner, string Name, string City, string Area, string Format, decimal Price, decimal Lat, decimal Lon, string Key, string? Cover)[]
        {
            (owner1, "ملاعب مرار | Marar Football Pitches", "Amman", "القويسمة — دوار الشرق الأوسط", "5v5", 20, 31.9216421322m, 35.9419946812m, "marar", null),
            (owner1, "ملاعب شمال عمان | North Amman Sports", "Amman", "شفا بدران — قرب مبنى البلدية", "6v6", 25, 32.0378553605m, 35.9110222738m, "north-amman", null),
            (owner1, "أكاديمية 6 يارد | 6 Yard", "Amman", "طريق المطار", "5v5", 25, 31.8364144256m, 35.8834085742m, "six-yard", "images/matchday-pitch.webp"),
            (owner3, "ملعب الميدان | Al Midan Field", "Irbid", "شارع عمّان", "5v5", 18, 32.5800233m, 35.8919339m, "midan", "home-refinement/kicks-evening-pitch.webp"),
            (owner3, "ملعب الكوفحي | Al Kofahi Field", "Irbid", "شارع القدس", "5v5", 20, 32.5624315m, 35.8297872m, "kofahi", "home-premium/closing-matchday-1600.jpg"),
            (owner3, "ملاعب الوطنية | Al Wataniya Fields", "Irbid", "طريق الحصن", "5v5", 22, 32.5103594m, 35.8762545m, "wataniya", "home-refinement/kicks-night-floodlights-v1.webp"),
        };
        var fields = new List<Field>();
        foreach (var (spec, index) in fieldSpecs.Select((s, i) => (s, i)))
        {
            var field = new Field
            {
                OwnerId = spec.Owner.Id, Name = spec.Name, City = spec.City, Area = spec.Area, Format = spec.Format, HourlyPrice = spec.Price,
                Rating = 0, LocationPrecision = "exact", CreatedAt = At(-50, 12),
                Latitude = spec.Lat, Longitude = spec.Lon,
                Description = $"{spec.Name} — {spec.Area}. " +
                    (spec.Cover is null ? "صور الملعب من دليله المنشور. Photos from the venue listing." :
                    "صورة الغلاف توضيحية؛ باقي الصور من دليل الملعب المنشور. Cover is illustrative; additional photos are from the venue listing.")
            };
            db.Fields.Add(field);
            await db.SaveChangesAsync();
            var photos = Directory.GetFiles(Path.Combine(Root, "tests", "Playground", "assets", "venues"), spec.Key + "-*.jpg").Order().ToList();
            if (spec.Key == "six-yard") photos = photos.Take(1).ToList(); // Keep a venue view, not the portrait of a child.
            if (spec.Key == "marar") photos.Reverse(); // Wider, higher-resolution photo first.
            if (spec.Cover != null) photos.Insert(0, Path.Combine(Root, "wwwroot", "assets", spec.Cover));
            foreach (var (photo, order) in photos.Select((p, i) => (p, i)))
            {
                var (bytes, ext) = await images.ValidateAsync(Upload(photo));
                db.FieldImages.Add(new() { FieldId = field.Id, SortOrder = order, StorageUrl = await images.SaveAsync(bytes, ext) });
            }
            foreach (var amenity in amenities.Where(a => a.Name == "Floodlights" || spec.Key == "north-amman" && new[] { "Changing rooms", "Showers", "Seating", "Water" }.Contains(a.Name))) db.FieldAmenities.Add(new() { FieldId = field.Id, AmenityId = amenity.Id });
            await db.SaveChangesAsync();
            fields.Add(field);
        }

        // ---------- Teams ----------
        string[] positions = ["Goalkeeper", "Defender", "Defender", "Midfielder", "Forward"];
        async Task<Team> Team(string name, string initials, string city, int[] members, int capacity, int logo)
        {
            var team = new Team
            {
                CaptainId = P(members[0]).Id, Name = name, Initials = initials, City = city, Area = "Local football community", Format = "5v5",
                Level = "Intermediate", Capacity = capacity, IsRecruiting = members.Length < capacity, UsualMatchday = "Friday evenings",
                Color = new[] { "navy", "teal", "gold", "forest", "clay" }[logo % 5], CreatedAt = At(-40, 12),
                Bio = "نجتمع على حب كرة القدم واللعب بروح الفريق. نبحث عن مباريات ودية وتحديات جديدة. A local football community built on teamwork and friendly competition."
            };
            team.BadgeUrl = "/media/teams/" + await logos.Save(Upload(Path.Combine(Assets, $"team-{logo:00}.png")));
            db.Teams.Add(team);
            await db.SaveChangesAsync();
            foreach (var (number, slot) in members.Select((n, i) => (n, i)))
            {
                db.TeamMembers.Add(new() { TeamId = team.Id, UserId = P(number).Id, Position = positions[slot % positions.Length], JoinedAt = At(-39, 12) });
            }
            await db.SaveChangesAsync();
            return team;
        }

        var falcons = await Team("Amman Falcons", "AF", "Amman", [1, 2, 3, 4, 5], 5, 1);
        var lions = await Team("Irbid Lions", "IL", "Irbid", [6, 7, 8, 9, 10], 5, 2);
        var stars = await Team("Zarqa Stars", "ZS", "Amman", [11, 12, 13, 14, 15], 5, 3);
        var eagles = await Team("Jerash Eagles", "JE", "Irbid", [16, 17, 18, 19, 20], 5, 4);
        var rookies = await Team("Salt Rovers", "SR", "Amman", [21, 22, 26, 27], 5, 5);
        db.TeamRecruitingPositions.Add(new() { TeamId = rookies.Id, Position = "Forward" });
        var fullTeams = new List<Team> { falcons, lions, stars, eagles };

        // p23 asked for the last place; p24, p25 and p28-p30 have no team.
        db.TeamRequests.Add(new() { TeamId = rookies.Id, UserId = P(23).Id, Position = "Forward", Message = "مهاجم، متاح للمباريات المسائية وبنهاية الأسبوع.", CreatedAt = Now.AddHours(-5) });
        await db.SaveChangesAsync();

        // ---------- Scenario booking history and upcoming bookings (no actual money moved) ----------
        for (var i = 0; i < 24; i++)
        {
            var field = fields[i % fields.Count];
            var start = At(-54 + i * 2, 17 + i % 4);
            var booking = new Booking { FieldId = field.Id, OwnerId = field.OwnerId, UserId = P(1 + i % 10).Id, StartsAt = start, DurationMinutes = 60, Price = field.HourlyPrice, Status = "Completed", CreatedAt = start.AddDays(-3) };
            booking.CommissionRate = 10;
            booking.Commission = decimal.Round(booking.Price * 0.10m, 2);
            booking.OwnerNet = booking.Price - booking.Commission;
            db.Bookings.Add(booking);
            await db.SaveChangesAsync();
            db.Payments.Add(new() { PayerId = booking.UserId, PlatformAdminId = admin.Id, OwnerId = booking.OwnerId, BookingId = booking.Id, Amount = booking.Price, CommissionRate = booking.CommissionRate, Commission = booking.Commission, OwnerNet = booking.OwnerNet, Status = "Paid (demo)", IsDemo = true, CreatedAt = booking.CreatedAt.AddHours(1) });
        }
        for (var i = 0; i < 4; i++)
        {
            var field = fields[i % 2 == 0 ? 0 : 5]; // Avoid the running cup reservation on Al Midan.
            var commission = decimal.Round(field.HourlyPrice * 0.10m, 2);
            db.Bookings.Add(new() { FieldId = field.Id, OwnerId = field.OwnerId, UserId = P(2 + i).Id, StartsAt = At(2 + i, 20), DurationMinutes = 60, Price = field.HourlyPrice, CommissionRate = 10, Commission = commission, OwnerNet = field.HourlyPrice - commission, Status = "Confirmed", CreatedAt = Now.AddDays(-1) });
        }
        await db.SaveChangesAsync();

        // ---------- Open games ----------
        async Task Game(Field field, string title, int day, int hour, int capacity, int joined, decimal fee, string level)
        {
            var game = new OpenGame { FieldId = field.Id, OrganizerId = field.OwnerId, Title = title, StartsAt = At(day, hour), DurationMinutes = 60, Capacity = capacity, Level = level, PlayerFee = fee, Status = "Scheduled", CreatedAt = Now.AddDays(-2) };
            db.OpenGames.Add(game);
            await db.SaveChangesAsync();
            for (var n = 0; n < joined; n++)
            {
                var player = players[n]; // p23-p25 always remain available to try joining by hand.
                var seat = new GameParticipant { GameId = game.Id, UserId = player.Id, Position = positions[n % positions.Length], Status = "Joined", CreatedAt = game.CreatedAt.AddHours(1) };
                db.GameParticipants.Add(seat);
                await db.SaveChangesAsync();
                if (fee > 0)
                {
                    // Paid with the local CliQ simulation: the same records a real simulated payment leaves.
                    var payment = new GatewayPayment { PayerId = player.Id, GameParticipantId = seat.Id, AmountJod = fee, UsdPerJod = 1.4m, AmountUsdCents = (long)(fee * 140), Status = "Cancelled", CreatedAt = seat.CreatedAt, HoldExpiresAt = seat.CreatedAt.AddMinutes(30) };
                    db.GatewayPayments.Add(payment);
                    db.CliqDemoPayments.Add(new() { PaymentId = payment.Id, MessageId = "KICKS-CLIQ-DEMO-SCENARIO-" + Guid.NewGuid().ToString("N"), Status = "SimulatedPaid", Attempts = 1, CreatedAt = seat.CreatedAt, UpdatedAt = seat.CreatedAt.AddMinutes(2) });
                    await db.SaveChangesAsync();
                }
            }
        }
        await Game(fields[1], "لمة شمال عمّان — ضايل لاعب", 4, 19, 12, 11, 0, "All levels");
        await Game(fields[4], "تحدي إربد المسائي — ضايل لاعبين", 3, 18, 10, 8, 0, "Casual");
        await Game(fields[0], "سهرة مرار — ضايل لاعبين", 5, 21, 10, 8, 3, "Intermediate");
        await Game(fields[3], "لمة الميدان — ضايل لاعب", 6, 19, 10, 9, 0, "All levels");

        // ---------- Challenges ----------
        db.Challenges.Add(new() { HostTeamId = lions.Id, PostedBy = lions.CaptainId, City = "Irbid", Format = "5v5", Level = "Intermediate", StartsAt = At(7, 18), DurationMinutes = 60, PaymentMode = "Legacy full", CostAgreement = "Host team pays", Status = "Open", Note = "تحدي مفتوح — مين جاهز؟", CreatedAt = Now.AddDays(-1) });
        var withRequest = new Challenge { HostTeamId = stars.Id, PostedBy = stars.CaptainId, City = "Amman", Format = "5v5", Level = "Intermediate", StartsAt = At(9, 19), DurationMinutes = 60, PaymentMode = "Legacy full", CostAgreement = "Host team pays", Status = "Open", Note = "ودية الأسبوع الجاي.", CreatedAt = Now.AddDays(-2) };
        db.Challenges.Add(withRequest);
        await db.SaveChangesAsync();
        db.ChallengeRequests.Add(new() { ChallengeId = withRequest.Id, TeamId = eagles.Id, Status = "Pending", Note = "جاهزين بالموعد.", CreatedAt = Now.AddHours(-6) });
        await db.SaveChangesAsync();

        // ---------- Tournaments ----------
        async Task<(Tournament Cup, List<TournamentRegistration> Entries)> Cup(string name, Field field, int startDay, int durationDays, Team[] teams, int opensDay, int closesDay)
        {
            var cup = new Tournament
            {
                CreatedBy = field.OwnerId, FieldId = field.Id, Name = name, Description = "أربع فرق، منافسة بروح رياضية، وبطل واحد. Four teams, fair play and one champion.",
                StartsAt = At(startDay, 13), DurationMinutes = durationDays * 1440 + 600, RegistrationOpensAt = At(opensDay, 12), RegistrationClosesAt = At(closesDay, 12),
                MatchDurationMinutes = 60, CreationKey = Guid.NewGuid(), Capacity = 4, EntryFee = 0, Prize = "كأس البطولة", System = "Single elimination",
                Level = "All levels", Status = "Scheduled", CreatedAt = At(opensDay - 1, 12)
            };
            db.Tournaments.Add(cup);
            await db.SaveChangesAsync();
            var entries = new List<TournamentRegistration>();
            foreach (var team in teams)
            {
                var captain = await db.Users.SingleAsync(u => u.Id == team.CaptainId);
                var entry = new TournamentRegistration { TournamentId = cup.Id, TeamId = team.Id, CaptainId = captain.Id, TeamNameSnapshot = team.Name, CaptainNameSnapshot = captain.FullName, EmailSnapshot = captain.Email!, Status = "Registered", CreatedAt = cup.RegistrationOpensAt!.Value.AddHours(2) };
                db.TournamentRegistrations.Add(entry);
                await db.SaveChangesAsync();
                foreach (var member in await db.TeamMembers.Where(m => m.TeamId == team.Id).ToListAsync())
                {
                    var name2 = await db.Users.Where(u => u.Id == member.UserId).Select(u => u.FullName).SingleAsync();
                    db.RegistrationPlayers.Add(new() { RegistrationId = entry.Id, UserId = member.UserId, NameSnapshot = name2, Position = member.Position });
                }
                await db.SaveChangesAsync();
                entries.Add(entry);
            }
            return (cup, entries);
        }

        // Draws a 4-team bracket: two semi-finals, then the final.
        async Task Bracket(Tournament cup, List<TournamentRegistration> entries, int day, bool finished)
        {
            cup.DrawStartedAt = At(day - 1, 10);
            foreach (var (entry, seed) in entries.Select((e, i) => (e, i))) db.TournamentDrawEntries.Add(new() { RegistrationId = entry.Id, TournamentId = cup.Id, SeedPosition = seed + 1 });
            await db.SaveChangesAsync();

            var semis = new List<TournamentMatche>();
            for (var n = 0; n < 2; n++)
            {
                var start = At(day, 17 + n * 2);
                var semi = new TournamentMatche { TournamentId = cup.Id, RoundNumber = 1, MatchNumber = n + 1, Status = finished ? "Completed" : "Scheduled", StartsAt = start, DurationMinutes = 60 };
                if (finished)
                {
                    semi.HomeScore = 3; semi.AwayScore = 1; semi.WinnerRegistrationId = entries[n * 2].Id; semi.UpdatedBy = cup.CreatedBy; semi.UpdatedAt = start.AddHours(1);
                }
                db.TournamentMatches.Add(semi);
                await db.SaveChangesAsync();
                db.TournamentMatchSlots.AddRange(
                    new TournamentMatchSlot { MatchId = semi.Id, TournamentId = cup.Id, SlotNumber = 1, RegistrationId = entries[n * 2].Id },
                    new TournamentMatchSlot { MatchId = semi.Id, TournamentId = cup.Id, SlotNumber = 2, RegistrationId = entries[n * 2 + 1].Id });
                semis.Add(semi);
            }
            await db.SaveChangesAsync();

            var finalStart = At(day + 1, 20);
            var final = new TournamentMatche { TournamentId = cup.Id, RoundNumber = 2, MatchNumber = 1, Status = finished ? "Completed" : "Draft" };
            if (finished)
            {
                final.StartsAt = finalStart; final.DurationMinutes = 60; final.HomeScore = 2; final.AwayScore = 2; final.HomePenalties = 5; final.AwayPenalties = 4;
                final.WinnerRegistrationId = entries[0].Id; final.UpdatedBy = cup.CreatedBy; final.UpdatedAt = finalStart.AddHours(1);
            }
            db.TournamentMatches.Add(final);
            await db.SaveChangesAsync();
            db.TournamentMatchSlots.AddRange(
                new TournamentMatchSlot { MatchId = final.Id, TournamentId = cup.Id, SlotNumber = 1, RegistrationId = finished ? entries[0].Id : null, SourceMatchId = semis[0].Id },
                new TournamentMatchSlot { MatchId = final.Id, TournamentId = cup.Id, SlotNumber = 2, RegistrationId = finished ? entries[2].Id : null, SourceMatchId = semis[1].Id });
            await db.SaveChangesAsync();
        }

        // Registration open: 3 of 4 teams are in; Amman Falcons (p1) registers by hand, then owner1 runs the draw.
        await Cup("كأس عمّان", fields[0], 12, 1, [lions, stars, eagles], -3, 10);

        // Running: the semi-finals were played yesterday; owner3 enters the results and the final.
        var running = await Cup("كأس إربد", fields[3], -1, 6, fullTeams.ToArray(), -15, -3);
        await Bracket(running.Cup, running.Entries, -1, finished: false);

        // Finished: Amman Falcons are champions.
        var done = await Cup("كأس الشمال", fields[4], -12, 1, fullTeams.ToArray(), -30, -14);
        await Bracket(done.Cup, done.Entries, -12, finished: true);

        // Real conversation samples only: automatic notices belong in notifications.
        db.Messages.AddRange(
            new Message { SenderId = P(1).Id, RecipientId = P(6).Id, Body = "مرحبا زيد، مناسب نلعب ودية الأسبوع الجاي؟", CreatedAt = Now.AddHours(-3) },
            new Message { SenderId = P(6).Id, RecipientId = P(1).Id, Body = "أهلين عمر، أكيد! ابعث طلب التحدي وبنرتب الموعد.", CreatedAt = Now.AddHours(-2) });
        var notices = new KicksMvc.Services.NotificationService(db, P(23).Id);
        notices.Notify([P(21).Id], "team.request", new { name = rookies.Name, player = P(23).FullName }, $"/Pages/Teams/team-details.html?id={rookies.Id}");
        await new KicksMvc.Services.NotificationService(db, owner2.Id).Admins("account.pending", new { name = owner2.FullName }, "users");
        await db.SaveChangesAsync();
    }

    static async Task PrintSummary(KicksDbContext db)
    {
        var mine = db.Users.Where(u => u.Email!.EndsWith(Domain));
        Console.WriteLine($"Playground ready on '{Database}'. Password for every account: {Password}");
        Console.WriteLine($"  accounts {await mine.CountAsync()}, fields {await db.Fields.CountAsync(f => f.Owner.Email!.EndsWith(Domain))}, photos {await db.FieldImages.CountAsync(i => i.Field.Owner.Email!.EndsWith(Domain))}");
        Console.WriteLine($"  teams {await db.Teams.CountAsync(t => t.Captain.Email!.EndsWith(Domain))}, open games {await db.OpenGames.CountAsync(g => g.Field.Owner.Email!.EndsWith(Domain))}, challenges {await db.Challenges.CountAsync(c => c.HostTeam.Captain.Email!.EndsWith(Domain))}, tournaments {await db.Tournaments.CountAsync(t => t.Field.Owner.Email!.EndsWith(Domain))}, bookings {await db.Bookings.CountAsync(b => b.Field.Owner.Email!.EndsWith(Domain))}");
    }
}
