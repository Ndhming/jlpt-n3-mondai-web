/**
 * Lưu tiến trình trên máy (localStorage) theo "progress bundle" (lib/progress.js).
 *
 * - n3mondai-progress : bundle (schema có số phiên bản) — thứ được đồng bộ lên Firebase
 * - n3mondai-local    : dữ liệu riêng của máy này: mã thiết bị, trạng thái đồng hồ Pomodoro, đã từng đăng nhập chưa
 *                       (showVi / writeHint của bản 1.6–1.7 chỉ còn được ĐỌC một lần để chuyển sang settings ở bản 2.0)
 * - Khoá cũ của bản mẫu (chiikawa-haitrinh-n3-v1) và bản tạm Bước 3 (n3mondai-tam-v0) chỉ được ĐỌC để gộp vào,
 *   không bao giờ bị sửa / xoá. Gộp có tính idempotent nên đọc lại mỗi lần mở trang cũng không nhân đôi.
 */
(function (root) {
  'use strict';

  const P = root.N3Progress, U = root.N3Util;
  const KEY = 'n3mondai-progress';
  const ADMIN_KEY = 'n3mondai-admin-sandbox';
  const ADMIN_FLAG = 'n3mondai-admin-on';
  const LOCAL_KEY = 'n3mondai-local';
  const LEGACY = [['chiikawa-haitrinh-n3-v1', 'legacy'], ['n3mondai-tam-v0', 'tam']];
  const SAVE_MS = 400;

  const listeners = [];
  const store = { bundle: P.empty(), local: null, dev: '', error: '', imported: [], adminMode: false, adminFresh: false };
  const activeKey = () => (store.adminMode ? ADMIN_KEY : KEY);
  function isLocalHost() {
    const h = root.location ? String(root.location.hostname || '').toLowerCase() : '';
    return root.N3Admin ? root.N3Admin.isLocalHost(h) : (h === '' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]');
  }
  function detectAdminMode() {
    try {
      const qs = new URLSearchParams(root.location ? root.location.search : '');
      if (qs.get('admin') === '0') { root.localStorage.removeItem(ADMIN_FLAG); return false; }
      if (qs.get('admin') === '1' && isLocalHost()) { root.localStorage.setItem(ADMIN_FLAG, '1'); return true; }
      return root.localStorage.getItem(ADMIN_FLAG) === '1';
    } catch { return false; }
  }

  const read = key => { try { return JSON.parse(root.localStorage.getItem(key) || 'null'); } catch { return null; } };
  function write(key, value) {
    try { root.localStorage.setItem(key, JSON.stringify(value)); store.error = ''; return true; }
    catch (e) { store.error = 'Trình duyệt không lưu được dữ liệu (' + (e && e.name) + ').'; return false; }
  }

  function newDeviceId() {
    const rnd = root.crypto && root.crypto.getRandomValues ? Array.from(root.crypto.getRandomValues(new Uint8Array(6)), x => x.toString(36).padStart(2, '0')).join('') : Math.random().toString(36).slice(2, 12);
    return 'd' + rnd;
  }

  function init() {
    const local = read(LOCAL_KEY) || {};
    store.local = {
      dev: typeof local.dev === 'string' && local.dev ? local.dev : newDeviceId(),
      pomo: Object.assign({ mode: 'focus', endAt: null, left: null }, local.pomo),
      signedIn: !!local.signedIn,
      celebrated: typeof local.celebrated === 'string' ? local.celebrated : '', // ngày đã chúc mừng đạt mục tiêu phút (1 lần/ngày)
      kanjiSrc: typeof local.kanjiSrc === 'string' ? local.kanjiSrc : '',          // nguồn từ ở trang Luyện Kanji (bản 2.1)
      flashAlbum: typeof local.flashAlbum === 'string' ? local.flashAlbum : '',    // album đang xem ở Rương flashcard, '' = Tất cả (bản 2.4)
      cardDraft: local.cardDraft && typeof local.cardDraft === 'object' && !Array.isArray(local.cardDraft) ? local.cardDraft : null, // thẻ đang viết dở
      pathSteps: local.pathSteps && typeof local.pathSteps === 'object' && !Array.isArray(local.pathSteps) ? local.pathSteps : {}, // bước đã xong của chặng (2.3)
      notify: local.notify && typeof local.notify === 'object' && !Array.isArray(local.notify) ? local.notify : null, // cấu hình & trạng thái nhắc học Web Push
      tester: !!local.tester, // máy từng mở được Admin → thấy tính năng đang thử cả ở chế độ thường (dữ liệu thật)
      widgetPromptSeen: !!local.widgetPromptSeen // đã hiện lời mời khám phá Widget iPhone 1 lần chưa
    };
    // Bản 1.6–1.7: 2 cài đặt này nằm ở n3mondai-local → giữ nguyên trong file, chỉ đọc để chuyển
    const oldPrefs = { showVi: local.showVi, writeHint: local.writeHint };
    if (oldPrefs.showVi !== undefined) store.local.showVi = oldPrefs.showVi;
    if (oldPrefs.writeHint !== undefined) store.local.writeHint = oldPrefs.writeHint;
    store.dev = store.local.dev;
    store.adminMode = detectAdminMode();
    if (store.adminMode) store.local.tester = true;
    else if (/[?&]admin=0(&|$)/.test(root.location ? root.location.search : '')) store.local.tester = false; // ?admin=0: xem lại như user thường

    const raw = read(activeKey());
    store.adminFresh = store.adminMode && !raw;
    const rawSchema = raw && typeof raw === 'object' ? (raw.schema || 1) : 0;
    let bundle;
    try {
      bundle = P.normalize(raw);
    } catch (e) {
      // Dữ liệu của bản app mới hơn: không ghi đè, chỉ học tạm trong phiên này
      store.error = e.message;
      store.readOnly = true;
      bundle = P.empty();
    }
    if (!raw) bundle.settings.dark = !!(root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches);
    // Nâng từ schema 1: chép cài đặt riêng của máy sang settings (chỉ khi khác mặc định → setSetting tăng t, thắng khi gộp)
    if (!store.readOnly && !store.adminMode && rawSchema === 1) {
      if (oldPrefs.showVi === false) P.setSetting(bundle, 'showVi', false);
      if (P.WRITE_HINTS.includes(oldPrefs.writeHint) && oldPrefs.writeHint !== 'mau') P.setSetting(bundle, 'writeHint', oldPrefs.writeHint);
    }

    // Gộp dữ liệu từ bản mẫu / bản tạm (chỉ đọc khoá cũ, bỏ qua khi đang ở Admin Sandbox)
    if (!store.adminMode) for (const [key, dev] of LEGACY) {
      const old = read(key);
      if (!old) continue;
      try {
        const before = JSON.stringify(bundle);
        bundle = P.merge(bundle, P.fromLegacy(old, dev));
        if (JSON.stringify(bundle) !== before) store.imported.push(key);
      } catch { /* bỏ qua dữ liệu cũ hỏng */ }
    }
    if (!store.readOnly) P.ensureDoneRule(bundle, U.dayKey());
    store.bundle = bundle;
    saveNow();
    saveLocal();
    return store;
  }

  function saveNow() {
    if (store.readOnly) return false;
    return write(activeKey(), store.bundle);
  }
  function setAdminMode(on) {
    try {
      if (on) root.localStorage.setItem(ADMIN_FLAG, '1');
      else root.localStorage.removeItem(ADMIN_FLAG);
    } catch { /* ignore */ }
    if (root.location) {
      const url = new URL(root.location.href);
      if (on && isLocalHost()) url.searchParams.set('admin', '1');
      else url.searchParams.delete('admin');
      url.hash = '';   // chỉ khác phần # thì trình duyệt không tải lại trang
      root.location.href = url.toString();
    }
  }
  const saveSoon = U.debounce(saveNow, SAVE_MS);
  const saveLocal = () => write(LOCAL_KEY, store.local);

  /** Gọi sau mỗi thay đổi tiến trình: lưu (debounce) + báo cho phần đồng bộ */
  function changed(source) {
    saveSoon();
    listeners.forEach(fn => fn(source || 'local'));
  }

  /** Thay toàn bộ bundle (sau khi gộp với đám mây / file sao lưu) */
  function replace(bundle, source) {
    store.bundle = P.normalize(bundle);
    P.ensureDoneRule(store.bundle, U.dayKey());
    saveSoon.flush();
    listeners.forEach(fn => fn(source || 'external'));
  }

  function flush() { if (saveSoon.pending()) saveSoon.flush(); saveLocal(); }

  root.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  root.N3Store = Object.assign(store, {
    KEY, LOCAL_KEY, LEGACY, init, changed, replace, saveNow, saveLocal, flush, setAdminMode,
    /** Tính năng mới đang thử: chỉ Admin (hoặc máy đã từng mở Admin) mới thấy */
    canPreview: () => store.adminMode || !!(store.local && store.local.tester),
    subscribe: fn => listeners.push(fn)
  });
})(typeof window !== 'undefined' ? window : globalThis);
