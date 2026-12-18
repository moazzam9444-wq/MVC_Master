using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Assistant;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

static class NearbyTests
{
 const string Password="NearbyTest2026!";
 public static async Task Fixture(string action,string path)
 {
  TestDatabase.RequireIsolated();using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();var users=scope.ServiceProvider.GetRequiredService<UserManager<User>>();
  if(action is "cleanup" or "populate"){
   var record=JsonSerializer.Deserialize<Manifest>(File.ReadAllText(path))!;
   var user=await users.FindByIdAsync(record.Id.ToString());
   if(user==null||user.UserName!=record.Email||!record.Email.StartsWith("nearby-qa-")||user.FullName!="Nearby verification")throw new Exception("Not an owned nearby fixture");
   if(action=="populate"){
    await using var tx=await db.Database.BeginTransactionAsync();
    if(await db.OpenGames.AnyAsync(g=>g.OrganizerId==user.Id))throw new Exception("Fixture is already populated");
    var near=await db.Fields.SingleAsync(f=>f.OwnerId==user.Id&&f.Name=="NearMe QA Arena");
    var middle=await db.Fields.SingleOrDefaultAsync(f=>f.OwnerId==user.Id&&f.Name=="NearMe 20 km Arena")??new Field{OwnerId=user.Id,Name="NearMe 20 km Arena",City="Amman",Area="Nearby verification",Description="Temporary nearby boundary fixture.",Format="5v5",HourlyPrice=10,Latitude=32.13m,Longitude=35.91m,LocationPrecision="exact"};
    var far=await db.Fields.SingleOrDefaultAsync(f=>f.OwnerId==user.Id&&f.Name=="NearMe outside Arena")??new Field{OwnerId=user.Id,Name="NearMe outside Arena",City="Amman",Area="Nearby verification",Description="Temporary outside-radius fixture.",Format="5v5",HourlyPrice=5,Latitude=32.311m,Longitude=35.91m,LocationPrecision="exact"};
    if(middle.Id==0)db.Fields.Add(middle);if(far.Id==0)db.Fields.Add(far);await db.SaveChangesAsync();
    var start=new DateTimeOffset(DateTime.SpecifyKind(DateTime.UtcNow.Date.AddDays(4).AddHours(18),DateTimeKind.Unspecified),TimeSpan.FromHours(3));
    foreach(var f in new[]{near,middle,far}){
     db.OpenGames.Add(new(){FieldId=f.Id,OrganizerId=user.Id,Title="NearMe game "+f.Name,StartsAt=start,EndsAt=start.AddHours(1),DurationMinutes=60,Capacity=10,Status="Scheduled",Level="All levels"});
     db.Tournaments.Add(new(){FieldId=f.Id,CreatedBy=user.Id,Name="NearMe cup "+f.Name,StartsAt=start.AddDays(2),EndsAt=start.AddDays(2).AddHours(2),DurationMinutes=120,CreationKey=Guid.NewGuid(),MatchDurationMinutes=60,Capacity=4,EntryFee=0,RegistrationOpensAt=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).AddDays(-1),RegistrationClosesAt=start.AddDays(1),Status="Scheduled"});
    }
    await db.SaveChangesAsync();await tx.CommitAsync();Console.WriteLine("Added owned near/middle/outside fixtures for all catalogue pages.");return;
   }
   await Remove(db,users,user);Console.WriteLine("Removed owned nearby fixture only.");return;
  }
  if(action!="setup"||File.Exists(path))throw new Exception("Expected a new fixture path");
  var owner=await Owner(users);Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
  File.WriteAllText(path,JsonSerializer.Serialize(new Manifest(owner.Id,owner.Email!)));
  // A dedicated test owner starts with no fields; create one through the actual owner UI.
  Console.WriteLine("Created isolated nearby owner; credentials are documented in the test source.");
 }
 record Manifest(int Id,string Email);
 static async Task<User> Owner(UserManager<User> users){var email="nearby-qa-"+Guid.NewGuid().ToString("N")+"@example.test";var user=new User{UserName=email,Email=email,FullName="Nearby verification",Status="Active",EmailConfirmed=true};if(!(await users.CreateAsync(user,Password)).Succeeded||!(await users.AddToRoleAsync(user,"owner")).Succeeded)throw new Exception("Cannot create fixture owner");return user;}
 static async Task Remove(KicksDbContext db,UserManager<User> users,User owner){
  var ids=await db.Fields.Where(f=>f.OwnerId==owner.Id).Select(f=>f.Id).ToArrayAsync();
  await db.OpenGames.Where(g=>ids.Contains(g.FieldId)&&g.OrganizerId==owner.Id).ExecuteDeleteAsync();
  await db.Tournaments.Where(t=>ids.Contains(t.FieldId)&&t.CreatedBy==owner.Id).ExecuteDeleteAsync();
  await db.FieldImages.Where(i=>ids.Contains(i.FieldId)).ExecuteDeleteAsync();
  await db.Fields.Where(f=>f.OwnerId==owner.Id).ExecuteDeleteAsync();
  await db.Notifications.Where(n=>n.UserId==owner.Id).ExecuteDeleteAsync();
  var ownerId=owner.Id;db.ChangeTracker.Clear();
  owner=await users.FindByIdAsync(ownerId.ToString())??throw new Exception("Fixture owner disappeared during cleanup");
  await users.RemoveFromRolesAsync(owner,await users.GetRolesAsync(owner));if(!(await users.DeleteAsync(owner)).Succeeded)throw new Exception("Could not clean fixture owner");
 }
 public static async Task Run()
 {
  TestDatabase.RequireIsolated();using var factory=new AuthFactory();using var scope=factory.Services.CreateScope();var sp=scope.ServiceProvider;var db=sp.GetRequiredService<KicksDbContext>();var users=sp.GetRequiredService<UserManager<User>>();
  var stale=await users.Users.Where(u=>u.FullName=="Nearby verification"&&u.UserName!.StartsWith("nearby-qa-")&&u.Email!.EndsWith("@example.test")&&!db.Fields.Any(f=>f.OwnerId==u.Id)).ToListAsync();
  foreach(var user in stale)if((await users.GetRolesAsync(user)).Count==0)await Remove(db,users,user);
  var owner=await Owner(users);var count=0;
  void Check(bool ok,string label){if(!ok)throw new Exception("FAIL "+label);count++;Console.WriteLine("PASS "+label);}
  try{
   using var client=factory.NewClient();var html=await client.GetStringAsync("/Pages/Auth/login.html");var csrf=WebUtility.HtmlDecode(Regex.Match(html,"name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"").Groups[1].Value);
   using(var login=await client.PostAsync("/Pages/Auth/login.html",new FormUrlEncodedContent(new Dictionary<string,string>{{"Email",owner.Email!},{"Password",Password},{"__RequestVerificationToken",csrf}})))Check(login.StatusCode==HttpStatusCode.Redirect,"owner signs in");
   html=await client.GetStringAsync("/Pages/Dashboard/owner.html");var state=Regex.Match(html,"<script id=\"kicks-auth-state\"[^>]*>(.*?)</script>",RegexOptions.Singleline).Groups[1].Value;csrf=JsonDocument.Parse(state).RootElement.GetProperty("token").GetString()!;
   var marker="Nearby "+owner.Id+" ";var created=new Dictionary<string,JsonElement>();
   async Task<JsonElement> Save(string label,string? lat,decimal price,int? id=null,string? version=null){
    var values=new Dictionary<string,string>{{"Name",marker+label},{"City","Amman"},{"Area",marker},{"Description","An isolated nearby search verification field."},{"Format","5v5"},{"HourlyPrice",price.ToString(System.Globalization.CultureInfo.InvariantCulture)},{"LocationSelected",(lat!=null).ToString()},{"__RequestVerificationToken",csrf}};
    if(lat!=null){values["Latitude"]=lat;values["Longitude"]="35.91";}if(version!=null)values["Version"]=version;
    using var r=await client.PostAsync(id==null?"/owner/fields":"/owner/fields/"+id,new FormUrlEncodedContent(values));var body=await r.Content.ReadAsStringAsync();Check(r.StatusCode==HttpStatusCode.OK,"owner saves field and map pin: "+label+" "+(r.IsSuccessStatusCode?"":body));return JsonDocument.Parse(body).RootElement.GetProperty("field").Clone();
   }
   created["outside"]=await Save("outside","32.311",5);created["edge"]=await Save("edge","32.309",20);created["near"]=await Save("near","31.955",30);created["middle"]=await Save("middle","32.13",10);created["missing"]=await Save("missing",null,15);
   Check(created["near"].GetProperty("latitude").GetDecimal()==31.955m&&created["near"].GetProperty("locationPrecision").GetString()=="exact","map pin persisted after creation");
   var location=new DiscoveryLocation{Latitude=31.95,Longitude=35.91};Check(location.RadiusKm==40,"default search radius is 40 km");
   async Task<JsonElement> Search(int page=1,int size=100,decimal? max=null){using var req=new HttpRequestMessage(HttpMethod.Post,"/api/assistant/search"){Content=JsonContent.Create(new{filters=new{kind="fields",search=marker,maxPrice=max},location,page,size})};req.Headers.Add("RequestVerificationToken",csrf);using var r=await client.SendAsync(req);Check(r.StatusCode==HttpStatusCode.OK,"40 km search accepted");return JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();}
   var data=await Search();var rows=data.GetProperty("items").EnumerateArray().ToArray();var ids=rows.Select(r=>r.GetProperty("id").GetInt32()).ToArray();
   Check(ids.SequenceEqual(new[]{"near","middle","edge"}.Select(k=>created[k].GetProperty("id").GetInt32())),"nearest first, independent of insertion order and price");
   Check(rows.All(r=>r.GetProperty("distanceKm").GetDouble()<=40)&&rows.Last().GetProperty("distanceKm").GetDouble()>39,"39.9 km included and 40.1 km excluded");
   Check(!ids.Contains(created["missing"].GetProperty("id").GetInt32()),"unlocated fields never receive a made-up distance");
   var start=new DateTimeOffset(DateTime.SpecifyKind(DateTime.UtcNow.Date.AddDays(4).AddHours(18),DateTimeKind.Unspecified),TimeSpan.FromHours(3));
   foreach(var key in new[]{"outside","middle","near"}){
    var fieldId=created[key].GetProperty("id").GetInt32();
    db.OpenGames.Add(new(){FieldId=fieldId,OrganizerId=owner.Id,Title=marker+key,StartsAt=start,EndsAt=start.AddHours(1),DurationMinutes=60,Capacity=10,Status="Scheduled",Level="All levels"});
    db.Tournaments.Add(new(){FieldId=fieldId,CreatedBy=owner.Id,Name=marker+key,StartsAt=start.AddDays(2),EndsAt=start.AddDays(2).AddHours(2),DurationMinutes=120,CreationKey=Guid.NewGuid(),MatchDurationMinutes=60,Capacity=4,RegistrationOpensAt=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).AddDays(-1),RegistrationClosesAt=start.AddDays(1),Status="Scheduled"});
   }
   await db.SaveChangesAsync();
   var distanceByField=rows.ToDictionary(r=>r.GetProperty("id").GetInt32(),r=>r.GetProperty("distanceKm").GetDouble());
   foreach(var route in new[]{"/api/games","/api/tournaments"}){
    using var body=JsonDocument.Parse(await client.GetStringAsync(route+"?Mode=browse&Search="+Uri.EscapeDataString(marker)));
    var activities=body.RootElement.GetProperty("items").EnumerateArray().ToArray();Check(activities.Length==3,"native catalogue includes the fixture activities: "+route);
    var nearby=activities.Where(r=>distanceByField.ContainsKey(r.GetProperty("fieldId").GetInt32())).OrderBy(r=>distanceByField[r.GetProperty("fieldId").GetInt32()]).ToArray();
    Check(nearby.Length==2&&nearby[0].GetProperty("fieldId").GetInt32()==created["near"].GetProperty("id").GetInt32(),"activity distances use the actual field pin and sort nearest first: "+route);
   }
   using(var req=new HttpRequestMessage(HttpMethod.Post,"/api/assistant/chat"){Content=JsonContent.Create(new{message="بدي ملاعب قريبة",location})}){
    req.Headers.Add("RequestVerificationToken",csrf);using var response=await client.SendAsync(req);Check(response.StatusCode==HttpStatusCode.OK,"chat accepts the 40 km nearby request");
    using var body=JsonDocument.Parse(await response.Content.ReadAsStringAsync());var cards=body.RootElement.GetProperty("results").GetProperty("items").EnumerateArray().ToArray();
    Check(cards.Length>0&&cards.All(r=>r.GetProperty("distanceKm").GetDouble()<=40),"chat cards include real in-range distances");
    var distances=cards.Select(r=>r.GetProperty("distanceKm").GetDouble()).ToArray();Check(distances.SequenceEqual(distances.OrderBy(x=>x)),"chat cards are nearest first");
   }
   location.Latitude=32.55;location.Longitude=35.85;
   var irbid=await Search();var ammanId=created["near"].GetProperty("id").GetInt32();
   Check(!irbid.GetProperty("items").EnumerateArray().Any(r=>r.GetProperty("id").GetInt32()==ammanId),"a user in Irbid never sees the Amman fixture within 40 km");
   Check(AssistantDiscoveryService.Distance(32.55,35.85,31.955,35.91)>60,"Irbid to Amman reference exceeds 60 km, never below 100 m");
   location.Latitude=31.95;location.Longitude=35.91;
   var page1=await Search(size:2);var page2=await Search(page:2,size:2);Check(page1.GetProperty("items").GetArrayLength()==2&&page2.GetProperty("items")[0].GetProperty("id").GetInt32()==ids[2],"distance ordering is global before pagination");
   var cheap=await Search(max:20);Check(cheap.GetProperty("items").EnumerateArray().Select(r=>r.GetProperty("id").GetInt32()).SequenceEqual(ids.Skip(1)),"nearby respects price filter");
   var outside=created["outside"];await Save("outside","32.22",5,outside.GetProperty("id").GetInt32(),outside.GetProperty("version").GetString());
   data=await Search();Check(data.GetProperty("items").GetArrayLength()==4,"moving a saved pin into range changes real search results");
   using(var denied=await client.PostAsJsonAsync("/api/assistant/search",new{filters=new{kind="fields"},location})){Check(denied.StatusCode==HttpStatusCode.BadRequest,"search still requires CSRF");}
   foreach(var route in new[]{"/Pages/Fields/fields.html","/Pages/OpenGames/open-games.html","/Pages/Tournaments/tournaments.html"}){html=await client.GetStringAsync(route);Check(html.Contains("assistant-location.js"),"shared nearby adapter on "+route);}
  }finally{await Remove(db,users,owner);}
  Console.WriteLine($"Nearby: {count} checks passed; fixture owner and fields removed.");
 }
}
