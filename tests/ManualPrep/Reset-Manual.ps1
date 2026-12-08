[CmdletBinding()]
param([switch]$Start)
$ErrorActionPreference='Stop'
$manualRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$manualCatalog='Kicks_BookingTest_20261204_b28f2026'
$backupDirectory='C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup'
$baseline=Join-Path $backupDirectory 'Kicks_manual_empty_b28f2026.bak'
$guard=& sqlcmd -S localhost -E -C -b -h -1 -W -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.master_files WHERE database_id=DB_ID(N'$manualCatalog') AND physical_name LIKE N'%$manualCatalog%';"
if($LASTEXITCODE -ne 0 -or ($guard -join '').Trim() -ne '2'){throw 'Manual database file-isolation guard failed.'}
& sqlcmd -S localhost -E -C -b -Q "RESTORE VERIFYONLY FROM DISK=N'$baseline' WITH CHECKSUM;"
if($LASTEXITCODE -ne 0){throw 'Manual empty baseline is missing or invalid.'}
& (Join-Path $PSScriptRoot 'Start-Manual.ps1') -Stop
$snapshot=Join-Path $backupDirectory ("Kicks_manual_before_reset_{0}.bak" -f (Get-Date -Format 'yyyyMMdd_HHmmssfff'))
& sqlcmd -S localhost -E -C -b -Q "BACKUP DATABASE [$manualCatalog] TO DISK=N'$snapshot' WITH COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$snapshot' WITH CHECKSUM;"
if($LASTEXITCODE -ne 0){throw 'Backup verification failed; no restore attempted.'}
try {
 & sqlcmd -S localhost -E -C -b -Q "ALTER DATABASE [$manualCatalog] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; RESTORE DATABASE [$manualCatalog] FROM DISK=N'$baseline' WITH REPLACE,CHECKSUM; ALTER DATABASE [$manualCatalog] SET MULTI_USER;"
 if($LASTEXITCODE -ne 0){throw 'Manual baseline restore failed.'}
}finally{& sqlcmd -S localhost -E -C -b -Q "IF DB_ID(N'$manualCatalog') IS NOT NULL ALTER DATABASE [$manualCatalog] SET MULTI_USER;" | Out-Null}
Push-Location $manualRoot
try{& sqlcmd -S localhost -E -C -b -d $manualCatalog -i 'database/migrations/AddOpenGamePayments.sql';if($LASTEXITCODE -ne 0){throw 'Demo payment schema upgrade failed.'};& dotnet run --project tests/ManualPrep -- --seed;if($LASTEXITCODE -ne 0){throw 'Manual seed failed; existing databases remain intact.'}}finally{Pop-Location}
Write-Host "Manual background data reset. Your previous manual session was preserved at $snapshot. No workflows were tested."
if($Start){& (Join-Path $PSScriptRoot 'Start-Manual.ps1')}
