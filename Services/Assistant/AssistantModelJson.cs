using System.Text.Json;

namespace KicksMvc.Services.Assistant;

// Treat a malformed local-provider envelope exactly like invalid generated JSON.
// In particular, null content must enter the bounded fallback, not raise a 500.
public static class AssistantModelJson
{
    public static string Content(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object
            || !root.TryGetProperty("message", out var message) || message.ValueKind != JsonValueKind.Object
            || !message.TryGetProperty("content", out var content) || content.ValueKind != JsonValueKind.String
            || string.IsNullOrWhiteSpace(content.GetString()))
            throw new JsonException("Invalid assistant response envelope.");
        return content.GetString()!;
    }
}
