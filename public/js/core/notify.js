/**
 * Quản lý Web Push Notification phía trình duyệt (gắn với lib/notify.js, sw.js và Cloudflare Worker).
 * - Hiển thị thẻ "🔔 Nhắc học hằng ngày" trong Cài đặt + hướng dẫn 2 bước cho Safari iOS.
 * - Gợi ý mềm 1 lần sau khi hoàn thành 1 trong 4 mốc học chuẩn.
 * - Tự đồng bộ trạng thái Smart Skip (lastStudiedDay, streak, bossPlays, crewId) lên Cloudflare Worker.
 * - Hỗ trợ Admin Sandbox bắn thử 0s (local SW) và bắn Push thật trễ 15s (qua Worker).
 */
(function (root) {
  'use strict';

  const N = root.N3Notify;
  const Store = root.N3Store;
  const U = root.N3Util;
  const P = root.N3Progress;
  const esc = U.esc;

  const client = {
    simulateIOS: false,
    busy: false,
    lastError: ''
  };

  const App = () => root.N3App;
  const cfg = () => root.NOTIFY_WORKER_CONFIG || { workerUrl: '', vapidPublicKey: '' };
  const workerReady = () => !!(cfg().workerUrl && cfg().vapidPublicKey);

  function prefs() {
    if (!Store.local) return Object.assign({}, N.DEFAULT_PREFS);
    if (!Store.local.notify || typeof Store.local.notify !== 'object') {
      Store.local.notify = Object.assign({}, N.DEFAULT_PREFS, {
        tzOffsetMin: -new Date().getTimezoneOffset(),
        promptDismissed: false,
        lastStudiedDay: '',
        paused: false
      });
    }
    return Store.local.notify;
  }

  function savePrefs() {
    if (Store.saveLocal) Store.saveLocal();
  }

  const isStandalone = () => !!((root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function supportState() {
    if (client.simulateIOS) return 'ios-safari';
    if (isIOS() && !isStandalone()) return 'ios-safari';
    if (!('Notification' in root) || !('serviceWorker' in navigator)) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return 'ready';
  }

  function urlBase64ToUint8Array(base64String) {
    const pad = '='.repeat((4 - (base64String.length % 4)) % 4);
    const b64 = (base64String + pad).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(b64);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function latestActiveDay(b) {
    if (!P.activeDays) return '';
    const days = [...P.activeDays(b)].sort();
    return days.length ? days[days.length - 1] : '';
  }

  function currentSnapshot() {
    const p = prefs();
    const b = Store.bundle || P.empty();
    const dayKey = U.dayKey();
    const days = P.activeDays ? P.activeDays(b) : [];
    const streak = U.streak ? U.streak(days, new Date()) : 0;
    const bundleDay = latestActiveDay(b);
    const lastStudiedDay = bundleDay && (!p.lastStudiedDay || bundleDay > p.lastStudiedDay) ? bundleDay : (p.lastStudiedDay || '');
    const crewId = (root.N3CrewPage && root.N3CrewPage.activeCrewId) ? root.N3CrewPage.activeCrewId() : (b.settings && b.settings.companion) || 'luffy';
    const gates = root.N3Crew && root.N3Crew.featureGates ? root.N3Crew.featureGates(b) : null;
    const bossFeatureOpen = !(root.N3CrewPage && root.N3CrewPage.isComingSoon && root.N3CrewPage.isComingSoon('boss'));
    const bossUnlocked = !!(gates && gates.boss && gates.boss.unlocked);
    const gb = (b.game && b.game.boss) || {};
    const bossDay = gb.lastDay || gb.day || '';
    const bossPlaysCount = bossDay === dayKey ? Number(gb.dayPlays || (gb.dayRewardedPart ? 1 : 0)) : 0;
    const bossObj = root.N3Boss && root.N3Boss.bossForDay ? root.N3Boss.bossForDay(new Date()) : null;
    return {
      deviceId: Store.dev || 'local',
      enabled: !!p.enabled,
      hour: Number(p.hour != null ? p.hour : 20),
      minute: Number(p.minute != null ? p.minute : 0),
      streakRescue: p.streakRescue !== false,
      bossRemind: p.bossRemind !== false,
      tzOffsetMin: -new Date().getTimezoneOffset(),
      paused: !!p.paused,
      subscribedDay: p.subscribedDay || (p.enabled ? dayKey : ''),
      lastStudiedDay,
      streak,
      crewId: N.resolveCrew(crewId),
      bossUnlocked,
      bossFeatureOpen,
      bossPlaysDay: bossDay,
      bossPlaysCount,
      bossName: (bossObj && bossObj.name) || 'Buggy'
    };
  }

  async function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    try {
      const u = root.N3Cloud && typeof root.N3Cloud.state === 'function' ? root.N3Cloud.state().user : null;
      if (u && typeof u.getIdToken === 'function') {
        const token = await u.getIdToken();
        if (token) h.Authorization = 'Bearer ' + token;
      }
    } catch { /* bỏ qua nếu chưa đăng nhập */ }
    return h;
  }

  async function ensurePushSubscription() {
    if (!('serviceWorker' in navigator) || !('PushManager' in root)) return null;
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return null;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && workerReady()) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg().vapidPublicKey)
      });
    }
    return sub;
  }

  async function syncWithWorker(forceSubscribe) {
    if (!workerReady() || Store.adminMode) return { ok: false, skipped: true };
    const p = prefs();
    if (!p.enabled && !forceSubscribe) return { ok: false, skipped: true };
    try {
      const sub = await ensurePushSubscription();
      if (!sub) throw new Error('trình duyệt chưa cấp đăng ký Push');
      const snap = currentSnapshot();
      const headers = await authHeaders();
      const res = await fetch(cfg().workerUrl.replace(/\/+$/, '') + '/api/subscribe', {
        method: 'POST',
        headers,
        body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub, state: snap })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      client.lastError = '';
      return { ok: true };
    } catch (e) {
      client.lastError = 'Chưa đồng bộ được lịch Push (' + (e && e.message || 'lỗi mạng') + ').';
      return { ok: false, error: client.lastError };
    }
  }

  async function enable() {
    if (client.busy) return false;
    const st = supportState();
    if (st === 'ios-safari') {
      if (App()) App().toast('🍎 Trên iPhone/iPad: hãy bấm Chia sẻ → Thêm vào MH chính trước nhé!');
      return false;
    }
    if (st === 'unsupported') {
      if (App()) App().toast('Trình duyệt này chưa hỗ trợ Thông báo web.');
      return false;
    }
    client.busy = true;
    client.lastError = '';
    paint();
    try {
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm !== 'granted') {
        prefs().enabled = false;
        savePrefs();
        if (App()) App().toast('Bạn đã từ chối quyền thông báo. Có thể bật lại trong cài đặt trình duyệt.');
        return false;
      }
      const p = prefs();
      p.enabled = true;
      p.paused = false;
      p.promptDismissed = true;
      p.subscribedDay = U.dayKey();
      p.tzOffsetMin = -new Date().getTimezoneOffset();
      savePrefs();
      const live = workerReady() && !Store.adminMode;
      const res = live ? await syncWithWorker(true) : { ok: false };
      if (App()) App().toast(res.ok
        ? '🔔 Đã bật nhắc học hằng ngày lúc ' + padTime(p.hour, p.minute) + '!'
        : live ? '⚠️ Chưa đăng ký được với máy chủ nhắc học. Kiểm tra mạng rồi tắt, bật lại nhé.'
          : '🔔 Đã lưu giờ nhắc. Hiện chỉ xem thử, chưa có thông báo tự động.');
      return res.ok || !live;
    } finally {
      client.busy = false;
      paint();
    }
  }

  async function disable() {
    const p = prefs();
    p.enabled = false;
    savePrefs();
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          if (workerReady() && !Store.adminMode) {
            const headers = await authHeaders();
            fetch(cfg().workerUrl.replace(/\/+$/, '') + '/api/unsubscribe', {
              method: 'POST',
              headers,
              body: JSON.stringify({ endpoint: sub.endpoint, deviceId: Store.dev })
            }).catch(() => {});
          }
          await sub.unsubscribe().catch(() => {});
        }
      }
    } catch { /* bỏ qua */ }
    if (App()) App().toast('🔕 Đã tắt nhắc học hằng ngày.');
    paint();
  }

  function updatePref(key, value) {
    const p = prefs();
    if (key === 'time') {
      const [h, m] = String(value || '20:00').split(':').map(Number);
      const slot = N.clampSlot(h, m);
      p.hour = slot.hour;
      p.minute = slot.minute;
    } else if (key === 'streakRescue') {
      p.streakRescue = !!value;
    } else if (key === 'bossRemind') {
      p.bossRemind = !!value;
    }
    p.tzOffsetMin = -new Date().getTimezoneOffset();
    savePrefs();
    if (p.enabled && workerReady() && !Store.adminMode) syncWithWorker(false);
    paint();
  }

  /**
   * Ghi nhận hoàn thành 1 trong 4 mốc học chuẩn (Lộ trình / Test đầy đủ / Đấu Boss / Pomodoro).
   * Tự động bật Smart Skip cho hôm nay, gỡ trạng thái paused (nếu từng nghỉ >= 7 ngày),
   * đồng bộ ngầm lên Worker, và mời Soft Prompt 1 lần duy nhất nếu user chưa bật thông báo.
   */
  function recordStudyMilestone(ev) {
    if (!N.isValidStudyCompletion(ev)) return false;
    const p = prefs();
    const today = U.dayKey();
    p.lastStudiedDay = today;
    p.paused = false;
    savePrefs();
    if (p.enabled && workerReady() && !Store.adminMode) syncWithWorker(false);
    // Gợi ý mềm 1 lần sau bài học hoàn thành đầu tiên (chỉ khi Worker đã sẵn sàng, chưa bật & chưa bấm "Để sau")
    if (Store.canPreview() && workerReady() && !p.enabled && !p.promptDismissed && !Store.adminMode) {
      setTimeout(() => openSoftPrompt(false), 650);
    }
    return true;
  }

  async function sendLocalTest(scenarioId, overrides) {
    const st = supportState();
    if (st === 'ios-safari') {
      if (App()) App().toast('🍎 Mở web từ Màn hình chính (PWA) mới bắn được thông báo trên iPhone/iPad.');
      return { ok: false, reason: 'ios-safari' };
    }
    if (!('Notification' in root)) {
      if (App()) App().toast('Trình duyệt này không hỗ trợ Notification API.');
      return { ok: false, reason: 'unsupported' };
    }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      if (App()) App().toast('Hãy bấm Cho phép thông báo để xem thử nhé!');
      return { ok: false, reason: 'denied' };
    }
    const snap = currentSnapshot();
    const msg = N.buildNotification(scenarioId || 'NOTI_01', Object.assign({
      crewId: N.pickCrew(scenarioId || 'NOTI_01', U.dayKey()),
      streak: Math.max(1, snap.streak || 5),
      bossName: snap.bossName || 'Buggy'
    }, overrides || {}));
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(msg.title, {
            body: msg.body,
            icon: msg.icon,
            badge: msg.badge,
            tag: msg.tag + '-test',
            data: { url: msg.url }
          });
          return { ok: true, msg };
        }
      }
      new Notification(msg.title, { body: msg.body, icon: msg.icon });
      return { ok: true, msg };
    } catch (e) {
      if (App()) App().toast('Không hiện được thông báo thử: ' + (e && e.message || e));
      return { ok: false, error: e };
    }
  }

  /** Admin test: gọi Cloudflare Worker hẹn bắn Web Push thật sau 15 giây (để kịp tắt trình duyệt & khóa màn hình) */
  async function sendDelayedWorkerTest(scenarioId, delaySec, crewId) {
    if (!workerReady()) {
      if (App()) App().toast('⚠️ Chưa điền workerUrl & vapidPublicKey trong public/js/core/notify-config.js.');
      return { ok: false, reason: 'worker_not_configured' };
    }
    let perm = 'Notification' in root ? Notification.permission : 'denied';
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      if (App()) App().toast('Cần cấp quyền thông báo trước khi test Push thật.');
      return { ok: false, reason: 'denied' };
    }
    try {
      const sub = await ensurePushSubscription();
      if (!sub) throw new Error('Không tạo được PushSubscription (cần HTTPS hoặc localhost có SW).');
      const snap = currentSnapshot();
      const msg = N.buildNotification(scenarioId || 'NOTI_01', {
        crewId: crewId || N.pickCrew(scenarioId || 'NOTI_01', U.dayKey()),
        streak: Math.max(1, snap.streak || 5),
        bossName: snap.bossName || 'Buggy'
      });
      const sec = Math.max(5, Math.min(30, Number(delaySec) || 15));
      const headers = await authHeaders();
      const res = await fetch(cfg().workerUrl.replace(/\/+$/, '') + '/api/test-delay', {
        method: 'POST',
        headers,
        body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub, delaySec: sec, notification: msg })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (App()) App().toast(`🚀 Đã hẹn Push thật sau ${sec}s! Hãy tắt trình duyệt / khóa màn hình ngay để test!`);
      return { ok: true };
    } catch (e) {
      if (App()) App().toast('❌ Lỗi gửi Push thật: ' + (e && e.message || e));
      return { ok: false, error: e };
    }
  }

  // ---------------------------------------------------------------------------
  // Gợi ý mềm 1 lần sau khi hoàn thành bài học (Soft Prompt)
  // ---------------------------------------------------------------------------
  function openSoftPrompt(force) {
    const p = prefs();
    if (!force && (p.enabled || p.promptDismissed)) return;
    let dlg = document.getElementById('notifyPromptDialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'notifyPromptDialog';
      dlg.className = 'stroke-dialog resume-dialog notify-prompt-dialog';
      dlg.setAttribute('aria-labelledby', 'notifyPromptTitle');
      dlg.addEventListener('cancel', () => closeSoftPrompt(true)); // Esc / Back = "Để sau"
      document.body.appendChild(dlg);
    }
    const snap = currentSnapshot();
    const st = supportState();
    const crewImg = `img/crew/${snap.crewId}.webp`;
    const iosBlock = st === 'ios-safari'
      ? `<div class="notify-ios-box"><b>🍎 Hướng dẫn cho iPhone / iPad (2 bước):</b><ol class="small"><li>Bấm nút <b>Chia sẻ (⬆️)</b> ở thanh dưới Safari → chọn <b>Thêm vào MH chính</b>.</li><li>Mở icon <b>Hải Trình N3</b> ngoài màn hình chính → vào <b>Cài đặt</b> bật nhắc học.</li></ol></div>`
      : `<p class="small muted">Chỉ nhắc đúng giờ bạn chọn và <b>tự động bỏ qua</b> nếu hôm nay bạn đã hoàn thành 1 bài rồi — không bao giờ spam!</p>`;
    dlg.innerHTML = `
      <div class="buddy">
        <span class="face"><span class="chii-wrap"><img src="${esc(crewImg)}" alt="" class="chii chii-img"></span></span>
        <div>
          <h2 id="notifyPromptTitle">🔔 Đặt lịch giữ lửa Streak nhé?</h2>
          <p class="muted small">Hoàn thành bài tuyệt lắm! Để băng Mũ Rơm nhắc bạn ôn N3 nhẹ nhàng mỗi ngày nha~</p>
        </div>
      </div>
      ${iosBlock}
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px">
        <button class="btn ghost" type="button" data-action="notify-prompt-later">Để sau</button>
        ${st === 'ios-safari'
          ? '<button class="btn primary" type="button" data-action="notify-prompt-later">Đã hiểu!</button>'
          : '<button class="btn primary" type="button" data-action="notify-prompt-enable">🔔 Bật nhắc 20:00</button>'}
      </div>`;
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  function closeSoftPrompt(dismiss) {
    if (dismiss) { prefs().promptDismissed = true; savePrefs(); }
    const dlg = document.getElementById('notifyPromptDialog');
    if (dlg && dlg.open) dlg.close();
  }

  function padTime(h, m) {
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  function sectionHTML() {
    // Đang thử: chỉ Admin (và máy đã từng mở Admin) thấy
    if (!Store.canPreview()) return '';
    const p = prefs();
    const st = supportState();
    const curTime = padTime(p.hour != null ? p.hour : 20, p.minute != null ? p.minute : 0);
    const slots = N.timeSlots();
    const statusBadge = st === 'denied'
      ? '<span class="chip notify-badge is-bad">🚫 Đang bị chặn</span>'
      : p.enabled && (client.lastError || !workerReady())
        ? `<span class="chip notify-badge">🟡 ${client.lastError ? 'Chưa đăng ký được' : 'Chỉ xem thử'} · ${curTime}</span>`
      : p.enabled
        ? `<span class="chip notify-badge is-ok">🟢 Đang bật · ${curTime}</span>`
        : '<span class="chip notify-badge">⚪ Đang tắt</span>';

    const iosGuide = st === 'ios-safari' ? `
      <div class="notify-ios-box">
        <b>🍎 Bạn đang mở bằng Safari trên iPhone/iPad</b>
        <p class="small">iOS yêu cầu cài web ra Màn hình chính trước khi bật thông báo giống app:</p>
        <ol class="small">
          <li>Bấm nút <b>Chia sẻ (⬆️)</b> ở thanh dưới Safari → chọn <b>Thêm vào MH chính (Add to Home Screen)</b>.</li>
          <li>Mở lại web từ icon <b>Hải Trình N3</b> trên màn hình chính rồi bấm bật thông báo tại đây.</li>
        </ol>
      </div>` : '';

    const deniedNote = st === 'denied'
      ? '<p class="small cloud-error">Trình duyệt đang chặn thông báo cho trang này. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ → Thông báo → Cho phép, rồi tải lại trang.</p>'
      : '';

    const workerNote = !workerReady()
      ? '<p class="small muted">ℹ️ Đang ở chế độ <b>xem thử cục bộ</b> (chưa gắn Cloudflare Worker). Khi gắn Worker xong, thông báo sẽ tự nổ đúng giờ kể cả khi tắt hẳn trình duyệt.</p>'
      : '';

    const bossOpen = !(root.N3CrewPage && root.N3CrewPage.isComingSoon && root.N3CrewPage.isComingSoon('boss'));
    const skipListText = bossOpen
      ? '1 bài Lộ trình, 1 bài test đầy đủ, 1 phiên Đấu Boss hoặc 1 Pomodoro'
      : '1 bài Lộ trình, 1 bài test đầy đủ hoặc 1 Pomodoro';
    const bossRow = bossOpen ? `
        <label class="row setting">
          <span>⚔️ Nhắc Đấu Boss Ca Tối <small class="muted">(19:30 · khi đã mở khóa &amp; hôm nay chưa đánh)</small></span>
          <input type="checkbox" data-notify-pref="bossRemind" ${p.bossRemind !== false ? 'checked' : ''}>
        </label>` : '';

    return `
      <div class="row" style="align-items:center">
        <h2>🔔 Nhắc học hằng ngày</h2>
        ${statusBadge}
      </div>
      <p class="muted small">Giống app học ngoại ngữ: nhắc theo khung giờ bạn chọn và <b>tự động bỏ qua</b> nếu hôm nay đã xong ${skipListText}.</p>
      ${iosGuide}
      ${deniedNote}
      ${client.lastError ? `<p class="small cloud-error">${esc(client.lastError)}</p>` : ''}
      <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">
        ${p.enabled
          ? `<button class="btn" data-action="notify-disable" ${client.busy ? 'disabled' : ''}>🔕 Tắt nhắc học</button>`
          : `<button class="btn primary" data-action="notify-enable" ${(client.busy || st === 'unsupported' || st === 'ios-safari') ? 'disabled' : ''}>🔔 Bật nhắc học hằng ngày</button>`}
        <button class="btn ghost" data-action="notify-test-local" ${st === 'unsupported' ? 'disabled' : ''}>Gửi thử ngay</button>
      </div>
      <div class="notify-opts">
        <label class="row setting">
          <span>Khung giờ nhắc mỗi ngày <small class="muted">(mốc 15 phút)</small></span>
          <select id="notifyTimeSelect" data-notify-pref="time">
            ${slots.map(sl => `<option value="${sl.value}" ${sl.value === curTime ? 'selected' : ''}>${sl.label}</option>`).join('')}
          </select>
        </label>
        <label class="row setting">
          <span>🔥 Cứu Streak cuối ngày <small class="muted">(21:30 · chỉ nhắc khi có chuỗi &amp; hôm nay chưa học)</small></span>
          <input type="checkbox" data-notify-pref="streakRescue" ${p.streakRescue !== false ? 'checked' : ''}>
        </label>${bossRow}
      </div>
      ${workerNote}`;
  }

  function paint() {
    const el = document.getElementById('notifySection');
    if (el) el.innerHTML = sectionHTML();
  }

  // Lắng nghe thay đổi select / checkbox trong mục Cài đặt thông báo
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (!t || !t.dataset || !t.dataset.notifyPref) return;
    const key = t.dataset.notifyPref;
    updatePref(key, t.type === 'checkbox' ? t.checked : t.value);
  });

  // Đồng bộ ngầm lên Worker nếu máy khác vừa học xong (qua Cloud external sync)
  if (Store && typeof Store.subscribe === 'function') {
    Store.subscribe(source => {
      if (source === 'external' && prefs().enabled && workerReady() && !Store.adminMode) {
        syncWithWorker(false);
      }
    });
  }

  // Đăng ký handlers vào N3App khi sẵn sàng
  function registerHandlers() {
    const a = App();
    if (!a || !a.handlers) return;
    Object.assign(a.handlers, {
      'notify-enable': () => enable(),
      'notify-disable': () => disable(),
      'notify-test-local': () => sendLocalTest('NOTI_01'),
      'notify-prompt-later': () => closeSoftPrompt(true),
      'notify-prompt-enable': async () => {
        closeSoftPrompt(true);
        await enable();
      }
    });
  }
  registerHandlers();

  root.N3NotifyClient = Object.assign(client, {
    prefs,
    supportState,
    currentSnapshot,
    workerReady,
    enable,
    disable,
    updatePref,
    recordStudyMilestone,
    sendLocalTest,
    sendDelayedWorkerTest,
    openSoftPrompt,
    closeSoftPrompt,
    sectionHTML,
    paint,
    registerHandlers
  });
})(window);
