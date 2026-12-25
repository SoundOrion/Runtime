$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot ('test-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($dir)
$file = Join-Path $dir 'sample.csv'
Write-Host $file
$round = 0
while ($true) {
    $time = [DateTimeOffset]::UtcNow.ToString('O')
    $status = @('up','up','up','up','warn','warn','down','down','up','up')[$round % 10]
    $lines = @('time,host,parent,cpu,memory,queue,latency,errors,mbps,status',
        "$time,web-01,,35,40,0,18,0,12,up",
        "$time,api-02,web-01,42,55,1,25,0,20,$status")
    [IO.File]::WriteAllLines("$file.tmp", [string[]]$lines, [Text.UTF8Encoding]::new($false))
    if ([IO.File]::Exists($file)) { [IO.File]::Replace("$file.tmp", $file, "$file.bak") }
    else { [IO.File]::Move("$file.tmp", $file) }
    Write-Host "$time  $status"
    $round++
    Start-Sleep -Seconds 5
}
