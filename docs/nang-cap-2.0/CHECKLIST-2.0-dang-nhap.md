# Checklist thử bản 2.0 bằng tài khoản Google thật

E2E chỉ **giả lập** việc đăng nhập (không dùng được tài khoản Google thật trong trình duyệt tự động).
Sau khi `npm run deploy`, bạn thử giúp các mục dưới đây trên **https://jlpt-n3-mondai.web.app**.
Mục nào lỗi thì chụp màn hình (kèm chữ báo lỗi màu đỏ, nếu có) gửi lại.

> Trước khi thử: mở trang, tải lại 1–2 lần (hoặc đóng hẳn app đã cài rồi mở lại) để chắc đang chạy bản mới.
> Kiểm tra: Cài đặt → cuối trang "Sao lưu tiến độ" ghi **schema 2**.

## A. Máy tính (Chrome / Edge)

| # | Việc làm | Kết quả mong đợi | ✓ |
|---|---|---|---|
| A1 | Mở cửa sổ ẩn danh, vào trang | Hộp thoại "Chào bạn! Mình là Chiikawa" hiện ngay, nhấn Esc / bấm ra ngoài **không đóng** | |
| A2 | Bấm "Đăng nhập bằng Google", chọn tài khoản | Cửa sổ Google mở, đăng nhập xong hộp thoại đổi sang "Đang tải tiến độ…" rồi sang **Bước 1/4** | |
| A3 | Đi hết 4 bước (thử Quay lại, phím Enter) → "⛵ Ra khơi!" | Về Hải đồ, có thông báo "Ra khơi! Mục tiêu: … phút · … chặng mỗi ngày" | |
| A4 | Nhìn góc phải header | Ảnh đại diện Google tròn + chấm xanh "Đã đồng bộ", nút ⚙️, nút 🌙 | |
| A5 | Cài đặt | Mục **🎯 Mục tiêu học** ở đầu (kỳ thi, còn N ngày, phút/ngày, chặng/ngày), rồi "Tài khoản & đồng bộ" | |
| A6 | Làm vài câu (~2 phút), về Hải đồ | Thẻ "⏱️ Hôm nay" có vòng tròn phút tăng lên | |
| A7 | Đóng cửa sổ ẩn danh, mở **cửa sổ thường** (máy đã dùng bản cũ), vào trang | Hộp thoại đăng nhập báo "Máy này đang có tiến độ: … câu · … thẻ" (nếu máy chưa từng đăng nhập) | |
| A8 | Đăng nhập cùng tài khoản | Báo "Đã chuyển tiến độ…" hoặc "Đã gộp tiến độ…"; Nhật ký vẫn còn số câu cũ; không hỏi lại thiết lập (đã làm ở A3) | |
| A9 | Cài đặt → Đăng xuất (bấm 2 lần) | Quay lại hộp thoại đăng nhập; tiến độ trên máy vẫn còn | |

## B. Điện thoại Android (Chrome)

| # | Việc làm | Kết quả mong đợi | ✓ |
|---|---|---|---|
| B1 | Mở trang trong Chrome | Hộp thoại đăng nhập vừa màn hình, không phải cuộn ngang | |
| B2 | Đăng nhập Google | Mở tab/cửa sổ Google rồi quay lại trang, sang Bước 1/4 | |
| B3 | Thiết lập xong | Không hỏi lại thiết lập nếu đã làm ở máy tính (đồng bộ `onboarded`) | |
| B4 | Đổi "Thời gian học mỗi ngày" trong Cài đặt → mở máy tính | Máy tính nhận giá trị mới sau vài giây | |
| B5 | Nếu đã cài app ra màn hình chính: mở app | Đăng nhập được như B2 | |

## C. iPhone (Safari)

| # | Việc làm | Kết quả mong đợi | ✓ |
|---|---|---|---|
| C1 | Mở trang trong Safari | Hộp thoại đăng nhập hiện, vừa màn hình | |
| C2 | Bấm "Đăng nhập bằng Google" | Mở tab Google (popup). Nếu Safari chặn popup → trang tự **chuyển sang trang Google** rồi quay về | |
| C3 | Sau khi quay về | Sang Bước 1/4 (hoặc vào thẳng Hải đồ nếu đã thiết lập ở máy khác) | |
| C4 | App đã cài ra màn hình chính (PWA): mở app, đăng nhập | Đăng nhập được | |

### Nếu C2 / C4 lỗi (quay về mà vẫn chưa đăng nhập, hoặc báo lỗi)
Safari chặn cookie giữa 2 tên miền: web chạy ở `jlpt-n3-mondai.web.app` còn trang đăng nhập Firebase ở
`jlpt-n3-mondai.firebaseapp.com`. Cách khắc phục (cần bạn làm trong Google Cloud Console, **chưa làm**):
1. Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client "Web client (auto created by Google Service)"
   → Authorized redirect URIs → thêm `https://jlpt-n3-mondai.web.app/__/auth/handler` → Save.
2. Báo Claude đổi `authDomain` trong `public/js/firebase-config.js` thành `jlpt-n3-mondai.web.app`, rồi deploy.

Tạm thời trong lúc chờ: mở trang trong Safari (không phải app đã cài) để đăng nhập; sau đó app đã cài dùng chung phiên.

## D. Mất mạng
| # | Việc làm | Kết quả mong đợi | ✓ |
|---|---|---|---|
| D1 | Đã đăng nhập trên máy, bật chế độ máy bay, mở lại app | **Không** bị chặn bởi hộp thoại đăng nhập; vẫn học được; chip đồng bộ báo "Mất mạng" | |
| D2 | Máy chưa từng đăng nhập + mất mạng | Hộp thoại báo "Không có kết nối mạng…" + nút "↻ Thử lại"; có mạng lại bấm Thử lại → đăng nhập được | |
