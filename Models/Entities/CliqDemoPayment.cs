namespace KicksMvc.Models.Entities;

// Academic simulation only. Never a bank settlement or a Stripe capture.
public sealed class CliqDemoPayment
{
    public Guid PaymentId { get; set; }
    public string MessageId { get; set; } = "KICKS-CLIQ-DEMO-" + Guid.NewGuid().ToString("N");
    public string Status { get; set; } = "Pending";
    public bool IsSimulated { get; set; } = true;
    public int Attempts { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public GatewayPayment Payment { get; set; } = null!;
    public static string Label(string status) => "CliQ demo · " + (status == "SimulatedPaid" ? "Simulated success" : status);
}
