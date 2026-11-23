# JLPT N3 Mondai Web — hướng dẫn cho Claude

Project mới (bắt đầu 20/11/2026), tách riêng khỏi app Luyện Kanji (`C:\Users\tranv\Downloads\kanji-n3-quiz\kanji-n3-quiz`).
Mục tiêu: làm web luyện **文字・語彙 JLPT N3 theo 5 dạng Mondai** từ bộ Excel trong `tai-nguyen/`.
Người dùng nói tiếng Việt — trả lời, bình luận code và chữ trên giao diện bằng tiếng Việt.

## Đọc trước khi làm
1. Skill `n3-mondai-web-dev` (`.claude/skills/n3-mondai-web-dev/SKILL.md`): quy trình và quy tắc làm việc.
2. `PHIEN_GAN_NHAT.md` (khi đã có): nhật ký phiên bản & bàn giao.
3. Bài học từ project cũ: `tham-khao/kanji-quiz/` (README, CHANGELOG, PHIEN_GAN_NHAT, skill cũ, code mẫu).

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

## Skill có sẵn trong project
- `impeccable` — thiết kế / polish / audit giao diện (bên thứ ba; **không chạy file .exe nó tự tải**, chỉ đọc hướng dẫn).
- `ui-ux-pro-max` — tra cứu style, bảng màu, font, UX guideline.
- `n3-mondai-web-dev` — quy trình làm việc của project này.
- `viet-nhu-nguoi` — viết / dịch tiếng Việt tự nhiên (bên thứ ba, MIT, github.com/anhnx000/viet-nhu-nguoi; tải 23/11/2026).
  Dùng khi dịch câu đề hoặc viết chữ giao diện. Script Python của nó cần `python3` (máy này chưa cài).
