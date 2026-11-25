# Sao lưu trước bản 2.0 (P4: đăng nhập bắt buộc, wizard, schema 2) — 25/11/2026

Bản sao toàn bộ `public/` ở bản 1.7.1 (commit c0077a9, đang chạy trên web).

Quay lại: `git checkout c0077a9 -- public` (hoặc chép thư mục `public/` này đè lên `public/` của project), rồi `npm test` và deploy.
Lưu ý: nếu bản 2.0 đã lên web và người dùng đã đồng bộ, dữ liệu trên đám mây là schema 2 → bản 1.7.1 sẽ chỉ đọc (không ghi đè).
Muốn quay lại hẳn thì cần thêm bước chuyển dữ liệu ngược (chưa có).
