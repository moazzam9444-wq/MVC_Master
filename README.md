# KICKS · Football in Jordan

[![KICKS — Book a pitch, build a team and organise a match. Open the presentation.](docs/project/KICKS-Cover.jpg)](docs/project/KICKS-Presentation.pdf)

| Project materials | Read online | Editable file |
| :--- | :--- | :--- |
| **Project documentation** · 25 pages | [Read the report (PDF)](docs/project/KICKS-Documentation.pdf) | [Word (.docx)](docs/project/KICKS-Documentation.docx) |
| **Presentation** · 10 slides | [View the slides (PDF)](docs/project/KICKS-Presentation.pdf) | [PowerPoint (.pptx)](docs/project/KICKS-Presentation.pptx) |

[Matchday](#matchday) · [Workspaces](#workspaces) · [Architecture](#architecture) · [Local setup](#local-setup) · [Integrations](#integrations)

## Matchday

Nine players are ready for a five-a-side game in Irbid. The tenth has just cancelled. A player nearby wants to play tonight but has no team. **KICKS** lets that player find the open spot, join the match and pay when the squad is complete.

The same platform handles private pitch reservations, team recruitment and local competitions across Jordan. Players can switch between English and Arabic, use right-to-left layouts and choose a light or dark theme.

### Two ways to play

| | Reserve a pitch | Join an open game |
| :--- | :--- | :--- |
| **Who it suits** | A group that already has its players | An individual looking for a place |
| **What to choose** | A venue, date, start time and duration | A scheduled match with room on the roster |
| **When to pay** | At checkout for the requested session | Once the game fills, unpaid players receive a 30-minute payment request |
| **If plans change** | Before kick-off, the player can cancel after accepting that the fee will be kept | An unpaid place opens up again when its deadline expires. A paid player who leaves forfeits the fee. |

**Near Me** uses location permission to show pitches within 40 km, nearest first. The distance on each card is measured in a straight line. If a game still needs players in the four hours before kick-off, KICKS can send a one-time alert with the remaining places.

### From a first game to a tournament

1. **Join a team.** A player applies for a vacant position. The captain reviews the request and can accept the player without a membership fee.
2. **Find an opponent.** A captain posts a challenge, reviews applications from other teams and agrees on a match with another captain.
3. **Enter a cup.** The captain registers an eligible squad and pays the entry fee. The organiser runs the draw and advances winners through the bracket.
4. **Follow the result.** The notification bell shows decisions, fixtures and results in the reader’s language. Private messages stay separate from these updates.

## Workspaces

| Who | What they can do |
| :--- | :--- |
| **Visitor** | Browse fields, open games and World Football, or visit the About and Contact pages. |
| **Player** | Reserve pitches, pay for matches, request team membership and track bookings and notifications. |
| **Captain** | Manage the roster, answer applications, arrange challenges and register the team for competitions. Captain permissions belong to the player who leads the team. |
| **Field owner** | Maintain venues and schedules, manage reservations, publish games, organise tournaments and review booking trends. |
| **Administrator** | Review account applications, ownership documents, new teams and payments that need attention. |

### Beyond local fixtures

- **KICKS Assistant** answers questions in Arabic and English using site information and available listings. Players can ask about the current page, select a control for an explanation or use voice navigation.
- **AI Tools** gives owners a conceptual pitch layout based on site dimensions and notes, with suggested positions for lighting, benches and entrances.
- **World Football** brings fixtures, results, club details and league standings from football-data.org into a separate section of the site.

## Architecture

KICKS runs on **ASP.NET Core MVC (.NET 10)**. Razor renders the pages, Identity authenticates accounts with cookies, and Entity Framework Core stores application data in SQL Server.

| Layer | Responsibility | Source |
| :--- | :--- | :--- |
| Web | Routes, requests, sign-in and access checks | [Program.cs](Program.cs) · [Controllers](Controllers/) |
| Interface | Razor templates, shared navigation, styles and browser interactions | [Views](Views/) · [Static assets](wwwroot/) |
| Business rules | Availability, capacity, payment deadlines and competition progress | [Bookings](Services/Bookings/BookingService.cs) · [Open games](Services/Activities/OpenGameService.cs) · [Tournaments](Services/Tournaments/TournamentService.cs) |
| Persistence | Entity relationships, constraints and schema changes | [DbContext](Data/KicksDbContext.cs) · [Migrations](Data/Migrations/) |
| Assistant | Conversation handling, site knowledge and permitted data lookups | [Assistant services](Services/Assistant/) · [Knowledge](Knowledge/) |

**Example request.** A player chooses a time on `/fields/details`. The server checks the session against the field schedule and existing reservations, calculates the price and holds the slot for checkout. For Stripe payments, a verified webhook confirms the payment. The owner receives a booking notification and the player can see the reservation in their dashboard.

## Local setup

Use **PowerShell**, the **.NET 10 SDK**, **SQL Server** and an authorised copy of a compatible KICKS database. The commands below use Windows Authentication.

### 1. Get the application

```powershell
git clone --branch Mohammad-Update1 https://github.com/moazzam9444-wq/MVC_Master.git
cd MVC_Master
dotnet restore KicksMvc.sln
dotnet tool restore
dotnet build KicksMvc.csproj --no-restore
```

### 2. Connect SQL Server

Restore the database on your local instance and replace `KicksLocal` below with its actual name. Normal startup does not create the schema, seed accounts or apply migrations. The [database notes](database/README.md) explain which SQL files are historical references.

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=KicksLocal;Integrated Security=True;TrustServerCertificate=True"
```

Keep credentials, database backups and private uploads outside Git. New accounts and newly created teams require administrator approval, so the restored database needs an administrator for those workflows.

### 3. Start KICKS

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project KicksMvc.csproj --no-launch-profile --urls http://127.0.0.1:5602
```

Open [KICKS locally](http://127.0.0.1:5602/) and browse `/fields`, `/open-games` or `/world-football`. Stop the process with **Ctrl+C**.

<details>
<summary><strong>Prepared presentation environment · Irbid matchday</strong></summary>

On the configured Windows presentation machine, the [playground launcher](tests/Playground/Start-Playground.ps1) uses the existing **Kicks** database and port **5630**. It has its own database settings and requires the local payment configuration.

```powershell
.\tests\Playground\Start-Playground.ps1
```

Open [the local playground](http://localhost:5630/). The [Arabic walkthrough](docs/playground.md) covers the prepared accounts, final open-game place, team application and Irbid cup draw. The roster and transactions are demonstration data.

```powershell
.\tests\Playground\Start-Playground.ps1 -Stop
```

</details>

## Integrations

| Feature | Local configuration |
| :--- | :--- |
| Assistant | Run Ollama at `http://127.0.0.1:11434` with the models below. See [model settings](appsettings.json). |
| World Football | Store `FootballData:ApiKey` in .NET User Secrets. [Provider setup in Arabic](docs/world-football.md) |
| Payments | Use [Stripe sandbox credentials and signed webhooks](docs/backend/STRIPE-SANDBOX-COMPLETE.md). The presentation environment also supports a CliQ simulation and the JoPACC sandbox. No real funds move in these flows. |
| Google sign-in | Set both `Authentication:Google:ClientId` and `Authentication:Google:ClientSecret` in User Secrets to enable the provider. |

```powershell
ollama pull qwen2.5:7b
ollama pull embeddinggemma:300m
```

For more detail, see the [pitch planner](docs/owner-ai-tools.md), [nearby search](docs/nearby-40-review.md), [design system](DESIGN.md) and [legacy URL mappings](Services/CleanPageRoutes.cs).

---

**Mohammad Mustafa** · Orange Coding Academy – Irbid · Cohort 6<br>
KICKS · Graduation project · 24 December 2026
