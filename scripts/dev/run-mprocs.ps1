# Launch mprocs in a fresh Windows console so Git sh (GNU make SHELL) does not break ConPTY.
param(
    [string]$Config = '',
    [switch]$StopOnly,
    [int]$BackendPort = 8080,
    [int]$FrontendPort = 5173
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

function Stop-ListenerOnPort {
    param([int]$Port, [string]$Label)
    $pids = @()
    try {
        $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($conns) {
            $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
        }
    } catch {}
    if (-not $pids -or $pids.Count -eq 0) {
        $lines = netstat -ano | Select-String ":$Port\s+.*LISTENING"
        foreach ($line in $lines) {
            $parts = ($line.ToString().Trim() -split "\s+")
            if ($parts.Length -ge 5 -and $parts[-1] -match "^\d+$") {
                $pids += [int]$parts[-1]
            }
        }
        $pids = $pids | Select-Object -Unique
    }
    foreach ($p in $pids) {
        if ($p -gt 0 -and $p -ne $PID) {
            Write-Host "[cleanup] Stopping $Label listener on port $Port (PID=$p)..." -ForegroundColor Yellow
            cmd.exe /c "taskkill /F /T /PID $p >nul 2>nul"
        }
    }
}

Stop-ListenerOnPort -Port $BackendPort -Label 'server'
Stop-ListenerOnPort -Port $FrontendPort -Label 'web'

if ($StopOnly) {
    Write-Host 'Done stopping dev listeners.' -ForegroundColor Green
    exit 0
}

if (-not $Config) {
    $Config = Join-Path $PSScriptRoot 'mprocs.windows.yaml'
}
if (-not [System.IO.Path]::IsPathRooted($Config)) {
    $Config = Join-Path $Root $Config
}
if (-not (Test-Path -LiteralPath $Config)) {
    throw "Missing mprocs config: $Config"
}

$mprocs = Get-Command mprocs -ErrorAction SilentlyContinue
if (-not $mprocs) {
    throw 'mprocs not found on PATH. Run: make dev-install'
}

Write-Host "Starting Free FS mprocs (server :$BackendPort + web :$FrontendPort)..." -ForegroundColor Cyan
Write-Host 'Keys: j/k switch process, r restart, q quit and clean up all processes.' -ForegroundColor DarkGray

try {
    $p = Start-Process -FilePath $mprocs.Source -ArgumentList @('--config', $Config) `
        -WorkingDirectory $Root -PassThru -Wait
    $exitCode = if ($null -eq $p.ExitCode) { 0 } else { $p.ExitCode }
} finally {
    Stop-ListenerOnPort -Port $BackendPort -Label 'server'
    Stop-ListenerOnPort -Port $FrontendPort -Label 'web'
}

exit $exitCode
