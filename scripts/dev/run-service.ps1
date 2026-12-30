param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('server', 'web')]
    [string]$Service
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$WebDir = Join-Path $Root 'fs-web'

switch ($Service) {
    'server' {
        Set-Location $Root
        & mvn -B -DskipTests package -pl fs-admin -am
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        & java --enable-native-access=ALL-UNNAMED -jar fs-admin/target/fs-admin.jar --spring.profiles.active=dev
        exit $LASTEXITCODE
    }
    'web' {
        Set-Location $WebDir
        if (-not (Test-Path (Join-Path $WebDir 'node_modules'))) {
            pnpm install
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        pnpm dev --port 5173
        exit $LASTEXITCODE
    }
}
