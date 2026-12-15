using System.Security.Claims;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Authentication;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace KicksMvc.Controllers;

[AllowAnonymous, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class GoogleAuthController(UserManager<User> users, SignInManager<User> signIn,
    KicksDbContext db, OwnershipDocumentStore documents, IAuthenticationSchemeProvider schemes) : Controller
{
    [HttpPost("/auth/google"), EnableRateLimiting("authentication")]
    public async Task<IActionResult> Start(string? returnTo, string? role)
    {
        if (User.Identity?.IsAuthenticated == true) return LocalRedirect(AccountAccess.Home(User));
        if (await schemes.GetSchemeAsync("Google") is null)
            return await Notice("Google sign-in is not configured yet. Please use your KICKS email and password.");

        await HttpContext.SignOutAsync(IdentityConstants.ExternalScheme);
        var properties = signIn.ConfigureExternalAuthenticationProperties("Google", "/auth/google/callback");
        properties.Items["Kicks.ReturnTo"] = Url.IsLocalUrl(returnTo) ? returnTo : null;
        properties.Items["Kicks.Role"] = role == "owner" ? "owner" : "player";
        return Challenge(properties, "Google");
    }

    [HttpGet("/auth/google/callback")]
    public async Task<IActionResult> Callback(string? remoteError)
    {
        if (remoteError is not null) return await Notice("Google sign-in was cancelled or could not be completed. Try again.");
        var info = await VerifiedLogin();
        if (info is null) return await Notice("Your Google sign-in expired or the email could not be verified. Please start again.");

        var user = await users.FindByLoginAsync(info.LoginProvider, info.ProviderKey);
        if (user is not null)
        {
            var result = await signIn.ExternalLoginSignInAsync(info.LoginProvider, info.ProviderKey,
                isPersistent: false, bypassTwoFactor: false);
            if (!result.Succeeded) return await Notice("Unable to sign in. Check your account approval and access, or use your KICKS password.");
            return await Finish(user, info);
        }
        return await Completion(info);
    }

    [HttpPost("/auth/google/link"), EnableRateLimiting("authentication")]
    public async Task<IActionResult> Link(GoogleLinkInput input)
    {
        var info = await VerifiedLogin();
        if (info is null) return await Notice("Your Google sign-in expired. Please start again.");
        var user = await users.FindByEmailAsync(Email(info));
        if (!ModelState.IsValid || user is null || !await users.HasPasswordAsync(user))
        {
            input.Password = "";
            ModelState.AddModelError("", "Enter the password for your existing KICKS account to link Google.");
            return await Completion(info);
        }

        var proof = await signIn.CheckPasswordSignInAsync(user, input.Password, lockoutOnFailure: true);
        input.Password = "";
        ModelState.Remove(nameof(input.Password));
        if (!proof.Succeeded || await users.GetTwoFactorEnabledAsync(user))
        {
            ModelState.AddModelError("", "Unable to verify this account. Check your password and account approval, or try again later.");
            return await Completion(info);
        }
        IdentityResult result;
        try { result = await users.AddLoginAsync(user, info); }
        catch (DbUpdateException error) when (error.InnerException is SqlException { Number: 2601 or 2627 })
        {
            return await Notice("This Google account is already linked. Please start sign-in again.");
        }
        if (!result.Succeeded) return await Notice("Google could not be linked. Sign in again or contact KICKS.");
        // Reuse the external sign-in checks even after password ownership verification.
        var login = await signIn.ExternalLoginSignInAsync(info.LoginProvider, info.ProviderKey, false, false);
        if (!login.Succeeded) return await Notice("Your account could not be signed in. Check your account access.");
        return await Finish(user, info);
    }

    [HttpPost("/auth/google/register"), EnableRateLimiting("authentication")]
    [RequestSizeLimit(1200000), RequestFormLimits(MultipartBodyLengthLimit = 1100000)]
    public async Task<IActionResult> Register(GoogleRegistrationInput input)
    {
        var info = await VerifiedLogin();
        if (info is null) return await Notice("Your Google sign-in expired. Please start again.");
        if (await users.FindByEmailAsync(Email(info)) is not null)
        {
            ModelState.Clear();
            return await Completion(info);
        }
        input.FullName = input.FullName?.Trim() ?? "";
        if (input.FullName.Length < 2) ModelState.AddModelError(nameof(input.FullName), "Enter your full name (at least 2 characters).");
        (byte[] Bytes, string Name, string Mime)? proof = null;
        if (input.Role == "owner")
        {
            if (input.OwnerProof is null) ModelState.AddModelError(nameof(input.OwnerProof), "Upload your field ownership proof / license.");
            else try { proof = await documents.ValidateAsync(input.OwnerProof); }
                catch (InvalidDataException error) { ModelState.AddModelError(nameof(input.OwnerProof), error.Message); }
        }
        if (!ModelState.IsValid) return await Completion(info, input);

        string? storageKey = null;
        await using var transaction = await db.Database.BeginTransactionAsync();
        try
        {
            var user = new User { FullName = input.FullName, Email = Email(info), UserName = Email(info),
                EmailConfirmed = true, Status = "Pending", RequestedRole = input.Role, LockoutEnabled = true };
            var created = await users.CreateAsync(user);
            if (!created.Succeeded)
            {
                ModelState.AddModelError("", "Unable to register. If you have an account, sign in and link Google.");
                return await Completion(info, input);
            }
            var linked = await users.AddLoginAsync(user, info);
            if (!linked.Succeeded)
            {
                ModelState.AddModelError("", "This Google account could not be linked. Please start again.");
                return await Completion(info, input);
            }
            if (proof is { } validated)
            {
                await new KicksMvc.Services.NotificationService(db, user.Id).Admins("account.pending", new { id = user.Id }, "users");
                storageKey = await documents.SaveAsync(validated.Bytes);
                db.OwnershipDocuments.Add(new OwnershipDocument { UserId = user.Id, FileName = validated.Name,
                    StorageUrl = storageKey, MimeType = validated.Mime, ByteSize = validated.Bytes.Length });
                await db.SaveChangesAsync();
            }
            await transaction.CommitAsync();
        }
        catch (DbUpdateException error) when (error.InnerException is SqlException { Number: 2601 or 2627 })
        {
            if (storageKey is not null) documents.Delete(storageKey);
            return await Notice("An account already uses these details. Please sign in again to link Google.");
        }
        catch
        {
            if (storageKey is not null) documents.Delete(storageKey);
            throw;
        }
        return await Notice("Request submitted. An administrator will review your information and assign your account role. You can log in once approved.");
    }

    private async Task<ExternalLoginInfo?> VerifiedLogin()
    {
        if (User.Identity?.IsAuthenticated == true) return null;
        var info = await signIn.GetExternalLoginInfoAsync();
        var email = info?.Principal.FindFirstValue(ClaimTypes.Email);
        if (info?.LoginProvider != "Google" || string.IsNullOrWhiteSpace(info.ProviderKey)
            || !string.Equals(info.Principal.FindFirstValue("google:email_verified"), "true", StringComparison.OrdinalIgnoreCase)
            || string.IsNullOrWhiteSpace(email) || email.Length > 254
            || !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email)) return null;
        return info;
    }

    private static string Email(ExternalLoginInfo info) => info.Principal.FindFirstValue(ClaimTypes.Email)!.Trim();

    private async Task<IActionResult> Completion(ExternalLoginInfo info, GoogleRegistrationInput? input = null)
    {
        var existing = await users.FindByEmailAsync(Email(info));
        input ??= new GoogleRegistrationInput { FullName = info.Principal.FindFirstValue(ClaimTypes.Name) ?? "",
            Role = info.AuthenticationProperties?.Items.TryGetValue("Kicks.Role", out var requestedRole) == true && requestedRole == "owner" ? "owner" : "player" };
        return View("Complete", new GoogleCompletionViewModel(Email(info), existing is not null, input));
    }

    private async Task<IActionResult> Finish(User user, ExternalLoginInfo info)
    {
        string? returnTo = null;
        info.AuthenticationProperties?.Items.TryGetValue("Kicks.ReturnTo", out returnTo);
        await HttpContext.SignOutAsync(IdentityConstants.ExternalScheme);
        return LocalRedirect(AccountAccess.AfterSignIn(await signIn.CreateUserPrincipalAsync(user), Url.IsLocalUrl(returnTo) ? returnTo : null));
    }

    private async Task<IActionResult> Notice(string message)
    {
        await HttpContext.SignOutAsync(IdentityConstants.ExternalScheme);
        TempData["AuthNotice"] = message;
        return LocalRedirect("/Pages/Auth/login.html");
    }
}
