<#
.SYNOPSIS
    Free FS 一键本地开发启动脚本（Windows PowerShell）
.DESCRIPTION
    自动检测并清理已占用的 8080/5173 端口进程，避免重复弹窗；支持快速跳过编译重启。
.EXAMPLE
    .\scripts\dev.ps1                # 编译并同时启动前后端
    .\scripts\dev.ps1 -SkipBuild     # 跳过 Maven 编译，直接重启已有 Jar + 前端
    .\scripts\dev.ps1 -BackendOnly   # 仅重启后端
    .\scripts\dev.ps1 -FrontendOnly  # 仅重启前端
#>
param(
    [switch]$BackendOnly,
    [switch]$FrontendOnly,
    [switch]$SkipBuild,
    [string]$Profile = "dev",
    [int]$BackendPort = 8080,
    [int]$FrontendPort = 5173
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$WebDir = Join-Path $RootDir "fs-web"
$JarPath = Join-Path $RootDir "fs-admin\target\fs-admin.jar"

function Stop-ProcessOnPort {
    param(
        [int]$Port,
        [string]$ServiceName
    )

    $pids = @()
    try {
        $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($conns) {
            $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
        }
    } catch {
        # fallback to netstat
    }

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

    foreach ($pidItem in $pids) {
        if ($pidItem -gt 0 -and $pidItem -ne $PID) {
            try {
                $proc = Get-Process -Id $pidItem -ErrorAction SilentlyContinue
                $procName = if ($proc) { $proc.ProcessName } else { "PID $pidItem" }
                Write-Host "[清理] 检测到 $ServiceName 端口 $Port 被占用 ($procName, PID=$pidItem)，正在停止..." -ForegroundColor Yellow
                Stop-Process -Id $pidItem -Force -ErrorAction SilentlyContinue
            } catch {
                Write-Warning "无法停止占用端口 $Port 的进程 (PID=$pidItem): $_"
            }
        }
    }
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Free FS 本地开发环境一键启动" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

if (-not $FrontendOnly) {
    if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
        Write-Error "未检测到 Java，请先安装 JDK 21+。"
    }

    Stop-ProcessOnPort -Port $BackendPort -ServiceName "后端"

    if (-not $SkipBuild -or -not (Test-Path $JarPath)) {
        if (-not (Get-Command mvn -ErrorAction SilentlyContinue)) {
            Write-Error "未检测到 Maven，请先安装 Maven 3.8+。"
        }
        Write-Host "[1/2] 正在编译后端 (fs-admin)..." -ForegroundColor Green
        Push-Location $RootDir
        mvn -DskipTests package -pl fs-admin -am
        $buildExit = $LASTEXITCODE
        Pop-Location
        if ($buildExit -ne 0) {
            Write-Error "后端编译失败，请检查上述 Maven 日志。"
        }
    } else {
        Write-Host "[1/2] 跳过编译，直接使用已有 Jar..." -ForegroundColor Yellow
    }

    Write-Host "[1/2] 启动后端服务 (profile=$Profile, port=$BackendPort)..." -ForegroundColor Green
    $backendCmd = "`$Host.UI.RawUI.WindowTitle = 'Free FS Backend (:$BackendPort)'; Set-Location '$RootDir'; java -jar fs-admin/target/fs-admin.jar --spring.profiles.active=$Profile"
    Start-Process powershell -ArgumentList "-Command", $backendCmd
}

if (-not $BackendOnly) {
    if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
        Write-Error "未检测到 pnpm，请先执行: npm install -g pnpm"
    }

    Stop-ProcessOnPort -Port $FrontendPort -ServiceName "前端"

    if (-not (Test-Path (Join-Path $WebDir "node_modules"))) {
        Write-Host "[前端] 首次启动，正在安装 fs-web 依赖..." -ForegroundColor Yellow
        Push-Location $WebDir
        pnpm install
        Pop-Location
    }

    Write-Host "[2/2] 启动前端服务 (Vite, port=$FrontendPort)..." -ForegroundColor Green
    $frontendCmd = "`$Host.UI.RawUI.WindowTitle = 'Free FS Frontend (:$FrontendPort)'; Set-Location '$WebDir'; pnpm dev --port $FrontendPort"
    Start-Process powershell -ArgumentList "-Command", $frontendCmd
}

Write-Host ""
Write-Host "启动完成！(重复运行本脚本会自动关闭旧进程，不会堆积空窗口)" -ForegroundColor Cyan
Write-Host "  前端地址: http://localhost:$FrontendPort" -ForegroundColor White
Write-Host "  后端地址: http://localhost:$BackendPort" -ForegroundColor White
Write-Host "  接口文档: http://localhost:$BackendPort/swagger-ui.html" -ForegroundColor White
Write-Host "  默认账号: admin / admin" -ForegroundColor White
