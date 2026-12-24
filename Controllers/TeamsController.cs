using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using KicksMvc.Services.Teams;
using KicksMvc.ViewModels;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Controllers;

[Authorize(Roles = "player,owner,admin"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class TeamsController(TeamService teams, TeamLogoStore logos) : Controller
{
    int Actor => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // ---------- Pages ----------

    [AllowAnonymous, HttpGet("/teams")]
    public IActionResult Index(int? team = null) => team is > 0
        ? Redirect("/teams/details?id=" + team.Value)
        : View();

    [AllowAnonymous, HttpGet("/teams/details")]
    public IActionResult Profile(int id)
    {
        if (id < 1) return Redirect("/teams");
        ViewData["TeamId"] = id;
        return View("Index");
    }

    // ---------- Reading teams ----------

    // Only players get their own view of the list; everyone else gets the plain filters.
    [AllowAnonymous, HttpGet("/api/teams")]
    public Task<IActionResult> List([FromQuery] TeamListInput input) => Run(async () =>
        Json(await teams.List(
            User.IsInRole("player") ? Actor : 0,
            User.IsInRole("player")
                ? input
                : new TeamListInput { Search = input.Search, City = input.City, Level = input.Level, Format = input.Format, Recruiting = input.Recruiting, Sort = input.Sort, Page = input.Page })));

    [AllowAnonymous, HttpGet("/api/teams/{id:int}")]
    public Task<IActionResult> Details(int id, [FromQuery, System.ComponentModel.DataAnnotations.Range(1, 100000)] int page = 1) => Run(async () =>
        Json(User.Identity?.IsAuthenticated == true
            ? await teams.Detail(User.IsInRole("player") ? Actor : 0, id, page)
            : PublicTeam(await teams.Detail(0, id, page))));

    [Authorize(Roles = "admin"), HttpPost("/teams/{id:int}/approve")]
    public Task<IActionResult> Approve(int id) => Run(async () =>
    {
        await teams.Approve(Actor, id);
        return Redirect("/dashboard/admin#overview");
    });

    // ---------- Player: create, edit and join ----------

    [Authorize(Roles = "player"), HttpPost("/teams")]
    public Task<IActionResult> Create(TeamInput input) => Run(async () =>
        StatusCode(201, new { id = await teams.Create(Actor, input) }));

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/edit")]
    public Task<IActionResult> Edit(int id, TeamInput input) => Run(async () =>
    {
        await teams.Edit(Actor, id, input);
        return Ok(new { message = "Team updated." });
    });

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/join")]
    public Task<IActionResult> Join(int id, TeamJoinInput input) => Run(async () =>
        StatusCode(201, new { id = await teams.Join(Actor, id, input) }));

    // ---------- Join requests and members ----------

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/requests/{requestId:int}/{decision:regex(^(accept|reject)$)}")]
    public Task<IActionResult> Decide(int id, int requestId, string decision, TeamVersionInput input) => Run(async () =>
    {
        await teams.Decide(Actor, id, requestId, decision == "accept", input.Version);
        return Ok(new { message = "Request reviewed." });
    });

    [Authorize(Roles = "player"), HttpPost("/teams/requests/{requestId:int}/cancel")]
    public Task<IActionResult> Cancel(int requestId) => Run(async () =>
    {
        await teams.CancelRequest(Actor, requestId);
        return Ok(new { message = "Request cancelled." });
    });

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/members/{userId:int}/remove")]
    public Task<IActionResult> Remove(int id, int userId, TeamVersionInput input) => Run(async () =>
    {
        await teams.Remove(Actor, id, userId, input.Version, false);
        return Ok(new { message = "Member removed; history preserved." });
    });

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/leave")]
    public Task<IActionResult> Leave(int id, TeamVersionInput input) => Run(async () =>
    {
        await teams.Remove(Actor, id, Actor, input.Version, true);
        return Ok(new { message = "You left the team." });
    });

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/transfer/{userId:int}")]
    public Task<IActionResult> Transfer(int id, int userId, TeamVersionInput input) => Run(async () =>
    {
        await teams.Transfer(Actor, id, userId, input.Version);
        return Ok(new { message = "Captaincy transferred." });
    });

    // ---------- Team logo ----------

    [Authorize(Roles = "player"), HttpPost("/teams/{id:int}/logo"), RequestSizeLimit(1200000)]
    public Task<IActionResult> Logo(int id, TeamVersionInput input, IFormFile? logo) => Run(async () =>
    {
        // Verify captain access before accepting private file storage work.
        var details = await teams.Detail(Actor, id);
        var json = System.Text.Json.JsonSerializer.SerializeToElement(details);
        if (!json.GetProperty("IsCaptain").GetBoolean())
            return StatusCode(403, new { message = "Only this team's captain may upload its logo." });

        if (logo is null) return BadRequest(new { message = "Choose an image." });

        string? key = null;
        try
        {
            key = await logos.Save(logo);
            var old = await teams.SetLogo(Actor, id, input.Version, "/media/teams/" + key);
            if (old is not null) logos.Delete(old.Split('/').Last());
            return Ok(new { message = "Logo updated." });
        }
        catch
        {
            // Saving to the database failed, so remove the file we just stored.
            if (key is not null) logos.Delete(key);
            throw;
        }
    });

    [AllowAnonymous, HttpGet("/media/teams/{key}")]
    public IActionResult Image(string key, bool crest = false)
    {
        try
        {
            var path = logos.PathFor(key);
            if (!System.IO.File.Exists(path)) return NotFound();
            if (crest && logos.PresentationCrest(path) is string artwork)
                return PhysicalFile(artwork, "image/svg+xml");
            return PhysicalFile(path, Path.GetExtension(key) switch
            {
                ".png" => "image/png", ".webp" => "image/webp", _ => "image/jpeg"
            });
        }
        catch (InvalidDataException) { return NotFound(); }
    }

    // Guests receive the public roster, without action tokens, member IDs or request history.
    static object PublicTeam(object detail)
    {
        var data = System.Text.Json.JsonSerializer.SerializeToElement(detail);

        var result = data.EnumerateObject()
            .Where(p => p.Name is not ("Version" or "CaptainId" or "Members" or "Requests" or "RequestTotal" or "Page"))
            .ToDictionary(p => System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(p.Name), p => (object)p.Value);

        result["members"] = data.GetProperty("Members").EnumerateArray()
            .Select(m => new
            {
                Name = m.GetProperty("Name").GetString(),
                Position = m.GetProperty("Position").GetString(),
                Role = m.GetProperty("Role").GetString()
            })
            .ToArray();
        result["requests"] = Array.Empty<object>();

        return result;
    }

    // Runs an action and turns known errors into clear JSON responses.
    async Task<IActionResult> Run(Func<Task<IActionResult>> action)
    {
        if (!ModelState.IsValid)
            return BadRequest(new
            {
                message = "Check the submitted team details.",
                errors = ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage)
            });

        try
        {
            return await action();
        }
        catch (TeamRuleException error)
        {
            return StatusCode(error.Status, new { message = error.Message });
        }
        catch (InvalidDataException error)
        {
            return BadRequest(new { message = error.Message });
        }
        catch (DbUpdateException)
        {
            return Conflict(new { message = "Team name or membership changed. Refresh and retry." });
        }
        catch (SqlException error) when (error.Number is 1205 or 1222)
        {
            return Conflict(new { message = "Another team update is in progress. Refresh and retry." });
        }
        catch (IOException)
        {
            return StatusCode(503, new { message = "Logo storage is unavailable. Please retry later." });
        }
        catch (UnauthorizedAccessException)
        {
            return StatusCode(503, new { message = "Logo storage is unavailable. Please retry later." });
        }
    }
}
