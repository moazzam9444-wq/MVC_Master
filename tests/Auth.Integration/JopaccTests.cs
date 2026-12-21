using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Payments;
using KicksMvc.Services.Tournaments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

// JoPACC CliQ payments against a fake JoPACC, so every answer (refusal, timeout, wrong amount) can be tested.
// The live sandbox is checked separately by hand; these tests never call it.
static class JopaccTests
{
    public static async Task Run()
    {
        if (!TestDatabase.IsPaymentFixture) throw new Exception("Use the separate payment regression database.");
        Environment.SetEnvironmentVariable("CliqDemo__Enabled", "true");
        Environment.SetEnvironmentVariable("JoPacc__Enabled", "true");
        var fake = new FakeJopacc();
        using var baseFactory = new AuthFactory();
        using var factory = baseFactory.WithWebHostBuilder(b => b.ConfigureTestServices(s =>
            s.AddHttpClient<JopaccClient>().ConfigurePrimaryHttpMessageHandler(() => fake)));
        using var scope = factory.Services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<KicksDbContext>();
        var booking = sp.GetRequiredService<BookingService>();
        var games = sp.GetRequiredService<OpenGameService>();
        var tournaments = sp.GetRequiredService<TournamentService>();
        var challenges = sp.GetRequiredService<ChallengeService>();
        var stripe = sp.GetRequiredService<StripePaymentService>();
        var cliq = sp.GetRequiredService<CliqDemoPaymentService>();
        var selection = sp.GetRequiredService<PaymentSelectionService>();
        var jopacc = sp.GetRequiredService<JopaccPaymentService>();

        var teams = await db.Teams.AsNoTracking().Where(t => t.Format == "5v5" && t.Captain.Status == "Active").OrderBy(t => t.Id).Take(2).ToListAsync();
        var host = teams[0];
        var other = teams[1];
        var payer = host.CaptainId;
        var owner = await db.Fields.Select(f => f.OwnerId).FirstAsync();
        var field = new Field { OwnerId = owner, Name = "JoPACC payment regression", City = "Irbid", Area = "Isolated fixture", Description = "Disposable test field", HourlyPrice = 25, Format = "5v5" };
        db.Fields.Add(field);
        await db.SaveChangesAsync();
        var today = DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date);
        var day = today.AddDays(150);
        int? gameId = null, tournamentId = null, challengeId = null;
        int checks = 0;
        var nextHour = 13;

        void Check(bool value, string name)
        {
            if (!value) throw new Exception("FAIL " + name);
            checks++;
            Console.WriteLine("PASS " + name);
        }
        async Task Reject(Func<Task> action, string name)
        {
            try { await action(); }
            catch (ActivityException) { db.ChangeTracker.Clear(); Check(true, name); return; }
            throw new Exception("Expected rejection: " + name);
        }
        async Task<(int Booking, Guid Payment)> NewBooking()
        {
            var quote = await booking.QuoteAsync(payer, new BookingSlotInput { FieldId = field.Id, Date = today.AddDays(40), Hour = nextHour++, DurationMinutes = 60 });
            var created = await booking.CreateAsync(payer, quote.QuoteToken);
            return (created.Booking.Id, (await stripe.ForBooking(payer, created.Booking.Id))!.Value);
        }
        async Task<JopaccPayment> Row(Guid id)
        {
            db.ChangeTracker.Clear();
            return await db.JopaccPayments.AsNoTracking().Include(j => j.Payment).SingleAsync(j => j.PaymentId == id);
        }
        Task<string> BookingStatus(int id) => db.Bookings.AsNoTracking().Where(b => b.Id == id).Select(b => b.Status).SingleAsync();

        try
        {
            await NotificationTests.Start(db);
            // 1. Field booking: initiation is not payment.
            var (bid, pay) = await NewBooking();
            Check(await selection.Start(payer, pay, "jopacc") == "/payments/jopacc/" + pay, "choosing JoPACC opens its payment page");
            var row = await Row(pay);
            var sent = fake.Requests.Single(r => r.Kind == "initiation");
            Check(row.Status == "Initiated" && row.MessageId != null && row.InstructionId != null, "accepted request is stored as Initiated with JoPACC's ids");
            Check(await BookingStatus(bid) == "Pending" && row.Payment.Status == "Pending", "an accepted initiation does not confirm or pay the booking");
            Check(sent.Amount == 25 && sent.Currency == "JOD", "amount sent to JoPACC is the hold's SQL price in JOD");
            var payerEmail = await db.Users.Where(u => u.Id == payer).Select(u => u.Email).SingleAsync();
            Check(sent.Body.Contains("KICKS booking #" + bid) && !sent.Body.Contains(payerEmail!), "remittance names the booking and carries no personal data");

            await selection.Start(payer, pay, "jopacc");
            Check(fake.Requests.Count(r => r.Kind == "initiation") == 1 && await db.JopaccPayments.CountAsync(j => j.PaymentId == pay) == 1, "repeated continue sends no second payment request");
            var meta = JsonSerializer.SerializeToElement(await selection.Describe(payer, pay));
            Check(meta.GetProperty("SelectedMethod").GetString() == "jopacc" && !meta.GetProperty("StripeAvailable").GetBoolean() && !meta.GetProperty("CliqAvailable").GetBoolean(), "a JoPACC hold stays locked to JoPACC");
            await Reject(() => stripe.Checkout(payer, pay, embedded: true), "Stripe checkout cannot start on a JoPACC hold");
            await Reject(() => cliq.Start(payer, pay), "CliQ simulation cannot start on a JoPACC hold");
            await Reject(() => jopacc.Confirm(other.CaptainId, pay), "another player cannot confirm this payment");

            // 2. JoPACC's record does not match: nothing is confirmed.
            fake.StatusAmountOffset = 1m;
            Check(!await jopacc.Confirm(payer, pay), "confirmation reports failure when JoPACC's amount differs");
            row = await Row(pay);
            Check(row.Status == "Initiated" && row.LastError != null && await BookingStatus(bid) == "Pending" && row.Payment.Status == "Pending", "mismatched amount keeps the hold unpaid and retryable");
            fake.StatusAmountOffset = 0m;

            fake.ConfirmFails = true;
            Check(!await jopacc.Confirm(payer, pay), "refused confirmation reports failure");
            Check(await BookingStatus(bid) == "Pending", "refused confirmation leaves the booking pending");
            fake.ConfirmFails = false;

            // 3. Confirmed and verified: now it is paid.
            Check(await jopacc.Confirm(payer, pay), "verified confirmation succeeds");
            row = await Row(pay);
            Check(await BookingStatus(bid) == "Confirmed" && row.Payment.Status == "Paid" && row.Payment.PaidAt != null && row.Status == "Paid" && row.ConfirmationId != null, "booking confirmed and payment Paid only after verification");
            var calls = fake.Requests.Count;
            Check(await jopacc.Confirm(payer, pay) && fake.Requests.Count == calls, "confirming again does nothing and calls JoPACC no more");
            await NotificationTests.Expect(db, "booking.confirmed", payer);
            await NotificationTests.Expect(db, "booking.new", owner);
            await Reject(() => selection.Start(payer, pay, "jopacc"), "a paid hold cannot start again");
            Check(await BookingCommission.EligiblePayments(db, sp.GetRequiredService<JopaccSettings>()).AnyAsync(p => p.Id == pay), "a confirmed JoPACC payment counts in owner revenue and commission, like Stripe");
            Check(!await BookingCommission.EligiblePayments(db).AnyAsync(p => p.Id == pay), "with JoPACC off, the JoPACC table is not used");
            Check(await db.Bookings.AnyAsync(b => b.Id == bid && b.Price == 25), "booking price unchanged");

            // 4. Refund after review: recorded without calling Stripe.
            await db.GatewayPayments.Where(p => p.Id == pay).ExecuteUpdateAsync(s => s.SetProperty(p => p.FinancialReview, true));
            Check((await stripe.History(1, true)).Items.Any(i => i.Id == pay && i.ViaJopacc), "admin history marks the payment as JoPACC, so it is not shown as a Stripe charge");
            Check(await stripe.Refund(pay) == "jopacc-sandbox", "admin refund of a JoPACC payment is recorded, not sent to Stripe");
            Check(await db.GatewayPayments.AnyAsync(p => p.Id == pay && p.Status == "Refunded"), "refunded JoPACC payment shows as Refunded");
            await NotificationTests.Expect(db, "payment.refunded", payer);

            // 5. JoPACC refuses, times out, or rejects: the hold stays and a new attempt works.
            var (bid2, pay2) = await NewBooking();
            fake.InitiationMode = "refuse";
            await selection.Start(payer, pay2, "jopacc");
            row = await Row(pay2);
            Check(row.Status == "Failed" && row.Payment.Status == "Pending" && await BookingStatus(bid2) == "Pending", "refused request: hold kept, nothing paid");
            fake.InitiationMode = "timeout";
            await jopacc.Start(payer, pay2);
            Check((await Row(pay2)).Status == "Failed", "timeout: request marked failed");
            fake.InitiationMode = "rejected";
            await jopacc.Start(payer, pay2);
            Check((await Row(pay2)).Status == "Failed", "rejected result: request marked failed");
            await Reject(() => jopacc.Confirm(payer, pay2), "a failed request cannot be confirmed");
            fake.InitiationMode = "ok";
            await jopacc.Start(payer, pay2);
            row = await Row(pay2);
            Check(row.Status == "Initiated" && row.Attempts == 4 && row.EndToEndId.EndsWith("-4"), "retry sends a new attempt with its own reference");
            var keys = fake.Requests.Where(r => r.Kind == "initiation" && r.Body.Contains(pay2.ToString("N"))).Select(r => r.IdempotencyKey).ToList();
            Check(keys.Distinct().Count() == keys.Count, "each attempt uses its own idempotency key");

            // 6. The hold ends before the player approves: no confirmation, and the JoPACC row follows the hold.
            await db.GatewayPayments.Where(p => p.Id == pay2).ExecuteUpdateAsync(s => s.SetProperty(p => p.HoldExpiresAt, DateTimeOffset.UtcNow.AddMinutes(-1)));
            await Reject(() => jopacc.Confirm(payer, pay2), "expired hold cannot be confirmed");
            await stripe.Sweep();
            await jopacc.Sweep();
            row = await Row(pay2);
            Check(row.Status == "Expired" && row.Payment.Status == "Expired" && await BookingStatus(bid2) == "Cancelled", "expired hold releases the booking and marks the JoPACC row Expired");

            // 7. The hold ends while JoPACC is confirming: the money moved, so it is kept and flagged for the admin.
            var (bid3, pay3) = await NewBooking();
            await selection.Start(payer, pay3, "jopacc");
            fake.OnConfirm = async () =>
            {
                using var side = factory.Services.CreateScope();
                var sideDb = side.ServiceProvider.GetRequiredService<KicksDbContext>();
                await sideDb.GatewayPayments.Where(p => p.Id == pay3).ExecuteUpdateAsync(s => s.SetProperty(p => p.HoldExpiresAt, DateTimeOffset.UtcNow.AddSeconds(-1)));
                await sideDb.Bookings.Where(x => x.Id == bid3).ExecuteUpdateAsync(s => s.SetProperty(x => x.PaymentDeadline, DateTimeOffset.UtcNow.AddSeconds(-1)));
            };
            Check(await jopacc.Confirm(payer, pay3), "late confirmation is still recorded");
            fake.OnConfirm = null;
            row = await Row(pay3);
            Check(row.Payment.Status == "Paid" && row.Payment.FinancialReview && await BookingStatus(bid3) == "Cancelled", "late payment: booking released, payment flagged for admin review");
            await NotificationTests.Admins(db,"payment.review");

            // 8. The same option works for open game places, tournament entries and challenge bookings.
            var gq = JsonSerializer.SerializeToElement(await games.QuoteGame(owner, new GameInput { FieldId = field.Id, Date = day, Hour = 15, DurationMinutes = 60, Capacity = 10, Level = "All levels", PlayerFee = 4, Title = "JoPACC payment fixture" }));
            gameId = (await games.Create(owner, gq.GetProperty("Token").GetString()!)).Id;
            var joined = await games.JoinWithPayment(payer, gameId.Value, "Forward");
            var gamePay = Guid.Parse(joined.PaymentUrl!.Split('/').Last());
            await selection.Start(payer, gamePay, "jopacc");
            Check(fake.Requests.Last(r => r.Kind == "initiation").Amount == 4, "open game place sends the game fee");
            await jopacc.Confirm(payer, gamePay);
            db.ChangeTracker.Clear();
            Check(await db.GameParticipants.AnyAsync(p => p.GameId == gameId && p.UserId == payer && p.Status == "Joined"), "open game place confirmed after JoPACC payment");

            var tq = JsonSerializer.SerializeToElement(await tournaments.QuoteCreation(owner, new TournamentInput { FieldId = field.Id, Name = "JoPACC payment fixture", RegistrationOpensLocal = day.AddDays(-151).ToDateTime(new TimeOnly(12, 0)), RegistrationClosesLocal = day.ToDateTime(new TimeOnly(12, 0)), StartsLocal = day.ToDateTime(new TimeOnly(18, 0)), EndsLocal = day.AddDays(1).ToDateTime(new TimeOnly(22, 0)), MatchDurationMinutes = 60, Capacity = 4, EntryFee = 30 }));
            tournamentId = (await tournaments.Create(owner, tq.GetProperty("Token").GetString()!)).Id;
            await tournaments.Register(payer, tournamentId.Value);
            var entryPay = (await stripe.ForTournament(payer, tournamentId.Value))!.Value;
            await selection.Start(payer, entryPay, "jopacc");
            Check(fake.Requests.Last(r => r.Kind == "initiation").Amount == 30, "tournament entry sends the entry fee");
            await jopacc.Confirm(payer, entryPay);
            db.ChangeTracker.Clear();
            Check(await db.TournamentRegistrations.AnyAsync(r => r.TournamentId == tournamentId && r.Status == "Registered"), "tournament entry registered after JoPACC payment");

            challengeId = await challenges.Create(payer, new ChallengeInput { FieldId = field.Id, Date = day.AddDays(2), Hour = 18, DurationMinutes = 60 });
            await challenges.Apply(other.CaptainId, challengeId.Value, "Fixture application");
            await NotificationTests.Expect(db, "challenge.request", payer);
            var detail = JsonSerializer.SerializeToElement(await challenges.Detail(payer, challengeId.Value));
            await challenges.Respond(payer, challengeId.Value, "accept", detail.GetProperty("Version").GetString()!, detail.GetProperty("Requests")[0].GetProperty("Id").GetInt32());
            await NotificationTests.Expect(db, "challenge.accepted", other.CaptainId);
            var challengeBooking = await db.Bookings.Where(b => b.ChallengeId == challengeId).Select(b => b.Id).SingleAsync();
            var challengePay = (await stripe.ForBooking(payer, challengeBooking))!.Value;
            await selection.Start(payer, challengePay, "jopacc");
            await jopacc.Confirm(payer, challengePay);
            db.ChangeTracker.Clear();
            Check(await db.Challenges.AnyAsync(c => c.Id == challengeId && c.Status == "Booked"), "challenge booked after JoPACC payment");

            // 9. Real HTTP pages: login, CSRF, other players.
            using var http = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
            using var visitor = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
            async Task<string> Token()
            {
                var html = await http.GetStringAsync("/index.html");
                return JsonDocument.Parse(Regex.Match(html, "<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>", RegexOptions.Singleline).Groups[1].Value).RootElement.GetProperty("token").GetString()!;
            }
            using (var login = await http.PostAsync("/Pages/Auth/login.html", new FormUrlEncodedContent(new Dictionary<string, string> { { "Email", payerEmail! }, { "Password", "KicksDemo2026!" }, { "__RequestVerificationToken", await Token() } })))
                Check(login.StatusCode is HttpStatusCode.Redirect or HttpStatusCode.Found or HttpStatusCode.OK, "payer signs in");
            var (bid4, pay4) = await NewBooking();
            using (var denied = await visitor.GetAsync("/payments/jopacc/" + pay3)) Check(Access.Denied(denied), "visitors cannot open a JoPACC payment page");
            using (var denied = await http.PostAsync("/payments/" + pay4 + "/jopacc", new FormUrlEncodedContent(new Dictionary<string, string>()))) Check(denied.StatusCode == HttpStatusCode.BadRequest, "starting JoPACC requires CSRF");
            using (var response = await http.PostAsync("/payments/continue", new FormUrlEncodedContent(new Dictionary<string, string> { { "PaymentId", pay4.ToString() }, { "Method", "jopacc" }, { "AmountJod", "0.01" }, { "__RequestVerificationToken", await Token() } })))
            {
                var data = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
                Check(response.IsSuccessStatusCode && data.GetProperty("redirectUrl").GetString() == "/payments/jopacc/" + pay4, "shared continue opens the JoPACC page");
            }
            Check(fake.Requests.Last(r => r.Kind == "initiation").Amount == 25, "an amount posted by the browser is ignored");
            using (var page = await http.GetAsync("/payments/jopacc/" + pay4))
            {
                var html = await page.Content.ReadAsStringAsync();
                Check(page.IsSuccessStatusCode && html.Contains("/payments/jopacc/" + pay4 + "/confirm") && html.Contains("25.00"), "payment page offers approval for the hold's amount");
                Check(!html.Contains("data-captain-goal"), "pending payment has no celebration");
            }
            using (var page = await http.GetAsync("/payments/" + pay4)) Check(page.StatusCode == HttpStatusCode.Redirect && page.Headers.Location!.ToString() == "/payments/jopacc/" + pay4, "the general payment link leads to the JoPACC page");
            using (var confirm = await http.PostAsync("/payments/jopacc/" + pay4 + "/confirm", new FormUrlEncodedContent(new Dictionary<string, string> { { "__RequestVerificationToken", await Token() } })))
                Check(confirm.StatusCode == HttpStatusCode.Redirect, "approving over HTTP returns to the payment page");
            Check(await BookingStatus(bid4) == "Confirmed", "HTTP approval confirms the booking");
            async Task<bool> Celebrates(string path) => (await http.GetStringAsync("/payments/" + path)).Contains("data-captain-goal=");
            Check(await Celebrates("jopacc/" + pay4), "confirmed JoPACC receipt celebrates");
            Check(!await Celebrates("jopacc/" + pay3), "manual review cannot celebrate");
            var (_, demoId) = await NewBooking();
            await cliq.Start(payer, demoId);
            await cliq.Outcome(payer, demoId, "success", 0);
            Check(await Celebrates("cliq/" + demoId), "successful CliQ simulation celebrates");
            var (_, cardId) = await NewBooking();
            Check(!await Celebrates(cardId + "?return=stripe"), "return URL alone cannot celebrate");
            var card = db.GatewayPayments.Where(p => p.Id == cardId);
            await card.ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, "Paid").SetProperty(p => p.PaidAt, DateTimeOffset.UtcNow));
            Check(await Celebrates(cardId.ToString()), "fresh paid card receipt celebrates");
            await card.ExecuteUpdateAsync(s => s.SetProperty(p => p.PaidAt, DateTimeOffset.UtcNow.AddHours(-1)));
            Check(!await Celebrates(cardId.ToString()), "old card receipt does not celebrate");

            Console.WriteLine($"{checks} JoPACC checks passed on isolated SQL against a fake JoPACC; no real charges.");
        }
        finally
        {
            await TestDatabase.ClearNotifications(db);
            db.ChangeTracker.Clear();
            var paymentIds = await db.GatewayPayments.Where(p => p.Booking != null && p.Booking.FieldId == field.Id || p.GameParticipant != null && p.GameParticipant.Game.FieldId == field.Id || p.Registration != null && p.Registration.Tournament.FieldId == field.Id).Select(p => p.Id).ToArrayAsync();
            await db.JopaccPayments.Where(j => paymentIds.Contains(j.PaymentId)).ExecuteDeleteAsync();
            await db.CliqDemoPayments.Where(c => paymentIds.Contains(c.PaymentId)).ExecuteDeleteAsync();
            await db.StripeCheckoutAttempts.Where(a => paymentIds.Contains(a.PaymentId)).ExecuteDeleteAsync();

            await db.GatewayPayments.Where(p => paymentIds.Contains(p.Id)).ExecuteDeleteAsync();
            await db.BookingTeams.Where(t => t.Booking.FieldId == field.Id).ExecuteDeleteAsync();
            await db.Bookings.Where(b => b.FieldId == field.Id).ExecuteDeleteAsync();
            await db.ChallengeRequests.Where(r => r.ChallengeId == challengeId).ExecuteDeleteAsync();
            await db.Challenges.Where(c => c.Id == challengeId).ExecuteDeleteAsync();
            await db.GameParticipants.Where(p => p.GameId == gameId).ExecuteDeleteAsync();
            await db.OpenGames.Where(g => g.Id == gameId).ExecuteDeleteAsync();
            await db.RegistrationPlayers.Where(r => r.Registration.TournamentId == tournamentId).ExecuteDeleteAsync();
            await db.TournamentRegistrations.Where(r => r.TournamentId == tournamentId).ExecuteDeleteAsync();
            await db.Tournaments.Where(t => t.Id == tournamentId).ExecuteDeleteAsync();
            await db.Fields.Where(f => f.Id == field.Id).ExecuteDeleteAsync();
        }
    }
}

// Answers like the JoPACC sandbox, with switches for the failures the real one cannot be made to produce.
sealed class FakeJopacc : HttpMessageHandler
{
    public sealed record Request(string Kind, string Body, string? IdempotencyKey, decimal Amount, string Currency);
    public List<Request> Requests { get; } = [];
    public string InitiationMode { get; set; } = "ok"; // ok | refuse | timeout | rejected
    public bool ConfirmFails { get; set; }
    public decimal StatusAmountOffset { get; set; }
    public Func<Task>? OnConfirm { get; set; }
    readonly Dictionary<string, (string Instruction, string EndToEnd, decimal Amount)> payments = [];
    int sequence;

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var path = Uri.UnescapeDataString(request.RequestUri!.AbsolutePath);
        var body = request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken);
        var key = request.Headers.TryGetValues("x-idempotency-key", out var values) ? values.Single() : null;
        var json = body == "" ? null : JsonNode.Parse(body);
        var total = json?["groupHeader"]?["totalTrxAmount"];

        if (request.Method == HttpMethod.Post && path.EndsWith("/PIS/initiation"))
        {
            Requests.Add(new("initiation", body, key, total!["amount"]!.GetValue<decimal>(), total["currency"]!.GetValue<string>()));
            if (InitiationMode == "timeout") throw new TaskCanceledException("fake timeout");
            if (InitiationMode == "refuse") return Answer(HttpStatusCode.BadRequest, new { code = "error.api.request", desc = "Bad Request" });
            var id = ++sequence;
            var instruction = json!["instructionsInfo"]![0]!;
            var endToEnd = instruction["identifications"]!["endToEnd"]!.GetValue<string>();
            var amount = instruction["trxAmount"]!["amount"]!.GetValue<decimal>();
            payments["msg-" + id] = ("inst-" + id, endToEnd, amount);
            var result = InitiationMode == "rejected" ? "Rejected" : "Accepted";
            return Answer(HttpStatusCode.Created, Instruction("msg-" + id, "inst-" + id, endToEnd, amount, result));
        }
        if (request.Method == HttpMethod.Post && path.EndsWith("/PIS/instruction/confirmation"))
        {
            Requests.Add(new("confirmation", body, key, total!["amount"]!.GetValue<decimal>(), total["currency"]!.GetValue<string>()));
            if (OnConfirm is not null) await OnConfirm();
            if (ConfirmFails) return Answer(HttpStatusCode.BadRequest, new { code = "error.api.request", desc = "Bad Request" });
            return Answer(HttpStatusCode.Created, new { confirmationId = "conf-" + (++sequence), totalResult = "Accepted" });
        }
        if (request.Method == HttpMethod.Get && path.Contains("/PIS/initiation/"))
        {
            var messageId = path[(path.LastIndexOf('/') + 1)..];
            Requests.Add(new("status", "", null, 0, ""));
            if (!payments.TryGetValue(messageId, out var p)) return Answer(HttpStatusCode.NotFound, new { code = "payment.not.found" });
            return Answer(HttpStatusCode.OK, Instruction(messageId, p.Instruction, p.EndToEnd, p.Amount + StatusAmountOffset, "Accepted"));
        }
        return Answer(HttpStatusCode.NotFound, new { code = "not.found" });
    }

    static object Instruction(string messageId, string instructionId, string endToEnd, decimal amount, string result) => new
    {
        messageId,
        totalResult = result,
        instructionsInfo = new[] { new { instructionId, identifications = new { endToEnd }, trxAmount = new { amount, currency = "JOD" }, result } }
    };

    static HttpResponseMessage Answer(HttpStatusCode status, object body) =>
        new(status) { Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json") };
}
