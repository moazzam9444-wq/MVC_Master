$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$evidence=Join-Path $root '.local/phase8-1'
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'phase8-1-database-safety.ps1') -VerifyOriginal
if($LASTEXITCODE -ne 0){throw 'Original database preservation failed.'}
function Verify-Manifest([string]$name,[string[]]$paths,[switch]$Force,[switch]$HostMetadata){
    $before=@(Get-Content -LiteralPath (Join-Path $evidence $name) -Raw|ConvertFrom-Json)
    foreach($item in $before){if(!(Test-Path -LiteralPath $item.Path) -or (Get-FileHash -LiteralPath $item.Path -Algorithm SHA256).Hash -cne $item.Hash){throw "Protected file changed: $($item.Path)"}}
    $known=@{};foreach($item in $before){$known[$item.Path]=$true}
    $current=@(Get-ChildItem -LiteralPath $paths -File -Recurse -Force:$Force)
    $added=@($current|Where-Object {!$known.ContainsKey($_.FullName)}|ForEach-Object FullName)
    if($added.Count){
        $captureRoot=[IO.Path]::GetFullPath((Join-Path $paths[0] '.git/refs/codex/turn-diffs/captures'))+[IO.Path]::DirectorySeparatorChar
        if(!$HostMetadata -or @($added|Where-Object {!$_.StartsWith($captureRoot,[StringComparison]::OrdinalIgnoreCase)}).Count){throw "Unexpected protected file added in $name"}
    }
    return [pscustomobject]@{ExistingFiles=$before.Count;Unchanged=$true;AdditionalHostMetadata=$added}
}
$backend=Verify-Manifest 'backend-before.json' @('Controllers','Services','Models','Data','Migrations'|ForEach-Object {Join-Path $root $_}|Where-Object {Test-Path -LiteralPath $_})
$static=Verify-Manifest 'static-before.json' @('C:/Users/USER/Desktop/Kicks') -Force -HostMetadata
$private=Verify-Manifest 'private-before.json' @((Join-Path $root 'appsettings.Development.json'),(Join-Path $root 'App_Data'))
$secret=Get-Content -LiteralPath (Join-Path $evidence 'secrets-before.json') -Raw|ConvertFrom-Json
if((Get-FileHash -LiteralPath $secret.Path -Algorithm SHA256).Hash -cne $secret.Hash){throw 'Stored Stripe credentials/configuration changed.'}
$source=Get-Content -LiteralPath (Join-Path $evidence 'source-before.json') -Raw|ConvertFrom-Json
foreach($item in @($source|Where-Object {$_.Path -in @('Program.cs','KicksMvc.csproj','appsettings.json')})){
    if((Get-FileHash -LiteralPath (Join-Path $root $item.Path) -Algorithm SHA256).Hash -cne $item.Hash){throw "Application startup/configuration changed: $($item.Path)"}
}
function Schema-Hash([string]$database){
    $c=[Data.SqlClient.SqlConnection]::new("Server=localhost;Database=$database;Integrated Security=True;TrustServerCertificate=True");$c.Open()
    try{
        $parts=@()
        $queries=@(
            'SELECT t.name AS [Table],i.name,i.type,i.is_unique,i.filter_definition,ic.index_column_id,c.name AS [Column],ic.is_included_column,ic.is_descending_key FROM sys.tables t JOIN sys.indexes i ON i.object_id=t.object_id LEFT JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id LEFT JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id ORDER BY t.name,i.name,ic.index_column_id FOR JSON PATH,INCLUDE_NULL_VALUES',
            'SELECT OBJECT_NAME(parent_object_id) AS [Table],name,definition,is_disabled,is_not_trusted FROM sys.check_constraints ORDER BY OBJECT_NAME(parent_object_id),name FOR JSON PATH,INCLUDE_NULL_VALUES',
            'SELECT fk.name,OBJECT_NAME(fkc.parent_object_id) AS [Table],fkc.parent_column_id,OBJECT_NAME(fkc.referenced_object_id) AS PrincipalTable,fkc.referenced_column_id,fkc.constraint_column_id,fk.delete_referential_action,fk.update_referential_action FROM sys.foreign_keys fk JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id=fk.object_id ORDER BY fk.name,fkc.constraint_column_id FOR JSON PATH,INCLUDE_NULL_VALUES'
        )
        foreach($sql in $queries){$cmd=$c.CreateCommand();$cmd.CommandText=$sql;$reader=$cmd.ExecuteReader();$text=[Text.StringBuilder]::new();try{while($reader.Read()){[void]$text.Append($reader.GetString(0))}}finally{$reader.Dispose();$cmd.Dispose()};$parts+=$text.ToString()}
        $cmd=$c.CreateCommand();$cmd.CommandTimeout=300;$cmd.CommandText='DBCC CHECKDB WITH NO_INFOMSGS, ALL_ERRORMSGS';[void]$cmd.ExecuteNonQuery();$cmd.Dispose()
        return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes(($parts -join '|'))))
    }finally{$c.Dispose()}
}
$safety=Get-Content -LiteralPath (Join-Path $evidence 'database-safety.json') -Raw|ConvertFrom-Json
if($safety.Database -cnotmatch '^Kicks_BookingTest_\d{8}_[a-f0-9]{8}$'){throw 'Unexpected isolated database identity.'}
$originalSchema=Schema-Hash 'Kicks';$isolatedSchema=Schema-Hash $safety.Database
if($originalSchema -cne $isolatedSchema){throw 'Index/check/foreign-key-column schema mismatch.'}
if((Get-FileHash -LiteralPath $safety.Backup -Algorithm SHA256).Hash -cne $safety.SHA256){throw 'Verified backup file changed.'}
$before=Get-Content -LiteralPath (Join-Path $evidence 'original-before.json') -Raw|ConvertFrom-Json
$record=[ordered]@{OriginalDatabaseUnchanged=$true;OriginalTables=$before.Tables.Count;OriginalRows=($before.Tables|Measure-Object Rows -Sum).Sum;Backend=$backend;StaticFrontend=$static;PrivateFiles=$private;BackupSHA256Verified=$true;OriginalAndIsolatedCheckDbPassed=$true;IndexesChecksAndForeignKeyColumnsMatch=$true;StoredStripeConfigurationUnchanged=$true;StartupProjectAndConfigurationUnchanged=$true;VerifiedAtUtc=[DateTimeOffset]::UtcNow.ToString('O')}
$record|ConvertTo-Json -Depth 6|Set-Content -LiteralPath (Join-Path $evidence 'preservation-final.json')
$record|ConvertTo-Json -Depth 6
