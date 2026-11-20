/**
 * Service worker — cho app cài lên màn hình chính (PWA) và học được khi không có mạng.
 *
 * - File của app (HTML, JS, CSS, dữ liệu bộ từ): lấy từ mạng trước để luôn có bản mới nhất,
 *   mất mạng (hoặc mạng quá chậm) thì dùng bản đã lưu.
 * - Thư viện / font từ CDN (Tailwind, Font Awesome, Google Fonts, Firebase SDK, nét viết KanjiVG):
 *   dùng bản đã lưu ngay, tải lại ngầm để cập nhật.
 * - Không đụng tới đăng nhập và Firestore (Firebase tự lo hàng đợi ngoại tuyến).
 *
 * Gỡ service worker: xoá file này rồi deploy, trình duyệt nhận 404 và tự gỡ.
 */
const VERSION = 'v1';
const APP_CACHE = 'kanji-app-' + VERSION;
const CDN_CACHE = 'kanji-cdn-' + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

// Tải sẵn khi cài để lần sau mở được ngay cả khi mất mạng
const APP_SHELL = [
  './',
  'css/app.css',
  'js/tailwind-config.js',
  'js/lib/util.js',
  'js/lib/vocab.js',
  'js/lib/romaji.js',
  'js/lib/srs.js',
  'js/lib/progress-model.js',
  'js/ui.js',
  'js/store.js',
  'js/app.js',
  'js/stats.js',
  'js/strokes.js',
  'js/firebase-config.js',
  'js/cloud-sync.js',
  'data/decks.json',
  'data/n3.json',
  'data/n2n3.json',
  'data/n2gt.json',
  'favicon.svg',
  'manifest.webmanifest',
  'icons/icon-192.png',
];

// Thư viện CDN tải sẵn khi cài (giữ khớp với <head> của index.html và FIREBASE_VERSION trong cloud-sync.js).
// 'no-cors' cho <script> / <link> thường, 'cors' cho font (trình duyệt luôn tải font theo CORS).
const FA = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/';
const FIREBASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CDN_PRECACHE = [
  ['https://cdn.tailwindcss.com', 'no-cors'],
  [FA + 'css/all.min.css', 'no-cors'],
  [FA + 'webfonts/fa-solid-900.woff2', 'cors'],
  [FA + 'webfonts/fa-regular-400.woff2', 'cors'],
  [FA + 'webfonts/fa-brands-400.woff2', 'cors'],
  ['https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Noto+Sans+JP:wght@400;500;700;900&family=Noto+Serif+JP:wght@600;700;900&family=Outfit:wght@400;500;600;700;800&display=swap', 'no-cors'],
  [FIREBASE + 'firebase-app-compat.js', 'no-cors'],
  [FIREBASE + 'firebase-auth-compat.js', 'no-cors'],
  [FIREBASE + 'firebase-firestore-compat.js', 'no-cors'],
];

const CDN_HOSTS = ['cdn.tailwindcss.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', event => {
  // Từng file riêng: thiếu một file (ví dụ bộ từ bị bỏ, CDN lỗi) không làm hỏng cả lần cài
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
      .then(keys => Promise.all(keys.filter(k => k !== APP_CACHE && k !== CDN_CACHE).map(k => caches.delete(k))))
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
  // Trang mở bằng ?mode=typing… dùng chung bản lưu của trang chủ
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
  if (cached) {
    network.catch(() => {});
    return cached;
  }
  return network;
}
