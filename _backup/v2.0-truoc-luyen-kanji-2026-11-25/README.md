# Sao lưu trước khi thêm trang "✍️ Luyện Kanji" (Tự viết + 2 mini game) — 25/11/2026

Trạng thái: bản 2.0 đã deploy (commit e1b745b). Lưu ý `public/css/app.css` ở đây có kèm thay đổi CHƯA commit của một chat khác
(header z-index:6, .toast trên điện thoại) — đúng như bản đang chạy trên web.

Quay lại: chép các file trong thư mục này đè lên `public/` tương ứng, xoá `public/js/kanji.js`, `public/js/lib/games.js`, `public/css/kanji.css`,
rồi `npm test`, `npm run e2e`, deploy. Hoặc `git checkout e1b745b -- public/` (khi đó mất thay đổi chưa commit của app.css).
