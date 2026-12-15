using System.Globalization;
using KicksMvc.Services.WorldFootball;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

[AllowAnonymous]
public sealed class WorldController : Controller
{
    [HttpGet("/Pages/World/world.html")]
    public IActionResult Index() => View("Index", "world");

    [HttpGet("/Pages/World/match.html")]
    public IActionResult Match(int id) => id > 0 && ModelState.IsValid ? View("Index", "match") : BadRequest();

    [HttpGet("/Pages/World/team.html")]
    public IActionResult Team(int id) => id > 0 && ModelState.IsValid ? View("Index", "team") : BadRequest();
}

[AllowAnonymous, ApiController, Route("api/world"), ResponseCache(Duration = 30, Location = ResponseCacheLocation.Any)]
public sealed class WorldApiController(WorldFootballService world) : ControllerBase
{
    [HttpGet("matches")]
    public async Task<IActionResult> Matches(string? date, string? comp)
    {
        if (!DateOnly.TryParseExact(date,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out var day)
            || Math.Abs(day.DayNumber - world.Today.DayNumber) > 7
            || Request.Query.ContainsKey("comp") && !WorldFootballService.Codes.Contains(comp)) return BadRequest();
        return Ok(await world.Matches(day,comp));
    }

    [HttpGet("competitions")]
    public async Task<IActionResult> Competitions() => Ok(await world.Competitions());

    [HttpGet("standings/{code}")]
    public async Task<IActionResult> Standings(string code) =>
        WorldFootballService.Codes.Contains(code) ? Ok(await world.Standings(code)) : BadRequest();

    [HttpGet("matches/{id}")]
    public async Task<IActionResult> Match(int id) => id > 0 ? Ok(await world.Details(id)) : BadRequest();

    [HttpGet("teams/{id}")]
    public async Task<IActionResult> Team(int id) => id > 0 ? Ok(await world.ProfileFor(id)) : BadRequest();
}
