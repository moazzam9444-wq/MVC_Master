using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace KicksMvc.Services.Payments;

// What JoPACC says about one payment instruction.
public sealed record JopaccInstruction(string MessageId, string InstructionId, string EndToEndId, decimal Amount, string Currency, string Result, string TotalResult)
{
    static readonly string[] AcceptedResults = ["Accepted", "ACCP", "ACSC", "AcceptedSettlementCompleted"];
    public bool IsAccepted => AcceptedResults.Contains(Result) && AcceptedResults.Contains(TotalResult);
}

// JoPACC refused the request, did not answer in time, or answered with something we cannot read.
// The message is safe to show; the raw JoPACC response only goes to the server log.
public sealed class JopaccException(string message) : Exception(message);

// Talks to the JoPACC Payment Initiation Service (PIS) sandbox. It only sends and reads; JopaccPaymentService decides what a result means.
public sealed class JopaccClient(HttpClient http, JopaccSettings settings, ILogger<JopaccClient> logger)
{
    // Step 1: ask JoPACC to start a CliQ payment.
    public async Task<JopaccInstruction> Initiate(decimal amountJod, string endToEndId, string reference, string idempotencyKey)
    {
        var body = new
        {
            groupHeader = Header(amountJod),
            instructionsInfo = new[]
            {
                new
                {
                    trxAmount = Money(amountJod),
                    identifications = new { endToEnd = endToEndId },
                    remittanceInformation = new { unstructured = new[] { reference } }
                }
            }
        };
        using var json = await Send(HttpMethod.Post, settings.InitiationPath, body, idempotencyKey);
        return ReadInstruction(json.RootElement);
    }

    // Step 2: confirm the instruction the player approved. Returns JoPACC's confirmation id.
    public async Task<string> Confirm(decimal amountJod, string instructionId, string idempotencyKey)
    {
        var body = new
        {
            groupHeader = Header(amountJod),
            confirmationInfo = new[] { new { instructionId, trxAmount = Money(amountJod) } }
        };
        using var json = await Send(HttpMethod.Post, settings.ConfirmationPath, body, idempotencyKey);
        var root = json.RootElement;
        var result = Text(root, "totalResult");
        if (result is not ("Accepted" or "ACCP" or "ACSC"))
            throw new JopaccException("JoPACC did not accept the confirmation.");
        return Text(root, "confirmationId");
    }

    // Step 3: read the payment back from JoPACC.
    public async Task<JopaccInstruction> Status(string messageId)
    {
        using var json = await Send(HttpMethod.Get, settings.InitiationPath + "/" + Uri.EscapeDataString(messageId), null, null);
        return ReadInstruction(json.RootElement);
    }

    // The same text always gives the same key, so a retried request cannot create a second payment.
    public static string IdempotencyKey(string text) =>
        new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(text)).AsSpan(0, 16)).ToString();

    static object Header(decimal amountJod) => new
    {
        batchBooking = "true",
        numberOfTrx = "1",
        paymentMethod = "DOMESTIC.CLIQ",
        totalTrxAmount = Money(amountJod),
        batchPurpose = "PIS.IPS.Initiation.ecom"
    };

    static object Money(decimal amountJod) => new { amount = amountJod, currency = "JOD" };

    async Task<JsonDocument> Send(HttpMethod method, string path, object? body, string? idempotencyKey)
    {
        using var request = new HttpRequestMessage(method, settings.BaseUrl.TrimEnd('/') + path);
        request.Headers.Add("x-interactions-id", Guid.NewGuid().ToString());
        if (idempotencyKey is not null) request.Headers.Add("x-idempotency-key", idempotencyKey);
        if (body is not null) request.Content = JsonContent.Create(body);

        HttpResponseMessage response;
        try
        {
            response = await http.SendAsync(request);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning("JoPACC sandbox did not answer {Method} {Path}: {Reason}", method, path, e.GetType().Name);
            throw new JopaccException("JoPACC did not answer in time.");
        }

        using (response)
        {
            var text = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("JoPACC sandbox refused {Method} {Path} with {Status}: {Body}", method, path, (int)response.StatusCode, text.Length > 500 ? text[..500] : text);
                throw new JopaccException("JoPACC refused the request.");
            }
            try
            {
                return JsonDocument.Parse(text);
            }
            catch (JsonException)
            {
                throw new JopaccException("JoPACC sent an answer KICKS could not read.");
            }
        }
    }

    static JopaccInstruction ReadInstruction(JsonElement root)
    {
        try
        {
            var instruction = root.GetProperty("instructionsInfo")[0];
            var amount = instruction.GetProperty("trxAmount");
            return new(
                Text(root, "messageId"),
                Text(instruction, "instructionId"),
                Text(instruction.GetProperty("identifications"), "endToEnd"),
                amount.GetProperty("amount").GetDecimal(),
                Text(amount, "currency"),
                Text(instruction, "result"),
                Text(root, "totalResult"));
        }
        catch (Exception e) when (e is KeyNotFoundException or InvalidOperationException or IndexOutOfRangeException or FormatException)
        {
            throw new JopaccException("JoPACC sent an answer KICKS could not read.");
        }
    }

    static string Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString()! : "";
}
