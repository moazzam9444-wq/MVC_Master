using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Text;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Activities;
using KicksMvc.Services.Authentication;
using KicksMvc.Services.Bookings;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Payments;
using KicksMvc.Services.Teams;
using KicksMvc.Services.Tournaments;
using KicksMvc.ViewModels;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

await DemoSeed.Run(args);

sealed class DemoClock:TimeProvider { public DateTimeOffset Now=DateTimeOffset.UtcNow;public override DateTimeOffset GetUtcNow()=>Now; }
sealed class DemoFactory(string root,DemoClock clock):WebApplicationFactory<KicksMvc.Controllers.AuthController>
{
 protected override void ConfigureWebHost(IWebHostBuilder builder){builder.UseContentRoot(root).UseEnvironment("Development");builder.ConfigureLogging(l=>l.ClearProviders());builder.ConfigureTestServices(s=>{s.RemoveAll<TimeProvider>();s.AddSingleton<TimeProvider>(clock);foreach(var d in s.Where(d=>d.ServiceType==typeof(IHostedService)&&d.ImplementationType?.Name=="PaymentExpiryWorker").ToArray())s.Remove(d);});}
}
static partial class DemoSeed
{
 public const string Catalog="Kicks_BookingTest_20261203_a17e2026",Domain="@kicks-demo.test",Password="KicksDemo2026!";
 static string Root=Directory.GetCurrentDirectory();
 static string Out=>Path.Combine(Root,"docs","demo");
 static readonly JsonSerializerOptions Pretty=new(){WriteIndented=true};
 static JsonElement Json(object x)=>JsonSerializer.SerializeToElement(x);
 static string Prop(object x,string name)=>Json(x).GetProperty(name).GetString()!;
 static void Valid(object x){Validator.ValidateObject(x,new ValidationContext(x),true);}
 static string Q(string id)=>"["+id.Replace("]","]]")+"]";
 static async Task Guard(KicksDbContext db){var b=new SqlConnectionStringBuilder(db.Database.GetConnectionString());if(b.InitialCatalog!=Catalog||b.DataSource!="localhost"||!b.IntegratedSecurity)throw new Exception("Refusing any database except the dedicated local demo catalog.");await db.Database.OpenConnectionAsync();using var c=db.Database.GetDbConnection().CreateCommand();c.CommandText="SELECT DB_NAME(),COUNT(*) FROM sys.database_files WHERE physical_name LIKE '%'+DB_NAME()+'%'";using var r=await c.ExecuteReaderAsync();await r.ReadAsync();if(r.GetString(0)!=Catalog||r.GetInt32(1)!=2)throw new Exception("Physical database-file isolation check failed.");}
 public static async Task Run(string[] args)
 {
  Root=Path.GetFullPath(Environment.GetEnvironmentVariable("KICKS_DEMO_ROOT")??Root);
  Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT","Development");
  Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection",$"Server=localhost;Database={Catalog};Trusted_Connection=True;TrustServerCertificate=True");
  if(args.Contains("--cliq-tests"))Environment.SetEnvironmentVariable("CliqDemo__Enabled","true");
  var clock=new DemoClock();using var factory=new DemoFactory(Root,clock);using var scope=factory.Services.CreateScope();var db=scope.ServiceProvider.GetRequiredService<KicksDbContext>();db.Database.SetCommandTimeout(120);await Guard(db);
  if(args.Contains("--cliq-tests")){await CliqChecks(factory,scope.ServiceProvider,clock);return;}
  if(args.Contains("--initialize-new-copy")){await Empty(db);return;}
  if(args.Contains("--verify")){await Verify(scope.ServiceProvider,clock);return;}
  if(!args.Contains("--seed"))throw new Exception("Choose --seed, --verify, or the initial-copy initialization command.");
  if(await db.Users.AnyAsync()){if(await db.Users.AnyAsync(u=>!u.Email!.EndsWith(Domain)))throw new Exception("Non-demo accounts found; refusing seed. Use only the separately restored empty demo baseline.");await Verify(scope.ServiceProvider,clock);Console.WriteLine("Idempotent: existing demo dataset retained; no duplicate records or shifted dates.");return;}
  await Seed(scope.ServiceProvider,clock);await Verify(scope.ServiceProvider,clock);
 }
 // SQL identifiers below come only from sys catalog metadata, are quoted, and cannot
 // be SQL parameters. Guard already verified the fixed isolated catalog and files.
#pragma warning disable EF1003
 static async Task Empty(KicksDbContext db)
 {
  if(await db.Users.AnyAsync(u=>u.Email!=null&&u.Email.EndsWith(Domain)))throw new Exception("Already initialized; use Reset-Demo.ps1 so current demo work is backed up first.");
  // Full cleanup is reachable only with the exact dedicated catalog AND isolated physical files.
  var keep=new HashSet<string>{"__EFMigrationsHistory",db.Model.FindEntityType(typeof(IdentityRole<int>))!.GetTableName()!,db.Model.FindEntityType(typeof(Amenity))!.GetTableName()!};
  using var c=db.Database.GetDbConnection().CreateCommand();c.CommandText="SELECT t.object_id,s.name,t.name,CASE WHEN EXISTS(SELECT 1 FROM sys.identity_columns i WHERE i.object_id=t.object_id) THEN 1 ELSE 0 END FROM sys.tables t JOIN sys.schemas s ON t.schema_id=s.schema_id WHERE t.is_ms_shipped=0";
  var tables=new Dictionary<int,(string Schema,string Name,bool Identity)>();using(var r=await c.ExecuteReaderAsync())while(await r.ReadAsync())if(!keep.Contains(r.GetString(2)))tables.Add(r.GetInt32(0),(r.GetString(1),r.GetString(2),r.GetInt32(3)==1));
  c.CommandText="SELECT parent_object_id,referenced_object_id FROM sys.foreign_keys";var fks=new List<(int Child,int Parent)>();using(var r=await c.ExecuteReaderAsync())while(await r.ReadAsync())fks.Add((r.GetInt32(0),r.GetInt32(1)));
  await using var tx=await db.Database.BeginTransactionAsync();var pending=tables.Keys.ToHashSet();while(pending.Count>0){var leaves=pending.Where(id=>!fks.Any(f=>f.Parent==id&&f.Child!=id&&pending.Contains(f.Child))).ToArray();if(leaves.Length==0)throw new Exception("Unexpected FK cycle; cleanup stopped without disabling constraints.");foreach(var id in leaves){var t=tables[id];await db.Database.ExecuteSqlRawAsync("DELETE FROM "+Q(t.Schema)+"."+Q(t.Name));if(t.Identity)await db.Database.ExecuteSqlRawAsync("DBCC CHECKIDENT ('"+t.Schema+"."+t.Name.Replace("'","''")+"', RESEED, 0) WITH NO_INFOMSGS");pending.Remove(id);}}
  await tx.CommitAsync();Console.WriteLine("Dedicated clone emptied in FK order; constraints and schema preserved. Original databases untouched.");
 }
#pragma warning restore EF1003
 static FormFile Upload(string path){var stream=new MemoryStream(File.ReadAllBytes(path));return new FormFile(stream,0,stream.Length,"Photo",Path.GetFileName(path)){Headers=new HeaderDictionary(),ContentType=Path.GetExtension(path).ToLowerInvariant() switch{".png"=>"image/png",".jpg"=>"image/jpeg",_=>"image/webp"}};}
 static async Task Seed(IServiceProvider services,DemoClock clock)
 {
  var db=services.GetRequiredService<KicksDbContext>();var manager=services.GetRequiredService<UserManager<User>>();var roles=services.GetRequiredService<RoleManager<IdentityRole<int>>>();var fieldService=services.GetRequiredService<FieldService>();var teamService=services.GetRequiredService<TeamService>();
  var today=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(3)).Date;var now=DateTimeOffset.UtcNow;clock.Now=now;
  DateTimeOffset At(int days,int hour=18)=>new(today.AddDays(days).AddHours(hour),TimeSpan.FromHours(3));
  foreach(var role in new[]{"player","owner","admin"})if(!await roles.RoleExistsAsync(role))await roles.CreateAsync(new IdentityRole<int>(role));
  var accounts=new List<object>();
  async Task<User> Account(string key,string name,string role,string city,string status="Active"){
   var user=new User{UserName=key+Domain,Email=key+Domain,FullName=name,Status=status,RequestedRole=role=="admin"?null:role,EmailConfirmed=true,City=city,Address="ملف تجريبي خيالي — "+city,LockoutEnabled=true,CreatedAt=At(-90)};
   var result=await manager.CreateAsync(user,Password);if(!result.Succeeded)throw new Exception(string.Join(";",result.Errors.Select(e=>e.Description)));if(status is "Active" or "Inactive"){result=await manager.AddToRoleAsync(user,role);if(!result.Succeeded)throw new Exception("Role assignment failed");}
   accounts.Add(new{Email=user.Email,Password,Name=name,Role=role,Status=status,City=city});return user;}
  var admin=await Account("admin","رامي العبدلي","admin","Amman");
  string[] ownerNames=["محمود الرواشدة","سامر الزعبي","فادي الخطيب","خالد العجارمة","باسم العموش","أنس القضاة","طارق العياصرة","بشار النسور","فراس الشوابكة","حسام الطراونة"];
  string[] ownerCities=["Irbid","Irbid","Amman","Amman","Zarqa","Ajloun","Jerash","Salt","Madaba","Aqaba"];
  var owners=new List<User>();for(int i=0;i<10;i++)owners.Add(await Account($"owner{i+1:00}",ownerNames[i],"owner",ownerCities[i]));
  string[] first=["عمر","أحمد","يوسف","ليث","حمزة","زيد","سامي","معتز","علي","أنس","يزن","عبدالله","مالك","قيس","سيف","محمد","فارس","مروان","عدي","هشام","رائد","إياد","نور","لينا","سارة","رنا"];
  string[] last=["الزعبي","الخطيب","الرواشدة","النسور","العبادي","الطراونة","العموش","الشوابكة","القضاة","العياصرة","الحداد","المومني","بني ياسين"];
  string[] cities=["Irbid","Amman","Zarqa","Ajloun","Jerash","Salt","Madaba","Aqaba"];
  var players=new List<User>();for(int i=0;i<78;i++)players.Add(await Account($"player{i+1:00}",first[i%first.Length]+" "+last[(i/first.Length*4+i)%last.Length],"player",cities[i%cities.Length]));
  await Account("pending-player","حازم الدباس","player","Jerash","Pending");var pendingOwner=await Account("pending-owner","أمجد العكور","owner","Irbid","Pending");await Account("inactive-player","كريم ناصر","player","Amman","Inactive");await Account("rejected-owner","مازن جرادات","owner","Ajloun","Rejected");
  foreach(var u in await db.Users.Where(u=>u.Id!=admin.Id&&u.Status!="Pending").ToListAsync()){u.ReviewedBy=admin.Id;u.ReviewedAt=At(-85);}
  db.Settings.Add(new(){Id=1,Title="Kicks Football",Description="Book pitches, join open games and connect with your football community.",City="Jordan",Contact="demo@kicks-demo.test",CommissionRate=0,ListingFee=0});
  foreach(var name in new[]{"Floodlights","Parking","Changing rooms","Showers","Seating","Water"})if(!await db.Amenities.AnyAsync(a=>a.Name==name))db.Amenities.Add(new(){Name=name});await db.SaveChangesAsync();
  // A clearly fictional ownership-document fixture, validated by the existing upload service.
  var proofPath=Path.Combine(Root,"tests","DemoData","assets","DEMO-ownership.pdf");if(File.Exists(proofPath)){var docs=services.GetRequiredService<OwnershipDocumentStore>();var file=Upload(proofPath);file.ContentType="application/pdf";var validated=await docs.ValidateAsync(file);var key=await docs.SaveAsync(validated.Bytes);db.OwnershipDocuments.Add(new(){UserId=pendingOwner.Id,StorageUrl=key,FileName=validated.Name,MimeType=validated.Mime,ByteSize=validated.Bytes.Length});await db.SaveChangesAsync();}
  Console.WriteLine("Accounts and reference data created.");
  string[] fieldNames=["اليرموك | Yarmouk Arena","الحصن | Al Husn Pitch","شمال إربد | Northern Stars","حدائق إربد | Community Pitch","العاصمة | Capital Arena","الجبيهة | Jubeiha Sports","الياسمين | Yasmeen Ground","المدينة | City Football","الزرقاء | Zarqa Falcons","الرصيفة | Russeifa Arena","الهاشمية | Hashemiyah Pitch","عجلون | Community Ground","القلعة | Castle Pitch","غابات عجلون | Green Hills","جرش | Jerash Arena","سوف | Souf Sports","المدينة الأثرية | Northern Cup","السلط | Salt Heights","البقعة | Baqaa Football","السرو | Saru Pitch","مادبا | Mosaic Ground","الفيصلية | Faisaliyah Arena","العقبة | Coastal Football","الشاطئ | Red Sea Arena","الرمثا | Training Ground"];
  int[] cityIndex=[0,0,0,0,1,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5,6,6,7,7,0];int[] ownerIndex=[0,0,1,1,2,2,3,3,4,4,4,5,5,5,6,6,6,7,7,7,8,8,9,9,0];
  string[] areas=["University district","Al Husn","Northern district","City gardens","Sports City","Jubeiha","Yasmeen","Khalda","New Zarqa","Russeifa","Hashemiyah","Town centre","Castle district","Green hills","City centre","Souf","Northern district","Hill district","Baqaa","Saru","City centre","Faisaliyah","Residential district","Coastal district","Ramtha"];
  string[] formats=["5v5","6v6","7v7","5v5","5v5","6v6","7v7","5v5","5v5","6v6","7v7","5v5","6v6","7v7","5v5","6v6","7v7","5v5","6v6","7v7","5v5","6v6","5v5","7v7","5v5"];
  decimal[] prices=[18,22,28,0,25,30,38,45,16,20,26,0,18,24,15,23,30,20,28,36,22,32,28,40,12];
  (decimal Lat,decimal Lon)[] centers=[(32.5568m,35.8469m),(31.9539m,35.9106m),(32.0728m,36.0870m),(32.3339m,35.7522m),(32.2747m,35.8961m),(32.0392m,35.7272m),(31.7195m,35.7932m),(29.5321m,35.0063m)];
  var amenityIds=await db.Amenities.Where(a=>new[]{"Floodlights","Parking","Changing rooms","Showers","Seating","Water"}.Contains(a.Name)).OrderBy(a=>a.Id).Select(a=>a.Id).ToListAsync();var fields=new List<Field>();
  string[] photos=["assets/images/field1-home.webp","assets/images/field2-home.webp","assets/images/field3-home.webp","assets/images/field4-home.webp","assets/opendesign-football/assets/stock/story-pitch.jpg"];
  for(int i=0;i<25;i++){
   var input=new FieldInputViewModel{Name=fieldNames[i],City=cities[cityIndex[i]],Area=areas[i],Description="ملعب تجريبي خيالي لكرة القدم بأرضية عشبية صناعية وإضاءة مسائية. "+(prices[i]==0?"مرفق مجتمعي مجاني ضمن بيانات العرض. ":"")+"Fictional demo venue; photographs are illustrative and map coordinates indicate the city centre, not a real business. Sessions follow KICKS rules: 13:00–23:00 Amman, 60 or 120 minutes.",Format=formats[i],HourlyPrice=prices[i],AmenityIds=amenityIds.Take(3+i%4).ToList(),Photo=Upload(Path.Combine(Root,"wwwroot",photos[i%photos.Length]))};Valid(input);
   var saved=await fieldService.SaveAsync(owners[ownerIndex[i]].Id,null,input)??throw new Exception("Field creation failed");var f=await db.Fields.SingleAsync(f=>f.Id==saved.Id);f.Latitude=centers[cityIndex[i]].Lat;f.Longitude=centers[cityIndex[i]].Lon;f.LocationPrecision="city";f.Rating=3.7m+i%7*.2m;f.CreatedAt=At(-70-i%10);await db.SaveChangesAsync();if(i==24){db.ChangeTracker.Clear();var display=await fieldService.GetAsync(f.Id,f.OwnerId);await fieldService.SetArchivedAsync(f.OwnerId,f.Id,display!.Version!,true);f.IsArchived=true;}fields.Add(f);
  }
  Console.WriteLine("25 fields created with validated photographs and city-level locations.");
  string[] names=["Yarmouk Falcons","Irbid United","Amman Rovers","Capital Strikers","Zarqa Lions","Jerash Rangers","Ajloun Oaks","Salt Knights","Mosaic Six","Desert Six","Coastal Seven","Northern Seven"];
  string[] initials=["YF","IU","AR","CS","ZL","JR","AO","SK","MS","DS","C7","N7"];
  int[] teamCities=[0,0,1,1,2,4,3,5,6,2,7,0];
  var teams=new List<Team>();int cursor=0;
  for(int i=0;i<12;i++){
   int count=i<8?5:i<10?6:7;var captain=players[cursor];var input=new TeamInput{Name=names[i],City=cities[teamCities[i]],Area="Fictional local football squad",Format=i<8?"5v5":i<10?"6v6":"7v7",Level=new[]{"Casual","Intermediate","Competitive"}[i%3],Capacity=i==7?5:12,Bio="فريق تجريبي من لاعبين يحبوا كرة القدم واللعب الجماعي. Fictional demo squad; new teammates welcome.",Schedule=new[]{"Friday evenings","Saturday afternoons","Tuesday evenings"}[i%3],Initials=initials[i],Color=new[]{"navy","teal","gold","forest","clay","purple"}[i%6],Positions=["Goalkeeper","Defender","Midfielder","Forward"]};Valid(input);var id=await teamService.Create(captain.Id,input);
   for(int j=1;j<count;j++){var req=await teamService.Join(players[cursor+j].Id,id,new(){Position=new[]{"Goalkeeper","Defender","Midfielder","Forward"}[j%4],Message="حاب أنضم للفريق وألتزم بالمواعيد."});var detail=Json(await teamService.Detail(captain.Id,id));var row=detail.GetProperty("Requests").EnumerateArray().Single(r=>r.GetProperty("Id").GetInt32()==req);await teamService.Decide(captain.Id,id,req,true,row.GetProperty("Version").GetString()!);}
   var team=await db.Teams.SingleAsync(t=>t.Id==id);team.CreatedAt=At(-60);await db.SaveChangesAsync();var logo=Path.Combine(Root,"tests","DemoData","assets",$"team-{i+1:00}.png");if(File.Exists(logo)){var key=await services.GetRequiredService<TeamLogoStore>().Save(Upload(logo));await teamService.SetLogo(captain.Id,id,Prop(await teamService.Detail(captain.Id,id),"Version"),"/media/teams/"+key);}teams.Add(team);cursor+=count;
  }
  for(int i=0;i<12;i++)if(i!=7){var req=await teamService.Join(players[66+i].Id,teams[i].Id,new(){Position=i%2==0?"Goalkeeper":"Forward",Message="متاح للتمارين والمباريات المسائية، هل في مكان بالفريق؟"});if(i%4==2){var d=Json(await teamService.Detail(teams[i].CaptainId,teams[i].Id));var version=d.GetProperty("Requests").EnumerateArray().Single(r=>r.GetProperty("Id").GetInt32()==req).GetProperty("Version").GetString()!;await teamService.Decide(teams[i].CaptainId,teams[i].Id,req,false,version);}else if(i%4==3)await teamService.CancelRequest(players[66+i].Id,req);}
  Console.WriteLine("12 teams, 66 roster players, real membership-request history and vacancies created.");
  await Activities(services,clock,At,now,admin,owners,players,fields,teams);
  Directory.CreateDirectory(Out);await File.WriteAllTextAsync(Path.Combine(Out,"accounts.json"),JsonSerializer.Serialize(accounts,Pretty));
  await File.WriteAllTextAsync(Path.Combine(Out,"accounts.csv"),"Email,Password,Name,Role,Status,City\n"+string.Join("\n",accounts.Select(a=>{var e=Json(a);return string.Join(",",new[]{"Email","Password","Name","Role","Status","City"}.Select(k=>"\""+e.GetProperty(k).GetString()!.Replace("\"","\"\"")+"\""));})),new UTF8Encoding(true));
  clock.Now=now;
 }
}
