using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;
public sealed record AssistantEntity(string Kind,int Id);
public sealed class AssistantConversationState
{
    public string Actor {get;set;}="guest";
    public string Intent {get;set;}="search";
    public long Turn {get;set;}
    public Dictionary<string,AssistantPreference> Provenance {get;set;}=new();
    public string? Goal {get;set;}
    public string Topic {get;set;}="none";
    public AssistantFilters Filters {get;set;}=new();
    public AssistantEntity[] Previous {get;set;}=[];
    public AssistantEntity[] Selected {get;set;}=[];
    public string? PendingRequest {get;set;}
    public string[] PendingAttributes {get;set;}=[];
}
public sealed class AssistantConversationStore(IDataProtectionProvider provider)
{
    readonly ITimeLimitedDataProtector protector=provider.CreateProtector("Kicks.Assistant.Conversation.v1").ToTimeLimitedDataProtector();
    public AssistantConversationState Read(string? token,string actor)
    {
        try{if(token!=null){var state=JsonSerializer.Deserialize<AssistantConversationState>(protector.Unprotect(token));if(state?.Actor==actor)return state;}}
        catch(Exception e)when(e is System.Security.Cryptography.CryptographicException or JsonException or FormatException){}
        return new(){Actor=actor};
    }
    public string Write(AssistantConversationState state)=>protector.Protect(JsonSerializer.Serialize(state),TimeSpan.FromMinutes(30));
}
