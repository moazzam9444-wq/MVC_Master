[CmdletBinding()]
param([switch]$Start)
$ErrorActionPreference = 'Stop'
$demoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$demoCatalog = 'Kicks_BookingTest_20261203_a17e2026'
$backupDirectory = 'C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup'
$baseline = Join-Path $backupDirectory 'Kicks_demo_empty_a17e2026.bak'
# SQL Server owns its backup directory; validate through SQL Server, without changing ACLs.
& sqlcmd -S localhost -E -C -b -Q "RESTORE VERIFYONLY FROM DISK=N'$baseline' WITH CHECKSUM;"
if ($LASTEXITCODE -ne 0) { throw 'Isolated baseline backup is missing or invalid.' }
# Constant catalog; verify isolated physical files before any backup or restore.
$guard = & sqlcmd -S localhost -E -C -b -h -1 -W -Q "SET NOCOUNT ON; IF DB_ID(N'$demoCatalog') IS NULL THROW 51000,'Demo database missing',1; SELECT COUNT(*) FROM sys.master_files WHERE database_id=DB_ID(N'$demoCatalog') AND physical_name LIKE N'%$demoCatalog%';"
if ($LASTEXITCODE -ne 0 -or ($guard -join '').Trim() -ne '2') { throw 'Demo physical-file isolation check failed.' }
& (Join-Path $PSScriptRoot 'Start-Demo.ps1') -Stop
$snapshot = Join-Path $backupDirectory ("Kicks_demo_before_reset_{0}.bak" -f (Get-Date -Format 'yyyyMMdd_HHmmssfff'))
& sqlcmd -S localhost -E -C -b -Q "BACKUP DATABASE [$demoCatalog] TO DISK=N'$snapshot' WITH COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$snapshot' WITH CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$baseline' WITH CHECKSUM;"
if ($LASTEXITCODE -ne 0) { throw 'Backup verification failed; reset stopped.' }
try {
    & sqlcmd -S localhost -E -C -b -Q "ALTER DATABASE [$demoCatalog] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; RESTORE DATABASE [$demoCatalog] FROM DISK=N'$baseline' WITH REPLACE,CHECKSUM; ALTER DATABASE [$demoCatalog] SET MULTI_USER;"
    if ($LASTEXITCODE -ne 0) { throw 'Demo restore failed.' }
} finally {
    & sqlcmd -S localhost -E -C -b -Q "IF DB_ID(N'$demoCatalog') IS NOT NULL ALTER DATABASE [$demoCatalog] SET MULTI_USER;" | Out-Null
}
Push-Location $demoRoot
try {
    & sqlcmd -S localhost -E -C -b -d $demoCatalog -i 'database/migrations/AddCliqDemoPayments.sql'
    if ($LASTEXITCODE -ne 0) { throw 'CliQ demo ledger installation failed.' }
    & dotnet run --project tests/DemoData -- --seed
    if ($LASTEXITCODE -ne 0) { throw 'Seed failed. Originals are intact; inspect the failure before resetting again.' }
} finally { Pop-Location }
Write-Host "Demo reset verified. Previous demo backed up: $snapshot"
if ($Start) { & (Join-Path $PSScriptRoot 'Start-Demo.ps1') }
