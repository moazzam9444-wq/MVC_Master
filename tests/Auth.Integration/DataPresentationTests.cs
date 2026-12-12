using System.Net;
using System.Text.RegularExpressions;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

// Every mutation is limited to TestDatabase.RequireIsolated() by the test entry point.
static class DataPresentationTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();var created=new List<int>();int passed=0;
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);passed++;Console.WriteLine("PASS: "+label);}
  try{
   using var guest=factory.NewClient();
   foreach(var path in new[]{"/index.html","/Pages/Auth/login.html"}){var html=await guest.GetStringAsync(path);Check(!html.Contains("name=\"kicks-data-presentation\""),"protected home/auth excluded: "+path);}
   foreach(var path in new[]{"/Pages/Fields/fields.html","/Pages/Fields/field-details.html?id=1","/Pages/OpenGames/open-games.html","/Pages/Teams/teams.html","/Pages/Challenges/challenges.html","/Pages/Tournaments/tournaments.html"}){
    using var response=await guest.GetAsync(path);if(response.StatusCode!=HttpStatusCode.OK){Check(response.StatusCode==HttpStatusCode.NotFound,"existing missing detail remains missing: "+path);continue;}
    var html=await response.Content.ReadAsStringAsync();Check(html.Contains("name=\"kicks-data-presentation\""),"public content opted in: "+path);Check(Regex.Matches(html,"src=\"/js/data-pager.js").Count==1,"one shared pager dependency: "+path);
   }
   foreach(var role in new[]{"player","owner","admin"}){
    using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();var email="data-ui-"+Guid.NewGuid().ToString("N")+"@example.test";
    var user=new User{UserName=email,Email=email,FullName="Data Presentation Test "+role,Status="Active",EmailConfirmed=true};
    Check((await users.CreateAsync(user,"DashboardVisualTest2026!")).Succeeded,"isolated identity: "+role);created.Add(user.Id);Check((await users.AddToRoleAsync(user,role)).Succeeded,"existing role: "+role);
    using var client=factory.NewClient();var form=await client.GetStringAsync("/Pages/Auth/login.html");var token=WebUtility.HtmlDecode(Regex.Match(form,"name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value);
    using var login=await client.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",email},{"Password","DashboardVisualTest2026!"},{"__RequestVerificationToken",token}}));Check(login.StatusCode==HttpStatusCode.Redirect,"unchanged login: "+role);
    var dashboard=await client.GetStringAsync("/Pages/Dashboard/"+role+".html");Check(dashboard.Contains("name=\"kicks-data-presentation\""),"content scope: "+role);Check(dashboard.IndexOf("/css/data-presentation.css")>dashboard.IndexOf("/css/dashboard/chrome.css"),"component layer follows protected chrome: "+role);
    var paths=role=="admin"?new[]{"/Pages/Auth/accounts","/dashboard/records/fields","/dashboard/records/bookings","/dashboard/records/feedback","/payments/history"}:role=="owner"?new[]{"/owner/fields","/bookings"}:new[]{"/bookings"};
    foreach(var path in paths){
     using var response=await client.GetAsync(path);Check(response.StatusCode==HttpStatusCode.OK,"existing read endpoint: "+role+path);var html=await response.Content.ReadAsStringAsync();
     Check(html.Contains("data-no-pagination"),"server dataset never client-paged: "+path);Check(html.Contains("data-kx-pager"),"shared server pager: "+path);
     Check(html.Contains(">Previous</button>")&&html.Contains(">Next</button>"),"boundary controls: "+path);Check(html.Contains("aria-current=\"page\""),"one active page: "+path);
     Check(html.Contains("Showing "),"record range: "+path);Check(Regex.IsMatch(html,"<button[^>]+data-[a-z-]+-page=\"1\""),"actual hook attribute renders: "+path);
    }
    foreach(var asset in new[]{"/css/data-presentation.css","/js/data-pager.js","/js/data-presentation.js","/js/table-pagination.js"}){using var r=await client.GetAsync(asset);Check(r.StatusCode==HttpStatusCode.OK,"asset resolves: "+asset);}
   }
  }finally{using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();foreach(var id in created){var u=await users.FindByIdAsync(id.ToString());if(u is not null){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}}}
  Console.WriteLine("Data presentation: "+passed+" checks passed.");
 }
}
