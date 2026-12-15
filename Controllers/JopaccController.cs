using System.Security.Claims;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Payments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

// Pages for paying a hold with CliQ through the JoPACC sandbox. All rules live in JopaccPaymentService.
[Authorize(Roles = "player"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class JopaccController(JopaccPaymentService jopacc, TimeProvider clock) : Controller
{
    int Actor => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // Sends the payment request to JoPACC (or a new one after a failure).
    [HttpPost("/payments/{id:guid}/jopacc")]
    public Task<IActionResult> Start(Guid id) => Run(id, async () =>
    {
        await jopacc.Start(Actor, id);
        return Redirect($"/payments/jopacc/{id}");
    });

    [HttpGet("/payments/jopacc/{id:guid}")]
    public Task<IActionResult> Review(Guid id) => Run(id, async () =>
    {
        var payment = await jopacc.Find(Actor, id);
        if (payment is null) return NotFound();
        ViewData["JopaccStatus"] = JopaccPaymentService.EffectiveStatus(payment, clock.GetUtcNow());
        return View("~/Views/Payments/Jopacc.cshtml", payment);
    });

    // The player approves the payment. The page then shows the result JoPACC confirmed.
    [HttpPost("/payments/jopacc/{id:guid}/confirm")]
    public Task<IActionResult> Confirm(Guid id) => Run(id, async () =>
    {
        await jopacc.Confirm(Actor, id);
        return Redirect($"/payments/jopacc/{id}");
    });

    async Task<IActionResult> Run(Guid id, Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (ActivityException e)
        {
            // The hold closed or the step is not possible now: the payment page explains what happened.
            if (e.Status == 409 && await jopacc.Find(Actor, id) is not null) return Redirect($"/payments/jopacc/{id}");
            return StatusCode(e.Status, new { message = e.Message });
        }
        catch
        {
            return StatusCode(503, new { message = "JoPACC payments are temporarily unavailable. Refresh and retry." });
        }
    }
}
