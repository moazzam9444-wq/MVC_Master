using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.Services.Authentication;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace KicksMvc.Controllers;

[Authorize(Roles = "owner"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class OwnerAiToolsController(UserManager<User> users, PitchPlannerService planner) : Controller
{
    [HttpPost("/api/owner/ai-tools/pitch-plan"), EnableRateLimiting("assistant"), RequestSizeLimit(6000)]
    public async Task<IActionResult> Suggest([FromBody] PitchPlannerRequest input, CancellationToken ct)
    {
        var user = await users.GetUserAsync(User);
        if (user is null || !await AccountAccess.IsActiveAsync(user, users)) return Forbid();
        if (!ModelState.IsValid) return ValidationProblem(ModelState);
        return Ok(await planner.Suggest(input, ct));
    }
}
