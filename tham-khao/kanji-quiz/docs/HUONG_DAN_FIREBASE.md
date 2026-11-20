# ☁️ HƯỚNG DẪN BẬT TỰ ĐỒNG BỘ BẰNG TÀI KHOẢN GOOGLE (FIREBASE)

Sau khi thiết lập, bạn chỉ cần **bấm "Đăng nhập bằng Google" một lần trên mỗi thiết bị**. Từ đó tiến trình
(từ đã thuộc, lịch sử, từ hay sai, câu đang làm dở) **tự lưu lên đám mây và tự đồng bộ** giữa điện thoại và máy tính.

> Chưa thiết lập cũng không sao: app vẫn **tự lưu trên máy** sau mỗi câu và khôi phục đúng câu đang làm khi mở lại.

Miễn phí (gói Spark của Firebase dư sức cho việc này). Mất khoảng 10 phút.

---

## Bước 1: Tạo dự án Firebase
1. Mở **https://console.firebase.google.com** → **Add project / Thêm dự án**.
2. Đặt tên, ví dụ `kanji-quiz` → có thể tắt Google Analytics → **Create project**.

## Bước 2: Bật đăng nhập Google
1. Menu trái: **Build → Authentication → Get started**.
2. Tab **Sign-in method** → chọn **Google** → bật **Enable** → chọn email hỗ trợ → **Save**.

## Bước 3: Tạo cơ sở dữ liệu Firestore
1. Menu trái: **Build → Firestore Database → Create database**.
2. Chọn vị trí gần bạn (ví dụ `asia-southeast1` – Singapore) → chọn **Start in production mode** → **Create**.
3. Mở tab **Rules**, xoá nội dung cũ, dán toàn bộ nội dung file **`firestore.rules`** trong thư mục app → **Publish**.

## Bước 4: Lấy cấu hình Web
1. Bấm biểu tượng ⚙️ → **Project settings** → kéo xuống **Your apps** → bấm biểu tượng **`</>`** (Web).
2. Đặt tên app → **Register app** (không cần bật Hosting ở bước này).
3. Copy đoạn `firebaseConfig = { ... }` hiện ra.
4. Mở file **`public/js/firebase-config.js`**, thay dòng `window.FIREBASE_CONFIG = null;` bằng:
   ```js
   window.FIREBASE_CONFIG = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```

## Bước 5: Mở app qua địa chỉ web (không mở file trực tiếp)
Google **không cho đăng nhập** khi mở `index.html` bằng cách nháy đúp (địa chỉ `file://...`). Chọn một cách:

- **Trên máy tính (nhanh nhất):** mở terminal trong thư mục app, chạy
  ```
  npm start
  ```
  (lệnh này chạy `npx serve public -l 3000`)
  rồi mở **http://localhost:3000**. (`localhost` đã được Firebase cho phép sẵn.)
- **Dùng được cả trên điện thoại:** đưa thư mục app lên **Firebase Hosting**, **GitHub Pages** hoặc **Netlify**.
  Sau đó vào **Authentication → Settings → Authorized domains → Add domain** và thêm tên miền đó
  (ví dụ `ten-ban.github.io`).

## Bước 6: Đăng nhập
1. Mở app → bấm nút **☁️ Đồng bộ** trên thanh công cụ → **Đăng nhập bằng Google**.
2. Tiến trình trên máy được **gộp** với tài khoản (không mất gì).
3. Làm tương tự trên điện thoại / máy khác bằng **cùng tài khoản Google** → tiến trình tự xuất hiện.

---

## Cách đồng bộ hoạt động
| Việc | Cách xử lý |
|---|---|
| Từ đã thuộc | Gộp từ mọi thiết bị (hợp lại) |
| Số lần sai mỗi từ | Lấy số lớn nhất |
| Lịch sử đề | Gộp theo từng đề; đề nào đã đạt ở bất kỳ máy nào thì tính là đạt |
| Câu đang làm dở | Mở app (chưa làm câu nào) → tiếp tục phiên mới nhất, kể cả phiên làm trên máy khác |
| "Đặt lại" tiến độ / nạp Excel mới | Áp dụng cho mọi thiết bị |
| Mất mạng | Thay đổi được giữ lại và **tự gửi khi có mạng** |

Chấm màu trên nút **Đồng bộ**: 🟢 đã đồng bộ • 🟡 đang lưu / ngoại tuyến • 🔴 lỗi • ⚪ chỉ lưu trên máy.

## Gặp lỗi?
- **"Tên miền này chưa được cho phép"** → thêm tên miền ở Authentication → Settings → Authorized domains.
- **"Chưa bật đăng nhập Google"** → làm lại Bước 2.
- **"Missing or insufficient permissions"** → kiểm tra đã Publish luật ở Bước 3.
- Muốn quay về bản cũ → xem `_backup/v1-truoc-firebase-2026-10-28/README.md`.
