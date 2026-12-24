using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

public class ChallengesController : Controller
{
    [HttpGet("/challenges")]
    public IActionResult Index() => View();


    [HttpGet("/challenges/details")]
    public IActionResult Details()
    {
        ViewData["ChallengePage"] = true;
        return View("Index");
    }
}
