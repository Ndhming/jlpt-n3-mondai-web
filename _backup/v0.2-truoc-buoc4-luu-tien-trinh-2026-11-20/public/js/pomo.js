/**
 * Pomodoro (phòng tập trung) + Khu vườn thành tựu — chuyển nguyên từ bản mẫu, dùng chung trạng thái với app.js.
 */
(function (root) {
  'use strict';

  const U = root.N3Util, A = root.N3Art, App = root.N3App;
  const $ = s => document.querySelector(s);
  const st = () => App.state;

  const TREE_GOAL = 500;
  const TREE_STAGES = ['Hạt giống', 'Nảy mầm', 'Cây non', 'Nở hoa', 'Đại thụ vương miện'];
  const treeStage = pts => { const p = pts / TREE_GOAL; return p >= 1 ? 5 : p >= 0.6 ? 4 : p >= 0.35 ? 3 : p >= 0.15 ? 2 : 1; };
  const POMO_RING = 2 * Math.PI * 54;
  let audio = null;

  function growTree(points) {
    const g = st().game, before = treeStage(g.treePoints);
    g.treePoints = Math.min(g.treePoints + points, TREE_GOAL);
    if (treeStage(g.treePoints) > before) App.toast(A.TREES[g.treeType].icon + ' Cây lớn lên: ' + TREE_STAGES[treeStage(g.treePoints) - 1] + '!');
  }

  const pomoLen = mode => (mode === 'focus' ? st().settings.focusMin : st().settings.breakMin) * 60;
  function pomoLeft() {
    const p = st().pomo;
    if (p.endAt) return Math.max(0, Math.round((p.endAt - Date.now()) / 1000));
    return p.left != null ? p.left : pomoLen(p.mode);
  }
  const running = () => !!st().pomo.endAt;
  const pomoToday = () => st().events.filter(e => e.kind === 'pomo' && e.day === U.dayKey()).length;
  const clockText = s => U.pad2(Math.floor(s / 60)) + ':' + U.pad2(s % 60);

  function ring(size, cls = '') {
    return `<svg class="ring ${cls}" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="60" cy="60" r="54" class="ring-bg"/>
      <circle cx="60" cy="60" r="54" class="ring-fg" data-pomo-ring stroke-dasharray="${POMO_RING}" stroke-dashoffset="0" transform="rotate(-90 60 60)"/></svg>`;
  }

  function paint() {
    const left = pomoLeft(), total = pomoLen(st().pomo.mode), run = running(), focus = st().pomo.mode === 'focus';
    const off = POMO_RING * (1 - left / total);
    document.querySelectorAll('[data-pomo-clock]').forEach(el => { el.textContent = clockText(left); });
    document.querySelectorAll('[data-pomo-ring]').forEach(el => el.setAttribute('stroke-dashoffset', String(Math.max(0, Math.min(POMO_RING, off)))));
    document.querySelectorAll('[data-pomo-btn]').forEach(el => { el.textContent = run ? '⏸ Tạm dừng' : (left < total ? '▶ Tiếp tục' : focus ? '▶ Bắt đầu tập trung' : '▶ Bắt đầu nghỉ'); });
    document.querySelectorAll('[data-pomo-icon]').forEach(el => { el.textContent = run ? '⏸' : '▶'; });
    document.querySelectorAll('[data-pomo-label]').forEach(el => { el.textContent = focus ? '🍅 Tập trung' : '🍵 Giải lao'; });
    document.body.classList.toggle('pomo-on', run);
    document.body.classList.toggle('pomo-break', !focus);
    const fab = $('#pomoFab');
    if (fab) fab.classList.toggle('live', run);
    document.title = run ? (focus ? '🍅 ' : '🍵 ') + clockText(left) + ' · Hải Trình N3' : 'Chiikawa Hải Trình N3 — Luyện 文字・語彙 JLPT N3';
  }

  function chime() {
    try {
      audio = audio || new AudioContext();
      audio.resume().catch(() => {});
      [784, 988, 1175].forEach((f, k) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + k * 0.16;
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.32);
      });
    } catch { /* không có âm thanh */ }
    if (st().settings.vibrate && navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }

  function notify(title, body) {
    try { if (document.hidden && 'Notification' in root && Notification.permission === 'granted') new Notification(title, { body }); } catch { /* bỏ qua */ }
  }

  function complete() {
    const s = st(), wasFocus = s.pomo.mode === 'focus';
    s.pomo = { mode: wasFocus ? 'break' : 'focus', endAt: null, left: null };
    chime();
    if (wasFocus) {
      s.game.pomoDone = (s.game.pomoDone || 0) + 1;
      s.game.fert += 2;
      s.events.push({ day: U.dayKey(), kind: 'pomo', minutes: s.settings.focusMin });
      App.gainExp(40);
      growTree(40);
      App.toast('🍅 Xong 1 pomodoro! +40 EXP · +2 phân bón 🧴');
      App.announce('Hoàn thành phiên tập trung. Giờ nghỉ ' + s.settings.breakMin + ' phút.');
      notify('🍅 Hết giờ tập trung!', 'Nghỉ ' + s.settings.breakMin + ' phút nhé~');
    } else {
      App.toast('🌸 Hết giờ nghỉ, quay lại học nào!');
      notify('🌸 Hết giờ nghỉ', 'Quay lại ra khơi thôi!');
    }
    if (s.settings.autoNext) startTimer();
    App.save();
    App.render();
  }

  function startTimer() {
    const p = st().pomo;
    p.endAt = Date.now() + pomoLeft() * 1000;
    p.left = null;
    try { if ('Notification' in root && Notification.permission === 'default') Notification.requestPermission(); } catch { /* bỏ qua */ }
  }
  function toggle() {
    const p = st().pomo;
    if (running()) { p.left = pomoLeft(); p.endAt = null; } else startTimer();
    App.save();
    paint();
  }
  function setMode(mode) { st().pomo = { mode, endAt: null, left: null }; App.save(); App.render(); }

  setInterval(() => {
    if (!running()) return;
    if (pomoLeft() <= 0) { complete(); return; }
    paint();
  }, 500);

  function mini() {
    const focus = st().pomo.mode === 'focus', n = pomoToday();
    return `<section class="panel pomo-mini ${focus ? '' : 'is-break'}" aria-label="Pomodoro">
      <div class="row"><strong>🍅 Pomodoro</strong><span class="tag pomo-tag" data-pomo-label>${focus ? '🍅 Tập trung' : '🍵 Giải lao'}</span></div>
      <div class="pomo-dial mid">${ring(150)}<div class="pomo-center"><strong data-pomo-clock class="pomo-clock" role="timer">${clockText(pomoLeft())}</strong><small class="muted">${n} 🍅 hôm nay</small></div></div>
      ${App.button(running() ? '⏸ Tạm dừng' : '▶ Bắt đầu tập trung', 'pomo-toggle', 'data-pomo-btn', 'primary')}
      ${App.button('Mở phòng tập trung →', 'garden-go', '', 'ghost')}
    </section>`;
  }

  function pomoCard() {
    const s = st(), c = App.crew(), n = pomoToday(), focus = s.pomo.mode === 'focus';
    return `<section class="panel pomo-card ${focus ? '' : 'is-break'}" aria-labelledby="pomoTitle">
      <div class="row"><h2 id="pomoTitle">🍅 Phòng tập trung</h2><span class="tag pomo-tag" data-pomo-label>${focus ? '🍅 Tập trung' : '🍵 Giải lao'}</span></div>
      <div class="seg" role="group" aria-label="Chế độ">
        <button data-action="pomo-mode" data-mode="focus" aria-pressed="${focus}">Học ${s.settings.focusMin}′</button>
        <button data-action="pomo-mode" data-mode="break" aria-pressed="${!focus}">Nghỉ ${s.settings.breakMin}′</button>
      </div>
      <div class="pomo-dial">${ring(240, 'big')}<div class="pomo-center"><span class="face">${App.face(s.game.companion, App.level())}</span><strong data-pomo-clock class="pomo-clock" role="timer" aria-live="off">${clockText(pomoLeft())}</strong><small class="muted" data-pomo-label>${focus ? '🍅 Tập trung' : '🍵 Giải lao'}</small></div></div>
      <div class="pomo-actions">${App.button(running() ? '⏸ Tạm dừng' : '▶ Bắt đầu tập trung', 'pomo-toggle', 'data-pomo-btn', 'primary big-btn')}${App.button('↺', 'pomo-reset', 'aria-label="Đặt lại"')}${App.button('⏭', 'pomo-skip', 'aria-label="Bỏ qua sang chế độ tiếp theo"')}</div>
      <div class="tomatoes" aria-label="${n} phiên hôm nay">${n ? '🍅'.repeat(Math.min(n, 12)) + (n > 12 ? ' +' + (n - 12) : '') : '<span class="muted small">Chưa có phiên nào hôm nay</span>'}</div>
      <p class="small muted center">Mỗi phiên ${s.settings.focusMin} phút: <b>+40 EXP · +2 phân bón 🧴 · cây +40</b>. ${c.name}: “${focus ? 'Cùng tập trung nào~ Tắt điện thoại đi nhé!' : 'Uống ngụm nước, duỗi người chút nha~'}”</p>
      <div class="row pomo-opts">
        <label>Học <select id="focusMin">${[15, 20, 25, 30, 45, 50].map(v => `<option ${v === s.settings.focusMin ? 'selected' : ''} value="${v}">${v} phút</option>`).join('')}</select></label>
        <label>Nghỉ <select id="breakMin">${[3, 5, 10, 15].map(v => `<option ${v === s.settings.breakMin ? 'selected' : ''} value="${v}">${v} phút</option>`).join('')}</select></label>
        <label class="inline"><input type="checkbox" data-setting="autoNext" ${s.settings.autoNext ? 'checked' : ''}> Tự chạy phiên tiếp</label>
      </div>
    </section>`;
  }

  function treeCard(compact = false) {
    const g = st().game, stage = treeStage(g.treePoints), t = A.TREES[g.treeType] || A.TREES.sakura, ready = g.treePoints >= TREE_GOAL;
    return `<section class="panel tree-card" aria-labelledby="treeTitle">
      <div class="row"><h2 id="treeTitle">${t.icon} Cây ${t.name}</h2><span class="tag tree-tag">Giai đoạn ${stage}/5</span></div>
      <div class="tree-stage"><span class="tree-big ${ready ? 'ready' : ''}">${A.tree(g.treeType, stage)}</span></div>
      <p class="center"><strong>${TREE_STAGES[stage - 1]}</strong> · <span class="muted">${g.treePoints}/${TREE_GOAL} điểm</span></p>
      ${App.progress(g.treePoints, TREE_GOAL, 'Độ lớn của cây')}
      <div class="row tree-actions">${ready ? App.button('🌾 Thu hoạch vào vườn', 'harvest', '', 'primary') : App.button('🧴 Bón phân (' + g.fert + ')', 'fert', g.fert ? '' : 'disabled')}${compact ? App.button('Vào vườn →', 'garden-go') : ''}</div>
      ${compact ? '' : '<p class="small muted">Cây lớn khi bạn học: đúng 1 câu +5, ôn 1 thẻ +3, xong 1 pomodoro +40, bón phân +25. Phá đề 3★ lần đầu được thêm phân bón.</p>'}
    </section>`;
  }

  function garden() {
    const g = st().game;
    const stars = Object.values(g.bestSet).reduce((a, p) => a + root.N3Quiz.starsFor(p), 0) + root.N3Quiz.starsFor(g.boss);
    return `${App.title('🍅 Pomodoro & Vườn', 'Tập trung theo pomodoro. Mỗi phiên học giúp cây của bạn lớn thêm.')}
    <div class="garden-grid">${pomoCard()}${treeCard()}</div>
    <section class="panel section orchard"><div class="row"><h2>🌳 Khu vườn thành tựu (${g.trees.length} cây)</h2><span class="small muted">🍅 ${g.pomoDone || 0} phiên · ⭐ ${stars} sao</span></div>
      <div class="orchard-grid">${g.trees.length ? g.trees.map((t, i) => `<div class="plot"><span class="tree-sm">${A.tree(t.type, 5)}</span><strong>#${i + 1} ${(A.TREES[t.type] || {}).name || ''}</strong><small class="muted">${U.esc(t.date)}</small></div>`).join('') : `<p class="muted empty">Vườn còn trống. Nuôi cây đủ ${TREE_GOAL} điểm rồi thu hoạch để trồng vào đây nhé 🌱</p>`}</div>
    </section>
    <section class="panel section"><h2>🌱 Chọn giống cây</h2><p class="muted small">Đổi giống không làm mất điểm của cây đang trồng.</p>
      <div class="crew trees">${Object.entries(A.TREES).map(([id, t]) => `<button data-action="tree" data-id="${id}" aria-pressed="${g.treeType === id}"><span class="tree-sm">${A.tree(id, 4)}</span>${t.icon} ${t.name}<span class="small muted">${t.desc}</span></button>`).join('')}</div>
    </section>`;
  }

  App.pages.garden = garden;
  Object.assign(App.handlers, {
    'pomo-toggle': toggle,
    'pomo-reset': () => { st().pomo = { mode: st().pomo.mode, endAt: null, left: null }; App.save(); paint(); },
    'pomo-skip': () => setMode(st().pomo.mode === 'focus' ? 'break' : 'focus'),
    'pomo-mode': el => setMode(el.dataset.mode),
    'garden-go': () => App.navigate('garden'),
    fert: () => {
      const g = st().game;
      if (!g.fert) { App.toast('Hết phân bón rồi~ Xong 1 pomodoro để nhận thêm!'); return; }
      g.fert--; App.gainExp(15); growTree(25); App.save(); App.render(); App.toast('🧴 Bón phân! Cây +25 · +15 EXP');
    },
    harvest: () => {
      const g = st().game;
      if (g.treePoints < TREE_GOAL) return;
      g.trees.push({ type: g.treeType, date: U.dayKey() }); g.treePoints = 0; App.gainExp(50);
      App.save(); App.render(); App.toast('🎉 Đã trồng ' + A.TREES[g.treeType].name + ' vào vườn! +50 EXP');
    },
    tree: el => { st().game.treeType = el.dataset.id; App.save(); App.render(); }
  });
  document.addEventListener('change', event => {
    const el = event.target;
    if (el.id !== 'focusMin' && el.id !== 'breakMin') return;
    st().settings[el.id] = Number(el.value);
    if (!running()) st().pomo.left = null;
    App.save();
    App.render();
  });

  root.N3Pomo = { mini, treeCard, growTree, paint };
  const fab = $('#pomoFab');
  if (fab) fab.innerHTML = `<button class="fab-main" data-action="pomo-toggle" aria-label="Bật hoặc tạm dừng pomodoro">${ring(50)}<b data-pomo-icon>▶</b></button><button class="fab-clock" data-page="garden" aria-label="Mở phòng tập trung"><span data-pomo-label></span><strong data-pomo-clock></strong></button>`;
})(typeof window !== 'undefined' ? window : globalThis);
