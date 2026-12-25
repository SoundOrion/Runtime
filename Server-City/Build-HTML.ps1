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
$html=(Read-SourceText 'src/index.html').Replace('__BUNDLE__',$bundle).Replace('__DATA__',$demo).Replace('/*APP*/',(Read-SourceText 'src/app.js'))
[IO.File]::WriteAllText((Join-Path $dest 'index.html'),$html,$utf8)
