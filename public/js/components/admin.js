/**
 * Super Saiyan Admin Sandbox UI — Pop-up mật khẩu (Ctrl+Shift+Alt+A / 5-tap Cài đặt),
 * Bảng điều khiển 5 Tab (Tài nguyên · Luồng/Showcase · Trận/Boss · Vườn/Data · JSON/Dev)
 * và Thanh Mini-Hack trong màn Làm bài / Đấu Boss.
 */
(function (root) {
  'use strict';

  const App = root.N3App, Store = root.N3Store, P = root.N3Progress, U = root.N3Util;
  const Admin = root.N3Admin, C = root.N3Crew, Boss = root.N3Boss, E = root.N3Economy;
  if (!App || !Store || !Admin) return;
  const esc = U.esc;

  // Cờ hack trực tiếp trong phiên Admin (không lưu lên tài khoản thật)
  const flags = {
    bossAlwaysOpen: true, // Mặc định BẬT: đánh Boss Daily mọi lúc
    bossOverrideId: '',   // '' = Boss hôm nay, hoặc id 1/7 Boss
    xray: false,          // Hiện đáp án đúng trong Quiz & Đấu Boss
    oneHitBoss: false,    // 1 đòn 99.999 DMG hạ Boss
    infBooster: false,    // Vô hạn lượt Booster NPC
    goldenClock: false    // Ép đồng hồ 20:00 để test .boss-fab
  };

  let activeTab = 'stats';
  let selEvoCrew = 'luffy';
  let selTreeType = 'sakura';
  let selTreeStage = 7;

  const B = () => Store.bundle;
  const dev = () => Store.dev;
  const today = () => U.dayKey();

  // ---------------------------------------------------------------------------
  // Khởi tạo: tự nạp Preset "Đầy đủ để test" nếu mở Admin Sandbox lần đầu (kho rỗng)
  // ---------------------------------------------------------------------------
  function ensureMockLeaderboard() {
    if (root.N3Cloud && root.N3Cloud._setMockLeaderboard) {
      root.N3Cloud._setMockLeaderboard(Admin.buildMockLeaderboard(new Date()));
    }
  }

  function init() {
    bindShortcut();
    if (!Store.adminMode) {
      syncFab();
      return;
    }
    if (Store.adminFresh && App.db) {
      const dark = !!(B().settings && B().settings.dark);
      const preset = Admin.buildPreset('ready', dev(), App.db, new Date());
      preset.settings.dark = dark;
      Store.replace(preset, 'local');
      Store.adminFresh = false;
    }
    ensureMockLeaderboard();
    syncFab();
    App.render();
  }

  // ---------------------------------------------------------------------------
  // Phím tắt Ctrl+Shift+Alt+A & Pop-up Super Saiyan
  // ---------------------------------------------------------------------------
  function bindShortcut() {
    document.addEventListener('keydown', e => {
      if (e.ctrlKey && e.shiftKey && e.altKey && (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) {
        e.preventDefault();
        if (Store.adminMode) openPanel();
        else openPasscodeModal();
      }
    });
  }

  function triggerFlash() {
    const fx = document.createElement('div');
    fx.className = 'ssj-flash';
    document.body.appendChild(fx);
    setTimeout(() => fx.remove(), 750);
  }

  function ensureDialog(id, cls) {
    let dlg = document.getElementById(id);
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = id;
      dlg.className = cls;
      dlg.addEventListener('keydown', e => {
        if (e.key !== 'Escape') e.stopPropagation();
      });
      document.body.appendChild(dlg);
    }
    return dlg;
  }

  function openPasscodeModal() {
    if (Store.adminMode) { openPanel(); return; }
    const dlg = ensureDialog('ssjDialog', 'ssj-dialog');
    dlg.innerHTML = `
      <div class="ssj-head">
        <span class="ssj-badge">⚡ SUPER SAIYAN MODE</span>
        <button class="mode-icon" type="button" data-action="admin-ssj-close" aria-label="Đóng">✕</button>
      </div>
      <h2 style="margin:0 0 4px">Biến thành Super Saiyan</h2>
      <p class="small muted" style="margin:0">Nhập password để biến thành Super Saiyan (mở Admin Sandbox tách biệt hoàn toàn với tài khoản học thật).</p>
      <form id="ssjForm" autocomplete="off">
        <input id="ssjPassInput" class="ssj-input" type="password" placeholder="Nhập mật khẩu bí mật..." aria-label="Mật khẩu Super Saiyan">
        <p id="ssjErr" class="ssj-err" role="alert"></p>
        <div class="row" style="justify-content:flex-end;gap:8px">
          <button class="btn ghost" type="button" data-action="admin-ssj-close">Hủy</button>
          <button class="btn primary" type="submit">⚡ Biến hình!</button>
        </div>
      </form>`;
    const form = dlg.querySelector('#ssjForm');
    const inp = dlg.querySelector('#ssjPassInput');
    const err = dlg.querySelector('#ssjErr');
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      if (Admin.verifyPasscode(inp.value)) {
        if (dlg.open) dlg.close();
        triggerFlash();
        if (root.N3FX && root.N3FX.bossUlt) root.N3FX.bossUlt();
        App.toast('⚡ SUPER SAIYAN ACTIVATED! Đang mở Admin Sandbox…');
        setTimeout(() => Store.setAdminMode(true), 280);
      } else {
        err.textContent = 'Sai mật khẩu rồi! Chưa đủ ki để biến thành Super Saiyan.';
        inp.select();
      }
    });
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    setTimeout(() => inp.focus(), 30);
  }

  // ---------------------------------------------------------------------------
  // Nút nổi Admin FAB
  // ---------------------------------------------------------------------------
  function syncFab() {
    let el = document.getElementById('adminFab');
    if (!Store.adminMode) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('button');
      el.id = 'adminFab';
      el.className = 'admin-fab';
      el.setAttribute('data-action', 'admin-panel');
      el.innerHTML = '⚡ Admin';
      el.title = 'Mở bảng Super Saiyan Admin (Ctrl+Shift+Alt+A)';
      document.body.appendChild(el);
    }
  }

  // ---------------------------------------------------------------------------
  // Thanh Mini-Hack trong màn Làm bài & Đấu Boss
  // ---------------------------------------------------------------------------
  function miniBarHTML(mode) {
    if (!Store.adminMode) return '';
    const xCls = flags.xray ? ' on' : '';
    const bCls = flags.infBooster ? ' on' : '';
    const oCls = flags.oneHitBoss ? ' on' : '';
    const npcPreviewRow = mode === 'boss' ? `<div class="admin-mini-npc-row" role="group" aria-label="Test animation 6 NPC Booster">
      <span class="admin-mini-npc-lbl">🎬 Test NPC:</span>
      ${[
        ['law', 'Law', '#06B6D4'],
        ['ace', 'Ace', '#F97316'],
        ['shirahoshi', 'Shirahoshi', '#EC4899'],
        ['boa', 'Boa', '#A855F7'],
        ['shanks', 'Shanks', '#EAB308'],
        ['jinbei', 'Jinbei', '#0EA5E9']
      ].map(([id, name, accent]) => `<button class="admin-mini-btn admin-npc-chip" style="--chip-accent:${accent}" data-action="admin-boss-npc-fx" data-npc="${id}" title="Diễn thử Cameo + VFX ${name}"><img src="img/boss/booster/icon-booster-${id}.webp" alt="" class="admin-npc-ic" decoding="async">${name}</button>`).join('')}
    </div>` : (mode === 'quiz' ? `<div class="admin-mini-npc-row" role="group" aria-label="Test 5 NPC Booster khi làm bài">
      <span class="admin-mini-npc-lbl">🧪 Test Booster:</span>
      ${[
        ['law', 'Law', '#06B6D4', 'Cắt 2 đáp án sai'],
        ['ace', 'Ace', '#F97316', '+2 EXP khi trả lời đúng'],
        ['shirahoshi', 'Shirahoshi', '#EC4899', 'Khiên giữ Combo nếu sai'],
        ['shanks', 'Shanks', '#EF4444', 'Cắt 1 sai + gợi ý nghĩa Việt'],
        ['jinbei', 'Jinbei', '#0EA5E9', 'Bỏ qua an toàn giữ Combo']
      ].map(([id, name, accent, tip]) => `<button class="admin-mini-btn admin-npc-chip" style="--chip-accent:${accent}" data-action="admin-quiz-booster-test" data-npc="${id}" title="Test hiệu ứng ${name}: ${tip} (không trừ lượt)"><img src="img/boss/booster/icon-booster-${id}.webp" alt="" class="admin-npc-ic" decoding="async">${name}</button>`).join('')}
      <button class="admin-mini-btn" data-action="admin-quiz-booster-reset" title="Gỡ sạch hiệu ứng Booster & đưa câu về trạng thái chưa trả lời">↺ Reset</button>
    </div>` : '');
    return `<div class="admin-mini-bar" role="region" aria-label="Thanh Hack nhanh Super Saiyan">
      <strong>⚡ SSJ</strong>
      <button class="admin-mini-btn${xCls}" data-action="admin-toggle-xray">👁️ X-Ray ${flags.xray ? 'ON' : 'OFF'}</button>
      ${mode === 'quiz' ? '<button class="admin-mini-btn" data-action="admin-quiz-autowin">⚡ Auto-Win</button>' : ''}
      ${mode === 'boss' ? `<button class="admin-mini-btn${oCls}" data-action="admin-toggle-onehit">💥 1-Hit ${flags.oneHitBoss ? 'ON' : 'OFF'}</button>
        <button class="admin-mini-btn" data-action="admin-boss-win">🏆 Test Thắng</button>
        <button class="admin-mini-btn" data-action="admin-boss-lose">💀 Test Thua</button>
        <button class="admin-mini-btn" data-action="admin-boss-exit">🚪 Thoát ngay</button>` : ''}
      <button class="admin-mini-btn${bCls}" data-action="admin-toggle-infbooster">♾️ Booster ${flags.infBooster ? 'ON' : 'OFF'}</button>
      <button class="admin-mini-btn" data-action="admin-panel">${root.N3Art.uiIcon('admin')} Bảng Admin</button>
      ${npcPreviewRow}
    </div>`;
  }

  // ---------------------------------------------------------------------------
  // Bảng điều khiển 5 Tab
  // ---------------------------------------------------------------------------
  function renderTabStats() {
    const lv = App.level();
    const t = P.totals(B());
    const streak = U.streak(P.activeDays(B()), new Date());
    return `
      <div class="admin-sec">
        <div class="admin-sec-title"><span>⚡ 1. Preset 1 bấm (Đổi kịch bản tức thì)</span></div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-preset" data-preset="rookie">🌱 Tân thủ (Lv.1 · khóa hết)</button>
          <button class="btn" data-action="admin-preset" data-preset="mid">⚔️ Đang cày (Lv.4 · sắp tiến hóa)</button>
          <button class="btn primary" data-action="admin-preset" data-preset="ready">⭐ Đầy đủ để test (Lv.10)</button>
          <button class="btn" data-action="admin-preset" data-preset="king">👑 Hải Tặc Vương (Max Lv.25)</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🎯 2. Nhập thông số tự do</span></div>
        <div class="admin-form-row">
          <label class="small" for="admLvIn" style="min-width:74px"><b>Level:</b></label>
          <input id="admLvIn" class="admin-num" type="number" min="1" max="99" value="${lv}">
          <button class="btn" data-action="admin-set-lv">Áp dụng Lv</button>
        </div>
        <div class="admin-form-row">
          <label class="small" for="admBerryIn" style="min-width:74px"><b>Berry:</b></label>
          <input id="admBerryIn" class="admin-num" type="number" min="0" max="9999999" value="${t.berry}">
          <button class="btn" data-action="admin-set-berry">Áp dụng Berry</button>
        </div>
        <div class="admin-form-row">
          <label class="small" for="admStreakIn" style="min-width:74px"><b>Streak:</b></label>
          <input id="admStreakIn" class="admin-num" type="number" min="0" max="365" value="${streak}">
          <button class="btn" data-action="admin-set-streak">Áp dụng Streak</button>
        </div>
        <div class="admin-pill-row">
          <span class="small muted">Test 6 bậc lửa Ace:</span>
          ${[0, 1, 3, 7, 14, 30].map(n => `<button class="admin-pill-btn" data-action="admin-quick-streak" data-n="${n}">🔥 ${n} ngày</button>`).join('')}
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>${root.N3Art.uiIcon('jolly-roger')} 3. Bơm nhanh tài nguyên & Băng Hải Tặc</span></div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-berry">💰 +5.000 Berry</button>
          <button class="btn" data-action="admin-items">🧩 +10 Item mỗi loại (9 NV)</button>
          <button class="btn" data-action="admin-usedq">📝 +60 câu cho NV hiện tại</button>
          <button class="btn" data-action="admin-god-crew">👑 Mở Full 9 NV S2 + 6 Đồng minh</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🔓 4. Chuyển nhanh mốc Mở khóa & Tutorial</span></div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-lv" data-lv="1">🔄 Reset về Lv.1</button>
          <button class="btn" data-action="admin-lv" data-lv="2">⭐ Lên Lv.2 (Mở Crew)</button>
          <button class="btn" data-action="admin-lv" data-lv="3">🏆 Lên Lv.3 (Mở BXH)</button>
          <button class="btn" data-action="admin-lv" data-lv="5">⚔️ Lên Lv.5 + 3 đề (Boss)</button>
        </div>
      </div>`;
  }

  function renderTabFlows() {
    const crewOpts = (C ? C.CREW_ROSTER : []).map(c => `<option value="${c.id}" ${c.id === selEvoCrew ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    return `
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🔓 1. Luồng Mở khóa bậc thang & Spotlight Tutorial</span></div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-lv" data-lv="1">🔄 Reset Lv.1 (Khóa hết)</button>
          <button class="btn" data-action="admin-lv" data-lv="2">⭐ Lên Lv.2 → Bung Tutorial Crew</button>
          <button class="btn" data-action="admin-lv" data-lv="3">🏆 Lên Lv.3 → Bung Tutorial BXH</button>
          <button class="btn" data-action="admin-lv" data-lv="5">⚔️ Lên Lv.5 → Bung Tutorial Boss</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>✨ 2. Luồng Tiến hóa Nhân vật (Stage 1 → Stage 2 Wano)</span></div>
        <div class="admin-form-row">
          <select id="admEvoCrew" class="admin-select">${crewOpts}</select>
          <button class="btn primary" data-action="admin-prep-evo">✨ Chuẩn bị đủ & Mở trang Băng →</button>
        </div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-reset-npc">🎁 Xem luồng Chọn 1/6 Đồng minh miễn phí</button>
          <button class="btn" data-action="admin-open-onboard">🧭 Xem lại Onboarding Wizard (4 bước)</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🗺️ 3. Hoàn thành Đảo Hải đồ & Chặng Lộ trình</span></div>
        <div class="admin-grid-3">
          <button class="btn" data-action="admin-done-island" data-m="1">🏜️ Xong M1 Alabasta</button>
          <button class="btn" data-action="admin-done-island" data-m="2">☁️ Xong M2 Skypiea</button>
          <button class="btn" data-action="admin-done-island" data-m="3">🚢 Xong M3 Water 7</button>
          <button class="btn" data-action="admin-done-island" data-m="4">🐠 Xong M4 Fishman</button>
          <button class="btn" data-action="admin-done-island" data-m="5">🍰 Xong M5 Whole Cake</button>
          <button class="btn primary" data-action="admin-done-island" data-m="all">👑 Xong Full 5 Đảo</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>⚔️ 4. Xem thẳng Luồng Đánh xong Boss & BXH 3 Tab</span></div>
        <div class="admin-grid">
          <button class="btn primary" data-action="admin-preview-boss-win">🎉 Mở màn Đánh xong Boss (Thắng K.O.)</button>
          <button class="btn primary" data-action="admin-open-mock-rank">${root.N3Art.uiIcon('chart')} Nạp & Mở BXH 3 Tab giả lập →</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🔔 5. Test Thông báo Web Push (5 kịch bản × 9 nhân vật)</span></div>
        <div class="admin-form-row">
          <select id="admNotiScenario" class="admin-select">
            ${(root.N3Notify ? root.N3Notify.SCENARIOS : []).map(s => `<option value="${s.id}">${s.id} — ${esc(s.name)}</option>`).join('')}
          </select>
          <select id="admNotiCrew" class="admin-select" aria-label="Nhân vật gửi">
            <option value="">Nhân vật: xoay vòng theo ngày</option>
            ${Object.entries(root.N3Notify ? root.N3Notify.CREW_TITLES : {}).map(([id, t]) => `<option value="${id}">${esc(t)}</option>`).join('')}
          </select>
          <button class="btn primary" data-action="admin-noti-local">🔔 Bắn thử 0s</button>
        </div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-noti-worker">🚀 Bắn Push thật sau 15s</button>
          <button class="btn" data-action="admin-noti-cron">🕒 Giả lập Cron (Smart Skip)</button>
          <button class="btn" data-action="admin-noti-prompt">💬 Xem Gợi ý mềm sau bài</button>
          <button class="btn" data-action="admin-noti-ios">${root.N3NotifyClient && root.N3NotifyClient.simulateIOS ? '🍎 Giả lập Safari iOS: BẬT' : '🍎 Giả lập Safari iOS: TẮT'}</button>
        </div>
      </div>
      ${root.N3WidgetClient ? root.N3WidgetClient.adminSectionHTML() : ''}`;
  }

  function renderTabBattle() {
    const roster = Boss ? Boss.BOSS_ROSTER : [];
    const bossOpts = `<option value="">Theo thứ hôm nay (Mặc định)</option>` +
      roster.map(b => `<option value="${b.id}" ${b.id === flags.bossOverrideId ? 'selected' : ''}>${esc(b.name)} — ${esc(b.title)} (${b.hp.toLocaleString('vi-VN')} HP)</option>`).join('');
    return `
      <div class="admin-sec">
        <div class="admin-sec-title"><span>⚔️ 1. Boss Daily — Mở mọi lúc & Chọn bất kỳ 1/7 Boss</span></div>
        <div class="admin-toggle">
          <div><b>Đấu Boss Daily mọi lúc</b><div class="small muted">Bỏ khóa khung giờ vàng & bỏ giới hạn 1 lượt/ngày (mặc định BẬT trong Admin)</div></div>
          <button class="btn ${flags.bossAlwaysOpen ? 'primary' : ''}" data-action="admin-toggle-boss-open">${flags.bossAlwaysOpen ? '🟢 ĐANG BẬT' : '⚪ ĐANG TẮT'}</button>
        </div>
        <div class="admin-form-row" style="margin-top:8px">
          <select id="admBossPick" class="admin-select">${bossOpts}</select>
          <button class="btn primary" data-action="admin-fight-boss">⚔️ Vào đánh ngay!</button>
        </div>
        <div class="admin-grid" style="margin-top:8px">
          <button class="btn ${flags.goldenClock ? 'primary' : ''}" data-action="admin-golden">${flags.goldenClock ? '🟢 Đồng hồ đang ở 20:00' : '⏰ Ép đồng hồ 20:00 (test .boss-fab)'}</button>
          <button class="btn" data-action="admin-boss-reset">🔄 Reset lượt Boss hôm nay</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>${root.N3Art.uiIcon('dice')} 2. Công tắc Hack trong Trận (Làm bài & Đấu Boss)</span></div>
        <div class="admin-toggle">
          <div><b>👁️ X-Ray Hiện đáp án đúng</b><div class="small muted">Tô viền xanh + nhãn ⚡ ĐÚNG ngay trên phương án đúng</div></div>
          <button class="btn ${flags.xray ? 'primary' : ''}" data-action="admin-toggle-xray">${flags.xray ? '🟢 BẬT' : '⚪ TẮT'}</button>
        </div>
        <div class="admin-toggle">
          <div><b>💥 1-Hit K.O. Boss (99.999 DMG)</b><div class="small muted">Trả lời đúng 1 câu là hạ gục Boss ngay để xem hiệu ứng K.O. & Overkill</div></div>
          <button class="btn ${flags.oneHitBoss ? 'primary' : ''}" data-action="admin-toggle-onehit">${flags.oneHitBoss ? '🟢 BẬT' : '⚪ TẮT'}</button>
        </div>
        <div class="admin-toggle">
          <div><b>♾️ Vô hạn Booster Đồng minh</b><div class="small muted">Dùng kỹ năng Law/Ace/Shirahoshi/Boa/Shanks/Jinbei không bị trừ lượt</div></div>
          <button class="btn ${flags.infBooster ? 'primary' : ''}" data-action="admin-toggle-infbooster">${flags.infBooster ? '🟢 BẬT' : '⚪ TẮT'}</button>
        </div>
      </div>`;
  }

  function renderTabGarden() {
    const trees = [
      ['sakura', '🌸 Anh Đào (600đ)'],
      ['orange', '🍊 Cây Cam (800đ)'],
      ['apple', '🍎 Cây Táo (1000đ)'],
      ['maple', '🍁 Lá Phong Đỏ (1200đ)']
    ];
    return `
      <div class="admin-sec">
        <div class="admin-sec-title"><span>${root.N3Art.uiIcon('sprout')} 1. Fill Data ảo vào mọi màn hình cần dữ liệu</span></div>
        <div class="admin-grid">
          <button class="btn primary" data-action="admin-fill-all">✨ Fill tất cả Data ảo (14 ngày + Đủ mục)</button>
          <button class="btn" data-action="admin-mock-lb">${root.N3Art.uiIcon('chart')} Nạp BXH mẫu 3 Tab</button>
          <button class="btn" data-action="admin-fill-four-seasons">🌈 Hoàn thành Vườn 4 Mùa</button>
          <button class="btn" data-action="admin-reset-fert">💧 Reset 3 lần tưới + Thêm 5 bình nước</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🌳 2. Chỉnh Vườn cây (Giống & Stage 1–7)</span></div>
        <div class="admin-form-row">
          <select id="admTreeType" class="admin-select">
            ${trees.map(([id, label]) => `<option value="${id}" ${id === selTreeType ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
          <select id="admTreeStage" class="admin-select" style="flex:0 0 130px">
            ${[1, 2, 3, 4, 5, 6, 7].map(s => `<option value="${s}" ${s === selTreeStage ? 'selected' : ''}>Stage ${s}${s === 7 ? ' (Thu hoạch)' : ''}</option>`).join('')}
          </select>
          <button class="btn primary" data-action="admin-set-tree">🌳 Áp dụng & Mở Vườn</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🍅 3. Pomodoro Siêu tốc</span></div>
        <div class="admin-grid">
          <button class="btn primary" data-action="admin-pomo-3s">⚡ Tua Pomodoro còn 3 giây</button>
          <button class="btn" data-action="admin-go-garden">🏡 Mở trang Pomodoro & Vườn →</button>
        </div>
      </div>`;
  }

  function renderTabDev() {
    const jsonStr = JSON.stringify(B(), null, 2);
    return `
      <div class="admin-sec">
        <div class="admin-sec-title"><span>✨ 1. Test nhanh Hiệu ứng VFX & Âm thanh SFX</span></div>
        <div class="admin-grid-3">
          <button class="btn" data-action="admin-fx" data-fx="confetti">🎉 Confetti</button>
          <button class="btn" data-action="admin-fx" data-fx="ult">⚡ Boss Ult</button>
          <button class="btn" data-action="admin-fx" data-fx="ko">☠️ Boss K.O.</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>${root.N3Art.uiIcon('admin')} 2. Chỉnh trực tiếp JSON Tiến độ (Store.bundle)</span></div>
        <textarea id="admJsonBox" class="admin-json" spellcheck="false">${esc(jsonStr)}</textarea>
        <div class="row" style="margin-top:8px;justify-content:flex-start;gap:8px">
          <button class="btn primary" data-action="admin-apply-json">💾 Áp dụng JSON</button>
          <button class="btn" data-action="admin-copy-json">📋 Sao chép JSON</button>
        </div>
      </div>
      <div class="admin-sec">
        <div class="admin-sec-title"><span>🚪 3. Quản lý phiên Super Saiyan</span></div>
        <div class="admin-grid">
          <button class="btn" data-action="admin-preset" data-preset="rookie">🗑️ Xóa sạch kho Sandbox về Lv.1</button>
          <button class="btn" data-action="admin-exit" style="border-color:#EF4444;color:#EF4444">🚪 Thoát Super Saiyan (Về tài khoản thật)</button>
        </div>
      </div>`;
  }

  const notiCrew = () => { const el = document.getElementById('admNotiCrew'); return el ? el.value : ''; };

  function openPanel(tab) {
    if (!Store.adminMode) { openPasscodeModal(); return; }
    if (tab) activeTab = tab;
    const dlg = ensureDialog('adminDialog', 'admin-dialog');
    const lv = App.level();
    const t = P.totals(B());
    const streak = U.streak(P.activeDays(B()), new Date());
    const gates = C ? C.featureGates(B()) : { units: 0, crew: { unlocked: true }, rank: { unlocked: true }, boss: { unlocked: true } };
    const tabs = [
      ['stats', '⚡ Tài nguyên'],
      ['flows', '🎬 Luồng & Xem'],
      ['battle', '⚔️ Trận & Boss'],
      ['garden', '🌳 Vườn & Data'],
      ['dev', '🛠️ JSON & Dev']
    ];
    const body = activeTab === 'stats' ? renderTabStats()
      : activeTab === 'flows' ? renderTabFlows()
      : activeTab === 'battle' ? renderTabBattle()
      : activeTab === 'garden' ? renderTabGarden()
      : renderTabDev();

    dlg.innerHTML = `<div class="admin-box">
      <div class="admin-head">
        <div>
          <span class="ssj-badge">⚡ SUPER SAIYAN SANDBOX · TÁCH BIỆT TÀI KHOẢN THẬT</span>
          <h2 style="margin:5px 0 0">Bảng Điều Khiển Admin</h2>
        </div>
        <button class="mode-icon" data-action="admin-close" aria-label="Đóng">✕</button>
      </div>
      <div class="admin-status">
        <span><b>Lv.${lv}</b> (${t.exp.toLocaleString('vi-VN')} EXP)</span>
        <span>💰 <b>${t.berry.toLocaleString('vi-VN')}</b> Berry</span>
        <span>🔥 Streak <b>${streak}</b></span>
        <span>Mở: ${gates.crew.unlocked ? '✅' : '🔒'} Crew · ${gates.rank.unlocked ? '✅' : '🔒'} BXH · ${gates.boss.unlocked ? '✅' : '🔒'} Boss</span>
      </div>
      <div class="admin-tabs" role="tablist" aria-label="Nhóm công cụ Admin">
        ${tabs.map(([id, label]) => `<button class="admin-tab" role="tab" data-action="admin-tab" data-tab="${id}" aria-selected="${id === activeTab}">${label}</button>`).join('')}
      </div>
      <div class="admin-tab-body">${body}</div></div>`;

    // Đồng bộ select khi người dùng đổi lựa chọn
    const evoSel = dlg.querySelector('#admEvoCrew');
    if (evoSel) evoSel.addEventListener('change', () => { selEvoCrew = evoSel.value; });
    const bossSel = dlg.querySelector('#admBossPick');
    if (bossSel) bossSel.addEventListener('change', () => { flags.bossOverrideId = bossSel.value; App.render(); });
    const treeSel = dlg.querySelector('#admTreeType');
    if (treeSel) treeSel.addEventListener('change', () => { selTreeType = treeSel.value; });
    const stageSel = dlg.querySelector('#admTreeStage');
    if (stageSel) stageSel.addEventListener('change', () => { selTreeStage = Number(stageSel.value) || 7; });

    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  function closePanel() {
    const dlg = document.getElementById('adminDialog');
    if (dlg && dlg.open) dlg.close();
  }

  function applyChange(msg, reopen = true) {
    App.changed();
    if (root.N3CrewPage && root.N3CrewPage.syncNavGates) root.N3CrewPage.syncNavGates();
    if (root.N3BossPage && root.N3BossPage.refreshFab) root.N3BossPage.refreshFab();
    App.render();
    if (msg) App.toast(msg);
    if (reopen) openPanel();
  }

  function adminSetMilestone(targetLv) {
    closePanel();
    const dark = !!(B().settings && B().settings.dark);
    const fresh = P.empty();
    P.setOnboarded(fresh, true);
    fresh.settings.dark = dark;
    if (targetLv >= 2) Admin.setExactLevel(fresh, dev(), targetLv, new Date());
    if (targetLv >= 5) {
      fresh.sets['m1-de01'] = { best: 90, runs: [{ id: 'a1', t: 1, score: 9, total: 10, ms: 5000 }] };
      fresh.sets['m1-de02'] = { best: 85, runs: [{ id: 'a2', t: 2, score: 9, total: 10, ms: 5000 }] };
      fresh.sets['m1-de03'] = { best: 100, runs: [{ id: 'a3', t: 3, score: 10, total: 10, ms: 5000 }] };
    }
    if (targetLv >= 3) fresh.game.crew.unlockSeen.crew = true;
    if (targetLv >= 5) fresh.game.crew.unlockSeen.rank = true;
    Store.replace(fresh, 'local');
    adminGo('home');
    if (targetLv === 1) {
      if (root.N3CrewPage && root.N3CrewPage.syncNavGates) root.N3CrewPage.syncNavGates();
      App.toast('🔄 Đã reset Sandbox về Lv.1 (3 tính năng đang khóa)');
    } else if (root.N3CrewPage && root.N3CrewPage.checkFeatureUnlocks) {
      root.N3CrewPage.checkFeatureUnlocks(false);
    }
  }

  /** Nút Showcase của Admin chuyển trang thẳng: bỏ trận Boss đang dở (Sandbox, không cần hỏi "Rời trận?") */
  function adminGo(page, param) {
    if (page !== 'boss' && root.N3BossPage && root.N3BossPage.abandon) root.N3BossPage.abandon();
    App.navigate(page, param);
  }

  // ---------------------------------------------------------------------------
  // Đăng ký toàn bộ handlers vào N3App.handlers
  // ---------------------------------------------------------------------------
  Object.assign(App.handlers, {
    'admin-panel': () => openPanel(),
    'admin-close': () => closePanel(),
    'admin-ssj-close': () => { const d = document.getElementById('ssjDialog'); if (d && d.open) d.close(); },
    'admin-tab': el => openPanel(el.dataset.tab || 'stats'),

    // Tab 1: Preset & Tài nguyên
    'admin-preset': el => {
      const name = el.dataset.preset || 'ready';
      const dark = !!(B().settings && B().settings.dark);
      const next = Admin.buildPreset(name, dev(), App.db, new Date());
      next.settings.dark = dark;
      Store.replace(next, 'local');
      if (name !== 'rookie') ensureMockLeaderboard();
      const labels = { rookie: '🌱 Tân thủ Lv.1', mid: '⚔️ Đang cày Lv.4', ready: '⭐ Đầy đủ Lv.10', king: '👑 Hải Tặc Vương Max' };
      applyChange(`⚡ Đã nạp Preset: ${labels[name] || name}`, true);
    },
    'admin-set-lv': () => {
      const v = Number((document.getElementById('admLvIn') || {}).value) || 1;
      Admin.setExactLevel(B(), dev(), v, new Date());
      applyChange(`⭐ Đã đặt cấp thành Lv.${App.level()}`);
    },
    'admin-set-berry': () => {
      const v = Number((document.getElementById('admBerryIn') || {}).value) || 0;
      Admin.setExactBerry(B(), dev(), v, new Date());
      applyChange(`💰 Đã đặt Berry thành ${P.totals(B()).berry.toLocaleString('vi-VN')}`);
    },
    'admin-set-streak': () => {
      const v = Number((document.getElementById('admStreakIn') || {}).value) || 0;
      Admin.setExactStreak(B(), dev(), v, new Date());
      applyChange(`🔥 Đã đặt Streak thành ${v} ngày`);
    },
    'admin-quick-streak': el => {
      const v = Number(el.dataset.n) || 0;
      Admin.setExactStreak(B(), dev(), v, new Date());
      applyChange(`🔥 Đã đặt Streak ${v} ngày (xem lửa Ace ở Header!)`);
    },
    'admin-berry': () => { P.addDaily(B(), dev(), today(), 'berry', 5000); applyChange('💰 +5.000 Berry'); },
    'admin-items': () => {
      if (C) C.CREW_ROSTER.forEach(c => P.addCrewItem(B(), dev(), c.id, 10));
      applyChange('🧩 +10 Item Level Up cho đủ 9 Mũ Rơm!');
    },
    'admin-usedq': () => {
      const cid = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : 'luffy';
      P.addCrewUsedQ(B(), dev(), cid, 60);
      applyChange(`📝 +60 câu luyện cho ${cid}!`);
    },
    'admin-god-crew': () => {
      Admin.unlockAllCrew(B(), dev(), { stage: 2, now: new Date() });
      applyChange('👑 Đã mở full 9 Mũ Rơm Stage 2 & 6 Đồng minh!');
    },

    // Tab 2: Luồng & Showcase
    'admin-lv': el => adminSetMilestone(Number(el.dataset.lv) || 1),
    'admin-prep-evo': () => {
      Admin.prepareEvolution(B(), dev(), selEvoCrew, new Date());
      closePanel();
      applyChange(`✨ ${selEvoCrew.toUpperCase()} đã đủ điều kiện Tiến hóa Stage 2 — bấm nút Tiến hóa ngay!`, false);
      adminGo('crew');
    },
    'admin-reset-npc': () => {
      const cs = B().game.crew;
      cs.npcClaimed = false; cs.npcs = []; cs.npc = ['', Date.now()];
      closePanel();
      applyChange('🎁 Đã mở lại luồng Chọn 1/6 Đồng minh miễn phí!', false);
      adminGo('crew');
    },
    'admin-open-onboard': () => {
      closePanel();
      if (root.N3Onboard && root.N3Onboard.openWizard) root.N3Onboard.openWizard();
      else App.toast('Không tìm thấy Onboarding Wizard.');
    },
    'admin-done-island': el => {
      const m = el.dataset.m;
      const list = m === 'all' ? [1, 2, 3, 4, 5] : [Number(m)];
      Admin.completeIslands(B(), App.db, list, new Date());
      applyChange(m === 'all' ? '🗺️ Đã hoàn thành toàn bộ 5 Đảo & Lộ trình!' : `🏝️ Đã hoàn thành Mondai ${m}!`);
    },
    'admin-preview-boss-win': () => {
      closePanel();
      ensureMockLeaderboard();
      if (root.N3BossPage && root.N3BossPage.previewVictory) {
        root.N3BossPage.previewVictory(flags.bossOverrideId || '');
      }
      adminGo('boss');
    },
    'admin-open-mock-rank': () => {
      closePanel();
      ensureMockLeaderboard();
      adminGo('rank');
      if (root.N3BossPage && root.N3BossPage.loadTabData) root.N3BossPage.loadTabData('rank');
      App.toast('📊 Đã nạp BXH giả lập đủ 3 Tab!');
    },

    // Tab 3: Trận & Boss
    'admin-toggle-boss-open': () => {
      flags.bossAlwaysOpen = !flags.bossAlwaysOpen;
      applyChange(flags.bossAlwaysOpen ? '⚔️ Đã BẬT đánh Boss Daily mọi lúc!' : '🔒 Đã trả về đúng khung giờ vàng Boss');
    },
    'admin-fight-boss': () => {
      closePanel();
      adminGo('boss');
      if (root.N3BossPage && root.N3BossPage.startBattle) root.N3BossPage.startBattle();
    },
    'admin-golden': () => {
      flags.goldenClock = !flags.goldenClock;
      if (root.N3BossPage && root.N3BossPage._setClock) {
        if (flags.goldenClock) root.N3BossPage._setClock(() => new Date(Date.UTC(2026, 11, 18, 13, 0, 0)));
        else root.N3BossPage._setClock(() => new Date());
      }
      applyChange(flags.goldenClock ? '⏰ Đã ép đồng hồ về 20:00 (Giờ vàng Boss)!' : '⏰ Đã trả đồng hồ về giờ thật');
    },
    'admin-boss-reset': () => {
      if (B().game.boss) {
        B().game.boss.lastDay = '';
        B().game.boss.dayPlays = 0;
        B().game.boss.dayRewardedPart = false;
        B().game.boss.dayRewardedWin = false;
      }
      applyChange('🔄 Đã reset 3/3 lượt Đấu Boss hôm nay!');
    },
    'admin-boss-win': () => {
      if (root.N3BossPage && root.N3BossPage.testWin) root.N3BossPage.testWin();
    },
    'admin-boss-lose': () => {
      if (root.N3BossPage && root.N3BossPage.testLose) root.N3BossPage.testLose();
    },
    'admin-boss-exit': () => {
      if (root.N3BossPage && root.N3BossPage.abandon) root.N3BossPage.abandon();
      App.render();
      App.toast('🚪 Đã thoát trận Đấu Boss (Admin Sandbox)');
    },
    'admin-boss-npc-fx': el => {
      if (root.N3BossPage && root.N3BossPage.previewNpc) {
        root.N3BossPage.previewNpc(el.dataset.npc || '');
      }
    },
    'admin-toggle-xray': () => {
      flags.xray = !flags.xray;
      const open = !!(document.getElementById('adminDialog') && document.getElementById('adminDialog').open);
      applyChange(flags.xray ? '👁️ Đã BẬT X-Ray hiện đáp án đúng!' : '👁️ Đã TẮT X-Ray', open);
    },
    'admin-toggle-onehit': () => {
      flags.oneHitBoss = !flags.oneHitBoss;
      const open = !!(document.getElementById('adminDialog') && document.getElementById('adminDialog').open);
      applyChange(flags.oneHitBoss ? '💥 Đã BẬT 1-Hit K.O. Boss (99.999 DMG)!' : '💥 Đã TẮT 1-Hit Boss', open);
    },
    'admin-toggle-infbooster': () => {
      flags.infBooster = !flags.infBooster;
      const open = !!(document.getElementById('adminDialog') && document.getElementById('adminDialog').open);
      applyChange(flags.infBooster ? '♾️ Đã BẬT vô hạn Booster NPC!' : '♾️ Đã TẮT vô hạn Booster', open);
    },
    'admin-quiz-autowin': () => {
      if (App._ && App._.autoWinQuiz) App._.autoWinQuiz();
    },
    'admin-quiz-booster-test': el => {
      if (App._ && App._.testQuizBooster) App._.testQuizBooster(el.dataset.npc || '');
    },
    'admin-quiz-booster-reset': () => {
      if (App._ && App._.resetQuizBooster) App._.resetQuizBooster();
    },

    // Tab 4: Vườn, Pomodoro & Fill Data
    'admin-fill-all': () => {
      Admin.fillMockActivity(B(), dev(), App.db, new Date(), { days: 14 });
      ensureMockLeaderboard();
      applyChange('✨ Đã fill đầy đủ data ảo (Nhật ký 14 ngày · Câu sai · Flashcard · Album · Vườn · BXH)!');
    },
    'admin-mock-lb': () => {
      ensureMockLeaderboard();
      applyChange('📊 Đã nạp BXH mẫu 3 Tab (cục bộ trong Sandbox)');
    },
    'admin-fill-four-seasons': () => {
      Admin.fillMockActivity(B(), dev(), App.db, new Date(), { days: 14, fourSeasons: true });
      applyChange('🌈 Đã mở đủ 4 giống cây & kích hoạt Vườn 4 Mùa!');
    },
    'admin-reset-fert': () => {
      const d = B().daily[today()];
      if (d) Object.values(d).forEach(row => { if (row && row.fu) row.fu = 0; });
      P.addDaily(B(), dev(), today(), 'fert', 5);
      applyChange('💧 Đã reset giới hạn tưới hôm nay & +5 bình nước!');
    },
    'admin-set-tree': () => {
      Admin.setTreeStage(B(), dev(), selTreeType, selTreeStage, new Date());
      closePanel();
      applyChange(`🌳 Đã đặt cây ${selTreeType} lên Stage ${selTreeStage}!`, false);
      adminGo('garden');
    },
    'admin-pomo-3s': () => {
      closePanel();
      if (root.N3Pomo && root.N3Pomo.fastForward) {
        root.N3Pomo.fastForward(3);
        adminGo('garden');
        App.toast('🍅 Đã tua Pomodoro còn 3 giây — chờ xem chuông & thưởng nhé!');
      }
    },
    'admin-go-garden': () => { closePanel(); adminGo('garden'); },

    // Tab 5: Dev / JSON & Thoát
    'admin-fx': el => {
      if (!root.N3FX) return;
      const fx = el.dataset.fx;
      if (fx === 'confetti') root.N3FX.confetti(40);
      else if (fx === 'ult') root.N3FX.bossUlt();
      else if (fx === 'ko') { root.N3FX.bossKO(); root.N3FX.confetti(40); }
    },
    'admin-apply-json': () => {
      const box = document.getElementById('admJsonBox');
      if (!box) return;
      try {
        const parsed = JSON.parse(box.value);
        Store.replace(P.normalize(parsed), 'local');
        applyChange('💾 Đã áp dụng JSON mới thành công!');
      } catch (e) {
        App.toast('❌ Lỗi JSON: ' + e.message);
      }
    },
    'admin-copy-json': () => {
      const box = document.getElementById('admJsonBox');
      if (!box) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(box.value).then(() => App.toast('📋 Đã sao chép JSON!')).catch(() => {});
      }
    },
    'admin-noti-local': () => {
      const sel = document.getElementById('admNotiScenario');
      const sc = sel ? sel.value : 'NOTI_01';
      if (root.N3NotifyClient) root.N3NotifyClient.sendLocalTest(sc, notiCrew() ? { crewId: notiCrew() } : {});
    },
    'admin-noti-worker': () => {
      const sel = document.getElementById('admNotiScenario');
      const sc = sel ? sel.value : 'NOTI_01';
      if (root.N3NotifyClient) root.N3NotifyClient.sendDelayedWorkerTest(sc, 15, notiCrew());
    },
    'admin-noti-cron': () => {
      if (!root.N3Notify || !root.N3NotifyClient) return;
      const sel = document.getElementById('admNotiScenario');
      const sc = sel ? sel.value : 'NOTI_01';
      const snap = root.N3NotifyClient.currentSnapshot();
      const simState = Object.assign({}, snap, { enabled: true });
      const hour = sc === 'NOTI_03' ? 19 : sc === 'NOTI_02' ? 21 : simState.hour;
      const minute = (sc === 'NOTI_03' || sc === 'NOTI_02') ? 30 : simState.minute;
      const res = root.N3Notify.evaluateSchedule(simState, { dayKey: today(), hour, minute, bossName: snap.bossName });
      App.toast(res.fire
        ? `✅ CRON BẮN ${res.scenario} · ${res.notification.title}: ${res.notification.body}`
        : `⏭️ CRON BỎ QUA (${res.reason}) · lastStudied=${snap.lastStudiedDay || 'chưa có'}`);
    },
    'admin-noti-prompt': () => {
      closePanel();
      if (root.N3NotifyClient) root.N3NotifyClient.openSoftPrompt(true);
    },
    'admin-noti-ios': () => {
      if (!root.N3NotifyClient) return;
      root.N3NotifyClient.simulateIOS = !root.N3NotifyClient.simulateIOS;
      root.N3NotifyClient.paint();
      openPanel('flows');
      App.toast(root.N3NotifyClient.simulateIOS ? '🍎 Đã BẬT giả lập Safari iOS — mở Cài đặt để xem hướng dẫn 2 bước!' : '🍎 Đã TẮT giả lập Safari iOS.');
    },
    // Không đóng bảng trước: đóng popup làm router lùi 1 bước lịch sử và huỷ luôn lệnh tải lại trang
    'admin-exit': () => Store.setAdminMode(false)
  });

  root.N3AdminUI = {
    flags,
    init,
    syncFab,
    openPanel,
    closePanel,
    openPasscodeModal,
    miniBarHTML
  };
})(typeof window !== 'undefined' ? window : globalThis);
