using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

public class TournamentsController : Controller
{
    [HttpGet("/tournaments")]
    public IActionResult Index() => View();

    [HttpGet("/tournaments/details")]
    public IActionResult Details() => View();

}
