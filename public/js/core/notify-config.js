/**
 * Cấu hình kết nối Cloudflare Worker cho Web Push Notification (miễn phí 0 đồng).
 *
 * Sau khi deploy worker/ bằng `wrangler deploy`, điền 2 giá trị công khai vào đây:
 * - workerUrl: URL Cloudflare Worker của bạn (vd: 'https://n3-mondai-push.<subdomain>.workers.dev')
 * - vapidPublicKey: khóa công khai VAPID (base64url) sinh từ `node worker/scripts/gen-vapid.js`
 *
 * Lưu ý: KHÔNG BAO GIỜ đặt vapidPrivateKey ở đây (khóa bí mật chỉ đặt trong Cloudflare Secret).
 */
window.NOTIFY_WORKER_CONFIG = {
  workerUrl: '',
  vapidPublicKey: ''
};
