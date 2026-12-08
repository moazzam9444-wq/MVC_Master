[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$presentationRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$catalog='Kicks_BookingTest_20261205_d50f2026'
$source='Kicks_BookingTest_20261204_b28f2026'
$state=Join-Path $presentationRoot '.local/presentation-prep'
$backupDirectory='C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup'
$dataDirectory='C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\DATA'
New-Item -ItemType Directory -Force $state | Out-Null
function Sql([string]$query){& sqlcmd -S localhost -E -C -b -Q $query;if($LASTEXITCODE -ne 0){throw 'SQL preparation stopped. Existing databases have not been replaced.'}}
$exists=(& sqlcmd -S localhost -E -C -b -h -1 -W -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.databases WHERE name=N'$catalog';" | Out-String).Trim()
Push-Location $presentationRoot
try{
 if($exists -eq '0'){
  $stamp=[DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(3)).ToString('yyyyMMdd_HHmmssfff')
  $backups=@()
  foreach($original in @('Kicks',$source,'Kicks_BookingTest_20261204_c39f2026')){
   $path=Join-Path $backupDirectory ("${original}_before_presentation_${stamp}.bak")
   Sql "BACKUP DATABASE [$original] TO DISK=N'$path' WITH COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$path' WITH CHECKSUM;"
   $backups+=@{Database=$original;Backup=$path;Verified=$true}
  }
  $backups | ConvertTo-Json | Set-Content (Join-Path $state 'backups.json') -Encoding utf8
  $sourceBackup=($backups | Where-Object Database -eq $source).Backup
  # New catalog and physical files only. No WITH REPLACE and no original database alterations.
  Sql "RESTORE DATABASE [$catalog] FROM DISK=N'$sourceBackup' WITH CHECKSUM,MOVE N'Kicks_New_20261104' TO N'$dataDirectory\${catalog}_data.mdf',MOVE N'Kicks_New_20261104_log' TO N'$dataDirectory\${catalog}_log.ldf';"
  & dotnet run --project tests/PresentationPrep -- --clear-copy
  if($LASTEXITCODE -ne 0){throw 'Fresh-copy clearing failed; originals preserved.'}
  $baseline=Join-Path $backupDirectory 'Kicks_presentation_empty_d50f2026.bak'
  Sql "BACKUP DATABASE [$catalog] TO DISK=N'$baseline' WITH COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$baseline' WITH CHECKSUM;"
 }
 elseif($exists -ne '1'){throw 'Unable to determine target database existence.'}
 & dotnet run --project tests/PresentationPrep -- --seed
 if($LASTEXITCODE -ne 0){throw 'Presentation seeding failed; inspect the error before retrying.'}
}finally{Pop-Location}
