![KICKS — Make it matchday.](docs/project/kicks-header.png)

# KICKS · Local football in Jordan

KICKS brings players, captains and pitch owners together in one Arabic and English platform. Book a pitch for your group, take the last spot in a five-a-side game or lead your team through a knockout tournament.

[**Documentation**](docs/project/KICKS-Documentation.pdf) · [Word](docs/project/KICKS-Documentation.docx) &nbsp; | &nbsp; [**Presentation**](docs/project/KICKS-Presentation.pdf) · [PowerPoint](docs/project/KICKS-Presentation.pptx)

## Matchday on KICKS

| If you want to… | How it works |
| :--- | :--- |
| **Find a pitch nearby** | Allow location access to see venues within 40 km, sorted by straight-line distance. Compare prices and available times before reserving a slot. |
| **Play without a team** | Pick an open game by kick-off time, location and available places. Payment opens once the roster fills. |
| **Build a squad** | Apply to join a team for free or create one for administrator approval. Captains review applications and manage the roster. |
| **Find an opponent** | Post a challenge, review offers from other captains and agree on a match. |
| **Compete for a title** | Register a squad for a cup. The organiser runs the draw, schedules fixtures and advances winners through the bracket. |

### How the last spot works

Imagine a **5v5 game in Irbid** with nine players signed up. If the game is still short within four hours of kick-off and more than 30 minutes remain, KICKS alerts active players once with the number of places left.

When the tenth player joins, everyone who still owes a fee gets a **30-minute payment window**. If someone misses the deadline, their place reopens. Players who already paid keep their spots.

[Open game logic](Services/Activities/OpenGameService.cs) · [Payment deadlines](Services/Payments/PaymentReservations.cs) · [Notifications](Services/NotificationService.cs)

## Managing the game

**Pitch owners** manage venues, bookings and competitions from their dashboard. Booking charts show busy hours and demand by pitch. AI Tools turns site dimensions and notes into a proposed layout with lighting, benches and entrances.

**Administrators** review account applications, ownership documents, new teams and payments that need attention. A player cancelling a paid booking must acknowledge that the fee will be kept. An owner cancelling a paid booking sends the payment for review.

**Players** receive booking updates, team decisions and match results in their preferred language. Private conversations stay in Messages. The bilingual assistant can explain a page, respond to voice commands and help players find a game.

**World Football** brings international fixtures, results and league tables into a separate section powered by the [football-data.org API](Services/WorldFootball/FootballDataClient.cs).

## Inside the application

KICKS uses **ASP.NET Core MVC on .NET 10**, with Razor views, Identity cookies and SQL Server through Entity Framework Core. The interface supports Arabic right-to-left layouts, English, light and dark themes, and mobile screens.

| Area | Where to start |
| :--- | :--- |
| Requests and permissions | [Application startup](Program.cs) · [Controllers](Controllers/) |
| Pages and shared components | [Razor views](Views/) · [Shared layouts](Views/Shared/) · [Design system](DESIGN.md) |
| Match rules | [Bookings](Services/Bookings/BookingService.cs) · [Teams](Services/Teams/TeamService.cs) · [Tournaments](Services/Tournaments/TournamentService.cs) |
| Data model | [Database context](Data/KicksDbContext.cs) · [Migrations](Data/Migrations/) |
| Assistant | [Conversation services](Services/Assistant/) · [Site knowledge](Knowledge/) |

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
