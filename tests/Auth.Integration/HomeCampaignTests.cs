using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;

// Runs only through TestDatabase.RequireIsolated; no changes to the manual-session database.
static class HomeCampaignTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();
  IServiceScope factoryScope()=>factory.Services.CreateScope();
  // Clean only this suite's uniquely named abandoned fixtures in the guarded disposable DB.
  using(var cleanup=factoryScope()){var users=cleanup.ServiceProvider.GetRequiredService<UserManager<User>>();foreach(var user in await users.Users.Where(u=>u.FullName.StartsWith("Campaign Test ")&&u.Email!.StartsWith("campaign-")&&u.Email.EndsWith("@example.test")).ToListAsync()){await users.RemoveFromRolesAsync(user,await users.GetRolesAsync(user));await users.DeleteAsync(user);}}
  int passed=0;void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);Console.WriteLine("PASS: "+label);passed++;}
  using var guest=factory.NewClient();
  string html=await guest.GetStringAsync("/index.html");
  Check((await guest.GetAsync("/")).StatusCode==HttpStatusCode.OK,"both original homepage routes render directly");
  Check(html.Contains("class=\"football-world\"")&&html.Contains("class=\"campaign-close\"")&&html.Contains("class=\"campaign-footer\""),"approved world and closing are rendered by the actual homepage");
  Check(!html.Contains("<iframe")&&!html.Contains("design-preview")&&!html.Contains("Phase 01")&&!html.Contains("noindex"),"homepage has no preview embedding, redirection, markers or preview paths");
  Check(html.Contains("kicks-auth-state")&&html.Contains("/js/account.js")&&html.Contains("/js/discovery-ui.js"),"existing identity/profile and assistant contracts retained");
  string Header(string page)=>Regex.Match(page,"<header class=\"navigation[\\s\\S]*?</header>").Value;
  Check(new[]{"About","Fields","Open games","Contact"}.All(x=>Header(html).Contains(">"+x+"</a>"))&&!Header(html).Contains(">Teams</a>"),"guest navigation preserves the four approved destinations");
  var ids=Regex.Matches(html,"\\bid=\"([^\"]+)\"").Select(m=>m.Groups[1].Value).ToArray();Check(ids.Length==ids.Distinct().Count(),"homepage has no duplicate IDs");
  foreach(string id in new[]{"hero-title","about","how-it-works","featured-fields","open-games","competitive-world","your-game","kicks-site-footer"})Check(ids.Contains(id),"homepage section anchor: "+id);
  var assets=Regex.Matches(html,"(?:src|href|poster)=\"(/(?:assets|js|css)/[^\"]+)\"").Select(m=>m.Groups[1].Value).Distinct().ToArray();
  foreach(var asset in assets){using var response=await guest.GetAsync(asset);Check(response.StatusCode==HttpStatusCode.OK,"asset resolves: "+asset.Split('?')[0]);}
  var destinations=Regex.Matches(html,"href=\"(/Pages/[^\"]+)\"").Select(m=>m.Groups[1].Value).Distinct().ToArray();foreach(var destination in destinations){using var response=await guest.GetAsync(destination);Check(response.StatusCode==HttpStatusCode.OK,"public CTA resolves: "+destination);}
  using(var request=new HttpRequestMessage(HttpMethod.Get,"/assets/home-campaign/media/player-polished-1080-web.mp4")){request.Headers.Range=new(0,1023);using var response=await guest.SendAsync(request);Check(response.StatusCode==HttpStatusCode.PartialContent&&(await response.Content.ReadAsByteArrayAsync()).Length==1024,"hero video supports byte ranges for reversible seeking");}
  var created=new List<int>();const string password="CampaignTest2026!";
  try{
   foreach(var role in new[]{"player","owner","admin"}){
    using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();var email="campaign-"+Guid.NewGuid().ToString("N")+"@example.test";
    var user=new User{UserName=email,Email=email,FullName="Campaign Test "+role,Status="Active",EmailConfirmed=true};var made=await users.CreateAsync(user,password);Check(made.Succeeded,"isolated "+role+" account created");created.Add(user.Id);Check((await users.AddToRoleAsync(user,role)).Succeeded,"isolated "+role+" receives existing role");
    using var client=factory.NewClient();var login=await client.GetStringAsync("/Pages/Auth/login.html");var token=WebUtility.HtmlDecode(Regex.Match(login,"name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value);
    using var signed=await client.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",email},{"Password",password},{"__RequestVerificationToken",token}}));Check(signed.StatusCode==HttpStatusCode.Redirect,role+" authenticates through unchanged login");
    var page=await client.GetStringAsync("/index.html");var state=JsonDocument.Parse(Regex.Match(page,"<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>",RegexOptions.Singleline).Groups[1].Value);
    Check(state.RootElement.GetProperty("profile").GetProperty("role").GetString()==role,role+" homepage receives server identity");
    Check(new[]{"Teams","Challenges","Tournaments"}.All(x=>Header(page).Contains(">"+x+"</a>")),role+" retains full authenticated navigation");
    using var dashboard=await client.GetAsync("/Pages/Dashboard/"+role+".html");Check(dashboard.StatusCode==HttpStatusCode.OK,role+" dashboard remains accessible");
   }
  }finally{using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();foreach(var id in created){var user=await users.FindByIdAsync(id.ToString());if(user!=null){await users.RemoveFromRolesAsync(user,await users.GetRolesAsync(user));await users.DeleteAsync(user);}}}
  Console.WriteLine("Homepage integration: "+passed+" checks passed.");
 }
}
