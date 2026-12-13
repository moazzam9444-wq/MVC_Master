using System.Net;
using System.Security.Claims;
using System.Text.Encodings.Web;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

static class CommunityVisibilityTests
{
 public static async Task Run()
 {
  using var factory=new CommunityViewerFactory();using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();
  Directory.CreateDirectory(".local/community-visibility/responses");
  var before=await Snapshot(db);var marker="visibility-"+Guid.NewGuid().ToString("N");int? fixtureId=null;int checks=0;
  void Check(bool ok,string name){if(!ok)throw new Exception("FAIL: "+name);checks++;Console.WriteLine("PASS: "+name);}
  var players=await db.Teams.AsNoTracking().OrderBy(t=>t.Id).Select(t=>new{t.Id,t.CaptainId}).Take(2).ToListAsync();if(players.Count<2)throw new Exception("Two pre-existing isolated fixture teams are required.");
  try
  {
   var fixture=new Challenge{HostTeamId=players[0].Id,OpponentTeamId=players[1].Id,PostedBy=players[0].CaptainId,StartsAt=new DateTimeOffset(DateTime.UtcNow.Date.AddDays(3).AddHours(14),TimeSpan.Zero),DurationMinutes=60,PaymentMode="Legacy full",City="Amman",Format="5v5",Note=marker};db.Challenges.Add(fixture);await db.SaveChangesAsync();fixtureId=fixture.Id;
   foreach(var role in new[]{"admin","owner","player"})
   {
    var id=role=="player"?players[0].CaptainId:await db.UserRoles.Where(ur=>db.Roles.Any(r=>r.Id==ur.RoleId&&r.Name==role)&&db.Users.Any(u=>u.Id==ur.UserId&&u.Status=="Active")).Select(ur=>ur.UserId).FirstAsync();
    using var client=factory.CreateClient(new WebApplicationFactoryClientOptions{AllowAutoRedirect=false});client.DefaultRequestHeaders.Add("X-Community-Test-Role",role);client.DefaultRequestHeaders.Add("X-Community-Test-Id",id.ToString());
    foreach(var path in new[]{"/Pages/Teams/teams.html","/Pages/Challenges/challenges.html"}){var r=await client.GetAsync(path);Check(r.StatusCode==HttpStatusCode.OK,role+" opens "+path);var html=await r.Content.ReadAsStringAsync();File.WriteAllText(".local/community-visibility/responses/"+role+(path.Contains("Teams")?"-teams.html":"-challenges.html"),html);Check(html.Contains(role=="player"?"data-kind=\"challenges\"":"data-kind=\"challenges\"")||path.Contains("Teams")&&html.Contains("team-results"),role+" gets full page content");}
    var listText=await client.GetStringAsync("/api/teams");File.WriteAllText(".local/community-visibility/responses/"+role+"-teams.json",listText);var list=JsonDocument.Parse(listText).RootElement;Check(list.GetProperty("items").GetArrayLength()>0,role+" sees teams");
    var teamText=await client.GetStringAsync("/api/teams/"+players[0].Id);File.WriteAllText(".local/community-visibility/responses/"+role+"-team.json",teamText);var team=JsonDocument.Parse(teamText).RootElement;Check(team.GetProperty("members").GetArrayLength()>0,role+" sees members");
    var challengeText=await client.GetStringAsync("/api/challenges?Mode=browse");File.WriteAllText(".local/community-visibility/responses/"+role+"-challenges.json",challengeText);var challenges=JsonDocument.Parse(challengeText).RootElement;var listed=challenges.GetProperty("items").EnumerateArray().Any(x=>x.GetProperty("id").GetInt32()==fixture.Id);
    if(role=="owner"){Check(!listed,"owner does not see a challenge aimed at another team");using(var hidden=await client.GetAsync("/api/challenges/"+fixture.Id))Check(hidden.StatusCode==HttpStatusCode.NotFound,"owner cannot open a challenge aimed at another team");Check(!team.GetProperty("isCaptain").GetBoolean()&&!team.GetProperty("isMember").GetBoolean()&&team.GetProperty("requests").GetArrayLength()==0,role+" has no captain controls/private requests");continue;}
    Check(listed,role+" sees challenge");
    var detailText=await client.GetStringAsync("/api/challenges/"+fixture.Id);File.WriteAllText(".local/community-visibility/responses/"+role+"-challenge.json",detailText);var detail=JsonDocument.Parse(detailText).RootElement;Check(detail.GetProperty("id").GetInt32()==fixture.Id,role+" opens challenge details");
    if(role=="player"){Check(detail.GetProperty("canWithdraw").GetBoolean(),"player captain retains Withdraw permission");Check(team.GetProperty("isCaptain").GetBoolean(),"player captain retains team controls");continue;}
    Check(!team.GetProperty("isCaptain").GetBoolean()&&!team.GetProperty("isMember").GetBoolean()&&team.GetProperty("requests").GetArrayLength()==0,role+" has no captain controls/private requests");
    Check(detail.GetProperty("readOnly").GetBoolean()&&!detail.GetProperty("canRespond").GetBoolean()&&!detail.GetProperty("canWithdraw").GetBoolean(),role+" challenge is read-only");
    Check(!detail.TryGetProperty("note",out _)&&!detail.TryGetProperty("paymentUrl",out _)&&!detail.TryGetProperty("payment",out _)&&!detail.TryGetProperty("version",out _),role+" receives no private messages/payment URLs/action tokens");
    var htmlToken=await client.GetStringAsync("/index.html");var match=System.Text.RegularExpressions.Regex.Match(htmlToken,"<script id=\"kicks-auth-state\"[^>]*>(.*?)</script>",System.Text.RegularExpressions.RegexOptions.Singleline);var token=JsonDocument.Parse(match.Groups[1].Value).RootElement.GetProperty("token").GetString()!;
    foreach(var path in new[]{"/teams","/teams/"+players[0].Id+"/join","/teams/"+players[0].Id+"/edit","/teams/"+players[0].Id+"/leave","/teams/"+players[0].Id+"/transfer/"+id,"/challenges","/challenges/"+fixture.Id+"/accept","/challenges/"+fixture.Id+"/withdraw"})
    {using var response=await client.PostAsync(path,new FormUrlEncodedContent(new Dictionary<string,string>{{"__RequestVerificationToken",token}}));Check(response.StatusCode==HttpStatusCode.Forbidden||response.StatusCode==HttpStatusCode.Redirect&&response.Headers.Location!.ToString().Contains("access-denied"),role+" blocked on POST "+path);}
   }
   using(var guest=factory.CreateClient(new WebApplicationFactoryClientOptions{AllowAutoRedirect=false}))
   {
    foreach(var path in new[]{"/Pages/Teams/teams.html","/Pages/Challenges/challenges.html","/api/teams","/api/challenges"})
    {using var response=await guest.GetAsync(path);Check(response.StatusCode==HttpStatusCode.OK,"guest can browse "+path);}
    var team=JsonDocument.Parse(await guest.GetStringAsync("/api/teams/"+players[0].Id)).RootElement;
    Check(!team.TryGetProperty("version",out _)&&!team.TryGetProperty("captainId",out _),"guest receives no team action token or captain ID");
    Check(team.GetProperty("requests").GetArrayLength()==0&&!team.GetProperty("isCaptain").GetBoolean()&&!team.GetProperty("isMember").GetBoolean(),"guest receives no membership requests or management rights");
    Check(team.GetProperty("members").EnumerateArray().All(m=>!m.TryGetProperty("id",out _)),"public roster omits account IDs");
    Check(!JsonDocument.Parse(await guest.GetStringAsync("/api/challenges")).RootElement.GetProperty("items").EnumerateArray().Any(x=>x.GetProperty("id").GetInt32()==fixtureId),"guest list omits a challenge aimed at another team");
    using(var hidden=await guest.GetAsync("/api/challenges/"+fixtureId))Check(hidden.StatusCode==HttpStatusCode.NotFound,"guest cannot open a challenge aimed at another team");
    var catalogue=JsonDocument.Parse(await guest.GetStringAsync("/api/teams?Tab=requests")).RootElement;
    Check(catalogue.GetProperty("myTeam").ValueKind==JsonValueKind.Null&&catalogue.GetProperty("pendingRequests").GetInt32()==0,"guest cannot request personal team data");
    var html=await guest.GetStringAsync("/index.html");var match=System.Text.RegularExpressions.Regex.Match(html,"<script id=\"kicks-auth-state\"[^>]*>(.*?)</script>",System.Text.RegularExpressions.RegexOptions.Singleline);var token=JsonDocument.Parse(match.Groups[1].Value).RootElement.GetProperty("token").GetString()!;
    foreach(var path in new[]{"/teams","/teams/"+players[0].Id+"/join","/teams/"+players[0].Id+"/edit","/teams/"+players[0].Id+"/leave","/teams/"+players[0].Id+"/logo","/challenges","/challenges/"+fixtureId+"/accept","/challenges/"+fixtureId+"/withdraw"})
    {using var response=await guest.PostAsync(path,new FormUrlEncodedContent(new Dictionary<string,string>{{"__RequestVerificationToken",token}}));Check(response.StatusCode==HttpStatusCode.Unauthorized||response.StatusCode==HttpStatusCode.Forbidden||response.StatusCode==HttpStatusCode.Redirect&&response.Headers.Location!.ToString().Contains("login"),"guest blocked on POST "+path);}
   }
  }
  finally
  {
   if(fixtureId is int id){db.ChangeTracker.Clear();await db.Challenges.Where(c=>c.Id==id&&c.Note==marker).ExecuteDeleteAsync();}
   Check(before==await Snapshot(db),"every isolated database table retains its original count and checksum");
  }
  Console.WriteLine($"Completed {checks} community visibility checks.");
 }
 static async Task<string> Snapshot(KicksDbContext db)
 {
  await db.Database.OpenConnectionAsync();var conn=db.Database.GetDbConnection();using var tables=conn.CreateCommand();tables.CommandText="SELECT QUOTENAME(s.name)+'.'+QUOTENAME(t.name) FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id ORDER BY s.name,t.name";var names=new List<string>();using(var reader=await tables.ExecuteReaderAsync())while(await reader.ReadAsync())names.Add(reader.GetString(0));var rows=new List<string>();foreach(var name in names){using var command=conn.CreateCommand();command.CommandText=$"SELECT COUNT_BIG(*), CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM {name}";using var reader=await command.ExecuteReaderAsync();await reader.ReadAsync();rows.Add(name+":"+reader.GetValue(0)+":"+reader.GetValue(1));}return string.Join("|",rows);
 }
}
sealed class CommunityViewerFactory:WebApplicationFactory<KicksMvc.Controllers.AuthController>
{
 protected override void ConfigureWebHost(IWebHostBuilder builder)
 {
  builder.UseContentRoot(Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"../../../../../"))).UseEnvironment("Development").UseSetting("ConnectionStrings:DefaultConnection",TestDatabase.ConnectionString);
  builder.ConfigureLogging(logging=>logging.ClearProviders());builder.ConfigureTestServices(services=>services.AddAuthentication(o=>o.DefaultAuthenticateScheme="CommunityTest").AddScheme<AuthenticationSchemeOptions,CommunityViewerHandler>("CommunityTest",null));
 }
}
sealed class CommunityViewerHandler(IOptionsMonitor<AuthenticationSchemeOptions> o,ILoggerFactory l,UrlEncoder e):AuthenticationHandler<AuthenticationSchemeOptions>(o,l,e)
{
 protected override Task<AuthenticateResult> HandleAuthenticateAsync()
 {
  var role=Request.Headers["X-Community-Test-Role"].ToString();var id=Request.Headers["X-Community-Test-Id"].ToString();if(!new[]{"admin","owner","player"}.Contains(role)||!int.TryParse(id,out _))return Task.FromResult(AuthenticateResult.NoResult());
  return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(new ClaimsIdentity(new[]{new Claim(ClaimTypes.NameIdentifier,id),new Claim(ClaimTypes.Role,role)},Scheme.Name)),Scheme.Name)));
 }
}
