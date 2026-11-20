---
name: kanji-quiz-dev
description: Quy trình làm việc trên app Luyện Kanji (kanji-quiz-6b8f4.web.app). Dùng khi sửa, thêm tính năng, kiểm tra, deploy, thêm bộ từ, hoặc bắt đầu/kết thúc một phiên làm việc trong dự án này.
---

# Làm việc trên app Luyện Kanji

App tĩnh (HTML + JS thuần, Tailwind CDN), host trên Firebase Hosting, đồng bộ bằng Firestore.
Người dùng nói tiếng Việt và muốn câu trả lời bằng tiếng Việt.

## Đầu phiên
1. Đọc `PHIEN_GAN_NHAT.md` (nhật ký phiên bản & bàn giao) để biết phiên bản hiện tại, việc còn mở và lưu ý. Đọc `CHANGELOG.md` nếu cần chi tiết.
2. Chạy `git status` và `git log --oneline -5` để biết có thay đổi chưa commit không.
3. Đọc phần đầu `README.md` để nắm cấu trúc thư mục.

## Quy tắc bắt buộc
- **Chỉ sửa file khi người dùng đồng ý.** Thấy lỗi nghi ngờ thì **mô tả trước**, chờ đồng ý rồi mới sửa.
- **Không bao giờ sửa hay xoá** các thư mục trong `_backup/`. Trước thay đổi lớn, tạo bản sao lưu mới
  `_backup/vN-<mô-tả>-<ngày>/` kèm README hướng dẫn quay lại.
- **`Vocab/` là tài liệu riêng tư**: không vào Git, không lên web.
  Chỉ các bộ trong mảng `DECKS` của `scripts/build-decks.js` được công khai; thêm bộ mới phải hỏi người dùng.
- **Mọi thứ trong `public/` đều công khai trên web**, kể cả `public/docs/*.md`. Không để ghi chú riêng hay file nháp ở đây.
- **Không nâng gói Blaze** (phải giữ miễn phí, gói Spark).
- **Claude không deploy được** (auto-mode chặn). Khi cần đưa lên web, nhờ người dùng gõ `! npm run deploy`,
  rồi kiểm tra trang thật (xem phần Kiểm tra).
- **Firebase CLI login** phải chạy trong cửa sổ PowerShell riêng (vì `!` không tương tác được):
  `Start-Process powershell -ArgumentList '-NoExit','-Command','npx firebase-tools@13 login'`.

## Cấu trúc & quy ước code
- `public/js/lib/*.js`: logic thuần, dạng UMD (`root.KanjiX = api; module.exports = api`), không đụng DOM. Có test Node.
  Có `util.js`, `vocab.js` (đọc bảng Excel), `romaji.js`, `srs.js`, `progress-model.js` (schema 2, migrate, merge, fitSize).
- `public/js/ui.js` (KanjiUI), `store.js` (KanjiStore, localStorage), `app.js` (KanjiApp, bộ máy làm bài),
  `stats.js`, `strokes.js`, `cloud-sync.js` (KanjiCloud). Nạp bằng `<script>` thường theo thứ tự trong `index.html`.
- **PWA (`public/sw.js`)**: thêm / đổi tên file JS, thêm bộ từ trong `public/data/`, đổi phiên bản CDN
  (Tailwind, Font Awesome, Google Fonts, Firebase SDK) thì cập nhật `APP_SHELL` / `CDN_PRECACHE` trong `sw.js`.
  File của app lấy từ mạng trước nên không cần đổi `VERSION` mỗi lần deploy; chỉ đổi khi muốn xoá sạch bộ nhớ đệm cũ.
- Chế độ học được khai báo trong `MODES` (app.js). Mỗi chế độ là một danh sách phase, mỗi phase có `type` (`mcq` hoặc `typing`), `prompt` (`kanji`, `meaning` hoặc `audio`), `answer`.
  Thêm chế độ = thêm một mục vào `MODES`.
- Màu dùng biến theme (`rgb(var(--c-p-500))`…). Class Tailwind `slate/indigo/emerald/rose/amber…` được ánh xạ sang biến trong `tailwind-config.js`.
  Phải chạy được với cả 4 theme (washi sáng; sakura, matcha, ai tối).
- Bình luận và văn bản giao diện bằng tiếng Việt. Dữ liệu từ Excel phải qua `escapeHtml` trước khi chèn vào HTML.
  Nút trong danh sách dùng `data-speak` / `data-strokes` thay vì onclick có nội suy chuỗi.

## Dữ liệu tiến trình (cẩn thận khi sửa)
- localStorage `kanji_progress_v2` là bundle schema 2: `decks{}`, `srs{}`, `daily{}`, `sessions{}`, `settings`.
- Khoá cũ `kanji_n3_app_state_v6`, `kanji_session_v1`, `kanji_sync_meta_v1` **chỉ đọc để migrate, không xoá** (để quay lại bản cũ được).
- Firestore `users/{uid}`, trường `data` (chuỗi JSON), tối đa khoảng 900 KB.
- Mọi thay đổi ở `progress-model.js` phải giữ được: gộp **đối xứng**, **idempotent**, đọc được dữ liệu schema 1.
  Thêm test vào `tests/progress-model.test.js`.
- Đổi schema: tăng `SCHEMA`, viết hàm migrate, và **không làm mất dữ liệu** ở client cũ còn mở.

## Lệnh
| Lệnh | Việc |
|---|---|
| `npm start` | Server thử ở http://localhost:3000 (`npx serve public`). Dùng cổng khác cho test tự động, ví dụ `npx serve public -l 3123` chạy nền |
| `npm test` | Test Node cho `public/js/lib` (`tests/*.test.js`) |
| `node tests/e2e/smoke.js http://localhost:3123/` | Smoke test trên Edge headless qua CDP: nạp dữ liệu cũ, làm bài, đổi chế độ, mở các cửa sổ, chụp ảnh vào `%TEMP%` (đổi bằng `E2E_OUT`) |
| `npm run decks` | Tạo lại `public/data/` từ `Vocab/` |
| `! npm run deploy` | Người dùng tự chạy để đưa lên web |

## Kiểm tra trước khi báo xong
1. Chạy `npm test`: tất cả phải đạt.
2. Chạy server nền, rồi `node tests/e2e/smoke.js`. Dòng `--- LOGS ---` phải là `(no errors)`, chỉ chấp nhận 404 `favicon.ico` khi mở trang svg.
   Xem vài ảnh chụp bằng Read.
   Lưu ý: ảnh headless có thể chụp lúc hiệu ứng mở cửa sổ chưa xong (mờ). Kiểm tra bằng trạng thái DOM / `KanjiApp.state` thay vì chỉ nhìn ảnh.
3. Sau khi người dùng deploy, kiểm tra trang thật:
   - `curl` tiêu đề trang và các file `public/data/*.json` (phải trả về 200);
   - file riêng tư (`Vocab/…`, `_backup/…`, `package.json`, `scripts/…`) phải trả về 404;
   - chạy smoke test hoặc kiểm tra state với URL thật, chờ ít nhất 15 giây cho lần tải đầu.
4. Tắt server nền: `Get-NetTCPConnection -LocalPort 3123 -State Listen` rồi `Stop-Process`.

## Cuối phiên
1. Ghi phần thay đổi vào đầu `CHANGELOG.md`, tiêu đề có số phiên bản (ví dụ `## 2.5 — 31/10/2026 — …`): tính năng, sửa lỗi, kiểm tra, việc còn lại.
2. **Cập nhật `PHIEN_GAN_NHAT.md`** (nhật ký phiên bản, KHÔNG xoá bản cũ): thêm mục phiên bản mới lên đầu "Nhật ký phiên bản"
   (số phụ +1 mỗi lần lên web; số chính +1 khi đổi cấu trúc / schema; ghi commit + thư mục sao lưu bản trước, tóm tắt vài dòng),
   cập nhật "Trạng thái hiện tại", "Việc còn mở", "Lưu ý".
3. Commit (thêm dòng `Co-Authored-By` theo hướng dẫn hệ thống). Không push khi chưa được yêu cầu.
4. Nhắc người dùng `! npm run deploy` nếu có thay đổi trong `public/`.
