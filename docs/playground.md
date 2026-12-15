# KICKS playground (test data in the original `Kicks` database)

Easy accounts and ready data for trying every part of KICKS by hand.

## Start

```powershell
.\tests\Playground\Start-Playground.ps1
```

Opens on http://localhost:5630 with Stripe TEST (card 4242 4242 4242 4242), the CliQ simulation and the JoPACC sandbox.
Stop it with `.\tests\Playground\Start-Playground.ps1 -Stop`.

## Refill the data (fresh dates, everything back to the start)

```powershell
dotnet run --project tests/Playground -- --reset
```

It deletes only accounts ending in `@kicks.test` and what belongs to them. Other accounts are not touched.

## Accounts — password for all: `Kicks123`

| Email | Who |
|---|---|
| `admin@kicks.test` | Admin |
| `owner1@kicks.test` | Field owner, Amman: Elite Arena (5v5), Sunrise Pitch (6v6), Olympic Ground (7v7) |
| `owner3@kicks.test` | Field owner, Irbid: Spring Field (5v5), Valley Pitch (5v5), Stars Arena (6v6) |
| `owner2@kicks.test` | Field owner waiting for the admin to approve the account |
| `p1` … `p25@kicks.test` | Players |

## Teams (5v5)

| Team | Captain | Players |
|---|---|---|
| Amman Falcons | p1 | p2–p5 |
| Irbid Lions | p6 | p7–p10 |
| Zarqa Stars | p11 | p12–p15 |
| Jerash Eagles | p16 | p17–p20 |
| Salt Rookies (half team) | p21 | p22 — p23 asked to join |

p24 and p25 have no team.

## What is ready to try

- **Tournaments**
  - *كأس النخبة — التسجيل مفتوح* (owner1): 3 of 4 teams in. Register Amman Falcons as p1, then run the draw as owner1.
  - *دوري الربيع — جارية* (owner3): semi-finals played yesterday. Enter the results as owner3, then schedule and score the final.
  - *كأس الوادي — مخلّصة*: finished, Amman Falcons are champions.
- **Challenges**: an open challenge from Irbid Lions (accept it as p1), and one from Zarqa Stars with a pending request from Jerash Eagles (answer it as p11).
- **Open games**: one with a single place left, one empty, one paid (3 JOD).
- **Teams**: p23's join request to Salt Rookies (answer as p21); p24/p25 can ask to join any team.
- **Bookings**: past completed bookings for both owners, and upcoming ones. Book a pitch yourself and pay with 4242 or JoPACC to try cancelling and refunds.
