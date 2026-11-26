/**
 * Service worker — cài web lên màn hình chính (PWA) và học được khi mất mạng.
 *
 * - File của web (HTML, JS, CSS, dữ liệu đề): lấy từ mạng trước để luôn mới nhất; mất mạng / mạng quá chậm → dùng bản đã lưu.
 * - Font Google, Firebase SDK, nét viết KanjiVG (cdn.jsdelivr.net): dùng bản đã lưu ngay, tải lại ngầm để cập nhật.
 *   Nét viết: chữ nào đã từng mở khi có mạng thì xem lại được khi mất mạng.
 * - Không đụng tới đăng nhập (/__/) và Firestore (tiến trình vẫn lưu localStorage, có mạng lại tự đồng bộ).
 *
 * Danh sách APP_SHELL phải khớp các file trong index.html. Đổi danh sách → tăng VERSION.
 * Gỡ service worker: xoá file này rồi deploy, trình duyệt nhận 404 và tự gỡ.
 */
const VERSION = 'v16';
const APP_CACHE = 'n3-app-' + VERSION;
const CDN_CACHE = 'n3-cdn-' + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

const APP_SHELL = [
  './',
  'css/app.css', 'css/kanji.css', 'css/path.css', 'css/album.css',
  'js/lib/util.js', 'js/lib/romaji.js', 'js/lib/srs.js', 'js/lib/quiz.js', 'js/lib/albums.js', 'js/lib/progress.js', 'js/lib/voice.js', 'js/lib/ruby.js', 'js/lib/stroke-match.js', 'js/lib/plan.js', 'js/lib/studytime.js', 'js/lib/games.js', 'js/lib/path.js',
  'js/art.js', 'js/data.js', 'js/store.js', 'js/strokes.js', 'js/app.js', 'js/album-picker.js', 'js/pages/flash-dict.js', 'js/pages/stats-settings.js', 'js/pomo.js', 'js/kanji.js', 'js/pages/path.js',
  'js/firebase-config.js', 'js/cloud.js', 'js/onboard.js', 'js/main.js',
  'data/index.json', 'data/mondai1.json', 'data/mondai2.json', 'data/mondai3.json', 'data/mondai4.json', 'data/mondai5.json', 'data/tong-hop.json', 'data/furigana.json',
  'favicon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'
];

// Giữ khớp với <head> của index.html và FIREBASE_VERSION trong cloud.js
const FIREBASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CDN_PRECACHE = [
  ['https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Klee+One:wght@400;600&display=swap', 'no-cors'],
  [FIREBASE + 'firebase-app-compat.js', 'no-cors'],
  [FIREBASE + 'firebase-auth-compat.js', 'no-cors'],
  [FIREBASE + 'firebase-firestore-compat.js', 'no-cors']
];
const CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', event => {
  // Từng file riêng: thiếu một file không làm hỏng cả lần cài
  const app = caches.open(APP_CACHE)
    .then(cache => Promise.allSettled(APP_SHELL.map(url => cache.add(new Request(url, { cache: 'no-cache' })))));
  const cdn = caches.open(CDN_CACHE)
    .then(cache => Promise.allSettled(CDN_PRECACHE.map(([url, mode]) => fetch(new Request(url, { mode }))
      .then(res => { if (res.ok || res.type === 'opaque') return cache.put(url, res); }))));
  event.waitUntil(Promise.all([app, cdn]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('n3-') && k !== APP_CACHE && k !== CDN_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/__/')) return; // trang đăng nhập của Firebase
    event.respondWith(networkFirst(req));
    return;
  }
  if (CDN_HOSTS.includes(url.hostname) || (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'))) {
    event.respondWith(staleWhileRevalidate(req));
  }
});

/** Mạng trước; lỗi hoặc quá NETWORK_TIMEOUT_MS thì dùng bản đã lưu (nếu có) */
async function networkFirst(req) {
  const cache = await caches.open(APP_CACHE);
  const key = req.mode === 'navigate' ? new URL('./', self.location).href : req;
  const network = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') cache.put(key, res.clone());
    return res;
  });
  const timeout = new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const res = await Promise.race([network, timeout]);
    if (res) return res;
  } catch (e) { /* mất mạng */ }
  const cached = await cache.match(key, { ignoreSearch: true });
  if (cached) { network.catch(() => {}); return cached; }
  return network;
}

/** Bản đã lưu trước, tải lại ngầm để lần sau có bản mới */
async function staleWhileRevalidate(req) {
  const cache = await caches.open(CDN_CACHE);
  const cached = await cache.match(req);
  const network = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  });
  if (cached) { network.catch(() => {}); return cached; }
  return network;
}
