using KicksMvc.Data;
using KicksMvc.Models.Entities;
using KicksMvc.Services.Authentication;
using Microsoft.EntityFrameworkCore;
using System.Text;
using System.Text.Json;

static partial class PresentationSeed
{
 static async Task AccountsExport(KicksDbContext db)
 {
  var users=await db.Users.OrderBy(u=>u.Id).ToListAsync();var memberships=await db.UserRoles.Join(db.Roles,r=>r.RoleId,r=>r.Id,(a,r)=>new{a.UserId,Role=r.Name}).ToListAsync();
  var rows=users.Select(u=>new{u.Id,u.Email,Password,u.FullName,Role=memberships.SingleOrDefault(r=>r.UserId==u.Id)?.Role??"Unassigned",u.RequestedRole,u.Status,u.City}).ToList();
  var csv="Id,Email,Password,Name,Role,RequestedRole,Status,City\n"+string.Join("\n",rows.Select(r=>string.Join(",",new[]{r.Id.ToString(),r.Email,Password,r.FullName,r.Role,r.RequestedRole,r.Status,r.City}.Select(x=>"\""+(x??"").Replace("\"","\"\"")+"\""))));
  Directory.CreateDirectory(Out);await File.WriteAllTextAsync(Path.Combine(Out,"accounts.csv"),csv,new UTF8Encoding(true));await File.WriteAllTextAsync(Path.Combine(Out,"accounts.json"),JsonSerializer.Serialize(rows,Pretty),new UTF8Encoding(true));
 }
 static async Task RecordsExport(KicksDbContext db)
 {
  var records=new{
   Fields=await db.Fields.OrderBy(f=>f.Id).Select(f=>new{f.Id,f.Name,f.City,f.Format,f.HourlyPrice,Owner=f.Owner.Email,f.IsArchived}).ToListAsync(),
   Teams=await db.Teams.OrderBy(t=>t.Id).Select(t=>new{t.Id,t.Name,t.City,t.Format,t.Capacity,Count=t.Members.Count,Captain=t.Captain.Email}).ToListAsync(),
   Games=await db.OpenGames.OrderBy(g=>g.Id).Select(g=>new{g.Id,g.Title,g.FieldId,g.StartsAt,g.DurationMinutes,g.Capacity,g.PlayerFee,Count=g.Participants.Count(p=>p.Status=="Joined"),g.Status}).ToListAsync(),
   Challenges=await db.Challenges.OrderBy(c=>c.Id).Select(c=>new{c.Id,Host=c.HostTeam.Name,Target=c.OpponentTeam==null?null:c.OpponentTeam.Name,HostCaptain=c.HostTeam.Captain.Email,c.FieldId,c.StartsAt,c.DurationMinutes,c.QuotedPrice,c.Status,Applications=c.Requests.Select(r=>new{r.Id,Team=r.Team.Name,r.Status})}).ToListAsync(),
   Tournaments=await db.Tournaments.OrderBy(t=>t.Id).Select(t=>new{t.Id,t.Name,t.FieldId,t.StartsAt,t.EndsAt,t.RegistrationOpensAt,t.RegistrationClosesAt,t.Capacity,t.EntryFee,t.Status,Organizer=t.Field.Owner.Email}).ToListAsync(),
   Fixtures=await db.TournamentMatches.OrderBy(m=>m.Id).Select(m=>new{m.Id,m.TournamentId,m.RoundNumber,m.MatchNumber,m.StartsAt,m.EndsAt,m.Status,m.HomeScore,m.AwayScore,m.WinnerRegistrationId}).ToListAsync(),
   Bookings=await db.Bookings.OrderBy(b=>b.Id).Select(b=>new{b.Id,b.FieldId,b.UserId,b.StartsAt,b.DurationMinutes,b.Price,b.Status,b.PaymentDeadline,b.ChallengeId}).ToListAsync()
  };
  await File.WriteAllTextAsync(Path.Combine(Out,"records.json"),JsonSerializer.Serialize(records,Pretty),new UTF8Encoding(true));
 }
 static string PlayerKey(int i)=>i switch {
  0=>"captain.challenge",1=>"member.demo",5=>"captain.opponent",10=>"captain.tournament",15=>"captain.requests",
  128=>"player.independent",129=>"team.creator",130=>"player.lastspot",131=>"request.keeper",132=>"request.striker",
  138=>"booking.stripe",139=>"booking.cliq",_=>i>=133?$"free.agent{i-132:00}":$"player{i+1:000}"
 };
 static async Task PendingAccounts(KicksDbContext db,User admin,Func<string,string,string,string,Task<User>> create,PresentationEnvironment env)
 {
  foreach(var key in new[]{"owner.pending01","owner.pending02","player.pending","player.rejected","player.inactive"}){
   var owner=key.StartsWith("owner");var u=await create(key,owner?"مراد الحوامدة":"باسل العزام",owner?"owner":"player","Irbid");
   u.Status=key.EndsWith("rejected")?"Rejected":key.EndsWith("inactive")?"Inactive":"Pending";
   if(u.Status!="Inactive")db.UserRoles.RemoveRange(await db.UserRoles.Where(r=>r.UserId==u.Id).ToListAsync());
   if(u.Status is "Rejected" or "Inactive"){u.ReviewedBy=admin.Id;u.ReviewedAt=At(-2);}
   if(owner){var bytes=await File.ReadAllBytesAsync(Path.Combine(Root,"tests","PresentationPrep","assets","DEMO-ownership.pdf"));var store=new OwnershipDocumentStore(env);db.OwnershipDocuments.Add(new(){UserId=u.Id,FileName="KICKS-DEMO-ownership.pdf",MimeType="application/pdf",ByteSize=bytes.Length,StorageUrl=await store.SaveAsync(bytes),CreatedAt=At(-1)});}
  }
  await db.SaveChangesAsync();
 }
}
