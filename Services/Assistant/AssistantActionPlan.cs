using KicksMvc.ViewModels;
namespace KicksMvc.Services.Assistant;
[System.Text.Json.Serialization.JsonConverter(typeof(System.Text.Json.Serialization.JsonStringEnumConverter))]
public enum AssistantOperation { Guide, Compare, Recommend, Search, Private, Clarify, Outside, Greet }
[System.Text.Json.Serialization.JsonConverter(typeof(System.Text.Json.Serialization.JsonStringEnumConverter))]
public enum AssistantGoal { None, PlayWithExistingPlayers, JoinTeamMembership, ReserveField, OrganizeGame, CompeteInTournament, InviteOpponent }
public sealed class AssistantAction
{
 public AssistantGoal Goal {get;set;}
 public AssistantOperation Type {get;set;}=AssistantOperation.Clarify;
 public string RequestQuote {get;set;}="";
 public string Target {get;set;}="features";
 public string? Kind {get;set;}
 public string[] Topics {get;set;}=[];
 public FilterChange[] Updates {get;set;}=[];
 public string[] Missing {get;set;}=[];
 public string Selection {get;set;}="none";
 public string[] Attributes {get;set;}=[];
 public int? Players {get;set;}
}
public sealed class AssistantActionPlan
{
 [System.Text.Json.Serialization.JsonIgnore] public string? OriginalGoalQuote {get;set;}
 [System.Text.Json.Serialization.JsonIgnore] public AssistantAction[]? Proposed {get;set;}
 public string Context {get;set;}="new";
 public string? GoalQuote {get;set;}
 public AssistantAction[] Actions {get;set;}=[];
 public string Source {get;set;}="ollama";
 public string? Failure {get;set;}
}
public sealed record AssistantPreference(string? Value,string Origin,long Turn,string Action);
public sealed record AssistantActionReceipt(string Type,string? Kind,AssistantFilters Filters,int Count,string[] Evidence,string[] Rejected,string Status="executed");
public sealed record AssistantExecutionTrace(string Model,string Embedding,string Source,long LatencyMs,AssistantAction[] Proposed,AssistantActionReceipt[] Executed);
