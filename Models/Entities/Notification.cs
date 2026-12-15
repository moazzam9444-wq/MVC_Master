namespace KicksMvc.Models.Entities;

public sealed class Notification
{
    public long Id { get; set; }
    public int UserId { get; set; }
    public required string Type { get; set; }
    public required string Data { get; set; }
    public required string Link { get; set; }
    public DateTimeOffset? ReadAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}
