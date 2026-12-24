using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Models.Identity;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Security.Claims;

namespace KicksMvc.Services.Authentication;

public static class AccountAccess
{
    public static bool IsRole(string role) => role is KicksRoles.Player or KicksRoles.Owner or KicksRoles.Admin;
    public static async Task<bool> IsActiveAsync(User user, UserManager<User> users)
    {
        if (user.Status != "Active" || await users.IsLockedOutAsync(user)) return false;
        var roles = await users.GetRolesAsync(user);
        return roles.Count == 1 && IsRole(roles[0]);
    }

    // Checked on every request with one query, so a password, status, lockout or role change ends other sessions at once.
    public static async Task ValidateCookieAsync(CookieValidatePrincipalContext context)
    {
        var principal = context.Principal;
        if (principal?.Identity?.IsAuthenticated != true) return;
        var claims = context.HttpContext.RequestServices.GetRequiredService<IOptions<IdentityOptions>>().Value.ClaimsIdentity;
        if (int.TryParse(principal.FindFirstValue(claims.UserIdClaimType), out var id))
        {
            var db = context.HttpContext.RequestServices.GetRequiredService<KicksDbContext>();
            var now = DateTimeOffset.UtcNow;
            var row = await db.Users.AsNoTracking().Where(u => u.Id == id).Select(u => new
            {
                u.SecurityStamp, u.Status, Locked = u.LockoutEnabled && u.LockoutEnd != null && u.LockoutEnd >= now,
                Roles = db.UserRoles.Where(r => r.UserId == u.Id).Join(db.Roles, m => m.RoleId, r => r.Id, (m, r) => r.Name).ToList()
            }).SingleOrDefaultAsync();
            var cookieRoles = principal.FindAll(claims.RoleClaimType).Select(c => c.Value).ToList();
            if (row is not null && row.Status == "Active" && !row.Locked && row.SecurityStamp is not null
                && row.SecurityStamp == principal.FindFirstValue(claims.SecurityStampClaimType)
                && row.Roles.Count == 1 && row.Roles[0] is { } role && IsRole(role) && cookieRoles.Count == 1 && cookieRoles[0] == role) return;
        }
        context.RejectPrincipal();
        await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
    }

    public static string Home(ClaimsPrincipal user) => user.IsInRole(KicksRoles.Admin)
        ? "/dashboard/admin" : user.IsInRole(KicksRoles.Owner)
        ? "/dashboard/owner" : "/";

    // Where to go after signing in. A page saved before login is kept, unless it is another role's
    // dashboard (for example the owner dashboard for an admin), which would only show Access denied.
    public static string AfterSignIn(ClaimsPrincipal user, string? localReturnTo)
    {
        if (string.IsNullOrEmpty(localReturnTo)) return Home(user);
        var path = localReturnTo.Split('?', '#')[0];
        if (CleanPageRoutes.Canonical(path) is string canonical)
        {
            localReturnTo = canonical + localReturnTo[path.Length..];
            path = canonical;
        }
        if (!path.StartsWith("/dashboard/", StringComparison.OrdinalIgnoreCase)) return localReturnTo;
        var own = user.IsInRole(KicksRoles.Admin) ? "/dashboard/admin"
            : user.IsInRole(KicksRoles.Owner) ? "/dashboard/owner" : "/dashboard/player";
        return string.Equals(path, own, StringComparison.OrdinalIgnoreCase) ? localReturnTo : Home(user);
    }
}

public sealed class KicksSignInManager(UserManager<User> users, IHttpContextAccessor accessor,
    IUserClaimsPrincipalFactory<User> factory, IOptions<IdentityOptions> options,
    ILogger<SignInManager<User>> logger, IAuthenticationSchemeProvider schemes,
    IUserConfirmation<User> confirmation)
    : SignInManager<User>(users, accessor, factory, options, logger, schemes, confirmation)
{
    public override async Task<bool> CanSignInAsync(User user) =>
        await base.CanSignInAsync(user) && await AccountAccess.IsActiveAsync(user, UserManager);
}
