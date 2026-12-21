# Downloads the official portable Node.js (latest LTS) from nodejs.org into
# the "node" folder next to start.bat. No admin rights needed; nothing outside
# this folder is changed. The download is checked against the official
# SHA-256 checksum before it is used.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # makes downloads much faster in Windows PowerShell
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root 'node'
$tempDir = if ($env:TEMP) { $env:TEMP } else { [IO.Path]::GetTempPath() }
$arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }

try {
    Write-Host "  Looking up the latest Node.js LTS version..."
    $index = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -UseBasicParsing
    $release = $index | Where-Object { $_.lts -and ($_.files -contains "win-$arch-zip") } | Select-Object -First 1
    if (-not $release) { throw "No Node.js LTS download found for Windows $arch." }

    $version = $release.version
    $name = "node-$version-win-$arch"
    $base = "https://nodejs.org/dist/$version"
    $zip = Join-Path $tempDir "$name.zip"
    $extract = Join-Path $tempDir "$name-extract"

    Write-Host "  Downloading Node.js $version ($arch), about 30 MB..."
    Invoke-WebRequest -Uri "$base/$name.zip" -OutFile $zip -UseBasicParsing

    Write-Host "  Checking the download..."
    $sums = [string](Invoke-WebRequest -Uri "$base/SHASUMS256.txt" -UseBasicParsing).Content
    $line = ($sums -split "`n") | Where-Object { $_.Trim().EndsWith("  $name.zip") } | Select-Object -First 1
    if (-not $line) { throw "Checksum for $name.zip not found." }
    $expected = ($line.Trim() -split '\s+')[0].ToLower()
    $actual = (Get-FileHash -Path $zip -Algorithm SHA256).Hash.ToLower()
    if ($actual -ne $expected) { throw "Downloaded file is damaged (checksum does not match). Please try again." }

    Write-Host "  Unpacking..."
    if (Test-Path $extract) { Remove-Item $extract -Recurse -Force }
    Expand-Archive -Path $zip -DestinationPath $extract -Force
    if (Test-Path $target) { Remove-Item $target -Recurse -Force }
    Move-Item -Path (Join-Path $extract $name) -Destination $target

    Remove-Item $zip -Force -ErrorAction SilentlyContinue
    Remove-Item $extract -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "  Node.js $version is ready."
    exit 0
}
catch {
    Write-Host ""
    Write-Host "  ERROR: Could not download Node.js: $($_.Exception.Message)"
    Write-Host "  Check the internet connection and run start.bat again,"
    Write-Host "  or install Node.js LTS yourself from https://nodejs.org"
    exit 1
}
