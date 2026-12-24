using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

public class MeetingsController : Controller
{
    [HttpGet("/meetings/details")]
    public IActionResult Legacy() => View();

}
