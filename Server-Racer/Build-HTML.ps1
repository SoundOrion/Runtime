[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$utf8=[Text.UTF8Encoding]::new($false)
function Read-SourceText($name) {
    [IO.File]::ReadAllText((Join-Path $PSScriptRoot $name),$utf8)
}
$dest=Join-Path $PSScriptRoot 'output'
[void][IO.Directory]::CreateDirectory($dest)
$custom=Join-Path $PSScriptRoot 'data/snapshot.csv'
$bundle=''
if (Test-Path -LiteralPath $custom -PathType Leaf) {
    $bundle=[Convert]::ToBase64String([IO.File]::ReadAllBytes($custom))
    Write-Host 'Including data/snapshot.csv in the output file.'
}
$demo=Read-SourceText 'data/system.csv'
if ($demo -match '<') { throw 'Keep system.csv as supplied. Use snapshot.csv for your own data.' }
$catalog = foreach ($kind in 'gt','jet','cars','sky','background') {
    $dir = Join-Path $PSScriptRoot "assets/$kind"
    if (!(Test-Path -LiteralPath $dir)) { continue }
    foreach ($file in (Get-ChildItem -LiteralPath $dir -File | Sort-Object Name)) {
        $ext = $file.Extension.TrimStart('.').ToLowerInvariant()
        if ($ext -notin 'jpg','jpeg','png','webp') { continue }
        if ($ext -eq 'jpg') { $ext='jpeg' }
        $name=[Uri]::EscapeDataString($file.BaseName)
        $bytes=[Convert]::ToBase64String([IO.File]::ReadAllBytes($file.FullName))
        "$kind|$name|$ext|$bytes"
    }
}
if (!($catalog -match '^(gt|jet|cars)\|') -or !($catalog -match '^(sky|background)\|')) { throw 'Provide at least one vehicle and one background.' }
$app=(Read-SourceText 'src/app.js').Replace('/*ASSET_JS*/',(Read-SourceText 'src/assets.js')).Replace('/*TRACK_JS*/',(Read-SourceText 'src/track.js'))
$app=$app.Replace('/*RACE_JS*/',(Read-SourceText 'src/race.js'))
$app=$app.Replace('/*BOARD_JS*/',(Read-SourceText 'src/board.js'))
$html=(Read-SourceText 'src/index.html').Replace('__BUNDLE__',$bundle).Replace('__DATA__',$demo).Replace('/*APP*/',$app).Replace('__ASSETS__',($catalog -join "`n"))
[IO.File]::WriteAllText((Join-Path $dest 'index.html'),$html,$utf8)
