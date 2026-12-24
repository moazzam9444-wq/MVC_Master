using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

[Authorize(Policy = "InternalPages")]
public class DemoController : Controller
{
    [HttpGet("/demo/catalogue")]
    public IActionResult Catalogue() => View();

    [HttpGet("/demo")]
    public IActionResult Simulation() => View();

}
