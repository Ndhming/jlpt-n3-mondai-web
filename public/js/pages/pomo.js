/**
 * Pomodoro (phòng tập trung) + Khu vườn thành tựu — chuyển nguyên từ bản mẫu, dùng chung trạng thái với app.js.
 */
(function (root) {
  'use strict';

  const U = root.N3Util, A = root.N3Art, App = root.N3App, P = root.N3Progress, E = root.N3Economy, Store = root.N3Store;
  const $ = s => document.querySelector(s);
  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const pomo = () => Store.local.pomo;           // trạng thái đồng hồ: riêng từng máy, không đồng bộ
  const setPomo = p => { Store.local.pomo = p; Store.saveLocal(); };
  const unlockedSet = () => new Set(Array.isArray(B().game.unlocks) ? B().game.unlocks : ['sakura']);
  const treeType = () => {
    const cur = B().game.treeType[0];
    return A.TREES[cur] && (cur === 'sakura' || unlockedSet().has(cur)) ? cur : 'sakura';
  };

  const TREE_STAGES_BASE = ['Đất trồng', 'Nảy mầm', 'Cây con', 'Ra tán', 'Cây xanh tốt', 'Chớm đơm nụ'];
  const maxStage = () => 7;
  const stageNames = type => [...TREE_STAGES_BASE, (A.TREES[type] && A.TREES[type].stage7) || 'Trưởng thành rực rỡ'];
  const treeGoal = (type = treeType()) => E.treeGoal(type);
  const treeStage = (pts, type = treeType()) => E.treeStage(pts, type);
  const treePointsOf = (tot = App.totals(), type = treeType()) => Math.min(treeGoal(type), tot.treeRaw != null ? tot.treeRaw : tot.treePoints);
  const fertUsedToday = () => P.dayTotals(B(), U.dayKey()).fu;
  const POMO_RING = 2 * Math.PI * 54;
  const GOMU = '<img src="img/gomu.webp" alt="" class="gomu-ic" aria-hidden="true">';
  const TEA = '<img src="img/ui/tea.webp" alt="" class="gomu-ic" aria-hidden="true">';
  const WATER = '<img src="img/ui/watercan.webp" alt="" class="gomu-ic" aria-hidden="true">';
  const BERRY = '<img src="img/ui/berry-coin.webp" alt="" class="gomu-ic" aria-hidden="true">';
  let wateringUntil = 0, waterTimer = null;

  /** Điểm Cây + nội tại (Chopper: tưới cây, Sanji: Pomodoro) */
  function crewTree(points, feature) {
    const C = root.N3Crew, cp = root.N3CrewPage;
    return C && cp ? C.applyPassive(cp.activeCrewId(), cp.activeCrewStage(), 'tree', points, { feature }) : points;
  }
  function growTree(points) {
    const type = treeType(), before = treeStage(treePointsOf(App.totals(), type), type);
    App.addDaily('tree', points);
    const after = treeStage(treePointsOf(App.totals(), type), type);
    if (after > before) App.toast(A.TREES[type].icon + ' Cây lớn lên: ' + stageNames(type)[after - 1] + '!');
  }

  function waterOverlayHTML() {
    if (Date.now() >= wateringUntil) return '';
    return `<div class="water-anim" aria-hidden="true">
      <img src="img/ui/watercan.webp" alt="" class="water-can">
      <span class="water-drops"><i></i><i></i><i></i><i></i><i></i></span>
    </div>`;
  }

  const pomoLen = mode => (mode === 'focus' ? S().focusMin : S().breakMin) * 60;
  function pomoLeft() {
    const p = pomo();
    if (p.endAt) return Math.max(0, Math.round((p.endAt - Date.now()) / 1000));
    return p.left != null ? p.left : pomoLen(p.mode);
  }
  const running = () => !!(Store.local && pomo().endAt); // trang tải chậm: đồng hồ có thể chạy trước Store.init
  const pomoToday = () => P.dayTotals(B(), U.dayKey()).pc;
  const clockText = s => U.pad2(Math.floor(s / 60)) + ':' + U.pad2(s % 60);

  function ring(size, cls = '') {
    return `<svg class="ring ${cls}" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="60" cy="60" r="54" class="ring-bg"/>
      <circle cx="60" cy="60" r="54" class="ring-fg" data-pomo-ring stroke-dasharray="${POMO_RING}" stroke-dashoffset="0" transform="rotate(-90 60 60)"/></svg>`;
  }

  function paint() {
    const left = pomoLeft(), total = pomoLen(pomo().mode), run = running(), focus = pomo().mode === 'focus';
    const off = POMO_RING * (1 - left / total);
    document.querySelectorAll('[data-pomo-clock]').forEach(el => { el.textContent = clockText(left); });
    document.querySelectorAll('[data-pomo-ring]').forEach(el => el.setAttribute('stroke-dashoffset', String(Math.max(0, Math.min(POMO_RING, off)))));
    document.querySelectorAll('[data-pomo-btn]').forEach(el => { el.textContent = run ? '⏸ Tạm dừng' : (left < total ? '▶ Tiếp tục' : focus ? '▶ Bắt đầu tập trung' : '▶ Bắt đầu nghỉ'); });
    document.querySelectorAll('[data-pomo-icon]').forEach(el => { el.textContent = run ? '⏸' : '▶'; });
    document.querySelectorAll('[data-pomo-label]').forEach(el => { el.innerHTML = focus ? GOMU + ' Tập trung' : TEA + ' Giải lao'; });
    document.body.classList.toggle('pomo-on', run);
    document.body.classList.toggle('pomo-break', !focus);
    const fab = $('#pomoFab');
    if (fab) fab.classList.toggle('live', run);
    document.title = run ? (focus ? '🍅 ' : '🍵 ') + clockText(left) + ' · Hải Trình N3' : 'Chiikawa Hải Trình N3 — Luyện 文字・語彙 JLPT N3';
  }

  function chime() {
    if (root.N3FX) root.N3FX.chime(); // theo công tắc âm thanh trong Cài đặt
    if (S().vibrate && navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }

  function notify(title, body) {
    try { if (document.hidden && 'Notification' in root && Notification.permission === 'granted') new Notification(title, { body }); } catch { /* bỏ qua */ }
  }

  function complete() {
    const s = { settings: S() }, wasFocus = pomo().mode === 'focus';
    setPomo({ mode: wasFocus ? 'break' : 'focus', endAt: null, left: null });
    chime();
    if (wasFocus) {
      App.addDaily('pc', 1);
      App.markStudyDone({ kind: 'pomo', completed: true });
      App.addDaily('pm', s.settings.focusMin);
      App.addDaily('fert', E.POMO_FERT_GAIN);
      // Cân bằng EXP lần 2: 1 phiên = 20 EXP; nội tại Sanji cộng điểm Cây của phiên
      const pts = crewTree(E.POMO_TREE_POINTS, 'pomo');
      App.gainExp(E.POMO_EXP);
      growTree(pts);
      App.toast(`🍅 Xong 1 pomodoro! +${E.POMO_EXP} EXP · +${E.POMO_FERT_GAIN} bình nước · cây +${pts}`);
      App.announce('Hoàn thành phiên tập trung. Giờ nghỉ ' + s.settings.breakMin + ' phút.');
      notify('🍅 Hết giờ tập trung!', 'Nghỉ ' + s.settings.breakMin + ' phút nhé~');
      if (root.N3NotifyClient) root.N3NotifyClient.recordStudyMilestone({ kind: 'pomo', completed: true });
      if (root.N3WidgetClient) root.N3WidgetClient.checkMilestonePrompt();
    } else {
      App.toast('🌸 Hết giờ nghỉ, quay lại học nào!');
      notify('🌸 Hết giờ nghỉ', 'Quay lại ra khơi thôi!');
    }
    if (s.settings.autoNext) startTimer();
    App.changed();
    App.render();
  }

  function startTimer() {
    const p = pomo();
    p.endAt = Date.now() + pomoLeft() * 1000;
    p.left = null;
    Store.saveLocal();
    try { if ('Notification' in root && Notification.permission === 'default') Notification.requestPermission(); } catch { /* bỏ qua */ }
  }
  function toggle() {
    const p = pomo();
    if (running()) { p.left = pomoLeft(); p.endAt = null; Store.saveLocal(); } else startTimer();
    paint();
  }
  function setMode(mode) { setPomo({ mode, endAt: null, left: null }); App.render(); }

  setInterval(() => {
    if (!running()) return;
    if (pomoLeft() <= 0) { complete(); return; }
    paint();
  }, 500);

  function mini() {
    const focus = pomo().mode === 'focus', n = pomoToday();
    return `<section class="panel pomo-mini ${focus ? '' : 'is-break'}" aria-label="Pomodoro">
      <div class="row"><strong>${GOMU} Pomodoro</strong><span class="tag pomo-tag" data-pomo-label>${focus ? GOMU + ' Tập trung' : TEA + ' Giải lao'}</span></div>
      <div class="pomo-dial mid">${ring(150)}<div class="pomo-center"><strong data-pomo-clock class="pomo-clock" role="timer">${clockText(pomoLeft())}</strong><small class="muted">${n} ${GOMU} hôm nay</small></div></div>
      ${App.button(running() ? '⏸ Tạm dừng' : '▶ Bắt đầu tập trung', 'pomo-toggle', 'data-pomo-btn', 'primary')}
      ${App.button('Mở phòng tập trung →', 'garden-go', '', 'ghost')}
    </section>`;
  }

  function pomoCard() {
    const s = { settings: S() }, c = App.crew(), n = pomoToday(), focus = pomo().mode === 'focus';
    return `<section class="panel pomo-card ${focus ? '' : 'is-break'}" aria-labelledby="pomoTitle">
      <div class="row"><h2 id="pomoTitle">${GOMU} Phòng tập trung</h2><span class="tag pomo-tag" data-pomo-label>${focus ? GOMU + ' Tập trung' : TEA + ' Giải lao'}</span></div>
      <div class="seg" role="group" aria-label="Chế độ">
        <button data-action="pomo-mode" data-mode="focus" aria-pressed="${focus}">Học ${s.settings.focusMin}′</button>
        <button data-action="pomo-mode" data-mode="break" aria-pressed="${!focus}">Nghỉ ${s.settings.breakMin}′</button>
      </div>
      <div class="pomo-dial">${ring(240, 'big')}<div class="pomo-center"><span class="face">${App.face(App.companion(), App.level())}</span><strong data-pomo-clock class="pomo-clock" role="timer" aria-live="off">${clockText(pomoLeft())}</strong><small class="muted" data-pomo-label>${focus ? GOMU + ' Tập trung' : TEA + ' Giải lao'}</small></div></div>
      <div class="pomo-actions">${App.button(running() ? '⏸ Tạm dừng' : '▶ Bắt đầu tập trung', 'pomo-toggle', 'data-pomo-btn', 'primary big-btn')}${App.button('↺', 'pomo-reset', 'aria-label="Đặt lại"')}${App.button('⏭', 'pomo-skip', 'aria-label="Bỏ qua sang chế độ tiếp theo"')}</div>
      <div class="tomatoes" aria-label="${n} phiên hôm nay">${n ? GOMU.repeat(Math.min(n, 12)) + (n > 12 ? ' +' + (n - 12) : '') : '<span class="muted small">Chưa có phiên nào hôm nay</span>'}</div>
      <p class="small muted center">Mỗi phiên ${s.settings.focusMin} phút: <b>+${E.POMO_EXP} EXP · +${E.POMO_FERT_GAIN} bình nước ${WATER} · cây +${E.POMO_TREE_POINTS}</b>. ${c.name}: “${focus ? 'Cùng tập trung nào~ Tắt điện thoại đi nhé!' : 'Uống ngụm nước, duỗi người chút nha~'}”</p>
      <div class="row pomo-opts">
        <label>Học <select id="focusMin">${[15, 20, 25, 30, 45, 50].map(v => `<option ${v === s.settings.focusMin ? 'selected' : ''} value="${v}">${v} phút</option>`).join('')}</select></label>
        <label>Nghỉ <select id="breakMin">${[3, 5, 10, 15].map(v => `<option ${v === s.settings.breakMin ? 'selected' : ''} value="${v}">${v} phút</option>`).join('')}</select></label>
        <label class="inline"><input type="checkbox" data-setting="autoNext" ${s.settings.autoNext ? 'checked' : ''}> Tự chạy phiên tiếp</label>
      </div>
    </section>`;
  }

  function treeCard(compact = false) {
    const tot = App.totals(), type = treeType(), goal = treeGoal(type), pts = treePointsOf(tot, type);
    const stage = treeStage(pts, type), totalSt = maxStage(type), t = A.TREES[type], ready = pts >= goal;
    const reward = E.harvestReward(type);
    const usedToday = fertUsedToday(), leftToday = Math.max(0, E.MAX_FERT_PER_DAY - usedToday);
    const canWater = tot.fertLeft > 0 && leftToday > 0;
    const watering = Date.now() < wateringUntil;
    const waterLabel = leftToday ? `${WATER} Tưới nước (${tot.fertLeft}) · ${usedToday}/${E.MAX_FERT_PER_DAY}` : `${WATER} Đủ ${E.MAX_FERT_PER_DAY}/${E.MAX_FERT_PER_DAY} hôm nay`;
    const rewardText = `+${reward.berry} berry · +${reward.exp} EXP${reward.fert ? ` · +${reward.fert} bình nước` : ''}`;
    return `<section class="panel tree-card" aria-labelledby="treeTitle">
      <div class="row"><h2 id="treeTitle">${t.icon} Cây ${t.name}</h2><span class="tag tree-tag">${ready ? '✨ Sẵn sàng thu hoạch!' : `Giai đoạn ${stage}/${totalSt}`}</span></div>
      <div class="tree-stage"><span class="tree-big ${ready ? 'ready' : ''} ${watering ? 'watering' : ''}">${A.tree(type, stage)}</span>${waterOverlayHTML()}</div>
      <p class="center"><strong>${stageNames(type)[stage - 1]}</strong> · <span class="muted">${pts}/${goal} điểm</span></p>
      ${App.progress(pts, goal, 'Độ lớn của cây')}
      ${ready ? `<div class="harvest-banner">🌾 <b>Đợt thu hoạch Stage 7:</b> ${BERRY} <b>${rewardText}</b></div>` : `<p class="small muted center" style="margin:6px 0 0">Thu hoạch Stage 7: ${BERRY} ${rewardText}</p>`}
      <div class="row tree-actions">${ready ? App.button(`🌾 Thu hoạch (+${reward.berry} berry)`, 'harvest', '', 'primary') : App.button(waterLabel, 'fert', canWater ? '' : 'disabled')}${compact ? App.button('Vào vườn →', 'garden-go') : ''}</div>
      ${compact ? '' : `<p class="small muted">Cây lớn khi bạn học: đúng 1 câu +4, ôn 1 thẻ +2, xong 1 pomodoro +${E.POMO_TREE_POINTS}, tưới nước +${E.FERT_POINTS} (tối đa ${E.MAX_FERT_PER_DAY} lần/ngày).</p>`}
    </section>`;
  }

  function garden() {
    const tot = App.totals(), type = treeType(), pts = treePointsOf(tot, type), goal = treeGoal(type);
    const g = { trees: B().game.trees, pomoDone: tot.pc, treeType: type };
    const stars = Object.values(B().sets).reduce((a, s) => a + root.N3Quiz.starsFor(s.best), 0);
    const unlocked = unlockedSet(), canSwitch = E.canSwitchTree(pts, type);
    const lv = App.level(), treeEntries = E.TREE_IDS.filter(id => A.TREES[id]).map(id => [id, A.TREES[id]]);
    const distinct = new Set(g.trees.map(t => t.type)).size;
    return `${App.title(GOMU + ' Pomodoro & Vườn', 'Tập trung theo pomodoro. Mỗi phiên học giúp cây của bạn lớn thêm.')}
    <div class="garden-grid">${pomoCard()}${treeCard()}</div>
    <section class="panel section orchard"><div class="row"><h2>🌳 Khu vườn thành tựu (${g.trees.length} cây)</h2><span class="small muted">${GOMU} ${g.pomoDone || 0} phiên · ⭐ ${stars} sao · 🌈 ${distinct}/4 giống</span></div>
      <div class="orchard-grid">${g.trees.length ? g.trees.map((t, i) => `<div class="plot"><span class="tree-sm">${A.tree(t.type, 7, true)}</span><strong>#${i + 1} ${(A.TREES[t.type] || A.TREES.sakura).name}</strong><small class="muted">${U.esc(t.date)}</small></div>`).join('') : `<p class="muted empty">Vườn còn trống. Nuôi cây đủ ${goal} điểm rồi thu hoạch để trồng vào đây nhé ${A.uiIcon('sprout')}</p>`}</div>
    </section>
    <section class="panel section"><h2>${A.uiIcon('sprout')} Chọn giống cây</h2>
      <p class="muted small">${canSwitch ? 'Đổi giống tự do ở Giai đoạn 1–2 (không mất điểm).' : 'Cây đã lớn (từ Giai đoạn 3) nên tạm khóa đổi giống tới khi thu hoạch xong nhé!'} Thu hoạch đủ 4 giống nhận mốc <b>Vườn 4 Mùa (+${E.FOUR_SEASONS_BERRY} berry)</b>.</p>
      <div class="crew trees">${treeEntries.map(([id, t]) => {
        const spec = E.treeSpec(id), isOpen = id === 'sakura' || unlocked.has(id);
        if (isOpen) {
          const active = g.treeType === id;
          return `<button data-action="tree" data-id="${id}" aria-pressed="${active}" ${!active && !canSwitch ? 'disabled' : ''}>
            <span class="tree-sm">${A.tree(id, 7, true)}</span>
            <strong>${t.icon} ${t.name}</strong>
            <span class="small muted">${t.desc}</span>
            <span class="tree-meta">${spec.goal} đ · +${spec.berry} berry</span>
          </button>`;
        }
        const st = E.canUnlockTree(id, { level: lv, treeCount: g.trees.length, berry: tot.berry, unlocked: [...unlocked] });
        const reqTxt = `Lv.${spec.minLevel} hoặc ${spec.minTrees} cây`;
        return `<button class="tree-lock ${st.ok ? 'ready' : ''}" data-action="tree-unlock" data-id="${id}" ${st.ok ? '' : 'disabled'}>
          <span class="tree-sm">${A.tree(id, 7, true)}</span>
          <strong>${A.uiIcon('lock')} ${t.name}</strong>
          <span class="small muted">${st.meetsReq ? `Mở khóa: ${spec.cost} berry` : `Cần ${reqTxt}`}</span>
          <span class="tree-meta">${BERRY} ${spec.cost} · ${spec.goal} đ</span>
        </button>`;
      }).join('')}</div>
    </section>`;
  }

  App.pages.garden = garden;
  Object.assign(App.handlers, {
    'pomo-toggle': toggle,
    'pomo-reset': () => { setPomo({ mode: pomo().mode, endAt: null, left: null }); paint(); },
    'pomo-skip': () => setMode(pomo().mode === 'focus' ? 'break' : 'focus'),
    'pomo-mode': el => setMode(el.dataset.mode),
    'garden-go': () => App.navigate('garden'),
    fert: () => {
      if (!App.totals().fertLeft) { App.toast('Hết bình nước rồi~ Xong 1 pomodoro để nhận thêm!'); return; }
      if (fertUsedToday() >= E.MAX_FERT_PER_DAY) { App.toast(`Hôm nay đã tưới đủ ${E.MAX_FERT_PER_DAY}/${E.MAX_FERT_PER_DAY} lần rồi, mai tưới tiếp nhé!`); return; }
      wateringUntil = Date.now() + 1250;
      clearTimeout(waterTimer);
      waterTimer = setTimeout(() => {
        wateringUntil = 0;
        document.querySelectorAll('.water-anim').forEach(el => el.remove());
        document.querySelectorAll('.tree-big.watering').forEach(el => el.classList.remove('watering'));
      }, 1250);
      const pts = crewTree(E.FERT_POINTS, 'water');
      App.addDaily('fu', 1); App.gainExp(E.WATER_EXP); growTree(pts); App.changed(); App.render();
      App.toast(`💧 Tưới nước mát lành! Cây +${pts} · +${E.WATER_EXP} EXP`);
      if (root.N3FX) { root.N3FX.ok(2); root.N3FX.floatText(`+${E.WATER_EXP} EXP · Cây +${pts}`, null, 'good'); }
    },
    harvest: () => {
      const tot = App.totals(), type = treeType(), spec = E.treeSpec(type), reward = E.harvestReward(type);
      if (treePointsOf(tot, type) < spec.goal) return;
      B().game.trees.push({ id: Store.dev + '-' + Date.now().toString(36), type, date: U.dayKey(), pts: tot.tree });
      App.gainExp(reward.exp);
      if (reward.berry) App.addDaily('berry', reward.berry);
      if (reward.fert) App.addDaily('fert', reward.fert);
      let extra = '';
      if (E.hasFourSeasons(B().game.trees) && !B().game.seasons) {
        B().game.seasons = true;
        App.addDaily('berry', E.FOUR_SEASONS_BERRY);
        extra = ` · 🌈 Vườn 4 Mùa +${E.FOUR_SEASONS_BERRY} berry!`;
      }
      const actCrewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : App.companion();
      const drop = E.rollItemDrop ? E.rollItemDrop({ source: 'tree', treeType: type, activeCrewId: actCrewId, dailyDrops: 0 }) : { dropped: false };
      if (drop.dropped && drop.crewId && root.N3Crew) {
        const got = root.N3Crew.itemOrBerry(B(), drop.crewId), dc = root.N3Crew.crewById(drop.crewId), name = dc ? dc.itemName : drop.crewId;
        if (got.items) root.N3Progress.addCrewItem(B(), Store.dev, drop.crewId, got.items);
        else App.addDaily('berry', got.berry);
        extra += got.items ? ` · 🧩 +1 ${name}` : ` · 🧩 ${name} đổi thành +${got.berry} berry (nhân vật đã tối đa)`;
      }
      App.changed(); App.render();
      App.toast(`🌾 Thu hoạch ${A.TREES[type].name}! +${reward.berry} berry · +${reward.exp} EXP${reward.fert ? ` · +${reward.fert} bình nước` : ''}${extra}`);
      if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(40); root.N3FX.floatText(`+${reward.berry} berry · +${reward.exp} EXP`, null, 'good'); }
    },
    tree: el => {
      const id = el.dataset.id, tot = App.totals(), cur = treeType();
      if (!A.TREES[id] || (id !== 'sakura' && !unlockedSet().has(id))) return;
      if (id !== cur && !E.canSwitchTree(treePointsOf(tot, cur), cur)) {
        App.toast('Cây đã lên Giai đoạn 3, hãy thu hoạch trước khi đổi giống nhé!');
        return;
      }
      P.setPref(B(), 'treeType', id); App.changed(); App.render();
    },
    'tree-unlock': el => {
      const id = el.dataset.id, tot = App.totals(), unlocked = unlockedSet();
      const st = E.canUnlockTree(id, { level: App.level(), treeCount: B().game.trees.length, berry: tot.berry, unlocked: [...unlocked] });
      if (!st.ok) { App.toast('Chưa đủ điều kiện hoặc Berry để mở giống cây này!'); return; }
      App.addDaily('sb', st.spec.cost);
      if (!Array.isArray(B().game.unlocks)) B().game.unlocks = ['sakura'];
      if (!B().game.unlocks.includes(id)) B().game.unlocks.push(id);
      if (E.canSwitchTree(treePointsOf(tot, treeType()), treeType())) P.setPref(B(), 'treeType', id);
      App.changed(); App.render();
      App.toast(`🌱 Đã mở khóa ${A.TREES[id].name}! (-${st.spec.cost} berry)`);
      if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(28); }
    }
  });
  document.addEventListener('change', event => {
    const el = event.target;
    if (el.id !== 'focusMin' && el.id !== 'breakMin') return;
    P.setSetting(B(), el.id, Number(el.value));
    if (!running()) setPomo(Object.assign({}, pomo(), { left: null }));
    App.changed();
    App.render();
  });

  function fastForward(sec = 3) {
    const p = pomo();
    p.mode = 'focus';
    p.endAt = Date.now() + Math.max(1, Number(sec) || 3) * 1000;
    p.left = null;
    Store.saveLocal();
    paint();
  }

  root.N3Pomo = { mini, treeCard, growTree, paint, fastForward };
  const fab = $('#pomoFab');
  if (fab) fab.innerHTML = `<button class="fab-main" data-action="pomo-toggle" aria-label="Bật hoặc tạm dừng pomodoro">${ring(50)}<b data-pomo-icon>▶</b></button><button class="fab-clock" data-page="garden" aria-label="Mở phòng tập trung"><span data-pomo-label></span><strong data-pomo-clock></strong></button>`;
})(typeof window !== 'undefined' ? window : globalThis);
