namespace KicksMvc.Models.Entities;

// One CliQ payment sent through the JoPACC sandbox for one KICKS payment hold (GatewayPayment).
// Status steps:
//   Creating   -> the row is saved; the request to JoPACC is on its way.
//   Initiated  -> JoPACC accepted the request. This is NOT a payment yet: the player still has to approve it.
//   Confirming -> the player approved; KICKS is confirming with JoPACC and reading the result back.
//   Paid       -> JoPACC confirmed it and every detail matched the hold. Only now is the reservation confirmed.
//   Failed     -> JoPACC refused or did not answer. The hold stays, and the player can send a new request.
//   Cancelled / Expired -> the hold closed before the payment was made.
public sealed class JopaccPayment
{
    public Guid PaymentId { get; set; }
    public string EndToEndId { get; set; } = "";
    public string? MessageId { get; set; }
    public string? InstructionId { get; set; }
    public string? ConfirmationId { get; set; }
    public string Status { get; set; } = "Creating";
    public int Attempts { get; set; }
    public string? LastError { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public GatewayPayment Payment { get; set; } = null!;
}
