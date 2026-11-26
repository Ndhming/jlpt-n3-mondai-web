# Sao lưu trước bản 2.4 (Album Flashcard) — 26/11/2026

Bản sao `public/` của bản **2.3.1** (sw v14, progress schema 2), chụp trước khi làm Album Flashcard.

Quay lại bản này:
1. Xoá thư mục `public/` hiện tại (hoặc đổi tên), chép `public/` trong thư mục này về gốc project.
2. Tăng `VERSION` trong `public/sw.js` (ví dụ `v14b`) để điện thoại tải lại file.
3. Lưu ý: máy nào đã chạy bản 2.4 thì dữ liệu đã là **schema 3** → bản 2.3.1 sẽ chỉ đọc
   (báo "Dữ liệu tiến trình schema 3 mới hơn ứng dụng"), không ghi đè, không mất album.
