[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$utf8=[Text.UTF8Encoding]::new($false,$true)
function Read-SourceText($name) {
    [IO.File]::ReadAllText((Join-Path $PSScriptRoot $name),$utf8)
}
$dest=Join-Path $PSScriptRoot 'output'
[void][IO.Directory]::CreateDirectory($dest)
$html=Read-SourceText 'src/index.html'
foreach ($match in [regex]::Matches($html,'<script src="([\w.-]+\.js)"></script>')) {
    $code=Read-SourceText ('src/'+$match.Groups[1].Value)
    $html=$html.Replace($match.Value,"<script>`n"+$code+"`n</script>")
}
$html=$html.Replace('<link rel="stylesheet" href="style.css">','<style>'+(Read-SourceText 'src/style.css')+'</style>')
foreach ($name in @('system','snapshot')) {
    $path=Join-Path $PSScriptRoot ("data/"+$name+".csv")
    $encoded=''
    if ($name -eq 'system' -or (Test-Path -LiteralPath $path -PathType Leaf)) {
        $encoded=[Convert]::ToBase64String([IO.File]::ReadAllBytes($path))
        Write-Host "Embedding data/$name.csv"
    }
    $html=$html.Replace('__'+$name.ToUpperInvariant()+'__',$encoded)
}
[IO.File]::WriteAllText((Join-Path $dest 'index.html'),$html,$utf8)
