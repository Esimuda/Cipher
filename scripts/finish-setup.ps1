# Finish local demo setup (run AFTER Docker Desktop is running)
# Usage: powershell -ExecutionPolicy Bypass -File scripts/finish-setup.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

Write-Host "==> Checking Docker..." -ForegroundColor Cyan
docker version | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host "Docker is not ready. Open Docker Desktop, wait until it says Running, then re-run this script." -ForegroundColor Red
  exit 1
}

Write-Host "==> Starting Postgres + Redis..." -ForegroundColor Cyan
pnpm docker:up

Write-Host "==> Waiting for Postgres..." -ForegroundColor Cyan
Start-Sleep -Seconds 8

Write-Host "==> Generating Prisma client + migrating..." -ForegroundColor Cyan
pnpm db:generate
pnpm db:migrate:dev

Write-Host "==> Starting Cipher (web + api)..." -ForegroundColor Cyan
Write-Host "Open http://localhost:3000 when ready" -ForegroundColor Green
pnpm dev
