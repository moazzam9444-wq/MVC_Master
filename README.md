<div align="center">

# KICKS

### Your pitch. Your people. Your next match.

Book a football field, find people to play with, and bring your team into the game.

<p>
  <img src="https://img.shields.io/badge/.NET-10-07111F?style=flat-square&amp;logo=dotnet&amp;logoColor=white" alt=".NET 10">
  <img src="https://img.shields.io/badge/ASP.NET_Core-MVC-07111F?style=flat-square" alt="ASP.NET Core MVC">
  <img src="https://img.shields.io/badge/SQL_Server-EF_Core-07111F?style=flat-square" alt="SQL Server and Entity Framework Core">
  <img src="https://img.shields.io/badge/Ollama-qwen3%3A8b-B6FF48?style=flat-square&amp;logoColor=07111F" alt="Ollama with qwen3:8b">
  <img src="https://img.shields.io/badge/Stripe-Test_Mode-B6FF48?style=flat-square" alt="Stripe test mode">
</p>

[Experience](#the-experience) · [Features](#what-you-can-do) · [AI Assistant](#kicks-assistant) · [Getting Started](#getting-started) · [Architecture](#architecture) · [Documentation](#documentation)

</div>

[![Current KICKS homepage with its football photography, navy and lime identity, and booking actions](docs/screenshots/home-current.png)](docs/screenshots/home-current.png)

<p align="center"><sub>Current application · Public homepage · Demo preview</sub></p>

## Built around matchday

KICKS is a football booking and community platform for Jordan. It connects players looking for a game, captains building teams, and field owners managing their venues in one ASP.NET Core MVC application.

The project combines a custom Razor frontend, SQL-backed business workflows, role-based workspaces, and a local AI assistant. Booking availability, prices, permissions, and competition rules are checked by existing backend services.

| Book | Play | Connect |
| --- | --- | --- |
| Explore fields, check available sessions, and manage reservations. | Join Open Games or enter team competitions. | Build a squad, arrange a challenge, and contact the people involved. |

## The experience

A navy and lime visual identity, football photography, custom typography, responsive layouts, and light/dark themes carry through the public pages and role dashboards. The assistant supports Arabic and English messages with independent RTL/LTR handling.

<table>
  <tr>
    <th width="50%">Find your field</th>
    <th width="50%">Find your team</th>
  </tr>
  <tr>
    <td><a href="docs/screenshots/fields-current.png"><img src="docs/screenshots/fields-current.png" alt="Current KICKS field directory with location filters and venue discovery" width="100%"></a></td>
    <td><a href="docs/screenshots/teams-current.png"><img src="docs/screenshots/teams-current.png" alt="Current KICKS team directory and community presentation" width="100%"></a></td>
  </tr>
</table>

These captures use the public pages of an isolated demo database. Sample listings are demo content. [Screenshot provenance and earlier captures →](docs/screenshots/README.md)

## What you can do

### Discover and participate

| Feature | What it is for |
| --- | --- |
| **Fields and bookings** | Browse venues, compare hourly prices, explore amenities, and check live availability before reserving a session. Nearby discovery uses consent-based location access. |
| **Open Games** | Find a match to join as an individual. Joining requires an active player account, a future scheduled game, and available capacity. |
| **Teams** | Create a squad, discover recruiting teams, and send membership requests. Captains review requests and manage their rosters; a request is not confirmed membership. |
| **Challenges** | Send a targeted proposal from one team captain to another. Acceptance rechecks the participants, field, price, and proposed interval. |
| **Tournaments** | Explore competitions, register eligible teams, and follow single-elimination draws, fixtures, and results. Owners can organize events for 2–64 teams. |
| **Messages** | Communicate through authorized account, booking, and challenge relationships. Conversations remain restricted to permitted participants. |

### Workspaces for each role

| Role | Workspace capabilities |
| --- | --- |
| **Player** | Manage bookings, memberships, registrations, teams, challenges, and permitted conversations. Captains receive the relevant team actions. |
| **Field owner** | Publish and maintain fields, manage reservations and Open Games, organize tournaments, and edit the owner's own profile. |
| **Administrator** | Review account applications and ownership documents, oversee platform records, review sandbox payments and feedback, and manage site presentation settings. |

Public listings can be browsed without signing in. Registration, approved account status, current role, and resource ownership determine which actions are available.

## KICKS Assistant

A local, context-aware assistant for discovering football opportunities and understanding the website.

- **Situation-based recommendations:** suggests a suitable feature based on the user's goal, explains why it fits, and offers a relevant next action.
- **Conversation continuity:** keeps relevant goals, city, budget, and preferences available for follow-up requests; public chat history survives navigation and refresh within the tab session.
- **Grounded website guidance:** uses **35 existing Knowledge Base topics** for feature explanations, comparisons, instructions, and navigation.
- **Live discovery:** uses existing search and booking services for actual fields, games, teams, and competitions. It does not generate prices or availability from model knowledge.
- **Arabic and English:** understands conversational requests, supports mixed-language conversations, and keeps message direction separate from interface language.
- **Backend validation:** structured model outputs are validated before allowlisted services execute. Account reads remain scoped to the authenticated user.

**Configured model:** `qwen3:8b` through Ollama, with `think=false`. A local fallback handles supported requests when the model is unavailable; ambiguous requests can require clarification.

The assistant explains and retrieves information. Booking, payment, joining, approvals, and other state-changing actions remain on their authorized website pages. Model availability and response latency depend on the local Ollama environment.

## Technology

| Layer | Stack |
| --- | --- |
| Application | C# · .NET 10 · ASP.NET Core MVC · Razor Views |
| Persistence | SQL Server · Entity Framework Core 10.0.14 |
| Identity | ASP.NET Core Identity · Cookie authentication · Role and ownership checks |
| Frontend | HTML · CSS · JavaScript · Bootstrap · GSAP · Leaflet |
| Assistant | Ollama · `qwen3:8b` · Structured JSON outputs · Reviewed Knowledge Base |
| Payments | Stripe Checkout · Stripe.net 53.1.0 · Signed webhooks · Test mode only |
| Optional sign-in | Google OAuth through the existing account and approval flow |

## Getting started

### 1. Prepare your environment

You need the **.NET 10 SDK**, SQL Server, and a compatible KICKS database. The documented local workflow uses Windows Authentication. Ollama is needed for model-backed assistant responses; Stripe and Google credentials are optional integrations.

```powershell
git clone https://github.com/moazzam9444-wq/MVC_Master.git
cd MVC_Master

dotnet restore KicksMvc.sln
dotnet tool restore
```

**Database setup is a prerequisite.** The repository contains EF mappings and migrations, but a clone alone is not a populated demo. Prepare an authorized database matching the reviewed migration history before starting the application. Normal startup does not create a database, apply migrations, or create accounts.

Read the [database artifact guidance](database/README.md) and [database setup report](docs/backend/DATABASE-SETUP-COMPLETE.md). The historical SQL export and baseline-adoption scripts are reference material, not scripts to rerun against an upgraded database.

### 2. Configure the connection and run

From the project root, store your local connection outside tracked files. Replace the database name if your reviewed database uses another name:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=Kicks;Integrated Security=True;TrustServerCertificate=True"

$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project KicksMvc.csproj --no-launch-profile --urls http://127.0.0.1:5602
```

Open **[http://127.0.0.1:5602/index.html](http://127.0.0.1:5602/index.html)**. You can also open `KicksMvc.sln` in Visual Studio and run the `KicksMvc` profile.

New player and owner accounts need administrator approval. There are no automatically created default accounts. Demo fixture tooling exists for isolated test databases; it is not a production seed process.

### 3. Enable the AI assistant

Start Ollama and pull the model configured in [appsettings.json](appsettings.json):

```powershell
ollama pull qwen3:8b
```

The application uses `http://127.0.0.1:11434/` by default. Keep Ollama running while using model-backed chat. The rest of the website still requires its SQL Server connection independently of Ollama.

<details>
<summary><strong>Optional integrations and explicit setup commands</strong></summary>

#### Stripe test payments

The integration accepts **test-mode credentials only**. Run the existing hidden-input helper in an interactive PowerShell 7+ terminal:

```powershell
pwsh -File scripts/setup-stripe-test-secrets.ps1
```

Then start the local listener from the project root with the database configuration available:

```powershell
dotnet build KicksMvc.csproj --configuration Release
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet bin/Release/net10.0/KicksMvc.dll --stripe-local-listener
```

Keep the listener running and wait for `READY` before starting or restarting the website. The default checkout return origin and webhook forwarding target use port `5602`. The listener expects the documented Windows-authenticated local database configuration. See the [Stripe sandbox guide](docs/backend/STRIPE-SANDBOX-COMPLETE.md) for details.

**Where the keys live.** The Stripe test keys, the webhook signing secret and the Google client settings are read from .NET user secrets: `%APPDATA%\Microsoft\UserSecrets\42470eff-9b73-4b47-a559-141b0ffc1e3a\secrets.json`. Never commit that file and never print it; to check it exists, use `Test-Path` on that path rather than `dotnet user-secrets list`, which shows the values.

**If the presentation start reports `TestCredentialsRequired`.** The shell that started the site cannot see that file. Desktop apps that run in a Windows app container (for example the Codex and Claude desktop apps) redirect `%APPDATA%` to their own package folder, so secrets set from inside one of them are invisible to a normal PowerShell, and the other way round. Either start the site from the same app that set the secrets, or copy the file once into the real profile from a normal PowerShell:

```powershell
$id = '42470eff-9b73-4b47-a559-141b0ffc1e3a'
$from = "$env:LOCALAPPDATA\Packages\OpenAI.Codex_2p2nqsd0c76g0\LocalCache\Roaming\Microsoft\UserSecrets\$id\secrets.json"
$to = "$env:APPDATA\Microsoft\UserSecrets\$id"
New-Item -ItemType Directory -Force $to | Out-Null
Copy-Item $from $to
```

Then start the site from that normal PowerShell with `tests/PresentationPrep/Start-Presentation.ps1`. It should end with `Stripe TEST True · listener True`. The listener saves a fresh webhook secret into whichever copy it can see, so start the site from one place.

#### Google sign-in

Configure `Authentication:Google:ClientId` and `Authentication:Google:ClientSecret` through .NET User Secrets or environment configuration. The provider is enabled only when both values are present. Existing account, role, and approval rules still apply.

#### First administrator and amenities

After database preparation, these explicit Development setup commands are available:

```powershell
dotnet run --project KicksMvc.csproj --launch-profile KicksMvc -- --initialize-field-amenities
dotnet run --project KicksMvc.csproj --launch-profile KicksMvc -- --provision-admin
```

Administrator provisioning is interactive and refuses to create another first administrator when one already exists. Review the [authentication guide](docs/backend/AUTHENTICATION-COMPLETE.md) before using it.

</details>

## Architecture

```mermaid
flowchart LR
    Browser[Browser and Razor UI] --> MVC[MVC controllers]
    MVC --> Auth[Identity and authorization]
    MVC --> Domain[Domain services]
    MVC --> Assistant[Assistant orchestration]
    KB[Reviewed Knowledge Base] --> Assistant
    Assistant <--> Ollama[Local Ollama]
    Assistant --> Domain
    Domain --> SQL[(SQL Server)]
    Domain --> Stripe[Stripe TEST Checkout]
    Stripe --> Webhook[Signed webhook]
    Webhook --> Domain
```

Controllers handle routes and authorization. Services enforce booking, membership, competition, and payment rules. EF Core owns the current data model; the assistant uses validated service calls rather than arbitrary SQL or model-generated records.

<details>
<summary><strong>Repository map</strong></summary>

```text
MVC_Master/
├── Controllers/       MVC pages, APIs, authentication, and role boundaries
├── Services/          Bookings, fields, teams, competitions, payments, assistant
├── Knowledge/         Bilingual assistant topics and structured planning prompts
├── Models/            Domain and Identity entities
├── ViewModels/        Validated inputs and presentation models
├── Data/              EF Core context, mappings, and migrations
├── Views/             Razor pages and shared components
├── wwwroot/           Styles, scripts, images, fonts, and vendor assets
├── tests/             Integration, assistant, and browser checks
├── scripts/           Explicit setup and verification helpers
└── docs/              Setup notes, design reports, and verification evidence
```

</details>

## Quality

The repository includes SQL/API integration checks, browser workflows, authorization and privacy checks, assistant evaluations, and focused conversation regressions. Historical full-suite results and current focused checks have different scopes; the reports should be read with their recorded dates and limitations.

| Area | Reference |
| --- | --- |
| Booking, account, and role workflows | [Phase 8 verification](docs/phase8/FINAL-REPORT.md) |
| Premium interface and responsive refinement | [Design report](docs/phase8-2/FINAL-REPORT.md) · [Recorded test results](docs/phase8-2/TEST-RESULTS.md) |
| Assistant goal and preference continuity | [Recommendation checks](tests/Auth.Integration/AssistantRecommendationTests.cs) |
| Assistant topic coverage and synthesis | [Guidance checks](tests/Auth.Integration/AssistantGuidanceTests.cs) |
| Assistant safety boundaries | [Safety checks](tests/Auth.Integration/AssistantSafetyTests.cs) |

A model inspection can run without opening a database connection:

```powershell
dotnet run --project KicksMvc.csproj --no-launch-profile -- --verify-model
```

Mutating test suites require an explicitly configured, separately restored test database through `KICKS_TEST_CONNECTION`. Their isolation guard rejects the original `Kicks` database. Review the [test database guard](tests/Auth.Integration/TestDatabase.cs) before running fixtures or integration suites.

## Operational boundaries

- **Scheduling:** one- or two-hour sessions start on full hours, from 13:00 and ending by 23:00, in Amman time (UTC+03:00). Availability is rechecked through the booking workflow.
- **Payments:** Stripe is sandbox-only. JOD is the original pricing currency; test checkout uses the configured fixed conversion of **1 JOD = 1.40 USD**. A verified webhook, not a browser redirect, confirms payment.
- **Financial review:** automatic refunds and real payouts are not implemented. A review flag does not execute a refund or settlement.
- **Accounts:** owner profile editing is implemented. Self-service password recovery and password changes are not currently available.
- **Private files:** credentials, local configuration, database backups, and `App_Data` uploads are excluded from Git. Preserve database backups and their associated uploads together.

## Documentation

[Database](database/README.md) · [Authentication](docs/backend/AUTHENTICATION-COMPLETE.md) · [Bookings](docs/backend/BOOKING-COMPLETE.md) · [Teams](docs/backend/TEAMS-COMPLETE.md) · [Open Games and Challenges](docs/backend/OPEN-GAMES-CHALLENGES-COMPLETE.md) · [Tournaments](docs/backend/TOURNAMENTS-COMPLETE.md) · [Payments](docs/backend/STRIPE-SANDBOX-COMPLETE.md)

[Design system](DESIGN.md) · [Route inventory](docs/phase8/ROUTE-INVENTORY.md) · [Screenshot provenance](docs/screenshots/README.md)

---

<div align="center">

**KICKS · Book. Play. Connect.**

Built by [moazzam9444](https://github.com/moazzam9444-wq) · [Explore the repository](https://github.com/moazzam9444-wq/MVC_Master)

</div>
