$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
$evidence=Join-Path $root '.local/phase8-2'
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'phase8-2-database-safety.ps1') -VerifyOriginal
if($LASTEXITCODE -ne 0){throw 'Original database preservation failed.'}
function Verify-Manifest([string]$name){
 $before=@(Get-Content -LiteralPath (Join-Path $evidence $name) -Raw|ConvertFrom-Json)
 $hostChanges=@()
 foreach($item in $before){if(!(Test-Path -LiteralPath $item.Path) -or (Get-FileHash -LiteralPath $item.Path -Algorithm SHA256).Hash -cne $item.Hash){
  if($name -eq 'static-before.json' -and $item.Path -like '*\Kicks\.git\refs\codex\turn-diffs\*'){$hostChanges+=$item.Path;continue}
  throw "Protected file changed: $($item.Path)"
 }}
 return [pscustomobject]@{ExistingFiles=$before.Count;Unchanged=$true;CodexHostCaptureMetadataChanges=$hostChanges}
}
$backend=Verify-Manifest 'backend-before.json'
$static=Verify-Manifest 'static-before.json'
$tests=Verify-Manifest 'tests-source-before.json'
$private=Verify-Manifest 'private-before.json'
$baseline=Get-Content (Join-Path $evidence 'baseline.json') -Raw|ConvertFrom-Json
if((git rev-parse $baseline.OriginalBranch) -cne $baseline.Commit){throw 'Previous Phase 8.1 branch moved.'}
$protected=@('Controllers','Services','Models','ViewModels','Data','database','Properties','Program.cs','KicksMvc.csproj','KicksMvc.sln','appsettings.json')
$changes=@(git diff --name-only $baseline.Commit -- @protected)
if($changes.Count){throw 'Protected tracked source changed.'}
$knownStatic=@{};foreach($item in @(Get-Content (Join-Path $evidence 'static-before.json') -Raw|ConvertFrom-Json)){$knownStatic[$item.Path]=$true}
$staticRoot=Join-Path (Split-Path $root -Parent) 'Kicks'
$staticAdded=@(Get-ChildItem -LiteralPath $staticRoot -File -Recurse -Force | Where-Object {!$knownStatic.ContainsKey($_.FullName)} | ForEach-Object FullName)
$hostMetadataRoot=[IO.Path]::GetFullPath((Join-Path $staticRoot '.git/refs/codex/turn-diffs'))+[IO.Path]::DirectorySeparatorChar
if(@($staticAdded | Where-Object {!$_.StartsWith($hostMetadataRoot,[StringComparison]::OrdinalIgnoreCase)}).Count){throw 'Historical static frontend gained unexpected files.'}
$safety=Get-Content (Join-Path $evidence 'database-safety.json') -Raw|ConvertFrom-Json
if($safety.Database -cnotmatch '^Kicks_BookingTest_\d{8}_[a-f0-9]{8}$'){throw 'Unexpected isolated database name.'}
if((Get-FileHash -LiteralPath $safety.Backup -Algorithm SHA256).Hash -cne $safety.SHA256){throw 'Verified backup changed.'}
function Schema-Fingerprint([string]$database){
 $connection=[Data.SqlClient.SqlConnection]::new("Server=localhost;Database=$database;Integrated Security=True;TrustServerCertificate=True");$connection.Open()
 try{
  $parts=@()
  foreach($sql in @(
   'SELECT t.name AS [Table],i.name,i.type,i.is_unique,i.filter_definition,ic.index_column_id,c.name AS [Column],ic.is_included_column,ic.is_descending_key FROM sys.tables t JOIN sys.indexes i ON i.object_id=t.object_id LEFT JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id LEFT JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id ORDER BY t.name,i.name,ic.index_column_id FOR JSON PATH,INCLUDE_NULL_VALUES',
   'SELECT OBJECT_NAME(parent_object_id) AS [Table],name,definition,is_disabled,is_not_trusted FROM sys.check_constraints ORDER BY OBJECT_NAME(parent_object_id),name FOR JSON PATH,INCLUDE_NULL_VALUES',
   'SELECT fk.name,OBJECT_NAME(fkc.parent_object_id) AS [Table],fkc.parent_column_id,OBJECT_NAME(fkc.referenced_object_id) AS PrincipalTable,fkc.referenced_column_id,fkc.constraint_column_id,fk.delete_referential_action,fk.update_referential_action FROM sys.foreign_keys fk JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id=fk.object_id ORDER BY fk.name,fkc.constraint_column_id FOR JSON PATH,INCLUDE_NULL_VALUES'
  )){
   $command=$connection.CreateCommand();$command.CommandText=$sql;$reader=$command.ExecuteReader();$text=[Text.StringBuilder]::new()
   try{while($reader.Read()){[void]$text.Append($reader.GetString(0))}}finally{$reader.Dispose();$command.Dispose()};$parts+=$text.ToString()
  }
  $command=$connection.CreateCommand();$command.CommandTimeout=300;$command.CommandText='DBCC CHECKDB WITH NO_INFOMSGS, ALL_ERRORMSGS';[void]$command.ExecuteNonQuery();$command.Dispose()
  return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes(($parts -join '|'))))
 }finally{$connection.Dispose()}
}
if((Schema-Fingerprint 'Kicks') -cne (Schema-Fingerprint $safety.Database)){throw 'Index/check/foreign-key-column schema differs.'}
$before=Get-Content (Join-Path $evidence 'original-before.json') -Raw|ConvertFrom-Json
$record=[ordered]@{OriginalDatabaseUnchanged=$true;OriginalTables=$before.Tables.Count;OriginalRows=($before.Tables|Measure-Object Rows -Sum).Sum;Backend=$backend;OriginalTests=$tests;StaticFrontend=$static;AdditionalStaticHostMetadata=$staticAdded;PrivateConfiguration=$private;PreviousBranchUnchanged=$true;BackupSHA256Verified=$true;OriginalAndIsolatedCheckDbPassed=$true;IndexesChecksAndForeignKeyColumnsMatch=$true;VerifiedUtc=[DateTime]::UtcNow.ToString('o')}
$record|ConvertTo-Json -Depth 6|Set-Content (Join-Path $evidence 'preservation-final.json')
$record|ConvertTo-Json -Depth 6
