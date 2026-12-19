param([string]$Destination = (Join-Path $PSScriptRoot '..\..\Cordon-Cero-Sector04.zip'))
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if ([IO.Path]::GetExtension($output) -ne '.zip') { throw 'El destino debe ser un archivo .zip' }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$files = @('INICIAR-MVP.bat','index.html','styles.css','README-MVP.md','CREDITS-MODELOS-3D.md','scripts/serve.mjs')
foreach ($dir in @('src','assets','vendor')) {
  $files += Get-ChildItem -LiteralPath (Join-Path $root $dir) -File -Recurse |
    Where-Object { $_.Extension -ne '.glb' } |
    ForEach-Object { $_.FullName.Substring($root.Length+1).Replace('\','/') }
}
$catalog = Get-Content -Raw -LiteralPath (Join-Path $root 'src\view\modelLibrary.js')
$models = @([regex]::Matches($catalog, "file: '([\w-]+\.glb)'") | ForEach-Object { 'vendor/models/' + $_.Groups[1].Value })
$files = @(($files + $models) | Sort-Object -Unique)
if ($models.Count -ne 14 -or @($files -like 'assets/audio/*.mp3').Count -ne 58) {
  throw 'El paquete debe contener 14 modelos y 58 pistas de audio'
}
if (@($files -like 'assets/historia/*.webp').Count -ne 14 -or
    @($files -like 'assets/historia/*.mp3').Count -ne 54 -or
    $files -notcontains 'assets/historia/CREDITOS.txt') {
  throw 'La campaña debe contener 14 ilustraciones, 54 locuciones y sus créditos'
}
foreach ($relative in $files) {
  if (-not (Test-Path -LiteralPath (Join-Path $root $relative) -PathType Leaf)) { throw "Falta $relative" }
}

# Write beside the destination so publication never crosses a volume.
$dir = [IO.Path]::GetDirectoryName($output)
[void][IO.Directory]::CreateDirectory($dir)
$temp = Join-Path $dir ([IO.Path]::GetRandomFileName() + '.tmp')
$zip = [IO.Compression.ZipFile]::Open($temp,[IO.Compression.ZipArchiveMode]::Create)
try {
  try {
    foreach ($relative in $files) {
      [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip,(Join-Path $root $relative),('Cordon-Cero/' + $relative),[IO.Compression.CompressionLevel]::Optimal)
    }
  } finally { $zip.Dispose() }

  # Read every entry back, including compressed data, before replacing the old ZIP.
  $zip = [IO.Compression.ZipFile]::OpenRead($temp)
  try {
    if ($zip.Entries.Count -ne $files.Count) { throw 'El ZIP está incompleto' }
    foreach ($relative in $files) {
      $entry = $zip.GetEntry('Cordon-Cero/' + $relative)
      if (-not $entry) { throw "Falta $relative en el ZIP" }
      $stream = $entry.Open()
      try { $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
      finally { $stream.Dispose() }
      $expected = (Get-FileHash -LiteralPath (Join-Path $root $relative) -Algorithm SHA256).Hash
      if ($actual -ne $expected) { throw "Contenido incorrecto en $relative" }
    }
  } finally { $zip.Dispose() }
  if ([IO.File]::Exists($output)) {
    [IO.File]::Replace($temp, $output, [System.Management.Automation.Language.NullString]::Value)
  } else {
    [IO.File]::Move($temp, $output)
  }
} finally {
  if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
}
Get-Item -LiteralPath $output | Select-Object FullName,Length
