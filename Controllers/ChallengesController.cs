using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

public class ChallengesController : Controller
{
    [HttpGet("/Pages/Challenges/challenges.html")]
    public IActionResult Index() => View();


    [HttpGet("/Pages/Challenges/challenge-details.html")]
    public IActionResult Details()
    {
        ViewData["ChallengePage"] = true;
        return View("Index");
    }
}
