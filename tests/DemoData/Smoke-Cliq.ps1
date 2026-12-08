$ErrorActionPreference='Stop'
$demoBase='http://localhost:5621'
$demoRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$state=Get-Content (Join-Path $demoRoot '.local/demo-platform/host.json') -Raw | ConvertFrom-Json
if($state.Database -ne 'Kicks_BookingTest_20261203_a17e2026' -or $state.Url -ne $demoBase){throw 'Unexpected demo host.'}
$session=[Microsoft.PowerShell.Commands.WebRequestSession]::new()
function Check($ok,$label){if(!$ok){throw "FAIL $label"};Write-Host "PASS $label"}
function Token {
 $page=Invoke-WebRequest "$demoBase/index.html" -WebSession $session
 $match=[regex]::Match($page.Content,'<script id="kicks-auth-state" type="application/json">(.*?)</script>')
 return ($match.Groups[1].Value | ConvertFrom-Json).token
}
function Form($path,$body){$body.__RequestVerificationToken=Token;return Invoke-WebRequest "$demoBase$path" -WebSession $session -Method Post -Body $body}
Form '/Pages/Auth/login.html' @{Email='player78@kicks-demo.test';Password='KicksDemo2026!'} | Out-Null
$date=[DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(3)).AddDays(80).ToString('yyyy-MM-dd')
function Hold {
 $slots=Invoke-RestMethod "$demoBase/api/fields/5/availability?date=$date&durationMinutes=60"
 $hour=($slots.Slots | Where-Object Available | Select-Object -First 1).Hour
 $q=Invoke-RestMethod "$demoBase/bookings/quote?fieldId=5&date=$date&hour=$hour&durationMinutes=60" -WebSession $session
 $booking=(Form '/bookings' @{QuoteToken=$q.QuoteToken}).Content | ConvertFrom-Json
 $review=Invoke-WebRequest "$demoBase$($booking.paymentUrl)" -WebSession $session
 Check ($review.Content -match 'Continue to Stripe TEST' -and $review.Content -match 'Continue with CliQ demo') 'live checkout offers Stripe and CliQ'
 $path=$review.BaseResponse.RequestMessage.RequestUri.AbsolutePath
 Form "$path/cliq" @{} | Out-Null
 return [pscustomobject]@{Booking=$booking.booking.Id;Id=($path -split '/')[-1]}
}
foreach($outcome in @('success','cancel','expire')){
 $p=Hold
 if($outcome -eq 'success'){
  Form "/payments/cliq/$($p.Id)/outcome" @{Outcome='failure';ExpectedAttempt='0'} | Out-Null
  $failed=Invoke-RestMethod "$demoBase/api/payments/cliq/$($p.Id)" -WebSession $session
  Check ($failed.Status -eq 'Failed' -and $failed.ReservationStatus -eq 'Pending') 'live decline retains reservation for retry'
 }
 Form "/payments/cliq/$($p.Id)/outcome" @{Outcome=$outcome;ExpectedAttempt=$(if($outcome -eq 'success'){'1'}else{'0'})} | Out-Null
 $result=Invoke-RestMethod "$demoBase/api/payments/cliq/$($p.Id)" -WebSession $session
 $booking=Invoke-RestMethod "$demoBase/bookings/$($p.Booking)" -WebSession $session
 Check ($result.IsSimulated -and !$result.SettlementVerified -and $result.AmountJod -eq 25) "live $outcome remains simulated at the database price"
 Check ($(if($outcome -eq 'success'){$result.Status -eq 'SimulatedPaid' -and $booking.Status -eq 'Confirmed'}else{$booking.Status -eq 'Cancelled' -and $result.Status -eq $(if($outcome -eq 'cancel'){'Cancelled'}else{'Expired'})})) "live $outcome updates the actual reservation"
}
$preview=Hold
@{Booking=$preview.Booking;Payment=$preview.Id;Email='player78@kicks-demo.test';Url="$demoBase/payments/cliq/$($preview.Id)"} | ConvertTo-Json | Set-Content (Join-Path $demoRoot '.local/cliq-integration/preview.json')
Write-Host "Live CliQ checks passed. Fresh interactive preview: $demoBase/payments/cliq/$($preview.Id)"
