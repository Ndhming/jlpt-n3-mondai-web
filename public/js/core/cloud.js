/**
 * ĐỒNG BỘ ĐÁM MÂY: đăng nhập Google (Firebase Auth) + Firestore users/{uid} (gói Spark miễn phí).
 *
 * - Tài liệu users/{uid}: { data: chuỗi JSON của bundle, schema, updatedAt, savedAt }.
 * - Gửi lên bằng transaction: đọc bản trên server → gộp với máy này (lib/progress.js) → ghi. Không ghi đè mù.
 * - Thiết bị khác lưu → nhận qua onSnapshot → gộp vào máy này.
 * - Mất mạng: vẫn học, dữ liệu nằm trong localStorage; có mạng lại thì tự gửi.
 * - Chưa cấu hình (FIREBASE_CONFIG = null): mọi thứ chạy như bình thường, chỉ lưu trên máy.
 * - Bản 2.0: báo cho onboard.js (màn đăng nhập bắt buộc) qua N3Onboard.onAuth / onSynced / onCloudError / onAuthError / onReady.
 *   Đăng nhập: thử popup trước; popup bị chặn / không hỗ trợ (iPhone, PWA đã cài) → chuyển sang redirect, kết quả xử lý khi trang mở lại.
 */
(function (root) {
  'use strict';

  const P = root.N3Progress, Store = root.N3Store, U = root.N3Util;
  const esc = U.esc;
  const FIREBASE_VERSION = '10.12.2';
  const PUSH_MS = 1500;
  const MAX_DOC_BYTES = 900000;   // Firestore: tối đa 1 MiB / tài liệu

  const STATUS = {
    local: ['Chỉ lưu trên máy này', 'off'],
    loading: ['Đang kết nối…', 'busy'],
    signedout: ['Chưa đăng nhập — chỉ lưu trên máy này', 'off'],
    pending: ['Có thay đổi, sắp đồng bộ…', 'busy'],
    saving: ['Đang đồng bộ…', 'busy'],
    synced: ['Đã đồng bộ', 'ok'],
    offline: ['Mất mạng — vẫn học được, có mạng sẽ tự đồng bộ', 'warn'],
    error: ['Lỗi đồng bộ', 'bad']
  };

  const cloud = {
    configured: !!(root.FIREBASE_CONFIG && root.FIREBASE_CONFIG.apiKey),
    sdkReady: false, user: null, db: null, status: 'local', error: '', lastSync: 0,
    pushTimer: null, pushing: null, pushAgain: false, lastRemoteJson: null, unsubscribe: null, outArmed: 0,
    firstSyncDone: false, simulated: false, loadingSdk: false
  };

  const App = () => root.N3App;
  const Onboard = () => root.N3Onboard;
  const isStandalone = () => !!((root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function setStatus(status, error) {
    cloud.status = status;
    cloud.error = error || '';
    if (status === 'synced') cloud.lastSync = Date.now();
    paint();
  }

  /** Vẽ lại chip trạng thái và mục "Tài khoản & đồng bộ" (nếu đang mở Cài đặt) */
  function paint() {
    const chip = document.getElementById('cloudChip');
    if (chip) chip.outerHTML = chipHTML();
    const section = document.getElementById('cloudSection');
    if (section) section.innerHTML = sectionHTML();
  }

  function chipHTML() {
    if (!cloud.configured) return '';
    const [label, tone] = STATUS[cloud.status] || STATUS.local;
    const photo = cloud.user && cloud.user.photoURL;
    const name = cloud.user ? (cloud.user.displayName || cloud.user.email || 'Tài khoản Google') : '';
    return `<button id="cloudChip" class="chip cloud-chip" data-page="settings" title="${esc(name ? name + ' · ' + label : label)}" aria-label="${name ? 'Tài khoản ' + esc(name) + '. ' : ''}Đồng bộ: ${esc(label)}">
      ${photo ? `<img src="${esc(photo)}" alt="${esc(name)}" referrerpolicy="no-referrer">` : '<img src="img/ui/cloud.webp" alt="" class="gomu-ic" aria-hidden="true">'}<i class="dot ${tone}" aria-hidden="true"></i></button>`;
  }

  function sectionHTML() {
    const [label, tone] = STATUS[cloud.status] || STATUS.local;
    const head = '<h2><img src="img/ui/cloud.webp" alt="" class="gomu-ic" aria-hidden="true"> Tài khoản &amp; đồng bộ</h2>';
    if (!cloud.configured) {
      return `${head}<p class="muted">Chưa bật đồng bộ đám mây (chưa có cấu hình Firebase). Tiến độ vẫn tự lưu trên máy này; dùng <b>Xuất / Nhập tiến độ</b> để chuyển máy.</p>`;
    }
    const status = `<p class="row" style="justify-content:flex-start;gap:8px"><i class="dot ${tone}" aria-hidden="true"></i><b>${esc(label)}</b>${cloud.lastSync ? `<small class="muted">· lần cuối ${new Date(cloud.lastSync).toLocaleTimeString('vi-VN')}</small>` : ''}</p>
      ${cloud.error ? `<p class="small cloud-error">${esc(cloud.error)}</p>` : ''}`;
    if (!cloud.user) {
      const fileWarn = location.protocol === 'file:' ? '<p class="small cloud-error">Đang mở file trực tiếp (file://) — Google không cho đăng nhập. Hãy mở qua http://localhost hoặc trang web.</p>' : '';
      return `${head}${status}${fileWarn}
        <button class="btn google-btn" data-action="cloud-signin" ${cloud.sdkReady ? '' : 'disabled'}><span class="g-logo" aria-hidden="true">G</span> Đăng nhập bằng Google</button>
        <p class="small muted">Đăng nhập xong, tiến độ trên máy này được <b>gộp</b> với tài khoản (không mất gì) và tự đồng bộ trên mọi thiết bị đăng nhập cùng tài khoản.</p>`;
    }
    const u = cloud.user;
    return `${head}${status}
      <div class="row account"><span class="row" style="gap:10px;justify-content:flex-start">${u.photoURL ? `<img class="avatar-img" src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : ''}
        <span><b>${esc(u.displayName || 'Tài khoản Google')}</b><br><small class="muted">${esc(u.email || '')}</small></span></span>
        <span class="row" style="gap:6px"><button class="btn" data-action="cloud-sync">🔄 Đồng bộ ngay</button><button class="btn ghost" data-action="cloud-signout">Đăng xuất</button></span></div>`;
  }

  const docRef = () => cloud.db.collection('users').doc(cloud.user.uid);

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Không tải được ' + src));
      document.head.appendChild(s);
    });
  }

  async function init() {
    if (Store.adminMode) {
      simulate({ uid: 'admin-sandbox', displayName: 'Admin Sandbox' });
      return;
    }
    if (!cloud.configured) { setStatus('local'); return; }
    if (cloud.sdkReady || cloud.loadingSdk) return;
    cloud.loadingSdk = true;
    setStatus('loading');
    try {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
      await loadScript(base + 'firebase-app-compat.js');
      await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
      if (!root.firebase.apps.length) root.firebase.initializeApp(root.FIREBASE_CONFIG);
      cloud.db = root.firebase.firestore();
    } catch (e) {
      cloud.loadingSdk = false;
      const offline = !navigator.onLine;
      setStatus(offline ? 'offline' : 'error', offline ? '' : 'Không tải được Firebase: ' + e.message);
      if (Onboard()) Onboard().onCloudError(offline
        ? 'Không có kết nối mạng. Kiểm tra Wi-Fi / 4G rồi bấm "Thử lại".'
        : 'Không tải được dịch vụ đăng nhập (Firebase). Kiểm tra mạng hoặc trình chặn quảng cáo rồi bấm "Thử lại".');
      // Có mạng lại thì thử lại
      root.addEventListener('online', () => { if (!cloud.sdkReady) init(); }, { once: true });
      return;
    }
    cloud.loadingSdk = false;
    cloud.sdkReady = true;
    if (cloud.status === 'loading') setStatus(cloud.user ? cloud.status : 'signedout');
    if (Onboard()) Onboard().onReady();
    // Quay lại sau đăng nhập kiểu redirect (iPhone / PWA): báo lỗi nếu có
    root.firebase.auth().getRedirectResult().catch(e => {
      if (e && e.code && e.code !== 'auth/no-auth-event') reportAuthError(e);
    });
    root.firebase.auth().onAuthStateChanged(user => {
      if (cloud.simulated) return;
      const wasSignedIn = Store.local.signedIn;
      cloud.user = user;
      Store.local.signedIn = !!user;
      Store.saveLocal();
      if (user) {
        if (Onboard()) Onboard().onAuth(user);
        startUserSync(!wasSignedIn);
      } else {
        stopUserSync();
        cloud.firstSyncDone = false;
        if (Onboard()) Onboard().onAuth(null);
      }
    });
  }

  function hasLocalProgress() {
    const b = Store.bundle;
    return Object.keys(b.q).length > 0 || Object.keys(b.srs).length > 0 || Object.keys(b.cards).length > 0;
  }

  /** Áp dữ liệu đã gộp vào máy này (chỉ khi có thay đổi) */
  function apply(merged) {
    if (JSON.stringify(merged) === JSON.stringify(Store.bundle)) return false;
    Store.replace(merged, 'external');
    return true;
  }

  function parseRemote(json) {
    if (!json) return null;
    try { return JSON.parse(json); } catch { return null; }
  }

  /** firstLogin: lần đầu đăng nhập trên máy này (trước đó chưa từng) → báo "Đã chuyển tiến độ" nếu máy có tiến độ */
  async function startUserSync(firstLogin) {
    if (cloud.simulated) return;
    const moved = !!firstLogin && hasLocalProgress();
    setStatus('saving');
    try {
      const snap = await docRef().get();
      const remoteJson = snap.exists ? snap.data().data : null;
      cloud.lastRemoteJson = remoteJson;
      const remote = parseRemote(remoteJson);
      if (remote && apply(P.merge(Store.bundle, remote)) && !moved) App().toast('☁️ Đã gộp tiến độ với tài khoản ' + (cloud.user.email || ''));
      await pushNow();
      if (root.N3WidgetClient && typeof root.N3WidgetClient.syncIfEnabled === 'function') {
        root.N3WidgetClient.syncIfEnabled().catch(() => {});
      }
    } catch (e) {
      setStatus(navigator.onLine ? 'error' : 'offline', navigator.onLine ? e.message : '');
    } finally {
      cloud.firstSyncDone = true;
      if (Onboard()) Onboard().onSynced({ moved });
    }
    if (cloud.unsubscribe) cloud.unsubscribe();
    cloud.unsubscribe = docRef().onSnapshot(snap => {
      if (!snap.exists || snap.metadata.hasPendingWrites) return;
      const json = snap.data().data;
      if (json === cloud.lastRemoteJson) return;
      cloud.lastRemoteJson = json;
      const remote = parseRemote(json);
      if (!remote) return;
      try { apply(P.merge(Store.bundle, remote)); } catch (e) { setStatus('error', e.message); return; }
      if (pack() !== json) schedulePush();
      else {
        setStatus('synced');
        if (root.N3WidgetClient && typeof root.N3WidgetClient.syncIfEnabled === 'function') {
          root.N3WidgetClient.syncIfEnabled().catch(() => {});
        }
      }
    }, err => setStatus(navigator.onLine ? 'error' : 'offline', navigator.onLine ? err.message : ''));
  }

  function stopUserSync() {
    if (cloud.unsubscribe) cloud.unsubscribe();
    cloud.unsubscribe = null;
    cloud.lastRemoteJson = null;
    clearTimeout(cloud.pushTimer);
    setStatus('signedout');
  }

  const pack = () => P.fitSize(P.normalize(Store.bundle), MAX_DOC_BYTES).json;

  function schedulePush() {
    if (!cloud.user || !cloud.db || cloud.simulated) return;
    clearTimeout(cloud.pushTimer);
    if (cloud.status !== 'saving') setStatus(navigator.onLine ? 'pending' : 'offline');
    cloud.pushTimer = setTimeout(pushNow, PUSH_MS);
  }

  /** Gửi lên bằng transaction: đọc bản server → gộp → ghi (không làm mất dữ liệu thiết bị khác vừa lưu) */
  async function pushNow() {
    clearTimeout(cloud.pushTimer);
    cloud.pushTimer = null;
    if (Store.adminMode || !cloud.user || !cloud.db || cloud.simulated) return;
    if (cloud.pushing) { cloud.pushAgain = true; return cloud.pushing; }
    const json = pack();
    if (json === cloud.lastRemoteJson) { setStatus('synced'); return; }
    if (!navigator.onLine) { setStatus('offline'); return; }

    setStatus('saving');
    cloud.pushing = (async () => {
      const ref = docRef();
      let written = null;
      try {
        await cloud.db.runTransaction(async tx => {
          const snap = await tx.get(ref);
          const remoteJson = snap.exists ? snap.data().data : null;
          const remote = parseRemote(remoteJson);
          const merged = remote ? P.merge(Store.bundle, remote) : P.normalize(Store.bundle);
          written = P.fitSize(merged, MAX_DOC_BYTES).json;
          if (written === remoteJson) return;
          tx.set(ref, { data: written, schema: P.SCHEMA, updatedAt: Date.now(), savedAt: root.firebase.firestore.FieldValue.serverTimestamp() });
        });
        cloud.lastRemoteJson = written;
        apply(P.merge(Store.bundle, JSON.parse(written)));
        if (pack() !== written) cloud.pushAgain = true;
        setStatus('synced');
        if (root.N3WidgetClient && typeof root.N3WidgetClient.syncIfEnabled === 'function') {
          root.N3WidgetClient.syncIfEnabled().catch(() => {});
        }
      } catch (e) {
        setStatus(navigator.onLine ? 'error' : 'offline', navigator.onLine ? e.message : '');
      } finally {
        cloud.pushing = null;
        if (cloud.pushAgain) { cloud.pushAgain = false; schedulePush(); }
      }
    })();
    return cloud.pushing;
  }

  function authError(e) {
    const map = {
      'auth/unauthorized-domain': 'Tên miền này chưa được phép đăng nhập. Firebase Console → Authentication → Settings → Authorized domains → thêm tên miền.',
      'auth/operation-not-allowed': 'Chưa bật đăng nhập Google: Firebase Console → Authentication → Sign-in method → Google.',
      'auth/configuration-not-found': 'Firebase Authentication chưa được bật: Firebase Console → Authentication → Get started → Sign-in method → Google → Enable → Save.',
      'auth/network-request-failed': 'Không có kết nối mạng.',
      'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên (popup) cho trang này rồi bấm lại.',
      'auth/web-storage-unsupported': 'Trình duyệt đang chặn lưu dữ liệu (chế độ riêng tư / chặn cookie). Hãy tắt chế độ riêng tư rồi thử lại.',
      'auth/too-many-requests': 'Thử đăng nhập quá nhiều lần. Đợi vài phút rồi thử lại.',
      'auth/user-disabled': 'Tài khoản này đã bị khoá.'
    };
    return map[e && e.code] || ('Đăng nhập thất bại: ' + (e && e.message ? e.message : e));
  }

  function reportAuthError(e) {
    const msg = authError(e);
    if (!(Onboard() && Onboard().onAuthError(msg))) setStatus(cloud.status, msg);
  }

  // Popup lỗi vì môi trường (iPhone / PWA đã cài / trình duyệt chặn) → chuyển sang redirect
  const REDIRECT_CODES = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/internal-error'];

  async function signIn() {
    if (!cloud.sdkReady) return;
    const provider = new root.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await root.firebase.auth().signInWithPopup(provider);
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') {
        if (Onboard()) Onboard().onAuthError('Bạn đã đóng cửa sổ đăng nhập. Bấm "Đăng nhập bằng Google" để thử lại.');
        return;
      }
      if (REDIRECT_CODES.includes(e.code) && (e.code === 'auth/popup-blocked' || isIOS() || isStandalone())) {
        try { return await root.firebase.auth().signInWithRedirect(provider); } catch (e2) { return reportAuthError(e2); }
      }
      reportAuthError(e);
    }
  }

  async function signOut(el) {
    if (Date.now() - cloud.outArmed > 4000) { cloud.outArmed = Date.now(); el.textContent = 'Bấm lần nữa để đăng xuất'; return; }
    await pushNow();
    await root.firebase.auth().signOut();
    App().toast('Đã đăng xuất — tiến độ vẫn ở trên máy này');
  }

  // Mọi thay đổi trên máy này → gửi lên (debounce); thay đổi đến từ đám mây thì không gửi lại
  Store.subscribe(source => { if (source !== 'external') schedulePush(); });
  root.addEventListener('online', () => { if (cloud.user) pushNow(); });
  root.addEventListener('offline', () => { if (cloud.user) setStatus('offline'); });
  const flush = () => { if (cloud.user && (cloud.pushTimer || cloud.status === 'pending')) pushNow(); };
  root.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  /** Màn đăng nhập bấm "Thử lại": tải lại SDK nếu chưa có */
  function retry() {
    if (!cloud.configured) return;
    if (!cloud.sdkReady) init();
    else if (Onboard()) Onboard().onReady();
  }

  /** Chỉ cho e2e: giả lập đã đăng nhập (không gọi Firebase, không đồng bộ) */
  function simulate(user) {
    cloud.simulated = true;
    cloud.user = Object.assign({ uid: 'e2e', displayName: 'Người thử', email: 'e2e@example.invalid', photoURL: '' }, user || {});
    const moved = !Store.local.signedIn && hasLocalProgress();
    Store.local.signedIn = true;
    Store.saveLocal();
    setStatus('synced');
    if (Onboard()) Onboard().onAuth(cloud.user);
    cloud.firstSyncDone = true;
    if (Onboard()) Onboard().onSynced({ moved });
  }

  const lbCache = new Map();
  const LB_CACHE_MS = 60000;
  let mockLB = null;

  function cacheGet(key) {
    const c = lbCache.get(key);
    return c && (Date.now() - c.t) < LB_CACHE_MS ? c.data : null;
  }
  function cacheSet(key, data) { lbCache.set(key, { t: Date.now(), data }); }

  async function submitBossScore(dayKey, entry) {
    if (!cloud.user) return false;
    if (cloud.simulated) {
      mockLB = mockLB || { boss: {}, expWeeks: {}, profiles: [] };
      const list = mockLB.boss[dayKey] || (mockLB.boss[dayKey] = []);
      const row = Object.assign({ uid: cloud.user.uid }, entry);
      const idx = list.findIndex(r => r.uid === row.uid);
      if (idx < 0) list.push(row); else list[idx] = row;
      lbCache.delete('boss:' + dayKey);
      return true;
    }
    if (!cloud.db) return false;
    try {
      await cloud.db.collection('boss_days').doc(dayKey).collection('scores').doc(cloud.user.uid).set(entry);
      lbCache.delete('boss:' + dayKey);
      return true;
    } catch { return false; }
  }

  async function fetchBossLeaderboard(dayKey, limit = 20) {
    const key = 'boss:' + dayKey;
    const cached = cacheGet(key);
    if (cached) return cached;
    if (cloud.simulated) {
      const list = ((mockLB && mockLB.boss && mockLB.boss[dayKey]) || []).slice().sort((a, b) => (b.damage || 0) - (a.damage || 0)).slice(0, limit);
      cacheSet(key, list);
      return list;
    }
    if (!cloud.db || !cloud.user) return [];
    try {
      const snap = await cloud.db.collection('boss_days').doc(dayKey).collection('scores').orderBy('damage', 'desc').limit(limit).get();
      const rows = snap.docs.map(d => Object.assign({ uid: d.id }, d.data()));
      cacheSet(key, rows);
      return rows;
    } catch { return []; }
  }

  async function submitWeeklyExp(weekKey, entry) {
    if (!cloud.user) return false;
    if (cloud.simulated) {
      mockLB = mockLB || { boss: {}, expWeeks: {}, profiles: [] };
      const list = mockLB.expWeeks[weekKey] || (mockLB.expWeeks[weekKey] = []);
      const row = Object.assign({ uid: cloud.user.uid }, entry);
      const idx = list.findIndex(r => r.uid === row.uid);
      if (idx < 0) list.push(row); else list[idx] = row;
      lbCache.delete('exp:' + weekKey);
      return true;
    }
    if (!cloud.db) return false;
    try {
      await cloud.db.collection('exp_weeks').doc(weekKey).collection('scores').doc(cloud.user.uid).set(entry, { merge: true });
      lbCache.delete('exp:' + weekKey);
      return true;
    } catch { return false; }
  }

  async function fetchWeeklyExpLeaderboard(weekKey, limit = 20) {
    const key = 'exp:' + weekKey;
    const cached = cacheGet(key);
    if (cached) return cached;
    if (cloud.simulated) {
      const list = ((mockLB && mockLB.expWeeks && mockLB.expWeeks[weekKey]) || []).slice().sort((a, b) => (b.exp || 0) - (a.exp || 0)).slice(0, limit);
      cacheSet(key, list);
      return list;
    }
    if (!cloud.db || !cloud.user) return [];
    try {
      const snap = await cloud.db.collection('exp_weeks').doc(weekKey).collection('scores').orderBy('exp', 'desc').limit(limit).get();
      const rows = snap.docs.map(d => Object.assign({ uid: d.id }, d.data()));
      cacheSet(key, rows);
      return rows;
    } catch { return []; }
  }

  async function syncLeaderboardProfile(profile) {
    if (!cloud.user) return false;
    if (cloud.simulated) {
      mockLB = mockLB || { boss: {}, expWeeks: {}, profiles: [] };
      const row = Object.assign({ uid: cloud.user.uid }, profile);
      const idx = mockLB.profiles.findIndex(r => r.uid === row.uid);
      if (idx < 0) mockLB.profiles.push(row); else mockLB.profiles[idx] = row;
      lbCache.delete('prof:totalExp');
      lbCache.delete('prof:pathRankScore');
      return true;
    }
    if (!cloud.db) return false;
    try {
      await cloud.db.collection('leaderboard_profiles').doc(cloud.user.uid).set(profile, { merge: true });
      lbCache.delete('prof:totalExp');
      lbCache.delete('prof:pathRankScore');
      return true;
    } catch { return false; }
  }

  async function fetchProfilesLeaderboard(orderField = 'totalExp', limit = 30) {
    const field = orderField === 'pathRankScore' ? 'pathRankScore' : 'totalExp';
    const key = 'prof:' + field;
    const cached = cacheGet(key);
    if (cached) return cached;
    if (cloud.simulated) {
      const list = ((mockLB && mockLB.profiles) || []).slice().sort((a, b) => (b[field] || 0) - (a[field] || 0)).slice(0, limit);
      cacheSet(key, list);
      return list;
    }
    if (!cloud.db || !cloud.user) return [];
    try {
      const snap = await cloud.db.collection('leaderboard_profiles').orderBy(field, 'desc').limit(limit).get();
      const rows = snap.docs.map(d => Object.assign({ uid: d.id }, d.data()));
      cacheSet(key, rows);
      return rows;
    } catch { return []; }
  }

  async function syncWidgetSnapshot(token, snapshot) {
    if (Store.adminMode || cloud.simulated || !cloud.user || !cloud.db) return { ok: false, skipped: true };
    const W = root.N3Widget;
    if (!W || !W.isValidToken(token)) return { ok: false, error: 'Mã widget không hợp lệ' };
    try {
      const payload = typeof snapshot === 'string' ? snapshot : JSON.stringify(snapshot);
      if (payload.length >= 250000) return { ok: false, error: 'Snapshot vượt giới hạn kích thước' };
      await cloud.db.collection('widget_snapshots').doc(token).set({
        uid: cloud.user.uid,
        payload,
        updatedAt: Date.now(),
        schema: 1
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Không đồng bộ được widget snapshot' };
    }
  }

  async function deleteWidgetSnapshot(token) {
    if (Store.adminMode || cloud.simulated || !cloud.user || !cloud.db) return false;
    const W = root.N3Widget;
    if (!W || !W.isValidToken(token)) return false;
    try {
      await cloud.db.collection('widget_snapshots').doc(token).delete();
      return true;
    } catch { return false; }
  }

  root.N3Cloud = {
    init, retry, chipHTML, sectionHTML, signIn, pushNow, simulate,
    syncWidgetSnapshot, deleteWidgetSnapshot,
    submitBossScore, fetchBossLeaderboard, submitWeeklyExp, fetchWeeklyExpLeaderboard, syncLeaderboardProfile, fetchProfilesLeaderboard,
    _setMockLeaderboard: data => { mockLB = data; lbCache.clear(); },
    configured: () => cloud.configured,
    state: () => ({ user: cloud.user, sdkReady: cloud.sdkReady, firstSyncDone: cloud.firstSyncDone, status: cloud.status }),
    _state: () => Object.assign({}, cloud, { db: undefined })
  };

  const handlers = () => App().handlers;
  // Đăng ký nút (App đã nạp trước cloud.js)
  Object.assign(handlers(), {
    'cloud-signin': () => signIn(),
    'cloud-signout': el => signOut(el),
    'cloud-sync': () => { if (App().persistSession && App().session && !App().session.finished) App().persistSession(); pushNow(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
