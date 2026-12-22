# Quy tắc dự án JLPT N3 Mondai Web

Mọi phiên làm việc với Antigravity / AI agent trong dự án này **bắt buộc đọc và tuân thủ đầy đủ** nguồn quy tắc chính:
- `CLAUDE.md` — tổng quan dự án, tài nguyên và quy ước.
- `PHIEN_GAN_NHAT.md` — phiên bản hiện tại, bảng "Đang sửa dở" và trạng thái bàn giao.
- `.agents/skills/n3-mondai-web-dev/SKILL.md` — quy trình đầu phiên, kiểm thử và kết thúc phiên.

## Tóm tắt nhanh các quy tắc bắt buộc
- **Ngôn ngữ:** Trả lời, bình luận code và chữ giao diện bằng **tiếng Việt**.
- **Chỉ sửa file khi người dùng đồng ý** (thấy lỗi nghi ngờ thì mô tả trước).
- **Test trước, code sau:** Viết test thấy đỏ → viết code → chạy lại cho xanh (`npm test`, và `npm run e2e` nếu đụng `public/`).
- **Đồng bộ hàng loạt:** Khi đổi icon, nhãn, hoặc thành phần dùng chung → quét toàn bộ `public/` để tránh sửa sót.
- **Bàn giao & Commit:** Ghi các file đã sửa vào bảng "Đang sửa dở" trong `PHIEN_GAN_NHAT.md` (**Claude commit hộ tất cả**; không tự `git commit` / `git push` / deploy nếu người dùng chưa yêu cầu).
- **Chủ đề thẩm mỹ (Chiikawa × One Piece):** Luôn kết hợp đủ 2 yếu tố **Chiikawa** (thú bông tròn mũm mĩm, tai tròn nhỏ, mắt tròn lấp lánh, miệng `:3`, má hồng gạch chéo, nét mực nâu vẽ tay + màu nước pastel ấm kiểu Nagano) và **One Piece** (trang phục, đạo cụ, cốt truyện/giai đoạn, hải trình) khi viết prompt gen ảnh, làm theme hoặc thiết kế UI.
- **Kho tài nguyên ảnh Google Drive (Bắt buộc scan trước khi hỏi/gen element):** Trước khi hỏi, lập checklist hay gen bất kỳ ảnh/element/sprite/UI/VFX nào, **luôn kiểm tra kho tổng `AI Gen (Onepiece APP)`** (`https://drive.google.com/drive/folders/1yQzkRsYruDQgQ8roZuICrC5-9TGYzxQd` — gồm `Nhân vật/`, `Nhà hàng Sanji/`, `Item/`, `Battle/` và `Spirite Booster/` `https://drive.google.com/drive/folders/1QqdZbrBjXOfii07_ggW55VdpKsOWq1DO`) để phát hiện file mới cập nhật hoặc cấu trúc thư mục đã thay đổi.
- **Bảo mật dữ liệu:** `tai-nguyen/` là riêng tư (không đưa lên `public/`).
- **Sao lưu:** bản cũ lấy từ lịch sử git, không tạo thư mục `_backup` nữa.
