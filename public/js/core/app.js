/**
 * Ứng dụng lõi: Hải đồ, Luyện tập, Đảo (chọn đề), Làm bài, Kết quả, điều hướng & sự kiện chung.
 * Các trang tách riêng: pages/flash-dict.js, pages/stats-settings.js, kanji.js, pomo.js, onboard.js, cloud.js.
 * Tiến trình nằm trong N3Store.bundle (lib/progress.js); mọi chữ lấy từ dữ liệu đều đi qua esc().
 */
(function (root) {
  'use strict';

  const U = root.N3Util, Q = root.N3Quiz, SRS = root.N3SRS, A = root.N3Art, P = root.N3Progress, Store = root.N3Store;
  const { esc } = U;
  const $ = selector => document.querySelector(selector);
  const app = $('#app');

  const E = root.N3Economy;
  const SRS_BADGE = ['🌰 Mới', '🌱 1 ngày', '🌿 3 ngày', '🌸 7 ngày', '🌳 14 ngày', '👑 30 ngày'];
  const NUM = '①②③④';
  const DICT_LIMIT = 30;

  const ctx = {
    db: null,
    page: 'home', param: null,
    session: null,
    flashId: null, flipped: false, query: '', dictMondai: 0,
    pages: {}, handlers: {}, routes: {}   // routes: màn phụ có địa chỉ riêng (core/router.js)
  };
  let toastTimer = null, timer = null;

  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const dev = () => Store.dev;
  const today = () => U.dayKey();
  const changed = () => Store.changed();

  // ---------------------------------------------------------------------------
  // Tiện ích giao diện
  // ---------------------------------------------------------------------------
  const face = (who, lv = 1) => A.face(who, lv);
  const totals = () => P.totals(B());
  const levelInfo = () => E.levelInfo(totals().exp);
  const level = () => levelInfo().level;
  const companion = () => {
    const act = B().game && B().game.crew && B().game.crew.active && B().game.crew.active[0];
    if (act && A.CREW[act]) return act;
    return A.CREW[B().game.companion[0]] ? B().game.companion[0] : 'luffy';
  };
  const crew = () => A.CREW[companion()];
  const starHTML = n => `<span class="stars" aria-label="${n} trên 3 sao">${[0, 1, 2].map(i => (i < n ? '★' : '<span class="off">★</span>')).join('')}</span>`;
  const title = (heading, description) => `<div class="page-title"><h1>${heading}</h1><p class="muted">${description}</p></div>`;
  const button = (label, action, extra = '', classes = '') => `<button class="btn ${classes}" data-action="${action}" ${extra}>${label}</button>`;
  const progress = (count, max, label) => `<div class="bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(count, max)}"><span style="width:${max ? 100 * Math.min(count, max) / max : 0}%"></span></div>`;
  const jp = (text, cls = '') => `<span class="jp ${cls}" lang="ja">${esc(text)}</span>`;
  /** Chữ Nhật có furigana (dữ liệu tính sẵn); opts: { underline, hide } — xem lib/ruby.js */
  const ruby = (text, opts) => root.N3Ruby.html(text, ctx.db && ctx.db.furigana[text], opts);
  const jpr = (text, cls = '') => `<span class="jp ${cls}" lang="ja">${ruby(text)}</span>`;
  /** Từ vựng + cách đọc trong dữ liệu (ころ(ぶ)) → furigana nằm trên Hán tự, không còn ngoặc */
  /**
   * Flashcard (dùng chung trang Flashcard + màn học từ của Lộ trình):
   * mặt trước = chữ Kanji (không furigana); mặt sau = cách đọc hiragana (cỡ lớn, KHÔNG lặp lại chữ Kanji)
   * + Hán Việt · nghĩa tiếng Việt + từ gần nghĩa + câu ví dụ & dịch (yêu cầu người dùng 25/11/2026).
   * synonymHTML khai báo phía dưới nhưng chỉ được gọi khi vẽ thẻ (sau khi file đã chạy xong).
   */
  const flashFront = word => `<span class="big jp" lang="ja">${esc(word.kanji)}</span><small>Bấm để lật<span class="kbd-hint"> · phím cách</span></small>`;
  const flashBack = word => `<span class="big jp kana" lang="ja">${esc(kanaOf(word))}</span>
      <span class="flash-mean">${word.hanViet ? `<b>${esc(word.hanViet)}</b> · ` : ''}${esc(word.meaning)}</span>
      ${word.synonym ? `<span>${synonymHTML(word.synonym)}</span>` : ''}
      ${word.examples ? `<span class="jp" lang="ja">${ruby(word.examples[0].ja)}</span>${word.examples[0].vi ? `<span class="small">${esc(word.examples[0].vi)}</span>` : ''}` : ''}
      <small>Bấm để xem mặt trước</small>`;
  const flashCardHTML = (id, action, flipped, meta, word) => `<button class="flash${flipped ? ' is-flipped' : ''}" id="${id}" data-action="${action}" aria-pressed="${flipped}">
      <span class="flash-inner">
        <span class="flash-face flash-front" aria-hidden="${flipped}"><small>${meta}</small>${flashFront(word)}</span>
        <span class="flash-face flash-back" aria-hidden="${!flipped}"><small>${meta}</small>${flashBack(word)}</span>
      </span>
    </button>`;
  function flipCardDOM(card, flipped) {
    if (!card) return;
    card.classList.toggle('is-flipped', !!flipped);
    card.setAttribute('aria-pressed', String(!!flipped));
    const f = card.querySelector('.flash-front'), b = card.querySelector('.flash-back');
    if (f) f.setAttribute('aria-hidden', String(!!flipped));
    if (b) b.setAttribute('aria-hidden', String(!flipped));
  }
  const wordRuby = (kanji, reading, cls = '') => `<span class="jp ${cls}" lang="ja">${root.N3Ruby.readingRuby(kanji, reading)}</span>`;
  const synonymHTML = syn => `≒ ${syn.reading ? wordRuby(syn.word, syn.reading) : jpr(syn.word)}${syn.meaning ? ' · ' + esc(syn.meaning) : ''}`;
  /** Mondai 1: từ được hỏi có furigana = phương án đúng (転んで + ころんで → 転[ころ]んで) */
  function targetHTML(q) {
    const range = rangeOf(q.prompt, q.target), segs = range && ctx.db.furigana[q.prompt];
    const inside = (segs || []).filter(([st, l]) => st >= range[0] && st + l <= range[0] + range[1]).map(([st, l, r]) => [st - range[0], l, r]);
    return root.N3Ruby.targetRuby(q.target, q.choices[q.answer - 1], inside);
  }
  /** Phương án đúng để hiện ở giải thích / danh sách: Mondai 1 hiện từ được hỏi kèm furigana */
  const correctHTML = q => (q.mondai === 1 && hasKanji(q.target) ? targetHTML(q) : choiceHTML(q, q.choices[q.answer - 1], true));
  const rangeOf = (text, word) => { const i = word ? String(text).indexOf(word) : -1; return i >= 0 ? [i, word.length] : null; };
  const hasKanji = s => /[\p{Script=Han}]/u.test(s || '');
  const kanaOf = v => String(v.reading || '').replace(/[()（）～〜]/g, '');
  const fmtDate = t => new Date(t).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fmtMin = ms => { const m = Math.round(ms / 60000); return m < 1 ? '<1 phút' : m + ' phút'; };

  function announce(message) { $('#notice').textContent = message; }
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }
  function addDaily(field, n) { P.addDaily(B(), dev(), today(), field, n); }

  // ---------------------------------------------------------------------------
  // Thời gian học thực (bản 2.0): đếm ở trang làm bài / flashcard / tự viết, khi tab hiện và có thao tác trong 60 giây.
  // Cộng dồn trong bộ nhớ, ghi vào daily.sec mỗi ≥ 30 giây hoặc khi rời trang (đỡ đồng bộ lên mây liên tục).
  // ---------------------------------------------------------------------------
  const ST = root.N3StudyTime, Plan = root.N3Plan;
  const study = { clock: ST.create(), pending: 0 };
  function studying() {
    if (document.getElementById('strokeDialog').open) return !!(root.N3Strokes && root.N3Strokes._state.tab === 'write');
    if (document.getElementById('gateDialog') && document.getElementById('gateDialog').open) return false;
    if (ctx.page === 'quiz') return !!(ctx.session && !ctx.session.finished);
    if (ctx.page === 'path') return ctx.param === 'words';   // màn "Từ mới" của Lộ trình (bản 2.2)
    if (ctx.page === 'kanji') return !!(root.N3Kanji && root.N3Kanji.studying());   // đang chơi mini game (bản 2.1)
    return ctx.page === 'flash';
  }
  const todaySec = () => P.dayTotals(B(), today()).sec + study.pending;
  function commitStudy() {
    if (!study.pending) return;
    addDaily('sec', study.pending);
    study.pending = 0;
    changed();
    const p = ST.progress(todaySec(), S().dailyMin);
    if (p.done && Store.local.celebrated !== today()) {
      Store.local.celebrated = today();
      Store.saveLocal();
      toast(`🎉 Đủ ${p.goal} phút hôm nay! ${crew().name} vỗ tay nè~`);
      announce(`Đã học đủ ${p.goal} phút hôm nay.`);
      if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(30); }
    }
  }
  function studyTick() {
    const sec = ST.tick(study.clock, Date.now(), { visible: document.visibilityState === 'visible', studying: studying() });
    if (!sec) return;
    study.pending += sec;
    if (study.pending >= 30) commitStudy();
  }
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(type =>
    document.addEventListener(type, () => ST.input(study.clock, Date.now()), { capture: true, passive: true }));
  setInterval(studyTick, 5000);
  function gainExp(n) {
    const before = level();
    addDaily('exp', n);
    const after = level();
    if (after > before) {
      let berryBonus = 0, fertBonus = 0;
      for (let lv = before + 1; lv <= after; lv++) {
        const r = E.levelReward(lv);
        berryBonus += r.berry;
        fertBonus += r.fert;
      }
      if (berryBonus) addDaily('berry', berryBonus);
      if (fertBonus) addDaily('fert', fertBonus);
      const bonus = ` (+${berryBonus} berry${fertBonus ? ` · +${fertBonus} bình nước` : ''})`;
      toast('🎉 Lên cấp ' + after + '! ' + crew().name + ' mạnh hơn rồi' + bonus);
      announce('Lên cấp ' + after);
      if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(38); }
      if (root.N3CrewPage) root.N3CrewPage.checkFeatureUnlocks(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Số liệu suy ra từ bundle
  // ---------------------------------------------------------------------------
  const STREAK_RULE = 'Xong 1 bài hoặc 1 Pomodoro là giữ được chuỗi';
  const streakDays = () => U.streak(P.activeDays(B()));
  const todayCount = () => P.activity(B(), today());
  /** Từ trong kho N3, hoặc thẻ tự viết (đang thử: chỉ máy đã mở Admin thấy) */
  function wordOf(id) {
    const w = ctx.db.vocab.get(id);
    if (w || !Store.canPreview()) return w || null;
    const card = root.N3Cards.get(B().cards, id);
    return card ? Object.assign({ romaji: card.r ? root.N3Romaji.toRomaji(card.r) : '' }, root.N3Cards.toWord(id, card)) : null;
  }
  const wordSrc = w => (w.mine ? 'Thẻ của tôi' : 'Mondai ' + w.mondai);
  const dueIds = () => SRS.dueIds(B().srs).filter(wordOf);
  const setBest = id => P.best(B(), id);
  const mondaiPct = m => Q.averageBest(ctx.db.allSetIds(m), Object.fromEntries(ctx.db.allSetIds(m).map(id => [id, setBest(id) || 0])));
  const islandStars = m => Q.starsFor(mondaiPct(m));
  function nextIsland() {
    for (let m = 1; m <= 5; m++) if (islandStars(m) < 3) return m;
    return 0;
  }
  /** Độ chính xác: toàn bộ (từ thống kê ngày) hoặc theo Mondai (từ thống kê từng câu) */
  function accuracy(m) {
    if (!m) { const t = totals(); return t.a ? { pct: Math.round(100 * t.c / t.a), n: t.a } : null; }
    let n = 0, c = 0;
    for (const id of Object.keys(B().q)) {
      const q = ctx.db.questions.get(id);
      if (!q || q.mondai !== m) continue;
      const s = P.qStats(B(), id);
      n += s.n; c += s.c;
    }
    return n ? { pct: Math.round(100 * c / n), n } : null;
  }

  // ---------------------------------------------------------------------------
  // HUD (Viên Pill User gọn + Popover #hudMenu + 2 nút tròn Cài đặt & Sáng/Tối)
  // ---------------------------------------------------------------------------
  const CLOUD_STATUS_MAP = {
    local: ['Chỉ lưu trên máy này', 'off'],
    loading: ['Đang kết nối…', 'busy'],
    signedout: ['Chưa đăng nhập', 'off'],
    pending: ['Đang chờ đồng bộ…', 'busy'],
    saving: ['Đang đồng bộ…', 'busy'],
    synced: ['Đã đồng bộ', 'ok'],
    offline: ['Mất mạng (lưu máy)', 'warn'],
    error: ['Lỗi đồng bộ', 'bad']
  };
  function toggleHudMenu(open) {
    const btn = $('#hudPill'), menu = $('#hudMenu');
    if (!btn || !menu) return;
    const on = open === undefined ? menu.hidden : open;
    if (on) toggleMore(false);
    menu.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
  }
  function hud() {
    const t = totals(), lv = levelInfo(), due = ctx.db ? dueIds().length : 0, st = streakDays();
    const cs = root.N3Cloud && root.N3Cloud.state ? root.N3Cloud.state() : {};
    const user = cs.user || null;
    const [statusLabel, tone] = CLOUD_STATUS_MAP[cs.status] || CLOUD_STATUS_MAP.local;
    const displayName = P.profileName(B()) || (user && (user.displayName || user.email)) || crew().name;
    const crewStage = root.N3CrewPage ? root.N3CrewPage.activeCrewStage() : 1;
    const crewSkin = root.N3CrewPage ? root.N3CrewPage.activeSkin() : '';
    const fallbackAv = `img/crew/${companion()}.webp`;
    const avatarSrc = (user && user.photoURL) || (root.N3Crew ? root.N3Crew.crewImage(companion(), crewStage, crewSkin) : fallbackAv);
    const wasOpen = !!($('#hudMenu') && !$('#hudMenu').hidden);

    $('#hud').innerHTML = `
      <div class="hud-pill-wrap">
        <button id="hudPill" class="hud-pill" aria-expanded="${wasOpen}" aria-controls="hudMenu" aria-haspopup="true" title="${esc(displayName)} · Lv.${lv.level} (${esc(statusLabel)})">
          <span class="hud-av">
            <img src="${esc(avatarSrc)}" alt="" referrerpolicy="no-referrer" decoding="async" onerror="this.onerror=null;this.src='${fallbackAv}'">
            <i class="dot ${tone}" aria-hidden="true"></i>
            ${due ? '<i class="hud-due-dot" aria-hidden="true"></i>' : ''}
          </span>
          <span class="hud-stat hud-berry" title="Berry hiện có">${A.uiIcon('berry-coin')} <b>${t.berry}</b></span>
          <span class="hud-stat hud-streak" title="Chuỗi ${st} ngày học liên tiếp · ${esc(A.flameLabel(A.flameTier(st)))} · ${STREAK_RULE}">${A.flame(st)} <b>${st}</b></span>
        </button>
        <div id="hudMenu" class="hud-menu" ${wasOpen ? '' : 'hidden'} role="region" aria-label="Tóm tắt tiến độ người dùng">
          <div class="hud-menu-head">
            ${root.N3Cloud && root.N3Cloud.configured() ? root.N3Cloud.chipHTML() : `<span class="hud-menu-av"><img src="${esc(avatarSrc)}" alt="" decoding="async"></span>`}
            <div class="hud-menu-user">
              <strong>${esc(displayName)}</strong>
              <small class="muted">${esc(statusLabel)}</small>
            </div>
            ${root.N3Cloud && user ? '<button class="btn hud-sync-btn" data-action="cloud-sync" aria-label="Đồng bộ ngay" title="Đồng bộ ngay">🔄</button>' : ''}
          </div>
          <div class="hud-menu-lv">
            <div class="row"><strong>Lv.${lv.level}</strong><small class="muted">${lv.inLevel}/${lv.need} EXP tới cấp sau</small></div>
            <div class="bar"><span style="width:${lv.pct}%"></span></div>
          </div>
          <div class="hud-menu-grid">
            <div class="hud-kpi"><span>${A.uiIcon('berry-coin')} Berry</span><strong>${t.berry}</strong></div>
            <div class="hud-kpi"><span>${A.flame(st)} Streak</span><strong>${st} ngày</strong></div>
            <button class="hud-kpi hud-kpi-btn" data-page="flash"><span>${A.uiIcon('chest')} Ôn thẻ</span><strong>${due} thẻ</strong></button>
          </div>
          <div class="hud-menu-foot">
            <button class="btn" data-page="stats">${A.uiIcon('log')} Nhật ký</button>
            <button class="btn" data-page="settings">${A.uiIcon('settings')} Cài đặt</button>
          </div>
        </div>
      </div>
      <button class="mode-icon hud-round" data-page="settings" aria-label="Cài đặt" title="Cài đặt">${A.uiIcon('settings')}</button>
      <button id="theme" class="mode-icon hud-round" aria-label="${S().dark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}" title="${S().dark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}"><img src="img/${S().dark ? 'sun' : 'moon'}.webp" alt="" class="gomu-ic" aria-hidden="true"></button>`;
  }

  // ---------------------------------------------------------------------------
  // Hải đồ
  // ---------------------------------------------------------------------------
  function islandCard(m, side) {
    const isle = A.ISLANDS[m], info = ctx.db.mondai[m].info, stars = islandStars(m);
    const nSets = ctx.db.allSetIds(m).length, nQ = ctx.db.questionsOf(m).length, acc = accuracy(m);
    return `<button class="island m${m} ${side}" data-action="island" data-mode="${m}" aria-label="Mondai ${m}, ${esc(info.vi)}. ${nSets} đề, ${nQ} câu. ${stars} sao">
      ${nextIsland() === m ? '<span class="here"><img src="img/sunny-boat.webp" alt="" class="here-ship" aria-hidden="true">Thuyền đang ở đây</span>' : ''}
      <span class="isle-badge">${A.islandArt(isle)}</span>
      <span class="isle-info"><span class="kicker">MONDAI ${m} · ${isle.name.toUpperCase()}</span>
        <h3>${esc(info.vi)} ${jp(info.ja)}</h3>
        <p>${esc(info.task)} ${jp(isle.example, 'isle-ex')}</p></span>
      <span class="isle-side">${starHTML(stars)}<span class="tag">${nSets} đề · ${nQ} câu</span><small class="muted">${acc ? acc.pct + '% đúng' : 'Chưa ghé'}</small></span>
    </button>`;
  }

  function seaMap() {
    const sides = [null, 'l', 'c', 'r', 'c', 'l'];
    const cleared = m => islandStars(m) > 0;
    const boss = setBest('mock') || 0;
    return `<div class="sea-map"><div class="route">
      ${[1, 2, 3, 4, 5].map(m => (m > 1 ? `<div class="hop" aria-hidden="true"><i class="${cleared(m - 1) ? 'done' : ''}"></i></div>` : '') + islandCard(m, sides[m])).join('')}
      <div class="hop" aria-hidden="true"><i class="${cleared(5) ? 'done' : ''}"></i></div>
      <button class="island boss c" data-action="mock" aria-label="Thi thử như đề thật, 35 câu, ${Q.MOCK_MINUTES} phút">
        <span class="isle-badge">${A.islandArt(A.BOSS)}</span>
        <span class="isle-info"><span class="kicker">TRẬN TRÙM · ${A.BOSS.name.toUpperCase()}</span><h3>Thi thử như đề thật</h3><p>35 câu · ${Q.MOCK_MINUTES} phút · Mondai 1–5: 8 / 6 / 11 / 5 / 5 câu</p></span>
        <span class="isle-side">${starHTML(Q.starsFor(boss))}<span class="tag">${boss ? 'Kỷ lục ' + boss + '%' : 'Khiêu chiến!'}</span></span>
      </button>
    </div></div>`;
  }

  /** Vòng tròn phút đã học hôm nay / mục tiêu phút */
  function todayRing() {
    const p = ST.progress(todaySec(), S().dailyMin), r = 26, len = 2 * Math.PI * r;
    return `<div class="today-ring" role="img" aria-label="Hôm nay đã học ${p.min} trên ${p.goal} phút">
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle class="ring-bg" cx="32" cy="32" r="${r}"/>
      <circle class="ring-fg${p.done ? ' done' : ''}" cx="32" cy="32" r="${r}" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${(len * (1 - p.pct / 100)).toFixed(1)}" transform="rotate(-90 32 32)"/></svg>
      <span><strong>${p.min}<small>/${p.goal}</small></strong><small class="muted">${p.done ? 'Đủ mục tiêu! 🎉' : 'phút học'}</small></span></div>`;
  }

  function metrics() {
    const n = todayCount(), acc = accuracy();
    return `<div class="metrics">
      <div class="panel metric metric-today"><span class="small muted">${A.uiIcon('timer')} Hôm nay</span>${todayRing()}<small class="muted">${P.dayTotals(B(), today()).path}/${S().pathPerDay} chặng · ${n} lượt · ${P.dayTotals(B(), today()).w} chữ viết</small></div>
      <div class="panel metric"><span class="small muted">${A.flame(streakDays())} Chuỗi học</span><strong>${streakDays()}</strong><small class="muted">ngày liên tiếp · ${esc(A.flameLabel(A.flameTier(streakDays())))}<br>${STREAK_RULE}</small></div>
      <div class="panel metric"><span class="small muted">${A.uiIcon('target')} Độ chính xác</span><strong>${acc ? acc.pct + '%' : '—'}</strong><small class="muted">trắc nghiệm</small></div>
      <div class="panel metric"><span class="small muted">${A.uiIcon('chest')} Thẻ đến hạn</span><strong>${dueIds().length}</strong><small class="muted">${Object.keys(B().srs).filter(wordOf).length} thẻ trong rương</small></div>
    </div>`;
  }

  function home() {
    const c = crew(), next = nextIsland(), due = dueIds().length;
    const buddy = face(companion(), level());
    return `${root.N3PathPage ? root.N3PathPage.homeCard() : ''}${root.N3CrewPage ? root.N3CrewPage.homeShortcutsHTML() : ''}<div class="home-top"><section class="hero">
      <div class="hero-copy"><span class="hero-tag">${A.uiIcon('jolly-roger')} HẢI TRÌNH JLPT N3 · <span lang="ja" class="jp">文字・語彙</span></span>
        <h1>Ra khơi chinh phục<br>5 hòn đảo từ vựng</h1>
        <p class="lead">Mỗi đảo là một dạng bài trong đề N3. Làm từng đề để phá đảo 3 sao, nhặt berry, nuôi bạn đồng hành lên cấp.</p>
        <div class="bubble buddy-say"><strong>${c.name}:</strong> ${due ? `Có ${due} thẻ đến hạn trong rương đó~ Ôn trước khi ra khơi nhé!` : c.hi}</div>
        <div class="row">${next ? button(`<img src="img/sunny-boat.webp" alt="" class="gomu-ic" aria-hidden="true"> Ra khơi: Mondai ${next}`, 'island', `data-mode="${next}"`, root.N3PathPage ? '' : 'primary') : button(`${A.uiIcon('jolly-roger')} Khiêu chiến ${A.BOSS.name}`, 'mock', '', root.N3PathPage ? '' : 'primary')}${due ? button(A.uiIcon('chest') + ' Ôn ' + due + ' thẻ', 'flash-go') : button(`Thi thử ${Q.MOCK_MINUTES} phút`, 'mock')}</div>
      </div>
      <div class="scene">${A.SCENE.replace('BUDDY', buddy)}</div>
    </section>${root.N3Pomo ? root.N3Pomo.mini() : ''}</div>
    <section class="section"><div class="section-head"><div><h2>${A.navIcon('hai-do')} Hải đồ N3</h2><p class="muted">Đi lần lượt 5 đảo rồi khiêu chiến ${A.BOSS.name}. Sao của đảo = điểm cao nhất trung bình các đề: ≥60% 1★, ≥80% 2★, 100% 3★.</p></div>${button('Chọn đề →', 'practice')}</div>${seaMap()}</section>
    <section class="section"><div class="section-head"><h2>${A.uiIcon('log')} Nhật ký hàng hải</h2>${button('Xem chi tiết →', 'stats')}</div><div class="home-bottom">${metrics()}${root.N3Pomo ? root.N3Pomo.treeCard(true) : ''}</div></section>`;
  }

  // ---------------------------------------------------------------------------
  // Luyện tập & đảo (danh sách đề)
  // ---------------------------------------------------------------------------
  function tiles() {
    return `<div class="cards">${[1, 2, 3, 4, 5].map(m => {
      const info = ctx.db.mondai[m].info, isle = A.ISLANDS[m];
      return `<button class="tile m${m}" data-action="island" data-mode="${m}">
        <span class="tile-top"><span class="tile-icon">${A.islandArt(isle)}</span><span class="tile-num">Mondai ${m} · ${esc(isle.name)}</span></span>
        <strong>${esc(info.vi)}</strong>${jp(info.ja, 'tile-jp')}<p>${esc(info.task)}</p>
        <span class="row"><span class="tile-example jp" lang="ja">${esc(isle.example)}</span>${starHTML(islandStars(m))}</span>
      </button>`;
    }).join('')}</div>`;
  }

  function runList(key, n) {
    const runs = (B().sets[key] && B().sets[key].runs) || [];
    if (!runs.length) return '';
    return `<ul class="list small runs">${runs.slice(-n).reverse().map(r => `<li>${fmtDate(r.t)} · <b>${r.score}/${r.total}</b> (${r.total ? Math.round(100 * r.score / r.total) : 0}%) · ${fmtMin(r.ms)}</li>`).join('')}</ul>`;
  }

  /** Câu cần ôn: "sai" = lần làm gần nhất vẫn sai (làm đúng lại thì tự ra khỏi danh sách); "đánh dấu" = đã bấm 🔖 */
  function reviewLists() {
    const wrong = [], flagged = [];
    for (const id of Object.keys(B().q)) {
      const q = ctx.db.questions.get(id);
      if (!q) continue;
      const s = P.qStats(B(), id);
      if (s.n && !s.ok) wrong.push([q, s]);
      if (s.flag) flagged.push([q, s]);
    }
    wrong.sort((a, b) => b[1].last - a[1].last || b[1].wrong - a[1].wrong);
    return { wrong: wrong.map(([q]) => q), flagged: flagged.map(([q]) => q) };
  }
  const REVIEW_SIZE = 20;
  const byMondai = list => [1, 2, 3, 4, 5].map(m => list.filter(q => q.mondai === m).length);

  function reviewPanel() {
    const { wrong, flagged } = reviewLists();
    const detail = list => (list.length ? `<small class="muted">${byMondai(list).map((n, i) => (n ? `M${i + 1}: ${n}` : '')).filter(Boolean).join(' · ')}</small>` : '');
    return `<section class="panel stack review-panel"><h2>${A.uiIcon('books')} Ôn tập</h2>
      <div class="review-grid">
        <div class="review-box"><div><b>${A.uiIcon('seaking')} Câu sai cần ôn</b> <span class="tag">${wrong.length}</span></div>
          <p class="small muted">Câu mà lần làm gần nhất vẫn sai. Làm đúng lại thì tự ra khỏi danh sách.</p>${detail(wrong)}
          ${button(wrong.length ? `Ôn ${Math.min(REVIEW_SIZE, wrong.length)} câu` : 'Chưa có câu sai', 'review-wrong', wrong.length ? '' : 'disabled', 'primary')}</div>
        <div class="review-box"><div><b>${A.uiIcon('bookmark')} Câu đã đánh dấu</b> <span class="tag">${flagged.length}</span></div>
          <p class="small muted">Bấm ${A.uiIcon('bookmark')} khi đang làm bài để đánh dấu câu muốn xem lại.</p>${detail(flagged)}
          ${button(flagged.length ? `Ôn ${Math.min(REVIEW_SIZE, flagged.length)} câu` : 'Chưa đánh dấu câu nào', 'review-flag', flagged.length ? '' : 'disabled', 'primary')}</div>
      </div></section>`;
  }

  function furiButton() {
    const on = S().furigana;
    return `<button class="mode-icon furi-btn" data-action="furigana" aria-pressed="${on}" title="${on ? 'Ẩn furigana' : 'Hiện furigana'}" aria-label="Furigana"><span lang="ja">ふ</span></button>`;
  }

  // Ảnh thẻ đánh dấu: đã đánh dấu = rõ, chưa = mờ xám (thay 🔖 / 📑)
  const flagIcon = on => A.uiIcon('bookmark', on ? '' : 'is-off');
  function flagButton(q, compact) {
    const on = P.qStats(B(), q.id).flag;
    return `<button class="${compact ? 'mode-icon flag-btn' : 'btn ghost'}" data-action="flag" data-id="${esc(q.id)}" aria-pressed="${on}" title="${on ? 'Bỏ đánh dấu' : 'Đánh dấu để ôn lại'}">${flagIcon(on)}${compact ? '' : on ? ' Đã đánh dấu' : ' Đánh dấu'}</button>`;
  }

  function practice() {
    const s = ctx.session;
    return `${title(A.navIcon('luyen-tap') + ' Luyện tập', 'Chọn một đảo (mondai) để làm theo từng đề, hoặc thi thử như đề thật.')}
      ${reviewPanel()}
      <div class="panel stack"><div class="row"><span>${A.uiIcon('jolly-roger')} <b>Thi thử như đề thật</b> · 35 câu · ${Q.MOCK_MINUTES} phút · lấy ngẫu nhiên từ toàn bộ ngân hàng câu hỏi</span>
      ${button('Bắt đầu thi thử', 'mock', '', 'primary')}</div>${runList('mock', 5) ? `<div><small class="muted">Các lần thi thử gần đây · cao nhất ${setBest('mock')}%</small>${runList('mock', 5)}</div>` : ''}</div>
      <div class="section stack">${tiles()}<div id="practiceMsg" role="status"></div>${s && !s.finished ? button('▶ Tiếp tục phiên đang làm: ' + A.richLabel(s.label), 'resume', '', 'primary') : ''}</div>`;
  }

  function setTile(set) {
    const best = setBest(set.id), done = best != null;
    const runs = (B().sets[set.id] && B().sets[set.id].runs) || [];
    return `<button class="set-tile m${set.mondai} ${done ? 'done' : ''}" data-action="set" data-id="${esc(set.id)}" ${runs.length ? `title="${runs.length} lần làm · lần cuối ${fmtDate(runs[runs.length - 1].t)}"` : ''}>
      <strong>${esc(set.title)}</strong>
      <small class="muted">${set.questions.length} câu${runs.length ? ' · ' + runs.length + ' lần' : ''}</small>
      <span class="set-score">${done ? starHTML(Q.starsFor(best)) + `<small>${best}%</small>` : '<small class="muted">Chưa làm</small>'}</span>
    </button>`;
  }

  function island() {
    const m = ctx.param, entry = ctx.db.mondai[m], isle = A.ISLANDS[m], info = entry.info;
    const pct = mondaiPct(m), all = ctx.db.allSetIds(m), done = all.filter(id => setBest(id) != null).length;
    const range = list => (list.length ? `${list[0].title.replace(/^\D+/, '')}–${list[list.length - 1].title.replace(/^\D+/, '')}` : '');
    const kindNote = entry.sets[0] && entry.sets[0].kind === 'de-thi-cu' ? 'Câu hỏi trích từ đề thi JLPT các năm (năm ghi cạnh câu).' : 'Bài tập theo đề, mỗi đề 10 câu.';
    return `<div class="stack">
      <div class="row"><button class="plain" data-page="practice">← Luyện tập</button>${starHTML(Q.starsFor(pct))}</div>
      <section class="panel island-head m${m}"><div class="buddy"><span class="face isle-head-art">${A.islandArt(isle)}</span>
        <div><span class="kicker tag">MONDAI ${m} · ${isle.name}</span><h1>${esc(info.vi)} ${jp(info.ja)}</h1><p class="muted">${esc(info.task)}</p></div></div>
        <p class="small muted">${done}/${all.length} đề đã làm · điểm trung bình ${pct}%</p>${progress(pct, 100, 'Tiến độ đảo')}
        <div class="row" style="justify-content:flex-start;margin-top:12px">${button(`${A.uiIcon('dice')} Trộn ${Q.RANDOM_SIZE} câu ngẫu nhiên`, 'random', `data-mode="${m}"`, 'primary')}</div>
      </section>
      <section><div class="section-head"><div><h2>📘 Bài tập theo đề <small class="muted">(${esc(range(entry.sets))})</small></h2><p class="muted small">${kindNote}</p></div></div>
        <div class="set-grid">${entry.sets.map(setTile).join('')}</div></section>
      ${entry.predict.length ? `<section><div class="section-head"><div><h2>🔮 Đề dự đoán <small class="muted">(${esc(range(entry.predict))})</small></h2><p class="muted small">Đề luyện tập tổng hợp cùng dạng Mondai ${m}.</p></div></div>
        <div class="set-grid">${entry.predict.map(setTile).join('')}</div></section>` : ''}
    </div>`;
  }

  // ---------------------------------------------------------------------------
  // Phiên làm bài (tự lưu vào bundle.session để mở lại "Làm tiếp?")
  // ---------------------------------------------------------------------------
  const elapsed = s => s.elapsedBase + (Date.now() - s.resumedAt);
  const limitMs = () => Q.MOCK_MINUTES * 60000;
  const deadlineOf = s => s.resumedAt + (limitMs() - s.elapsedBase);

  function persistSession() {
    const s = ctx.session;
    if (!s) return;
    B().session = {
      id: s.id, kind: s.kind, mondai: s.mondai, setId: s.setId || null, label: s.label, host: s.host, timed: !!s.timed,
      qids: s.questions.map(q => q.id), index: s.index, answers: s.answers.map(a => (a ? { choice: a.choice, correct: a.correct } : null)),
      run: s.run, best: s.best, exp: s.exp, combo: s.combo || 0, aceExp: s.aceExp || 0, elapsedMs: elapsed(s), savedAt: Date.now(), done: !!s.finished || undefined
    };
    changed();
  }

  function startSession(opts) {
    if (!opts.questions.length) { toast('Không có câu hỏi nào'); return; }
    clearInterval(timer);
    ctx.session = Object.assign({
      id: Store.dev + '-' + Date.now().toString(36), index: 0, answers: [], run: 0, best: 0, exp: 0, combo: 0, aceExp: 0,
      finished: false, expired: false, elapsedBase: 0, resumedAt: Date.now()
    }, opts);
    if (opts.timed) timer = setInterval(tick, 250);
    persistSession();
    navigate('quiz');
  }

  /** Khôi phục phiên đã lưu (sau khi tải lại trang / từ thiết bị khác) */
  function restoreSession(saved) {
    const questions = saved.qids.map(id => ctx.db.questions.get(id));
    if (!questions.length || questions.some(q => !q)) return false;
    const c = crew();
    clearInterval(timer);
    ctx.session = {
      id: saved.id, kind: saved.kind, mondai: saved.mondai, setId: saved.setId, label: saved.label, host: saved.host, timed: saved.timed,
      questions, index: Math.min(saved.index || 0, questions.length - 1),
      answers: (saved.answers || []).map(a => (a ? { choice: a.choice, correct: a.correct, say: U.pick(a.correct ? c.ok : c.ng) } : undefined)),
      run: saved.run || 0, best: saved.best || 0, exp: saved.exp || 0, combo: saved.combo || 0, aceExp: saved.aceExp || 0, finished: false, expired: false,
      elapsedBase: saved.elapsedMs || 0, resumedAt: Date.now()
    };
    if (ctx.session.timed) timer = setInterval(tick, 250);
    return true;
  }

  function dropSession() {
    if (B().session && !B().session.done) { B().session = Object.assign({}, B().session, { done: true, savedAt: Date.now() }); changed(); }
    ctx.session = null;
  }

  function startSet(id) {
    const set = ctx.db.sets.get(id);
    if (!set) return;
    const isle = A.ISLANDS[set.mondai];
    startSession({ kind: 'set', mondai: set.mondai, setId: set.id, questions: set.questions, host: isle.host,
      label: `${isle.flag} Mondai ${set.mondai} · ${set.title}` });
  }
  function startRandom(m) {
    const isle = A.ISLANDS[m];
    startSession({ kind: 'random', mondai: m, questions: Q.pickRandom(ctx.db.questionsOf(m), Q.RANDOM_SIZE), host: isle.host,
      label: `${isle.flag} Mondai ${m} · ${Q.RANDOM_SIZE} câu ngẫu nhiên` });
  }
  function startMock() {
    const pools = {};
    for (let m = 1; m <= 5; m++) pools[m] = ctx.db.questionsOf(m);
    startSession({ kind: 'mock', mondai: null, questions: Q.buildMock(pools), host: A.BOSS.host, timed: true,
      label: `${A.BOSS.flag} ${A.BOSS.name} · Thi thử như đề thật` });
  }
  function startRetry(questions, label) {
    startSession({ kind: 'retry', mondai: null, questions, host: companion(), label });
  }

  function timeLabel() {
    const seconds = Math.max(0, Math.ceil((deadlineOf(ctx.session) - Date.now()) / 1000));
    return U.pad2(Math.floor(seconds / 60)) + ':' + U.pad2(seconds % 60);
  }
  function tick() {
    const s = ctx.session;
    if (!s || !s.timed || s.finished) return;
    if (Date.now() >= deadlineOf(s)) { finish(true); return; }
    const clock = $('#clock');
    if (clock) clock.textContent = timeLabel();
  }

  /** Câu hỏi: Mondai 1/2/4 gạch chân từ được hỏi, Mondai 3 tô chỗ trống, Mondai 5 chỉ là từ khoá */
  /**
   * Câu hỏi có furigana. reveal = đã trả lời (hoặc đang xem lại): mới hiện furigana của từ được hỏi ở Mondai 1
   * (đề hỏi cách đọc) — các phần khác của câu luôn có furigana.
   */
  function promptHTML(q, reveal) {
    if (q.mondai === 3) return ruby(q.prompt).replace(/（　）/g, '<span class="blank">（　　）</span>');
    if (q.mondai === 5) return `<span class="keyword">${ruby(q.prompt)}</span>`;
    const range = rangeOf(q.prompt, q.target);
    return ruby(q.prompt, { underline: range, hide: q.mondai === 1 && !reveal ? range : null });
  }
  /** Phương án: Mondai 2 (đề hỏi chữ Hán) chỉ hiện furigana sau khi trả lời; Mondai 5 gạch chân từ khoá trong câu */
  function choiceHTML(q, text, reveal) {
    if (q.mondai === 5) {
      const hit = Q.findKeyword(text, q.prompt);
      return ruby(text, { underline: hit ? [hit.start, hit.length] : null });
    }
    return ruby(text, { hide: q.mondai === 2 && !reveal ? true : null });
  }

  /** Bản dịch câu đề (chỉ câu đã duyệt mới có q.vi). Gọi SAU khi trả lời. Mondai 5 dịch câu đúng → ghi rõ số câu. */
  const showVi = () => S().showVi !== false;
  const viCount = () => { let n = 0; for (const q of ctx.db.questions.values()) if (q.vi) n++; return n; };
  function viHTML(q) {
    if (!q.vi || !showVi()) return '';
    const lead = q.mondai === 5 ? `Câu ${NUM[q.answer - 1]}: ` : '';
    return `<p class="vi-line" lang="vi"><b class="vi-label">Dịch câu <span aria-hidden="true">→</span></b> <span class="vi-text">${lead}${esc(q.vi)}</span></p>`;
  }

  /** Giải thích sau khi trả lời: từ vựng đã nối (cách đọc, Hán Việt, nghĩa, từ gần nghĩa, ví dụ) + nút nghe / nét viết */
  function explainHTML(q) {
    const v = q.vocab && ctx.db.vocab.get(q.vocab);
    const correct = q.choices[q.answer - 1];
    const say = v ? kanaOf(v) : q.mondai === 1 ? correct : q.mondai === 2 ? q.target : correct;
    const strokes = Q.strokeWord(q, v);
    let body = `<p><strong>Đáp án đúng: ${NUM[q.answer - 1]}</strong> <span class="jp" lang="ja">${correctHTML(q)}</span></p>`;
    if (v) {
      body += `<div class="explain"><p>${wordRuby(v.kanji, v.reading, 'head')}${v.hanViet ? ` · <b>${esc(v.hanViet)}</b>` : ''}</p>
        <p>${esc(v.meaning)}</p>
        ${v.synonym ? `<p>${synonymHTML(v.synonym)}</p>` : ''}
        ${v.examples ? `<p class="example">${jpr(v.examples[0].ja)}</p>${v.examples[0].vi ? `<p class="muted small">${esc(v.examples[0].vi)}</p>` : ''}` : ''}</div>`;
    }
    const actions = [button('♪ Nghe', 'say', `data-say="${esc(say)}"`, 'ghost'),
      strokes ? button('✍️ Nét viết', 'strokes', `data-word="${esc(strokes)}"`, 'ghost') : '',
      v && !B().srs[v.id] ? button(A.uiIcon('chest') + ' Vào rương', 'add', `data-id="${esc(v.id)}"`, 'ghost') : '',
      v && root.N3AlbumPicker ? root.N3AlbumPicker.wordButton(v.id, 'ghost') : '',
      ctx.page === 'results' ? flagButton(q) : ''].join('');
    return body + `<div class="row explain-actions">${actions}</div>`;
  }

  function quiz() {
    const s = ctx.session;
    if (!s || s.finished) return s ? results() : practice();
    const { index, questions, run, timed, label, answers } = s, q = questions[index], answered = answers[index];
    const c = crew(), info = ctx.db.mondai[q.mondai].info;
    const back = s.kind === 'set' || s.kind === 'random' ? `<button class="plain" data-action="island" data-mode="${s.mondai}">← Về đảo</button>`
      : root.N3PathPage && root.N3PathPage.owns(s) ? '<button class="plain" data-action="path-go">← Lộ trình</button>' : '<button class="plain" data-action="practice">← Về bến</button>';
    const npcId = s.kind !== 'mock' && root.N3CrewPage ? root.N3CrewPage.activeNpcId() : '';
    const npc = npcId && root.N3Crew ? root.N3Crew.npcById(npcId) : null;
    const bs = s.booster || (s.booster = { left: 2, active: null, eliminated: [], shanksHint: '', shanksRetry: false, shield: false, x2: false });
    // NPC chỉ dùng trong Đấu Boss (vd Boa đóng băng đồng hồ — làm bài thường không có đồng hồ) → khoá, không trừ lượt
    const npcQuizOk = !!npc && root.N3Crew.npcWorksIn(npc.id, 'quiz');
    const activeNpcObj = bs.active && root.N3Crew ? root.N3Crew.npcById(bs.active) : null;
    const boosterBar = npc ? `<div class="quiz-booster-bar">
      <button class="quiz-booster-btn" style="--npc-c:${npc.color}" data-action="quiz-booster" ${(!npcQuizOk || answered || bs.left <= 0 || bs.active) ? 'disabled' : ''}>
        ${A.npcIcon(npc)} ${esc(npc.booster)} <b>(${bs.left}/2)</b>
      </button>
      <small class="muted">${bs.active ? `Đang bật: ${esc((activeNpcObj || npc).callout)}` : !npcQuizOk ? `⚔️ Chỉ dùng trong Đấu Boss — đổi Đồng minh ở <button class="plain" data-page="crew">Băng Hải Tặc</button>` : esc(npc.short)}</small>
    </div>`
      // Đã mở Băng Hải Tặc mà chưa trang bị Đồng minh → thanh nhắc mờ (không thì người dùng tưởng Booster bị lỗi). Thi thử: không hiện.
      : s.kind !== 'mock' && root.N3Crew && root.N3Crew.featureGates(Store.bundle).crew.unlocked ? `<div class="quiz-booster-bar is-empty">
      <span class="quiz-booster-btn" aria-hidden="true">${A.uiIcon('alliance')} Booster <b>(–/2)</b></span>
      <small class="muted">Chưa có Đồng minh — trang bị để dùng Booster</small>
      <button class="btn ghost small" data-page="crew">Chọn Đồng minh →</button>
    </div>` : '';
    const adminBar = root.N3AdminUI ? root.N3AdminUI.miniBarHTML('quiz') : '';
    const xrayOn = !!(Store.adminMode && root.N3AdminUI && root.N3AdminUI.flags.xray);
    const bonusExp = (s.combo || 0) + (s.aceExp || 0);
    return `<div class="narrow stack">
      <div class="row">${back}<span class="row" style="gap:8px"><strong>${A.richLabel(label)}</strong>${furiButton()}${flagButton(q, true)}</span></div>
      ${adminBar}
      <div class="panel"><div class="row"><strong>Câu ${index + 1}/${questions.length}</strong><span class="combo">${run >= 2 ? A.flame(run, { mode: 'combo' }) + ' Combo x' + run : 'Đúng liên tiếp: ' + run}</span>${timed ? `<strong>${A.uiIcon('timer')} <span id="clock">${timeLabel()}</span></strong>` : bonusExp > 0 ? `<span class="small muted">+${bonusExp} EXP thưởng</span>` : ''}</div>${progress(index + (answered ? 1 : 0), questions.length, 'Tiến độ bài làm')}</div>
      ${boosterBar}
      <section class="panel quiz-panel" aria-labelledby="quizPrompt">
        <div class="quiz-head"><span class="face">${face(A.ISLANDS[q.mondai].host, 2)}</span><p class="muted"><strong>Mondai ${q.mondai}</strong> · ${esc(info.task)}${q.years ? ` <span class="tag">${q.years.join(' · ')}</span>` : ''}</p></div>
        <h1 id="quizPrompt" class="prompt jp m${q.mondai}" lang="ja" tabindex="-1">${promptHTML(q, !!answered)}</h1>
        ${bs.shanksHint && !answered ? `<div class="quiz-shanks-hint">👑 Haki Bá Vương: ${esc(bs.shanksHint)}</div>` : ''}
        ${answered && s.kind !== 'mock' ? viHTML(q) : ''}
        <div class="answers ${q.mondai === 5 ? 'sentences' : ''}">
        ${q.choices.map((choice, i) => {
          const n = i + 1;
          const cut = !answered && bs.eliminated && bs.eliminated.includes(n);
          const style = answered ? (n === q.answer ? 'right' : n === answered.choice ? 'wrong' : '') : '';
          const xrayCls = xrayOn && !answered && n === q.answer ? ' admin-xray' : '';
          return `<button class="answer ${style}${cut ? ' quiz-choice-cut' : ''}${xrayCls}" data-action="answer" data-choice="${n}" ${(answered || cut) ? 'disabled' : ''}><span aria-hidden="true">${NUM[i]}</span><span class="sr">Phương án ${n}. </span><span class="jp" lang="ja">${choiceHTML(q, choice, !!answered)}</span>${style ? `<span aria-label="${style === 'right' ? 'Đáp án đúng' : 'Bạn chọn sai'}">${style === 'right' ? '✓' : '✕'}</span>` : ''}</button>`;
        }).join('')}</div>
        ${answered ? `<div class="feedback ${answered.correct ? 'right' : 'wrong'}"><span class="face">${face(companion(), level())}</span><div class="stack" style="gap:6px"><p><strong>${answered.skipped ? '🌊 Bỏ qua an toàn (giữ Combo)' : answered.correct ? `Chính xác!${answered.ace ? ` +${answered.ace} EXP (Hỏa Quyền)` : ''}` : 'Chưa chính xác'}</strong> <span class="muted small">${c.name}: “${esc(answered.say)}”</span></p>${explainHTML(q)}</div></div>` : ''}
        <div class="row quiz-actions"><small class="muted"><span class="kbd-hint">Phím tắt 1–4 · Enter sang câu · F đánh dấu · R furigana · </span>Tự lưu sau mỗi câu</small><div>
        ${timed && (!answered || index + 1 < questions.length) ? button('Nộp bài', 'submit') : ''}
        ${answered ? button(index + 1 === questions.length ? 'Xem kết quả' : 'Câu tiếp theo →', 'next', 'id="next"', 'primary') : ''}</div></div>
      </section></div>`;
  }

  /** 1 câu = 1 tiếng (xem N3FX.answerSound); chỉ rung khi sai thật, khiên đỡ thì không */
  function playFeedback({ correct, shielded, milestone, run }) {
    const FX = root.N3FX;
    if (!correct && !shielded && S().vibrate && navigator.vibrate) navigator.vibrate(80);
    if (!FX) return;
    const kind = FX.answerSound({ correct, shielded, milestone });
    if (kind === 'shield') FX.shieldBlock();
    else if (kind === 'ult') FX.bossUlt();
    else if (kind === 'ok') FX.ok(run);
    else FX.bad();
  }

  function recordAnswer(choice) {
    const s = ctx.session;
    if (!s || s.finished || s.answers[s.index]) return;
    if (s.timed && Date.now() >= deadlineOf(s)) { finish(true); return; }
    const q = s.questions[s.index], correct = Q.isCorrect(q, choice), c = crew();
    const bs = s.booster || (s.booster = { left: 2, active: null, eliminated: [], shanksHint: '', shanksRetry: false, shield: false, x2: false });

    // Shanks Haki Quan Sát: nếu lỡ sai → cho chọn lại 1 lần
    if (!correct && bs.shanksRetry) {
      bs.shanksRetry = false;
      if (!bs.eliminated.includes(choice)) bs.eliminated.push(choice);
      toast('👑 Haki Quan Sát: Sai rồi, bạn được chọn lại 1 lần!');
      if (root.N3FX) root.N3FX.shieldBlock();
      render();
      return;
    }

    const shielded = !correct && bs.shield;
    if (shielded) {
      bs.shield = false;
      toast('🐚 Hải Vương Khiên đã đỡ lỗi — giữ nguyên chuỗi Combo!');
    } else {
      s.run = correct ? s.run + 1 : 0;
    }
    s.best = Math.max(s.best, s.run);

    const actCrewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : companion();
    const actStage = root.N3CrewPage ? root.N3CrewPage.activeCrewStage() : 1;
    // Cân bằng EXP lần 2: EXP tính 1 lần khi nộp bài (20 + mốc Combo + Ace + nội tại), không cộng theo câu
    const combo = correct && !shielded ? root.N3Crew.comboMilestone(s.run) : 0;
    const ace = correct && bs.x2 ? root.N3Crew.ACE_QUIZ_EXP : 0;
    if (bs.x2) bs.x2 = false;
    s.combo = (s.combo || 0) + combo;
    s.aceExp = (s.aceExp || 0) + ace;

    s.answers[s.index] = { choice, correct, combo, ace, say: U.pick(correct ? c.ok : c.ng) };
    if (correct && root.N3Pomo) root.N3Pomo.growTree(4);
    if (combo) toast('⚡ Combo ×' + s.run + '! +' + combo + ' EXP khi nộp bài');
    P.recordAnswer(B(), dev(), q.id, choice, correct);
    P.addCrewUsedQ(B(), dev(), actCrewId, 1);
    // Câu sai: từ vựng liên quan tự vào rương flashcard để ôn
    if (!correct && q.vocab && ctx.db.vocab.has(q.vocab) && !B().srs[q.vocab]) B().srs[q.vocab] = SRS.newCard(Date.now() - 1);
    persistSession();
    playFeedback({ correct, shielded, milestone: combo > 0, run: s.run });
    if (root.N3CrewPage) root.N3CrewPage.checkFeatureUnlocks(false);
    render();
    if (correct && root.N3FX) root.N3FX.floatText(combo ? `⚡ Combo ×${s.run} · +${combo} EXP` : ace ? `+${ace} EXP` : s.run >= 3 ? `🔥 Combo ×${s.run}` : '✓', $('.answer.right'), 'good');
    announce((correct ? 'Chính xác. ' : 'Chưa chính xác. ') + 'Đáp án đúng: ' + q.choices[q.answer - 1]);
    const next = $('#next');
    if (next) next.focus({ preventScroll: true });
    // Điện thoại: phần giải thích thường nằm dưới màn hình → cuộn tới
    const fb = $('.feedback');
    if (fb && fb.getBoundingClientRect().bottom > root.innerHeight - 70) {
      const reduce = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      fb.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  /** Xong 1 mốc học (bài Lộ trình / test đủ câu / phiên Boss / Pomodoro) → hôm nay được tính vào chuỗi ngày */
  function markStudyDone(ev) { if (root.N3Notify.isValidStudyCompletion(ev)) addDaily('done', 1); }

  function finish(expired = false) {
    const s = ctx.session;
    clearInterval(timer);
    if (s.finished) return;
    s.finished = true;
    s.expired = expired;
    s.ms = s.timed ? Math.min(limitMs(), elapsed(s)) : elapsed(s);
    const { pct, correct, total } = Q.score(s.questions, s.answers);
    const stars = Q.starsFor(pct);
    const key = s.kind === 'set' ? s.setId : s.kind === 'mock' ? 'mock' : s.kind === 'random' ? `m${s.mondai}-ngau-nhien` : null;
    let prev = Infinity;
    if (key) {
      const before = P.best(B(), key);
      P.recordRun(B(), key, { id: s.id, t: Date.now(), score: correct, total, ms: s.ms });
      if (s.kind !== 'random') prev = Q.starsFor(before || 0);
      if (before == null && s.kind !== 'random') prev = -1;
    }
    s.newStars = stars > prev && stars > 0;
    const dt = P.dayTotals(B(), today());
    const fc = B().game.firstClear || (B().game.firstClear = { sets: {}, paths: [], mondais: [], wano: 0 });
    const actCrewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : companion();
    const actStage = root.N3CrewPage ? root.N3CrewPage.activeCrewStage() : 1;
    const repeatKey = s.kind === 'mock' ? 'rw' : 'rc', repeats = dt[repeatKey] || 0;   // Wano và đề thường đếm lượt làm lại riêng
    const size = E.sizeFactor(s.kind, total);
    let prevFcStars = 0;

    if (s.kind === 'set' || s.kind === 'mock') {
      const isWano = s.kind === 'mock';
      prevFcStars = isWano ? (fc.wano || 0) : (fc.sets[s.setId] || 0);
      const res = E.calcSetBerry({ prevStars: prevFcStars, pct, isWano, repeatCountToday: repeats, repeatBerryToday: dt.rb || 0 });
      s.loot = res.berry;
      if (res.isFirstClear) {
        if (isWano) fc.wano = res.newStars;
        else if (s.setId) fc.sets[s.setId] = res.newStars;
      } else if (res.berry > 0) {
        addDaily('rb', res.berry);
        addDaily(repeatKey, 1);
      }
    } else if (root.N3PathPage && root.N3PathPage.owns(s)) {
      const pathRes = root.N3PathPage.onFinish(s, { pct, correct, total, stars }) || {};
      Object.assign(s, pathRes);
      const isFirst = !!(s.pathKey && !fc.paths.includes(s.pathKey));
      const pb = E.calcPathBerry({ firstClear: isFirst, pct, repeatBerryToday: dt.rb || 0 });
      s.loot = pb.berry;
      if (pb.isFirstClear && s.pathKey) fc.paths.push(s.pathKey);
      else if (pb.berry > 0) addDaily('rb', pb.berry);
    } else {
      s.loot = E.calcReviewBerry({ stars, size, repeatBerryToday: dt.rb || 0 });
      if (s.loot > 0) addDaily('rb', s.loot);
    }

    const feature = root.N3Crew ? root.N3Crew.featureOf(s) : '';
    // Nội tại Berry (Usopp: ôn câu sai): phần cộng thêm tính vào trần Berry lặp lại 250/ngày
    if (s.loot > 0 && root.N3Crew) {
      const bonus = E.clampBerryBonus(root.N3Crew.applyPassive(actCrewId, actStage, 'berry', s.loot, { feature }) - s.loot, P.dayTotals(B(), today()).rb || 0);
      if (bonus > 0) { s.loot += bonus; s.lootBonus = bonus; addDaily('rb', bonus); }
    }
    // EXP cả bài: 20 (dưới 60% → 10; bài ôn dưới 10 câu → theo số câu) + mốc Combo + Ace + nội tại đúng tính năng; nộp non → 0 EXP
    if (root.N3Crew) {
      const ex = root.N3Crew.calcSessionExp({ answered: s.answers.filter(Boolean).length, total: s.questions.length, pct, size, comboBonus: s.combo, aceBonus: s.aceExp, crewId: actCrewId, stage: actStage, feature });
      s.exp = ex.total; s.expBreak = ex;
      if (ex.total > 0) gainExp(ex.total);
    }
    markStudyDone({ kind: root.N3PathPage && root.N3PathPage.owns(s) ? 'path' : 'quiz', completed: true, incomplete: !!(s.expBreak && s.expBreak.incomplete) });
    if (s.loot > 0) addDaily('berry', s.loot);
    if (stars === 3 && s.newStars) { addDaily('fert', 1); s.fertBonus = 1; }

    // Roll rớt Item Level Up (trần 2 mảnh/ngày từ bài thường)
    const dropSrc = root.N3PathPage && root.N3PathPage.owns(s) ? 'path' : 'set';
    const drop = E.rollItemDrop({ source: dropSrc, prevStars: prevFcStars, pct, activeCrewId: actCrewId, dailyDrops: dt.idrop || 0, repeatCountToday: repeats });
    if (drop.dropped && drop.crewId && root.N3Crew) {
      const got = root.N3Crew.itemOrBerry(B(), drop.crewId), dc = root.N3Crew.crewById(drop.crewId), itemName = dc ? dc.itemName : drop.crewId;
      addDaily('idrop', 1);
      if (got.items) {
        P.addCrewItem(B(), dev(), drop.crewId, got.items);
        s.itemDrop = drop.crewId;
        toast(`🧩 Rớt nguyên liệu tiến hóa: ${itemName}!`);
      } else {
        addDaily('berry', got.berry);
        s.itemBerry = got.berry;
        toast(`🧩 ${itemName} đổi thành +${got.berry} berry (nhân vật đã tối đa)`);
      }
    }

    persistSession();
    Store.flush();
    if (root.N3CrewPage) root.N3CrewPage.checkFeatureUnlocks(false);
    if (root.N3BossPage) root.N3BossPage.syncAfterStudy(s.exp);
    if (root.N3NotifyClient) {
      const isPath = !!(root.N3PathPage && root.N3PathPage.owns(s));
      const incomplete = !!(s.expBreak && s.expBreak.incomplete);
      root.N3NotifyClient.recordStudyMilestone({ kind: isPath ? 'path' : 'quiz', completed: true, incomplete });
    }
    if (root.N3WidgetClient) root.N3WidgetClient.checkMilestonePrompt();
    if (root.N3FX) {
      if (stars === 3 || s.newStars) { root.N3FX.win(); root.N3FX.confetti(36); }
      else if (stars >= 1) root.N3FX.ok(2);
    }
    if (ctx.page === 'quiz') navigate('results');
  }

  function nextSetOf(set) {
    const list = [...ctx.db.mondai[set.mondai].sets, ...ctx.db.mondai[set.mondai].predict];
    const i = list.findIndex(x => x.id === set.id);
    return list[i + 1] || null;
  }

  /** Kết quả bài: lưu từ của các câu sai vào album (bản 2.4.1) */
  function wrongAlbumButton(s, review) {
    const ids = [...new Set(review.map(([q]) => q.vocab).filter(id => id && ctx.db.vocab.has(id)))];
    if (!ids.length || !root.N3AlbumPicker) return '';
    return root.N3AlbumPicker.listButton(`${A.uiIcon('album')} Lưu ${ids.length} từ sai vào album`, ids, 'Từ sai · ' + s.label);
  }
  /** "20 hoàn thành + 3 Combo + 2 Zoro = 25 EXP" */
  function expBreakHTML(s) {
    const x = s.expBreak;
    if (!x || !x.total) return '';
    const cr = root.N3Crew && root.N3CrewPage ? root.N3Crew.crewById(root.N3CrewPage.activeCrewId()) : null;
    const parts = [`${x.base} hoàn thành`];
    const why = [];
    if (x.short) why.push(`Bài ngắn ${s.questions.length} câu: thưởng tính theo số câu, đủ ${root.N3Economy.FULL_SIZE} câu là trọn thưởng`);
    if (x.low) why.push(`Dưới ${root.N3Crew.LOW_SCORE_PCT}%: nửa EXP hoàn thành`);
    if (x.combo) parts.push(`${x.combo} Combo`);
    if (x.ace) parts.push(`${x.ace} Hỏa Quyền`);
    if (x.passive) parts.push(`${x.passive} ${cr ? esc(cr.name) : 'nội tại'}`);
    return `<p class="small exp-break">EXP: ${parts.join(' + ')} = <b>${x.total}</b>${s.lootBonus && cr ? ` · Berry +${s.lootBonus} (${esc(cr.name)})` : ''}</p>${why.length ? `<p class="small muted">${why.join(' · ')}</p>` : ''}`;
  }
  function results() {
    const s = ctx.session;
    const { questions, answers, best, expired, host } = s;
    const { correct, pct, answered } = Q.score(questions, answers), stars = Q.starsFor(pct);
    const review = questions.map((q, i) => [q, i]).filter(([, i]) => !(answers[i] && answers[i].correct));
    const msg = stars === 3 ? 'Phá đảo hoàn hảo! Kho báu là của bạn~' : stars === 2 ? 'Tuyệt lắm! Chỉ còn chút nữa là 3 sao.' : stars === 1 ? 'Cập bến thành công! Ôn câu sai rồi quay lại nhé.' : 'Bão to quá… ôn lại câu sai rồi ra khơi lần nữa!';
    const set = s.setId && ctx.db.sets.get(s.setId), next = set && nextSetOf(set);
    return `<div class="narrow stack">
      <div class="panel result-hero"><span class="face">${face(stars ? host : companion(), level())}</span>
        <p class="muted">${expired ? 'Đã hết giờ. Bài được nộp tự động.' : A.richLabel(s.label)}</p>
        ${starHTML(stars)}<h1>${correct}/${questions.length} câu đúng</h1>
        <p>${msg}</p>
        <div class="loot">${s.exp > 0 ? `<span class="chip lv">+${s.exp} EXP</span>` : ''}${s.loot > 0 ? `<span class="chip berry">${A.uiIcon('berry-coin')} +${s.loot} berry</span>` : ''}${s.newStars ? '<span class="chip">⭐ Kỷ lục mới</span>' : ''}${s.fertBonus ? `<span class="chip">${A.uiIcon('watercan')} +1 phân bón</span>` : ''}${s.itemDrop && root.N3Crew ? `<span class="chip"><img src="${esc(root.N3Crew.itemImage(s.itemDrop))}" alt="" class="gomu-ic" decoding="async"> +1 ${esc(root.N3Crew.crewById(s.itemDrop).itemName)}</span>` : ''}${s.itemBerry ? `<span class="chip berry">🧩 Mảnh thừa đổi thành +${s.itemBerry} berry</span>` : ''}</div>
        ${s.expBreak && s.expBreak.incomplete ? `<p class="small muted">😢 Tiếc quá, bạn nộp bài khi mới trả lời ${answered}/${questions.length} câu nên ván này chưa được cộng EXP nè… Lần sau cố làm trọn bài để nhận kho báu EXP nhé!</p>` : expBreakHTML(s)}
        <p class="small muted">${pct}% chính xác · Combo dài nhất: ${best} · Chưa trả lời: ${questions.length - answered} · ${fmtMin(s.ms || 0)}${s.setId && setBest(s.setId) != null ? ' · Cao nhất của đề: ' + setBest(s.setId) + '%' : ''}</p>
      </div>
      ${review.length ? `<div class="panel"><div class="row review-head"><h3>📌 Câu cần ôn (từ liên quan đã vào rương flashcard)</h3>${wrongAlbumButton(s, review)}</div><ol class="list review-list">${review.map(([q, i]) => `<li>
        <p><span class="tag">Mondai ${q.mondai}</span> <span class="jp" lang="ja">${promptHTML(q, true)}</span> · <span class="muted">${answers[i] ? 'Bạn chọn ' + NUM[answers[i].choice - 1] : 'Chưa trả lời'}</span></p>
        ${viHTML(q)}${explainHTML(q)}</li>`).join('')}</ol></div>` : ''}
      ${root.N3PathPage && root.N3PathPage.owns(s) ? root.N3PathPage.resultRow(s, review.length) : `<div class="row">${button(A.navIcon('hai-do') + ' Về hải đồ', 'home')}${s.mondai ? button(`<img src="${A.ISLANDS[s.mondai].img}" alt="" class="gomu-ic" aria-hidden="true"> Về đảo`, 'island', `data-mode="${s.mondai}"`) : ''}${review.length ? button('🔁 Làm lại ' + review.length + ' câu sai', 'retry', '', 'primary') : next ? button('<img src="img/sunny-boat.webp" alt="" class="gomu-ic" aria-hidden="true"> ' + esc(next.title), 'set', `data-id="${esc(next.id)}"`, 'primary') : ''}</div>`}</div>`;
  }

  // ---------------------------------------------------------------------------
  // Hỏi "Làm tiếp?" khi mở lại trang
  // ---------------------------------------------------------------------------
  function offerResume() {
    if (root.N3Onboard && root.N3Onboard.isOpen()) return;
    const saved = B().session;
    if (!saved || saved.done || (ctx.session && ctx.session.id === saved.id)) return;
    const qs = (saved.qids || []).map(id => ctx.db.questions.get(id));
    if (!qs.length || qs.some(q => !q)) return;
    const done = (saved.answers || []).filter(Boolean).length;
    const dlg = $('#resumeDialog');
    $('#resumeText').innerHTML = `<b>${A.richLabel(saved.label)}</b><br>Đã làm ${done}/${qs.length} câu · ${fmtMin(saved.elapsedMs || 0)}${saved.timed ? ` · còn ${fmtMin(Math.max(0, limitMs() - (saved.elapsedMs || 0)))}` : ''}<br><small class="muted">Lưu lúc ${new Date(saved.savedAt).toLocaleString('vi-VN')}</small>`;
    $('#resumeFace').innerHTML = face(saved.host && A.CREW[saved.host] ? saved.host : companion(), 2);
    if (!dlg.open) dlg.showModal();
  }

  // ---------------------------------------------------------------------------
  // Phát âm (Web Speech API) — dùng giọng đã chọn trong Cài đặt nếu có
  // ---------------------------------------------------------------------------
  const allVoices = () => ('speechSynthesis' in root ? speechSynthesis.getVoices() : []);
  const jaVoices = () => allVoices().filter(root.N3Voice.isJapanese);
  function speak(text) {
    if (!text) return;
    if (!('speechSynthesis' in root)) { announce('Trình duyệt chưa hỗ trợ phát âm.'); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const voice = root.N3Voice.pick(allVoices(), S().voice);   // ưu tiên giọng nữ tiếng Nhật
    if (voice) u.voice = voice;
    u.onerror = e => { if (e.error !== 'canceled' && e.error !== 'interrupted') announce('Không phát được âm tiếng Nhật.'); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  if ('speechSynthesis' in root) speechSynthesis.addEventListener('voiceschanged', () => { if (ctx.page === 'settings') render(); });

  // ---------------------------------------------------------------------------
  // Điều hướng & vẽ (Flashcard/Từ điển ở pages/flash-dict.js, Nhật ký/Cài đặt ở pages/stats-settings.js)
  // ---------------------------------------------------------------------------
  Object.assign(ctx.pages, { home, practice, island, quiz, results });
  // Địa chỉ của Đảo / Làm bài / Kết quả (core/router.js gọi set khi Back, Forward, tải lại)
  Object.assign(ctx.routes, {
    island: { get: () => [ctx.param], set: ([m]) => (/^[1-5]$/.test(m) ? { param: Number(m) } : { page: 'home' }) },
    quiz: {
      get: () => [],
      set: () => {
        const s = ctx.session, saved = B().session;
        if (s) return { page: s.finished ? 'results' : 'quiz' };
        // Tải lại giữa bài: mở lại đúng bài đã lưu (chưa đăng nhập thì để cổng đăng nhập xong mới hỏi "Làm tiếp?")
        const allowed = !root.N3Cloud || !root.N3Cloud.configured() || Store.local.signedIn;
        if (allowed && saved && !saved.done && restoreSession(saved)) return { page: 'quiz' };
        return { page: 'practice' };
      }
    },
    results: { get: () => [], set: () => ({ page: ctx.session && ctx.session.finished ? 'results' : 'practice' }) }
  });

  function setTheme() {
    document.documentElement.dataset.theme = S().dark ? 'dark' : 'light';
    document.body.classList.toggle('no-furi', !S().furigana);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = S().dark ? '#091124' : '#FAF6EE';
  }
  function render() {
    setTheme();
    hud();
    if (!ctx.db) return;
    if (ctx.page === 'results' && !ctx.session) ctx.page = 'practice';
    if (ctx.page === 'island' && !ctx.db.mondai[ctx.param]) ctx.page = 'practice';
    // Giữ chữ đang gõ trong ô tìm kiếm khi vẽ lại
    app.innerHTML = ctx.pages[ctx.page]();
    let active = ctx.page;
    if (['quiz', 'results', 'island'].includes(ctx.page)) active = ctx.session && root.N3PathPage && root.N3PathPage.owns(ctx.session) ? 'path' : 'practice';
    if (ctx.page === 'kanji' && root.N3Kanji && root.N3Kanji.navFor()) active = 'path';
    document.querySelectorAll('nav [data-page]').forEach(b => {
      if (b.dataset.page === active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const more = $('#navMore');
    if (more) more.classList.toggle('on', !!document.querySelector('#moreMenu [aria-current]'));
    if (ctx.page === 'dict' && root.N3App._dictRender) root.N3App._dictRender();
    if (ctx.page === 'flash' && root.N3App._flashRender) root.N3App._flashRender();   // màn chọn từ của album (bản 2.4)
    document.body.dataset.page = ctx.page;
    if (root.N3Pomo) root.N3Pomo.paint();
    if (root.N3CrewPage) root.N3CrewPage.syncNavGates();
    if (root.N3BossPage) root.N3BossPage.refreshFab();
    if (root.N3Router) root.N3Router.sync();
  }
  function closeMenus() { toggleMore(false); toggleHudMenu(false); }
  function navigate(next, param) {
    if (!ctx.pages[next]) return;
    if (root.N3CrewPage && !root.N3CrewPage.guardPage(next)) return;
    if (root.N3BossPage && root.N3BossPage.guardLeave && !root.N3BossPage.guardLeave(next, param)) return; // đang đánh Boss → hỏi trước
    show(next, param);
  }
  /** Chuyển màn, không hỏi / không kiểm tra khoá (navigate và router đã kiểm tra trước) */
  function show(next, param) {
    closeMenus();
    if ($('#leaveDialog').open) $('#leaveDialog').close();   // hết giờ thi thử trong lúc đang hỏi "Thoát bài?"
    if (next !== 'crew' && root.N3CrewPage) root.N3CrewPage.closeFreeNpcModal();
    studyTick();
    commitStudy();
    ctx.page = next;
    if (param !== undefined) ctx.param = param;
    render();
    if ((next === 'boss' || next === 'rank') && root.N3BossPage) root.N3BossPage.loadTabData(next);
    root.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  /** Tiến trình vừa được thay từ bên ngoài (đám mây / thiết bị khác): vẽ lại, không phá câu đang làm */
  function onExternalChange() {
    if (!ctx.db) return;
    const saved = B().session;
    if (ctx.session && !ctx.session.finished && saved && saved.id === ctx.session.id && saved.done) {
      // Phiên này đã xong / bị bỏ ở thiết bị khác
      ctx.session = null;
      if (ctx.page === 'quiz') ctx.page = 'practice';
    }
    if (ctx.page === 'dict' || ctx.page === 'quiz') { hud(); return; }
    if (root.N3Router) root.N3Router.replaceNext();
    render();
    if (!ctx.session) offerResume();
  }

  // ---------------------------------------------------------------------------
  // Sự kiện
  // ---------------------------------------------------------------------------
  Object.assign(ctx.handlers, {
    island: el => navigate('island', Number(el.dataset.mode)),
    'setup-again': () => { if (root.N3Onboard) root.N3Onboard.showWizard(); },
    set: el => startSet(el.dataset.id),
    random: el => startRandom(Number(el.dataset.mode)),
    mock: () => startMock(),
    resume: () => navigate('quiz'),
    practice: () => navigate('practice'),
    home: () => navigate('home'),
    stats: () => navigate('stats'),
    dict: () => navigate('dict'),
    'flash-go': () => navigate('flash'),
    answer: el => recordAnswer(Number(el.dataset.choice)),
    next: () => {
      const s = ctx.session;
      if (s.timed && Date.now() >= deadlineOf(s)) { finish(true); return; }
      if (s.index + 1 === s.questions.length) { finish(); return; }
      s.index++;
      if (s.booster) { s.booster.active = null; s.booster.eliminated = []; s.booster.shanksHint = ''; s.booster.shanksRetry = false; s.booster.shield = false; s.booster.x2 = false; }
      persistSession();
      render();
      const p = $('#quizPrompt');
      if (p) p.focus();
    },
    'quiz-booster': () => {
      const s = ctx.session;
      if (!s || s.finished || s.kind === 'mock' || s.answers[s.index]) return;
      const npcId = root.N3CrewPage ? root.N3CrewPage.activeNpcId() : '';
      const npc = npcId && root.N3Crew ? root.N3Crew.npcById(npcId) : null;
      if (!npc || !root.N3Crew.npcWorksIn(npc.id, 'quiz')) return;
      const bs = s.booster || (s.booster = { left: 2, active: null, eliminated: [], shanksHint: '', shanksRetry: false, shield: false, x2: false });
      const infBooster = !!(Store.adminMode && root.N3AdminUI && root.N3AdminUI.flags.infBooster);
      if ((!infBooster && bs.left <= 0) || bs.active) return;
      const q = s.questions[s.index];
      if (!infBooster) bs.left--;
      bs.active = npc.id;
      if (root.N3FX) root.N3FX.booster(npc.id);
      if (npc.id === 'law') {
        bs.eliminated = root.N3Crew.lawEliminate(q.answer);
        toast('💠 ROOM! Đã cắt bỏ 2 đáp án sai!');
      } else if (npc.id === 'ace') {
        bs.x2 = true;
        toast('🔥 Hỏa Quyền! Trả lời đúng câu này được +' + root.N3Crew.ACE_QUIZ_EXP + ' EXP khi nộp bài!');
      } else if (npc.id === 'shirahoshi') {
        bs.shield = true;
        toast('🐚 Hải Vương Khiên! Lỡ sai vẫn giữ nguyên Combo!');
      } else if (npc.id === 'shanks') {
        const v = q.vocab && ctx.db.vocab.get(q.vocab);
        bs.eliminated = root.N3Crew.shanksEliminate(q.answer);
        bs.shanksHint = root.N3Crew.shanksHint(v, q);
        bs.shanksRetry = false;
        toast('👑 Haki Bá Vương! Đã cắt 1 đáp án sai & hé lộ nghĩa tiếng Việt!');
      } else if (npc.id === 'jinbei') {
        s.answers[s.index] = { choice: 0, correct: true, skipped: true, gain: 0, say: 'Hải lưu đổi hướng — qua câu an toàn!' };
        toast('🌊 Hải Lưu Đổi Hướng! Đã bỏ qua an toàn, giữ nguyên Combo!');
      }
      persistSession();
      render();
    },
    submit: () => finish(),
    retry: () => {
      const s = ctx.session;
      startRetry(s.questions.filter((_, i) => !(s.answers[i] && s.answers[i].correct)), '🔁 Làm lại câu sai');
    },
    'review-wrong': () => {
      const list = reviewLists().wrong.slice(0, REVIEW_SIZE);
      if (list.length) startSession({ kind: 'review', mondai: null, questions: list, host: companion(), label: '👾 Ôn câu sai' });
    },
    'review-flag': () => {
      const list = Q.pickRandom(reviewLists().flagged, REVIEW_SIZE);
      if (list.length) startSession({ kind: 'review', mondai: null, questions: list, host: companion(), label: '🔖 Ôn câu đã đánh dấu' });
    },
    furigana: el => {
      P.setSetting(B(), 'furigana', !S().furigana);
      changed();
      setTheme();
      el.setAttribute('aria-pressed', String(S().furigana));
      el.title = S().furigana ? 'Ẩn furigana' : 'Hiện furigana';
      toast(S().furigana ? 'ふ Đã bật furigana' : 'Đã tắt furigana');
    },
    flag: el => {
      const id = el.dataset.id, on = !P.qStats(B(), id).flag;
      P.setFlag(B(), id, on);
      changed();
      el.setAttribute('aria-pressed', String(on));
      el.title = on ? 'Bỏ đánh dấu' : 'Đánh dấu để ôn lại';
      el.innerHTML = flagIcon(on) + (el.classList.contains('flag-btn') ? '' : on ? ' Đã đánh dấu' : ' Đánh dấu');
      toast(on ? '🔖 Đã đánh dấu câu này' : 'Đã bỏ đánh dấu');
    },
    'resume-yes': () => {
      $('#resumeDialog').close();
      if (restoreSession(B().session)) { navigate('quiz'); toast('▶ Làm tiếp từ câu ' + (ctx.session.index + 1)); }
    },
    'resume-no': () => { $('#resumeDialog').close(); dropSession(); toast('Đã bỏ phiên làm dở'); render(); },
    say: el => speak(el.dataset.say),
    strokes: el => root.N3Strokes.open(el.dataset.word, { tab: el.dataset.tab }),
    'stroke-close': () => root.N3Strokes.close(),
    'stroke-replay': () => root.N3Strokes.replay()
  });

  document.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) {
      if (event.target.id === 'strokeDialog' && !root.N3Strokes.busy()) root.N3Strokes.close();
      return;
    }
    if (el.id === 'navMore') { if (root.N3FX) root.N3FX.tap(); toggleHudMenu(false); toggleMore(); return; }
    if (el.id === 'hudPill') { if (root.N3FX) root.N3FX.tap(); toggleHudMenu(); return; }
    if (el.closest('#moreMenu')) toggleMore(false);
    if (el.closest('#hudMenu') && el.dataset.page) toggleHudMenu(false);
    const act = el.dataset.action;
    if (root.N3FX && !['answer', 'flip', 'review', 'cram-mark', 'path-flip', 'path-mem', 'kt-pick', 'say', 'admin-tap'].includes(act)) root.N3FX.tap();
    if (el.id === 'theme') { P.setSetting(B(), 'dark', !S().dark); changed(); render(); }
    else if (el.dataset.page) navigate(el.dataset.page);
    else if (ctx.handlers[act]) ctx.handlers[act](el);
  });
  /** Menu "☰ Thêm" ở thanh điều hướng (bản 2.2): chứa Từ điển, Pomodoro & Vườn, Nhật ký, Cài đặt khi màn hẹp */
  function toggleMore(open) {
    const btn = $('#navMore'), menu = $('#moreMenu');
    if (!btn || !menu) return;
    const on = open === undefined ? menu.hidden : open;
    menu.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    if (on) { const first = menu.querySelector('button'); if (first) first.focus(); }
  }
  document.addEventListener('pointerdown', event => {
    const menu = $('#moreMenu');
    if (menu && !menu.hidden && !event.target.closest('#moreMenu,#navMore')) toggleMore(false);
    const hMenu = $('#hudMenu');
    if (hMenu && !hMenu.hidden && !event.target.closest('#hudMenu,#hudPill')) toggleHudMenu(false);
  });
  document.addEventListener('keydown', event => {
    const menu = $('#moreMenu');
    if (event.key === 'Escape' && menu && !menu.hidden) { toggleMore(false); $('#navMore').focus(); }
    const hMenu = $('#hudMenu');
    if (event.key === 'Escape' && hMenu && !hMenu.hidden) { toggleHudMenu(false); const p = $('#hudPill'); if (p) p.focus(); }
  });
  document.addEventListener('change', event => {
    const el = event.target;
    const key = el.dataset.setting;
    if (!key) return;
    if (key === 'voice') P.setSetting(B(), 'voice', el.value);
    else if (['examMonth', 'examYear', 'dailyMin', 'pathPerDay'].includes(key)) {
      // Mục tiêu học (bản 2.0): giá trị số; vẽ lại để cập nhật "còn N ngày", gợi ý nhịp
      P.setSetting(B(), key, Number(el.value));
      changed();
      render();
      const again = document.querySelector(`[data-setting="${key}"]`);
      if (again) again.focus();
      return;
    }
    else P.setSetting(B(), key, el.checked);
    changed();
    setTheme();
    hud();
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if ($('#strokeDialog').open || $('#resumeDialog').open || $('#leaveDialog').open || event.target.matches('input,select,textarea,[contenteditable],a')) return;
    const s = ctx.session;
    if (ctx.page === 'quiz' && s && !s.finished) {
      const key = event.key.toLowerCase();
      if (key === 'r') { event.preventDefault(); const b = $('.furi-btn'); if (b) ctx.handlers.furigana(b); return; }
      if (key === 'f') { event.preventDefault(); const b = $('.flag-btn'); if (b) ctx.handlers.flag(b); return; }
      if (!s.answers[s.index]) {
        const map = { 1: 1, 2: 2, 3: 3, 4: 4, a: 1, b: 2, c: 3, d: 4 };
        if (Object.prototype.hasOwnProperty.call(map, key)) { event.preventDefault(); recordAnswer(map[key]); }
      } else if (key === 'enter' && event.target.id !== 'next' && !event.target.closest('button')) { event.preventDefault(); ctx.handlers.next(); }
    }
  });
  // Lưu thời gian làm bài khi rời trang (đồng hồ tạm dừng khi trang đóng)
  const saveClock = () => { studyTick(); commitStudy(); if (ctx.session && !ctx.session.finished) persistSession(); Store.flush(); };
  root.addEventListener('pagehide', saveClock);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveClock(); });
  Store.subscribe(source => { if (source === 'external') onExternalChange(); });

  // Parallax 2 tầng có chiều sâu cho nền hải trình toàn màn hình (chỉ chạy trên màn > 1240px và tôn trọng prefers-reduced-motion)
  (function initBgParallax() {
    if (typeof document === 'undefined' || !root.addEventListener) return;
    const docEl = document.documentElement;
    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let rafId = 0;
    const update = () => {
      rafId = 0;
      if (root.innerWidth <= 1240 || (reduceMq && reduceMq.matches)) {
        docEl.style.removeProperty('--bg-py-wave');
        docEl.style.removeProperty('--bg-py-detail');
        return;
      }
      const dark = docEl.dataset.theme === 'dark';
      const y = root.scrollY || 0;
      const pyWave = -((y * 0.20) % (dark ? 440 : 420));
      const pyDetail = -((y * 0.32) % (dark ? 560 : 520));
      docEl.style.setProperty('--bg-py-wave', pyWave.toFixed(1) + 'px');
      docEl.style.setProperty('--bg-py-detail', pyDetail.toFixed(1) + 'px');
    };
    const schedule = () => { if (!rafId) rafId = root.requestAnimationFrame(update); };
    root.addEventListener('scroll', schedule, { passive: true });
    root.addEventListener('resize', schedule, { passive: true });
    if (reduceMq && reduceMq.addEventListener) reduceMq.addEventListener('change', schedule);
  })();

  async function start() {
    Store.init();
    setTheme();
    hud();
    try {
      ctx.db = await root.N3Data.load();
    } catch (err) {
      app.innerHTML = `<div class="panel narrow"><h2>Không tải được dữ liệu đề</h2><p class="muted">${esc(err.message)}</p><p class="small muted">Hãy mở trang qua máy chủ web (ví dụ <code>npm start</code>), không mở trực tiếp file.</p></div>`;
      return;
    }
    if (root.N3AdminUI) root.N3AdminUI.init();
    if (root.N3CrewPage) root.N3CrewPage.checkFeatureUnlocks(true);
    if (root.N3Router) root.N3Router.start();
    render();
    if ((ctx.page === 'boss' || ctx.page === 'rank') && root.N3BossPage) root.N3BossPage.loadTabData(ctx.page);
    if (Store.imported.length) toast('📦 Đã chuyển tiến độ từ bản cũ sang');
    // Bản 2.0: đăng nhập bắt buộc → thiết lập mục tiêu → (nếu có) hỏi "Làm tiếp?"
    if (root.N3Onboard) root.N3Onboard.start(offerResume); else offerResume();
    if (root.N3Cloud) root.N3Cloud.init();
  }

  root.N3App = Object.assign(ctx, {
    start, render, navigate, show, closeMenus, toast, announce, gainExp, addDaily, markStudyDone, level, crew, companion, face, button, progress, title, starHTML,
    finish, recordAnswer, startSession, speak, totals, persistSession, offerResume, changed,
    _: {
      hud, dueIds, wordOf, wordSrc, wordRuby, synonymHTML, ruby, kanaOf, hasKanji, jp, SRS_BADGE, DICT_LIMIT, flashFront, flashBack, flashCardHTML, flipCardDOM,
      metrics, accuracy, islandStars, promptHTML, choiceHTML, correctHTML, viHTML, todaySec, jaVoices, viCount, showVi, startRetry,
      clearTimer: () => clearInterval(timer),
      autoWinQuiz: () => {
        const s = ctx.session;
        if (!s || s.finished) return;
        for (let i = 0; i < s.questions.length; i++) {
          if (!s.answers[i]) {
            const q = s.questions[i];
            s.answers[i] = { choice: q.answer, correct: true, say: '⚡ Super Saiyan Auto-Win!' };
            s.run++; s.best = Math.max(s.best, s.run); s.combo = (s.combo || 0) + root.N3Crew.comboMilestone(s.run);
            P.recordAnswer(B(), dev(), q.id, q.answer, true);
          }
        }
        s.index = s.questions.length - 1;
        finish(false);
        toast('⚡ Super Saiyan Auto-Win: Hoàn thành 100%!');
      },
      resetQuizBooster: () => {
        const s = ctx.session;
        if (!s || s.finished) return;
        const bs = s.booster || (s.booster = { left: 2, active: null, eliminated: [], shanksHint: '', shanksRetry: false, shield: false, x2: false });
        bs.active = null; bs.eliminated = []; bs.shanksHint = ''; bs.shanksRetry = false; bs.shield = false; bs.x2 = false;
        if (s.answers[s.index]) s.answers[s.index] = null;
        persistSession();
        render();
        toast('↺ Đã reset câu & hiệu ứng Booster!');
      },
      testQuizBooster: npcId => {
        const s = ctx.session;
        if (!s || s.finished) return;
        if (s.kind === 'mock') { toast('⚠️ Thi thử Wano không dùng Booster Đồng minh.'); return; }
        const npc = npcId && root.N3Crew ? root.N3Crew.npcById(npcId) : null;
        if (!npc || !root.N3Crew.npcWorksIn(npc.id, 'quiz')) return;
        const bs = s.booster || (s.booster = { left: 2, active: null, eliminated: [], shanksHint: '', shanksRetry: false, shield: false, x2: false });
        // Tự động xóa sạch hiệu ứng booster & câu trả lời cũ trên câu này để test liên tiếp (không trừ lượt)
        bs.active = npc.id; bs.eliminated = []; bs.shanksHint = ''; bs.shanksRetry = false; bs.shield = false; bs.x2 = false;
        if (s.answers[s.index]) s.answers[s.index] = null;
        const q = s.questions[s.index];
        if (!q) return;
        if (root.N3FX) root.N3FX.booster(npc.id);
        if (npc.id === 'law') {
          bs.eliminated = root.N3Crew.lawEliminate(q.answer);
          toast('🧪 Test Law (ROOM): Đã cắt 2 đáp án sai (không trừ lượt)');
        } else if (npc.id === 'ace') {
          bs.x2 = true;
          toast('🧪 Test Ace (Hỏa Quyền): Đúng câu này được +' + root.N3Crew.ACE_QUIZ_EXP + ' EXP khi nộp bài!');
        } else if (npc.id === 'shirahoshi') {
          bs.shield = true;
          toast('🧪 Test Shirahoshi (Khiên): Thử chọn sai để xem giữ nguyên Combo!');
        } else if (npc.id === 'shanks') {
          const v = q.vocab && ctx.db.vocab.get(q.vocab);
          bs.eliminated = root.N3Crew.shanksEliminate(q.answer);
          bs.shanksHint = root.N3Crew.shanksHint(v, q);
          toast('🧪 Test Shanks (Haki Bá Vương): Đã cắt 1 đáp án sai & hé lộ nghĩa Việt!');
        } else if (npc.id === 'jinbei') {
          s.answers[s.index] = { choice: 0, correct: true, skipped: true, gain: 0, say: 'Hải lưu đổi hướng — qua câu an toàn!' };
          toast('🧪 Test Jinbei (Hải Lưu): Đã bỏ qua an toàn — bấm ↺ Reset hoặc NPC khác để thử lại!');
        }
        persistSession();
        render();
      }
    },
    _study: { commit: commitStudy, tick: studyTick, state: study, studying }
  });
})(typeof window !== 'undefined' ? window : globalThis);
