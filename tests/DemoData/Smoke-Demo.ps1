[CmdletBinding()]
param([switch]$Actions, [switch]$Ai)
$ErrorActionPreference='Stop'
$demoBase='http://localhost:5621'
$demoRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$state=Get-Content (Join-Path $demoRoot '.local/demo-platform/host.json') -Raw | ConvertFrom-Json
if($state.Database -ne 'Kicks_BookingTest_20261203_a17e2026' -or $state.Url -ne $demoBase){throw 'Unexpected demo host.'}
function Check($ok,$label){if(!$ok){throw "FAIL $label"};Write-Host "PASS $label"}
function Get-Token($html){$match=[regex]::Match($html,'name="__RequestVerificationToken"[^>]*value="([^"]+)"');if($match.Success){return [System.Net.WebUtility]::HtmlDecode($match.Groups[1].Value)};$state=[regex]::Match($html,'<script id="kicks-auth-state" type="application/json">(.*?)</script>');if($state.Success){return ($state.Groups[1].Value | ConvertFrom-Json).token};throw 'Expected antiforgery token missing.'}
function Login($key,$role){
 $session=[Microsoft.PowerShell.Commands.WebRequestSession]::new()
 $page=Invoke-WebRequest "$demoBase/Pages/Auth/login.html" -WebSession $session
 $page=Invoke-WebRequest "$demoBase/Pages/Auth/login.html" -WebSession $session -Method Post -Body @{Email="$key@kicks-demo.test";Password='KicksDemo2026!';__RequestVerificationToken=(Get-Token $page.Content)}
 $dashboard=Invoke-WebRequest "$demoBase/Pages/Dashboard/$role.html" -WebSession $session -SkipHttpErrorCheck
 Check ($dashboard.StatusCode -eq 200 -and $dashboard.Content -match 'dashboardMain') "$key normal password login and $role dashboard"
 return $session
}
function Form($session,$path,$body){
 $page=Invoke-WebRequest "$demoBase/index.html" -WebSession $session
 $body.__RequestVerificationToken=Get-Token $page.Content
 return Invoke-RestMethod "$demoBase$path" -WebSession $session -Method Post -Body $body
}
$catalog=Invoke-RestMethod "$demoBase/api/fields"
Check ($catalog.Total -eq 24) '24 public fields; archived field excluded'
$irbid=Invoke-RestMethod "$demoBase/api/fields?City=Irbid&Max=20&Sort=price-low"
Check ($irbid.Total -eq 2 -and $irbid.Items[0].Price -eq 0 -and $irbid.Items[1].Price -eq 18) 'Irbid price filtering returns only matching demo venues'
$media=0
foreach($id in 1..24){$f=Invoke-RestMethod "$demoBase/api/fields/$id";$r=Invoke-WebRequest "$demoBase$($f.Photo)";if($r.StatusCode -eq 200 -and $r.Headers['Content-Type'] -match 'image/'){$media++}}
Check ($media -eq 24) 'all public field photographs load through authorized media endpoints'
$logos=0
foreach($id in 1..12){$t=Invoke-RestMethod "$demoBase/api/teams/$id";if($t.Logo){$r=Invoke-WebRequest "$demoBase$($t.Logo)";if($r.StatusCode -eq 200){$logos++}}}
Check ($logos -eq 12) 'all 12 team logos load'
$cup=Invoke-RestMethod "$demoBase/api/tournaments/1"
Check ($cup.Status -eq 'Completed' -and @($cup.Matches | Where-Object Status -eq 'Completed').Count -eq 3) 'completed tournament exposes actual fixture results'
$tomorrow=[DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(3)).AddDays(1).ToString('yyyy-MM-dd')
$availability=Invoke-RestMethod "$demoBase/api/fields/1/availability?date=$tomorrow&durationMinutes=60"
Check (@($availability.Slots | Where-Object {$_.Hour -in 18,19 -and !$_.Available}).Count -eq 2 -and @($availability.Slots | Where-Object Available).Count -gt 0) 'tomorrow 18:00–20:00 game blocks Yarmouk; other hours remain available'
$player=Login 'player78' 'player'
$owner=Login 'owner01' 'owner'
$admin=Login 'admin' 'admin'
$captain=Login 'player01' 'player'
$denied=Invoke-WebRequest "$demoBase/Pages/Dashboard/admin.html" -WebSession $player -SkipHttpErrorCheck
Check ($denied.StatusCode -eq 403) 'player cannot access administrator dashboard'
$contacts=Invoke-RestMethod "$demoBase/api/messages/contacts" -WebSession $player
$accounts=Invoke-WebRequest "$demoBase/Pages/Auth/accounts?status=Pending" -WebSession $admin
Check ($accounts.StatusCode -eq 200 -and $accounts.Content -match 'pending-owner@kicks-demo.test') 'administrator sees pending owner approval fixture'
$request=Invoke-RestMethod "$demoBase/api/teams/1" -WebSession $captain
Check (@($request.Requests).Count -gt 0) 'captain receives actionable membership requests'
if($Actions){
 $joined=Form $player '/games/1/join' @{Position='Midfielder'}
 Check ($joined.message -match 'Joined') 'live endpoint joins upcoming Open Game'
 $left=Form $player '/games/1/leave' @{}
 Check ($left.message -match 'left') 'live endpoint leaves game and releases spot'
 $date=[DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(3)).AddDays(40).ToString('yyyy-MM-dd')
 $q=Invoke-RestMethod "$demoBase/bookings/quote?fieldId=12&date=$date&hour=13&durationMinutes=120" -WebSession $player
 $new=Form $player '/bookings' @{QuoteToken=$q.QuoteToken}
 Check ($new.booking.Status -eq 'Confirmed' -and $new.booking.Price -eq 0) 'live free booking quote and creation'
 $b=Invoke-RestMethod "$demoBase/bookings/$($new.booking.Id)" -WebSession $player
 $cancel=Form $player "/bookings/$($b.Id)/cancel" @{Version=$b.Version}
 Check ($cancel.message -match 'cancelled') 'live player cancellation using current reservation version'
 $q=Invoke-RestMethod "$demoBase/bookings/quote?fieldId=5&date=$date&hour=13&durationMinutes=60" -WebSession $player
 $new=Form $player '/bookings' @{QuoteToken=$q.QuoteToken}
 Check ($new.booking.Status -eq 'Pending' -and $new.booking.Price -eq 25) 'paid booking creates real 30-minute sandbox hold'
 $review=Invoke-WebRequest "$demoBase$($new.paymentUrl)" -WebSession $player
 Check ($review.Content -match '25.00' -and $review.Content -match '35.00' -and $review.Content -match 'Continue to Stripe TEST') 'sandbox review shows 25 JOD / 35 USD and active test checkout'
 $paymentPath=$review.BaseResponse.RequestMessage.RequestUri.AbsolutePath
 $cancel=Form $player "$paymentPath/cancel" @{}
 $cancelled=Invoke-RestMethod "$demoBase/bookings/$($new.booking.Id)" -WebSession $player
 Check ($cancelled.Status -eq 'Cancelled') 'unpaid sandbox cancellation releases reservation'
}
if($Ai){
 $page=Invoke-WebRequest "$demoBase/index.html" -WebSession $player
 $timer=[Diagnostics.Stopwatch]::StartNew()
 $answer=Invoke-RestMethod "$demoBase/api/assistant/chat" -WebSession $player -Method Post -ContentType 'application/json' -Headers @{'RequestVerificationToken'=(Get-Token $page.Content)} -Body (@{message='بدي ملاعب بإربد سعر الساعة أقل من 20 دينار';context=@{}} | ConvertTo-Json) -TimeoutSec 120
 $timer.Stop()
 $answer | ConvertTo-Json -Depth 30 | Set-Content (Join-Path $demoRoot '.local/demo-platform/assistant-smoke.json')
 Check ($answer.intent -eq 'search' -and $answer.results.total -eq 2 -and @($answer.results.items | Where-Object {$_.city -ne 'Irbid' -or $_.price -ge 20 -or $_.id -notin 1,4}).Count -eq 0) 'live Arabic AI search is grounded in demo field IDs 1 and 4'
 Write-Host "Assistant source: $($answer.mode); live latency $($timer.ElapsedMilliseconds) ms."
}
