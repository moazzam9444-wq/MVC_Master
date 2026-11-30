using System.ComponentModel.DataAnnotations;

namespace KicksMvc.ViewModels;

public sealed class GoogleRegistrationInput
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = "";

    [Required, RegularExpression("^(player|owner)$")]
    public string Role { get; set; } = "player";

    public IFormFile? OwnerProof { get; set; }
}

public sealed class GoogleLinkInput
{
    [Required, StringLength(128)]
    public string Password { get; set; } = "";
}

public sealed record GoogleCompletionViewModel(string Email, bool LinkExisting,
    GoogleRegistrationInput Registration);
