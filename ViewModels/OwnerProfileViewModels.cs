using System.ComponentModel.DataAnnotations;

namespace KicksMvc.ViewModels;

// Deliberately excludes account ID, email, roles and account approval/security settings.
public sealed class OwnerProfileInput
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string Name { get; set; } = "";

    [StringLength(30), RegularExpression(@"^(?=(?:[^\p{Nd}]*\p{Nd}){5})\+?[\p{Nd} ()\-.]{5,30}$", ErrorMessage = "Enter a valid phone number, or leave it blank.")]
    public string? Phone { get; set; }

    [StringLength(100)]
    public string? City { get; set; }

    [StringLength(300)]
    public string? Address { get; set; }

    [Required, StringLength(100)]
    public string ConcurrencyStamp { get; set; } = "";

    public IFormFile? Avatar { get; set; }
    public bool RemoveAvatar { get; set; }
}
