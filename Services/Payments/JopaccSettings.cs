namespace KicksMvc.Services.Payments;

// JoPACC (CliQ) is opt-in, Development only, and only ever talks to the JoPACC sandbox.
// The sandbox needs no credentials. If it ever does, put them in user-secrets or environment variables, never in appsettings.json.
public sealed class JopaccSettings(IConfiguration configuration, IHostEnvironment environment)
{
    public bool Enabled =>
        environment.IsDevelopment()
        && configuration.GetValue<bool>("JoPacc:Enabled")
        && configuration["JoPacc:Environment"] == "Sandbox"
        && Uri.TryCreate(configuration["JoPacc:BaseUrl"], UriKind.Absolute, out var url)
        && url.Scheme == Uri.UriSchemeHttps;

    public string BaseUrl => configuration["JoPacc:BaseUrl"] ?? "";
    public string InitiationPath => configuration["JoPacc:InitiationPath"] ?? "";
    public string ConfirmationPath => configuration["JoPacc:ConfirmationPath"] ?? "";
    public int TimeoutSeconds => Math.Clamp(configuration.GetValue("JoPacc:TimeoutSeconds", 20), 5, 60);
}
