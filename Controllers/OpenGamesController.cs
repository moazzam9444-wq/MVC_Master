using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

public class OpenGamesController : Controller
{
    [HttpGet("/open-games")]
    public IActionResult Index() => View();

    [HttpGet("/open-games/details")]
    public IActionResult Details() => View();

    [HttpGet("/payments/card-preview")]
    public IActionResult CardPreview() => View("~/Views/Payments/CardPreview.cshtml");

}
