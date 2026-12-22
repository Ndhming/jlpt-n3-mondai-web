/**
 * Trang Băng Hải Tặc (#crew) & Hệ thống Mở khóa bậc thang (Lv.2 Nhân vật · Lv.3 BXH · Lv.5 Đấu Boss).
 * UMD/global: window.N3CrewPage
 */
(function (root) {
  'use strict';
  const App = root.N3App;
  const Store = root.N3Store;
  const U = root.N3Util;
  const P = root.N3Progress;
  const C = root.N3Crew;
  const A = root.N3Art;
  if (!App || !Store || !U || !P || !C) return;
  const { totals, changed, toast, announce, navigate } = App;
  const esc = U.esc;
  const B = () => Store.bundle;
  const dev = () => Store.dev;
  const today = () => U.dayKey();

  const ui = { tab: 'strawhat', lockedModal: null, unlockBanner: null, pickNpc: 'law', selCrew: 'luffy', selNpc: 'law', selBag: 'luffy' };
  const NAKAMA = '<span class="jp" lang="ja">仲間</span>';
  const COMING_SOON = { rank: true, boss: true };
  const isComingSoon = key => !!(COMING_SOON[key] && !Store.adminMode);

  function crewState() {
    const b = B();
    if (!b.game.crew) b.game.crew = P.empty().game.crew;
    return b.game.crew;
  }

  function activeCrewId() {
    const c = crewState();
    return (c.active && c.active[0]) || 'luffy';
  }
  function activeCrewStage(id) {
    const c = crewState();
    const cid = id || activeCrewId();
    return Math.max(1, Math.min(2, (c.stages && c.stages[cid]) || 1));
  }
  function activeNpcId() {
    const c = crewState();
    return (c.npc && c.npc[0]) || '';
  }
  function activeSkin(id) {
    const c = crewState();
    const cid = id || activeCrewId();
    return (c.equippedSkin && c.equippedSkin[cid] && c.equippedSkin[cid][0]) || '';
  }

  /** Nhãn nhỏ cho NPC chỉ dùng trong Đấu Boss (vd Boa) — dùng chung pop-up 1/6, tab Đồng minh, Slot 2 */
  const bossOnlyTag = n => n && !C.npcWorksIn(n.id, 'quiz') ? '<span class="crew-scope-tag">⚔️ Chỉ Đấu Boss</span>' : '';

  function imgTag(src, fallback, alt, cls) {
    const fb = esc(fallback || 'img/crew/luffy.webp');
    return `<img src="${esc(src)}" alt="${esc(alt || '')}" class="${esc(cls || '')}" decoding="async" onerror="this.onerror=null;this.src='${fb}'">`;
  }

  /** Cập nhật trạng thái ổ khóa trên 3 nút menu "Thêm" (crew, rank, boss) & chấm thông báo trên nút Thêm */
  function syncNavGates() {
    if (!C) return;
    const gates = C.featureGates(B());
    const cs = crewState();
    const map = { crew: gates.crew, rank: gates.rank, boss: gates.boss };
    Object.keys(map).forEach(key => {
      const btn = document.querySelector(`#moreMenu button[data-page="${key}"]`);
      if (!btn) return;
      const g = map[key];
      const soon = isComingSoon(key);
      btn.disabled = soon;
      btn.classList.toggle('is-soon', soon);
      btn.classList.toggle('nav-locked', soon || !g.unlocked);
      let tag = btn.querySelector('.gate-pill');
      if (soon) {
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'gate-pill';
          btn.appendChild(tag);
        }
        tag.className = 'gate-pill';
        tag.innerHTML = A.uiIcon('lock') + ' Sắp ra mắt';
        btn.title = 'Tính năng đang hoàn thiện — Sắp ra mắt!';
      } else if (!g.unlocked) {
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'gate-pill';
          btn.appendChild(tag);
        }
        tag.className = 'gate-pill';
        tag.innerHTML = A.uiIcon('lock') + ' ' + U.esc(g.badge);
        btn.title = g.hint;
      } else if (key === 'crew' && !cs.npcClaimed) {
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'gate-pill is-gift';
          btn.appendChild(tag);
        }
        tag.className = 'gate-pill is-gift';
        tag.textContent = '🎁 Quà';
        btn.title = 'Chọn miễn phí 1/6 Đồng minh (仲間)';
      } else {
        if (tag) tag.remove();
        btn.removeAttribute('title');
      }
    });
    const moreBtn = document.getElementById('navMore');
    if (moreBtn) {
      const needFreeNpc = gates.crew.unlocked && !cs.npcClaimed;
      const bossLive = !isComingSoon('boss') && gates.boss.unlocked && !!(root.N3Boss && root.N3Boss.isWindowOpen());
      moreBtn.classList.toggle('has-badge', needFreeNpc || bossLive);
    }
    syncAdminFab();
  }

  /** Spotlight Modal Tutorial Trigger khi vừa mở khóa tính năng mới */
  function showUnlockTutorial(item) {
    const dlg = document.getElementById('gateDialog');
    const body = document.getElementById('gateBody');
    if (!dlg || !body || !item) return;
    body.innerHTML = `<div class="crew-tut-box">
      <div class="crew-tut-hero">
        <span class="crew-tut-glow" aria-hidden="true"></span>
        <img src="${esc(item.icon)}" alt="" class="crew-tut-ic" decoding="async">
      </div>
      <span class="pill">🎉 MỞ KHÓA TÍNH NĂNG MỚI · ${esc(item.badge || '')}</span>
      <h2 id="gateTitle">${esc(item.name)}</h2>
      <p class="muted">${esc(item.desc)}</p>
      <div class="crew-tut-actions">
        <button class="btn primary crew-tut-cta" data-action="crew-tut-go" data-target="${esc(item.page)}">${A.richLabel(item.cta || 'Trải nghiệm ngay →')}</button>
        <button class="plain small muted" data-action="crew-tut-later">Để sau</button>
      </div>
    </div>`;
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  /**
   * Kiểm tra người chơi có vừa vượt mốc mở khóa tính năng mới không.
   * silent = true (lúc tải trang / di trú tài khoản cũ): tự đánh dấu seen cho các mốc đã mở sẵn để không spam pop-up.
   */
  function checkFeatureUnlocks(silent) {
    if (!C) return null;
    const b = B();
    const cs = crewState();
    const gates = C.featureGates(b);
    const order = [
      { key: 'crew', badge: 'Lv.2', name: 'Băng Hải Tặc đã mở!', desc: 'Bạn vừa mở khóa đội hình Mũ Rơm! Hãy vào chọn miễn phí ngay 1 trong 6 Đồng minh (仲間) mang Kahoot Booster đầu tiên nhé.', cta: '🎁 Vào chọn Đồng minh miễn phí →', page: 'crew', icon: 'img/ui/jolly-roger.webp' },
      { key: 'rank', badge: 'Lv.3', name: 'Bảng Xếp Hạng 3 Tab đã mở!', desc: 'Đua Top PK Boss, Truy Nã EXP Tuần / Level Cao và hành trình chinh phục Đại Hải Trình cùng bạn bè.', cta: '🏆 Xem Bảng Xếp Hạng ngay →', page: 'rank', icon: 'img/ui/wanted.webp' },
      { key: 'boss', badge: 'Lv.5', name: 'Đấu Boss Hằng Ngày đã mở!', desc: 'Săn 7 Boss xoay tua mỗi ngày trong khung giờ vàng (12:00–13:30 & 19:30–22:00) để nhận Berry & Item Level Up!', cta: '⚔️ Khám phá Đấu Boss ngay →', page: 'boss', icon: 'img/ui/boss-clash.webp' }
    ];
    let newly = null;
    let dirty = false;
    for (const item of order) {
      if (isComingSoon(item.key)) continue;
      if (gates[item.key].unlocked && !cs.unlockSeen[item.key]) {
        cs.unlockSeen[item.key] = true;
        dirty = true;
        if (!silent && !newly) newly = item;
      }
    }
    if (dirty) changed();
    if (newly) {
      ui.unlockBanner = newly;
      toast(`🎉 Đã mở khóa: ${newly.name}`);
      if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(32); }
      showUnlockTutorial(newly);
    }
    syncNavGates();
    return newly;
  }

  /** Trang đã mở khoá chưa (không hiện gì) */
  function canOpen(page) {
    if (!C || !['crew', 'rank', 'boss'].includes(page)) return true;
    if (isComingSoon(page)) return false;
    const g = C.featureGates(B())[page];
    return !!(g && g.unlocked);
  }
  /** Kiểm tra quyền truy cập trước khi điều hướng vào crew/rank/boss */
  function guardPage(page) {
    if (canOpen(page)) return true;
    if (isComingSoon(page)) return false;
    const g = C.featureGates(B())[page];
    const labels = {
      crew: { title: 'Băng Hải Tặc', icon: 'img/ui/jolly-roger.webp' },
      rank: { title: 'Bảng Xếp Hạng 3 Tab', icon: 'img/ui/wanted.webp' },
      boss: { title: 'Đấu Boss Hằng Ngày', icon: 'img/ui/boss-clash.webp' }
    };
    const meta = labels[page];
    const dlg = document.getElementById('gateDialog');
    const body = document.getElementById('gateBody');
    if (dlg && body) {
      body.innerHTML = `<div class="crew-gate-box">
        <div class="crew-gate-head">
          <img src="${meta.icon}" alt="" class="crew-gate-ic" decoding="async">
          <div><span class="pill">${A.uiIcon('lock')} Chưa mở khóa · Mốc ${esc(g.badge)}</span><h2 id="gateTitle">${esc(meta.title)}</h2></div>
        </div>
        <p class="muted">${esc(g.requirement)}</p>
        <div class="crew-gate-prog">
          <div class="row small"><span>Tiến độ mở khóa</span><b>${g.progressPct}%</b></div>
          <div class="bar"><span style="width:${g.progressPct}%"></span></div>
          <small class="muted">${esc(g.hint)}</small>
        </div>
        <div class="row" style="margin-top:14px;justify-content:flex-end">
          <button class="btn" data-action="crew-gate-close">Đóng</button>
          <button class="btn primary" data-action="crew-gate-study">Luyện tập ngay →</button>
        </div>
      </div>`;
      if (typeof dlg.showModal === 'function') dlg.showModal();
    } else {
      toast(`🔒 ${meta.title}: ${g.hint}`);
    }
    return false;
  }

  /** Giữ màn Main (Hải đồ) sạch thoáng — 3 tính năng mới nằm gọn trong menu "Thêm" + Tutorial Trigger khi mở khóa */
  function homeShortcutsHTML() {
    return '';
  }

  // ---------------------------------------------------------------------------
  // Chế độ Admin Sandbox: ủy quyền toàn bộ sang N3AdminUI (components/admin.js)
  // ---------------------------------------------------------------------------
  function syncAdminFab() {
    if (root.N3AdminUI && root.N3AdminUI.syncFab) root.N3AdminUI.syncFab();
  }
  function openAdminPanel() {
    if (root.N3AdminUI && root.N3AdminUI.openPanel) root.N3AdminUI.openPanel();
  }

  /** Pop-up nổi bắt buộc chọn 1/6 Đồng minh miễn phí khi vào #crew lần đầu */
  function ensureFreeNpcDialog() {
    let dlg = document.getElementById('freeNpcDialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'freeNpcDialog';
      dlg.className = 'crew-free-dialog';
      dlg.setAttribute('aria-modal', 'true');
      dlg.setAttribute('aria-labelledby', 'freeNpcTitle');
      dlg.addEventListener('cancel', ev => {
        if (!crewState().npcClaimed) ev.preventDefault();
      });
      dlg.addEventListener('close', () => {
        if (App.page === 'crew' && !crewState().npcClaimed && !dlg.open && typeof dlg.showModal === 'function') {
          dlg.showModal();
        }
      });
      document.body.appendChild(dlg);
    }
    return dlg;
  }

  function closeFreeNpcModal() {
    const dlg = document.getElementById('freeNpcDialog');
    if (dlg) {
      if (dlg.open) dlg.close();
      dlg.innerHTML = '';
    }
  }

  function renderFreeNpcModal() {
    const cs = crewState();
    if (App.page !== 'crew' || cs.npcClaimed) {
      closeFreeNpcModal();
      return;
    }
    // Không đè lên Spotlight Tutorial hoặc Admin/Onboarding đang mở
    const gate = document.getElementById('gateDialog');
    if (gate && gate.open) return;

    const dlg = ensureFreeNpcDialog();
    const pick = C.npcById(ui.pickNpc) || C.NPC_ROSTER[0];
    const scopeTxt = C.npcScopeText(pick.id, isComingSoon('boss'));
    dlg.innerHTML = `<div class="crew-free-npc" role="region" aria-label="Chọn miễn phí 1 Đồng minh">
      <div class="crew-fn-head">
        <span class="crew-fn-badge">🎁 QUÀ KHỞI ĐẦU · MIỄN PHÍ 1/6</span>
        <h2 id="freeNpcTitle">Chọn Đồng minh (${NAKAMA}) đầu tiên của bạn!</h2>
        <p class="muted small">Đồng minh đi song song với Nhân vật chính và mang theo <b>Kahoot Booster chủ động</b> (2 lần/trận). 5 Đồng minh còn lại có thể chiêu mộ sau bằng Berry.</p>
        <p class="crew-mob-hint small muted">📱 Chạm để chọn · Giữ nhẹ vào nhân vật để xem chi tiết kỹ năng</p>
      </div>
      <div class="crew-fn-grid">
        ${C.NPC_ROSTER.map(n => {
          const sel = pick.id === n.id;
          return `<button type="button" class="crew-fn-card${sel ? ' is-selected' : ''}" data-action="crew-free-pick" data-id="${n.id}" data-hold-kind="npc" data-hold-id="${n.id}" data-pick-group="free" style="--npc-c:${n.color}" aria-pressed="${sel}">
            <span class="crew-fn-check" aria-hidden="true">✓</span>
            <span class="crew-fn-av">${imgTag(C.npcImage(n.id), 'img/crew/luffy.webp', n.name, '')}</span>
            <strong class="crew-fn-name">${esc(n.name)}</strong>
            ${bossOnlyTag(n)}
            <span class="crew-booster-tag" style="--npc-c:${n.color}">${A.npcIcon(n)} ${esc(n.short)}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="crew-fn-preview" style="--npc-c:${pick.color}">
        <div class="crew-fn-prev-av">${imgTag(C.npcImage(pick.id), 'img/crew/luffy.webp', pick.name, '')}</div>
        <div class="crew-fn-prev-info">
          <div class="crew-fn-prev-top">
            <strong>${esc(pick.name)}</strong>
            <span class="crew-booster-tag" style="--npc-c:${pick.color}">${A.npcIcon(pick)} ${esc(pick.booster)}</span>
          </div>
          <p class="small">${esc(pick.desc)}</p>
          <small class="muted">⚡ ${pick.uses} lần / trận · ${scopeTxt}</small>
        </div>
        <button class="btn primary crew-fn-cta" data-action="crew-claim-npc" data-id="${pick.id}">🎁 Chiêu mộ miễn phí ${esc(pick.name)} →</button>
      </div>
      <div class="crew-mob-bar">
        <div class="crew-mob-bar-info">
          <strong>${esc(pick.name)}</strong>
          <small class="muted">${A.npcIcon(pick)} ${esc(pick.booster)} · ${esc(pick.short)}</small>${bossOnlyTag(pick)}
        </div>
        <div class="crew-mob-bar-acts">
          <button class="btn" data-action="crew-detail" data-kind="npc" data-id="${pick.id}">ⓘ Chi tiết</button>
          <button class="btn primary" data-action="crew-claim-npc" data-id="${pick.id}">Chọn ${esc(pick.name)}</button>
        </div>
      </div>
    </div>`;
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  /** Trang chính Băng Hải Tặc (#crew) */
  function renderCrew() {
    if (!C) return '<div class="panel"><p>Đang tải dữ liệu Băng Hải Tặc…</p></div>';
    const b = B(), cs = crewState(), t = totals();
    const actId = activeCrewId();
    const act = C.crewById(actId) || C.CREW_ROSTER[0];
    const actStage = activeCrewStage(actId);
    const actNpc = C.npcById(activeNpcId());
    const evo = C.canEvolve(b, actId, t.berry);

    if (!cs.npcClaimed) setTimeout(renderFreeNpcModal, 0);
    else closeFreeNpcModal();
    const freeNpcBanner = '';

    const activePanel = `<section class="panel crew-loadout">
      <div class="crew-slot">
        <div class="crew-slot-av is-pose stage-${actStage}${actStage >= 2 ? ' is-breathing' : ''}" style="--ic:${act.color}">
          ${imgTag(C.crewPoseImage(act.id, actStage), `img/crew/${act.id}.webp`, act.name, '')}
          <span class="crew-stage-pill">Stage ${actStage}/${C.MAX_STAGE}</span>
        </div>
        <div class="crew-slot-info">
          <span class="kicker">SLOT 1 · NHÂN VẬT CHÍNH</span>
          <h2>${esc(act.name)} <small class="muted">· ${esc(act.title)}</small></h2>
          <p class="small"><b>Nội tại:</b> ${esc(act.passiveDesc)} (<b>${esc(C.passiveText(act, actStage))}</b>) · <b>Sát thương nền:</b> +${actStage >= 2 ? 10 : 0}%</p>
          <p class="small muted"><b>Tuyệt chiêu Nộ:</b> ${esc(act.skillName)} — Làm bài: Combo ×5 / ×10 / ×15 (+1 / +2 / +3 EXP khi nộp bài) · Đấu Boss: ×3…×15 (+35% sát thương)</p>
          ${evo.maxed ? `<div class="crew-maxed">✨ Đã đạt cấp Tiến hóa tối đa (Stage 2 · Sau Timeskip)</div>` : `<div class="crew-evo-box">
            <div class="crew-evo-reqs">
              <span class="${evo.hasQuestions ? 'ok' : ''}">${A.uiIcon('quill')} ${evo.questions}/${evo.needQuestions} câu</span>
              <span class="${evo.hasItems ? 'ok' : ''}">${imgTag(C.itemImage(act.id), `img/crew/${act.id}.webp`, act.itemName, 'gomu-ic')} ${evo.items}/${evo.needItems} ${esc(act.itemName)}</span>
              <span class="${evo.hasBerry ? 'ok' : ''}">${A.uiIcon('berry-coin')} ${t.berry}/${evo.needBerry} Berry</span>
            </div>
            <button class="btn ${evo.ok ? 'primary' : ''}" data-action="crew-evolve" data-id="${act.id}" ${evo.ok ? '' : 'disabled'}>⚡ Tiến hóa Stage 2 (+10%)</button>
          </div>`}
        </div>
      </div>
      <div class="crew-slot crew-slot-npc">
        <div class="crew-slot-av">
          ${actNpc ? imgTag(C.npcImage(actNpc.id), 'img/crew/luffy.webp', actNpc.name, '') : '<span class="crew-empty-ic">' + A.uiIcon('alliance') + '</span>'}
        </div>
        <div class="crew-slot-info">
          <span class="kicker">SLOT 2 · ĐỒNG MINH (${NAKAMA})</span>
          <h3>${actNpc ? `${esc(actNpc.name)} · ${A.npcIcon(actNpc)} ${esc(actNpc.booster)}` : 'Chưa trang bị Đồng minh'}</h3>
          ${bossOnlyTag(actNpc)}
          <p class="small muted">${actNpc ? esc(actNpc.desc) : `Hãy chọn miễn phí 1 trong 6 Đồng minh (${NAKAMA}) phía trên để mở khóa Kahoot Booster chủ động!`}</p>
        </div>
      </div>
    </section>`;

    const tabs = `<div class="crew-tabs" role="tablist" aria-label="Danh mục Băng Hải Tặc">
      <button role="tab" aria-selected="${ui.tab === 'strawhat'}" data-action="crew-tab" data-tab="strawhat">${A.uiIcon('jolly-roger')} Băng Mũ Rơm (${cs.unlocked.length}/9)</button>
      <button role="tab" aria-selected="${ui.tab === 'npc'}" data-action="crew-tab" data-tab="npc">${A.uiIcon('alliance')} Đồng minh (${cs.npcs.length}/6)</button>
      <button role="tab" aria-selected="${ui.tab === 'bag'}" data-action="crew-tab" data-tab="bag">🎒 Hành lý</button>
    </div>`;

    let body = '';
    if (ui.tab === 'strawhat') {
      const selC = C.crewById(ui.selCrew) || C.CREW_ROSTER[0];
      const selCOwned = cs.unlocked.includes(selC.id);
      const selCAct = actId === selC.id;
      const selCBuy = !selCOwned && t.berry >= selC.cost;
      body = `<p class="crew-mob-hint small muted" style="margin:0 0 8px">📱 Chạm để chọn · Giữ nhẹ vào nhân vật để xem chi tiết kỹ năng</p>
      <div class="crew-grid">
        ${C.CREW_ROSTER.map(c => {
          const owned = cs.unlocked.includes(c.id);
          const isAct = actId === c.id;
          const stg = activeCrewStage(c.id);
          const items = P.crewItemsLeft(b, c.id);
          const used = P.crewUsedQ(b, c.id);
          const canBuy = !owned && t.berry >= c.cost;
          return `<article class="panel crew-card${isAct ? ' is-active' : ''}${owned ? '' : ' is-locked'}${ui.selCrew === c.id ? ' is-selected' : ''}" data-hold-kind="crew" data-hold-id="${c.id}" data-pick-group="crew" style="--npc-c:${c.color}">
            <div class="crew-card-top">
              <span class="crew-card-av">${imgTag(C.crewImage(c.id, stg, activeSkin(c.id)), `img/crew/${c.id}.webp`, c.name, '')}${!owned ? '<i class="crew-lock-ic" aria-label="Chưa mở khóa">' + A.uiIcon('lock') + '</i>' : isAct ? '<i class="crew-star-ic" aria-label="Đang dẫn đội">⭐</i>' : ''}</span>
              <div class="crew-card-meta">
                <span class="crew-tier">${esc(c.tierLabel)}</span>
                <h3>${esc(c.name)}</h3>
                <small class="muted">${owned ? `Stage ${stg}/${C.MAX_STAGE} · ${used} câu · ${items} mảnh` : esc(c.title)}</small>
              </div>
            </div>
            <p class="small">${esc(c.passiveDesc)} (<b>${C.passiveLabel(c, 1)}</b> → <b>${C.passiveLabel(c, 2)}</b>)</p>
            <span class="crew-feature-tag">${esc(C.FEATURE_LABEL[c.when] || '')}</span>
            <div class="crew-card-foot">
              ${isAct ? '<span class="pill">⭐ Đang dẫn đội</span>'
                : owned ? `<button class="btn primary" data-action="crew-equip" data-id="${c.id}">Chọn dẫn đội</button>`
                : `<button class="btn ${canBuy ? 'primary' : ''}" data-action="crew-buy" data-id="${c.id}" ${canBuy ? '' : 'disabled'}>Mở khóa · ${c.cost} Berry</button>`}
            </div>
          </article>`;
        }).join('')}
      </div>
      <div class="crew-mob-bar panel">
        <div class="crew-mob-bar-info">
          <strong>${esc(selC.name)} ${selCOwned ? `· Stage ${activeCrewStage(selC.id)}/2` : `· ${A.uiIcon('lock')} ${selC.cost} Berry`}</strong>
          <small class="muted">${esc(selC.passiveDesc)} (${esc(C.passiveText(selC, activeCrewStage(selC.id)))})</small>
        </div>
        <div class="crew-mob-bar-acts">
          <button class="btn" data-action="crew-detail" data-kind="crew" data-id="${selC.id}">ⓘ Chi tiết</button>
          ${selCAct ? '<span class="pill">⭐ Đang dẫn</span>'
            : selCOwned ? `<button class="btn primary" data-action="crew-equip" data-id="${selC.id}">Chọn dẫn đội</button>`
            : `<button class="btn ${selCBuy ? 'primary' : ''}" data-action="crew-buy" data-id="${selC.id}" ${selCBuy ? '' : 'disabled'}>Mở · ${selC.cost}</button>`}
        </div>
      </div>`;
    } else if (ui.tab === 'npc') {
      const selN = C.npcById(ui.selNpc) || C.NPC_ROSTER[0];
      const selNOwned = cs.npcs.includes(selN.id);
      const selNAct = activeNpcId() === selN.id;
      const free = !cs.npcClaimed;
      const selNBuy = !selNOwned && (free || t.berry >= selN.cost);
      body = `<p class="crew-mob-hint small muted" style="margin:0 0 8px">📱 Chạm để chọn · Giữ nhẹ vào Đồng minh để xem chi tiết kỹ năng</p>
      <div class="crew-npc-grid">
        ${C.NPC_ROSTER.map(n => {
          const owned = cs.npcs.includes(n.id);
          const isAct = activeNpcId() === n.id;
          const canBuy = !owned && (free || t.berry >= n.cost);
          return `<article class="panel crew-npc-card${isAct ? ' is-active' : ''}${owned ? '' : ' is-locked'}${ui.selNpc === n.id ? ' is-selected' : ''}" data-hold-kind="npc" data-hold-id="${n.id}" data-pick-group="npc" style="--npc-c:${n.color}">
            <div class="crew-npc-top">
              <span class="crew-npc-av" style="--npc-c:${n.color}">${imgTag(C.npcImage(n.id), 'img/crew/luffy.webp', n.name, '')}${!owned ? '<i class="crew-lock-ic" aria-label="Chưa chiêu mộ">' + A.uiIcon('lock') + '</i>' : isAct ? '<i class="crew-star-ic" aria-label="Đang hỗ trợ">⭐</i>' : ''}</span>
              <div><strong>${esc(n.name)}</strong><span class="crew-booster-tag" style="--npc-c:${n.color}">${A.npcIcon(n)} ${esc(n.booster)}</span>${bossOnlyTag(n)}</div>
            </div>
            <p class="small muted">${esc(n.desc)}</p>
            <div class="crew-card-foot">
              ${isAct ? '<span class="pill">⭐ Đang hỗ trợ</span>'
                : owned ? `<button class="btn primary" data-action="crew-equip-npc" data-id="${n.id}">Trang bị Đồng minh</button>`
                : free ? `<button class="btn primary" data-action="crew-claim-npc" data-id="${n.id}">🎁 Chọn miễn phí</button>`
                : `<button class="btn ${canBuy ? 'primary' : ''}" data-action="crew-buy-npc" data-id="${n.id}" ${canBuy ? '' : 'disabled'}>Chiêu mộ · ${n.cost} Berry</button>`}
            </div>
          </article>`;
        }).join('')}
      </div>
      <div class="crew-mob-bar panel">
        <div class="crew-mob-bar-info">
          <strong>${esc(selN.name)} ${selNOwned ? '' : free ? '· 🎁 Miễn phí' : `· ${A.uiIcon('lock')} ${selN.cost} Berry`}</strong>
          <small class="muted">${A.npcIcon(selN)} ${esc(selN.booster)} · ${esc(selN.short)}</small>${bossOnlyTag(selN)}
        </div>
        <div class="crew-mob-bar-acts">
          <button class="btn" data-action="crew-detail" data-kind="npc" data-id="${selN.id}">ⓘ Chi tiết</button>
          ${selNAct ? '<span class="pill">⭐ Đang hỗ trợ</span>'
            : selNOwned ? `<button class="btn primary" data-action="crew-equip-npc" data-id="${selN.id}">Trang bị</button>`
            : free ? `<button class="btn primary" data-action="crew-claim-npc" data-id="${selN.id}">Chọn miễn phí</button>`
            : `<button class="btn ${selNBuy ? 'primary' : ''}" data-action="crew-buy-npc" data-id="${selN.id}" ${selNBuy ? '' : 'disabled'}>Mở · ${selN.cost}</button>`}
        </div>
      </div>`;
    } else {
      const selB = C.crewById(ui.selBag) || C.CREW_ROSTER[0];
      const selQty = P.crewItemsLeft(b, selB.id);
      const selPct = Math.min(100, Math.round(selQty * 100 / C.EVOLVE_REQ.items));
      body = `<section class="panel">
        <h3 style="margin-top:0">🎒 Túi Nguyên liệu Tiến hóa (9 loại Item Level Up)</h3>
        <p class="small muted">Bấm vào từng ô vật phẩm để xem tiến độ & nguồn rơi. Cần <b>6 mảnh</b> + <b>60 câu luyện cùng</b> + <b>500 Berry</b> để tiến hóa Stage 2 (+10%).</p>
        <div class="inv-wrap">
          <div class="inv-grid">
            ${C.CREW_ROSTER.map(c => {
              const cnt = P.crewItemsLeft(b, c.id);
              const cls = cnt >= C.EVOLVE_REQ.items ? 'has is-ready' : cnt > 0 ? 'has' : 'is-empty';
              return `<button class="inv-slot ${cls}${ui.selBag === c.id ? ' active' : ''}" style="--ic:${c.color}" data-action="crew-bag-pick" data-id="${c.id}" aria-label="${esc(c.itemName)} của ${esc(c.name)}, hiện có ${cnt}">
                ${imgTag(C.itemImage(c.id), `img/crew/${c.id}.webp`, c.itemName, '')}
                <span class="inv-q">×${cnt}</span>
              </button>`;
            }).join('')}
          </div>
          <div class="inv-detail" style="--ic:${selB.color}">
            <div class="inv-dhead">
              <span class="inv-dic">${imgTag(C.itemImage(selB.id), `img/crew/${selB.id}.webp`, selB.itemName, '')}</span>
              <div>
                <span class="pill" style="margin-bottom:4px">Nguyên liệu · ${esc(selB.name)}</span>
                <h3 style="margin:0">${esc(selB.itemName)}</h3>
              </div>
            </div>
            <p class="small muted" style="margin:0">Dùng để tiến hóa <b>${esc(selB.name)}</b> từ Stage 1 lên <b>Stage 2 (+10%)</b>.</p>
            <div class="inv-prog">
              <div class="inv-bar"><i style="width:${selPct}%"></i></div>
              <div class="inv-meta"><span>Đang sở hữu: <b>×${selQty}</b></span><span>${Math.min(selQty, C.EVOLVE_REQ.items)}/${C.EVOLVE_REQ.items} mảnh</span></div>
            </div>
            <p class="small muted" style="margin:0">📍 Nguồn rơi: Đề mới (15–30%), Lộ trình (25%), Thu hoạch cây Stage 7 (30–100%), Hạ Daily Boss (35–100%).</p>
          </div>
        </div>
      </section>
      <section class="panel crew-wano-preview" style="margin-top:14px">
        <div class="row"><div>
          <span class="pill">🌸 SẮP MỞ · ĐỢT GACHA SKIN</span>
          <h3>${esc(C.BANNER_WANO.name)}</h3>
          <p class="small muted">Bộ 9 trang phục Võ sĩ Wano (Skin Đợt 1) sẽ mở quay bằng Berry ở bản cập nhật kế tiếp — không pay-to-win, giữ nguyên cân bằng học tập.</p>
        </div></div>
        <div class="crew-wano-row">
          ${C.BANNER_WANO.skins.map(s => `<span class="crew-wano-chip" title="${esc(s.name)}">${imgTag(s.img, `img/crew/${s.crewId}.webp`, s.name, '')}<small>${esc(s.name.split(' · ')[0])}</small></span>`).join('')}
        </div>
      </section>`;
    }

    return `<div class="crew-page">
      <div class="section-head">
        <div>
          <h1>${A.uiIcon('jolly-roger')} Băng Hải Tặc</h1>
          <p class="muted">Đồng hành cùng 9 thành viên Mũ Rơm (2 Stage) & 6 Đồng minh (${NAKAMA}) · Berry hiện có: <b>${t.berry}</b></p>
        </div>
        <button class="btn" data-page="home">← Hải đồ</button>
      </div>
      ${freeNpcBanner}
      ${activePanel}
      ${tabs}
      ${body}
    </div>`;
  }

  function equipCrew(id) {
    const cs = crewState();
    if (!cs.unlocked.includes(id)) return;
    const now = Date.now();
    cs.active = [id, Math.max((cs.active && cs.active[1]) || 0, now) + 1];
    P.setPref(B(), 'companion', id, now);
    changed();
    const c = C.crewById(id);
    toast(`🏴‍☠️ ${c ? c.name : id} đã lên làm thuyền trưởng dẫn đội!`);
    App.render();
  }

  function buyCrew(id) {
    const t = totals();
    const chk = C.canUnlockCrew(B(), id, t.berry);
    if (!chk.ok) { toast('Chưa đủ Berry để chiêu mộ!'); return; }
    const c = C.crewById(id);
    P.addDaily(B(), dev(), today(), 'sb', chk.cost);
    const cs = crewState();
    if (!cs.unlocked.includes(id)) cs.unlocked.push(id);
    cs.stages[id] = 1;
    const now = Date.now();
    cs.active = [id, Math.max((cs.active && cs.active[1]) || 0, now) + 1];
    P.setPref(B(), 'companion', id, now);
    changed();
    if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(24); }
    toast(`🎉 Đã chiêu mộ ${c.name} (-${chk.cost} Berry)!`);
    App.render();
  }

  /** Hoạt cảnh Tiến hóa Cách 3 (Stage 1 → Stage 2): sân khấu toàn màn hình có nút Bỏ qua + 6 mảnh Item bay xoáy */
  function playEvolutionAnimation(c) {
    if (!c || typeof document === 'undefined') return;
    const prev = document.getElementById('crewEvoOverlay');
    if (prev) prev.remove();
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ov = document.createElement('div');
    ov.id = 'crewEvoOverlay';
    ov.className = 'evo-overlay open ' + (reduce ? 'phase-reveal' : 'phase-charge');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', `Tiến hóa ${c.name} lên Stage 2`);
    const orbsHTML = [0, 1, 2, 3, 4, 5].map(i =>
      `<span class="evo-orb" style="--ang:${i * 60}deg;--del:${(i * 0.06).toFixed(2)}s"><img src="${esc(C.itemImage(c.id))}" alt="" decoding="async"></span>`
    ).join('');
    ov.innerHTML = `
      <button class="btn evo-skip" id="crewEvoSkip" ${reduce ? 'hidden' : ''}>Bỏ qua ✕</button>
      <div class="evo-stage" style="--ic:${c.color}">
        <span class="pill" id="crewEvoBadge">${reduce ? '🎉 TIẾN HÓA THÀNH CÔNG!' : '⚡ HỘI TỤ 6 MẢNH ' + esc(c.itemName).toUpperCase()}</span>
        <div class="evo-arena">
          <div class="evo-ring"></div>
          <div class="evo-shock"></div>
          <div class="evo-flash"></div>
          <div>${orbsHTML}</div>
          <img id="crewEvoImg" class="evo-char" src="${esc(C.crewPoseImage(c.id, reduce ? 2 : 1))}" alt="${esc(c.name)}" decoding="async">
        </div>
        <h2 id="crewEvoTitle" style="margin:0;color:#fff">${reduce ? esc(c.name) + ' · Stage 2!' : esc(c.name) + ' đang tiến hóa...'}</h2>
        <div class="evo-stat-card">
          <b>✨ Stage 2 · Sau Timeskip</b>
          <div class="small" style="opacity:.92;margin-top:4px">Sát thương nền: <b>+0% → +10%</b> · Nội tại: <b>${C.passiveLabel(c, 1)} → ${C.passiveLabel(c, 2)}</b></div>
        </div>
        <button class="btn primary" id="crewEvoDone" ${reduce ? '' : 'hidden'} style="width:100%;justify-content:center">🎉 Tuyệt vời!</button>
      </div>`;
    document.body.appendChild(ov);

    const timers = [];
    const close = () => { timers.forEach(clearTimeout); ov.remove(); };
    const skipBtn = ov.querySelector('#crewEvoSkip');
    const doneBtn = ov.querySelector('#crewEvoDone');
    if (skipBtn) skipBtn.onclick = close;
    if (doneBtn) doneBtn.onclick = close;

    if (!reduce) {
      timers.push(setTimeout(() => {
        ov.className = 'evo-overlay open phase-burst';
        if (root.N3FX && root.N3FX.bossUlt) root.N3FX.bossUlt();
      }, 1150));
      timers.push(setTimeout(() => {
        const img = ov.querySelector('#crewEvoImg');
        if (img) img.src = C.crewPoseImage(c.id, 2);
        const badge = ov.querySelector('#crewEvoBadge');
        if (badge) badge.textContent = '🎉 TIẾN HÓA THÀNH CÔNG!';
        const title = ov.querySelector('#crewEvoTitle');
        if (title) title.textContent = `${c.name} · Stage 2!`;
        ov.className = 'evo-overlay open phase-reveal';
        if (doneBtn) doneBtn.hidden = false;
        if (skipBtn) skipBtn.hidden = true;
        if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(44); }
      }, 1650));
    }
  }

  function evolveCrew(id) {
    const t = totals();
    const chk = C.canEvolve(B(), id, t.berry);
    if (!chk.ok) { toast('Chưa đủ điều kiện tiến hóa Stage 2!'); return; }
    const c = C.crewById(id);
    if (!P.spendCrewItem(B(), id, chk.needItems)) return;
    P.addDaily(B(), dev(), today(), 'sb', chk.needBerry);
    crewState().stages[id] = 2;
    changed();
    toast(`⚡ ${c.name} đã tiến hóa lên Stage 2 (+10%)!`);
    announce(`${c.name} đã tiến hóa lên Stage 2.`);
    App.render();
    playEvolutionAnimation(c);
  }

  function claimOrBuyNpc(id, expectFree) {
    const t = totals();
    const chk = C.canUnlockNpc(B(), id, t.berry);
    if (!chk.ok) { toast('Chưa đủ Berry để chiêu mộ Đồng minh!'); return; }
    if (expectFree && !chk.free) return;
    const n = C.npcById(id);
    if (!chk.free && chk.cost > 0) P.addDaily(B(), dev(), today(), 'sb', chk.cost);
    const cs = crewState();
    cs.npcClaimed = true;
    if (!cs.npcs.includes(id)) cs.npcs.push(id);
    const now = Date.now();
    cs.npc = [id, Math.max((cs.npc && cs.npc[1]) || 0, now) + 1];
    if (B().game.boss) B().game.boss.npc = id;
    changed();
    if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(22); }
    toast(chk.free ? `🎁 Đã chọn Đồng minh ${n.name} (${n.booster}) miễn phí!` : `🎉 Đã chiêu mộ Đồng minh ${n.name} (-${chk.cost} Berry)!`);
    App.render();
  }

  function equipNpc(id) {
    const cs = crewState();
    if (!cs.npcs.includes(id)) return;
    const now = Date.now();
    cs.npc = [id, Math.max((cs.npc && cs.npc[1]) || 0, now) + 1];
    if (B().game.boss) B().game.boss.npc = id;
    changed();
    const n = C.npcById(id);
    toast(`🤝 Đã trang bị Đồng minh ${n ? n.name : id} (${n ? n.booster : ''})!`);
    App.render();
  }

  /** Mở modal thông tin chi tiết cân đối (khi Hold trên mobile hoặc bấm ⓘ Chi tiết) */
  function openDetailModal(kind, id) {
    const dlg = document.getElementById('gateDialog');
    const body = document.getElementById('gateBody');
    if (!dlg || !body) return;
    const b = B(), cs = crewState(), t = totals();

    if (kind === 'npc') {
      const n = C.npcById(id);
      if (!n) return;
      const owned = cs.npcs.includes(n.id);
      const isAct = activeNpcId() === n.id;
      const free = !cs.npcClaimed;
      const canBuy = !owned && (free || t.berry >= n.cost);
      const actionBtn = isAct ? '<span class="pill">⭐ Đang hỗ trợ</span>'
        : owned ? `<button class="btn primary" data-action="crew-detail-act" data-do="equip-npc" data-id="${n.id}">Trang bị Đồng minh</button>`
        : free ? `<button class="btn primary" data-action="crew-detail-act" data-do="claim-npc" data-id="${n.id}">🎁 Chọn miễn phí ${esc(n.name)}</button>`
        : `<button class="btn ${canBuy ? 'primary' : ''}" data-action="crew-detail-act" data-do="buy-npc" data-id="${n.id}" ${canBuy ? '' : 'disabled'}>Chiêu mộ · ${n.cost} Berry</button>`;
      body.innerHTML = `<div class="crew-det-box" style="--ic:${n.color}">
        <div class="crew-det-top">
          <div class="crew-det-art">${imgTag(C.npcImage(n.id), 'img/crew/luffy.webp', n.name, '')}</div>
          <div class="crew-det-head">
            <span class="pill">Đồng minh (${NAKAMA})</span>
            <h2 id="gateTitle">${esc(n.name)}</h2>
            <span class="crew-booster-tag" style="--npc-c:${n.color}">${A.npcIcon(n)} ${esc(n.booster)}</span>
          </div>
          <button class="mode-icon crew-det-x" data-action="crew-gate-close" aria-label="Đóng">✕</button>
        </div>
        <div class="crew-det-grid">
          <div class="crew-det-cell"><small class="muted">Kỹ năng chủ động</small><b>${A.npcIcon(n)} ${esc(n.booster)}</b><span>${esc(n.desc)}</span></div>
          <div class="crew-det-cell"><small class="muted">Lượt & Phạm vi</small><b>${n.uses} lần / trận</b><span>${esc(C.npcScopeText(n.id, isComingSoon('boss')))}.</span></div>
        </div>
        <div class="crew-det-foot">
          <button class="btn" data-action="crew-gate-close">Đóng</button>
          ${actionBtn}
        </div>
      </div>`;
    } else {
      const c = C.crewById(id);
      if (!c) return;
      const owned = cs.unlocked.includes(c.id);
      const isAct = activeCrewId() === c.id;
      const stg = activeCrewStage(c.id);
      const used = P.crewUsedQ(b, c.id);
      const items = P.crewItemsLeft(b, c.id);
      const canBuy = !owned && t.berry >= c.cost;
      const actionBtn = isAct ? '<span class="pill">⭐ Đang dẫn đội</span>'
        : owned ? `<button class="btn primary" data-action="crew-detail-act" data-do="equip-crew" data-id="${c.id}">Chọn dẫn đội</button>`
        : `<button class="btn ${canBuy ? 'primary' : ''}" data-action="crew-detail-act" data-do="buy-crew" data-id="${c.id}" ${canBuy ? '' : 'disabled'}>Mở khóa · ${c.cost} Berry</button>`;
      body.innerHTML = `<div class="crew-det-box" style="--ic:${c.color}">
        <div class="crew-det-top">
          <div class="crew-det-art">${imgTag(C.crewImage(c.id, stg, activeSkin(c.id)), `img/crew/${c.id}.webp`, c.name, '')}</div>
          <div class="crew-det-head">
            <span class="pill">${esc(c.tierLabel)} · ${owned ? `Stage ${stg}/2` : `${A.uiIcon('lock')} ${c.cost} Berry`}</span>
            <h2 id="gateTitle">${esc(c.name)}</h2>
            <small class="muted">${esc(c.title)}</small>
          </div>
          <button class="mode-icon crew-det-x" data-action="crew-gate-close" aria-label="Đóng">✕</button>
        </div>
        <div class="crew-det-grid">
          <div class="crew-det-cell"><small class="muted">Nội tại vai trò</small><b>${C.passiveLabel(c, 1)} → ${C.passiveLabel(c, 2)}</b><span>${esc(c.passiveDesc)}. Chỉ có tác dụng ở <b>${esc(C.FEATURE_LABEL[c.when] || '')}</b>.</span></div>
          <div class="crew-det-cell"><small class="muted">Tuyệt chiêu Nộ</small><b>⚡ ${esc(c.skillName)}</b><span>Làm bài: Combo ×5 / ×10 / ×15 (+1 / +2 / +3 EXP khi nộp bài) · Đấu Boss: ×3…×15 (+35% sát thương).</span></div>
          <div class="crew-det-cell"><small class="muted">Tiến hóa Stage 2 (+10%)</small><b>${imgTag(C.itemImage(c.id), `img/crew/${c.id}.webp`, c.itemName, 'gomu-ic')} ${items}/6 ${esc(c.itemName)}</b><span>Đã luyện ${used}/60 câu · Phí 500 Berry.</span></div>
          <div class="crew-det-cell"><small class="muted">Trạng thái</small><b>${owned ? (isAct ? '⭐ Đang dẫn đội' : '✅ Đã chiêu mộ') : A.uiIcon('lock') + ' Chưa mở khóa'}</b><span>${owned ? 'Sẵn sàng ra khơi!' : `Cần ${c.cost} Berry để chiêu mộ.`}</span></div>
        </div>
        <div class="crew-det-foot">
          <button class="btn" data-action="crew-gate-close">Đóng</button>
          ${actionBtn}
        </div>
      </div>`;
    }
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  // Hỗ trợ Tap (chọn sáng) & Hold (~400ms mở chi tiết) trên lưới Mobile (≤ 600px)
  let holdTimer = null, didHold = false;
  document.addEventListener('pointerdown', ev => {
    const card = ev.target && ev.target.closest && ev.target.closest('[data-hold-kind]');
    if (!card || ev.target.closest('button')) return;
    if (!root.matchMedia || !root.matchMedia('(max-width: 600px)').matches) return;
    didHold = false;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      didHold = true;
      openDetailModal(card.dataset.holdKind, card.dataset.holdId);
    }, 380);
  });
  const clearHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
  document.addEventListener('pointerup', clearHold);
  document.addEventListener('pointercancel', clearHold);
  document.addEventListener('pointermove', ev => { if (holdTimer && (Math.abs(ev.movementX) > 6 || Math.abs(ev.movementY) > 6)) clearHold(); });
  document.addEventListener('click', ev => {
    const card = ev.target && ev.target.closest && ev.target.closest('[data-hold-kind]');
    if (!card || ev.target.closest('button')) return;
    if (!root.matchMedia || !root.matchMedia('(max-width: 600px)').matches) return;
    if (didHold) { didHold = false; return; }
    const grp = card.dataset.pickGroup, id = card.dataset.holdId;
    if (grp === 'free') ui.pickNpc = id;
    else if (grp === 'crew') ui.selCrew = id;
    else if (grp === 'npc') ui.selNpc = id;
    App.render();
  });

  App.pages.crew = renderCrew;
  Object.assign(App.handlers, {
    'crew-tab': el => { ui.tab = el.dataset.tab || 'strawhat'; App.render(); },
    'crew-free-pick': el => { ui.pickNpc = el.dataset.id || 'law'; renderFreeNpcModal(); },
    'crew-bag-pick': el => { ui.selBag = el.dataset.id || 'luffy'; App.render(); },
    'crew-detail': el => openDetailModal(el.dataset.kind, el.dataset.id),
    'crew-detail-act': el => {
      const d = document.getElementById('gateDialog');
      if (d && d.open) d.close();
      const act = el.dataset.do, id = el.dataset.id;
      if (act === 'claim-npc') { claimOrBuyNpc(id, true); closeFreeNpcModal(); }
      else if (act === 'buy-npc') claimOrBuyNpc(id, false);
      else if (act === 'equip-npc') equipNpc(id);
      else if (act === 'equip-crew') equipCrew(id);
      else if (act === 'buy-crew') buyCrew(id);
    },
    'crew-equip': el => equipCrew(el.dataset.id),
    'crew-buy': el => buyCrew(el.dataset.id),
    'crew-evolve': el => evolveCrew(el.dataset.id),
    'crew-claim-npc': el => { claimOrBuyNpc(el.dataset.id, true); closeFreeNpcModal(); },
    'crew-buy-npc': el => claimOrBuyNpc(el.dataset.id, false),
    'crew-equip-npc': el => equipNpc(el.dataset.id),
    'crew-banner-dismiss': () => { ui.unlockBanner = null; App.render(); },
    'crew-banner-go': el => { const p = el.dataset.target; ui.unlockBanner = null; navigate(p || 'crew'); },
    'crew-tut-go': el => { const d = document.getElementById('gateDialog'); if (d && d.open) d.close(); ui.unlockBanner = null; navigate(el.dataset.target || 'crew'); },
    'crew-tut-later': () => { const d = document.getElementById('gateDialog'); if (d && d.open) d.close(); ui.unlockBanner = null; },
    'crew-gate-close': () => { const d = document.getElementById('gateDialog'); if (d && d.open) d.close(); },
    'crew-gate-study': () => { const d = document.getElementById('gateDialog'); if (d && d.open) d.close(); navigate('practice'); }
  });

  root.N3CrewPage = {
    activeCrewId, activeCrewStage, activeNpcId, activeSkin, isComingSoon,
    syncNavGates, checkFeatureUnlocks, canOpen, guardPage, closeFreeNpcModal, homeShortcutsHTML
  };
})(typeof window !== 'undefined' ? window : globalThis);
