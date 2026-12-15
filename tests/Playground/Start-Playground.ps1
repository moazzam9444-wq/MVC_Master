# Runs the site on the original "Kicks" database at http://localhost:5630, with Stripe TEST, the CliQ simulation and the JoPACC sandbox.
# Use -Stop to stop it. Fill or refresh the test data with: dotnet run --project tests/Playground -- --reset
[CmdletBinding()]
param([switch]$Stop,[switch]$NoBuild)
$ErrorActionPreference='Stop'
$presentationRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$presentationCatalog='Kicks'
$presentationState=Join-Path $presentationRoot '.local/playground'
$presentationDll=Join-Path $presentationRoot 'bin/PlaygroundPreview/KicksMvc.dll'
$presentationUrl='http://localhost:5630'
New-Item -ItemType Directory -Force $presentationState | Out-Null
Push-Location $presentationRoot
try {
 $statePath=Join-Path $presentationState 'host.json'
 if(Test-Path -LiteralPath $statePath){
  $previous=Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
  if($previous.Database -ne $presentationCatalog){throw 'Unexpected presentation host metadata.'}
  foreach($processId in @($previous.HostPid,$previous.ListenerPid)){
   if(!$processId){continue};$processInfo=Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
   if(!$processInfo){continue}
   if($processInfo.CommandLine -notlike "*$presentationDll*" -or $processInfo.CommandLine -notmatch '5630|--stripe-local-listener'){throw 'Refusing to stop an unrelated process.'}
   if($processInfo.CommandLine -match '--stripe-local-listener'){foreach($child in Get-CimInstance Win32_Process -Filter "ParentProcessId=$processId"){if($child.Name -eq 'stripe.exe' -and $child.CommandLine -match '5621'){Stop-Process -Id $child.ProcessId -ErrorAction SilentlyContinue}}}
   Stop-Process -Id $processId -ErrorAction SilentlyContinue
  }
 }
 if($Stop){Write-Host 'Playground host stopped; databases and other hosts preserved.';return}
 if(Get-NetTCPConnection -LocalPort 5630 -State Listen -ErrorAction SilentlyContinue){throw 'Port 5630 is occupied. Stop the previous dedicated demo host first; no unrelated process will be stopped.'}
 $env:ASPNETCORE_ENVIRONMENT='Development'
 $env:ConnectionStrings__DefaultConnection="Server=localhost;Database=$presentationCatalog;Trusted_Connection=True;TrustServerCertificate=True"
 $env:KICKS_TEST_CONNECTION=$env:ConnectionStrings__DefaultConnection
 $env:Stripe__PublicBaseUrl=$presentationUrl
 $env:CliqDemo__Enabled='true'
 $env:JoPacc__Enabled='true'
 if(!$NoBuild){& dotnet build KicksMvc.csproj -c Release -o bin/PlaygroundPreview --nologo;if($LASTEXITCODE -ne 0){throw 'Presentation preview build failed.'}}
 if(!(Test-Path -LiteralPath $presentationDll)){throw 'Presentation preview binary is missing.'}
 # Existing read-only preflight verifies test credentials/mode; no transaction or database access.
 & dotnet $presentationDll --verify-stripe-sandbox | Set-Content (Join-Path $presentationState 'stripe-status.json') -Encoding utf8
 $stripeReady=$LASTEXITCODE -eq 0
 $listener=Start-Process dotnet -ArgumentList @("`"$presentationDll`"",'--stripe-local-listener') -WorkingDirectory $presentationRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $presentationState 'listener.log') -RedirectStandardError (Join-Path $presentationState 'listener.err.log')
 $listenerReady=$false
 for($attempt=0;$attempt -lt 55;$attempt++){
  Start-Sleep -Milliseconds 800;$listener.Refresh();if($listener.HasExited){break}
  $listenerStatus=Join-Path $presentationRoot '.local/stripe-phase/listener-status.json'
  if(Test-Path -LiteralPath $listenerStatus){$ready=Get-Content -LiteralPath $listenerStatus -Raw | ConvertFrom-Json;if($ready.Ready -and $ready.Database -eq $presentationCatalog -and (Get-CimInstance Win32_Process -Filter "ProcessId=$($ready.ChildProcessId) AND ParentProcessId=$($listener.Id)")){$listenerReady=$true;break}}
 }
 $web=Start-Process dotnet -ArgumentList @("`"$presentationDll`"",'--urls',$presentationUrl) -WorkingDirectory $presentationRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $presentationState 'host.log') -RedirectStandardError (Join-Path $presentationState 'host.err.log')
 @{Database=$presentationCatalog;Url=$presentationUrl;HostPid=$web.Id;ListenerPid=$listener.Id;StripeTestModeReady=$stripeReady;SandboxListenerReady=$listenerReady;Cliq='Local simulation, Development only';StartedAt=[DateTimeOffset]::UtcNow} | ConvertTo-Json | Set-Content -LiteralPath $statePath -Encoding utf8
 for($attempt=0;$attempt -lt 40;$attempt++){Start-Sleep -Milliseconds 500;try{$response=Invoke-WebRequest "$presentationUrl/api/field-cities" -TimeoutSec 2;if($response.StatusCode -eq 200){Write-Host "Playground ready (database Kicks): $presentationUrl · Stripe TEST $stripeReady · listener $listenerReady. No workflow tests run.";return}}catch{};$web.Refresh();if($web.HasExited){throw 'Presentation host exited; inspect host.err.log.'}}
 throw 'Presentation host readiness timed out.'
}finally{Pop-Location}
