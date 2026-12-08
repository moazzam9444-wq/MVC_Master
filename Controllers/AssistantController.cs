using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
namespace KicksMvc.Controllers;
[ApiController,Route("api/assistant"),ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
public sealed class AssistantController(AssistantConversationService conversation,AssistantDiscoveryService discovery,AssistantWebsiteReadService website):ControllerBase
{
    [HttpPost("chat"),EnableRateLimiting("assistant")]
    public async Task<IActionResult> Chat(AssistantRequest request,CancellationToken ct)
    {
        if(request.History?.Any(x=>x==null||x.Length>500)==true)return BadRequest(new{message="Invalid conversation context."});
        try{return Ok(await conversation.Reply(request,User,ct));}
        catch(Exception error)when(error is OperationCanceledException&&!HttpContext.RequestAborted.IsCancellationRequested||error is Microsoft.Data.SqlClient.SqlException or KicksMvc.Services.Activities.ActivityException or KicksMvc.Services.Bookings.BookingRuleException)
        {
            // No database diagnostics, private data or fabricated results reach the browser.
            return StatusCode(503,new{message="تعذّر قراءة البيانات الحية الآن. جرّب مجددًا؛ طلبك السابق ما زال محفوظًا. Live data is temporarily unavailable. Please retry."});
        }
    }
    [HttpPost("search"),EnableRateLimiting("assistant")]
    public async Task<IActionResult> Search(SearchRequest request,CancellationToken ct)
    {
        if(request.Filters.Kind is "teams" or "challenges")return BadRequest(new{message="Use chat or the authorized catalogue for team and challenge discovery."});
        if(request.Filters.Status=="eligible")return BadRequest(new{message="Use chat to check eligibility for your authenticated account."});
        if(request.Filters.Kind=="tournaments")return Ok(await website.Tournaments(request.Filters,request.Location,ct,request.Page,request.Size));
        return Ok(await discovery.Search(request.Filters,request.Page,request.Location,ct,request.Size));
    }
    public sealed class SearchRequest
    {
        [System.ComponentModel.DataAnnotations.Required] public AssistantFilters Filters{get;set;}=new();
        public DiscoveryLocation? Location{get;set;}
        [System.ComponentModel.DataAnnotations.Range(1,100000)]public int Page{get;set;}=1;
        [System.ComponentModel.DataAnnotations.Range(1,100)]public int Size{get;set;}=6;
    }
}
