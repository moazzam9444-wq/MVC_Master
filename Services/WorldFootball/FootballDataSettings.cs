namespace KicksMvc.Services.WorldFootball;

public sealed class FootballDataSettings
{
    public const string Endpoint = "https://api.football-data.org/v4";
    public bool Enabled { get; init; }
    public string BaseUrl { get; init; } = Endpoint;
    public string? ApiKey { internal get; init; }
    public bool HasKey => Enabled && BaseUrl == Endpoint && !string.IsNullOrWhiteSpace(ApiKey);

    public static FootballDataSettings Load(IConfiguration config)
    {
        using var secrets = new ConfigurationBuilder().AddUserSecrets<FootballDataSettings>(optional: true).Build() as ConfigurationRoot;
        return new()
        {
            Enabled = config.GetValue<bool>("FootballData:Enabled"),
            BaseUrl = config["FootballData:BaseUrl"]?.TrimEnd('/') ?? Endpoint,
            ApiKey = secrets?["FootballData:ApiKey"]?.Trim()
        };
    }
}
