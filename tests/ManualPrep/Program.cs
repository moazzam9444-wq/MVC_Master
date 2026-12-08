using System.Text;
using System.Text.Json;
using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Fields;
using KicksMvc.Services.Teams;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

await ManualSeed.Run(args);

sealed class PrepEnvironment(string root):IWebHostEnvironment
{
 public string ApplicationName{get;set;}="KicksMvc";public string EnvironmentName{get;set;}="Development";
 public string ContentRootPath{get;set;}=root;public IFileProvider ContentRootFileProvider{get;set;}=new PhysicalFileProvider(root);
 public string WebRootPath{get;set;}=Path.Combine(root,"wwwroot");public IFileProvider WebRootFileProvider{get;set;}=new PhysicalFileProvider(Path.Combine(root,"wwwroot"));
}
static partial class ManualSeed
{
 public const string Catalog="Kicks_BookingTest_20261204_b28f2026",Password="KicksDemo2026!",Domain="@kicks-demo.test";
 static readonly string Root=Directory.GetCurrentDirectory(),Out=Path.Combine(Root,"docs","manual-session");
 static readonly JsonSerializerOptions Pretty=new(){WriteIndented=true};
 static readonly DateTimeOffset Now=DateTimeOffset.UtcNow;
 static readonly DateTime Today=Now.ToOffset(TimeSpan.FromHours(3)).Date;
 static DateTimeOffset At(int day,int hour=18)=>new(Today.AddDays(day).AddHours(hour),TimeSpan.FromHours(3));
 static string Q(string x)=>"["+x.Replace("]","]]")+"]";
 static async Task Guard(KicksDbContext db)
 {
  var cs=new SqlConnectionStringBuilder(db.Database.GetConnectionString());
  if(cs.InitialCatalog!=Catalog||cs.DataSource!="localhost"||!cs.IntegratedSecurity)throw new Exception("Only the fixed isolated manual-session catalog is permitted.");
  await db.Database.OpenConnectionAsync();using var cmd=db.Database.GetDbConnection().CreateCommand();
  cmd.CommandText="SELECT DB_NAME(),COUNT(*) FROM sys.database_files WHERE physical_name LIKE '%'+DB_NAME()+'%'";
  using var r=await cmd.ExecuteReaderAsync();await r.ReadAsync();if(r.GetString(0)!=Catalog||r.GetInt32(1)!=2)throw new Exception("Database file isolation failed.");
 }
 public static async Task Run(string[] args)
 {
  using var db=new KicksDbContext(new DbContextOptionsBuilder<KicksDbContext>().UseSqlServer($"Server=localhost;Database={Catalog};Trusted_Connection=True;TrustServerCertificate=True").Options);
  await Guard(db);db.Database.SetCommandTimeout(120);
  if(args.Contains("--clear-copy")){await ClearCopy(db);return;}
  if(!args.Contains("--seed"))throw new Exception("Use --seed; --clear-copy is only for the initial fresh clone.");
  if(await db.Users.AnyAsync()){Console.WriteLine("Existing manual-session records retained. No data or dates changed. Use the backed-up reset script explicitly if needed.");return;}
  await using var tx=await db.Database.BeginTransactionAsync();await Seed(db);await Integrity(db);await tx.CommitAsync();
  Console.WriteLine("Manual-session background data committed. No website workflows, logins, checkout requests or end-to-end tests were performed.");
 }
 // Quoted identifiers come only from SQL catalog metadata after the exact physical-file guard.
#pragma warning disable EF1003
 static async Task ClearCopy(KicksDbContext db)
 {
  if(File.Exists(Path.Combine(Out,"summary.json")))throw new Exception("Manual session already initialized. Use Reset-Manual.ps1, which backs up current work first.");
  var keep=new HashSet<string>{"__EFMigrationsHistory",db.Model.FindEntityType(typeof(IdentityRole<int>))!.GetTableName()!,db.Model.FindEntityType(typeof(Amenity))!.GetTableName()!};
  using var cmd=db.Database.GetDbConnection().CreateCommand();cmd.CommandText="SELECT t.object_id,s.name,t.name,CASE WHEN EXISTS(SELECT 1 FROM sys.identity_columns i WHERE i.object_id=t.object_id) THEN 1 ELSE 0 END FROM sys.tables t JOIN sys.schemas s ON t.schema_id=s.schema_id WHERE t.is_ms_shipped=0";
  var tables=new Dictionary<int,(string Schema,string Name,bool Identity)>();using(var r=await cmd.ExecuteReaderAsync())while(await r.ReadAsync())if(!keep.Contains(r.GetString(2)))tables.Add(r.GetInt32(0),(r.GetString(1),r.GetString(2),r.GetInt32(3)==1));
  cmd.CommandText="SELECT parent_object_id,referenced_object_id FROM sys.foreign_keys";var fks=new List<(int Child,int Parent)>();using(var r=await cmd.ExecuteReaderAsync())while(await r.ReadAsync())fks.Add((r.GetInt32(0),r.GetInt32(1)));
  await using var tx=await db.Database.BeginTransactionAsync();var pending=tables.Keys.ToHashSet();while(pending.Count>0){var leaves=pending.Where(id=>!fks.Any(f=>f.Parent==id&&f.Child!=id&&pending.Contains(f.Child))).ToArray();if(leaves.Length==0)throw new Exception("Unexpected FK cycle; no constraints will be disabled.");foreach(var id in leaves){var t=tables[id];await db.Database.ExecuteSqlRawAsync("DELETE FROM "+Q(t.Schema)+"."+Q(t.Name));if(t.Identity)await db.Database.ExecuteSqlRawAsync("DBCC CHECKIDENT ('"+(Q(t.Schema)+"."+Q(t.Name)).Replace("'","''")+"',RESEED,0) WITH NO_INFOMSGS");pending.Remove(id);}}
  await tx.CommitAsync();Console.WriteLine("Fresh isolated copy emptied in FK order; schema and constraints unchanged.");
 }
#pragma warning restore EF1003
 static FormFile Upload(string path){var stream=new MemoryStream(File.ReadAllBytes(path));return new FormFile(stream,0,stream.Length,"Photo",Path.GetFileName(path)){Headers=new HeaderDictionary(),ContentType=Path.GetExtension(path).ToLowerInvariant() switch{".png"=>"image/png",".jpg"=>"image/jpeg",_=>"image/webp"}};}
 static async Task Seed(KicksDbContext db)
 {
  var accounts=new List<object>();var hasher=new PasswordHasher<User>();var roles=await db.Roles.ToDictionaryAsync(r=>r.Name!);
  if(!new[]{"admin","owner","player"}.All(roles.ContainsKey))throw new Exception("Expected existing Identity roles are missing.");
  async Task<User> Account(string key,string name,string role,string city){var u=new User{UserName=key+Domain,Email=key+Domain,NormalizedUserName=(key+Domain).ToUpperInvariant(),NormalizedEmail=(key+Domain).ToUpperInvariant(),FullName=name,City=city,Address="ملف عرض خيالي — "+city,Status="Active",RequestedRole=role=="admin"?null:role,EmailConfirmed=true,LockoutEnabled=true,SecurityStamp=Guid.NewGuid().ToString(),ConcurrencyStamp=Guid.NewGuid().ToString(),CreatedAt=At(-100)};u.PasswordHash=hasher.HashPassword(u,Password);db.Users.Add(u);await db.SaveChangesAsync();db.UserRoles.Add(new(){UserId=u.Id,RoleId=roles[role].Id});accounts.Add(new{Email=u.Email,Password,Name=name,Role=role,City=city});return u;}
  var admin=await Account("admin","رامي العبدلي","admin","Amman");
  string[] cities=["Irbid","Amman","Zarqa","Ajloun","Jerash","Salt","Madaba","Aqaba","Mafraq","Karak"];
  string[] ownerNames=["محمود الرواشدة","سامر الزعبي","فادي الخطيب","خالد العجارمة","باسم العموش","أنس القضاة","طارق العياصرة","بشار النسور","فراس الشوابكة","حسام الطراونة","قصي المومني","نادر المجالي"];
  var owners=new List<User>();for(int i=0;i<12;i++)owners.Add(await Account($"owner{i+1:00}",ownerNames[i],"owner",cities[i%10]));
  string[] first=["عمر","أحمد","يوسف","ليث","حمزة","زيد","سامي","معتز","علي","أنس","يزن","عبدالله","مالك","قيس","سيف","محمد","فارس","مروان","عدي","هشام","رائد","إياد","نور","لينا","سارة","رنا","هبة","دانا","يزيد","أمجد","صهيب","وسيم"];
  string[] last=["الزعبي","الخطيب","الرواشدة","النسور","العبادي","الطراونة","العموش","الشوابكة","القضاة","العياصرة","الحداد","المومني","بني ياسين","الدباس","المجالي","الضمور"];
  var players=new List<User>();for(int i=0;i<96;i++)players.Add(await Account($"player{i+1:00}",first[i%32]+" "+last[(i+i/32*5)%16],"player",cities[i%10]));
  foreach(var user in owners.Concat(players)){user.ReviewedBy=admin.Id;user.ReviewedAt=At(-95);}
  foreach(var name in new[]{"Floodlights","Parking","Changing rooms","Showers","Seating","Water"})if(!await db.Amenities.AnyAsync(a=>a.Name==name))db.Amenities.Add(new(){Name=name});
  db.Settings.Add(new(){Id=1,Title="Kicks Football",Description="Book pitches, join open games and connect with your football community.",City="Jordan",Contact="demo@kicks-demo.test",CommissionRate=0,ListingFee=0});await db.SaveChangesAsync();
  var env=new PrepEnvironment(Root);var images=new FieldImageStore(env);var logos=new TeamLogoStore(env,images);
  string[] fieldNames=["اليرموك | Yarmouk Arena","الحصن | Al Husn Pitch","شمال إربد | Northern Stars","حدائق إربد | Community Pitch","العاصمة | Capital Arena","الجبيهة | Jubeiha Sports","الياسمين | Yasmeen Ground","المدينة | City Football","الزرقاء | Zarqa Falcons","الرصيفة | Russeifa Arena","الهاشمية | Hashemiyah Pitch","عجلون | Community Ground","القلعة | Castle Pitch","غابات عجلون | Green Hills","جرش | Jerash Arena","سوف | Souf Sports","المدينة الأثرية | Northern Cup","السلط | Salt Heights","البقعة | Baqaa Football","السرو | Saru Pitch","مادبا | Mosaic Ground","الفيصلية | Faisaliyah Arena","العقبة | Coastal Football","الشاطئ | Red Sea Arena","المفرق | Eastern Pitch","الرحاب | Rehab Ground","الكرك | Castle Football","مؤتة | Mutah Arena","الرمثا | Ramtha Sports","التدريب | Archived Training"];
  int[] fieldCities=[0,0,0,0,1,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5,6,6,7,7,8,8,9,9,0,0];int[] fieldOwners=[0,0,1,1,2,2,3,3,4,4,4,5,5,5,6,6,6,7,7,7,8,8,9,9,0,1,2,3,0,0];
  string[] formats=["5v5","6v6","7v7","5v5","5v5","6v6","7v7","5v5","5v5","6v6","7v7","5v5","6v6","7v7","5v5","6v6","7v7","5v5","6v6","7v7","5v5","6v6","5v5","7v7","5v5","6v6","5v5","7v7","5v5","5v5"];
  decimal[] prices=[18,22,28,0,25,30,38,42,16,20,26,0,18,24,15,23,30,20,28,36,22,32,28,40,14,19,18,26,16,12];
  (decimal Lat,decimal Lon)[] coordinates=[(32.5568m,35.8469m),(31.9539m,35.9106m),(32.0728m,36.0870m),(32.3339m,35.7522m),(32.2747m,35.8961m),(32.0392m,35.7272m),(31.7195m,35.7932m),(29.5321m,35.0063m),(32.3429m,36.2080m),(31.1853m,35.7047m)];
  string[] photoFiles=["assets/images/field1-home.webp","assets/images/field2-home.webp","assets/images/field3-home.webp","assets/images/field4-home.webp","assets/opendesign-football/assets/stock/story-pitch.jpg"];
  var amenities=await db.Amenities.Where(a=>new[]{"Floodlights","Parking","Changing rooms","Showers","Seating","Water"}.Contains(a.Name)).OrderBy(a=>a.Id).ToListAsync();var fields=new List<Field>();
  for(int i=0;i<30;i++){var city=fieldCities[i];var f=new Field{Name=fieldNames[i],OwnerId=owners[fieldOwners[i]].Id,City=cities[city],Area=new[]{"University district","Town centre","Residential district"}[i%3],Format=formats[i],HourlyPrice=prices[i],Rating=3.8m+i%6*.2m,Latitude=coordinates[city].Lat,Longitude=coordinates[city].Lon,LocationPrecision="city",IsArchived=i==29,Description="ملعب عرض خيالي بأرضية عشبية صناعية وإضاءة مسائية ومرافق مريحة. Fictional demo venue; photograph is illustrative and location identifies the city, not a real business.",CreatedAt=At(-80)};db.Fields.Add(f);await db.SaveChangesAsync();var(bytes,extension)=await images.ValidateAsync(Upload(Path.Combine(Root,"wwwroot",photoFiles[i%5])));db.FieldImages.Add(new(){FieldId=f.Id,StorageUrl=await images.SaveAsync(bytes,extension)});foreach(var a in amenities.Take(3+i%4))db.FieldAmenities.Add(new(){FieldId=f.Id,AmenityId=a.Id});fields.Add(f);}
  string[] names=["Yarmouk Falcons","Irbid United","Amman Rovers","Capital Strikers","Zarqa Lions","Jerash Rangers","Ajloun Oaks","Salt Knights","Mosaic Football","Desert Athletic","Coastal United","Northern Stars","Jubeiha Six","Russeifa Six","Madaba Six","Salt Six","Aqaba Seven","Northern Seven"];
  string[] initials=["YF","IU","AR","CS","ZL","JR","AO","SK","MF","DA","CU","NS","JS","RS","MS","SS","AS","N7"];
  int[] teamCities=[0,0,1,1,2,4,3,5,6,8,7,0,1,2,6,5,7,0];var teams=new List<Team>();int cursor=0;
  for(int i=0;i<18;i++){int count=i<8?5:i<12?3:i<14?6:i<16?4:7;var t=new Team{CaptainId=players[cursor].Id,Name=names[i],City=cities[teamCities[i]],Area="Local football community",Format=i<12?"5v5":i<16?"6v6":"7v7",Level=new[]{"Casual","Intermediate","Competitive"}[i%3],Capacity=i==7?5:12,IsRecruiting=i!=7,Bio="فريق محلي خيالي يحب اللعب الجماعي والالتزام بالمواعيد. Fictional demo squad welcoming committed teammates.",UsualMatchday=new[]{"Friday evenings","Saturday afternoons","Tuesday evenings"}[i%3],Initials=initials[i],Color=new[]{"navy","teal","gold","forest","clay","purple"}[i%6],CreatedAt=At(-75)};t.BadgeUrl="/media/teams/"+await logos.Save(Upload(Path.Combine(Root,"tests","ManualPrep","assets",$"team-{i+1:00}.png")));db.Teams.Add(t);await db.SaveChangesAsync();for(int j=0;j<count;j++){var u=players[cursor+j];db.TeamMembers.Add(new(){TeamId=t.Id,UserId=u.Id,Position=new[]{"Goalkeeper","Defender","Midfielder","Forward"}[j%4],JoinedAt=At(-65)});if(j>0)db.TeamRequests.Add(new(){TeamId=t.Id,UserId=u.Id,Position="Midfielder",Status="Accepted",ReviewedBy=t.CaptainId,CreatedAt=At(-67),ReviewedAt=At(-65),Message="طلب انضمام تاريخي ضمن بيانات العرض."});}if(t.IsRecruiting)foreach(var position in new[]{"Goalkeeper","Defender","Midfielder","Forward"})db.TeamRecruitingPositions.Add(new(){TeamId=t.Id,Position=position});cursor+=count;teams.Add(t);}
  db.TeamRequests.AddRange(new TeamRequest{TeamId=teams[0].Id,UserId=players[86].Id,Position="Goalkeeper",Message="متاح للمباريات المسائية، هل يوجد مكان؟",CreatedAt=Now.AddDays(-1)},new TeamRequest{TeamId=teams[1].Id,UserId=players[87].Id,Position="Forward",Message="حاب أنضم للفريق وأتعرف على لاعبين.",CreatedAt=Now.AddDays(-1)});await db.SaveChangesAsync();
  await Activities(db,admin,owners,players,fields,teams);
  Directory.CreateDirectory(Out);await File.WriteAllTextAsync(Path.Combine(Out,"accounts.csv"),"Email,Password,Name,Role,City\n"+string.Join("\n",accounts.Select(a=>{var e=JsonSerializer.SerializeToElement(a);return string.Join(",",new[]{"Email","Password","Name","Role","City"}.Select(k=>"\""+e.GetProperty(k).GetString()!.Replace("\"","\"\"")+"\""));})),new UTF8Encoding(true));
  await File.WriteAllTextAsync(Path.Combine(Out,"manifest.json"),JsonSerializer.Serialize(new{Database=Catalog,PreparedAt=Now,Timezone="Asia/Amman UTC+03:00",Fields=fields.Select(f=>new{f.Id,f.Name,f.City,f.Format,f.HourlyPrice,f.OwnerId,f.IsArchived}),Teams=teams.Select(t=>new{t.Id,t.Name,t.CaptainId,t.Format}),UntouchedExistingPlayers=Enumerable.Range(89,8).Select(i=>$"player{i:00}"+Domain),EmptyFieldOwners=new[]{"owner11"+Domain,"owner12"+Domain}},Pretty));
 }
}
