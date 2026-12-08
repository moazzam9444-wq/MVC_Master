[CmdletBinding()]
param([switch]$Stop, [switch]$NoBuild)
$ErrorActionPreference = 'Stop'
$demoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$demoCatalog = 'Kicks_BookingTest_20261203_a17e2026'
$demoState = Join-Path $demoRoot '.local/demo-platform'
$demoDll = Join-Path $demoRoot 'bin/DemoPreview/KicksMvc.dll'
$demoUrl = 'http://localhost:5621'
New-Item -ItemType Directory -Path $demoState -Force | Out-Null
Push-Location $demoRoot
try {
    $statePath = Join-Path $demoState 'host.json'
    if (Test-Path -LiteralPath $statePath) {
        $old = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
        if ($old.Database -ne $demoCatalog) { throw 'Unexpected demo host metadata.' }
        foreach ($processId in @($old.HostPid, $old.ListenerPid)) {
            if (!$processId) { continue }
            $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
            if ($processInfo) {
                if ($processInfo.CommandLine -notlike "*$demoDll*" -or
                    ($processInfo.CommandLine -notmatch '5621|--stripe-test-listener')) {
                    throw 'Refusing to stop an unrecognized process.'
                }
                if ($processInfo.CommandLine -match '--stripe-test-listener') {
                    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$processId"
                    foreach ($child in $children) {
                        if ($child.Name -eq 'stripe.exe' -and $child.CommandLine -match '5621') {
                            Stop-Process -Id $child.ProcessId -ErrorAction SilentlyContinue
                        }
                    }
                }
                Stop-Process -Id $processId -ErrorAction SilentlyContinue
            }
        }
    }
    if ($Stop) { Write-Host 'Dedicated demo host stopped; other hosts untouched.'; return }
    if (Get-NetTCPConnection -LocalPort 5621 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Port 5621 is occupied by a process outside this demo launcher.'
    }
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:ConnectionStrings__DefaultConnection = "Server=localhost;Database=$demoCatalog;Trusted_Connection=True;TrustServerCertificate=True"
    $env:KICKS_TEST_CONNECTION = $env:ConnectionStrings__DefaultConnection
    $env:Stripe__PublicBaseUrl = $demoUrl
    & sqlcmd -S localhost -E -C -b -d $demoCatalog -i (Join-Path $demoRoot 'database/migrations/AddCliqDemoPayments.sql')
    if ($LASTEXITCODE -ne 0) { throw 'CliQ demo ledger installation failed.' }
    $env:CliqDemo__Enabled = 'true'
    if (!$NoBuild) {
        & dotnet build KicksMvc.csproj -c Release -o bin/DemoPreview --nologo
        if ($LASTEXITCODE -ne 0) { throw 'Demo preview build failed.' }
    }
    if (!(Test-Path -LiteralPath $demoDll)) { throw 'Build the demo preview first.' }
    $listener = Start-Process dotnet -ArgumentList @("`"$demoDll`"", '--stripe-test-listener') -WorkingDirectory $demoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $demoState 'listener.log') -RedirectStandardError (Join-Path $demoState 'listener.err.log')
    $listenerReady = $false
    for ($attempt=0; $attempt -lt 55; $attempt++) {
        Start-Sleep -Milliseconds 800
        $listener.Refresh()
        if ($listener.HasExited) { break }
        $listenerStatus = Join-Path $demoRoot '.local/stripe-phase/listener-status.json'
        if (Test-Path -LiteralPath $listenerStatus) {
            $ready = Get-Content -LiteralPath $listenerStatus -Raw | ConvertFrom-Json
            if ($ready.Ready -and $ready.Database -eq $demoCatalog -and $ready.ForwardPort -eq 5621 -and
                (Get-CimInstance Win32_Process -Filter "ProcessId=$($ready.ChildProcessId) AND ParentProcessId=$($listener.Id)")) {
                $listenerReady = $true; break
            }
        }
    }
    if (!$listenerReady) {
        Write-Warning 'Stripe test listener is unavailable. The website can run, but payment confirmation requires restarting after the existing Stripe CLI is authenticated.'
    }
    $web = Start-Process dotnet -ArgumentList @("`"$demoDll`"", '--urls', $demoUrl) -WorkingDirectory $demoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $demoState 'host.log') -RedirectStandardError (Join-Path $demoState 'host.err.log')
    @{Database=$demoCatalog;Url=$demoUrl;HostPid=$web.Id;ListenerPid=$listener.Id;SandboxListenerReady=$listenerReady;StartedAt=[DateTimeOffset]::UtcNow} | ConvertTo-Json | Set-Content -LiteralPath $statePath -Encoding utf8
    for ($attempt=0; $attempt -lt 40; $attempt++) {
        Start-Sleep -Milliseconds 500
        try { $response=Invoke-WebRequest "$demoUrl/api/field-cities" -TimeoutSec 2; if ($response.StatusCode -eq 200) { Write-Host "Demo ready: $demoUrl (database: $demoCatalog; Stripe listener: $listenerReady)"; return } } catch { }
        $web.Refresh(); if ($web.HasExited) { throw 'Demo host exited; inspect .local/demo-platform/host.err.log.' }
    }
    throw 'Demo host readiness timed out.'
} finally { Pop-Location }
