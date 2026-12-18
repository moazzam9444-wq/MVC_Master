using System.ComponentModel.DataAnnotations;

namespace KicksMvc.ViewModels;

public sealed class PitchPlannerRequest : IValidatableObject
{
    [Range(28, 120)] public decimal Width { get; set; } = 36;
    [Range(40, 160)] public decimal Length { get; set; } = 50;
    [Range(18, 90)] public decimal PitchWidth { get; set; } = 24;
    [Range(28, 120)] public decimal PitchLength { get; set; } = 38;
    [AllowedValues("5v5", "6v6", "7v7")] public string Format { get; set; } = "5v5";
    [AllowedValues("balanced", "training", "community")] public string Priority { get; set; } = "balanced";
    [StringLength(500)] public string Notes { get; set; } = "";
    public bool Benches { get; set; } = true;
    public bool Storage { get; set; } = true;
    public bool FirstAid { get; set; } = true;
    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Width - PitchWidth < 10 || Length - PitchLength < 12)
            yield return new("Leave at least 10 m across and 12 m along the site for the conceptual perimeter and facilities.", [nameof(PitchWidth), nameof(PitchLength)]);
    }
}
