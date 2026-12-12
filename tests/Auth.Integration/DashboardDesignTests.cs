using System.Net;
using System.Text.RegularExpressions;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

// Protect the shared shell/template dependency that failed during the visual review.
static class DashboardDesignTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();int passed=0;void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);passed++;Console.WriteLine("PASS: "+label);}
  using var guest=factory.NewClient();foreach(var role in new[]{"player","owner","admin"}){using var denied=await guest.GetAsync("/Pages/Dashboard/"+role+".html");Check(denied.StatusCode==HttpStatusCode.Redirect,"anonymous "+role+" workspace denied");}
  var created=new List<int>();const string password="DashboardVisualTest2026!";
  try{foreach(var role in new[]{"player","owner","admin"}){
   using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();var email="desk-ui-"+Guid.NewGuid().ToString("N")+"@example.test";var user=new User{UserName=email,Email=email,FullName="Dashboard UI Test "+role,Status="Active",EmailConfirmed=true};Check((await users.CreateAsync(user,password)).Succeeded,"isolated "+role+" identity created");created.Add(user.Id);Check((await users.AddToRoleAsync(user,role)).Succeeded,"existing "+role+" permission assigned");
   using var client=factory.NewClient();var login=await client.GetStringAsync("/Pages/Auth/login.html");var token=WebUtility.HtmlDecode(Regex.Match(login,"name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value);using var signed=await client.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",email},{"Password",password},{"__RequestVerificationToken",token}}));Check(signed.StatusCode==HttpStatusCode.Redirect,role+" existing login works");
   var html=await client.GetStringAsync("/Pages/Dashboard/"+role+".html");foreach(var id in new[]{"workspaceSidebar","dashNav","sidebarProfile","dashboardMain","dashboardView","workspaceSkeleton","viewTitle","editorDialog","confirmDialog","dashboardLanguage"})Check(Regex.Matches(html,"id=\""+id+"\"").Count==1,role+" keeps exactly one required hook: "+id);
   Check(html.Contains("data-dashboard=\""+role+"\""),role+" presentation scope retained");Check(html.Contains("/css/dashboard/design.css"),role+" shared final component layer mounted");Check(html.IndexOf("/css/dashboard/design.css")>html.LastIndexOf("/css/dashboard/owner-profile.css"),role+" shared finish follows module styles");
   foreach(var other in new[]{"player","owner","admin"}.Where(r=>r!=role)){using var denied=await client.GetAsync("/Pages/Dashboard/"+other+".html");Check(denied.StatusCode==HttpStatusCode.Redirect,role+" cannot open "+other+" workspace");}
   var overview=await client.GetStringAsync("/dashboard/overview");Check(overview.Contains("id=\"sqlOverview\"")&&overview.Contains("data-metric="),role+" actual SQL overview and metrics render");Check(!overview.Contains("<script>"),role+" server overview contains no inline executable payload");
   var readPaths=role=="admin"?new[]{"/dashboard/records/fields","/dashboard/records/bookings","/dashboard/records/feedback","/Pages/Auth/accounts","/dashboard/settings","/payments/history"}:role=="owner"?new[]{"/owner/fields","/owner/field-amenities"}:Array.Empty<string>();foreach(var path in readPaths){using var result=await client.GetAsync(path);Check(result.StatusCode==HttpStatusCode.OK,role+" existing management endpoint: "+path);}
   foreach(var asset in new[]{"/css/dashboard/tokens.css","/css/dashboard/layout.css","/css/dashboard/design.css","/js/dashboard/workspace.js","/js/theme.js"}){using var response=await client.GetAsync(asset);Check(response.StatusCode==HttpStatusCode.OK,role+" shared asset resolves: "+asset);}
  }}finally{using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();foreach(var id in created){var user=await users.FindByIdAsync(id.ToString());if(user is not null){await users.RemoveFromRolesAsync(user,await users.GetRolesAsync(user));await users.DeleteAsync(user);}}}
  Console.WriteLine("Dashboard design: "+passed+" checks passed.");
 }
}
