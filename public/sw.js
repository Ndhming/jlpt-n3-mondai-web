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
const VERSION = 'v94';
const APP_CACHE = 'n3-app-' + VERSION;
const CDN_CACHE = 'n3-cdn-' + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

const APP_SHELL = [
  './',
  'css/app.css', 'css/kanji.css', 'css/path.css', 'css/album.css', 'css/crew.css', 'css/boss.css', 'css/admin.css',
  'js/lib/util.js', 'js/lib/name-filter.js', 'js/lib/romaji.js', 'js/lib/srs.js', 'js/lib/quiz.js', 'js/lib/albums.js', 'js/lib/progress.js', 'js/lib/economy.js', 'js/lib/crew.js', 'js/lib/voice.js', 'js/lib/ruby.js', 'js/lib/stroke-match.js', 'js/lib/plan.js', 'js/lib/studytime.js', 'js/lib/games.js', 'js/lib/path.js', 'js/lib/route.js', 'js/lib/boss.js', 'js/lib/leaderboard.js', 'js/lib/admin.js', 'js/lib/fx.js',
  'js/core/art.js', 'js/core/data.js', 'js/core/store.js', 'js/core/app.js', 'js/core/router.js', 'js/core/firebase-config.js', 'js/core/cloud.js', 'js/core/main.js',
  'js/components/strokes.js', 'js/components/album-picker.js', 'js/components/onboard.js', 'js/components/admin.js',
  'js/pages/flash-dict.js', 'js/pages/stats-settings.js', 'js/pages/pomo.js', 'js/pages/kanji.js', 'js/pages/path.js', 'js/pages/crew.js', 'js/pages/boss.js',
  'data/index.json', 'data/mondai1.json', 'data/mondai2.json', 'data/mondai3.json', 'data/mondai4.json', 'data/mondai5.json', 'data/tong-hop.json', 'data/furigana.json',
  'img/app-avatar.webp', 'img/gomu.webp', 'img/fruits/mera.webp', 'img/ui/jolly-roger.webp', 'img/ui/boss-clash.webp', 'img/ui/berry-coin.webp',
  'img/ui/settings.webp', 'img/ui/dict.webp', 'img/ui/log.webp', 'img/ui/cloud.webp', 'img/ui/chest.webp', 'img/ui/album.webp', 'img/ui/timer.webp', 'img/ui/target.webp', 'img/ui/watercan.webp', 'img/ui/tea.webp', 'img/ui/wanted.webp',
  'img/ui/lock.webp', 'img/ui/trophy.webp', 'img/ui/puzzle.webp', 'img/ui/bookmark.webp', 'img/ui/book-open.webp', 'img/ui/quill.webp', 'img/ui/dice.webp', 'img/ui/seaking.webp', 'img/ui/ace-flame.webp',
  'img/ui/alliance.webp', 'img/ui/calendar.webp', 'img/ui/books.webp', 'img/ui/sprout.webp', 'img/ui/chart.webp', 'img/ui/admin.webp', 'img/ui/torii.webp', 'img/vfx/heart-full.webp', 'img/vfx/heart-broken.webp',
  'img/sunny-boat.webp', 'img/sun.webp', 'img/moon.webp', 'img/waves.webp',
  'img/nav/hai-do.webp', 'img/nav/lo-trinh.webp', 'img/nav/luyen-tap.webp', 'img/nav/flashcard.webp', 'img/nav/kanji.webp', 'img/nav/them.webp',
  'img/garden/plot-island.webp', 'img/garden/sakura-planted.webp', 'img/garden/sakura-1.webp', 'img/garden/sakura-2.webp', 'img/garden/sakura-3.webp', 'img/garden/sakura-4.webp', 'img/garden/sakura-5.webp', 'img/garden/sakura-6.webp', 'img/garden/sakura-7.webp',
  'img/garden/orange-planted.webp', 'img/garden/orange-1.webp', 'img/garden/orange-2.webp', 'img/garden/orange-3.webp', 'img/garden/orange-4.webp', 'img/garden/orange-5.webp', 'img/garden/orange-6.webp', 'img/garden/orange-7.webp',
  'img/garden/maple-planted.webp', 'img/garden/maple-1.webp', 'img/garden/maple-2.webp', 'img/garden/maple-3.webp', 'img/garden/maple-4.webp', 'img/garden/maple-5.webp', 'img/garden/maple-6.webp', 'img/garden/maple-7.webp',
  'img/garden/apple-planted.webp', 'img/garden/apple-1.webp', 'img/garden/apple-2.webp', 'img/garden/apple-3.webp', 'img/garden/apple-4.webp', 'img/garden/apple-5.webp', 'img/garden/apple-6.webp', 'img/garden/apple-7.webp',
  'img/islands/alabasta.webp', 'img/islands/skypiea.webp', 'img/islands/water7.webp', 'img/islands/fishman.webp', 'img/islands/wholecake.webp', 'img/islands/wano.webp',
  'img/crew/luffy.webp', 'img/crew/zoro.webp', 'img/crew/nami.webp', 'img/crew/usopp.webp', 'img/crew/sanji.webp',
  'img/crew/chopper.webp', 'img/crew/robin.webp', 'img/crew/franky.webp', 'img/crew/brook.webp', 'img/crew/jinbei.webp',
  'img/items/luffy.webp', 'img/items/zoro.webp', 'img/items/nami.webp', 'img/items/usopp.webp', 'img/items/sanji.webp',
  'img/items/chopper.webp', 'img/items/robin.webp', 'img/items/franky.webp', 'img/items/brook.webp',
  'img/npc/law.webp', 'img/npc/ace.webp', 'img/npc/shirahoshi.webp', 'img/npc/boa.webp', 'img/npc/shanks.webp', 'img/npc/jinbei.webp',
  'img/boss/booster/icon-booster-law.webp', 'img/boss/booster/icon-booster-ace.webp', 'img/boss/booster/icon-booster-shirahoshi.webp', 'img/boss/booster/icon-booster-boa.webp', 'img/boss/booster/icon-booster-shanks.webp', 'img/boss/booster/icon-booster-jinbei.webp',
  'img/crew-pose/luffy-s1.webp', 'img/crew-pose/zoro-s1.webp', 'img/crew-pose/nami-s1.webp', 'img/crew-pose/usopp-s1.webp', 'img/crew-pose/sanji-s1.webp', 'img/crew-pose/chopper-s1.webp', 'img/crew-pose/robin-s1.webp', 'img/crew-pose/franky-s1.webp', 'img/crew-pose/brook-s1.webp',
  'img/crew-pose/luffy-s2.webp', 'img/crew-pose/zoro-s2.webp', 'img/crew-pose/nami-s2.webp', 'img/crew-pose/usopp-s2.webp', 'img/crew-pose/sanji-s2.webp', 'img/crew-pose/chopper-s2.webp', 'img/crew-pose/robin-s2.webp', 'img/crew-pose/franky-s2.webp', 'img/crew-pose/brook-s2.webp',
  'img/streak/flame-0.webp', 'img/streak/flame-1.webp', 'img/streak/flame-2.webp', 'img/streak/flame-3.webp', 'img/streak/flame-4.webp', 'img/streak/flame-5.webp',
  'icons/favicon-64.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'fonts/UDDigiKyokashoNK-R.woff2', 'fonts/UDDigiKyokashoNK-B.woff2',
  'fonts/Linotte-Regular.woff2', 'fonts/Linotte-SemiBold.woff2', 'fonts/Linotte-Bold.woff2', 'fonts/Linotte-Heavy.woff2'
];

// Giữ khớp với <head> của index.html và FIREBASE_VERSION trong cloud.js
const FIREBASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CDN_PRECACHE = [
  [FIREBASE + 'firebase-app-compat.js', 'no-cors'],
  [FIREBASE + 'firebase-auth-compat.js', 'no-cors'],
  [FIREBASE + 'firebase-firestore-compat.js', 'no-cors']
];
const CDN_HOSTS = ['cdn.jsdelivr.net'];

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
  if (cached) { network.catch(() => { }); return cached; }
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
  if (cached) { network.catch(() => { }); return cached; }
  return network;
}
