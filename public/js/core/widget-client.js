/**
 * Giao diện & điều phối iOS Widget (Scriptable 1.8+) phía trình duyệt — window.N3WidgetClient.
 * - Mục "📱 Widget iPhone" trong Cài đặt cho User: bật/tạo mã bí mật, chọn Album mặc định, tải/copy script.
 * - Popup mời khám phá Widget 1 lần khi user đạt mốc (≥ 30 phút học thực hoặc ≥ 20 câu đã làm).
 * - Popup hướng dẫn cài từng bước (chạm để đổi tab, ngăn xếp để vuốt).
 * - Popup Xem thử Widget sống ngay trên web (3 Tab tương tác thật bằng dữ liệu user, thử Sáng/Tối & Stack).
 * - Khung Preview & 3 Preset test trong Admin Sandbox (luôn chặn ghi Firestore thật).
 */
(function (root) {
  'use strict';

  const W = root.N3Widget;
  const P = root.N3Progress;
  const A = root.N3Albums;
  const Store = root.N3Store;
  const U = root.N3Util;
  const esc = U.esc;

  const client = {
    syncing: false,
    lastSyncAt: 0,
    lastError: '',
    lastAdminPreset: ''
  };

  // Trạng thái bộ Xem thử Widget sống ngay trong trình duyệt
  const preview = {
    mode: 'stack',     // 'stack' = vuốt dọc | 'tabs' = chạm tab
    theme: 'auto',     // 'auto' | 'light' | 'dark'
    tab: 'vocab',      // 'vocab' | 'quiz' | 'flash'
    wordIdx: 0,
    quizIdx: 0,
    quizPick: 0,
    deckIdx: 0,
    cardIdx: 0,
    flipped: false
  };

  const App = () => root.N3App;
  const Cloud = () => root.N3Cloud;

  function prefs() {
    return P.widgetPrefs ? P.widgetPrefs(Store.bundle) : { token: '', album: '' };
  }

  function resolveAppUrl() {
    try {
      const loc = root.location;
      if (loc && /^https?:/.test(loc.protocol)) {
        const h = String(loc.hostname || '').toLowerCase();
        if (h && h !== 'localhost' && h !== '127.0.0.1' && h !== '[::1]') {
          return (loc.origin + loc.pathname.replace(/\/[^/]*$/, '')).replace(/\/+$/, '');
        }
      }
    } catch { /* fallback */ }
    return 'https://jlpt-n3-mondai.web.app';
  }

  function projectId() {
    return (root.FIREBASE_CONFIG && root.FIREBASE_CONFIG.projectId) || 'jlpt-n3-mondai';
  }

  function buildCurrentSnapshot() {
    const db = App() && App().db;
    return W.buildSnapshot(Store.bundle, db, { now: Date.now() });
  }

  async function syncIfEnabled(forceToast) {
    const p = prefs();
    if (!W.isValidToken(p.token)) return { ok: false, skipped: true };
    if (Store.adminMode) {
      client.lastError = '';
      paint();
      return { ok: false, skipped: true, reason: 'admin_sandbox' };
    }
    const c = Cloud();
    if (!c || typeof c.syncWidgetSnapshot !== 'function') return { ok: false, skipped: true };
    const st = c.state ? c.state() : {};
    if (!st.user) {
      if (forceToast && App()) App().toast('☁️ Hãy đăng nhập Google trước để đồng bộ dữ liệu lên Widget iPhone nhé!');
      return { ok: false, reason: 'signed_out' };
    }
    client.syncing = true;
    client.lastError = '';
    paint();
    try {
      const snap = buildCurrentSnapshot();
      const res = await c.syncWidgetSnapshot(p.token, snap);
      if (res && res.ok) {
        client.lastSyncAt = Date.now();
        client.lastError = '';
        if (forceToast && App()) App().toast('📱 Đã đồng bộ dữ liệu mới nhất cho Widget iPhone!');
      } else if (!res || !res.skipped) {
        client.lastError = (res && res.error) || 'Chưa đồng bộ được snapshot.';
        if (forceToast && App()) App().toast('⚠️ ' + client.lastError);
      }
      return res || { ok: false };
    } finally {
      client.syncing = false;
      paint();
    }
  }

  async function enable(silent) {
    const p = prefs();
    if (!W.isValidToken(p.token)) {
      const tok = W.generateToken();
      P.setWidgetPref(Store.bundle, 'token', tok, Date.now());
      if (Store.local) { Store.local.widgetPromptSeen = true; Store.saveLocal(); }
      if (App()) App().changed();
    }
    paint();
    if (Store.adminMode) {
      if (!silent && App()) App().toast('🔒 Admin Sandbox: đã tạo mã thử cục bộ (chặn ghi Firestore thật).');
      return { ok: false, skipped: true };
    }
    return syncIfEnabled(!silent);
  }

  /** Xoá bản đồng bộ trên máy chủ. true = không còn gì trên đó (hoặc đang ở chế độ thử, chưa từng ghi) */
  async function dropSnapshot(tok) {
    const c = Cloud();
    if (Store.adminMode || !tok || !c || typeof c.deleteWidgetSnapshot !== 'function') return true;
    if (c._state && c._state().simulated) return true;
    return c.deleteWidgetSnapshot(tok);
  }

  async function regenerate() {
    const oldTok = prefs().token;
    const gone = await dropSnapshot(oldTok);
    const tok = W.generateToken();
    P.setWidgetPref(Store.bundle, 'token', tok, Date.now());
    if (App()) App().changed();
    paint();
    if (Store.adminMode) {
      if (App()) App().toast('🔒 Admin Sandbox: đã đổi mã thử cục bộ.');
      return;
    }
    const res = await syncIfEnabled(false);
    if (App()) App().toast(!res.ok ? '⚠️ Đã đổi mã nhưng chưa đồng bộ được. Hãy bấm Đồng bộ ngay.'
      : gone ? '🔑 Đã tạo mã mới! Hãy copy lại script vào Scriptable trên iPhone nhé.'
        : '🔑 Đã tạo mã mới, nhưng chưa xoá được dữ liệu của mã cũ trên máy chủ.');
  }

  async function disable() {
    const gone = await dropSnapshot(prefs().token);
    if (!gone) {
      if (App()) App().toast('⚠️ Chưa xoá được dữ liệu widget trên máy chủ. Kiểm tra mạng / đăng nhập rồi bấm Tắt lại nhé.');
      return;
    }
    P.setWidgetPref(Store.bundle, 'token', '', Date.now());
    client.lastSyncAt = 0;
    client.lastError = '';
    if (App()) App().changed();
    paint();
    if (App()) App().toast('📱 Đã tắt kết nối Widget iPhone và gỡ bản đồng bộ.');
  }

  function setDefaultAlbum(albumId) {
    P.setWidgetPref(Store.bundle, 'album', albumId || '', Date.now());
    if (App()) App().changed();
    paint();
    syncIfEnabled(false).catch(() => {});
  }

  function scriptText() {
    const p = prefs();
    return W.generateScriptableCode({
      token: p.token,
      appUrl: resolveAppUrl(),
      projectId: projectId(),
      defaultAlbum: p.album
    });
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        if (okMsg && App()) App().toast(okMsg);
        return true;
      }
    } catch { /* fallback textarea */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      if (okMsg && App()) App().toast(okMsg);
      return true;
    } catch {
      if (App()) App().toast('⚠️ Không sao chép được tự động, hãy tải file .js nhé.');
      return false;
    }
  }

  function copiedMsg(res) {
    if (Store.adminMode) return '📋 Đã copy mã THỬ (dữ liệu mẫu). Muốn dữ liệu thật: thoát Admin rồi copy lại.';
    if (res && res.ok) return '📋 Đã copy mã kèm dữ liệu của bạn! Dán vào Scriptable trên iPhone nhé.';
    return '⚠️ Đã copy mã nhưng dữ liệu chưa lên máy chủ. Hãy đăng nhập Google rồi bấm Đồng bộ ngay.';
  }

  /** Copy ngay lúc bấm (Safari chặn copy nếu chờ mạng trước), rồi mới báo kết quả đồng bộ */
  async function copyThenSync(syncing) {
    const ok = await copyText(scriptText(), '');
    const res = await syncing;
    if (ok && App()) App().toast(copiedMsg(res));
  }

  function downloadScript() {
    const code = scriptText();
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'HaiTrinhN3-Widget.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (App()) App().toast('⬇️ Đã tải file HaiTrinhN3-Widget.js!');
  }

  // ---------------------------------------------------------------------------
  // Popup 1: Lời mời khám phá Widget (Trigger 1 lần khi đạt ≥30p hoặc ≥20 câu)
  // ---------------------------------------------------------------------------
  function ensureDialog(id, cls, titleId) {
    let dlg = document.getElementById(id);
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = id;
      dlg.className = cls;
      if (titleId) dlg.setAttribute('aria-labelledby', titleId);
      document.body.appendChild(dlg);
    }
    return dlg;
  }

  function closeDialog(id) {
    const d = document.getElementById(id);
    if (d && d.open) d.close();
  }

  function markInviteSeen() {
    if (Store.local && !Store.local.widgetPromptSeen) {
      Store.local.widgetPromptSeen = true;
      Store.saveLocal();
    }
  }

  function openInvitePopup(force, triggerOverride) {
    const info = triggerOverride || W.shouldTriggerWidgetPrompt(Store.bundle, Store.local);
    if (!force && !info.show) return false;
    if (!force && document.querySelector('dialog[open]')) return false;
    const snap = buildCurrentSnapshot();
    const copy = W.widgetInviteCopy(snap.crew, info.show ? info : { reason: 'time', minutes: 30, count: 20 });
    const w0 = (snap.wordPool && snap.wordPool[0]) || { k: '解決' };
    const dlg = ensureDialog('widgetInviteDialog', 'stroke-dialog widget-modal widget-invite-dialog', 'widgetInviteTitle');
    dlg.innerHTML = `
      <div class="wm-center">
        <span class="wm-milestone">${esc(copy.badge)}</span>
        <div class="wm-hero">
          <img src="img/crew/${esc(copy.crewId)}.webp" alt="" class="wm-mascot" decoding="async">
          <div class="wm-mini-card" aria-hidden="true">
            <div class="wm-mini-top"><span class="jp">${esc(w0.k)}</span><span class="wm-mini-pill">Từ vựng</span></div>
            <div class="wm-mini-icons">
              <img src="img/crew/${esc(copy.crewId)}.webp" alt="" decoding="async">
              <img src="img/streak/flame-${Math.max(1, snap.flameTier || 3)}.webp" alt="" decoding="async">
            </div>
          </div>
        </div>
        <h2 id="widgetInviteTitle" class="wm-title">${esc(copy.title)}</h2>
        <div class="wm-speech">${esc(copy.body)}</div>
        <div class="wm-pills" aria-hidden="true">
          <span>📖 Từ hôm nay</span>
          <span>❓ Ôn câu đã làm</span>
          <span>🃏 Lật Flashcard</span>
        </div>
        <div class="wm-actions">
          <button class="btn ghost" type="button" data-action="widget-invite-later">Để sau nhé</button>
          <button class="btn primary" type="button" data-action="widget-invite-open-tut">✨ Xem cách cài</button>
        </div>
      </div>`;
    if (!force) markInviteSeen();
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    return true;
  }

  function checkMilestonePrompt() {
    if (Store.adminMode || !Store.canPreview()) return false; // đang thử: chưa mời user thường
    const info = W.shouldTriggerWidgetPrompt(Store.bundle, Store.local);
    if (!info.show) return false;
    setTimeout(() => {
      if (document.querySelector('dialog[open]')) return;
      openInvitePopup(false, info);
    }, 750);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Popup 2: Hướng dẫn cài Widget từng bước (cảnh báo Run Script)
  // ---------------------------------------------------------------------------
  // Hai kiểu widget dùng chung bước 1–5, khác nhau từ bước thêm widget
  let tutMode = 'stack'; // 'stack' = vuốt dọc, 3 widget | 'tabs' = 1 widget, chạm tab
  const TUT_COMMON = [
    ['Cài Scriptable', 'Mở App Store, tìm <b>Scriptable</b> (miễn phí) rồi tải về. Cần iPhone chạy <b>iOS 17 trở lên</b> và Scriptable <b>1.8 trở lên</b>; đã cài từ trước thì bấm <b>Cập nhật</b>.'],
    ['Chuẩn bị dữ liệu trên web', 'Trên iPhone, mở web này bằng <b>Safari</b> và đăng nhập đúng tài khoản Google bạn đang học. Vào <b>Cài đặt → Widget iPhone</b>, bấm <b>Bật kết nối</b>, rồi chọn bộ Flashcard muốn hiện trên widget.'],
    ['Copy mã', 'Bấm <b>Bật &amp; Copy mã</b> ở cuối bảng này. Chờ dòng báo <b>Đã copy mã kèm dữ liệu của bạn</b>. Mã này có khoá riêng của bạn, đừng gửi cho người khác.'],
    ['Dán vào Scriptable', 'Mở Scriptable, bấm <b>+</b> ở góc trên bên phải. Chạm giữ vào vùng trống rồi chọn <b>Dán</b>. Chạm vào tên ở trên cùng, đổi thành <b>Hải Trình N3</b>.<br>Đã cài bản cũ: mở script <b>Hải Trình N3</b> đang có, xoá hết chữ rồi dán mã mới vào.'],
    ['Chạy thử', 'Bấm <b>▶</b> trong Scriptable rồi chọn <b>Chạm tab (1 widget)</b>. Thấy từ vựng và nhân vật trên nền sóng biển là mã mới đã chạy đúng. Bấm <b>Đóng</b>, rồi <b>Done</b> để lưu.']
  ];
  const ADD_WIDGET = 'chạm giữ chỗ trống tới khi các icon rung. Bấm <b>Sửa</b> (hoặc <b>+</b>) ở góc trên → <b>Thêm tiện ích</b> → tìm <b>Scriptable</b> → vuốt tới cỡ <b>Lớn</b> → <b>Thêm tiện ích</b>.';
  const TUT_STEPS = {
    stack: [...TUT_COMMON.slice(0, 4),
      ['Chạy thử và tạo 3 trang', 'Bấm <b>▶</b> trong Scriptable rồi chọn <b>Vuốt dọc: Từ vựng</b>. Thấy thanh dọc bên trái là mã đã chạy đúng, bấm <b>✕</b> để đóng.<br>Bấm <b>▶</b> lần nữa, chọn <b>Tạo 3 widget vuốt dọc</b>. Scriptable tạo thêm 3 script: <b>Hải Trình 1 Từ vựng</b>, <b>Hải Trình 2 Câu hỏi</b>, <b>Hải Trình 3 Thẻ</b>. Chưa thấy trong danh sách thì đóng hẳn Scriptable rồi mở lại.'],
      ['Thêm 3 widget cỡ Lớn', 'Ra màn hình chính, ' + ADD_WIDGET + ' Làm như vậy <b>3 lần</b>. iPhone có thể đặt chúng ở các trang màn hình khác nhau, không sao.<br>Đang có sẵn 1 widget Hải Trình cỡ Lớn thì chỉ cần thêm 2.'],
      ['⚠️ Chọn trang cho từng widget (đừng bỏ qua)', 'Chạm giữ widget → <b>Sửa tiện ích</b> → chạm ô <b>Script</b>, mỗi widget chọn một script:<br>• Widget 1: <b>Hải Trình 1 Từ vựng</b><br>• Widget 2: <b>Hải Trình 2 Câu hỏi</b><br>• Widget 3: <b>Hải Trình 3 Thẻ</b><br>Cả 3 widget đều chọn <b>When Interacting</b>: <b>Run Script</b>. Các ô khác để nguyên. Bấm ra ngoài để lưu.', true],
      ['Chồng 3 widget lại', 'Chạm giữ widget 2, <b>kéo thả đè lên</b> widget 1. Làm tương tự với widget 3. Giờ vuốt lên xuống trên widget để đổi trang.<br>Muốn đổi thứ tự: chạm giữ widget → <b>Sửa ngăn xếp</b>. Ở đó cũng tắt được mục tự xoay, để iPhone không tự đổi trang.']
    ],
    tabs: [...TUT_COMMON,
      ['Thêm widget cỡ Lớn', 'Ra màn hình chính, ' + ADD_WIDGET],
      ['⚠️ Chỉnh widget (đừng bỏ qua)', 'Chạm giữ widget → <b>Sửa tiện ích</b>:<br>• <b>Script</b>: chọn <b>Hải Trình N3</b><br>• <b>When Interacting</b>: chọn <b>Run Script</b><br>• <b>Parameter</b>: để trống<br>Bấm ra ngoài để lưu.', true]
    ]
  };
  const TUT_USE = {
    stack: ['<b>Đổi trang:</b> vuốt lên hoặc xuống trên widget, hoặc chạm thanh dọc bên trái. Chạm thanh dọc chỉ đổi nội dung của widget đang xem, để yên khoảng 10 phút thì về trang cũ.'],
    tabs: ['<b>Đổi tab:</b> chạm <b>Từ vựng</b>, <b>Câu hỏi</b> hoặc <b>Flashcard</b> ở đầu widget rồi chờ 1–2 giây.']
  };
  const TUT_USE_COMMON = [
    '<b>Từ vựng:</b> mỗi ngày một từ mới, bấm <b>←</b> <b>→</b> để xem từ khác.',
    '<b>Câu hỏi:</b> bốc ngẫu nhiên trong các câu bạn đã làm, câu vừa sai gặp nhiều hơn. Chưa làm câu nào thì hiện câu gợi ý.',
    '<b>Flashcard:</b> chạm vào thẻ để lật, chạm tên bộ thẻ để đổi bộ.',
    'Trả lời hay lật thẻ trên widget chỉ để tự ôn, không cộng vào tiến độ hay chuỗi ngày.'
  ];
  const TUT_CARD = [
    'Ở phần Flashcard trên widget, bấm <b>Tạo thẻ</b>. Scriptable mở ra bảng nhập từ, cách đọc và nghĩa. Gõ xong bấm <b>Lưu thẻ</b> rồi về màn hình chính.',
    'Thẻ nằm trong bộ <b>Thẻ của tôi</b>. Widget chưa đổi thì bấm <b>Thẻ tiếp</b> một lần.',
    'Muốn xoá: mở Scriptable, bấm <b>▶</b> ở Hải Trình N3, chọn <b>Xoá thẻ đã tạo</b>.',
    'Thẻ tự viết chỉ nằm trên iPhone này, chưa lên web. Xoá app Scriptable là mất thẻ.'
  ];
  const TUT_UPDATE = [
    'Học thêm trên web: widget tự lấy dữ liệu mới sau khoảng 15–30 phút, tuỳ iPhone. Không cần copy lại mã.',
    'Khi web có bản widget mới, hoặc bạn bấm <b>Đổi mã mới</b>: copy lại mã, mở script <b>Hải Trình N3</b> cũ, xoá hết chữ rồi dán mã mới vào. Dùng kiểu vuốt lên xuống thì bấm <b>▶</b> → <b>Tạo 3 widget vuốt dọc</b> thêm một lần. Thẻ tự viết và widget ngoài màn hình vẫn giữ nguyên.'
  ];
  const TUT_FIX = [
    '<b>Chạm vào viền ngoài cùng thì mở Scriptable:</b> iPhone quy định như vậy, không tắt được. Bên trong widget chỉ có nút <b>Tạo thẻ</b> mở app, vì iPhone không cho gõ chữ trong widget.',
    '<b>Chạm nút không ăn, hoặc mở app Scriptable:</b> kiểm tra lại <b>Run Script</b> ở bước 7, và cập nhật Scriptable lên bản mới nhất. Sau đó mở Scriptable, bấm <b>▶</b>: dòng trên cùng ghi widget đã nhận lần bấm nào chưa.',
    '<b>Hiện "Dữ liệu mẫu, chưa đồng bộ":</b> trên web, đăng nhập Google, vào Cài đặt → Widget iPhone → <b>Đồng bộ ngay</b>. Vẫn vậy thì copy lại mã.',
    '<b>Widget vẫn là giao diện cũ:</b> đang chạy mã cũ. Copy và dán lại mã theo phần Cập nhật ở trên.',
    '<b>Báo phải thêm lại ở cỡ Lớn:</b> xoá widget rồi làm lại bước 6.',
    '<b>Không thấy nhân vật:</b> bật mạng rồi bấm một nút bất kỳ trên widget để tải ảnh.'
  ];

  const TUT_FIX_STACK = [
    '<b>Widget vẫn có thanh tab nằm ngang:</b> ô <b>Script</b> đang chọn <b>Hải Trình N3</b>. Đổi sang một trong 3 script ở bước 5.',
    '<b>Kéo mà không chồng được:</b> cả 3 widget phải cùng cỡ <b>Lớn</b>.'
  ];

  function openTutorialPopup() {
    closeDialog('widgetInviteDialog');
    markInviteSeen();
    const dlg = ensureDialog('widgetTutDialog', 'stroke-dialog widget-modal widget-tut-dialog', 'widgetTutTitle');
    dlg.innerHTML = `
      <div class="row" style="align-items:center;gap:8px">
        <h2 id="widgetTutTitle" style="margin:0;font-size:19px">📱 Cài Widget iPhone</h2>
        <button class="mode-icon" type="button" data-action="widget-tut-close" aria-label="Đóng">✕</button>
      </div>
      <p class="small muted" style="margin:8px 0 4px">Chọn kiểu widget bạn muốn dùng:</p>
      <div class="wp-seg wt-seg">
        ${[['stack', 'Vuốt lên xuống · 3 widget'], ['tabs', 'Chạm tab · 1 widget']].map(([id, l]) => `<button type="button" class="${tutMode === id ? 'on' : ''}" data-action="widget-tut-mode" data-tmode="${id}" aria-pressed="${tutMode === id}">${l}</button>`).join('')}
      </div>
      ${Store.adminMode ? '<p class="small cloud-error">Bạn đang ở Admin nên mã copy ra chỉ có dữ liệu thử. Trước khi làm bước 2, bấm nút <b>⚡ Admin</b> → tab <b>JSON &amp; Dev</b> → <b>Thoát Super Saiyan</b>.</p>' : ''}
      <div class="wt-steps">
        ${TUT_STEPS[tutMode].map(([h, t, warn], i) => `<div class="wt-step${warn ? ' is-warn' : ''}"><span class="wt-num">${i + 1}</span><div><b>${h}</b><p class="small${warn ? '' : ' muted'}">${t}</p></div></div>`).join('')}
      </div>
      <h3 class="wt-sub">Dùng thế nào?</h3>
      <ul class="wt-list small">${[...TUT_USE[tutMode], ...TUT_USE_COMMON].map(t => `<li>${t}</li>`).join('')}</ul>
      <h3 class="wt-sub">Tạo thẻ của riêng bạn</h3>
      <ul class="wt-list small">${TUT_CARD.map(t => `<li>${t}</li>`).join('')}</ul>
      <h3 class="wt-sub">Cập nhật</h3>
      <ul class="wt-list small">${TUT_UPDATE.map(t => `<li>${t}</li>`).join('')}</ul>
      <h3 class="wt-sub">Bị lỗi?</h3>
      <ul class="wt-list small">${(tutMode === 'stack' ? [...TUT_FIX_STACK, ...TUT_FIX] : TUT_FIX).map(t => `<li>${t}</li>`).join('')}</ul>
      <div class="wm-actions">
        <button class="btn" type="button" data-action="widget-preview-open">👁️ Xem thử Widget</button>
        <button class="btn primary" type="button" data-action="widget-enable-copy">🚀 Bật &amp; Copy mã ngay</button>
      </div>`;
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  // ---------------------------------------------------------------------------
  // Popup 3: 👁️ Xem thử Widget sống ngay trên web (tương tác thật 3 Tab)
  // ---------------------------------------------------------------------------
  function resolvePreviewTheme() {
    if (preview.theme === 'light' || preview.theme === 'dark') return preview.theme;
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function highlightTargetHTML(prompt, target) {
    const p = esc(prompt || '');
    const t = esc(target || '');
    if (!t || !p.includes(t)) return p;
    return p.replace(t, `<span class="wp-hl">【${t}】</span>`);
  }

  function renderPreviewCardHTML(snap) {
    const isStack = preview.mode === 'stack';
    const wordPool = (snap.wordPool && snap.wordPool.length) ? snap.wordPool : [{ k: '解決', r: 'かいけつ', hv: 'GIẢI QUYẾT', m: 'giải quyết, tháo gỡ', ex: '問題を解決する', exVi: 'Giải quyết vấn đề' }];
    const quizPool = (snap.quizPool && snap.quizPool.length) ? snap.quizPool : [{ md: 1, p: '道路を横断するときは気をつけてください。', t: '横断', ch: ['おうだん', 'おうたん', 'よこだん', 'よこたん'], ans: 1, w: 0, m: 'băng qua' }];
    const decks = (snap.decks && snap.decks.length) ? snap.decks : [{ id: 'default', name: 'Bộ N3 cốt lõi', cards: wordPool }];

    const pose = `<img src="img/crew-pose/${esc(snap.crew)}-s1.webp" alt="" decoding="async" onerror="this.onerror=null;this.src='img/crew/${esc(snap.crew)}.webp'">`;
    const btn = (act, label, cls, attrs) => `<button type="button" class="wp-btn${cls ? ' ' + cls : ''}" data-action="${act}" ${attrs || ''}>${label}</button>`;
    const at = (list, i) => list[((i % list.length) + list.length) % list.length];

    const tabBar = !isStack ? `
      <div class="wp-tabbar">
        ${[['vocab', 'Từ vựng'], ['quiz', 'Câu hỏi'], ['flash', 'Flashcard']].map(([id, lbl]) =>
          `<button type="button" class="wp-tab${preview.tab === id ? ' on' : ''}" data-action="wp-tab" data-wtab="${id}" aria-pressed="${preview.tab === id}">${lbl}</button>`
        ).join('')}
      </div>` : '';

    // Kiểu vuốt: chạm thanh dọc để đổi trang ngay trong widget
    const rail = isStack ? `
      <div class="wp-rail">
        ${[['vocab', 'Từ vựng', 'book-open'], ['quiz', 'Câu hỏi', 'puzzle'], ['flash', 'Thẻ', 'album']].map(([id, lbl, ic]) => `<button type="button" class="${preview.tab === id ? 'on' : ''}" data-action="wp-tab" data-wtab="${id}" aria-pressed="${preview.tab === id}"><img src="img/ui/${ic}.webp" alt="">${lbl}</button>`).join('')}
      </div>` : '';

    // Giữ bố cục khớp với script trong lib/widget.js (renderTabVocab / renderTabQuiz / renderTabFlash)
    let body = '';
    if (preview.tab === 'vocab') {
      const w = at(wordPool, preview.wordIdx);
      body = `
        <div class="wp-manga">
          <div>
            ${w.r && w.r !== w.k ? `<span class="wp-read jp">${esc(w.r)}</span>` : ''}
            <strong class="jp wp-kanji${w.k.length > 4 ? ' is-long' : ''}">${esc(w.k)}</strong>
            ${w.hv ? `<span class="wp-hv">${esc(w.hv)}</span>` : ''}
          </div>
          ${pose}
        </div>
        <div class="wp-two">
          <div class="wp-panel wp-mean">${esc(w.m)}</div>
          ${w.ex || w.exVi ? `<div class="wp-panel">${w.ex ? `<div class="wp-ex jp">${esc(w.ex)}</div>` : ''}${w.exVi ? `<div class="wp-note">${esc(w.exVi)}</div>` : ''}</div>` : ''}
        </div>
        <div class="wp-foot">
          ${btn('wp-word-prev', '←', 'round', 'aria-label="Từ trước"')}
          <span class="wp-streak">${preview.wordIdx % wordPool.length === 0 ? 'Từ hôm nay' : 'Từ khác'} <img src="img/streak/flame-${snap.flameTier}.webp" alt=""> ${snap.streak} ngày</span>
          ${btn('wp-word-next', '→', 'round', 'aria-label="Từ tiếp"')}
        </div>`;
    } else if (preview.tab === 'quiz') {
      const q = at(quizPool, preview.quizIdx);
      const pick = preview.quizPick;
      const right = pick === q.ans;
      const choices = (q.ch || []).slice(0, 4);
      const long = choices.some(c => c.length > 18);
      const note = [q.t && q.m ? q.t + ': ' + q.m : q.m, q.vi].filter(Boolean);
      body = `
        <div class="wp-qhdr"><b>${snap.quizIsSample ? 'Câu gợi ý' : 'Câu bạn đã làm'}</b><span${q.w > 0 ? ' class="wp-fb bad"' : ''}>${q.w > 0 ? `Đã sai ${q.w} lần · ` : ''}Mondai ${q.md || 1}</span></div>
        <div class="wp-panel wp-qbox"><span class="jp">${highlightTargetHTML(q.p, q.t)}</span>${pick ? note.slice(long ? -1 : 0).map(t => `<span class="wp-note">${esc(t)}</span>`).join('') : long || isStack ? '' : pose}</div>
        <div class="wp-choices${long ? ' is-long' : ''}">
          ${choices.map((c, i) => {
            const n = i + 1;
            const cls = pick ? (n === q.ans ? ' is-ok' : n === pick ? ' is-bad' : '') : '';
            return `<button type="button" class="wp-choice jp${cls}" data-action="wp-quiz-ans" data-ans="${n}">${cls === ' is-ok' ? '✓ ' : cls ? '✕ ' : ''}${esc(c)}</button>`;
          }).join('')}
        </div>
        <div class="wp-foot">
          ${pick ? `<span class="wp-fb ${right ? 'ok' : 'bad'}">${right ? 'Chuẩn rồi!' : 'Đáp án: ' + (long ? 'câu có dấu ✓' : esc(choices[q.ans - 1]))}</span>` : '<span>Chạm một đáp án</span>'}
          ${btn('wp-quiz-next', pick ? 'Câu tiếp' : 'Đổi câu')}
        </div>`;
    } else {
      const deck = at(decks, preview.deckIdx);
      const cards = (deck.cards && deck.cards.length) ? deck.cards : wordPool;
      const idx = preview.cardIdx % cards.length;
      const c = cards[idx];
      body = `
        <div class="wp-foot">
          ${btn('wp-fc-deck', esc(deck.name) + ' ' + (idx + 1) + '/' + cards.length, 'wp-deck', 'aria-label="Đổi bộ thẻ"')}
          ${btn('wp-new-card', 'Tạo thẻ')}
        </div>
        <button type="button" class="wp-fc${preview.flipped ? ' is-back' : ''}" data-action="wp-fc-flip">
          ${preview.flipped
            ? `${c.r && c.r !== c.k ? `<span class="wp-read jp">${esc(c.r)}</span>` : ''}<strong class="wp-fc-kanji jp">${esc(c.k)}</strong>${c.hv ? `<span class="wp-hv">${esc(c.hv)}</span>` : ''}<b>${esc(c.m || '')}</b>${c.ex ? `<span class="wp-ex jp">${esc(c.ex)}</span>` : ''}`
            : `<strong class="wp-fc-kanji jp">${esc(c.k)}</strong><span class="wp-note">Chạm để lật</span>${pose}`}
        </button>
        <div class="wp-foot"><span>${preview.flipped ? 'Mặt sau' : 'Mặt trước'}</span>${btn('wp-fc-next', 'Thẻ tiếp')}</div>`;
    }

    return `<div class="wp-shell${isStack ? ' is-side' : ''}" data-wtheme="${resolvePreviewTheme()}">${tabBar}${rail}${isStack ? `<div class="wp-page">${body}</div>` : body}</div>`;
  }

  function openPreviewPopup(tabOverride) {
    closeDialog('widgetInviteDialog');
    if (tabOverride) preview.tab = tabOverride;
    const snap = buildCurrentSnapshot();
    const decks = (snap.decks && snap.decks.length) ? snap.decks : [];
    const prefIdx = decks.findIndex(d => d.id === snap.defaultAlbum);
    if (prefIdx >= 0 && preview.defAlbum !== snap.defaultAlbum) Object.assign(preview, { defAlbum: snap.defaultAlbum, deckIdx: prefIdx, cardIdx: 0, flipped: false });
    const dlg = ensureDialog('widgetPreviewDialog', 'stroke-dialog widget-modal widget-preview-dialog', 'widgetPreviewTitle');
    const isStack = preview.mode === 'stack';
    const tMode = resolvePreviewTheme();
    dlg.innerHTML = `
      <div class="row" style="align-items:center;gap:8px">
        <h2 id="widgetPreviewTitle" style="margin:0;font-size:18px">👁️ Xem thử Widget</h2>
        <button class="mode-icon" type="button" data-action="widget-preview-close" aria-label="Đóng">✕</button>
      </div>
      <div class="wp-toolbar">
        <div class="wp-seg">
          <button type="button" class="${!isStack ? 'on' : ''}" data-action="wp-mode" data-wmode="tabs">1 widget · 3 tab (chạm)</button>
          <button type="button" class="${isStack ? 'on' : ''}" data-action="wp-mode" data-wmode="stack">Vuốt dọc · 3 widget</button>
        </div>
        <button type="button" class="btn ghost" data-action="wp-theme-toggle" style="padding:5px 10px;font-size:12.5px">${tMode === 'dark' ? '🌙 Tối' : '☀️ Sáng'}</button>
      </div>
      ${isStack ? `<div class="wp-stack-bar"><span class="small muted">↕ Trên iPhone bạn vuốt lên xuống. Ở đây bấm:</span>${[['vocab', 'Trang 1'], ['quiz', 'Trang 2'], ['flash', 'Trang 3']].map(([id, l]) => `<button type="button" class="chip-btn" data-action="wp-tab" data-wtab="${id}" aria-pressed="${preview.tab === id}">${l}</button>`).join('')}</div>` : ''}
      <div class="wp-stage">${renderPreviewCardHTML(snap)}</div>
      <div class="wm-actions">
        <button class="btn" type="button" data-action="widget-tut-open">📖 Hướng dẫn cài</button>
        <button class="btn primary" type="button" data-action="widget-enable-copy">🚀 Bật &amp; Copy mã ngay</button>
      </div>`;
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  function applyAdminPreset(presetName) {
    if (!Store.adminMode || !App()) return;
    const dark = !!(Store.bundle.settings && Store.bundle.settings.dark);
    const keepTok = prefs().token || W.generateToken();
    const next = W.buildAdminPresetBundle(presetName, Store.dev, App().db, Date.now());
    next.settings.dark = dark;
    P.setWidgetPref(next, 'token', keepTok, Date.now());
    Store.replace(next, 'local');
    client.lastAdminPreset = presetName;
    if (root.N3CrewPage && root.N3CrewPage.syncNavGates) root.N3CrewPage.syncNavGates();
    App().render();
    const labels = {
      new: '🌱 User mới (0 câu · Streak 0)',
      active: '🔥 Đang học (12 ngày · Câu hay sai · 2 Album)',
      legend: '💎 Lửa xanh (30 ngày · Zoro · Full)'
    };
    App().toast('📱 Đã nạp Preset Widget: ' + (labels[presetName] || presetName));
    if (root.N3AdminUI && root.N3AdminUI.openPanel) root.N3AdminUI.openPanel('flows');
  }

  // ---------------------------------------------------------------------------
  // Giao diện mục "📱 Widget iPhone" trong Cài đặt (User)
  // ---------------------------------------------------------------------------
  function sectionHTML() {
    if (!Store.canPreview()) return ''; // đang thử: chỉ Admin (và máy đã từng mở Admin) thấy
    const p = prefs();
    const on = W.isValidToken(p.token);
    const snap = buildCurrentSnapshot();
    const albums = A && typeof A.list === 'function' ? A.list(Store.bundle.albums) : [];
    const signedIn = !!(Cloud() && Cloud().state && Cloud().state().user);

    const badge = Store.adminMode
      ? '<span class="chip notify-badge">🔒 Admin Sandbox</span>'
      : on
        ? `<span class="chip notify-badge is-ok">🟢 Đã bật · ${snap.studiedCount} câu đã học</span>`
        : '<span class="chip notify-badge">⚪ Chưa kết nối</span>';

    const syncNote = Store.adminMode
      ? '<p class="small muted">🔒 Đang ở <b>Admin Sandbox</b>: chặn ghi Firestore thật. Dùng bảng Admin để test 3 Preset snapshot.</p>'
      : (!signedIn && on)
        ? '<p class="small cloud-error">Bạn chưa đăng nhập Google — hãy đăng nhập ở mục <b>Tài khoản &amp; đồng bộ</b> phía trên để đẩy dữ liệu sang iPhone.</p>'
        : client.lastError
          ? `<p class="small cloud-error">${esc(client.lastError)}</p>`
          : (on && client.lastSyncAt)
            ? `<p class="small muted">☁️ Đã đồng bộ snapshot lần cuối lúc ${new Date(client.lastSyncAt).toLocaleTimeString('vi-VN')} · ${(JSON.stringify(snap).length / 1024).toFixed(1)} KB</p>`
            : '';

    const controls = !on
      ? `<div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">
          <button class="btn primary" type="button" data-action="widget-enable">📱 Bật kết nối Widget iPhone</button>
          <button class="btn" type="button" data-action="widget-tut-open">📖 Hướng dẫn cài</button>
          <button class="btn ghost" type="button" data-action="widget-preview-open">👁️ Xem thử Widget</button>
        </div>`
      : `<div class="widget-token-box">
          <span class="small muted">Mã kết nối bí mật (chỉ dùng cho iPhone của bạn):</span>
          <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">
            <code id="widgetTokenCode" class="widget-code">${esc(p.token)}</code>
            <button class="btn" type="button" data-action="widget-copy-token">📋 Copy mã kết nối</button>
          </div>
        </div>
        <label class="row setting">
          <span>Bộ Flashcard hiện trên widget</span>
          <select id="widgetAlbumSelect" data-widget-pref="album">
            <option value="" ${!p.album ? 'selected' : ''}>Tự động (Album đầu tiên / Bộ N3 cốt lõi)</option>
            ${albums.map(al => `<option value="${esc(al.id)}" ${al.id === p.album ? 'selected' : ''}>${esc(al.name)} (${al.count} từ)</option>`).join('')}
          </select>
        </label>
        <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">
          <button class="btn primary" type="button" data-action="widget-download">⬇️ Tải HaiTrinhN3-Widget.js</button>
          <button class="btn" type="button" data-action="widget-copy-script">📋 Copy mã Scriptable</button>
          <button class="btn" type="button" data-action="widget-tut-open">📖 Hướng dẫn cài</button>
          <button class="btn ghost" type="button" data-action="widget-preview-open">👁️ Xem thử Widget</button>
          <button class="btn ghost" type="button" data-action="widget-sync" ${client.syncing ? 'disabled' : ''}>${client.syncing ? '⏳ Đang đồng bộ…' : '🔄 Đồng bộ ngay'}</button>
          <button class="btn ghost" type="button" data-action="widget-regen">🔑 Đổi mã mới</button>
          <button class="btn ghost" type="button" data-action="widget-disable">Tắt kết nối</button>
        </div>`;

    return `
      <div class="row" style="align-items:center">
        <h2>📱 Widget iPhone (Scriptable)</h2>
        <span class="chip">🧪 Đang thử · chỉ Admin thấy</span>
        ${badge}
      </div>
      <p class="muted small">Đưa <b>Từ vựng hôm nay + Nhân vật</b>, <b>Câu hỏi ôn từ lịch sử đã học</b> và <b>Flashcard lật mặt</b> ra màn hình chính iPhone (tự đổi Sáng/Tối · chạy miễn phí trên Firebase Spark).</p>
      ${syncNote}
      ${controls}
      <p class="small muted">Có 2 kiểu: <b>vuốt lên xuống</b> (3 widget chồng lên nhau) hoặc <b>chạm tab</b> (1 widget). Cách cài từng kiểu có trong <b>Hướng dẫn cài</b>.</p>`;
  }

  // ---------------------------------------------------------------------------
  // Khung Preview & 3 Preset test trong Admin Sandbox
  // ---------------------------------------------------------------------------
  function adminSectionHTML() {
    const snap = buildCurrentSnapshot();
    const json = JSON.stringify(snap, null, 2);
    const kb = (json.length / 1024).toFixed(1);
    return `
      <div class="admin-sec" id="admWidgetSec">
        <div class="admin-sec-title">
          <span>📱 6. Preview &amp; Test Widget iPhone (Snapshot + 3 Preset + Tutorial)</span>
          <span class="small muted">🔒 Chặn ghi Firestore thật</span>
        </div>
        <div class="admin-grid-3">
          <button class="btn ${client.lastAdminPreset === 'new' ? 'primary' : ''}" data-action="admin-widget-preset" data-wpreset="new">🌱 User mới (0 câu)</button>
          <button class="btn ${client.lastAdminPreset === 'active' ? 'primary' : ''}" data-action="admin-widget-preset" data-wpreset="active">🔥 Đang học (12 ngày)</button>
          <button class="btn ${client.lastAdminPreset === 'legend' ? 'primary' : ''}" data-action="admin-widget-preset" data-wpreset="legend">💎 Lửa xanh (30 ngày)</button>
        </div>
        <div class="admin-grid-3" style="margin-top:8px">
          <button class="btn" data-action="admin-widget-invite">💬 Test Popup mời</button>
          <button class="btn" data-action="admin-widget-tut">📖 Test hướng dẫn</button>
          <button class="btn primary" data-action="admin-widget-preview">👁️ Xem thử Widget</button>
        </div>
        <div class="admin-status" style="margin:8px 0">
          <span>NV: <b>${esc(snap.crew)}</b></span>
          <span>🔥 Streak <b>${snap.streak}</b> (bậc ${snap.flameTier})</span>
          <span>❓ Đã học: <b>${snap.studiedCount}</b> (${snap.quizIsSample ? 'dùng câu mẫu' : 'từ lịch sử'})</span>
          <span>🃏 <b>${snap.decks.length}</b> bộ thẻ</span>
          <span>📦 <b>${kb} KB</b></span>
        </div>
        <textarea id="admWidgetJson" class="admin-json" readonly spellcheck="false" style="min-height:110px">${esc(json)}</textarea>
        <div class="row" style="margin-top:8px;justify-content:flex-start;gap:8px;flex-wrap:wrap">
          <button class="btn" data-action="admin-widget-copy-json">📋 Copy Snapshot JSON</button>
          <button class="btn" data-action="widget-copy-script">📋 Copy Scriptable (.js)</button>
        </div>
      </div>`;
  }

  function paint() {
    const el = document.getElementById('widgetSection');
    if (el) el.innerHTML = sectionHTML();
  }

  document.addEventListener('change', ev => {
    const t = ev.target;
    if (!t || !t.dataset || t.dataset.widgetPref !== 'album') return;
    setDefaultAlbum(t.value);
  });

  function registerHandlers() {
    const a = App();
    if (!a || !a.handlers) return;
    Object.assign(a.handlers, {
      'widget-enable': () => enable(false),
      'widget-enable-copy': async () => {
        await copyThenSync(enable(true));
      },
      'widget-regen': () => regenerate(),
      'widget-disable': () => disable(),
      'widget-sync': () => syncIfEnabled(true),
      'widget-copy-token': () => copyText(prefs().token, '📋 Đã sao chép mã Widget bí mật!'),
      'widget-copy-script': async () => {
        await copyThenSync(syncIfEnabled(false));
      },
      'widget-download': () => downloadScript(),
      'widget-invite-later': () => { markInviteSeen(); closeDialog('widgetInviteDialog'); },
      'widget-invite-open-tut': () => openTutorialPopup(),
      'widget-tut-open': () => { closeDialog('widgetPreviewDialog'); openTutorialPopup(); },
      'widget-tut-mode': el => { tutMode = el.dataset.tmode === 'tabs' ? 'tabs' : 'stack'; openTutorialPopup(); },
      'widget-tut-close': () => closeDialog('widgetTutDialog'),
      'widget-preview-open': () => { closeDialog('widgetTutDialog'); openPreviewPopup(); },
      'widget-preview-close': () => closeDialog('widgetPreviewDialog'),
      // Tương tác bên trong bộ Xem thử Widget sống
      'wp-mode': el => { preview.mode = el.dataset.wmode === 'stack' ? 'stack' : 'tabs'; openPreviewPopup(); },
      'wp-theme-toggle': () => { preview.theme = resolvePreviewTheme() === 'dark' ? 'light' : 'dark'; openPreviewPopup(); },
      'wp-tab': el => { preview.tab = el.dataset.wtab || 'vocab'; openPreviewPopup(); },
      'wp-word-next': () => { preview.wordIdx++; openPreviewPopup(); },
      'wp-word-prev': () => { preview.wordIdx--; openPreviewPopup(); },
      'wp-quiz-ans': el => { if (!preview.quizPick) preview.quizPick = Number(el.dataset.ans) || 1; openPreviewPopup(); },
      'wp-quiz-next': () => { preview.quizIdx += 1 + Math.floor(Math.random() * 5); preview.quizPick = 0; openPreviewPopup(); },
      'wp-fc-flip': () => { preview.flipped = !preview.flipped; openPreviewPopup(); },
      'wp-fc-next': () => { preview.cardIdx++; preview.flipped = false; openPreviewPopup(); },
      'wp-fc-deck': () => { preview.deckIdx++; preview.cardIdx = 0; preview.flipped = false; openPreviewPopup(); },
      'wp-new-card': () => a.toast('Trên iPhone, nút này mở Scriptable để bạn gõ từ, cách đọc và nghĩa.'),
      // Admin Sandbox
      'admin-widget-preset': el => applyAdminPreset(el.dataset.wpreset || 'active'),
      'admin-widget-invite': () => { if (root.N3AdminUI) root.N3AdminUI.closePanel(); openInvitePopup(true); },
      'admin-widget-tut': () => { if (root.N3AdminUI) root.N3AdminUI.closePanel(); openTutorialPopup(); },
      'admin-widget-preview': () => { if (root.N3AdminUI) root.N3AdminUI.closePanel(); openPreviewPopup('vocab'); },
      'admin-widget-copy-json': () => copyText(JSON.stringify(buildCurrentSnapshot(), null, 2), '📋 Đã sao chép Snapshot JSON!')
    });
  }
  registerHandlers();

  root.N3WidgetClient = Object.assign(client, {
    prefs,
    buildCurrentSnapshot,
    syncIfEnabled,
    enable,
    regenerate,
    disable,
    setDefaultAlbum,
    scriptText,
    downloadScript,
    checkMilestonePrompt,
    openInvitePopup,
    openTutorialPopup,
    openPreviewPopup,
    applyAdminPreset,
    sectionHTML,
    adminSectionHTML,
    paint,
    registerHandlers
  });
})(typeof window !== 'undefined' ? window : globalThis);
