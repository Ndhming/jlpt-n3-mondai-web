/* Khởi động ứng dụng sau khi mọi module đã nạp; đăng ký service worker (PWA, học khi mất mạng). */
window.N3App.start();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* không hỗ trợ / bị chặn: web vẫn chạy */ }));
}
