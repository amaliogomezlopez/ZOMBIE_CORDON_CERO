param([string]$Destination = (Join-Path $PSScriptRoot '..\..\Cordon-Cero-Sector04.zip'))
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$output = [System.IO.Path]::GetFullPath($Destination)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$files = @('INICIAR-MVP.bat','index.html','styles.css','README-MVP.md','CREDITS-MODELOS-3D.md','scripts/serve.mjs')
foreach ($dir in @('src','assets','vendor')) {
  $files += Get-ChildItem -LiteralPath (Join-Path $root $dir) -File -Recurse |
    Where-Object { $_.Extension -ne '.glb' } |
    ForEach-Object { $_.FullName.Substring($root.Length+1).Replace('\','/') }
}
$catalog = Get-Content -Raw -LiteralPath (Join-Path $root 'src\view\modelLibrary.js')
$files += [regex]::Matches($catalog, "file: '([\w-]+\.glb)'") | ForEach-Object { 'vendor/models/' + $_.Groups[1].Value }
foreach ($relative in $files) {
  if (-not (Test-Path -LiteralPath (Join-Path $root $relative) -PathType Leaf)) { throw "Falta $relative" }
}
$zip = [IO.Compression.ZipFile]::Open($output,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($relative in ($files | Sort-Object -Unique)) {
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
      $zip,(Join-Path $root $relative),('Cordon-Cero/' + $relative),[IO.Compression.CompressionLevel]::Optimal)
  }
} finally { $zip.Dispose() }
Get-Item -LiteralPath $output | Select-Object FullName,Length
