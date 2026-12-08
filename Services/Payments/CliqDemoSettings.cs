namespace KicksMvc.Services.Payments;

public sealed class CliqDemoSettings(IConfiguration configuration, IHostEnvironment environment)
{
    // Opt-in, Development only. No production bank connection or credentials.
    public bool Enabled => environment.IsDevelopment() && configuration.GetValue<bool>("CliqDemo:Enabled");
}
