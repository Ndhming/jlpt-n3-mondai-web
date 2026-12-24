# JLPT N3 Mondai Web — hướng dẫn cho Claude

Project mới (bắt đầu 20/11/2026), tách riêng khỏi app Luyện Kanji (`C:\Users\tranv\Downloads\kanji-n3-quiz\kanji-n3-quiz`).
Mục tiêu: làm web luyện **文字・語彙 JLPT N3 theo 5 dạng Mondai** từ bộ Excel trong `tai-nguyen/`.
Người dùng nói tiếng Việt — trả lời, bình luận code và chữ trên giao diện bằng tiếng Việt.

## Đọc trước khi làm
1. Skill `n3-mondai-web-dev` (`.claude/skills/n3-mondai-web-dev/SKILL.md`): quy trình và quy tắc làm việc.
2. `PHIEN_GAN_NHAT.md` (khi đã có): nhật ký phiên bản & bàn giao.
3. Bài học từ project cũ: `tham-khao/kanji-quiz/` (README, CHANGELOG, PHIEN_GAN_NHAT, skill cũ, code mẫu).

## Quy tắc test (bắt buộc)
**Test trước, code sau**: viết test cho hành vi cần làm → chạy, thấy đỏ (fail đúng lý do) → mới viết code → chạy lại cho xanh
→ chạy toàn bộ `npm test` (+ `npm run e2e` nếu đụng `public/`). Test đỏ thì sửa code, không sửa test cho khớp.
Chi tiết trong skill `n3-mondai-web-dev`, mục "Test trước, code sau".

## Quy tắc đồng bộ hàng loạt (bắt buộc)
Khi thay đổi icon, nhãn, thành phần giao diện hoặc quy ước dùng chung, **phải quét toàn bộ dự án** (`public/index.html`, `public/js/**/*.js`, `public/css/*.css`, `public/sw.js`) và cập nhật đồng bộ ở **mọi màn hình liên quan** (Trang chủ, Làm bài, Kết quả, Hộp thoại làm tiếp, Lộ trình, Luyện tập, Kanji, Flashcard, Pomodoro, Nhật ký, Cài đặt) để tránh thiếu sót.
- **Tính năng mới phải ở Admin trước:** mọi tính năng mới đẩy lên chỉ hiện ở **Admin** để người dùng test, user thường không thấy (mục, nút, popup mời, chấm báo). Bọc bằng `Store.canPreview()`. Chỉ mở cho mọi người khi người dùng nói rõ. Đang ở giai đoạn này: **Widget iPhone**, **Nhắc học (Web Push)**.
- **Đồng bộ Thông báo (Web Push):** Khi thêm/bớt/sửa **Nhân vật Băng Mũ Rơm** (danh sách, giọng thoại) hoặc **Đấu Boss** (tên Boss, lịch T2→CN, khung giờ vàng, điều kiện mở khóa) → bắt buộc cập nhật đồng bộ trong `docs/kich-ban-thong-bao.xlsx` (và cấu hình/thoại Web Push khi đã triển khai).

## Chủ đề & Thẩm mỹ dự án: Chiikawa × One Piece (bắt buộc)
Đây là dự án gắn liền với **cả 2 yếu tố Chiikawa và One Piece** — luôn ghi nhớ khi **viết prompt gen nhân vật / VFX / bối cảnh, làm theme hoặc thiết kế UI**:
- **Chiikawa (phong cách Nagano):** nhân vật dạng thú bông tròn mũm mĩm (~1.5 đầu, tai tròn nhỏ, tay chân ngắn, mắt tròn đen lấp lánh, miệng `:3` / `ω`, má hồng gạch chéo) cosplay thành nhân vật One Piece; nét viền mực nâu đậm vẽ tay mềm, màu nước/chì màu pastel ấm (không vẽ chibi người bình thường).
- **One Piece:** giữ đúng trang phục, đạo cụ, cốt truyện/giai đoạn (vd Luffy Stage 1 trước Timeskip chưa có Haki), hải trình các đảo, tàu Sunny, Berry, trái ác quỷ, băng Mũ Rơm, Boss & NPC.
- **Theme & UI:** ấm áp, gần gũi, thẻ bo tròn viền nâu mềm, đồng bộ cả Theme Sáng và Theme Tối.

## Tài nguyên
- `tai-nguyen/mondai-xlsx/` — 6 file Excel:
  - `Mondai 1..5 (…).xlsx`: mỗi file 2 sheet
    - **Từ vựng**: `STT, Hán tự/Từ vựng, Phiên âm (Hiragana), Âm Hán Việt, Nghĩa tiếng Việt, …, Ghi chú (Năm/Từ loại)`
      (Mondai 3 & 5 có thêm `Ví dụ (Tiếng Nhật)`, `Dịch ví dụ`; Mondai 4 có `Từ đồng nghĩa tương đương (≒)`, `Nghĩa từ đồng nghĩa`).
    - **Câu hỏi**: `STT, Bộ đề, Câu hỏi, Từ được hỏi, Đáp án 1..4, Đáp án đúng (1–4)`.
  - `JLPT_N3_Mondai_Bai_Tap_Tong_Hop.xlsx`: 490 câu luyện tập (đề 01–53), 1 sheet dashboard + 5 sheet theo Mondai
    (2 dòng đầu mỗi sheet là tiêu đề/hướng dẫn, header thật ở dưới).
- `tai-nguyen/mau-html/chiikawa-hai-trinh-n3-v3.html` — file HTML mẫu (bản "đẳng cấp") người dùng muốn dựa theo về giao diện / trải nghiệm.
- `tai-nguyen/` là **tài liệu gốc riêng tư**: không sửa tay, không đưa thẳng lên web. Dữ liệu cho web tạo bằng script vào `public/data/`.
- **Kho ảnh Google Drive `AI Gen (Onepiece APP)`** (`https://drive.google.com/drive/folders/1yQzkRsYruDQgQ8roZuICrC5-9TGYzxQd`, luôn scan trước khi hỏi/gen ảnh mới):
  - `Nhân vật/` (`1vJ5vOKK0XJ5nU5uVLT6-Y-luOl7Qlkld`): `01. Mũ rơm Crew/`, `02. Boss/`, `03. NPC Hỗ trợ/` (chứa `NPC Booster/` & `Spirite Booster/` `1QqdZbrBjXOfii07_ggW55VdpKsOWq1DO`).
  - `Nhà hàng Sanji/` (`1VC4pYD3XQ8-Sj-imy2XayrhBT4it4xNv`).
  - `Item/` (`1MwG-fJFZ3uIXFFqfM8q__dIo-vtwABtk`): `Các hòn đảo/`, `Các nút/`, `Process Cây/`, `Streak học/`, `Thuyền + Nền/`, `Trái ác quỷ/`, `Lưu trữ/`.
  - `Battle/` (`1qn0Y8efmn41dPfRjhHrgSaX9PbTPlgYi`): `01. Animation/`, `02. Battle Stage/`, `Processed/`.
  - Ngoài kho tổng: `Font chữ/` (`1UqTPyoK4bYdVIu7XgSLTZJKxzxSEUkoo` — bộ font Linotte). Chi tiết ID từng thư mục con xem `PHIEN_GAN_NHAT.md`.

## Skill có sẵn trong project
- `impeccable` — thiết kế / polish / audit giao diện (bên thứ ba; **không chạy file .exe nó tự tải**, chỉ đọc hướng dẫn).
- `ui-ux-pro-max` — tra cứu style, bảng màu, font, UX guideline.
- `n3-mondai-web-dev` — quy trình làm việc của project này.
- `viet-nhu-nguoi` — viết / dịch tiếng Việt tự nhiên (bên thứ ba, MIT, github.com/anhnx000/viet-nhu-nguoi; tải 23/11/2026).
  Dùng khi dịch câu đề hoặc viết chữ giao diện. Script Python của nó cần `python3` (máy này chưa cài).
- `archify` — vẽ sơ đồ kiến trúc / luồng / ERD… thành HTML tương tác (bên thứ ba, Apache-2.0,
  github.com/tt-a1i/archify @62f3a99; tải 25/11/2026). Cần Node ≥18. Tắt kiểm tra bản mới: `ARCHIFY_UPDATE_CHECK_DISABLED=1`.
  Lưu ý: mặc định nó **tự làm trang explainer** cho câu trả lời phức tạp — muốn chỉ làm khi được yêu cầu thì thêm dòng `[archify explainer: on-demand]`.
- `floorplan` — vẽ bản đồ codebase (thư mục, module, route) ra `floorplan/index.html` (bên thứ ba, MIT,
  github.com/haydenschmitty/floorplan @94f81b4; tải 25/11/2026). Có form đăng ký email waitlist (chỉ gửi khi bấm) — tắt bằng `FLOORPLAN_NO_PROMPTS=1`.
- `playwright-skill` — tự động hoá trình duyệt / chụp ảnh / test giao diện bằng Playwright (bên thứ ba, MIT, tác giả lackeyjb, v5.0.0;
  tải 25/11/2026). Cần Node ≥20; `node_modules/` của nó đã gitignore. E2E chính của project vẫn là `npm run e2e` (Edge headless).
