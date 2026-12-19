# Regenera las 50 intervenciones de radio y el epílogo secreto.
# PowerShell 7 con Windows PowerShell, voces es-ES y FFmpeg.
param([switch]$SoloPostal)
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  New-Item -ItemType Directory -Force verify/ops,assets/historia | Out-Null
  node --input-type=module -e "import {MISSIONS,EXTRA} from './src/operations.js'; console.log(JSON.stringify([...MISSIONS,EXTRA].map(m=>m.story)))" | Set-Content -Encoding utf8BOM verify/ops/guion.json
  if ($LASTEXITCODE) {throw 'No se pudo leer el guion'}
  powershell.exe -NoProfile -Command {
param($start)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$engine = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]::new()
$streamType = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
$await = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and $_.GetGenericArguments().Length -eq 1 } | Select-Object -First 1).MakeGenericMethod($streamType)
function Write-Narration($name,$text,$dest) {
  $engine.Voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$name*" } | Select-Object -First 1
  $task = $await.Invoke($null,@($engine.SynthesizeTextToStreamAsync($text)))
  $task.Wait()
  $str=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.Result)
  $out=[IO.File]::Create($dest)
  try {$str.CopyTo($out)} finally {$str.Dispose(); $out.Dispose()}
}

    $story = Get-Content -Encoding UTF8 -Raw verify/ops/guion.json | ConvertFrom-Json
    for ($i=[int]$start; $i -lt $story.Count; $i++) {
      for ($j=0; $j -lt $story[$i].Count; $j++) {
        $speaker,$text,$sound=$story[$i][$j]
        $name = switch ($speaker) { 'Central' {'Laura'}; 'Pulso' {'Helena'}; 'Vecina' {'Helena'}; 'Torre' {'Helena'}; 'Águila' {'Helena'}; 'Inés' {'Helena'}; 'Mamá' {'Laura'}; default {'Pablo'} }
        $tone = switch ($speaker) { 'Navarro' {0.91}; 'Ruiz' {1.09}; 'Chispa' {1.02}; 'Pulso' {1.06}; 'Vecina' {0.95}; 'Inés' {1.045}; 'Mamá' {0.95}; default {1.0} }
        $stem='{0:D2}-{1}' -f ($i+1),$j
        $wav=Join-Path $PWD ('verify/ops/'+$stem+'.wav')
        Write-Narration $name $text $wav
        $rate=[int](24000*$tone)
        $filter="aresample=24000,asetrate=$rate,aresample=24000,highpass=f=170,lowpass=f=4900,acompressor=threshold=0.11:ratio=3:attack=8:release=100,volume=1.45,alimiter=limit=0.91"
        if ($i -eq 10) {
          $filter="aresample=24000,asetrate=$rate,aresample=24000,highpass=f=100,acompressor=threshold=0.11:ratio=3:attack=8:release=100,volume=1.35,alimiter=limit=0.93"
        }
        if ($sound) {
          # Tres toques secos y uno más fuerte, dentro del mismo archivo para
          # conservar la sincronización al pausar y volver a una viñeta.
          $tap='aevalsrc=(0.44*sin(630*t-0.8*exp(-190*t))+0.29*sin(3350*t)+0.23*sin(7100*t))*exp(-76*t)+0.32*(2*random(0)-1)*exp(-125*t)+0.022*sin(15400*t)*exp(-36*t)+0.075*sin(1522*t)*exp(-40*t)+0.082*sin(1920*t)*exp(-45*t)+0.27*sin(421*t)*exp(-47*t):s=24000:d=0.26'
          $mix="[0]$filter,adelay=1610[v];[1]asplit=4[a][b][c][d];[a]adelay=120,volume=0.66[k1];[b]adelay=400,volume=0.61[k2];[c]adelay=665,volume=0.65[k3];[d]adelay=1090[k4];[v][k1][k2][k3][k4]amix=inputs=5:normalize=0"
          & ffmpeg -y -loglevel error -i $wav -f lavfi -i $tap -filter_complex $mix -ar 24000 -ac 1 -b:a 64k "assets/historia/$stem.mp3"
        } else {
          & ffmpeg -y -loglevel error -i $wav -af $filter -ar 24000 -ac 1 -b:a 64k "assets/historia/$stem.mp3"
        }
        if ($LASTEXITCODE) { throw "Error de audio en $stem" }
      }
    }
    $engine.Dispose()
  } -Args ([int]$SoloPostal.IsPresent * 10)
  if ($LASTEXITCODE -or @(Get-ChildItem assets/historia/*.mp3).Count -ne 54) {throw 'Narración incompleta'}
} finally {Pop-Location}
