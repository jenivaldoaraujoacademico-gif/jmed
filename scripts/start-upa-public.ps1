param(
  [int]$Port = 8787
)

$projectRoot = Split-Path $PSScriptRoot -Parent
$storageDir = Join-Path $projectRoot 'storage'
$stdoutLogPath = Join-Path $storageDir 'cloudflared.stdout.log'
$stderrLogPath = Join-Path $storageDir 'cloudflared.stderr.log'
$publicUrlPath = Join-Path $storageDir 'public-url.txt'

New-Item -ItemType Directory -Path $storageDir -Force | Out-Null

& (Join-Path $PSScriptRoot 'ensure-upa-server.ps1') -Port $Port

function Find-CloudflaredPath {
  $command = Get-Command cloudflared.exe -ErrorAction SilentlyContinue
  if ($command) {
    return $command.Source
  }

  $wingetPackageRoot = Join-Path $env:LOCALAPPDATA 'Microsoft\\WinGet\\Packages'
  if (Test-Path $wingetPackageRoot) {
    $candidate = Get-ChildItem -Path $wingetPackageRoot -Filter cloudflared*.exe -Recurse -ErrorAction SilentlyContinue |
      Sort-Object LastWriteTime -Descending |
      Select-Object -First 1

    if ($candidate) {
      return $candidate.FullName
    }
  }

  return $null
}

$cloudflaredPath = Find-CloudflaredPath

if (-not $cloudflaredPath) {
  throw 'cloudflared nao esta instalado. Execute primeiro: winget install --id Cloudflare.cloudflared --exact --source winget --accept-package-agreements --accept-source-agreements'
}

$urlPattern = "http://127.0.0.1:$Port"
$escapedPattern = [regex]::Escape($urlPattern)

$existingTunnels = Get-CimInstance Win32_Process |
  Where-Object { $_.Name -eq 'cloudflared.exe' -and $_.CommandLine -match $escapedPattern }

foreach ($existingTunnel in $existingTunnels) {
  Stop-Process -Id $existingTunnel.ProcessId -Force -ErrorAction SilentlyContinue
}

Remove-Item $stdoutLogPath, $stderrLogPath, $publicUrlPath -Force -ErrorAction SilentlyContinue

$process = Start-Process `
  -FilePath $cloudflaredPath `
  -ArgumentList @('tunnel', '--url', $urlPattern, '--no-autoupdate') `
  -WorkingDirectory $projectRoot `
  -WindowStyle Hidden `
  -RedirectStandardOutput $stdoutLogPath `
  -RedirectStandardError $stderrLogPath `
  -PassThru

$publicUrl = $null
$deadline = (Get-Date).AddSeconds(60)

while ((Get-Date) -lt $deadline -and -not $publicUrl) {
  Start-Sleep -Milliseconds 500

  if ($process.HasExited) {
    break
  }

  foreach ($logPath in @($stdoutLogPath, $stderrLogPath)) {
    if (-not (Test-Path $logPath)) {
      continue
    }

    $logContent = Get-Content $logPath -Raw -ErrorAction SilentlyContinue
    $match = [regex]::Match($logContent, 'https://[-a-z0-9]+\.trycloudflare\.com')

    if ($match.Success) {
      $publicUrl = $match.Value
      break
    }
  }
}

if (-not $publicUrl) {
  $stderrTail = if (Test-Path $stderrLogPath) {
    Get-Content $stderrLogPath -Tail 20 | Out-String
  } else {
    'Sem log de erro disponivel.'
  }

  throw "Nao foi possivel obter a URL publica do Cloudflare Tunnel.`n$stderrTail"
}

Set-Content -Path $publicUrlPath -Value $publicUrl -Encoding UTF8

try {
  Set-Clipboard -Value $publicUrl
} catch {
}

Start-Process $publicUrl

Write-Host ''
Write-Host 'URL publica ativa:' -ForegroundColor Cyan
Write-Host $publicUrl -ForegroundColor Green
Write-Host ''
Write-Host "A URL foi copiada para a area de transferencia e salva em $publicUrlPath"
Write-Host 'Deixe o processo cloudflared rodando para manter o site online.'
