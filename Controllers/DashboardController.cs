using Microsoft.AspNetCore.Mvc;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Authorization;
using KicksMvc.Models.Identity;

namespace KicksMvc.Controllers;

public class DashboardController : Controller
{
    [Authorize(Roles = KicksRoles.Player), HttpGet("/dashboard/player")]
    public IActionResult Player() => View(new DashboardPageViewModel("player"));

    [Authorize(Roles = KicksRoles.Owner), HttpGet("/dashboard/owner")]
    public IActionResult Owner() => View(new DashboardPageViewModel("owner"));

    [Authorize(Roles = KicksRoles.Admin), HttpGet("/dashboard/admin")]
    public IActionResult Admin() => View(new DashboardPageViewModel("admin"));

}
