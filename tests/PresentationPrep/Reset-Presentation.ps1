[CmdletBinding()]
param([switch]$Start)
$ErrorActionPreference='Stop'
$presentationRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$presentationCatalog='Kicks_BookingTest_20261205_d50f2026'
$backupDirectory='C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup'
$dataDirectory='C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\DATA'
$baseline=Join-Path $backupDirectory 'Kicks_presentation_empty_d50f2026.bak'
$guard=& sqlcmd -S localhost -E -C -b -h -1 -W -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.master_files WHERE database_id=DB_ID(N'$presentationCatalog') AND physical_name LIKE N'%$presentationCatalog%';"
if($LASTEXITCODE -ne 0 -or ($guard -join '').Trim() -ne '2'){throw 'Presentation database file-isolation guard failed.'}
& sqlcmd -S localhost -E -C -b -Q "RESTORE VERIFYONLY FROM DISK=N'$baseline' WITH CHECKSUM;"
if($LASTEXITCODE -ne 0){throw 'Presentation empty baseline is missing or invalid.'}
& (Join-Path $PSScriptRoot 'Start-Presentation.ps1') -Stop
$snapshot=Join-Path $backupDirectory ("Kicks_presentation_before_reset_{0}.bak" -f (Get-Date -Format 'yyyyMMdd_HHmmssfff'))
& sqlcmd -S localhost -E -C -b -Q "BACKUP DATABASE [$presentationCatalog] TO DISK=N'$snapshot' WITH COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$snapshot' WITH CHECKSUM;"
if($LASTEXITCODE -ne 0){throw 'Backup verification failed; no restore attempted.'}
try {
 & sqlcmd -S localhost -E -C -b -Q "ALTER DATABASE [$presentationCatalog] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; RESTORE DATABASE [$presentationCatalog] FROM DISK=N'$baseline' WITH REPLACE,CHECKSUM,MOVE N'Kicks_New_20261104' TO N'$dataDirectory\${presentationCatalog}_data.mdf',MOVE N'Kicks_New_20261104_log' TO N'$dataDirectory\${presentationCatalog}_log.ldf'; ALTER DATABASE [$presentationCatalog] SET MULTI_USER;"
 if($LASTEXITCODE -ne 0){throw 'Presentation baseline restore failed.'}
}finally{& sqlcmd -S localhost -E -C -b -Q "IF DB_ID(N'$presentationCatalog') IS NOT NULL ALTER DATABASE [$presentationCatalog] SET MULTI_USER;" | Out-Null}
Push-Location $presentationRoot
try{& dotnet run --project tests/PresentationPrep -- --seed;if($LASTEXITCODE -ne 0){throw 'Presentation seed failed; existing databases remain intact.'}}finally{Pop-Location}
Write-Host "Presentation background data reset. Your previous presentation session was preserved at $snapshot. No workflows were tested."
if($Start){& (Join-Path $PSScriptRoot 'Start-Presentation.ps1')}
