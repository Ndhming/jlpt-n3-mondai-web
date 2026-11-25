# Nhật ký phiên bản & bàn giao — JLPT N3 Mondai Web

> Phiên chat sau đọc file này trước tiên. Cuối mỗi phiên: cập nhật "Trạng thái hiện tại", thêm phiên bản mới lên **đầu**
> "Nhật ký phiên bản" (giữ bản cũ), cập nhật "Việc còn mở". Chi tiết: `CHANGELOG.md`, `git log`.

## Trạng thái hiện tại
- **Phiên bản trên web:** **1.6** (25/11/2026: bản dịch tiếng Việt câu đề, 1.272/1.272 câu đã duyệt) — https://jlpt-n3-mondai.web.app (đã deploy; curl: trang + data 200, file riêng tư 404, sw v4; smoke test trên trang thật đạt hết).
- **Kế hoạch nâng cấp 2.0:** `docs/nang-cap-2.0/00-FLOW.md` (thiết kế) + `01-PROMPTS.md` (P1→P6, mỗi prompt = 1 phiên bản). P1 = bản 1.5, P2 = bản 1.6 xong. Tiếp theo: P3 (khung tự viết Kanji, bản 1.7).
- **Firebase:** project `jlpt-n3-mondai` (Spark), tài khoản đăng nhập CLI của người dùng. Web app `1:652244583299:web:be55c200502beacec9acb6`.
  Cấu hình ở `public/js/firebase-config.js`. Rules đã deploy.
- **Git:** nhánh `main`, chưa có remote.
- **Test:** `npm test` 65/65; `npm run e2e` (cần `npm start` ở cửa sổ khác) đạt hết.
- **Dữ liệu:** `npm run data` → phiên bản dữ liệu `f50abee030` (có q.vi cho 1.272 câu); progress bundle schema 1 (`n3mondai-progress`).
- **P2 (bản 1.6) xong, đã deploy:** 25/11/2026 người dùng duyệt đủ 1.272/1.272 câu (sửa 119 câu) → `npm run dich:nhap` + `npm run data` (phiên bản dữ liệu `f50abee030`).

## Nhật ký phiên bản (mới nhất ở trên)

### 1.6.1 (chưa lên web) — 25/11/2026 · Dòng dịch câu nổi bật
- Người dùng: bỏ "VN", ghi "Dịch câu", nổi bật hơn (in đậm, mũi tên). → khung hồng nhạt + nhãn "Dịch câu →" + chữ đậm. sw v5, e2e đạt hết.
- Đánh số 1.6.1 (sửa nhỏ) để giữ 1.7 cho P3 (khung tự viết Kanji) như kế hoạch.

### 1.6 (đã deploy) — 25/11/2026 · P2 phần B: hiển thị bản dịch
- Người dùng: "tiếp tục P2". Làm phần B: dòng 🇻🇳 sau khi trả lời (không ở thi thử), trang Kết quả, Nhật ký "Câu hay sai", công tắc Cài đặt
  (`n3mondai-local.showVi`), `N3App.startSession` xuất ra cho e2e. sw v4. e2e đạt hết (dùng bản dịch giả gắn lúc chạy).
- Ảnh chụp e2e có tên `n3-e2e-vi-<390|1366>-<sang|toi>-<m3|m5|ketqua>.png`.
- Còn thấy: Windows không vẽ cờ 🇻🇳 (hiện chữ "VN"); điện thoại/macOS vẽ cờ bình thường.
- Còn thấy: sau khi trả lời trang tự cuộn xuống phần giải thích → dòng dịch ở trên câu hỏi có thể khuất trên điện thoại (nhất là M5).

### 1.6 (phần A) — 23/11/2026 · P2 phần A: dịch câu đề, chờ người dùng duyệt
- Người dùng yêu cầu tải skill `viet-nhu-nguoi` (đã đọc, chỉ là hướng dẫn + script Python cục bộ) → `.claude/skills/viet-nhu-nguoi/`.
- Claude đã dịch đủ 1.272 câu vào `scripts/dich-cau-de.json` (4 câu có ghiChu: th-de30-q7, th-de31-q3, th-de42-q2, th-de46-q5).
- Công cụ: `npm run dich -- khung|lo [n] [mondai]|ghi <file>|thongke`; `npm run dich:xuat` → `tai-nguyen/duyet-dich.xlsx`
  (không ghi đè nếu đã có file, trừ `-- --ghi-de`); `npm run dich:nhap` đọc lại. `build-data.js` chỉ gắn `q.vi` cho câu `duyet: true`.
- Việc tiếp: phần B (hiện "🇻🇳 …" sau khi trả lời, trang Kết quả / Câu sai / Đánh dấu, công tắc Cài đặt, e2e, ảnh chụp, sw VERSION).
  Người dùng duyệt xong Mondai nào → `npm run dich:nhap` → `npm run data` → deploy.

### 1.5 — 23/11/2026 · P1: furigana nằm trên chữ (đã deploy)
- Người dùng đưa 2 file kế hoạch nâng cấp 2.0 (đã chép vào `docs/nang-cap-2.0/`, FLOW bản mới 1.272 câu), đồng ý kế hoạch P1.
- `readingRuby` căn theo ngoặc của cách đọc; tiêu đề từ luôn có furigana. Câu M1 "Đáp án đúng": ưu tiên căn bằng đáp án
  (đúng chắc chắn), chỉ dùng furigana.json khi không căn được — ngược thứ tự trong prompt nhưng an toàn hơn.
- Còn thấy (có từ bản 1.3, chưa sửa): furigana dài trên từ ngắn làm giãn chữ (vd 東 京 trong ví dụ M3 trên điện thoại).
- Ảnh soát: chạy `node tests/e2e/shot-mobile.js <url> <thư mục> m1-de01,…,m5-de01 --size=390x844|1366x768 [--dark] --flash`.

### 1.4 — 20/11/2026 · Điện thoại: chữ to hơn, furigana sát Hán tự (đã deploy)
- Người dùng: furigana bay cao, muốn chữ to hơn, chỉ trên điện thoại → CSS @media(max-width:600px). Soát bằng tests/e2e/shot-mobile.js.

### 1.3 — 20/11/2026 · Furigana (đã deploy; curl + smoke test trang thật đạt, sw v2)
- Người dùng xác nhận đăng nhập Google + PWA đều chạy; yêu cầu thêm furigana trên kanji.
- Quyết định: tính furigana lúc build (kuromoji) thay vì trên web → nhẹ, chạy offline; ẩn ở từ được hỏi để không lộ đáp án M1/M2.
- `npm run data` giờ cần `npm install` (kuromoji). `npm test` 51/51, smoke test đạt hết (thêm 3 kiểm tra furigana).

### 1.2 — 20/11/2026 · Bước 5 (đã deploy, curl + smoke test trang thật đạt, service worker đăng ký được)
- Người dùng nói "tiếp tục" → làm cả 4 mục theo thứ tự đề xuất: ôn câu sai / đánh dấu → PWA → giọng nữ → biểu đồ.
- Biểu đồ: dùng skill dataviz; cặp xanh lá / hồng trượt kiểm tra CVD ở nền tối → dùng xanh biển / hồng.
- `npm test` 47/47, smoke test đạt hết (thêm kiểm tra 🔖, ôn câu sai, biểu đồ, service worker).

### 1.1 — 20/11/2026 · Font Klee One cho chữ Nhật (đã deploy)
- Người dùng yêu cầu đổi font tiếng Nhật sang Klee One. Thêm hướng dẫn lỗi auth/configuration-not-found (Authentication chưa bật).

### 1.0 — 20/11/2026 · Lưu tiến trình nhiều lớp + Firebase, lên web lần đầu
Sao lưu bản 0.2: `_backup/v0.2-truoc-buoc4-luu-tien-trinh-2026-11-20/`
- Bước 4 của kế hoạch: progress bundle, "Làm tiếp?", chuyển dữ liệu bản mẫu, xuất/nhập gộp, Firebase Google + Firestore.
- Claude Code (auto mode) **bị chặn tạo project Firebase** → người dùng tự chạy `! npx firebase-tools@13 projects:create …`,
  `apps:create`, `apps:sdkconfig`. `firestore:databases:create` lỗi 403 (API chưa bật) → tạo Firestore trên Console.

### 0.2 — 20/11/2026 · Web tĩnh từ file HTML mẫu (không deploy riêng)
### 0.1 — 20/11/2026 · Dữ liệu Excel → JSON + soát kiến thức, đính chính đã duyệt

## Việc còn mở
1. Đăng nhập Google + đồng bộ và PWA: người dùng đã thử, chạy tốt (20/11/2026).
2. Bước 5 đã làm ở bản 1.2. Có thể thêm sau: tải sẵn toàn bộ nét viết KanjiVG cho mọi chữ trong đề (khoảng vài MB) để học offline hoàn toàn.
3. Điểm đảo / thống kê từng câu của bản mẫu cũ không chuyển được (bản mẫu không có id câu) — đã báo người dùng.

## Lưu ý
- `tai-nguyen/` riêng tư (gitignore). Đính chính dữ liệu chỉ ghi vào `scripts/dinh-chinh.js` khi người dùng đồng ý.
- Khoá localStorage cũ `chiikawa-haitrinh-n3-v1`, `n3mondai-tam-v0`: chỉ đọc, không xoá.
- Node 24: `node --test` cần glob `"tests/*.test.js"` (không nhận thư mục).
