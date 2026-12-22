/**
 * Mở web lần đầu (bản 2.0): [Đăng nhập Google bắt buộc] → [Thiết lập 4 bước] → Trang chủ.
 *
 * - Hộp thoại #gateDialog chặn (không đóng bằng Esc / bấm ra ngoài).
 * - Chỉ bỏ qua bước đăng nhập khi FIREBASE_CONFIG = null (web chạy chỉ-trên-máy).
 * - Máy đã từng đăng nhập (n3mondai-local.signedIn) mà mất mạng / Firebase lỗi → vẫn cho học (offline), không chặn.
 * - Thiết lập (wizard) hiện khi profile.onboarded chưa true; người dùng cũ gặp 1 lần, điền sẵn giá trị đang có.
 * cloud.js gọi: onAuth(user | null), onSynced(), onCloudError(message), onAuthError(message).
 */
(function (root) {
  'use strict';

  const U = root.N3Util, A = root.N3Art, P = root.N3Progress, Plan = root.N3Plan, Store = root.N3Store;
  const esc = U.esc;
  const App = () => root.N3App;
  const Cloud = () => root.N3Cloud;
  const $ = id => document.getElementById(id);

  const st = {
    mode: '',            // '' | 'login' | 'wizard'
    login: 'loading',    // loading | ready | error | busy
    error: '',
    step: 0,
    draft: null,
    waitingSync: false,
    after: null          // gọi khi xong hết (vd hỏi "Làm tiếp?")
  };

  const dialog = () => $('gateDialog');
  const isOpen = () => !!(dialog() && dialog().open);

  function show() {
    const dlg = dialog();
    if (!dlg.open) dlg.showModal();
  }
  function hide() {
    const dlg = dialog();
    st.mode = '';
    if (dlg && dlg.open) dlg.close();
  }

  // ===========================================================================
  // Đăng nhập
  // ===========================================================================
  function localSummary() {
    const b = Store.bundle;
    const q = Object.keys(b.q).length, cards = Object.keys(b.srs).length;
    return q || cards ? { q, cards } : null;
  }

  function loginHTML() {
    const S = st.login;
    const local = localSummary();
    const btn = S === 'busy'
      ? '<button class="btn google-btn big" disabled>⏳ Đang tải tiến độ của bạn…</button>'
      : `<button class="btn google-btn big" data-gate="signin" ${S === 'ready' ? '' : 'disabled'}><span class="g-logo" aria-hidden="true">G</span> ${S === 'loading' ? 'Đang kết nối…' : 'Đăng nhập bằng Google'}</button>`;
    const fileWarn = location.protocol === 'file:' ? '<p class="small gate-error">Đang mở file trực tiếp (file://) — Google không cho đăng nhập. Hãy mở qua http://localhost hoặc trang web.</p>' : '';
    return `<div class="gate-head"><span class="face gate-face">${A.face('chiikawa', 2)}</span>
        <div><h2 id="gateTitle">Chào bạn! Mình là Chiikawa <img src="img/sunny-boat.webp" alt="" class="gomu-ic" aria-hidden="true"></h2><p class="muted">Đăng nhập để bắt đầu hải trình N3 nhé.</p></div></div>
      <ul class="gate-why">
        <li><img src="img/ui/cloud.webp" alt="" class="gomu-ic" aria-hidden="true"> Tiến độ được <b>lưu vào tài khoản</b> — đổi máy, xoá trình duyệt cũng không mất.</li>
        <li>📱💻 Học tiếp trên <b>điện thoại và máy tính</b>, tự đồng bộ.</li>
        <li><img src="img/ui/target.webp" alt="" class="gomu-ic" aria-hidden="true"> Lưu mục tiêu học: kỳ thi, số phút mỗi ngày, lộ trình.</li>
      </ul>
      ${local ? `<p class="small gate-note">📦 Máy này đang có tiến độ: <b>${local.q} câu đã làm · ${local.cards} thẻ</b>. Đăng nhập xong sẽ được chuyển lên tài khoản, không mất gì.</p>` : ''}
      ${fileWarn}
      <div class="gate-actions">${btn}</div>
      <div id="gateStatus" role="status" aria-live="polite">${st.error ? `<p class="gate-error">${esc(st.error)}</p>
        <button class="btn" data-gate="retry">↻ Thử lại</button>` : ''}</div>
      <p class="small muted">Chỉ dùng tên, ảnh đại diện và email Google để hiện trên web và lưu tiến độ của riêng bạn.</p>`;
  }

  function showLogin() {
    st.mode = 'login';
    paint();
    show();
  }

  function paint() {
    const box = $('gateBody');
    if (!box) return;
    box.innerHTML = st.mode === 'login' ? loginHTML() : st.mode === 'wizard' ? wizardHTML() : '';
    dialog().classList.toggle('is-wizard', st.mode === 'wizard');
  }

  // ===========================================================================
  // Thiết lập (wizard)
  // ===========================================================================
  const STEPS = ['Kỳ thi', 'Thời gian', 'Nhịp lộ trình', 'Bạn đồng hành'];
  const MIN_NOTE = { 10: 'Nhẹ nhàng', 15: 'Vừa sức', 20: 'Chăm chỉ', 30: 'Tăng tốc', 45: 'Nước rút' };

  function totalStages() {
    const db = App().db;
    let n = 0;
    for (let m = 1; m <= 5; m++) n += Plan.stageCount(db.mondai[m].sets.reduce((s, set) => s + set.questions.length, 0));
    return n;
  }
  const doneStages = () => Object.values(Store.bundle.path).filter(r => r.done).length;

  function newDraft() {
    const s = Store.bundle.settings, now = Date.now();
    const left = Plan.daysLeft(s.examMonth, s.examYear, now);
    const exam = left != null && left >= 0 ? { month: s.examMonth, year: s.examYear } : Plan.defaultExam(now);
    const remaining = totalStages() - doneStages();
    // đã từng thiết lập → giữ nhịp đang dùng; chưa → theo gợi ý
    const kept = P.onboarded(Store.bundle);
    const pace = kept ? s.pathPerDay : Plan.suggestPace(remaining, Plan.daysLeft(exam.month, exam.year, now)).pace;
    return { month: exam.month, year: exam.year, dailyMin: s.dailyMin, pace, paceTouched: kept, crew: A.CREW[Store.bundle.game.companion[0]] ? Store.bundle.game.companion[0] : 'luffy' };
  }

  function fmtDate(ts) {
    const d = new Date(ts);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  function radio(group, value, checked, inner, extra) {
    return `<button type="button" role="radio" class="pick" data-gate="pick" data-group="${group}" data-value="${value}" aria-checked="${checked}" tabindex="${checked ? 0 : -1}" ${extra || ''}>${inner}</button>`;
  }

  function stepExam(d) {
    const now = Date.now(), y = new Date(now).getFullYear();
    const left = Plan.daysLeft(d.month, d.year, now);
    const when = Plan.examDate(d.month, d.year);
    const note = left < 0 ? '<p class="gate-error">Kỳ thi này đã qua — hãy chọn kỳ sau.</p>'
      : `<p class="gate-big">Còn <b>${left}</b> ngày <small class="muted">· Chủ nhật ${fmtDate(when)}</small></p>
        ${left < Plan.REVIEW_BUFFER_DAYS ? '<p class="small gate-warn">Chưa tới 30 ngày — nên tập trung ôn và thi thử.</p>' : ''}`;
    return `<h2 id="gateTitle">📅 Bạn thi JLPT N3 kỳ nào?</h2>
      <p class="muted">Kỳ thi JLPT ở Việt Nam vào Chủ nhật đầu tiên của tháng 7 và tháng 12.</p>
      <div class="pick-row" role="radiogroup" aria-label="Tháng thi">${Plan.EXAM_MONTHS.map(m => radio('month', m, d.month === m, `<strong>Tháng ${m}</strong>`)).join('')}</div>
      <label class="row gate-year">Năm thi <select data-gate="year">${[y, y + 1, y + 2].map(v => `<option value="${v}" ${v === d.year ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      ${note}`;
  }

  function stepMinutes(d) {
    return `<h2 id="gateTitle"><img src="img/ui/timer.webp" alt="" class="gomu-ic" aria-hidden="true"> Mỗi ngày bạn học bao lâu?</h2>
      <p class="muted">Web đếm thời gian học thực (đang làm bài, ôn thẻ, tự viết) — không tính lúc để máy đó.</p>
      <div class="pick-grid" role="radiogroup" aria-label="Số phút mỗi ngày">${Plan.DAILY_MIN_OPTIONS.map(m => radio('dailyMin', m, d.dailyMin === m, `<strong>${m}</strong><span>phút</span><small>${MIN_NOTE[m]}</small>`)).join('')}</div>`;
  }

  function stepPace(d) {
    const now = Date.now();
    const total = totalStages(), remaining = total - doneStages();
    const left = Plan.daysLeft(d.month, d.year, now);
    const sug = Plan.suggestPace(remaining, left != null && left >= 0 ? left : null);
    const finish = p => fmtDate(now + sug.finishDays[p] * Plan.DAY);
    return `<h2 id="gateTitle"><img src="img/nav/lo-trinh.webp" alt="" class="gomu-ic" aria-hidden="true"> Mỗi ngày đi mấy chặng?</h2>
      <p class="muted">Lộ trình có <b>${total} chặng</b> (20 câu / chặng, Mondai 1 → 5)${remaining < total ? `, còn ${remaining}` : ''}. Gợi ý: học xong trước kỳ thi ít nhất 30 ngày để ôn và thi thử.</p>
      <div class="pick-grid three" role="radiogroup" aria-label="Số chặng mỗi ngày">${Plan.PACE_OPTIONS.map(p => radio('pace', p, d.pace === p,
        `${p === sug.pace ? '<em class="pick-tag">Gợi ý</em>' : ''}<strong>${p}</strong><span>chặng/ngày</span><small>xong ~${finish(p)}</small>`)).join('')}</div>
      ${sug.tight ? '<p class="small gate-warn">Thời gian khá gấp — 3 chặng/ngày vẫn chưa kịp xong trước 30 ngày. Cố gắng hết sức và ưu tiên thi thử nhé!</p>' : ''}`;
  }

  function stepCrew(d) {
    return `<h2 id="gateTitle">🐾 Chọn bạn đồng hành</h2>
      <p class="muted">Bạn đồng hành cổ vũ khi bạn trả lời và lớn lên theo cấp của bạn. Đổi lại được trong Cài đặt.</p>
      <div class="crew" role="radiogroup" aria-label="Bạn đồng hành">${Object.entries(A.CREW).map(([id, c]) =>
        `<button type="button" role="radio" data-gate="pick" data-group="crew" data-value="${id}" aria-checked="${d.crew === id}" aria-pressed="${d.crew === id}" tabindex="${d.crew === id ? 0 : -1}"><span class="face">${A.face(id, 2)}</span>${c.name}<span class="jp small" lang="ja">${c.jp}</span></button>`).join('')}</div>
      <p class="bubble">${esc(A.CREW[d.crew] ? A.CREW[d.crew].hi : '')}</p>`;
  }

  function wizardHTML() {
    const d = st.draft, i = st.step;
    const body = [stepExam, stepMinutes, stepPace, stepCrew][i](d);
    const last = i === STEPS.length - 1;
    const left = Plan.daysLeft(d.month, d.year, Date.now());
    const blocked = i === 0 && (left == null || left < 0);
    return `<div class="wiz-top"><span class="small muted">Bước ${i + 1}/${STEPS.length} · ${STEPS[i]}</span>
        <div class="bar" role="progressbar" aria-label="Tiến độ thiết lập" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${i + 1}"><span style="width:${100 * (i + 1) / STEPS.length}%"></span></div></div>
      <div class="wiz-body">${body}</div>
      <div class="row wiz-nav">${i ? '<button class="btn" data-gate="back">← Quay lại</button>' : '<span></span>'}
        <button class="btn primary" data-gate="${last ? 'finish' : 'next'}" ${blocked ? 'disabled' : ''}>${last ? '<img src="img/sunny-boat.webp" alt="" class="gomu-ic" aria-hidden="true"> Ra khơi!' : 'Tiếp →'}</button></div>`;
  }

  function showWizard() {
    st.mode = 'wizard';
    st.step = 0;
    st.draft = newDraft();
    paint();
    show();
    focusStep();
  }

  function focusStep() {
    const el = dialog().querySelector('[role=radio][aria-checked=true]') || dialog().querySelector('.wiz-nav .primary');
    if (el) el.focus({ preventScroll: true });
  }

  function finishWizard() {
    const b = Store.bundle, d = st.draft;
    const set = (k, v) => { if (b.settings[k] !== v) P.setSetting(b, k, v); };
    set('examMonth', d.month);
    set('examYear', d.year);
    set('dailyMin', d.dailyMin);
    set('pathPerDay', d.pace);
    if (b.game.companion[0] !== d.crew) P.setPref(b, 'companion', d.crew);
    P.setOnboarded(b, true);
    Store.changed();
    hide();
    const app = App();
    app.navigate('home');
    app.toast(`⛵ Ra khơi! Mục tiêu: ${d.dailyMin} phút · ${d.pace} chặng mỗi ngày`);
    app.announce(`Đã lưu mục tiêu: thi ${Plan.examLabel(d.month, d.year)}, ${d.dailyMin} phút mỗi ngày, ${d.pace} chặng mỗi ngày.`);
    done();
  }

  // ===========================================================================
  // Luồng
  // ===========================================================================
  function done() {
    const fn = st.after;
    st.after = null;
    if (fn) fn();
  }

  function wizardIfNeeded() {
    if (!P.onboarded(Store.bundle)) showWizard();
    else { hide(); done(); }
  }

  /** Gọi 1 lần khi app đã tải xong dữ liệu đề. after: việc làm khi xong đăng nhập + thiết lập */
  function start(after) {
    st.after = after || null;
    const cloud = Cloud();
    if (!cloud || !cloud.configured()) return wizardIfNeeded();
    const state = cloud.state();
    if (state.user) {
      // đã đăng nhập sẵn (khôi phục phiên) — chờ lần gộp đầu nếu chưa xong
      if (state.firstSyncDone) wizardIfNeeded();
      else { st.waitingSync = true; }
      return;
    }
    if (Store.local.signedIn) {
      // máy đã từng đăng nhập: đợi Firebase khôi phục phiên (onAuth). Mất mạng / Firebase lỗi → cho học tiếp.
      st.waitingSync = true;
      return;
    }
    st.login = state.sdkReady ? 'ready' : 'loading';
    showLogin();
  }

  // --- cloud.js gọi vào ---
  function onAuth(user) {
    if (user) {
      if (st.mode === 'login') { st.login = 'busy'; st.error = ''; paint(); }
      st.waitingSync = true;
    } else {
      st.waitingSync = false;
      st.login = 'ready';
      if (App() && App().db) showLogin();
    }
  }

  function onSynced(info) {
    if (!st.waitingSync && st.mode !== 'login') return;
    st.waitingSync = false;
    if (info && info.moved && App()) App().toast('☁️ Đã chuyển tiến độ trên máy này lên tài khoản');
    if (App() && App().db) wizardIfNeeded();
  }

  function onCloudError(message) {
    if (st.mode === 'login') { st.login = 'error'; st.error = message; paint(); return; }
    // máy đã từng đăng nhập, đang chờ khôi phục phiên → cho học offline
    if (st.waitingSync) { st.waitingSync = false; if (App() && App().db) wizardIfNeeded(); }
  }

  function onReady() {
    if (st.mode === 'login' && st.login !== 'busy') { st.login = 'ready'; st.error = ''; paint(); }
  }

  function onAuthError(message) {
    if (st.mode !== 'login') return false;
    st.login = 'ready';
    st.error = message;
    paint();
    return true;
  }

  // ===========================================================================
  // Sự kiện
  // ===========================================================================
  function act(btn) {
    const a = btn.dataset.gate;
    if (a === 'signin') { st.error = ''; paint(); Cloud().signIn(); }
    else if (a === 'retry') { st.error = ''; st.login = 'loading'; paint(); Cloud().retry(); }
    else if (a === 'pick') {
      const g = btn.dataset.group, v = btn.dataset.value;
      st.draft[g] = g === 'crew' ? v : Number(v);
      if (g === 'pace') st.draft.paceTouched = true;
      paint();
      const again = dialog().querySelector(`[data-group="${g}"][data-value="${v}"]`);
      if (again) again.focus({ preventScroll: true });
    } else if (a === 'next') {
      st.step = Math.min(STEPS.length - 1, st.step + 1);
      if (st.step === 2 && !st.draft.paceTouched) {
        // chưa tự chọn nhịp → theo gợi ý của kỳ thi vừa chọn ở bước 1
        const left = Plan.daysLeft(st.draft.month, st.draft.year, Date.now());
        st.draft.pace = Plan.suggestPace(totalStages() - doneStages(), left != null && left >= 0 ? left : null).pace;
      }
      paint();
      focusStep();
    }
    else if (a === 'back') { st.step = Math.max(0, st.step - 1); paint(); focusStep(); }
    else if (a === 'finish') finishWizard();
  }

  let wired = false;
  function wire() {
    if (wired || !dialog()) return;
    wired = true;
    const dlg = dialog();
    dlg.addEventListener('cancel', ev => ev.preventDefault());   // không đóng bằng Esc
    // Chrome chỉ cho chặn Esc khi trang đã có thao tác của người dùng → nếu vẫn bị đóng ngoài ý muốn thì mở lại ngay
    dlg.addEventListener('close', () => { if (st.mode && !dlg.open) dlg.showModal(); });
    dlg.addEventListener('click', ev => {
      const b = ev.target.closest('[data-gate]');
      if (b && b.tagName === 'BUTTON' && !b.disabled) act(b);
    });
    dlg.addEventListener('change', ev => {
      if (ev.target.dataset.gate === 'year') { st.draft.year = Number(ev.target.value); paint(); const y = dlg.querySelector('[data-gate=year]'); if (y) y.focus(); }
    });
    dlg.addEventListener('keydown', ev => {
      if (st.mode !== 'wizard') return;
      const t = ev.target;
      if (ev.key === 'Enter' && !(t.tagName === 'BUTTON' && t.dataset.gate !== 'pick') && t.tagName !== 'SELECT') {
        ev.preventDefault();
        const primary = dlg.querySelector('.wiz-nav .primary');
        if (primary && !primary.disabled) act(primary);
      } else if (t.getAttribute('role') === 'radio' && /^Arrow(Left|Right|Up|Down)$/.test(ev.key)) {
        ev.preventDefault();
        const group = [...dlg.querySelectorAll(`[role=radio][data-group="${t.dataset.group}"]`)];
        const i = group.indexOf(t), step = /Left|Up/.test(ev.key) ? -1 : 1;
        act(group[(i + step + group.length) % group.length]);
      }
    });
  }

  root.N3Onboard = {
    start, onAuth, onSynced, onCloudError, onAuthError, onReady, isOpen, showWizard,
    get mode() { return st.mode; }, _state: st, _wire: wire
  };
  if (document.readyState !== 'loading') wire(); else document.addEventListener('DOMContentLoaded', wire);
})(typeof window !== 'undefined' ? window : globalThis);
