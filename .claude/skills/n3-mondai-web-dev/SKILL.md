---
name: n3-mondai-web-dev
description: Quy trình làm web luyện JLPT N3 文字語彙 Mondai 1–5 (C:\jlpt-n3-mondai-web). Dùng khi bắt đầu/kết thúc phiên, sửa giao diện, thêm tính năng, chuyển dữ liệu Excel sang web, kiểm tra hoặc deploy.
---

# Làm việc trên web JLPT N3 Mondai

Kế thừa quy trình đã chạy tốt ở app Luyện Kanji (xem `tham-khao/kanji-quiz/skill-kanji-quiz-dev/SKILL.md`).
Người dùng nói tiếng Việt và muốn câu trả lời bằng tiếng Việt.

## Đầu phiên
1. Đọc `CLAUDE.md`, rồi `PHIEN_GAN_NHAT.md` (nếu có) để biết phiên bản, việc còn mở.
2. `git status`, `git log --oneline -5`.
3. Cần chi tiết kỹ thuật cũ (Firebase, PWA, SRS, test e2e) → xem `tham-khao/kanji-quiz/`.

## Quy tắc bắt buộc (mang từ project cũ)
- **Chỉ sửa file khi người dùng đồng ý.** Thấy lỗi nghi ngờ thì mô tả trước, chờ đồng ý rồi mới sửa.
- **Nhiều chat / AI cùng làm (Claude, Gemini…)**: mỗi chat sửa phần nào thì ghi lại trong `PHIEN_GAN_NHAT.md`
  (mục phiên bản đang làm hoặc "Đang sửa dở"): tên chat (vd "Claude Opus 5.5", "Gemini 4 Neon"), ngày, file / phần đã sửa, trạng thái
  (đang làm / xong / đã commit). Đầu phiên thấy `git status` có thay đổi lạ trong `public/` → **không tự bỏ**; xem bảng "Đang sửa dở".
- **Claude commit hộ tất cả** (người dùng quyết định 25/11/2026): việc của chat khác (Gemini…) do **Claude commit**, kể cả khi đã lên web.
  - Phần chat khác đã báo **xong** trong `PHIEN_GAN_NHAT.md` → Claude chạy `npm test` (+ e2e nếu đụng `public/`), rồi commit **riêng**,
    tiêu đề ghi rõ tên chat, vd `2.1.1 (Gemini 4 Neon): …`, thân commit liệt kê file; đổi trạng thái dòng đó thành "đã commit (Claude commit hộ)".
  - Phần đang **đang làm** / không có dòng nào trong bảng → hỏi người dùng trước khi commit.
  - Việc của Claude vẫn commit riêng (`git add <file>` cụ thể, không `git add -A`), để mỗi commit chỉ chứa việc của một chat.
  - Test lỗi sau khi gộp → báo người dùng, không tự sửa việc của chat khác.
- **Sao lưu trước thay đổi lớn**: `_backup/vN-<mô-tả>-<ngày>/` kèm README cách quay lại. Không sửa / xoá `_backup/`.
- **`tai-nguyen/` riêng tư**: không vào Git (đã gitignore), không lên web. Chỉ dữ liệu đã chọn được build sang `public/data/`.
- **Mọi thứ trong `public/` đều công khai.** Không để ghi chú riêng / file nháp ở đây.
- Hosting miễn phí (Firebase Spark nếu dùng Firebase) — **không nâng gói trả phí**.
- **Claude không tự deploy**: nhờ người dùng gõ `! npm run deploy`, sau đó kiểm tra trang thật.
- Firebase CLI login chạy trong cửa sổ PowerShell riêng:
  `Start-Process powershell -ArgumentList '-NoExit','-Command','npx firebase-tools@13 login'`.
- Sửa file .xlsx: không dùng `ZipFile` của .NET (thư viện xlsx đọc lỗi "Bad compressed size"); dùng `XLSX.CFB`.

## Quy ước code (khuyến nghị, giống app cũ)
- Web tĩnh HTML + JS thuần, không cần build; logic thuần để ở `public/js/lib/*.js` dạng UMD, có test Node (`node --test`).
- Dữ liệu Excel → JSON bằng script `scripts/` (mẫu: `tham-khao/kanji-quiz/code-mau/build-decks.js`, đọc bằng gói `xlsx@0.18.5`).
- Dữ liệu từ Excel phải `escapeHtml` trước khi chèn vào HTML. Nút trong danh sách dùng `data-*` thay vì onclick nội suy chuỗi.
- Màu dùng biến theme CSS (mẫu: `code-mau/app.css`, `code-mau/tailwind-config.js`); kiểm tra cả theme sáng lẫn tối.
- PWA (nếu làm): danh sách tải sẵn trong `sw.js` phải khớp file / CDN đang dùng (mẫu: `code-mau/sw.js`).
- Giao diện: dùng skill `impeccable` / `ui-ux-pro-max`; tham chiếu phong cách từ `tai-nguyen/mau-html/chiikawa-hai-trinh-n3-v3.html`.

## Kiểm tra trước khi báo xong
1. `npm test` đạt hết.
2. Chạy server nền (`npx serve public -l 3123`), chạy smoke test trên Edge headless (mẫu: `code-mau/e2e/smoke.js`):
   không lỗi JS; xem vài ảnh chụp. Ảnh headless có thể chụp lúc hiệu ứng chưa xong → kiểm tra bằng trạng thái DOM.
3. Sau deploy: `curl` trang và `public/data/*.json` (200); file riêng tư (`tai-nguyen/…`, `_backup/…`, `package.json`, `scripts/…`) phải 404.
4. Tắt server nền: `Get-NetTCPConnection -LocalPort 3123 -State Listen` rồi `Stop-Process`.

## Cuối phiên
1. Ghi `CHANGELOG.md` (mục mới lên đầu, có số phiên bản và ngày).
2. Cập nhật `PHIEN_GAN_NHAT.md` (không xoá bản cũ): phiên bản mới lên đầu, trạng thái, việc còn mở, lưu ý.
   Số phụ +1 mỗi lần lên web; số chính +1 khi đổi cấu trúc / định dạng dữ liệu.
3. Commit (kèm dòng Co-Authored-By). Không push khi chưa được yêu cầu.
4. Có thay đổi trong `public/` → nhắc người dùng `! npm run deploy`.
