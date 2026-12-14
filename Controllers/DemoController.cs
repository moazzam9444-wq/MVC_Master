using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

[Authorize(Policy = "InternalPages")]
public class DemoController : Controller
{
    [HttpGet("/Pages/Demo/catalogue.html")]
    public IActionResult Catalogue() => View();

    [HttpGet("/Pages/Demo/demo.html")]
    public IActionResult Simulation() => View();

}
