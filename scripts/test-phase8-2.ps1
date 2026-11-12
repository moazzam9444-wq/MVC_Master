param([ValidateSet('All','Sql','Browser','Design')][string]$Group='All',
    [ValidateSet('auth-final','field','booking','teams','activities','tournaments','stripe','phase8','routes','phase8-1','phase8-1-final','phase8-2','phase8-2-payments','phase8-2-fallback')][string]$FromSuite='auth-final',
    [string]$ToSuite='phase8-2-fallback')
# Preserve the Phase 8.1 suites and expected assertion counts; use fresh Phase 8.2 evidence.
# The additional Edge suites cover the new presentation, payment review and recovery views.
$ErrorActionPreference='Stop'
if($Group -eq 'Design' -and $FromSuite -eq 'auth-final'){$FromSuite='phase8-2'}
$root=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
$evidence=Join-Path $root '.local/phase8-2'
$safety=Get-Content -LiteralPath (Join-Path $evidence 'database-safety.json') -Raw | ConvertFrom-Json
$env:KICKS_TEST_CONNECTION=$safety.Connection
. (Join-Path $root 'tests/require-test-database.ps1')
$env:ASPNETCORE_ENVIRONMENT='Development'
$env:KICKS_TEST_URL='http://127.0.0.1:5630'
$env:KICKS_PHASE8_EVIDENCE='.local/phase8-2'
$results=[Collections.Generic.List[object]]::new()
if($Group -eq 'Browser' -and $FromSuite -ne 'auth-final' -and (Test-Path -LiteralPath (Join-Path $evidence 'counts-browser.json'))){
    foreach($result in @(Get-Content -LiteralPath (Join-Path $evidence 'counts-browser.json') -Raw | ConvertFrom-Json)){$results.Add($result)}
}
$web=$null;$listener=$null;$listenerOutput=$null;$listenerError=$null
$previousWebhook=$env:Stripe__WebhookSecret
function Run-Suite([string]$name,[string]$command,[string[]]$arguments,[int]$expected){
    $log=Join-Path $evidence ($name+'.log')
    & $command @arguments *> $log
    if($LASTEXITCODE -ne 0){Get-Content -LiteralPath $log -Tail 12;throw "Failed suite: $name"}
    $count=@(Select-String -LiteralPath $log -Pattern '^PASS:').Count
    if($count -ne $expected){throw "Unexpected count for ${name}: $count (expected $expected)"}
    $existing=@($results|Where-Object Suite -eq $name);foreach($item in $existing){[void]$results.Remove($item)}
    $results.Add([pscustomobject]@{Suite=$name;Passed=$count;Failed=0;Skipped=0})
    $results | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $evidence ('counts-'+$Group.ToLower()+'.json'))
    Write-Output "PASS: $name ($count assertions)"
}
function Test-FreePort([int]$port){if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw "Port $port is occupied; refusing to use another application."}}
function Start-TestListener {
    $cli=Join-Path $root '.local/stripe-phase/tools/stripe.exe'
    if(!(Test-Path -LiteralPath $cli)){throw 'The previously verified official Stripe CLI is unavailable.'}
    [xml]$project=Get-Content -LiteralPath (Join-Path $root 'KicksMvc.csproj') -Raw
    $secretsPath=Join-Path $env:APPDATA ('Microsoft/UserSecrets/'+$project.Project.PropertyGroup.UserSecretsId+'/secrets.json')
    $secrets=Get-Content -LiteralPath $secretsPath -Raw | ConvertFrom-Json
    $key=$secrets.'Stripe:SecretKey'
    if($key -cnotmatch '^sk_test_[A-Za-z0-9_]{16,512}$'){throw 'Existing Stripe TEST credentials are required.'}
    # Child-only environment; no key arguments, credential-store writes or secret output.
    function Stripe-Process([string[]]$arguments){
        $start=[Diagnostics.ProcessStartInfo]::new($cli)
        $start.WorkingDirectory=$root;$start.UseShellExecute=$false;$start.CreateNoWindow=$true
        $start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
        $start.Environment['STRIPE_API_KEY']=$key
        foreach($argument in $arguments){$start.ArgumentList.Add($argument)}
        $process=[Diagnostics.Process]::new();$process.StartInfo=$start;[void]$process.Start();return $process
    }
    $probe=Stripe-Process @('listen','--print-secret')
    try{
        $stdout=$probe.StandardOutput.ReadToEndAsync();$stderr=$probe.StandardError.ReadToEndAsync()
        if(!$probe.WaitForExit(30000)){ $probe.Kill();throw 'Stripe CLI preflight timed out.' }
        $output=$stdout.GetAwaiter().GetResult()+$stderr.GetAwaiter().GetResult()
        $match=[regex]::Match($output,'whsec_[A-Za-z0-9_]{16,512}')
        if($probe.ExitCode -ne 0 -or !$match.Success){throw 'Official Stripe TEST listener preflight failed; sensitive output suppressed.'}
        $env:Stripe__WebhookSecret=$match.Value
        [pscustomobject]@{SecretStoreUnchanged=$true;EphemeralTestProcessConfiguration=$true;MatchesExistingSigningSecret=($match.Value -ceq $secrets.'Stripe:WebhookSecret')} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $evidence 'listener-preflight.json')
    }finally{$probe.Dispose();$output=$null;$match=$null}
    $script:listener=Stripe-Process @('listen','--events','checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed','--forward-to','http://127.0.0.1:5621/payments/stripe/webhook')
    $script:listenerOutput=$script:listener.StandardOutput.ReadToEndAsync()
    $script:listenerError=$script:listener.StandardError.ReadToEndAsync()
    Start-Sleep -Seconds 2
    if($script:listener.HasExited){
        $detail=$script:listenerOutput.GetAwaiter().GetResult()+$script:listenerError.GetAwaiter().GetResult()
        $detail=[regex]::Replace($detail,'(?:sk|pk)_(?:test|live)_[A-Za-z0-9_]+|whsec_[A-Za-z0-9_]+','[REDACTED]')
        $detail | Set-Content -LiteralPath (Join-Path $evidence 'listener-diagnostic.log')
        throw 'Official Stripe listener exited before browser tests; see redacted listener-diagnostic.log.'
    }
    # The existing Stripe regression deliberately pauses this exact dedicated child.
    [pscustomobject]@{ChildProcessId=$script:listener.Id;Purpose='Phase 8.1 isolated regression';ForwardTo='http://127.0.0.1:5621/payments/stripe/webhook'} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root '.local/stripe-phase/listener-status.json')
    $secrets=$null;$key=$null
    Write-Output 'PASS: official Stripe TEST listener started; stored credentials unchanged.'
}
try {
    if($Group -in @('All','Sql')){
        foreach($entry in @(@('auth',84),@('fields',52),@('bookings',111),@('teams',91),@('phase5',109),@('tournaments',153),@('stripe',77),@('phase8',56))){
            $arguments=@('tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll')
            if($entry[0] -ne 'auth'){$arguments+='--'+$entry[0]}
            Run-Suite ('sql-'+$entry[0]) 'dotnet' $arguments $entry[1]
        }
        Run-Suite 'isolation' 'node' @('tests/phase8-isolation.cjs') 20
    }
    if($Group -in @('All','Browser','Design')){
        Test-FreePort 5630;Test-FreePort 5613;Test-FreePort 5621
        if($FromSuite -notin @('phase8','routes','phase8-1','phase8-1-final','phase8-2','phase8-2-payments','phase8-2-fallback')){Start-TestListener}
        $web=Start-Process dotnet -ArgumentList @('bin/Release/net10.0/KicksMvc.dll','--urls',$env:KICKS_TEST_URL) -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $evidence 'web.stdout.log') -RedirectStandardError (Join-Path $evidence 'web.stderr.log')
        $ready=$false
        for($attempt=0;$attempt -lt 60;$attempt++){
            try{if((Invoke-WebRequest -Uri ($env:KICKS_TEST_URL+'/index.html') -UseBasicParsing).StatusCode -eq 200){$ready=$true;break}}catch{}
            Start-Sleep -Milliseconds 150
        }
        if(!$ready){throw 'Isolated application did not become ready.'}
        $started=$false
        foreach($entry in @(@('auth-final',58),@('field',33),@('booking',46),@('teams',30),@('activities',47),@('tournaments',45),@('stripe',39),@('phase8',229),@('routes',45),@('phase8-1',278),@('phase8-1-final',23),@('phase8-2',659),@('phase8-2-payments',44),@('phase8-2-fallback',24))){
            if($entry[0] -eq $FromSuite){$started=$true};if(!$started){continue}
            if($entry[0] -eq 'phase8'){$env:KICKS_PHASE8_STAGE='after'}
            if($entry[0] -eq 'phase8-2'){$env:KICKS_PHASE82_STAGE='after';Run-Suite 'edge-phase8-2' 'node' @('tests/phase8-2-browser.cjs') 659;continue}
            if($entry[0] -eq 'phase8-2-payments'){Run-Suite 'edge-phase8-2-payments' 'node' @('tests/phase8-2-payment-browser.cjs') 44;continue}
            if($entry[0] -eq 'phase8-2-fallback'){Run-Suite 'edge-phase8-2-fallback' 'node' @('tests/phase8-2-fallback-browser.cjs') 24;continue}
            if($entry[0] -eq 'routes'){Run-Suite 'edge-routes' 'node' @('tests/phase8-routes.cjs') 45;continue}
            if($entry[0] -eq 'phase8-1-final'){Run-Suite 'edge-phase8-1-final' 'node' @('tests/phase8-1-final-browser.cjs') 23;continue}
            if($entry[0] -eq 'phase8-1'){Run-Suite 'edge-phase8-1' 'node' @('tests/phase8-1-browser.cjs') 278;continue}
            $env:KICKS_TEST_EVIDENCE=Join-Path $evidence ('edge-'+$entry[0])
            if($entry[0] -eq 'auth-final'){
                [void][IO.Directory]::CreateDirectory($env:KICKS_TEST_EVIDENCE)
                $connection=[Data.SqlClient.SqlConnection]::new($TestConnectionString);$connection.Open()
                try{
                    $command=$connection.CreateCommand()
                    $command.CommandText="SELECT u.id Id,u.status Status,(SELECT STRING_AGG(r.Name,',') FROM dbo.AspNetUserRoles ur JOIN dbo.AspNetRoles r ON r.Id=ur.RoleId WHERE ur.UserId=u.id) Roles FROM dbo.users u ORDER BY u.id FOR JSON PATH"
                    $accounts=[string]$command.ExecuteScalar()
                    [pscustomobject]@{Accounts=@($accounts|ConvertFrom-Json)} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $env:KICKS_TEST_EVIDENCE 'data-before.json')
                }finally{$connection.Dispose()}
            }
            Run-Suite ('edge-'+$entry[0]) 'node' @('tests/'+$entry[0]+'-browser.cjs') $entry[1]
            if($entry[0] -eq $ToSuite){break}
        }
    }
}finally {
    if($web -and !$web.HasExited){Stop-Process -Id $web.Id -ErrorAction SilentlyContinue}
    if($listener){if(!$listener.HasExited){$listener.Kill()};$listener.WaitForExit();$listener.Dispose()}
    $env:Stripe__WebhookSecret=$previousWebhook
}
