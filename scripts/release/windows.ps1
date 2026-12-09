#Requires -Version 5.1
<#
.SYNOPSIS
  Construit les installeurs Windows de RoomBoard (NSIS et MSI) et calcule leurs sommes SHA-256.

.DESCRIPTION
  Enchaîne les commandes du § 2 de docs/essais/coque-windows.md, depuis la racine d'un clone propre.
  Copie dans dist-release\ : l'installeur NSIS (-setup.exe), l'installeur MSI, docs/releases/licences-tierces.md
  et SHA256SUMS.txt. Affiche chemins, tailles et sommes. S'arrête à la première commande qui échoue, avec son message.
  Ne crée aucun tag, aucune release, ne publie rien : la suite est dans docs/releases/procedure-windows.md.

.PARAMETER ExpectedSha
  SHA de main noté avant la construction. Le script refuse de construire si la tête du clone est différente.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\release\windows.ps1 -ExpectedSha 537dee06
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$ExpectedSha
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
trap {
  Write-Host ''
  Write-Host "ÉCHEC : $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}

$env:CARGO_BUILD_JOBS = '2'
$env:COREPACK_ENABLE_DOWNLOAD_PROMPT = '0'  # aucune question de corepack : le script tourne sans personne
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $Root
$OutDir = Join-Path $Root 'dist-release'

# Lance une commande externe ; son propre message d'erreur s'affiche tel quel, puis le script s'arrête.
function Invoke-Step([string]$Exe, [string[]]$Arguments) {
  Write-Host ''
  Write-Host "> $Exe $($Arguments -join ' ')" -ForegroundColor Cyan
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "code $LASTEXITCODE : $Exe $($Arguments -join ' ')" }
}

# Sortie d'une commande externe, qui doit réussir.
function Get-Output([string]$Exe, [string[]]$Arguments) {
  $out = & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "code $LASTEXITCODE : $Exe $($Arguments -join ' ')" }
  return $out
}

# 1. Clone propre, sur la tête notée.
$dirty = Get-Output git @('status', '--porcelain') | Where-Object { $_ -notmatch '^\?\? dist-release/$' }
if ($dirty) { throw "clone pas propre (git status --porcelain) :`n$($dirty -join "`n")" }
$head = (Get-Output git @('rev-parse', 'HEAD')).Trim()
if (-not $head.StartsWith($ExpectedSha.ToLowerInvariant())) { throw "tête $head, attendue $ExpectedSha" }

# 2. Outils : la CLI wasm-bindgen doit égaler la version verrouillée dans Cargo.lock.
$lock = Get-Content (Join-Path $Root 'Cargo.lock') -Raw
if ($lock -notmatch 'name = "wasm-bindgen"\r?\nversion = "([^"]+)"') { throw 'wasm-bindgen absent de Cargo.lock' }
$wantedBindgen = $Matches[1]
$foundBindgen = ((Get-Output wasm-bindgen @('--version')) -split ' ')[1]
if ($foundBindgen -ne $wantedBindgen) {
  throw "wasm-bindgen $foundBindgen, Cargo.lock $wantedBindgen. Installer : cargo install wasm-bindgen-cli --version $wantedBindgen --locked"
}
$conf = Get-Content (Join-Path $Root 'apps\desktop\src-tauri\tauri.conf.json') -Raw | ConvertFrom-Json
$product = $conf.productName
$version = $conf.version
Write-Host "$product $version, tête $head"
Write-Host "rustc : $(Get-Output rustc @('--version'))"
Write-Host "node : $(Get-Output node @('--version')) ; pnpm : $(Get-Output pnpm @('--version')) ; wasm-bindgen : $foundBindgen"

# 3. Construction : docs/essais/coque-windows.md § 2, dans le même ordre.
Invoke-Step pnpm @('install', '--frozen-lockfile')
Invoke-Step cargo @('build', '-p', 'roomboard-wasm', '--target', 'wasm32-unknown-unknown', '--release')
Invoke-Step wasm-bindgen @('--target', 'web', '--remove-name-section', '--out-dir', 'apps/web/src/wasm', 'target/wasm32-unknown-unknown/release/roomboard_wasm.wasm')
Invoke-Step cargo @('build', '-p', 'roomboard-formats-wasm', '--target', 'wasm32-unknown-unknown', '--release')
Invoke-Step wasm-bindgen @('--target', 'web', '--remove-name-section', '--out-dir', 'apps/web/src/wasm-formats', 'target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm')
Invoke-Step pnpm @('exec', 'wasm-opt', '-Oz', 'apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm', '-o', 'apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm')
Invoke-Step pnpm @('exec', 'wasm-opt', '-Oz', 'apps/web/src/wasm/roomboard_wasm_bg.wasm', '-o', 'apps/web/src/wasm/roomboard_wasm_bg.wasm')
Invoke-Step pnpm @('--filter', '@roomboard/desktop', 'tauri', 'build')

# 4. Un seul installeur de chaque sorte, à la version de tauri.conf.json.
$bundle = Join-Path $Root 'apps\desktop\src-tauri\target\release\bundle'
function Find-One([string]$Dir, [string]$Pattern) {
  $found = @(Get-ChildItem -Path (Join-Path $bundle $Dir) -Filter $Pattern -File -ErrorAction SilentlyContinue)
  if ($found.Count -ne 1) { throw "$($found.Count) fichier(s) $Pattern dans $bundle\$Dir (1 attendu)" }
  return $found[0]
}
$files = @(
  (Find-One 'nsis' "${product}_${version}_*-setup.exe"),
  (Find-One 'msi' "${product}_${version}_*.msi"),
  (Get-Item (Join-Path $Root 'docs\releases\licences-tierces.md'))
)

# 5. dist-release\ et SHA256SUMS.txt (format de sha256sum : « somme  nom », fins de ligne LF, UTF-8 sans BOM).
Remove-Item -Path $OutDir -Recurse -Force -ErrorAction Ignore
New-Item -ItemType Directory -Path $OutDir | Out-Null
$copies = @($files | Copy-Item -Destination $OutDir -PassThru)
$sums = $copies | ForEach-Object { "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant())  $($_.Name)" }
$sumsPath = Join-Path $OutDir 'SHA256SUMS.txt'
[IO.File]::WriteAllText($sumsPath, (($sums -join "`n") + "`n"), (New-Object Text.UTF8Encoding($false)))

Write-Host ''
Write-Host "Terminé : $product $version, tête $head" -ForegroundColor Green
$copies + (Get-Item $sumsPath) | ForEach-Object { '{0}  {1:N0} octets' -f $_.FullName, $_.Length }
Write-Host ''
$sums
