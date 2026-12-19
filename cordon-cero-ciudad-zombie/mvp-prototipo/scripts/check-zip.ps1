param([string]$Archive = (Join-Path $PSScriptRoot '..\..\Cordon-Cero-Sector04.zip'),[switch]$Traslado)
$ErrorActionPreference = 'Stop'
# Separate extractions by archive content so an earlier release cannot supply
# an asset missing from the current ZIP.
$source = (Resolve-Path -LiteralPath $Archive).Path
$version = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.Substring(0,12)
$directory = Join-Path $PSScriptRoot "..\verify\paquete-$version"
Expand-Archive -LiteralPath $source -DestinationPath $directory -Force
$game = Join-Path $directory 'Cordon-Cero'
$check = Join-Path $PSScriptRoot 'check-package.mjs'
& node $check $game
if ($LASTEXITCODE -eq 0 -and $Traslado) {
  & node (Join-Path $PSScriptRoot 'test-story-play.mjs') --portable --traslado $game
}
exit $LASTEXITCODE
