$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot ('test-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($dir)
$file = Join-Path $dir 'sample.csv'
Write-Host $file
$frames = @(Import-Csv -Encoding UTF8 (Join-Path $PSScriptRoot 'data/temporal-example.csv') | Group-Object -Property time)
$round = 0
while ($true) {
    $time = [DateTimeOffset]::UtcNow.ToString('O')
    $rows = $frames[($round % $frames.Count)].Group
    foreach ($row in $rows) {
        $age = [DateTimeOffset]::Parse($row.time) - [DateTimeOffset]::Parse($row.lastAccess)
        $row.time = $time
        $row.lastAccess = [DateTimeOffset]::Parse($time).Subtract($age).ToString('O')
    }
    $lines = @($rows | ConvertTo-Csv -NoTypeInformation)
    $status = 'TEST ONLY'
    [IO.File]::WriteAllLines("$file.tmp", [string[]]$lines, [Text.UTF8Encoding]::new($false))
    if ([IO.File]::Exists($file)) { [IO.File]::Replace("$file.tmp", $file, "$file.bak") }
    else { [IO.File]::Move("$file.tmp", $file) }
    Write-Host "$time  $status"
    $round++
    Start-Sleep -Seconds 5
}
