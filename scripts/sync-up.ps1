<#
.SYNOPSIS
    Đóng gói & đồng bộ ngữ cảnh AI + tài nguyên từ máy hiện tại lên Git / Google Drive trước khi chuyển sang laptop kia.
.EXAMPLE
    .\scripts\sync-up.ps1
    .\scripts\sync-up.ps1 -WithCloud
    .\scripts\sync-up.ps1 -WithCloud -Push
    .\scripts\sync-up.ps1 -WithCloud -CloudDir "G:\Drive của tôi\jlpt-n3-mondai-sync"
#>
[CmdletBinding()]
param(
    [switch]$Push,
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

Write-Host "=== ĐỒNG BỘ LÊN (SYNC UP) — JLPT N3 Mondai Web ===" -ForegroundColor Cyan
Write-Host "Thư mục dự án: $RepoRoot"

# 1. Đồng bộ bộ nhớ Claude Code vào repo (.claude/memory-sync)
Write-Host "`n[1/3] Đồng bộ bộ nhớ AI (Claude Code memory -> .claude/memory-sync)..." -ForegroundColor Yellow
if (Test-Path $ClaudeMemoryDir) {
    New-Item -ItemType Directory -Path $RepoMemorySyncDir -Force | Out-Null
    & robocopy $ClaudeMemoryDir $RepoMemorySyncDir /MIR /R:2 /W:2 /NFL /NDL /NP | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "Không thể đồng bộ thư mục memory (mã $LASTEXITCODE)."
    }
    $memCount = (Get-ChildItem $RepoMemorySyncDir -File -ErrorAction SilentlyContinue).Count
    Write-Host "  ✓ Đã cập nhật $memCount file bộ nhớ vào .claude\memory-sync" -ForegroundColor Green
} else {
    Write-Host "  - Không tìm thấy $ClaudeMemoryDir (bỏ qua)." -ForegroundColor DarkGray
}

# 2. Đồng bộ dữ liệu riêng tư/nặng & lịch sử chat cũ lên Google Drive (khi có -WithCloud)
Write-Host "`n[2/3] Đồng bộ tài nguyên riêng tư & lịch sử chat lên Google Drive..." -ForegroundColor Yellow
if ($WithCloud) {
    $resolvedCloud = Resolve-GoogleDriveSyncDir -Override $CloudDir
    if (-not $resolvedCloud) {
        Write-Host "  ! Không tự tìm thấy Google Drive for Desktop trên máy." -ForegroundColor Red
        Write-Host "    Hãy cài Google Drive for Desktop hoặc đặt biến môi trường N3_CLOUD_SYNC_DIR,"
        Write-Host "    hoặc chạy lại với: .\scripts\sync-up.ps1 -WithCloud -CloudDir `"G:\My Drive\jlpt-n3-mondai-sync`""
        exit 1
    }

    Write-Host "  Thư mục Google Drive đích: $resolvedCloud"
    New-Item -ItemType Directory -Path $resolvedCloud -Force | Out-Null

    $taiNguyen = Join-Path $RepoRoot "tai-nguyen"
    if (Test-Path $taiNguyen) {
        Invoke-SafeRobocopy -Source $taiNguyen -Destination (Join-Path $resolvedCloud "tai-nguyen")
        Write-Host "  ✓ Đã đồng bộ tai-nguyen/ lên Google Drive (chỉ chép file mới/đổi)." -ForegroundColor Green
    }

    $soDo = Join-Path $RepoRoot "so-do-luong-n3"
    if (Test-Path $soDo) {
        Invoke-SafeRobocopy -Source $soDo -Destination (Join-Path $resolvedCloud "so-do-luong-n3")
        Write-Host "  ✓ Đã đồng bộ so-do-luong-n3/ lên Google Drive." -ForegroundColor Green
    }

    if (Test-Path $ClaudeProjectDir) {
        $sessionsDest = Join-Path $resolvedCloud "claude-sessions"
        New-Item -ItemType Directory -Path $sessionsDest -Force | Out-Null
        & robocopy $ClaudeProjectDir $sessionsDest *.jsonl /XO /R:2 /W:2 /NFL /NDL /NP | Out-Null
        if ($LASTEXITCODE -ge 8) {
            throw "Robocopy gặp lỗi khi sao lưu lịch sử chat Claude Code (mã $LASTEXITCODE)."
        }
        $sessCount = (Get-ChildItem $sessionsDest -Filter "*.jsonl" -File -ErrorAction SilentlyContinue).Count
        Write-Host "  ✓ Đã sao lưu $sessCount phiên chat Claude Code (.jsonl) lên Google Drive." -ForegroundColor Green
    }
} else {
    Write-Host "  - Bỏ qua Google Drive (thêm cờ -WithCloud nếu bạn vừa cập nhật tai-nguyen/ hoặc muốn sao lưu chat cũ)." -ForegroundColor DarkGray
}

# 3. Kiểm tra Git & nhắc commit / push
Write-Host "`n[3/3] Kiểm tra trạng thái Git..." -ForegroundColor Yellow
Push-Location $RepoRoot
try {
    $remotes = @(git remote)
    $dirty = @(git status --short)

    if ($dirty.Count -gt 0) {
        Write-Host "  ! Hiện còn $($dirty.Count) file đang thay đổi / chưa commit:" -ForegroundColor Yellow
        $dirty | Select-Object -First 15 | ForEach-Object { Write-Host "    $_" }
        if ($dirty.Count -gt 15) {
            Write-Host "    ... và $($dirty.Count - 15) file khác."
        }
        Write-Host "  → Nhớ cập nhật PHIEN_GAN_NHAT.md rồi commit (hoặc nhờ Claude commit hộ) trước khi đẩy lên GitHub." -ForegroundColor Cyan
    } else {
        Write-Host "  ✓ Working tree sạch, không còn file sửa dở." -ForegroundColor Green
    }

    if ($remotes.Count -eq 0) {
        Write-Host "  ! Repo chưa gắn GitHub remote (origin). Xem mục A trong docs\DONG_BO_2_MAY.md để tạo repo private." -ForegroundColor Yellow
    } elseif ($Push) {
        if ($dirty.Count -gt 0) {
            Write-Host "  ! Bỏ qua git push vì vẫn còn file chưa commit. Commit xong hãy chạy lại với -Push." -ForegroundColor Yellow
        } else {
            Write-Host "  → Đang chạy git push..." -ForegroundColor Cyan
            git push
            if ($LASTEXITCODE -ne 0) { throw "git push thất bại." }
            Write-Host "  ✓ Đã đẩy code & trí nhớ AI lên GitHub thành công!" -ForegroundColor Green
        }
    } else {
        Write-Host "  - Chưa push (chạy lại kèm cờ -Push sau khi commit xong)." -ForegroundColor DarkGray
    }
} finally {
    Pop-Location
}

Write-Host "`nHoàn tất sync-up!" -ForegroundColor Cyan
