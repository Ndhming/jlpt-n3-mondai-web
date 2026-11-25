/**
 * ĐỒNG BỘ ĐÁM MÂY: đăng nhập Google (Firebase Auth) + Firestore users/{uid} (gói Spark miễn phí).
 *
 * - Tài liệu users/{uid}: { data: chuỗi JSON của bundle, schema, updatedAt, savedAt }.
 * - Gửi lên bằng transaction: đọc bản trên server → gộp với máy này (lib/progress.js) → ghi. Không ghi đè mù.
 * - Thiết bị khác lưu → nhận qua onSnapshot → gộp vào máy này.
 * - Mất mạng: vẫn học, dữ liệu nằm trong localStorage; có mạng lại thì tự gửi.
 * - Chưa cấu hình (FIREBASE_CONFIG = null): mọi thứ chạy như bình thường, chỉ lưu trên máy.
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
    pushTimer: null, pushing: null, pushAgain: false, lastRemoteJson: null, unsubscribe: null, outArmed: 0
  };

  const App = () => root.N3App;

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
    return `<button id="cloudChip" class="chip cloud-chip" data-page="settings" title="${esc(label)}" aria-label="Đồng bộ: ${esc(label)}">
      ${photo ? `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer">` : '☁️'}<i class="dot ${tone}" aria-hidden="true"></i></button>`;
  }

  function sectionHTML() {
    const [label, tone] = STATUS[cloud.status] || STATUS.local;
    const head = '<h2>☁️ Tài khoản &amp; đồng bộ</h2>';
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
    if (!cloud.configured) { setStatus('local'); return; }
    setStatus('loading');
    try {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
      await loadScript(base + 'firebase-app-compat.js');
      await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
      root.firebase.initializeApp(root.FIREBASE_CONFIG);
      cloud.db = root.firebase.firestore();
    } catch (e) {
      setStatus(navigator.onLine ? 'error' : 'offline', navigator.onLine ? 'Không tải được Firebase: ' + e.message : '');
      // Có mạng lại thì thử lại
      root.addEventListener('online', () => { if (!cloud.sdkReady) init(); }, { once: true });
      return;
    }
    cloud.sdkReady = true;
    root.firebase.auth().onAuthStateChanged(user => {
      cloud.user = user;
      Store.local.signedIn = !!user;
      Store.saveLocal();
      if (user) startUserSync(); else stopUserSync();
    });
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

  async function startUserSync() {
    setStatus('saving');
    try {
      const snap = await docRef().get();
      const remoteJson = snap.exists ? snap.data().data : null;
      cloud.lastRemoteJson = remoteJson;
      const remote = parseRemote(remoteJson);
      if (remote) {
        apply(P.merge(Store.bundle, remote));
        App().toast('☁️ Đã gộp tiến độ với tài khoản ' + (cloud.user.email || ''));
      }
      await pushNow();
    } catch (e) {
      setStatus(navigator.onLine ? 'error' : 'offline', navigator.onLine ? e.message : '');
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
      if (pack() !== json) schedulePush(); else setStatus('synced');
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
    if (!cloud.user || !cloud.db) return;
    clearTimeout(cloud.pushTimer);
    if (cloud.status !== 'saving') setStatus(navigator.onLine ? 'pending' : 'offline');
    cloud.pushTimer = setTimeout(pushNow, PUSH_MS);
  }

  /** Gửi lên bằng transaction: đọc bản server → gộp → ghi (không làm mất dữ liệu thiết bị khác vừa lưu) */
  async function pushNow() {
    clearTimeout(cloud.pushTimer);
    cloud.pushTimer = null;
    if (!cloud.user || !cloud.db) return;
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
      'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên (popup) cho trang này rồi bấm lại.'
    };
    return map[e && e.code] || ('Đăng nhập thất bại: ' + (e && e.message ? e.message : e));
  }

  async function signIn() {
    if (!cloud.sdkReady) return;
    const provider = new root.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await root.firebase.auth().signInWithPopup(provider);
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      if (e.code === 'auth/popup-blocked' && location.hostname === root.FIREBASE_CONFIG.authDomain) return root.firebase.auth().signInWithRedirect(provider);
      setStatus(cloud.status, authError(e));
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

  root.N3Cloud = { init, chipHTML, sectionHTML, signIn, pushNow, _state: () => Object.assign({}, cloud, { db: undefined }) };

  const handlers = () => App().handlers;
  // Đăng ký nút (App đã nạp trước cloud.js)
  Object.assign(handlers(), {
    'cloud-signin': () => signIn(),
    'cloud-signout': el => signOut(el),
    'cloud-sync': () => { if (App().persistSession && App().session && !App().session.finished) App().persistSession(); pushNow(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
