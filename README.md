![KICKS — Make it matchday.](docs/project/kicks-header.png)

# KICKS · Football in Jordan

Book a pitch, fill the last spot in a five-a-side game or take your squad through a knockout tournament. KICKS connects players, captains and pitch owners in **Arabic and English** across desktop and mobile.

<p align="center">
  <a href="docs/project/home.png"><img src="docs/project/home.png" width="49%" alt="KICKS homepage in dark mode"></a>
  <a href="docs/project/fields.png"><img src="docs/project/fields.png" width="49%" alt="Field directory with location search, pitch sizes and nearby filters"></a>
</p>

<p align="center">
  <a href="docs/project/KICKS-Documentation.pdf"><img src="docs/project/report.svg" width="140" alt="Read the project report (PDF)"></a>
  <a href="docs/project/KICKS-Presentation.pdf"><img src="docs/project/slides.svg" width="140" alt="View the presentation (PDF)"></a>
  <br>
  <sub>Editable files &nbsp; · &nbsp; <a href="docs/project/KICKS-Documentation.docx">Word</a> &nbsp; · &nbsp; <a href="docs/project/KICKS-Presentation.pptx">PowerPoint</a></sub>
</p>

## <img src="docs/project/game.svg" width="26" align="absmiddle" alt=""> Matchday on KICKS

**One spot left in Irbid.** A five-a-side game has nine players. Four hours before kick-off, KICKS alerts active players that the match needs one more. When the tenth player joins, anyone who still owes a fee gets **30 minutes to pay**. If someone misses the deadline, their spot reopens. Paid players keep theirs.

| Who | What they can do |
| :--- | :--- |
| **Player** | Find pitches within 40 km, sorted by straight-line distance. Compare rates, reserve a time or join an open game. Request team membership for free. |
| **Captain** | Review applications, build a squad, challenge another team and register for tournaments. |
| **Pitch owner** | Manage availability, track demand by hour and venue, run a tournament draw and advance winners through the bracket. |
| **Administrator** | Review accounts, ownership documents, new teams and payments flagged after an owner cancels a paid booking. |

The notification bell keeps decisions, payment requests and results separate from private messages. The [World Football section](Services/WorldFootball/FootballDataClient.cs) brings in international fixtures, results and league tables from football-data.org.

## <img src="docs/project/ai.svg" width="26" align="absmiddle" alt=""> AI for players and pitch owners

**“Where can I play tonight in Irbid?”** The [bilingual assistant](Services/Assistant/AssistantDiscoveryService.cs) checks site listings against the player’s request. Players can also ask by voice, select a control for an explanation or ask the assistant to open another page.

**“Where should the floodlights go?”** Owners can enter pitch dimensions and site preferences in the [pitch planner](Services/Assistant/PitchPlannerService.cs). The resulting 2D and 3D views show a proposed arrangement of lights, benches and entrances.

## <img src="docs/project/stack.svg" width="26" align="absmiddle" alt=""> Technology and architecture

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

ASP.NET Core MVC handles requests, Identity manages sign-in and roles, and Razor renders the interface. Three.js powers the interactive football campus. Application services enforce booking and competition rules before saving changes through Entity Framework Core.

<p align="center"><a href="docs/project/architecture.svg"><img src="docs/project/architecture.svg" width="100%" alt="Browser and Razor views connect to ASP.NET Core MVC. Application services connect to SQL Server, Ollama and external APIs."></a></p>

<details>
<summary><strong>Explore the source code</strong></summary>

| Area | Where to start |
| :--- | :--- |
| Requests and permissions | [Application startup](Program.cs) · [Controllers](Controllers/) |
| Pages and shared components | [Razor views](Views/) · [Shared layouts](Views/Shared/) · [Design system](DESIGN.md) |
| Match rules | [Bookings](Services/Bookings/BookingService.cs) · [Teams](Services/Teams/TeamService.cs) · [Tournaments](Services/Tournaments/TournamentService.cs) |
| Open games | [Joining](Services/Activities/OpenGameService.cs) · [Payment deadlines](Services/Payments/PaymentReservations.cs) · [Notifications](Services/NotificationService.cs) |
| Data model | [Database context](Data/KicksDbContext.cs) · [Migrations](Data/Migrations/) |
| Assistant | [Conversation services](Services/Assistant/) · [Site knowledge](Knowledge/) |

</details>

## <img src="docs/project/run.svg" width="26" align="absmiddle" alt=""> Run locally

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
