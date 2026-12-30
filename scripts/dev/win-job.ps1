# Launch one dev service under the mprocs process-tree watchdog.
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('server', 'web')]
    [string]$Service
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

$devScript = Join-Path $PSScriptRoot 'run-service.ps1'
$childArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $devScript), $Service)
$child = Start-Process -FilePath 'powershell.exe' -ArgumentList $childArgs -WorkingDirectory $Root -NoNewWindow -PassThru
if (-not $child) { throw "failed to start $Service" }

# Watchdog: when wrapper is killed (mprocs q), reap the whole child tree.
$watchCmd = @"
`$wp = {0}; `$cp = {1}
Wait-Process -Id `$wp -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 200
cmd.exe /c taskkill /F /T /PID `$cp >`$null 2>`$null
exit 0
"@ -f $PID, $child.Id

$watch = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $watchCmd
) -WindowStyle Hidden -PassThru

try {
    Wait-Process -Id $child.Id
    $code = $child.ExitCode
    if ($null -eq $code) { $code = 0 }
    exit $code
} finally {
    if ($watch -and -not $watch.HasExited) {
        Stop-Process -Id $watch.Id -Force -ErrorAction SilentlyContinue
    }
    cmd.exe /c "taskkill /F /T /PID $($child.Id) >nul 2>nul"
}
