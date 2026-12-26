param([ValidateRange(2,60)][int]$Seconds=5)
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot 'data'
$file=Join-Path $dir 'test.csv'
$tmp=Join-Path $dir ([IO.Path]::GetRandomFileName())
$utf8=[Text.UTF8Encoding]::new($false)
$header='time,host,parent,cpu,memory,queue,latency,errors,mbps,status,failures'
Write-Host 'Writing data/test.csv. Stop with Ctrl+C.'
try {
    while ($true) {
        foreach ($n in @(0,1,2,3,4,0)) {
            $time=[DateTimeOffset]::UtcNow.ToString('O')
            $status=if ($n -ge 3) {'down'} elseif ($n) {'warn'} else {'up'}
            $ms=if ($n) {''} else {'4'}
            $rows=@($header,"$time,WEB-01,,,,,$ms,,,$status,$n","$time,DB-01,,,,,2,,,up,0")
            [IO.File]::WriteAllLines($tmp,[string[]]$rows,$utf8)
            if ([IO.File]::Exists($file)) { [IO.File]::Replace($tmp,$file,($tmp+".bak")); [IO.File]::Delete(($tmp+".bak")) }
            else { [IO.File]::Move($tmp,$file) }
            Write-Host "$time WEB-01 $status $n"
            Start-Sleep -Seconds $Seconds
        }
    }
} finally { [IO.File]::Delete($tmp) }
