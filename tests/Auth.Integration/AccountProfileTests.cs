using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

static class AccountProfileTests
{
 public static async Task Run()
 {
  using var factory=new AuthFactory();var created=new List<int>();int passed=0;
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL: "+label);passed++;Console.WriteLine("PASS: "+label);}
  async Task<string> Token(HttpClient c){var h=await c.GetStringAsync("/index.html");return JsonDocument.Parse(Regex.Match(h,"<script id=\"kicks-auth-state\" type=\"application/json\">(.*?)</script>",RegexOptions.Singleline).Groups[1].Value).RootElement.GetProperty("token").GetString()!;}
  async Task<JsonElement> Read(HttpClient c)=>JsonDocument.Parse(await c.GetStringAsync("/api/account/profile")).RootElement.Clone();
  async Task<HttpResponseMessage> Save(HttpClient c,string stamp,bool csrf=true,bool photo=false,Dictionary<string,string>? extra=null){using var form=new MultipartFormDataContent();var values=new Dictionary<string,string>{{"Name","  حساب اختبار  "},{"Phone","+962791234567"},{"City","  Amman  "},{"Address","Test address"},{"ConcurrencyStamp",stamp},{"Id","-1"},{"Role","admin"},{"Email","injected@example.test"},{"Status","Inactive"}};if(extra!=null)foreach(var p in extra)values[p.Key]=p.Value;foreach(var p in values)form.Add(new StringContent(p.Value),p.Key);if(csrf)form.Add(new StringContent(await Token(c)),"__RequestVerificationToken");if(photo){var bytes=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jE1sAAAAASUVORK5CYII=");var content=new ByteArrayContent(bytes);content.Headers.ContentType=new("image/png");form.Add(content,"Avatar","profile.png");}return await c.PostAsync("/api/account/profile",form);}
  try{
   using var guest=factory.NewClient();using(var r=await guest.GetAsync("/api/account/profile"))Check((int)r.StatusCode is 302 or 401,"anonymous self-profile denied");
   foreach(var role in new[]{"player","owner","admin"}){
    using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();var email="profile-all-"+Guid.NewGuid().ToString("N")+"@example.test";var user=new User{FullName="Profile Test "+role,Email=email,UserName=email,Status="Active",EmailConfirmed=true};Check((await users.CreateAsync(user,"ProfileAll2026!")).Succeeded,"isolated identity "+role);created.Add(user.Id);Check((await users.AddToRoleAsync(user,role)).Succeeded,"existing role "+role);
    using var client=factory.NewClient();using(var r=await client.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",email},{"Password","ProfileAll2026!"},{"__RequestVerificationToken",await Token(client)}})))Check(r.StatusCode==HttpStatusCode.Redirect,"existing login "+role);
    var profile=await Read(client);var oldStamp=profile.GetProperty("concurrencyStamp").GetString()!;
    Check(profile.GetProperty("email").GetString()==email&&!profile.TryGetProperty("securityStamp",out _),"self-only safe response "+role);
    using(var r=await Save(client,oldStamp,csrf:false))Check(r.StatusCode==HttpStatusCode.BadRequest,"CSRF blocks write "+role);
    using(var r=await Save(client,oldStamp,photo:true))Check(r.IsSuccessStatusCode,"real SQL profile/photo save "+role);
    profile=await Read(client);Check(profile.GetProperty("name").GetString()=="حساب اختبار"&&profile.GetProperty("city").GetString()=="Amman"&&profile.GetProperty("avatar").GetString()!.StartsWith("data:image/png;base64,"),"saved Arabic details and image persist "+role);
    var current=await users.FindByIdAsync(user.Id.ToString());Check(current!.Email==email&&current.Status=="Active"&&(await users.GetRolesAsync(current)).SequenceEqual(new[]{role}),"injected identity/role/status ignored "+role);
    using(var r=await Save(client,oldStamp))Check(r.StatusCode==HttpStatusCode.Conflict,"stale edit rejected "+role);
    using(var r=await Save(client,profile.GetProperty("concurrencyStamp").GetString()!,extra:new(){{"Phone","invalid"}}))Check(r.StatusCode==HttpStatusCode.UnprocessableEntity,"validation retained "+role);
    using(var r=await Save(client,profile.GetProperty("concurrencyStamp").GetString()!,extra:new(){{"RemoveAvatar","true"}}))Check(r.IsSuccessStatusCode,"remove photo "+role);
    Check((await Read(client)).GetProperty("avatar").ValueKind==JsonValueKind.Null,"photo removal persists "+role);
    var html=await client.GetStringAsync("/Pages/Dashboard/"+role+".html");Check(html.IndexOf("/js/dashboard/owner-profile.js")<html.IndexOf("/js/dashboard.js"),"shared editor loads before profile render "+role);
    if(role!="owner"){using var denied=await client.GetAsync("/api/owner/profile");Check((int)denied.StatusCode is 302 or 403,"legacy owner API remains restricted "+role);}
   }
  }finally{using var scope=factory.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();foreach(var id in created){var u=await users.FindByIdAsync(id.ToString());if(u!=null){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}}}
  Console.WriteLine("Account profile: "+passed+" checks passed.");
 }
}
