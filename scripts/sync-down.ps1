<#
.SYNOPSIS
    Kéo code, trí nhớ AI, skill junction và (tuỳ chọn) tài nguyên từ GitHub + Google Drive về máy hiện tại.
.EXAMPLE
    .\scripts\sync-down.ps1
    .\scripts\sync-down.ps1 -WithCloud
    .\scripts\sync-down.ps1 -WithCloud -CloudDir "G:\Drive của tôi\jlpt-n3-mondai-sync"
#>
[CmdletBinding()]
param(
    [switch]$SkipPull,
    [switch]$WithCloud,
    [string]$CloudDir = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ProjectSlug = $RepoRoot -replace '[:\\/]', '-'
$ClaudeProjectDir = Join-Path $env:USERPROFILE ".claude\projects\$ProjectSlug"
$ClaudeMemoryDir = Join-Path $ClaudeProjectDir "memory"
$RepoMemorySyncDir = Join-Path $RepoRoot ".claude\memory-sync"

function Resolve-GoogleDriveSyncDir {
    param([string]$Override)
    if ($Override) { return $Override }
    if ($env:N3_CLOUD_SYNC_DIR) { return $env:N3_CLOUD_SYNC_DIR }

    $candidates = @(
        "G:\My Drive",
        "G:\Drive của tôi",
        "H:\My Drive",
        "H:\Drive của tôi",
        (Join-Path $env:USERPROFILE "Google Drive\My Drive"),
        (Join-Path $env:USERPROFILE "Google Drive")
    )
    foreach ($base in $candidates) {
        if (Test-Path $base) {
            return (Join-Path $base "jlpt-n3-mondai-sync")
        }
    }
    return $null
}

function Invoke-SafeRobocopy {
    param(
        [string]$Source,
        [string]$Destination,
        [string[]]$ExtraArgs = @("/E", "/XO", "/R:2", "/W:2", "/NFL", "/NDL", "/NP")
    )
    if (-not (Test-Path $Source)) { return }
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    & robocopy $Source $Destination @ExtraArgs | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "Robocopy gặp lỗi (mã $LASTEXITCODE) khi đồng bộ '$Source' -> '$Destination'."
    }
}

Write-Host "=== ĐỒNG BỘ VỀ (SYNC DOWN) — JLPT N3 Mondai Web ===" -ForegroundColor Cyan
Write-Host "Thư mục dự án: $RepoRoot"

# 1. Kéo code mới nhất từ GitHub
Write-Host "`n[1/5] Kéo code & ngữ cảnh mới nhất từ GitHub..." -ForegroundColor Yellow
Push-Location $RepoRoot
try {
    $remotes = @(git remote)
    if ($SkipPull) {
        Write-Host "  - Đã bật -SkipPull, bỏ qua bước git pull." -ForegroundColor DarkGray
    } elseif ($remotes.Count -eq 0) {
        Write-Host "  ! Repo chưa có remote origin, bỏ qua git pull." -ForegroundColor Yellow
    } else {
        $dirty = @(git status --short)
        if ($dirty.Count -gt 0) {
            Write-Host "  ! Máy này đang có $($dirty.Count) file sửa dở chưa commit. Dừng git pull để tránh xung đột!" -ForegroundColor Red
            Write-Host "    Hãy kiểm tra `git status` rồi commit hoặc stash trước khi kéo về."
            exit 1
        }
        git pull --rebase
        if ($LASTEXITCODE -ne 0) { throw "git pull --rebase thất bại." }
        Write-Host "  ✓ Đã cập nhật code mới nhất từ GitHub." -ForegroundColor Green
    }
} finally {
    Pop-Location
}

# 2. Khôi phục bộ nhớ Claude Code
Write-Host "`n[2/5] Nạp bộ nhớ AI (.claude/memory-sync -> Claude Code memory)..." -ForegroundColor Yellow
if (Test-Path $RepoMemorySyncDir) {
    New-Item -ItemType Directory -Path $ClaudeMemoryDir -Force | Out-Null
    & robocopy $RepoMemorySyncDir $ClaudeMemoryDir /MIR /R:2 /W:2 /NFL /NDL /NP | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "Không thể nạp thư mục memory (mã $LASTEXITCODE)."
    }
    $memCount = (Get-ChildItem $ClaudeMemoryDir -File -ErrorAction SilentlyContinue).Count
    Write-Host "  ✓ Đã nạp $memCount file bộ nhớ vào $ClaudeMemoryDir" -ForegroundColor Green
} else {
    Write-Host "  - Chưa có thư mục .claude\memory-sync trong repo (bỏ qua)." -ForegroundColor DarkGray
}

# 3. Đảm bảo junction .agents\skills -> .claude\skills cho Antigravity
Write-Host "`n[3/5] Kiểm tra liên kết skill (.agents\skills -> .claude\skills)..." -ForegroundColor Yellow
$agentsDir = Join-Path $RepoRoot ".agents"
$agentsSkills = Join-Path $agentsDir "skills"
$claudeSkills = Join-Path $RepoRoot ".claude\skills"

if (Test-Path $claudeSkills) {
    if (-not (Test-Path $agentsDir)) {
        New-Item -ItemType Directory -Path $agentsDir -Force | Out-Null
    }
    if (-not (Test-Path $agentsSkills)) {
        New-Item -ItemType Junction -Path $agentsSkills -Target $claudeSkills | Out-Null
        Write-Host "  ✓ Đã tạo junction .agents\skills -> .claude\skills" -ForegroundColor Green
    } else {
        Write-Host "  ✓ Junction .agents\skills đã tồn tại." -ForegroundColor Green
    }
} else {
    Write-Host "  ! Không tìm thấy .claude\skills." -ForegroundColor Yellow
}

# 4. Kiểm tra node_modules
Write-Host "`n[4/5] Kiểm tra thư viện npm (node_modules)..." -ForegroundColor Yellow
$nodeModules = Join-Path $RepoRoot "node_modules"
$pkgLock = Join-Path $RepoRoot "package-lock.json"
$needInstall = -not (Test-Path $nodeModules)
if (-not $needInstall -and (Test-Path $pkgLock)) {
    $lockTime = (Get-Item $pkgLock).LastWriteTimeUtc
    $nmTime = (Get-Item $nodeModules).LastWriteTimeUtc
    if ($lockTime -gt $nmTime) { $needInstall = $true }
}

if ($needInstall) {
    Write-Host "  → Phát hiện thiếu node_modules hoặc package-lock.json mới hơn. Đang chạy npm install..." -ForegroundColor Cyan
    Push-Location $RepoRoot
    try {
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install thất bại." }
        Write-Host "  ✓ Đã cài xong thư viện npm." -ForegroundColor Green
    } finally {
        Pop-Location
    }
} else {
    Write-Host "  ✓ node_modules đã sẵn sàng." -ForegroundColor Green
}

# 5. Kéo tài nguyên riêng tư & lịch sử chat cũ từ Google Drive (khi có -WithCloud)
Write-Host "`n[5/5] Kéo tài nguyên riêng tư & lịch sử chat từ Google Drive..." -ForegroundColor Yellow
if ($WithCloud) {
    $resolvedCloud = Resolve-GoogleDriveSyncDir -Override $CloudDir
    if (-not $resolvedCloud -or -not (Test-Path $resolvedCloud)) {
        Write-Host "  ! Không tìm thấy thư mục đồng bộ Google Drive ($resolvedCloud)." -ForegroundColor Red
        Write-Host "    Hãy đảm bảo Google Drive for Desktop đang chạy, hoặc truyền -CloudDir `"G:\My Drive\jlpt-n3-mondai-sync`"."
        exit 1
    }

    Write-Host "  Thư mục Google Drive nguồn: $resolvedCloud"

    $cloudTaiNguyen = Join-Path $resolvedCloud "tai-nguyen"
    if (Test-Path $cloudTaiNguyen) {
        Invoke-SafeRobocopy -Source $cloudTaiNguyen -Destination (Join-Path $RepoRoot "tai-nguyen")
        Write-Host "  ✓ Đã kéo tai-nguyen/ mới nhất về máy." -ForegroundColor Green
    }

    $cloudSoDo = Join-Path $resolvedCloud "so-do-luong-n3"
    if (Test-Path $cloudSoDo) {
        Invoke-SafeRobocopy -Source $cloudSoDo -Destination (Join-Path $RepoRoot "so-do-luong-n3")
        Write-Host "  ✓ Đã kéo so-do-luong-n3/ về máy." -ForegroundColor Green
    }

    $cloudSessions = Join-Path $resolvedCloud "claude-sessions"
    if (Test-Path $cloudSessions) {
        New-Item -ItemType Directory -Path $ClaudeProjectDir -Force | Out-Null
        & robocopy $cloudSessions $ClaudeProjectDir *.jsonl /XO /R:2 /W:2 /NFL /NDL /NP | Out-Null
        if ($LASTEXITCODE -ge 8) {
            throw "Robocopy gặp lỗi khi kéo lịch sử chat Claude Code (mã $LASTEXITCODE)."
        }
        Write-Host "  ✓ Đã kéo lịch sử chat Claude Code (.jsonl) về máy." -ForegroundColor Green
    }
} else {
    Write-Host "  - Bỏ qua Google Drive (thêm cờ -WithCloud khi cần kéo tai-nguyen/ hoặc lịch sử chat cũ)." -ForegroundColor DarkGray
}

Write-Host "`nHoàn tất sync-down! Mở Antigravity / Claude Code và đọc PHIEN_GAN_NHAT.md để làm tiếp." -ForegroundColor Cyan
