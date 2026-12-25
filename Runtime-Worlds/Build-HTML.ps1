# PowerShell 5.1 / 7. Source order is defined by src/index.html.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$utf8 = [Text.UTF8Encoding]::new($false, $true)
$src = Join-Path $PSScriptRoot 'src'
function Read-UiText([string]$Name) {
    $path = Join-Path $src $Name
    $text = [IO.File]::ReadAllText($path, $utf8).Replace("`r`n", "`n")
    if ([string]::IsNullOrWhiteSpace($text)) { throw "Empty source: $Name" }
    return $text
}
$html = Read-UiText 'index.html'
$link = '<link rel="stylesheet" href="style.css">'
$css = Read-UiText 'style.css'
if (!$html.Contains($link) -or $css -match '</style') { throw 'Invalid style reference or closing style tag' }
$html = $html.Replace($link, "<style>`n$css</style>")
$tags = [regex]::Matches($html, '<script src="([A-Za-z0-9_.-]+\.js)"></script>')
if ($tags.Count -eq 0) { throw 'No UI scripts found' }
$parts = foreach ($tag in $tags) {
    $name = $tag.Groups[1].Value
    $js = Read-UiText $name
    if ($js -match '</script') { throw "Unsafe closing script tag in $name" }
    "// src/$name`n$js`n;"
}
$start = $tags[0].Index
$last = $tags[$tags.Count-1]
$end = $last.Index + $last.Length
$block = $html.Substring($start, $end-$start)
if (($block -replace '<script src="[A-Za-z0-9_.-]+\.js"></script>', '').Trim()) { throw 'Keep script tags together.' }
$html = $html.Substring(0,$start) + "<script>`n" + ($parts -join "`n") + "`n</script>" + $html.Substring($end)
if ($html -match '<script\s+[^>]*src=|<link\s+[^>]*href=') { throw 'Unbundled dependency' }
$out = Join-Path $PSScriptRoot 'output'
[void][IO.Directory]::CreateDirectory($out)
$dest = Join-Path $out 'index.html'
if (!(Test-Path -LiteralPath $dest) -or [IO.File]::ReadAllText($dest,$utf8) -cne $html) {
    [IO.File]::WriteAllText($dest,$html,$utf8)
}
Write-Host "Ready: $dest"
