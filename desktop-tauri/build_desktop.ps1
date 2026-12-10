<#
.SYNOPSIS
    Portable Windows Desktop Build Script for Astra Vocabulary Studio (v7.1)
    Builds:
      1. React + TypeScript SPA (frontend/dist)
      2. Frozen FastAPI Sidecar Engine (build/dist/engine/astra-engine.exe)
      3. Native Rust + Tauri v2 Frameless Executable (build/dist/AstraVocabulary.exe)
.NOTES
    Requirements: Node.js 20+, Python 3.10+, Rust (MSVC toolchain + cargo).
    Author: Aeglius
#>
param(
    [switch]$SkipFrontend,
    [switch]$SkipEngine,
    [switch]$SkipTauri,
    [string]$OutDir = ""
)
$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BuildDir = Join-Path $RepoRoot 'build'
if (-not $OutDir) {
    $OutDir = Join-Path $BuildDir 'release-portable'
}
New-Item -ItemType Directory -Force -Path $BuildDir, $OutDir | Out-Null

# 1. Build React Frontend -> frontend/dist
if (-not $SkipFrontend) {
    Write-Host '=== [1/3] Building React + TypeScript Frontend ===' -ForegroundColor Cyan
    Push-Location (Join-Path $RepoRoot 'frontend')
    try {
        if (-not (Test-Path 'node_modules')) {
            npm ci
            if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
        }
        npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
    } finally {
        Pop-Location
    }
}

# 2. Build Portable FastAPI Sidecar Engine -> <OutDir>/engine/astra-engine.exe
if (-not $SkipEngine) {
    Write-Host '=== [2/3] Building Portable FastAPI Engine (PyInstaller) ===' -ForegroundColor Cyan
    $PyVenv = Join-Path $BuildDir 'py-venv'
    $PyExe = Join-Path $PyVenv 'Scripts\python.exe'
    if (-not (Test-Path $PyExe)) {
        python -m venv $PyVenv
        & $PyExe -m pip install -r (Join-Path $RepoRoot 'requirements.txt') pyinstaller
    }
    $EngineDist = Join-Path $BuildDir 'py-dist'
    $EngineWork = Join-Path $BuildDir 'py-work'
    $EngineSpec = Join-Path $BuildDir 'py-spec'
    $SeedSrc = Join-Path $RepoRoot 'backend\lexeme_seed.json.gz'
    & $PyExe -m PyInstaller `
        --noconfirm `
        --clean `
        --onedir `
        --noconsole `
        --name astra-engine `
        --distpath $EngineDist `
        --workpath $EngineWork `
        --specpath $EngineSpec `
        --paths $RepoRoot `
        --add-data "$SeedSrc;backend" `
        --collect-data pyphen `
        --collect-submodules backend `
        --hidden-import uvicorn.logging `
        --hidden-import uvicorn.loops `
        --hidden-import uvicorn.loops.auto `
        --hidden-import uvicorn.protocols `
        --hidden-import uvicorn.protocols.http `
        --hidden-import uvicorn.protocols.http.auto `
        --hidden-import uvicorn.protocols.http.h11_impl `
        --hidden-import uvicorn.protocols.http.httptools_impl `
        --hidden-import uvicorn.lifespan `
        --hidden-import uvicorn.lifespan.on `
        --hidden-import multipart `
        --hidden-import python_multipart `
        --exclude-module tkinter `
        --exclude-module unittest `
        --exclude-module pydoc `
        (Join-Path $RepoRoot 'backend\engine_entry.py')
    if ($LASTEXITCODE -ne 0) { throw 'PyInstaller engine build failed' }

    $TargetEngine = Join-Path $OutDir 'engine'
    if (Test-Path $TargetEngine) { Remove-Item -Recurse -Force $TargetEngine }
    Copy-Item -Recurse -Force (Join-Path $EngineDist 'astra-engine') $TargetEngine
}

# 3. Build Native Rust + Tauri v2 Frameless Shell -> <OutDir>/AstraVocabulary.exe
if (-not $SkipTauri) {
    Write-Host '=== [3/3] Building Rust + Tauri v2 Native Frameless EXE ===' -ForegroundColor Cyan
    $Manifest = Join-Path $PSScriptRoot 'Cargo.toml'
    $TargetDir = Join-Path $BuildDir 'target'
    $env:CARGO_TARGET_DIR = $TargetDir
    cargo build --release --manifest-path $Manifest
    if ($LASTEXITCODE -ne 0) { throw 'Rust/Tauri release build failed' }

    $BuiltExe = Join-Path $TargetDir 'release\AstraVocabulary.exe'
    Copy-Item -Force $BuiltExe (Join-Path $OutDir 'AstraVocabulary.exe')

    # Copy wordbooks alongside the portable executable
    $WbDst = Join-Path $OutDir 'wordbooks'
    if (-not (Test-Path $WbDst)) {
        Copy-Item -Recurse -Force (Join-Path $RepoRoot 'wordbooks') $WbDst
    }
    $info = Get-Item (Join-Path $OutDir 'AstraVocabulary.exe')
    Write-Host ("BUILT_PORTABLE_APP: {0} ({1:N2} MB)" -f $info.FullName, ($info.Length / 1MB)) -ForegroundColor Green
}
