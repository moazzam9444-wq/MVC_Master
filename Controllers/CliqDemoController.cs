using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Payments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

[Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CliqDemoController(CliqDemoPaymentService demos, TimeProvider clock) : Controller
{
    int Actor => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    [Authorize(Roles = "player"), HttpPost("/payments/{id:guid}/cliq")]
    public Task<IActionResult> Start(Guid id) => Run(async () => { await demos.Start(Actor, id); return Redirect($"/payments/cliq/{id}"); });

    [Authorize(Roles = "player"), HttpGet("/payments/cliq/{id:guid}")]
    public Task<IActionResult> Review(Guid id) => Run(async () =>
    {
        var demo = await demos.Find(Actor, id); if (demo is null) return NotFound();
        ViewData["DemoStatus"] = CliqDemoPaymentService.EffectiveStatus(demo, clock.GetUtcNow());
        return View("~/Views/Payments/CliqDemo.cshtml", demo);
    });

    [Authorize(Roles = "player"), HttpGet("/api/payments/cliq/{id:guid}")]
    public Task<IActionResult> Status(Guid id) => Run(async () =>
    {
        var demo = await demos.Find(Actor, id); return demo is null ? NotFound() : Json(new
        { demo.MessageId, Status = CliqDemoPaymentService.EffectiveStatus(demo, clock.GetUtcNow()), ReservationStatus=demo.Payment.Booking?.Status??demo.Payment.Registration?.Status??demo.Payment.GameParticipant?.Status, demo.Attempts, demo.Payment.AmountJod, demo.Payment.HoldExpiresAt, IsSimulated = true, SettlementVerified = false });
    });

    [Authorize(Roles = "player"), HttpPost("/payments/cliq/{id:guid}/outcome")]
    public Task<IActionResult> Outcome(Guid id, CliqDemoOutcome input) => Run(async () =>
    {
        if (!ModelState.IsValid) return BadRequest(new { message = "Invalid demo outcome." });
        await demos.Outcome(Actor, id, input.Outcome, input.ExpectedAttempt); return Redirect($"/payments/cliq/{id}");
    });

    [Authorize(Roles = "admin"), HttpGet("/payments/cliq/history")]
    public Task<IActionResult> History() => Run(async () => View("~/Views/Payments/CliqDemoHistory.cshtml", await demos.History()));

    async Task<IActionResult> Run(Func<Task<IActionResult>> action)
    {
        try { return await action(); }
        catch (ActivityException e) { return StatusCode(e.Status, new { message = e.Message }); }
        catch { return StatusCode(503, new { message = "CliQ demo is temporarily unavailable. Refresh and retry." }); }
    }
}

public sealed class CliqDemoOutcome
{
    [Required, AllowedValues("success", "failure", "cancel", "expire")] public string Outcome { get; set; } = "";
    [Range(0, int.MaxValue)] public int ExpectedAttempt { get; set; }
}
