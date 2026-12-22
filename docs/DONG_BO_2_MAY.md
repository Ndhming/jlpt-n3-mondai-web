# Hướng dẫn đồng bộ dự án & ngữ cảnh AI giữa 2 laptop Windows

Tài liệu này mô tả quy trình làm việc song song trên **2 máy Windows** (cùng đặt dự án tại `C:\jlpt-n3-mondai-web`) sao cho cả **Antigravity** và **Claude Code** luôn nắm đầy đủ mã nguồn, quy tắc, bộ nhớ và tài nguyên dự án.

---

## 1. Kiến trúc đồng bộ 2 lớp

| Lớp | Kênh | Nội dung |
|---|---|---|
| **Lớp 1 — Code & Trí nhớ AI** | **GitHub Private Repo** | Toàn bộ code (`public/`, `tests/`, `scripts/`, `docs/`; bản cũ lấy từ lịch sử git, không tạo thư mục `_backup` nữa), quy tắc (`CLAUDE.md`, `AGENTS.md`, `PHIEN_GAN_NHAT.md`), 7 skill dự án (`.claude/skills/`), và bản sao bộ nhớ Claude Code (`.claude/memory-sync/`). |
| **Lớp 2 — Tài nguyên riêng tư & Chat cũ** | **Google Drive** (thư mục `jlpt-n3-mondai-sync`) | Thư mục `tai-nguyen/` (~366 MB, bị `.gitignore` loại trừ), `so-do-luong-n3/`, và các file lịch sử phiên chat Claude Code (`*.jsonl`). |

> **Lưu ý về Antigravity:** Không đồng bộ trực tiếp database hội thoại `~/.gemini/antigravity/conversation_summaries.db` qua Google Drive vì SQLite đang mở trên 2 máy dễ bị hỏng file. Thay vào đó, mỗi phiên mới trên máy kia sẽ đọc `AGENTS.md` + `CLAUDE.md` + `PHIEN_GAN_NHAT.md` + `.agents/skills/` là nắm trọn toàn bộ bối cảnh dự án.

---

## 2. Thiết lập lần đầu trên Máy 1 (máy hiện tại)

### Bước 1: Chạy `sync-up` để gom bộ nhớ AI vào repo
```powershell
cd C:\jlpt-n3-mondai-web
.\scripts\sync-up.ps1
```
Lệnh này sẽ chép `MEMORY.md` và `firebase-n3-mondai.md` vào `.claude/memory-sync/`.

### Bước 2: Commit bản hiện tại & tạo GitHub Private Repo
> Theo quy tắc dự án, bạn có thể nhờ Claude commit toàn bộ phần đang sửa dở trước, hoặc tự commit khi đã sẵn sàng.

Sau khi đã commit sạch trên nhánh `main`, tạo repo **private** trên GitHub bằng `gh` (tài khoản `Ndhming` đã đăng nhập sẵn):
```powershell
gh repo create jlpt-n3-mondai-web --private --source=. --remote=origin --push
```

### Bước 3: Đồng bộ `tai-nguyen/` & lịch sử chat cũ lên Google Drive
1. Cài **Google Drive for Desktop** (nếu chưa cài) và đăng nhập tài khoản Google của bạn (thường gắn thành ổ `G:\My Drive` hoặc `G:\Drive của tôi`).
2. Chạy:
```powershell
.\scripts\sync-up.ps1 -WithCloud
```
*(Nếu ổ Google Drive ở đường dẫn khác, truyền thêm `-CloudDir "D:\GoogleDrive\jlpt-n3-mondai-sync"` hoặc đặt biến môi trường `N3_CLOUD_SYNC_DIR`.)*

---

## 3. Cài đặt lần đầu trên Máy 2 (laptop mới)

1. **Cài phần mềm nền:**
   - [Git for Windows](https://git-scm.com/)
   - [Node.js LTS](https://nodejs.org/)
   - [GitHub CLI (`gh`)](https://cli.github.com/) → chạy `gh auth login` (đăng nhập `Ndhming`)
   - Firebase CLI (nếu deploy từ máy 2): `npm i -g firebase-tools` → chạy `firebase login`
   - **Google Drive for Desktop** (đăng nhập cùng tài khoản Google)
   - **Antigravity** và **Claude Code**
2. **Clone dự án vào đúng đường dẫn `C:\jlpt-n3-mondai-web`:**
   ```powershell
   gh repo clone Ndhming/jlpt-n3-mondai-web C:\jlpt-n3-mondai-web
   cd C:\jlpt-n3-mondai-web
   ```
3. **Chạy `sync-down` lần đầu để nạp đủ bộ nhớ AI, tạo junction skill, cài `npm` và kéo `tai-nguyen/`:**
   ```powershell
   .\scripts\sync-down.ps1 -WithCloud
   ```
4. **Kiểm tra nhanh máy 2 chạy ổn:**
   ```powershell
   npm test
   ```

---

## 4. Quy trình đồng bộ hàng ngày (2 lệnh)

### Khi kết thúc làm việc ở Máy A:
1. Cập nhật bảng bàn giao trong `PHIEN_GAN_NHAT.md` và commit (hoặc nhờ Claude commit hộ).
2. Chạy:
   ```powershell
   # Bình thường (chỉ code + trí nhớ AI):
   .\scripts\sync-up.ps1 -Push

   # Nếu hôm đó có thêm/sửa file trong tai-nguyen/ hoặc muốn sao lưu chat Claude Code mới:
   .\scripts\sync-up.ps1 -WithCloud -Push
   ```

### Khi bắt đầu làm việc ở Máy B:
```powershell
# Bình thường:
.\scripts\sync-down.ps1

# Nếu bên Máy A vừa đẩy thêm tài nguyên / chat lên Google Drive:
.\scripts\sync-down.ps1 -WithCloud
```
Sau đó mở Antigravity / Claude Code tại `C:\jlpt-n3-mondai-web` — AI sẽ tự đọc `AGENTS.md`, `CLAUDE.md`, `PHIEN_GAN_NHAT.md` và `memory/` để tiếp tục liền mạch.

---

## 5. Tuỳ chỉnh & xử lý sự cố thường gặp

- **Đặt cố định thư mục Google Drive (nếu script không tự nhận ổ `G:\`):**
  ```powershell
  [Environment]::SetEnvironmentVariable("N3_CLOUD_SYNC_DIR", "G:\Drive của tôi\jlpt-n3-mondai-sync", "User")
  ```
  (Mở lại cửa sổ PowerShell mới để nhận biến.)
- **Nếu lỡ quên push ở Máy A mà đã mở Máy B sửa tiếp:**
  `sync-down.ps1` sẽ tự dừng khi thấy máy đang có file sửa dở để không ghi đè mất code. Hãy commit hoặc `git stash` ở máy hiện tại, kéo code về (`git pull --rebase`), giải quyết xung đột (nếu có) rồi làm tiếp.
- **Nếu Antigravity trên Máy 2 không hiện skill dự án:**
  Chạy lại `.\scripts\sync-down.ps1 -SkipPull` — script sẽ tự kiểm tra và tạo lại junction `.agents\skills` → `.claude\skills`.
