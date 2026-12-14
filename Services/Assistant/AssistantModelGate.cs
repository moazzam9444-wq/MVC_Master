namespace KicksMvc.Services.Assistant;

// The local model answers one request at a time, so a burst of chat messages from many visitors would
// queue for minutes. Only a few model calls run at once across the whole site; a call that cannot start
// within a short wait fails fast, and every caller already falls back to its rule-based answer.
public sealed class AssistantModelGate(int limit) : DelegatingHandler
{
    static SemaphoreSlim? gate;
    static readonly object create = new();
    public static readonly TimeSpan Wait = TimeSpan.FromSeconds(15);
    SemaphoreSlim Gate { get { lock (create) return gate ??= new SemaphoreSlim(Math.Clamp(limit, 1, 16)); } }
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (!await Gate.WaitAsync(Wait, cancellationToken))
            throw new HttpRequestException("The assistant model is busy with other requests.");
        try { return await base.SendAsync(request, cancellationToken); }
        finally { Gate.Release(); }
    }
}
