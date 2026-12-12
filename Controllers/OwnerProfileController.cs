using KicksMvc.Models.Entities;
using KicksMvc.Models.Identity;
using KicksMvc.Services.Authentication;
using KicksMvc.Services.Fields;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace KicksMvc.Controllers;

[Authorize(Roles = "player,owner,admin")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class OwnerProfileController(UserManager<User> users, FieldImageStore images) : Controller
{
    [Authorize(Roles = KicksRoles.Owner), HttpGet("/api/owner/profile")]
    public Task<IActionResult> Get() => ReadProfile();

    [HttpGet("/api/account/profile")]
    public Task<IActionResult> Account() => ReadProfile();

    private async Task<IActionResult> ReadProfile()
    {
        var account = await users.GetUserAsync(User);
        if (account is null || !await AccountAccess.IsActiveAsync(account, users)) return Forbid();
        return Json(new { name = account.FullName, email = account.Email, phone = account.PhoneNumber,
            city = account.City, address = account.Address, avatar = account.AvatarUrl,
            concurrencyStamp = account.ConcurrencyStamp });
    }

    [Authorize(Roles = KicksRoles.Owner), HttpPost("/api/owner/profile")]
    [RequestSizeLimit(300000), RequestFormLimits(MultipartBodyLengthLimit = 280000)]
    public Task<IActionResult> Update([FromForm] OwnerProfileInput input) => UpdateProfile(input);

    [HttpPost("/api/account/profile")]
    [RequestSizeLimit(300000), RequestFormLimits(MultipartBodyLengthLimit = 280000)]
    public Task<IActionResult> UpdateAccount([FromForm] OwnerProfileInput input) => UpdateProfile(input);

    private async Task<IActionResult> UpdateProfile(OwnerProfileInput input)
    {
        // The cookie selects the account. Posted IDs and security/account fields are never bound.
        var account = await users.GetUserAsync(User);
        if (account is null || !await AccountAccess.IsActiveAsync(account, users)) return Forbid();
        input.Name = input.Name?.Trim() ?? "";
        input.Phone = Optional(input.Phone);
        input.City = Optional(input.City);
        input.Address = Optional(input.Address);
        if (input.Name.Length is < 2 or > 100) ModelState.AddModelError(nameof(input.Name), "Enter your full name (2–100 characters).");
        if (input.Name.Any(char.IsControl)) ModelState.AddModelError(nameof(input.Name), "Enter your name without line breaks or control characters.");
        if (input.Avatar is not null && input.RemoveAvatar)
            ModelState.AddModelError(nameof(input.Avatar), "Choose a new photo or remove the current one, then save.");
        string? avatar = null;
        if (input.Avatar is { } photo)
        {
            if (photo.Length is <= 0 or > 204800)
                ModelState.AddModelError(nameof(input.Avatar), "Choose a JPG, PNG or WebP photo up to 200 KB.");
            else
            {
                try
                {
                    var validated = await images.ValidateAsync(photo);
                    // Existing SQL avatar_url supports data images; no public file or schema change.
                    var mime = validated.Extension switch { ".jpg" => "image/jpeg", ".png" => "image/png", _ => "image/webp" };
                    avatar = $"data:{mime};base64,{Convert.ToBase64String(validated.Bytes)}";
                }
                catch (InvalidDataException error) { ModelState.AddModelError(nameof(input.Avatar), error.Message); }
                catch (IOException) { return StatusCode(503, new { message = "The photo could not be read. Please choose it again." }); }
            }
        }
        if (!ModelState.IsValid) return UnprocessableEntity(new { message = "Check the highlighted fields.",
            errors = ModelState.Where(x => x.Value!.Errors.Count > 0).ToDictionary(x => x.Key,
                x => x.Value!.Errors.Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage) ? "Check this value." : e.ErrorMessage).ToArray()) });
        if (account.ConcurrencyStamp != input.ConcurrencyStamp) return Conflict(new { message = "Your account changed in another session. Close this window and reopen it to load the latest details." });

        account.FullName = input.Name;
        if (account.PhoneNumber != input.Phone) account.PhoneNumberConfirmed = false;
        account.PhoneNumber = input.Phone;
        account.City = input.City;
        account.Address = input.Address;
        if (input.RemoveAvatar) account.AvatarUrl = null;
        else if (avatar is not null) account.AvatarUrl = avatar;
        var result = await users.UpdateAsync(account);
        if (!result.Succeeded) return Conflict(new { message = "Your account could not be updated. Close this window and reopen it before trying again." });
        return Json(new { message = "Your profile has been updated." });
    }

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
