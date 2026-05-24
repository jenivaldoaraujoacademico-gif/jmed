param(
  [int]$Port = 8787
)

$projectRoot = Split-Path $PSScriptRoot -Parent
$storageDir = Join-Path $projectRoot 'storage'
$stdoutLogPath = Join-Path $storageDir 'server.stdout.log'
$stderrLogPath = Join-Path $storageDir 'server.stderr.log'

New-Item -ItemType Directory -Path $storageDir -Force | Out-Null

function Test-UpaHealth {
  param(
    [int]$TargetPort
  )

  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$TargetPort/api/health" -UseBasicParsing -TimeoutSec 3
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Get-UpaServerProcesses {
  Get-CimInstance Win32_Process |
    Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'server/index.mjs' }
}

if (Test-UpaHealth -TargetPort $Port) {
  return
}

$listeningProcessId = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -First 1

if ($listeningProcessId) {
  $listeningProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $listeningProcessId" -ErrorAction SilentlyContinue

  if ($listeningProcess -and $listeningProcess.Name -eq 'node.exe' -and $listeningProcess.CommandLine -match 'server/index.mjs') {
    Stop-Process -Id $listeningProcessId -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
}

$serverProcess = Get-UpaServerProcesses | Select-Object -First 1

if (-not $serverProcess) {
  $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
  if (-not $nodeCommand) {
    throw 'Node.js nao foi encontrado no PATH para iniciar o servidor UPA.'
  }

  Remove-Item $stdoutLogPath, $stderrLogPath -Force -ErrorAction SilentlyContinue
  Start-Process `
    -FilePath $nodeCommand.Source `
    -WorkingDirectory $projectRoot `
    -ArgumentList @('server/index.mjs') `
    -WindowStyle Hidden `
    -RedirectStandardOutput $stdoutLogPath `
    -RedirectStandardError $stderrLogPath | Out-Null
}

$deadline = (Get-Date).AddSeconds(45)

while ((Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 500

  if (Test-UpaHealth -TargetPort $Port) {
    return
  }
}

$stdoutTail = if (Test-Path $stdoutLogPath) {
  Get-Content $stdoutLogPath -Tail 20 | Out-String
} else {
  ''
}

$stderrTail = if (Test-Path $stderrLogPath) {
  Get-Content $stderrLogPath -Tail 20 | Out-String
} else {
  ''
}

throw "O servidor UPA nao respondeu em http://127.0.0.1:$Port/api/health dentro do tempo esperado.`n$stdoutTail`n$stderrTail"
