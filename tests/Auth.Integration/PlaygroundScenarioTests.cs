using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

// Consumes the prepared scenario on a dedicated disposable preview copy, then reseed that copy.
static class PlaygroundScenarioTests
{
    static int checks;
    static void Check(bool ok, string label)
    {
        if (!ok) throw new Exception("Scenario cycle failed: " + label);
        checks++;
        Console.WriteLine("PASS scenario: " + label);
    }
    static async Task<JsonElement> Read(HttpClient c, string url)
    {
        using var r = await c.GetAsync(url);
        if (!r.IsSuccessStatusCode) throw new Exception($"GET {url}: {(int)r.StatusCode}");
        return JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();
    }
    static async Task<HttpResponseMessage> Post(HttpClient c, string url, Dictionary<string,string>? data = null)
    {
        data ??= [];
        var html = await c.GetStringAsync("/");
        var state = Regex.Match(html, "<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>", RegexOptions.Singleline).Groups[1].Value;
        data["__RequestVerificationToken"] = JsonDocument.Parse(state).RootElement.GetProperty("token").GetString()!;
        return await c.PostAsync(url, new FormUrlEncodedContent(data));
    }
    static string V(JsonElement element) => element.GetProperty("version").GetString()!;
    public static async Task Run()
    {
        var target = new SqlConnectionStringBuilder(TestDatabase.ConnectionString).InitialCatalog;
        if (!Regex.IsMatch(target, @"^Kicks_BookingTest_20261218_[a-f0-9]{8}$"))
            throw new InvalidOperationException("This consumes scenario fixtures: use only the dedicated December 18 preview copy.");
        using var factory = new AuthFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KicksDbContext>();
        Check(await db.Users.CountAsync(u => u.Email!.EndsWith("@kicks.example")) == 32, "prepared scenario accounts");
        using var captain = factory.NewClient(); using var owner = factory.NewClient();
        using var opponent = factory.NewClient(); using var player = factory.NewClient();
        using var admin = factory.NewClient(); using var last = factory.NewClient(); using var creator = factory.NewClient();
        foreach (var (client, email) in new[] { (captain,"captin1"), (owner,"owner2"), (opponent,"captin2"), (player,"p5"), (admin,"admin"), (last,"captin3"), (creator,"p26") })
        {
            using var login = await Post(client, "/auth/login", new() { ["Email"] = email+"@kicks.example", ["Password"] = "Kicks123" });
            Check(login.StatusCode == HttpStatusCode.Redirect, email+" signs in");
        }
        var extra = await db.Teams.Include(t => t.Members).Where(t => t.Captain.Email == "captin5@kicks.example" || t.Captain.Email == "captin6@kicks.example").ToListAsync();
        Check(extra.Count == 2 && extra.All(t => t.Members.Count == 4 && t.Capacity == 5 && t.IsRecruiting), "two additional squads each have one place");
        foreach (var extraTeam in extra)
        {
            using var badge = await player.GetAsync(extraTeam.BadgeUrl);
            Check(badge.IsSuccessStatusCode, extraTeam.Name + " badge served");
        }
        Check(await db.OpenGames.CountAsync() == 6 && await db.OpenGames.AllAsync(g => g.PlayerFee > 0), "six paid games");
        Check(await db.Challenges.CountAsync(c => c.FieldId != null && c.Status == "Open") == 2, "two priced open challenges");
        var liveCup = await db.Tournaments.SingleAsync(t => t.Name == "كأس الشمال");
        var liveDetail = await Read(owner, $"/api/tournaments/{liveCup.Id}");
        Check(liveDetail.GetProperty("canManage").GetBoolean() && liveDetail.GetProperty("matches").GetArrayLength() == 3, "Irbid owner manages the live bracket");
        Check(await db.TournamentMatches.AnyAsync(m => m.TournamentId == liveCup.Id && m.RoundNumber == 2 && m.Status == "Draft" && m.InputSlots.Count(s => s.RegistrationId != null) == 2), "finalists ready");
        Check(!await db.Bookings.AnyAsync(b => db.GameParticipants.Any(p => p.UserId == b.UserId && p.Game.StartsAt < b.EndsAt && b.StartsAt < p.Game.EndsAt)), "no player booked during an open game");
        Check(!await db.Bookings.AnyAsync(b => db.Bookings.Any(a => a.Id < b.Id && (a.FieldId == b.FieldId || a.UserId == b.UserId) && b.StartsAt < a.EndsAt && a.StartsAt < b.EndsAt)), "no double bookings");
        Check(await db.Bookings.CountAsync(b => b.Status == "Confirmed" && b.Owner.Email == "owner2@kicks.example") == 13, "upcoming Irbid bookings");
        var completedCup = await db.Tournaments.SingleAsync(t => t.Name == "كأس الوفاء");
        Check((await Read(player, $"/api/tournaments/{completedCup.Id}")).GetProperty("champion").ValueKind == JsonValueKind.Object, "completed cup exposes champion");
        Check(await db.TournamentMatches.CountAsync(m => m.TournamentId == completedCup.Id && m.Status == "Completed") == 3, "finished cup has semifinals and final");
        foreach (var route in new[] { "/", "/fields", "/open-games", "/teams", "/challenges", "/tournaments", "/about", "/contact", "/world-football" })
        {
            using var page = await player.GetAsync(route);
            Check(page.IsSuccessStatusCode, route+" renders");
        }
        foreach (var (client,role) in new[] {(player,"player"),(owner,"owner"),(admin,"admin")})
        {
            using var page = await client.GetAsync("/dashboard/"+role);
            Check(page.IsSuccessStatusCode, role+" dashboard");
            using var bell = await client.GetAsync("/notifications");
            Check(bell.IsSuccessStatusCode, role+" notifications");
        }
        var venues = await Read(player, "/api/fields");
        Check(venues.GetProperty("total").GetInt32() == 7, "seven venues");
        foreach (var f in venues.GetProperty("items").EnumerateArray())
            foreach (var image in f.GetProperty("images").EnumerateArray())
            {
                using var photo = await player.GetAsync(image.GetString());
                Check(photo.IsSuccessStatusCode, "venue photograph served");
            }
        async Task<JsonElement> Send(HttpClient c, string url, Dictionary<string,string>? data = null)
        {
            using var r = await Post(c,url,data);
            var body = await r.Content.ReadAsStringAsync();
            Check(r.IsSuccessStatusCode, url+" succeeds "+(r.IsSuccessStatusCode?"":body));
            return string.IsNullOrWhiteSpace(body) ? default : JsonDocument.Parse(body).RootElement.Clone();
        }
        async Task Pay(HttpClient c, JsonElement created)
        {
            var url = created.GetProperty("paymentUrl").GetString()!;
            Check(url.StartsWith("/payments/"),"payment hold returned");
            if (!Guid.TryParse(url.Split('/')[2], out var id)) { using var jump = await c.GetAsync(url); id = Guid.Parse(jump.Headers.Location!.ToString().Split('/').Last()); }
            using var start = await Post(c,$"/payments/{id}/cliq");
            Check(start.StatusCode == HttpStatusCode.Redirect,"start payment");
            var state = await Read(c,$"/api/payments/cliq/{id}");
            using var paid = await Post(c,$"/payments/cliq/{id}/outcome",new() {["Outcome"]="success",["ExpectedAttempt"]=state.GetProperty("attempts").GetInt32().ToString()});
            Check(paid.StatusCode == HttpStatusCode.Redirect,"payment accepted");
        }
        var field = await db.Fields.SingleAsync(f => f.Name.Contains("Al Midan"));
        var day = DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).DateTime).AddDays(2);
        var quote = await Read(player,$"/bookings/quote?FieldId={field.Id}&Date={day:yyyy-MM-dd}&Hour=15&DurationMinutes=60");
        var booking = await Send(player,"/bookings",new() { ["QuoteToken"]=quote.GetProperty("quoteToken").GetString()! });
        await Pay(player,booking);
        Check(await db.Bookings.AnyAsync(b => b.FieldId==field.Id && b.Status=="Confirmed" && db.Users.Any(u=>u.Id==b.UserId && u.Email=="p5@kicks.example")),"paid booking confirmed");
        var bookingId = booking.GetProperty("booking").GetProperty("id").GetInt32();
        var paidDetails=await Read(player,$"/bookings/{bookingId}");
        Check(paidDetails.GetProperty("requiresNoRefundConfirmation").GetBoolean(),"paid player is warned before cancelling");
        using(var unconfirmed=await Post(player,$"/bookings/{bookingId}/cancel",new(){["Version"]=V(paidDetails)}))
            Check(unconfirmed.StatusCode==HttpStatusCode.Conflict,"paid cancellation requires explicit consent");
        await Send(player,$"/bookings/{bookingId}/cancel",new(){["Version"]=V(paidDetails),["AcceptNoRefund"]="true"});
        Check(await db.Bookings.AnyAsync(b=>b.Id==bookingId && b.Status=="Cancelled" && b.CancelledBy==b.UserId),"player cancellation recorded");
        Check(!await db.GatewayPayments.AnyAsync(p=>p.BookingId==bookingId && p.FinancialReview),"no player cancellation refund review");

        // Exercise the Paid branch separately from CliQ, which records success on a companion row.
        foreach (var byOwner in new[]{false,true})
        {
            var quote2 = await Read(player,$"/bookings/quote?FieldId={field.Id}&Date={day:yyyy-MM-dd}&Hour=15&DurationMinutes=60");
            var reserved=await Send(player,"/bookings",new(){["QuoteToken"]=quote2.GetProperty("quoteToken").GetString()!});
            var bid=reserved.GetProperty("booking").GetProperty("id").GetInt32();
            await db.GatewayPayments.Where(p=>p.BookingId==bid).ExecuteUpdateAsync(s=>s.SetProperty(p=>p.Status,"Paid").SetProperty(p=>p.PaidAt,DateTimeOffset.UtcNow));
            await db.Bookings.Where(b=>b.Id==bid).ExecuteUpdateAsync(s=>s.SetProperty(b=>b.Status,"Confirmed"));
            var who=byOwner?owner:player;
            var row=await Read(who,$"/bookings/{bid}");
            Check(row.GetProperty("requiresNoRefundConfirmation").GetBoolean()!=byOwner,"warning depends on cancelling role");
            await Send(who,$"/bookings/{bid}/cancel",new(){["Version"]=V(row),["AcceptNoRefund"]="true"});
            Check(await db.GatewayPayments.AnyAsync(p=>p.BookingId==bid&&p.Status=="Paid"&&p.FinancialReview==byOwner),"only owner cancellation sends paid booking for review");
        }
        var game = await db.OpenGames.SingleAsync(g=>g.Title=="خماسيات الوطنية");
        var first = await Send(player,$"/games/{game.Id}/join",new(){["Position"]="Forward"});
        Check(!first.TryGetProperty("paymentUrl",out var early)||early.ValueKind==JsonValueKind.Null,"no payment before capacity");
        Check(!await db.GatewayPayments.AnyAsync(p=>p.GameParticipant!.GameId==game.Id),"no game charges while waiting");
        Check((await Read(player,$"/api/games/{game.Id}")).GetProperty("waitingForRoster").GetBoolean(),"waiting state");
        var final = await Send(last,$"/games/{game.Id}/join",new(){["Position"]="Defender"});
        var round = await db.GatewayPayments.AsNoTracking().Where(p=>p.GameParticipant!.GameId==game.Id).ToListAsync();
        Check(round.Count==10 && round.All(p=>p.HoldExpiresAt-p.CreatedAt==TimeSpan.FromMinutes(30)),"ten seats get 30 minutes");
        var notices=await db.Notifications.Where(n=>n.Type=="game.payment").ToListAsync();
        Check(notices.Count==10&&round.All(p=>notices.Any(n=>n.UserId==p.PayerId&&n.Link=="/payments/"+p.Id)),"each player including last receives their own link");
        await Send(last,$"/games/{game.Id}/join",new(){["Position"]="Defender"});
        Check(await db.Notifications.CountAsync(n=>n.Type=="game.payment")==10,"no duplicate invitations");
        var seat = await Read(player,$"/api/games/{game.Id}");
        Check(seat.GetProperty("count").GetInt32()==10 && seat.GetProperty("paymentPending").GetBoolean(),"full pending roster");
        await Pay(player,seat);
        var expiredId=Guid.Parse(final.GetProperty("paymentUrl").GetString()!.Split('/').Last());
        var past=DateTimeOffset.UtcNow.AddMinutes(-1);
        await db.GatewayPayments.Where(p=>p.Id==expiredId).ExecuteUpdateAsync(s=>s.SetProperty(p=>p.CreatedAt,past.AddMinutes(-30)).SetProperty(p=>p.HoldExpiresAt,past));
        using(var sweep=factory.Services.CreateScope())
            await sweep.ServiceProvider.GetRequiredService<KicksMvc.Services.Payments.StripePaymentService>().Sweep();
        Check(await db.GatewayPayments.AnyAsync(p=>p.Id==expiredId&&p.Status=="Expired"&&p.GameParticipant!.Status=="Left"),"unpaid player released");
        Check((await Read(last,$"/api/games/{game.Id}")).GetProperty("availablePlaces").GetInt32()==1,"seat reopens");
        await Send(last,$"/games/{game.Id}/join",new(){["Position"]="Defender"});
        Check(await db.Notifications.CountAsync(n=>n.Type=="game.payment")==11,"only replacement receives a new payment request");
        Check(await db.GameParticipants.AnyAsync(p=>p.GameId==game.Id && p.Status=="Joined" && p.User.Email=="p5@kicks.example"),"paid game seat confirmed");
        var team = await db.Teams.Include(t=>t.Captain).SingleAsync(t=>t.Captain.Email=="captin1@kicks.example");
        await Send(player,$"/teams/{team.Id}/join",new(){["Position"]="Forward",["Message"]="متاح للمباريات المسائية"});
        var detail = await Read(captain,$"/api/teams/{team.Id}");
        var request = detail.GetProperty("requests").EnumerateArray().Single(r=>r.GetProperty("status").GetString()=="Pending");
        await Send(captain,$"/teams/{team.Id}/requests/{request.GetProperty("id").GetInt32()}/accept",new(){["Version"]=V(request)});
        Check(await db.TeamMembers.CountAsync(m=>m.TeamId==team.Id)==5,"captain approves final teammate");
        var cup = await db.Tournaments.SingleAsync(t => t.Name == "كأس إربد");
        var entry = await Send(captain,$"/tournaments/{cup.Id}/register");
        await Pay(captain,entry);
        Check(await db.TournamentRegistrations.CountAsync(r=>r.TournamentId==cup.Id && r.Status=="Registered")==4,"four paid teams ready");
        detail=await Read(owner,$"/api/tournaments/{cup.Id}");
        await Send(owner,$"/tournaments/{cup.Id}/draw",new(){["Version"]=V(detail)});
        Check(await db.TournamentMatches.CountAsync(m=>m.TournamentId==cup.Id)==3,"owner creates bracket");
        var challenge = await Send(captain,"/challenges",new(){["FieldId"]=field.Id.ToString(),["Date"]=day.AddDays(5).ToString("yyyy-MM-dd"),["Hour"]="18",["DurationMinutes"]="60",["Note"]="مباراة ودية مسائية"});
        var cid=challenge.GetProperty("id").GetInt32();
        await Send(opponent,$"/challenges/{cid}/apply",new(){["Note"]="جاهزون للموعد"});
        Check(await db.ChallengeRequests.AnyAsync(r=>r.ChallengeId==cid && r.Status=="Pending"),"second captain applies");
        using(var zero = await Post(owner,"/games/quote",new(){["FieldId"]=field.Id.ToString(),["Date"]=day.AddDays(6).ToString("yyyy-MM-dd"),["Hour"]="16",["DurationMinutes"]="60",["Title"]="مسائية مرار",["Capacity"]="10",["PlayerFee"]="0"}))
            Check(zero.StatusCode==HttpStatusCode.BadRequest,"free game creation refused");
        using(var noPitch = await Post(captain,"/challenges",new(){["Date"]=day.AddDays(6).ToString("yyyy-MM-dd"),["Hour"]="17",["DurationMinutes"]="60"}))
            Check(noPitch.StatusCode==HttpStatusCode.BadRequest,"challenge requires priced pitch");
        await Send(player,$"/games/{game.Id}/leave");
        Check(!await db.GatewayPayments.AnyAsync(p=>p.GameParticipantId!=null&&p.FinancialReview),"no refund review on leave");
        using(var refund=await Post(admin,$"/payments/{expiredId}/refund"))
            Check(!refund.IsSuccessStatusCode && (await refund.Content.ReadAsStringAsync()).Contains("non-refundable"),"game refund endpoint blocked");
        var ownerGame=await Read(owner,$"/api/games/{game.Id}");
        await Send(owner,$"/games/{game.Id}/cancel",new(){["Version"]=V(ownerGame)});
        Check(!await db.GatewayPayments.AnyAsync(p=>p.GameParticipantId!=null && (p.FinancialReview || p.Status=="Pending")),"cancellation closes pending payments without refund reviews");
        foreach (var title in new[] { "ليلة الميدان", "قمة الكوفحي" })
        {
            var match = await db.OpenGames.SingleAsync(g => g.Title == title && g.Field.Owner.Email == "owner2@kicks.example");
            Check(await db.CliqDemoPayments.CountAsync(c => c.Payment.GameParticipant!.GameId == match.Id && c.Status == "SimulatedPaid") == 9, "nine paid seats");
            var before = await db.Notifications.CountAsync(n => n.Type == "game.payment");
            var join = await Send(player, $"/games/{match.Id}/join", new(){["Position"]="Forward"});
            var link = join.GetProperty("paymentUrl").GetString();
            Check(await db.Notifications.CountAsync(n => n.Type == "game.payment") == before + 1 &&
                await db.Notifications.AnyAsync(n => n.Link == link && n.UserId == db.Users.Single(u => u.Email == "p5@kicks.example").Id), "only last player asked to pay");
            await Pay(player, join);
            var full = await Read(owner, $"/api/games/{match.Id}");
            Check(full.GetProperty("count").GetInt32() == 10 && full.GetProperty("status").GetString() == "Full", "Irbid owner sees full match");
            Check(await db.CliqDemoPayments.CountAsync(c => c.Payment.GameParticipant!.GameId == match.Id && c.Status == "SimulatedPaid") == 10, "all ten payments confirmed");
        }
        Check(!await db.Notifications.AnyAsync(n=>n.Type=="game.spots"),"no early recruitment notices");
        var advert = await db.OpenGames.SingleAsync(g=>g.Title=="لقاء إربد المسائي");
        var near = DateTimeOffset.UtcNow.AddHours(4).ToOffset(TimeSpan.FromHours(3));
        advert.StartsAt = new DateTimeOffset(near.Year,near.Month,near.Day,near.Hour,0,0,near.Offset);
        await db.SaveChangesAsync();
        for(int i=0;i<2;i++){
            using var job=factory.Services.CreateScope();
            await job.ServiceProvider.GetRequiredService<KicksMvc.Services.Activities.OpenGameService>().Recruit();
        }
        var spots=await db.Notifications.Where(n=>n.Type=="game.spots").ToListAsync();
        Check(spots.Count==28 && spots.Select(n=>n.UserId).Distinct().Count()==28 && spots.All(n=>n.Link.Contains($"id={advert.Id}#reserve") && JsonDocument.Parse(n.Data).RootElement.GetProperty("missing").GetInt32()==1),"one accurate broadcast per player");
        // Free an existing fixture player for the new-team workflow.
        await db.TeamMembers.Where(m=>m.User.Email=="p26@kicks.example").ExecuteDeleteAsync();
        var createdTeam=await Send(creator,"/teams",new(){["Name"]="Amman Phoenix",["City"]="Amman",["Capacity"]="5",["Initials"]="AP"});
        var tid=createdTeam.GetProperty("id").GetInt32();
        Check(await db.Notifications.AnyAsync(n=>n.Type=="team.review"&&db.Users.Any(u=>u.Id==n.UserId&&u.Email=="admin@kicks.example")),"admin notified");
        Check((await Read(creator,$"/api/teams/{tid}")).GetProperty("pendingApproval").GetBoolean(),"creator sees pending team");
        using(var hidden=await player.GetAsync($"/api/teams/{tid}"))Check(hidden.StatusCode==HttpStatusCode.NotFound,"unapproved team hidden");
        using(var blocked=await Post(creator,$"/teams/{tid}/approve"))Check(!blocked.IsSuccessStatusCode && !await db.Teams.AnyAsync(t=>t.Id==tid),"captain cannot approve");
        var overview=await admin.GetStringAsync("/dashboard/overview");
        Check(overview.Contains("Amman Phoenix"),"admin approval queue");
        for(int i=0;i<2;i++){using var approved=await Post(admin,$"/teams/{tid}/approve");Check(approved.StatusCode==HttpStatusCode.Redirect,"admin approval succeeds");}
        Check(!(await Read(player,$"/api/teams/{tid}")).GetProperty("pendingApproval").GetBoolean(),"approved team published");
        Check(await db.Notifications.CountAsync(n=>n.Type=="team.approved")==1,"single captain notification");
        Console.WriteLine($"Completed {checks} prepared-scenario HTTP assertions. Reseed this disposable copy before use.");
    }
}
