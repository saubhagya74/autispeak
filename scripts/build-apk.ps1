# Build the Android APK in Docker (Windows PowerShell). Output: .\out\autispeak.apk
#   $env:API_URL = "http://192.168.1.50:3000/api"; .\scripts\build-apk.ps1
#   $env:SIGNING_DIR = "C:\autispeak-signing"; .\scripts\build-apk.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$root = (Get-Location).Path
$api = if ($env:API_URL) { $env:API_URL } else { "http://10.0.2.2:3000/api" }
$dev = if ($env:DEV_URL) { $env:DEV_URL } else { "ws://10.0.2.2:8787/ws" }
$abis = if ($env:ABIS) { $env:ABIS } else { "arm64-v8a,x86_64" }

docker build -t autispeak-android docker/android
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
New-Item -ItemType Directory -Force -Path out | Out-Null
$args = @("run", "--rm", "-v", "${root}\app:/src:ro", "-v", "${root}\out:/out",
  "-v", "autispeak-gradle:/root/.gradle", "-v", "autispeak-npm:/root/.npm",
  "-e", "EXPO_PUBLIC_API_BASE_URL=$api", "-e", "EXPO_PUBLIC_DEV_SERVER_URL=$dev", "-e", "ABIS=$abis")
if ($env:SIGNING_DIR) {
  # credentials.env holds PASSWORD=... and KEY_ALIAS=...
  $creds = @{}
  Get-Content (Join-Path $env:SIGNING_DIR "credentials.env") | ForEach-Object {
    if ($_ -match '^\s*([A-Z_]+)=(.*)$') { $creds[$matches[1]] = $matches[2].Trim('"') }
  }
  $args += @("-v", "$($env:SIGNING_DIR):/signing:ro",
    "-e", "AUTISPEAK_KEYSTORE_PASSWORD=$($creds.PASSWORD)", "-e", "AUTISPEAK_KEY_PASSWORD=$($creds.PASSWORD)",
    "-e", "AUTISPEAK_KEY_ALIAS=$($creds.KEY_ALIAS)")
}
& docker @args
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Get-Item out\autispeak.apk
