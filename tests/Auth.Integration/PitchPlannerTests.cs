using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
static class PitchPlannerTests
{
 sealed class Provider : IHttpClientFactory
 {
  public int Calls;public string Last="";public string Mode="ok";
  public HttpClient CreateClient(string name)=>new(new Stub(this)){BaseAddress=new Uri("http://127.0.0.1:11434/")};
  sealed class Stub(Provider owner):HttpMessageHandler
  {
   protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct){
    owner.Calls++;owner.Last=await request.Content!.ReadAsStringAsync(ct);
    if(owner.Mode=="offline")return new(HttpStatusCode.ServiceUnavailable);
    if(owner.Mode=="null-content")return new(HttpStatusCode.OK){Content=JsonContent.Create(new{message=new{content=(string?)null}})};
    var content=owner.Mode=="bad"?"{\"lights\":900,\"benchSide\":\"<script>\",\"entrance\":\"south\",\"tips\":[]}":owner.Mode=="incomplete"?"{}":owner.Mode=="duplicate-tips"?"{\"lights\":8,\"benchSide\":\"west\",\"entrance\":\"north\",\"tips\":[\"glare\",\"glare\"]}":"{\"lights\":8,\"benchSide\":\"west\",\"entrance\":\"north\",\"tips\":[\"glare\",\"access\"]}";
    return new(HttpStatusCode.OK){Content=JsonContent.Create(new{message=new{content}})};
   }
  }
 }
 public static async Task Run()
 {
  TestDatabase.RequireIsolated();int count=0;
  void Check(bool b,string label){if(!b)throw new Exception("FAIL "+label);count++;Console.WriteLine("PASS "+label);}
  var fake=new Provider();using var original=new AuthFactory();
  using var app=original.WithWebHostBuilder(b=>b.ConfigureTestServices(s=>s.AddSingleton<IHttpClientFactory>(fake)));
  using var scope=app.Services.CreateScope();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();var owned=new List<User>();
  // Recover only this suite's temporary identities after an interrupted earlier run.
  var stale=await users.Users.Where(u=>u.UserName!.StartsWith("pitch-test-")&&u.FullName=="Pitch planning test"&&u.Email!.EndsWith("@example.test")).ToListAsync();
  foreach(var u in stale){await users.RemoveFromRolesAsync(u,await users.GetRolesAsync(u));await users.DeleteAsync(u);}
  const string route="/api/owner/ai-tools/pitch-plan";
  const string password="PitchPlannerTest2026!";
  async Task<(HttpClient Client,string Token)> SignIn(string role){
   var email="pitch-test-"+Guid.NewGuid().ToString("N")+"@example.test";
   var user=new User{UserName=email,Email=email,FullName="Pitch planning test",Status="Active",EmailConfirmed=true};
   Check((await users.CreateAsync(user,password)).Succeeded,"create isolated "+role);owned.Add(user);
   Check((await users.AddToRoleAsync(user,role)).Succeeded,"assign "+role);
   var client=app.CreateClient(new(){AllowAutoRedirect=false});
   var html=await client.GetStringAsync("/Pages/Auth/login.html");
   var csrf=WebUtility.HtmlDecode(Regex.Match(html,"name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value);
   using var signed=await client.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",email},{"Password",password},{"__RequestVerificationToken",csrf}}));
   Check(signed.StatusCode==HttpStatusCode.Redirect,"login "+role);
   html=await client.GetStringAsync("/Pages/Dashboard/"+role+".html");
   var state=Regex.Match(html,"<script id=\"kicks-auth-state\"[^>]*>(.*?)</script>",RegexOptions.Singleline).Groups[1].Value;
   var token=JsonDocument.Parse(state).RootElement.GetProperty("token").GetString()!;
   return(client,token);
  }
  async Task<HttpResponseMessage> Post(HttpClient client,object input,string token){
   using var r=new HttpRequestMessage(HttpMethod.Post,route){Content=JsonContent.Create(input)};
   if(token!="")r.Headers.Add("RequestVerificationToken",token);
   return await client.SendAsync(r);
  }
  try{
   using var guest=app.CreateClient(new(){AllowAutoRedirect=false});
   using(var denied=await Post(guest,new PitchPlannerRequest(),""))Check(Access.Denied(denied),"anonymous denied");
   foreach(var role in new[]{"player","admin"}){
    var (client,token)=await SignIn(role);using(client){using var denied=await Post(client,new PitchPlannerRequest(),token);Check(Access.Denied(denied),role+" denied");}
   }
   var (owner,ownerToken)=await SignIn("owner");using(owner){
    var html=await owner.GetStringAsync("/Pages/Dashboard/owner.html");
    Check(html.Contains("/js/pitch-planner.js")&&html.Contains("/js/pitch-planner-core.js")&&html.Contains("/css/dashboard/pitch-planner.css"),"owner mounts planner assets");
    using(var r=await Post(owner,new PitchPlannerRequest(),""))Check(r.StatusCode==HttpStatusCode.BadRequest,"POST requires anti-forgery");
    var input=new PitchPlannerRequest{Notes="west bench. email private@example.test password: SecretExample"};
    using(var r=await Post(owner,input,ownerToken)){
     Check(r.IsSuccessStatusCode,"active owner can request a suggestion");
     var a=await r.Content.ReadFromJsonAsync<PitchAdvice>();
     Check(a is {Source:"ai",Lights:8,BenchSide:"west",Entrance:"north"},"validated model choices returned");
     Check(r.Headers.CacheControl?.NoStore==true,"response no-store");
    }
    Check(!fake.Last.Contains("private@example.test")&&!fake.Last.Contains("SecretExample"),"notes redact credentials and email");
    Check(fake.Last.Contains("qwen2.5:7b")&&fake.Last.Contains("format"),"configured model and constrained JSON schema");
    var before=fake.Calls;
    using(var r=await Post(owner,new PitchPlannerRequest{PitchWidth=35},ownerToken))Check(r.StatusCode==HttpStatusCode.BadRequest,"insufficient perimeter rejected");
    using(var r=await Post(owner,new PitchPlannerRequest{Width=1000},ownerToken))Check(r.StatusCode==HttpStatusCode.BadRequest,"oversized site rejected");
    using(var r=await Post(owner,new PitchPlannerRequest{Notes=new string('a',501)},ownerToken))Check(r.StatusCode==HttpStatusCode.BadRequest,"oversized notes rejected");
    Check(fake.Calls==before,"invalid input never reaches model");
    foreach(var mode in new[]{"bad","incomplete","offline"}){
     fake.Mode=mode;using var r=await Post(owner,new PitchPlannerRequest(),ownerToken);var a=await r.Content.ReadFromJsonAsync<PitchAdvice>();
     Check(a is {Source:"fallback",Lights:6,BenchSide:"east",Entrance:"south"},mode+" retains a bounded starter suggestion");
    }
   }
   // Provider-shape checks need no extra HTTP requests against the production IP limiter.
   var providerService=new PitchPlannerService(fake,new ConfigurationBuilder().Build());
   fake.Mode="ok";
   foreach(var note in new[]{"Entrance on the south and benches on the east.","المدخل من الجنوب والدكك بالجهة الشرقية."}){
    var preferred=await providerService.Suggest(new(){Notes=note},default);
    Check(preferred is {Source:"ai",BenchSide:"east",Entrance:"south"},"explicit preferences override contrary generated sides: "+note);
   }
   foreach(var mode in new[]{"null-content","duplicate-tips"}){
    fake.Mode=mode;var bounded=await providerService.Suggest(new(),default);
    Check(bounded is {Source:"fallback",Lights:6,BenchSide:"east",Entrance:"south"},mode+" returns a bounded fallback");
   }
   var disabled=new PitchPlannerService(fake,new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"Assistant:DisableModel","true"}}).Build());
   var n=fake.Calls;var fallback=await disabled.Suggest(new(),default);Check(fallback.Source=="fallback"&&fake.Calls==n,"disabled model does not make requests");
  }finally{foreach(var user in owned){var existing=await users.FindByIdAsync(user.Id.ToString());if(existing!=null){await users.RemoveFromRolesAsync(existing,await users.GetRolesAsync(existing));await users.DeleteAsync(existing);}}}
  Console.WriteLine($"Pitch planner: {count} checks passed.");
 }
}
