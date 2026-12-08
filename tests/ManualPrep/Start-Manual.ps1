[CmdletBinding()]
param([switch]$Stop,[switch]$NoBuild)
$ErrorActionPreference='Stop'
$manualRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$manualCatalog='Kicks_BookingTest_20261204_b28f2026'
$manualState=Join-Path $manualRoot '.local/manual-prep'
$manualDll=Join-Path $manualRoot 'bin/ManualPreview/KicksMvc.dll'
$manualUrl='http://127.0.0.1:5621'
New-Item -ItemType Directory -Force $manualState | Out-Null
Push-Location $manualRoot
try {
 $statePath=Join-Path $manualState 'host.json'
 if(Test-Path -LiteralPath $statePath){
  $previous=Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
  if($previous.Database -ne $manualCatalog){throw 'Unexpected manual host metadata.'}
  foreach($processId in @($previous.HostPid,$previous.ListenerPid)){
   if(!$processId){continue};$processInfo=Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
   if(!$processInfo){continue}
   if($processInfo.CommandLine -notlike "*$manualDll*" -or $processInfo.CommandLine -notmatch '5621|--stripe-test-listener'){throw 'Refusing to stop an unrelated process.'}
   if($processInfo.CommandLine -match '--stripe-test-listener'){foreach($child in Get-CimInstance Win32_Process -Filter "ParentProcessId=$processId"){if($child.Name -eq 'stripe.exe' -and $child.CommandLine -match '5621'){Stop-Process -Id $child.ProcessId -ErrorAction SilentlyContinue}}}
   Stop-Process -Id $processId -ErrorAction SilentlyContinue
  }
 }
 if($Stop){Write-Host 'Manual-session host stopped; databases and other hosts preserved.';return}
 if(Get-NetTCPConnection -LocalPort 5621 -State Listen -ErrorAction SilentlyContinue){throw 'Port 5621 is occupied. Stop the previous dedicated demo host first; no unrelated process will be stopped.'}
 $env:ASPNETCORE_ENVIRONMENT='Development'
 $env:ConnectionStrings__DefaultConnection="Server=localhost;Database=$manualCatalog;Trusted_Connection=True;TrustServerCertificate=True"
 $env:KICKS_TEST_CONNECTION=$env:ConnectionStrings__DefaultConnection
 $env:Stripe__PublicBaseUrl=$manualUrl
 $env:CliqDemo__Enabled='true'
 if(!$NoBuild){& dotnet build KicksMvc.csproj -c Release -o bin/ManualPreview --nologo;if($LASTEXITCODE -ne 0){throw 'Manual preview build failed.'}}
 if(!(Test-Path -LiteralPath $manualDll)){throw 'Manual preview binary is missing.'}
 # Existing read-only preflight verifies test credentials/mode; no transaction or database access.
 & dotnet $manualDll --verify-stripe-sandbox | Set-Content (Join-Path $manualState 'stripe-status.json') -Encoding utf8
 $stripeReady=$LASTEXITCODE -eq 0
 $listener=Start-Process dotnet -ArgumentList @("`"$manualDll`"",'--stripe-test-listener') -WorkingDirectory $manualRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $manualState 'listener.log') -RedirectStandardError (Join-Path $manualState 'listener.err.log')
 $listenerReady=$false
 for($attempt=0;$attempt -lt 55;$attempt++){
  Start-Sleep -Milliseconds 800;$listener.Refresh();if($listener.HasExited){break}
  $listenerStatus=Join-Path $manualRoot '.local/stripe-phase/listener-status.json'
  if(Test-Path -LiteralPath $listenerStatus){$ready=Get-Content -LiteralPath $listenerStatus -Raw | ConvertFrom-Json;if($ready.Ready -and $ready.Database -eq $manualCatalog -and (Get-CimInstance Win32_Process -Filter "ProcessId=$($ready.ChildProcessId) AND ParentProcessId=$($listener.Id)")){$listenerReady=$true;break}}
 }
 $web=Start-Process dotnet -ArgumentList @("`"$manualDll`"",'--urls',$manualUrl) -WorkingDirectory $manualRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $manualState 'host.log') -RedirectStandardError (Join-Path $manualState 'host.err.log')
 @{Database=$manualCatalog;Url=$manualUrl;HostPid=$web.Id;ListenerPid=$listener.Id;StripeTestModeReady=$stripeReady;SandboxListenerReady=$listenerReady;Cliq='Local simulation, Development only';StartedAt=[DateTimeOffset]::UtcNow} | ConvertTo-Json | Set-Content -LiteralPath $statePath -Encoding utf8
 for($attempt=0;$attempt -lt 40;$attempt++){Start-Sleep -Milliseconds 500;try{$response=Invoke-WebRequest "$manualUrl/api/field-cities" -TimeoutSec 2;if($response.StatusCode -eq 200){Write-Host "Manual environment ready: $manualUrl · Stripe TEST $stripeReady · listener $listenerReady. No workflow tests run.";return}}catch{};$web.Refresh();if($web.HasExited){throw 'Manual host exited; inspect host.err.log.'}}
 throw 'Manual host readiness timed out.'
}finally{Pop-Location}
