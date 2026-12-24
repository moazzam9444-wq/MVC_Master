using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

[Authorize(Policy = "InternalPages")]
public class DocumentationController : Controller
{
    [HttpGet("/docs/database")]
    public IActionResult Database() => View();

}
