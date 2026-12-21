<#
.SYNOPSIS
    Free FS 一键本地开发启动脚本（Windows PowerShell）
.DESCRIPTION
    自动检查环境依赖，安装前端依赖（如缺失），并在新窗口中同时启动后端 (Spring Boot) 与前端 (Vite)。
.EXAMPLE
    .\scripts\dev.ps1
    .\scripts\dev.ps1 -BackendOnly
    .\scripts\dev.ps1 -FrontendOnly
#>
param(
    [switch]$BackendOnly,
    [switch]$FrontendOnly,
    [string]$Profile = "dev"
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$WebDir = Join-Path $RootDir "fs-web"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Free FS 本地开发环境一键启动" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

if (-not $FrontendOnly) {
    if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
        Write-Error "未检测到 Java，请先安装 JDK 21+。"
    }
    if (-not (Get-Command mvn -ErrorAction SilentlyContinue)) {
        Write-Error "未检测到 Maven，请先安装 Maven 3.8+。"
    }

    Write-Host "[1/2] 正在新窗口编译并启动后端服务 (profile=$Profile, port=8080)..." -ForegroundColor Green
    $backendCmd = "Set-Location '$RootDir'; mvn -DskipTests install -pl fs-admin -am; if (`$LASTEXITCODE -eq 0) { mvn -f fs-admin/pom.xml spring-boot:run -Dspring-boot.run.profiles=$Profile }"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendCmd
}

if (-not $BackendOnly) {
    if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
        Write-Error "未检测到 pnpm，请先执行: npm install -g pnpm"
    }

    if (-not (Test-Path (Join-Path $WebDir "node_modules"))) {
        Write-Host "[前端] 首次启动，正在安装 fs-web 依赖..." -ForegroundColor Yellow
        Push-Location $WebDir
        pnpm install
        Pop-Location
    }

    Write-Host "[2/2] 正在新窗口启动前端服务 (Vite, port=5173)..." -ForegroundColor Green
    $frontendCmd = "Set-Location '$WebDir'; pnpm dev"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontendCmd
}

Write-Host ""
Write-Host "启动命令已发出！" -ForegroundColor Cyan
Write-Host "  前端地址: http://localhost:5173" -ForegroundColor White
Write-Host "  后端地址: http://localhost:8080" -ForegroundColor White
Write-Host "  接口文档: http://localhost:8080/swagger-ui.html" -ForegroundColor White
Write-Host "  默认账号: admin / admin" -ForegroundColor White
