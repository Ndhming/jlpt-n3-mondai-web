# Playbook Hành Động (Actions) Của Claude Code & So Sánh Cơ Chế Tương Tự `/grill-me`

> Tài liệu tra cứu thực chiến cho quy trình làm việc kết hợp **Antigravity** và **Claude Code** trên dự án `jlpt-n3-mondai-web`.
> Cập nhật: 18/12/2026.

---

## Mục lục
1. [Bức tranh tổng thể: "Action" trong Claude Code gồm những gì?](#1-bức-tranh-tổng-thể-action-trong-claude-code-gồm-những-gì)
2. [Bảng ánh xạ nhanh: Antigravity ↔ Claude Code](#2-bảng-ánh-xạ-nhanh-antigravity--claude-code)
3. [Trọng tâm: So sánh các cơ chế tương tự `/grill-me`](#3-trọng-tâm-so-sánh-các-cơ-chế-tương-tự-grill-me)
4. [Danh mục Action cốt lõi của Claude Code theo vòng đời công việc](#4-danh-mục-action-cốt-lõi-của-claude-code-theo-vòng-đời-công-việc)
5. [Phím tắt & tiền tố tăng tốc thực chiến](#5-phím-tắt--tiền-tố-tăng-tốc-thực-chiến)
6. [Kịch bản mẫu (Recipes) cho dự án `jlpt-n3-mondai-web`](#6-kịch-bản-mẫu-recipes-cho-dự-án-jlpt-n3-mondai-web)
7. [Mẫu cài đặt `/grill-me` dùng y hệt trên Claude Code (Copy dùng ngay)](#7-mẫu-cài-đặt-grill-me-dùng-y-hệt-trên-claude-code-copy-dùng-ngay)

---

## 1. Bức tranh tổng thể: "Action" trong Claude Code gồm những gì?

Khi làm việc với Claude Code, các "hành động" không chỉ là lệnh gõ dấu `/` mà chia thành **5 lớp** phối hợp với nhau:

| Lớp | Bản chất | Ví dụ tiêu biểu |
|---|---|---|
| **1. Modes (Chế độ vận hành)** | Kiểm soát mức độ tự động và quyền ghi file của Claude | `Default`, `Auto-Accept Edits`, `Plan Mode` (`Shift+Tab`) |
| **2. Built-in Slash Commands** | Lệnh hệ thống tích hợp sẵn để điều khiển phiên chat & context | `/plan`, `/compact`, `/clear`, `/review`, `/rewind`, `/context`, `/resume` |
| **3. Core Tools (Công cụ lõi)** | Hành động Claude tự gọi ngầm khi thực thi | `Read`, `Edit`, `Write`, `Grep`, `Glob`, `Bash`, `Agent`, `AskUserQuestion`, `EnterPlanMode` |
| **4. Skills & Custom Commands** | Quy trình đóng gói tái sử dụng cho riêng dự án hoặc cá nhân | `.claude/skills/*/SKILL.md`, `.claude/commands/*.md` (vd: `/grill-me`, `n3-mondai-web-dev`) |
| **5. Tự động hóa & Mở rộng** | Chạy tự động theo sự kiện, nối công cụ ngoài, chạy đa tác vụ | `Hooks` (Pre/PostToolUse), `Subagents` (`/agents`), `MCP` (`/mcp`), `claude -p` (headless) |

---

## 2. Bảng ánh xạ nhanh: Antigravity ↔ Claude Code

Nếu bạn đang quen dùng các lệnh `/` trên Antigravity và muốn tìm thứ tương đương khi mở Claude Code:

| Antigravity | Claude Code tương đương | Ghi chú khác biệt chính |
|---|---|---|
| `/grill-me` | **Custom command `/grill-me`** hoặc **`Plan Mode` + yêu cầu hỏi từng câu qua `AskUserQuestion`** hoặc skill **`brainstorming`** | Claude Code **không có sẵn** lệnh `/grill-me` mặc định; cần dùng `Plan Mode` kèm prompt phỏng vấn hoặc tự tạo command (xem mục 3 & 7). |
| `/plan` | `Shift+Tab` vào **Plan Mode** hoặc gõ `/plan` | Cả hai đều khóa thao tác ghi file để khảo sát codebase và chốt kế hoạch trước. |
| `/compact` | `/compact [trọng tâm cần giữ]` | Rất giống nhau; trong Claude Code nên truyền thêm từ khóa trọng tâm (vd: `/compact giữ danh sách file đang sửa và lỗi test`). |
| `/teamwork` / Subagent | `/agents` + `Agent` tool (hoặc Agent Teams nếu bật) | Claude Code tự tách subagent đọc/tìm kiếm để đỡ rác context chính. |
| `/learn` | `/memory` hoặc cập nhật `CLAUDE.md` / `.claude/skills/` | Trong dự án này, quy tắc dài hạn lưu vào `CLAUDE.md`, `AGENTS.md` và `.claude/memory-sync/`. |
| `/boost` | Bật **Extended Thinking** (`Alt+T` / `ultrathink` / cấu hình effort) + `Plan Mode` | Tăng ngân sách suy luận trước khi chốt phương án kiến trúc hoặc debug ca khó. |
| `/schedule` | `Hooks` (theo sự kiện) hoặc cron/Task Scheduler + `claude -p` | Claude Code CLI thiên về tự động hóa theo hook hoặc script dòng lệnh. |
| `/browser` | MCP Playwright / Chrome DevTools hoặc skill `playwright-skill` | Trên dự án này, test trình duyệt chuẩn là `npm run e2e` (Edge CDP). |

---

## 3. Trọng tâm: So sánh các cơ chế tương tự `/grill-me`

### 3.1. Bản chất của `/grill-me` là gì?
`/grill-me` giải quyết một lỗi rất hay gặp của AI: **đoán mò rồi lao vào viết code sai ý**. Cơ chế của nó có **4 trụ cột bắt buộc**:
1. **Tự đọc codebase trước**: Câu nào đọc code là biết thì tuyệt đối không hỏi người dùng.
2. **Hỏi từng câu một (one-by-one)**: Đi dọc từng nhánh của cây quyết định (design tree), câu sau phụ thuộc câu trước.
3. **Luôn kèm đáp án khuyến nghị**: Mỗi câu hỏi đều đưa phương án `(Recommended)` để người dùng chỉ cần gật đầu hoặc đổi hướng nhanh.
4. **Dừng đúng lúc**: Chỉ bắt đầu viết kế hoạch/code khi hai bên đã thống nhất 100% các nhánh mơ hồ.

### 3.2. Bảng so sánh chi tiết các cơ chế trên Claude Code

| Cơ chế / Action | Độ giống `/grill-me` | Tự đọc codebase trước? | Hỏi từng câu 1? | Có UI chọn + `(Recommended)`? | Khi nào nên dùng? | Điểm yếu cần lưu ý |
|---|---|---|---|---|---|---|
| **1. Custom Command `/grill-me`** (`.claude/commands/grill-me.md` hoặc Skill `.claude/skills/grill-me/SKILL.md`) | **98–100%** (Tốt nhất) | Có (nếu ghi rõ trong prompt) | Có | Có (ép dùng `AskUserQuestion`) | Khi muốn trải nghiệm **y hệt Antigravity `/grill-me`** trong mọi phiên Claude Code | Phải tạo 1 file mẫu nhỏ lần đầu (xem mục 7). |
| **2. Skill `superpowers:brainstorming` / `ask-questions-if-underspecified`** | **~90%** | Có | Có | Có | Khi thiết kế tính năng mới từ đầu, cần vừa phỏng vấn vừa chốt tài liệu thiết kế (spec) | `brainstorming` thường đi kèm quy trình hơi dài nếu chỉ cần chốt 3–4 quyết định nhanh. |
| **3. Tool `AskUserQuestion` + Prompt phỏng vấn tay** | **~85%** | Tùy prompt | Có (nếu dặn rõ) | Có (bảng chọn tương tác ngay trong terminal) | Khi chưa cài custom command, cần bật phỏng vấn tức thì trong 1 câu lệnh | Phải gõ nhắc lại quy tắc mỗi lần dùng, dễ quên dặn "hỏi từng câu một". |
| **4. `Plan Mode` (`Shift+Tab` / `/plan`)** | **~60%** | **Rất mạnh** (chỉ đọc, không sửa file) | Không mặc định (hay hỏi gộp 1 danh sách) | Đôi khi | Khi đã khá rõ yêu cầu, muốn Claude đọc kỹ codebase và đề xuất phương án sửa từng file | Hay tự giả định các chi tiết biên (edge cases) nếu không dặn phỏng vấn trước. |
| **5. `CLAUDE.md` + `/memory`** | **Bổ trợ** (không thay thế) | Có | Không | Không | Lưu sẵn quy tắc cố định của dự án để khỏi phải hỏi đi hỏi lại | Không xử lý được các quyết định thiết kế mới của từng tính năng. |
| **6. Claude Web / Desktop (Projects + Thinking)** | **~30%** | Không (trừ khi tải file lên) | Chỉ khi dặn bằng prompt | Không (chỉ là text thường) | Thảo luận ý tưởng tổng quan, viết tài liệu chiến lược ngoài code | Không nhìn thấy codebase thực tế, dễ đề xuất lệch cấu trúc dự án. |

### 3.3. Kết luận chọn nhanh: Cái nào thực sự thay thế được `/grill-me`?
- **Tương đương gần nhất có sẵn trong lõi Claude Code**: **Plan Mode (`Shift+Tab`) kết hợp yêu cầu dùng `AskUserQuestion` hỏi từng câu một**.
- **Tương đương chuẩn 100% về trải nghiệm**: Tự thêm file **`.claude/commands/grill-me.md`** (hoặc skill `.claude/skills/grill-me/SKILL.md`) gọi trực tiếp `AskUserQuestion` — vì nó khóa chặt 4 trụ cột của `/grill-me` và dùng được ngay bằng lệnh `/grill-me` trong cả Claude Code lẫn Antigravity.

### 3.4. Ma trận quyết định: Khi nào dùng `/grill-me`, khi nào KHÔNG cần?

| Tình huống | Nên dùng gì? | Lý do |
|---|---|---|
| Tính năng mới lớn, nhiều nhánh UX/dữ liệu (vd: Đấu Boss, Album Flashcard, Mở khóa bậc thang) | **`/grill-me` → `Plan Mode` → Code** | Tránh làm xong mới phát hiện lệch luồng hoặc sai schema. |
| Sửa giao diện / refactor cấu trúc file đã rõ mục tiêu | **`Plan Mode` (`/plan`)** | Cần khảo sát file ảnh hưởng và đồng bộ `public/`, không cần phỏng vấn dài. |
| Sửa lỗi nhỏ có stack trace / test đỏ rõ ràng | **Chế độ mặc định (Default) + TDD** | Hỏi nhiều chỉ làm chậm; chạy `npm test` thấy đỏ là sửa thẳng. |
| Đổi copy chữ, thay 1 ảnh WebP, chỉnh 2 dòng CSS | **Prompt trực tiếp** | Quá rõ ràng, không có nhánh thiết kế mơ hồ. |

---

## 4. Danh mục Action cốt lõi của Claude Code theo vòng đời công việc

### Giai đoạn 1: Khởi tạo & Nạp ngữ cảnh
| Action / Lệnh | Tác dụng | Lưu ý thực chiến |
|---|---|---|
| `/init` | Quét toàn bộ repo và tạo/gợi ý file `CLAUDE.md` ban đầu | Dự án này đã có sẵn `CLAUDE.md`, **không cần chạy đè**; chỉ dùng khi mở repo mới. |
| `/memory` | Mở nhanh các file bộ nhớ (`CLAUDE.md`, memory cục bộ) để xem/sửa | Kiểm tra xem Claude có đang nhớ nhầm quy tắc cũ không. |
| `@đường-dẫn-file` | Gắn trực tiếp file/thư mục vào câu lệnh hiện tại | Ví dụ: `@PHIEN_GAN_NHAT.md @public/js/pages/boss.js` giúp Claude đọc đúng chỗ ngay, tiết kiệm token tìm kiếm. |
| `/status` & `/doctor` | Kiểm tra model, tài khoản, MCP, quyền thư mục và sức khỏe cài đặt | Chạy `/doctor` ngay khi thấy MCP, git hoặc lệnh shell hành xử lạ. |

### Giai đoạn 2: Khám phá, Phỏng vấn & Lập kế hoạch
| Action / Lệnh | Tác dụng | Lưu ý thực chiến |
|---|---|---|
| `Shift+Tab` → **Plan Mode** | Khóa quyền sửa file/chạy lệnh ghi; chỉ đọc code, phân tích và xuất bản kế hoạch | Bước bắt buộc trước khi đụng nhiều file trong `public/js/` hoặc `firestore.rules`. |
| `/plan [yêu cầu]` | Chuyển thẳng vào Plan Mode kèm mục tiêu | Có thể kết hợp: `/plan Trước khi chốt kế hoạch, hãy hỏi từng câu một qua AskUserQuestion về các nhánh còn mơ hồ`. |
| **Subagent Explore** (tự gọi qua tool `Agent`) | Giao việc đọc diện rộng nhiều file cho tác nhân con | Giúp giữ ngữ cảnh chính sạch sẽ khi quét đồng bộ toàn bộ `public/`. |
| `/grill-me` *(custom)* | Phỏng vấn từng nhánh thiết kế trước khi lập kế hoạch | Xem mục 7 để cài. |

### Giai đoạn 3: Triển khai, Sửa code & Chạy lệnh
| Action / Lệnh | Tác dụng | Lưu ý thực chiến |
|---|---|---|
| **Default Mode** | Claude hỏi xác nhận trước khi sửa file hoặc chạy Bash | An toàn nhất khi làm việc trên nhánh `main` của dự án này. |
| **Auto-Accept Edits** (`Shift+Tab`) | Tự động chấp nhận sửa file, vẫn hỏi khi chạy lệnh shell nguy hiểm | Tiện khi đã duyệt xong Plan và đang để Claude viết code + test theo từng bước. |
| `!lệnh-shell` | Chạy thẳng lệnh terminal (không tốn token LLM, kết quả đưa vào context) | Ví dụ: `!npm test` hoặc `!git status` — nhanh và rẻ hơn bảo AI "hãy chạy git status giúp tôi". |
| `/diff` | Xem nhanh toàn bộ thay đổi chưa commit trong repo | Rà soát trước khi bàn giao hoặc trước khi commit. |
| `/rewind` (hoặc bấm `Esc` 2 lần) | Quay lui lịch sử hội thoại và/hoặc khôi phục code về checkpoint trước đó | Cực hữu ích khi AI đi sai hướng ở 1–2 lượt gần nhất; sạch hơn việc bảo AI "sửa ngược lại đi". |

### Giai đoạn 4: Review, Kiểm thử & Bàn giao
| Action / Lệnh | Tác dụng | Lưu ý thực chiến |
|---|---|---|
| `/review` | Nhờ Claude rà soát diff/PR theo góc nhìn tìm bug, edge case, bảo mật | Nên chạy trước khi Claude commit hộ công việc của các phiên chat khác. |
| `/security-review` | Quét lỗ hổng bảo mật trên phần code vừa đổi | Hữu ích khi đụng `firestore.rules`, xác thực đăng nhập, mật khẩu Admin Sandbox, hoặc render HTML (tránh XSS). |
| Vòng lặp TDD (`npm test`, `npm run e2e`) | Chạy test đỏ → viết code → chạy lại cho xanh | Quy tắc bắt buộc của `jlpt-n3-mondai-web`; luôn chạy lại toàn bộ sau khi sửa `public/`. |

### Giai đoạn 5: Quản lý ngữ cảnh (Context) & Phiên làm việc
| Action / Lệnh | Tác dụng | Lưu ý thực chiến |
|---|---|---|
| `/context` | Xem trực quan ngữ cảnh đang tiêu tốn bao nhiêu % cho file, tool, lịch sử | Khi vượt ~70–80%, chất lượng suy luận bắt đầu giảm → nên `/compact`. |
| `/compact [hướng dẫn]` | Nén lịch sử hội thoại cũ nhưng giữ lại thông tin cốt lõi | Luôn ghi rõ phần cần giữ, vd: `/compact giữ lại thiết kế đã chốt, danh sách file đã sửa và lỗi e2e còn mở`. |
| `/clear` | Xóa sạch lịch sử hội thoại để bắt đầu tác vụ hoàn toàn mới | Dùng ngay khi chuyển từ tính năng A sang tính năng B để tránh "nhiễu" ngữ cảnh cũ. |
| `/resume` (hoặc `claude -c` / `claude --resume`) | Mở lại phiên làm việc cũ (cả lịch sử hội thoại) | Hữu ích khi chuyển máy qua bộ script `sync-up.ps1` / `sync-down.ps1` của dự án. |
| `/rename [tên]` | Đặt tên gợi nhớ cho phiên hiện tại | Đặt theo tính năng (vd: `boss-daily-v2`, `album-flashcard`) để sau này `/resume` tìm ra ngay. |
| `/model` | Đổi model giữa phiên (Opus cho thiết kế/debug khó, Sonnet cho triển khai nhanh) | Dùng Opus lúc `/grill-me` & `/plan`, chuyển Sonnet nếu chỉ chỉnh UI lặp lại. |
| `/cost` | Xem chi phí/lượng token đã dùng trong phiên | Kiểm soát mức tiêu thụ khi chạy phiên dài. |

### Giai đoạn 6: Mở rộng & Tự động hóa
| Action / Lệnh | Tác dụng | Lưu ý thực chiến |
|---|---|---|
| `/agents` | Tạo, xem và quản lý các Subagent chuyên biệt (Reviewer, Tester, Researcher...) | Mỗi subagent có system prompt và giới hạn tool riêng. |
| `/skills` | Liệt kê và kiểm tra các skill đang nạp từ `.claude/skills/` | Dự án này đồng bộ skill giữa `.claude/skills/` và `.agents/skills/` (như `n3-mondai-web-dev`, `boss-sprite-animator`, `viet-nhu-nguoi`). |
| `/hooks` | Thiết lập script tự chạy trước/sau khi Claude dùng tool (PreToolUse / PostToolUse / Stop) | Ví dụ: tự chạy lint/test sau khi sửa file JS, hoặc chặn chỉnh sửa thư mục `_backup/` và `tai-nguyen/`. |
| `/mcp` | Kiểm tra trạng thái kết nối các MCP server | Bật/tắt MCP không dùng để đỡ tốn token định nghĩa tool trong context. |
| `claude -p "prompt"` | Chạy Claude Code dạng không tương tác (headless/script) | Phù hợp cho tác vụ hàng loạt hoặc gọi từ PowerShell script. |

---

## 5. Phím tắt & tiền tố tăng tốc thực chiến

| Phím tắt / Ký hiệu | Chức năng |
|---|---|
| `Shift + Tab` | Xoay vòng chế độ: **Default → Auto-Accept Edits → Plan Mode** |
| `Esc` | Ngắt ngay lượt Claude đang chạy nếu thấy đi sai hướng |
| `Esc` + `Esc` | Mở nhanh menu **Rewind** (quay lại checkpoint trước) |
| `!` ở đầu dòng | Chạy lệnh shell trực tiếp (`!npm test`, `!git status`) |
| `@` trong câu chat | Tự hoàn thành đường dẫn file/thư mục để đính kèm ngữ cảnh |
| `Ctrl + R` | Tìm lại prompt cũ đã gõ trong lịch sử |
| `Ctrl + O` | Bật/tắt chế độ xem chi tiết (verbose) các bước tool và suy luận |
| `Ctrl + L` | Xóa màn hình terminal (không xóa ngữ cảnh hội thoại — khác `/clear`) |

---

## 6. Kịch bản mẫu (Recipes) cho dự án `jlpt-n3-mondai-web`

### Kịch bản A: Thiết kế & làm tính năng mới từ ý tưởng còn mơ hồ
**Mục tiêu:** Đảm bảo đúng thẩm mỹ Chiikawa × One Piece, không phá schema `progress.js`, có test trước.
1. Bật phỏng vấn (trên Antigravity gõ `/grill-me`, trên Claude Code gõ `/grill-me` sau khi cài mẫu mục 7, hoặc dùng prompt bên dưới):
   ```text
   Đọc @CLAUDE.md và @PHIEN_GAN_NHAT.md trước. Tôi muốn thêm tính năng [mô tả ngắn].
   Khoan viết code. Hãy phỏng vấn tôi từng câu một bằng AskUserQuestion để chốt hết các nhánh thiết kế (luồng UI mobile/PC, dữ liệu lưu trong progress/store, ảnh hưởng sw.js).
   Câu nào tự đọc codebase biết được thì tự đọc, không hỏi. Mỗi câu kèm 1 phương án (Recommended).
   ```
2. Sau khi chốt xong mọi nhánh, chuyển sang **Plan Mode (`Shift+Tab`)**:
   ```text
   Lập kế hoạch triển khai chi tiết: liệt kê file cần tạo/sửa, ca test cần viết trước (unit + e2e), và các màn hình cần đồng bộ trong public/.
   ```
3. Duyệt kế hoạch → chuyển về **Default / Auto-Accept** → viết test thấy đỏ → viết code cho xanh → chạy `!npm test` và `!npm run e2e` → cập nhật bảng "Đang sửa dở" trong `PHIEN_GAN_NHAT.md`.

### Kịch bản B: Claude Code review & commit hộ phần việc của Antigravity (Gemini)
Theo quy tắc của `jlpt-n3-mondai-web`, **Claude commit hộ tất cả** (tách commit rõ theo từng đợt việc):
```text
Đọc @PHIEN_GAN_NHAT.md (bảng "Đang sửa dở") và chạy !git status, !git diff --stat.
1. Kiểm tra xem có file nào sửa sót đồng bộ trong public/ hoặc quên tăng cache version trong public/sw.js không.
2. Chạy npm test để xác nhận xanh toàn bộ.
3. Đề xuất kế hoạch chia commit theo từng nhóm công việc (tiêu đề ghi rõ tên chat thực hiện) rồi chờ tôi xác nhận trước khi commit.
```

### Kịch bản C: Dọn context khi phiên dài mà không mất mạch
Khi `/context` báo trên 75%:
```text
/compact Giữ nguyên: (1) các quyết định thiết kế đã chốt, (2) danh sách file đã sửa và phiên bản sw.js hiện tại, (3) danh sách việc còn lại và lỗi test cần xử lý tiếp.
```

### Kịch bản D: Sửa lỗi nhanh (Bugfix — không cần `/grill-me`)
```text
@public/js/pages/kanji.js Lỗi khi bấm thẻ Ghép đôi bị phát giọng đọc.
Không hỏi dài dòng: viết unit/e2e test tái hiện lỗi trước, cho chạy thấy đỏ, sau đó sửa gọn và chạy lại npm test.
```

---

## 7. Mẫu cài đặt `/grill-me` dùng y hệt trên Claude Code (Copy dùng ngay)

Claude Code hỗ trợ tạo lệnh slash command tùy chỉnh ngay trong thư mục `.claude/commands/` (hoặc dạng skill trong `.claude/skills/grill-me/SKILL.md`). Khi bạn muốn dùng lệnh `/grill-me` trên Claude Code giống hệt Antigravity, chỉ cần tạo file theo 1 trong 2 cách dưới đây.

### Cách 1: Tạo Custom Slash Command (gọn nhất)
Tạo file `.claude/commands/grill-me.md` với nội dung:

```markdown
---
description: Phỏng vấn từng câu một để làm rõ mọi nhánh thiết kế trước khi lập kế hoạch hoặc viết code
---

Người dùng yêu cầu bạn phỏng vấn họ về mọi khía cạnh của tác vụ cho đến khi hai bên đạt hiểu biết chung hoàn toàn.

Yêu cầu hiện tại: $ARGUMENTS

## Quy tắc bắt buộc
1. **Tự đọc codebase trước**: Trước khi hỏi, hãy đọc `CLAUDE.md`, `PHIEN_GAN_NHAT.md` và các file liên quan. Câu nào tự đọc code là biết được thì **tự tìm câu trả lời**, tuyệt đối không hỏi người dùng.
2. **Hỏi từng câu một (one-by-one)**: Đi dọc từng nhánh của cây thiết kế (design tree), giải quyết xong nhánh gốc rồi mới sang nhánh phụ thuộc. Không hỏi dồn 4–5 câu trong một lượt.
3. **Dùng công cụ `AskUserQuestion`**: Mỗi câu hỏi phải đưa ra các lựa chọn rõ ràng, đặt phương án tốt nhất lên đầu với tiền tố `(Recommended)` và giải thích ngắn gọn lý do nếu cần.
4. **Ngôn ngữ**: Toàn bộ câu hỏi và tóm tắt dùng **tiếng Việt** tự nhiên, rõ ràng.
5. **Chốt trước khi làm**: Không sửa hay tạo file trong quá trình phỏng vấn. Khi mọi nhánh đã rõ, hãy tóm tắt lại toàn bộ quyết định đã thống nhất và hỏi xác nhận trước khi chuyển sang lập kế hoạch hoặc triển khai.
```

### Cách 2: Tạo dạng Skill dùng chung cho cả Claude Code & Antigravity
Nếu bạn muốn đồng bộ qua cơ chế skill của repo (`.claude/skills/` và `.agents/skills/`), tạo file `.claude/skills/grill-me/SKILL.md` với phần đầu frontmatter `name: grill-me` và nội dung tương tự Cách 1.

**Cách dùng sau khi tạo file:**
- Mở Claude Code trong thư mục dự án, gõ:
  ```text
  /grill-me Thiết kế hệ thống nhiệm vụ ngày mới cho đảo Wano
  ```
- Claude Code sẽ tự đọc `CLAUDE.md` + `PHIEN_GAN_NHAT.md`, rồi hiện bảng trắc nghiệm `AskUserQuestion` từng câu một kèm `(Recommended)` giống hệt `/grill-me` của Antigravity.
