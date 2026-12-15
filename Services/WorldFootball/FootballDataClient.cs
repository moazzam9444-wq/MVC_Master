using System.Text.Json.Nodes;
using Microsoft.Extensions.Caching.Memory;

namespace KicksMvc.Services.WorldFootball;

public record Feed<T>(string State, T? Data = default, DateTimeOffset? Updated = null);

// Shared across transient clients and all anonymous visitors. Retain only mapped values
// for stale fallback, never raw responses or failed requests.
public sealed class WorldCache(IMemoryCache cache, TimeProvider clock)
{
    readonly Queue<DateTimeOffset> calls = new();
    readonly Dictionary<string, Task> pending = new();

    public Task<Feed<T>> Get<T>(string path, Func<Task<T>> load, Func<T, TimeSpan> ttl)
    {
        var key = "world:" + path;
        lock (pending)
        {
            var now = clock.GetUtcNow();
            var last = cache.Get<Feed<T>>(key);
            if (last is { Data: T data } && now - last.Updated < ttl(data)) return Task.FromResult(last);
            if (pending.TryGetValue(key, out var task)) return (Task<Feed<T>>)task;
            while (calls.TryPeek(out var time) && time <= now.AddMinutes(-1)) calls.Dequeue();
            Feed<T> Fallback() => last is null ? new("error") : last with { State = "stale" };
            if (calls.Count >= 8) return Task.FromResult(Fallback());
            calls.Enqueue(now);
            async Task<Feed<T>> Fetch()
            {
                await Task.Yield(); // Publish the task before a synchronous test handler can complete.
                try
                {
                    var result = new Feed<T>("ok", await load(), clock.GetUtcNow());
                    return cache.Set(key, result, TimeSpan.FromDays(2));
                }
                catch (Exception) { return Fallback(); }
                finally { lock (pending) pending.Remove(key); }
            }
            var next = Fetch();
            pending.Add(key, next);
            return next;
        }
    }
}

public sealed class FootballDataClient(HttpClient http, FootballDataSettings settings, WorldCache cache)
{
    public Task<Feed<T>> Get<T>(string path, Func<JsonNode,T> map, Func<T,TimeSpan> ttl)
    {
        if (!settings.HasKey) return Task.FromResult(new Feed<T>("offline"));
        return cache.Get(path, async () =>
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, settings.BaseUrl + path);
            request.Headers.Add("X-Auth-Token", settings.ApiKey);
            using var response = await http.SendAsync(request);
            response.EnsureSuccessStatusCode();
            var body = await response.Content.ReadAsStringAsync();
            if (body.Contains(settings.ApiKey!, StringComparison.Ordinal)) throw new InvalidDataException();
            var json = JsonNode.Parse(body) ?? throw new InvalidDataException();
            if (json["errorCode"] != null) throw new InvalidDataException();
            return map(json);
        }, ttl);
    }
}
