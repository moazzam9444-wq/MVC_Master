![KICKS — Make it matchday.](docs/project/kicks-header.png)

# KICKS · Matchday

Find a nearby pitch in Jordan, join a match without a team or take your squad through a knockout tournament. Players, captains and pitch owners can switch between **Arabic and English** on mobile and desktop.

**[Project report](docs/project/KICKS-Documentation.pdf)** · [Word](docs/project/KICKS-Documentation.docx) &nbsp; | &nbsp; **[Presentation](docs/project/KICKS-Presentation.pdf)** · [PowerPoint](docs/project/KICKS-Presentation.pptx) &nbsp; | &nbsp; [Run locally](#run-locally)

## Technology stack

<p align="center">
  <a href="KicksMvc.csproj"><img src="docs/project/stack/csharp.svg" width="67" height="71" alt="C#"></a>
  <a href="Program.cs"><img src="docs/project/stack/dotnet.svg" width="67" height="71" alt=".NET 10"></a>
  <a href="Data/KicksDbContext.cs"><img src="docs/project/stack/microsoftsqlserver.svg" width="67" height="71" alt="SQL Server"></a>
  <a href="Views/"><img src="docs/project/stack/html5.svg" width="67" height="71" alt="HTML5"></a>
  <a href="wwwroot/"><img src="docs/project/stack/css.svg" width="67" height="71" alt="CSS"></a>
  <a href="wwwroot/assets/"><img src="docs/project/stack/javascript.svg" width="67" height="71" alt="JavaScript"></a>
  <a href="wwwroot/assets/home-campaign/world-scene.js"><img src="docs/project/stack/threedotjs.svg" width="67" height="71" alt="Three.js"></a>
  <a href="Services/Payments/"><img src="docs/project/stack/stripe.svg" width="67" height="71" alt="Stripe"></a>
  <a href="Services/Assistant/"><img src="docs/project/stack/ollama.svg" width="67" height="71" alt="Ollama"></a>
  <a href="Program.cs"><img src="docs/project/stack/google.svg" width="67" height="71" alt="Google"></a>
</p>

**ASP.NET Core MVC** handles requests. Identity manages sign-in and roles. Razor renders the pages, Three.js powers the interactive football campus, and Entity Framework Core stores bookings, teams and competition results in SQL Server.

## Matchday on KICKS

### One spot left in Irbid

A five-a-side game has nine players. With four hours to go, KICKS alerts active players that the match needs one more. The tenth player joins and everyone who still owes a fee gets **30 minutes to pay**. If a deadline passes, only the unpaid place reopens.

[Follow the join request](Services/Activities/OpenGameService.cs) · [See how payment opens](Services/Payments/PaymentReservations.cs) · [Trace the notification](Services/NotificationService.cs)

### From a pitch booking to a cup final

| Who | What they can do |
| :--- | :--- |
| **Player** | Find pitches within 40 km, sorted by straight-line distance. Compare rates, reserve a time or join an open game. Request team membership for free. |
| **Captain** | Review applications, build a squad, challenge another team and register for tournaments. |
| **Pitch owner** | Manage availability, track demand by hour and venue, run a tournament draw and advance winners through the bracket. |
| **Administrator** | Review accounts, ownership documents, new teams and payments flagged after an owner cancels a paid booking. |

### More ways to use KICKS

- **Assistant** — Ask by voice or text about available games, select a page element for an explanation or navigate to another section.
- **Pitch planner** — Enter site dimensions and preferences to see a proposed layout for floodlights, benches and entrances.
- **World Football** — Follow fixtures, results and league tables through the [football-data.org integration](Services/WorldFootball/FootballDataClient.cs).
- **Notifications** — Get booking updates, team decisions and results in your chosen language. Private conversations stay in Messages.

<details>
<summary><strong>Explore the source code</strong></summary>

| Area | Where to start |
| :--- | :--- |
| Requests and permissions | [Application startup](Program.cs) · [Controllers](Controllers/) |
| Pages and shared components | [Razor views](Views/) · [Shared layouts](Views/Shared/) · [Design system](DESIGN.md) |
| Match rules | [Bookings](Services/Bookings/BookingService.cs) · [Teams](Services/Teams/TeamService.cs) · [Tournaments](Services/Tournaments/TournamentService.cs) |
| Data model | [Database context](Data/KicksDbContext.cs) · [Migrations](Data/Migrations/) |
| Assistant | [Conversation services](Services/Assistant/) · [Site knowledge](Knowledge/) |

</details>

## Run locally

Use PowerShell with the **.NET 10 SDK**, **SQL Server** and a compatible KICKS database. The repository does not include a populated database. Startup leaves the schema and accounts unchanged. See the [database setup notes](database/README.md) before restoring a local copy.

From the repository root, replace `KicksLocal` with the name of your restored database. This example uses Windows Authentication.

```powershell
dotnet restore KicksMvc.sln
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=KicksLocal;Integrated Security=True;TrustServerCertificate=True"
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project KicksMvc.csproj --no-launch-profile --urls http://127.0.0.1:5602
```

Open [KICKS on localhost](http://127.0.0.1:5602/). To approve new accounts and teams, use an existing administrator account in your local database.

<details>
<summary><strong>Optional integrations</strong></summary>

Keep API keys and credentials in .NET User Secrets or environment variables.

- **Voice and chat.** For local model responses, start Ollama at `http://127.0.0.1:11434` and install the two [configured models](appsettings.json) with `ollama pull qwen2.5:7b` and `ollama pull embeddinggemma:300m`.
- **World Football.** Set `FootballData:ApiKey` for fixtures and standings. [Setup guide](docs/world-football.md)
- **Payments.** The [Stripe sandbox](docs/backend/STRIPE-SANDBOX-COMPLETE.md) uses signed webhooks to confirm payments. The demonstration environment also supports simulated CliQ payments and the JoPACC sandbox.
- **Google sign-in.** Configure both `Authentication:Google:ClientId` and `Authentication:Google:ClientSecret`.

</details>

---

**Mohammad Mustafa** · Orange Coding Academy – Irbid · Cohort 6
