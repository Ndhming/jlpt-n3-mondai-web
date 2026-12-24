# Cloudflare Worker — Web Push Notification 0 đồng

Worker này chạy trên gói **Cloudflare Workers Free** (100.000 request/ngày, Cron Triggers miễn phí, không cần thẻ tín dụng) để bắn thông báo đúng giờ kể cả khi người dùng tắt hẳn trình duyệt / khóa màn hình điện thoại — giữ nguyên Firebase Spark miễn phí.

## 3 bước bật chạy thật (chỉ làm 1 lần)

### Bước 1: Cài gói & sinh cặp khóa VAPID
Mở PowerShell tại thư mục `worker/`:
```powershell
cd c:\jlpt-n3-mondai-web\worker
npm install
npm run gen-vapid
```
Lưu lại 2 chuỗi `VAPID_PUBLIC_KEY` và `VAPID_PRIVATE_KEY` vừa in ra màn hình.

### Bước 2: Đăng nhập Cloudflare & tạo kho KV lưu lịch thiết bị
```powershell
npx wrangler login
npx wrangler kv namespace create SUBS
```
Copy `id` của KV vừa tạo rồi dán thay cho `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` trong `worker/wrangler.toml`.

### Bước 3: Nạp khóa bí mật & Deploy Worker
```powershell
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npm run deploy
```
Cloudflare sẽ trả về URL Worker dạng `https://n3-mondai-push.<ten-ban>.workers.dev`.

### Bước 4: Nối vào Web & Deploy Web
Mở `public/js/core/notify-config.js` và điền 2 giá trị công khai:
```js
window.NOTIFY_WORKER_CONFIG = {
  workerUrl: 'https://n3-mondai-push.<ten-ban>.workers.dev',
  vapidPublicKey: '<DÁN VAPID_PUBLIC_KEY VÀO ĐÂY>'
};
```
Sau đó deploy web bằng `! npm run deploy` ở thư mục gốc dự án là hoàn tất!
