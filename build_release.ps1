# BubbleFlow AI Extension Release Packager
$version = "2.0"
$releaseDir = Join-Path $PSScriptRoot "releases"
$zipName = "bubbleflow-ai-v$version.zip"
$zipPath = Join-Path $releaseDir $zipName

# Create releases folder if it doesn't exist
if (!(Test-Path $releaseDir)) {
    New-Item -ItemType Directory -Path $releaseDir | Out-Null
}

# Delete old zip if exists
if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

Write-Host "Gathering extension files..." -ForegroundColor Cyan

# Exclude files list
$excludeList = @(
    ".git*",
    "build_release.ps1",
    "releases",
    "*.pem",
    "*.crx",
    "*.zip"
)

$files = Get-ChildItem -Path $PSScriptRoot -Exclude $excludeList -Recurse

# Compress files
Write-Host "Compressing archive to releases/..." -ForegroundColor Cyan
Compress-Archive -Path $files.FullName -DestinationPath $zipPath -Force

Write-Host "Release created successfully!" -ForegroundColor Green
Write-Host "ZIP Location: $zipPath" -ForegroundColor Yellow
