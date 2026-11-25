/**
 * Ứng dụng chính: Hải đồ, Luyện tập, Đảo (chọn đề), Làm bài, Kết quả, Flashcard, Từ điển, Nhật ký, Cài đặt.
 * Luyện Kanji (tự viết + mini game) ở kanji.js, Pomodoro & Vườn ở pomo.js, đồng bộ Firebase ở cloud.js. Giao diện / lời thoại giữ theo bản mẫu Chiikawa.
 * Tiến trình nằm trong N3Store.bundle (lib/progress.js); mọi chữ lấy từ dữ liệu đều đi qua esc().
 */
(function (root) {
  'use strict';

  const U = root.N3Util, Q = root.N3Quiz, SRS = root.N3SRS, A = root.N3Art, P = root.N3Progress, Store = root.N3Store;
  const { esc } = U;
  const $ = selector => document.querySelector(selector);
  const app = $('#app');

  const LEVEL_EXP = 100;
  const SRS_BADGE = ['🌰 Mới', '🌱 1 ngày', '🌿 3 ngày', '🌸 7 ngày', '🌳 14 ngày', '👑 30 ngày'];
  const NUM = '①②③④';
  const DICT_LIMIT = 30;

  const ctx = {
    db: null,
    page: 'home', param: null,
    session: null,
    flashId: null, flipped: false, query: '', dictMondai: 0,
    pages: {}, handlers: {}
  };
  let toastTimer = null, timer = null, audio = null, resetArmed = 0, swipe = null, skipClickUntil = 0;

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
  const level = () => Math.floor(totals().exp / LEVEL_EXP) + 1;
  const companion = () => (A.CREW[B().game.companion[0]] ? B().game.companion[0] : 'chiikawa');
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
    if (level() > before) { toast('🎉 Lên cấp ' + level() + '! ' + crew().name + ' mạnh hơn rồi'); announce('Lên cấp ' + level()); }
  }

  // ---------------------------------------------------------------------------
  // Số liệu suy ra từ bundle
  // ---------------------------------------------------------------------------
  const streakDays = () => U.streak(P.activeDays(B()));
  const todayCount = () => P.activity(B(), today());
  const dueIds = () => SRS.dueIds(B().srs).filter(id => ctx.db.vocab.has(id));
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
  // HUD
  // ---------------------------------------------------------------------------
  function hud() {
    const t = totals(), exp = t.exp % LEVEL_EXP, due = ctx.db ? dueIds().length : 0;
    $('#brandFace').innerHTML = face(companion(), level());
    $('#hud').innerHTML = `
      <span class="chip lv" title="${exp}/${LEVEL_EXP} EXP tới cấp sau">Lv.${level()} <span class="xp" aria-hidden="true"><span style="width:${exp}%"></span></span></span>
      <span class="chip berry" title="Berry kiếm được khi phá đảo">🪙 ${t.berry}</span>
      <span class="chip" title="Chuỗi ngày học liên tiếp">🔥 ${streakDays()}</span>
      ${due ? `<button class="chip" data-page="flash" title="Thẻ đến hạn ôn">🃏 ${due}</button>` : ''}
      ${root.N3Cloud ? root.N3Cloud.chipHTML() : ''}
      <button class="mode-icon" data-page="settings" aria-label="Cài đặt">⚙️</button>
      <button id="theme" class="mode-icon" aria-label="${S().dark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}">${S().dark ? '☀️' : '🌙'}</button>`;
  }

  // ---------------------------------------------------------------------------
  // Hải đồ
  // ---------------------------------------------------------------------------
  function islandCard(m, side) {
    const isle = A.ISLANDS[m], info = ctx.db.mondai[m].info, stars = islandStars(m);
    const nSets = ctx.db.allSetIds(m).length, nQ = ctx.db.questionsOf(m).length, acc = accuracy(m);
    return `<button class="island m${m} ${side}" data-action="island" data-mode="${m}" aria-label="Mondai ${m}, ${esc(info.vi)}. ${nSets} đề, ${nQ} câu. ${stars} sao">
      ${nextIsland() === m ? '<span class="here">⛵ Thuyền đang ở đây</span>' : ''}
      <span class="isle-badge"><span class="face">${face(isle.host, 2)}</span><span class="flag" aria-hidden="true">${isle.flag}</span></span>
      <span class="isle-info"><span class="kicker">MONDAI ${m} · ${isle.name.toUpperCase()}</span>
        <h3>${esc(info.vi)} ${jp(info.ja)}</h3>
        <p>${esc(info.task)} ${jp(isle.example)}</p></span>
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
        <span class="isle-badge"><span class="face">${face(A.BOSS.host, 3)}</span><span class="flag" aria-hidden="true">${A.BOSS.flag}</span></span>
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
      <div class="panel metric metric-today"><span class="small muted">⏱️ Hôm nay</span>${todayRing()}<small class="muted">${n} lượt · ${P.dayTotals(B(), today()).w} chữ viết</small></div>
      <div class="panel metric"><span class="small muted">🔥 Chuỗi học</span><strong>${streakDays()}</strong><small class="muted">ngày liên tiếp</small></div>
      <div class="panel metric"><span class="small muted">🎯 Độ chính xác</span><strong>${acc ? acc.pct + '%' : '—'}</strong><small class="muted">trắc nghiệm</small></div>
      <div class="panel metric"><span class="small muted">🃏 Thẻ đến hạn</span><strong>${dueIds().length}</strong><small class="muted">${Object.keys(B().srs).length} thẻ trong rương</small></div>
    </div>`;
  }

  function home() {
    const c = crew(), next = nextIsland(), due = dueIds().length;
    const buddy = face(companion(), level()).replace('<svg ', '<svg width="64" height="64" ');
    return `<div class="home-top"><section class="hero">
      <div class="hero-copy"><span class="hero-tag">🏴‍☠️ HẢI TRÌNH JLPT N3 · <span lang="ja" class="jp">文字・語彙</span></span>
        <h1>Ra khơi chinh phục<br>5 hòn đảo từ vựng</h1>
        <p class="lead">Mỗi đảo là một dạng bài trong đề N3. Làm từng đề để phá đảo 3 sao, nhặt berry, nuôi bạn đồng hành lên cấp.</p>
        <div class="bubble buddy-say"><strong>${c.name}:</strong> ${due ? `Có ${due} thẻ đến hạn trong rương đó~ Ôn trước khi ra khơi nhé!` : c.hi}</div>
        <div class="row">${next ? button(`⛵ Ra khơi: Mondai ${next}`, 'island', `data-mode="${next}"`, 'primary') : button('🏴‍☠️ Đấu Tứ Hoàng', 'mock', '', 'primary')}${due ? button('🃏 Ôn ' + due + ' thẻ', 'flash-go') : button(`Thi thử ${Q.MOCK_MINUTES} phút`, 'mock')}</div>
      </div>
      <div class="scene">${A.SCENE.replace('BUDDY', buddy)}</div>
    </section>${root.N3Pomo ? root.N3Pomo.mini() : ''}</div>
    <section class="section"><div class="section-head"><div><h2>🗺️ Hải đồ N3</h2><p class="muted">Đi lần lượt 5 đảo rồi khiêu chiến Đảo Tứ Hoàng. Sao của đảo = điểm cao nhất trung bình các đề: ≥60% 1★, ≥80% 2★, 100% 3★.</p></div>${button('Chọn đề →', 'practice')}</div>${seaMap()}</section>
    <section class="section"><div class="section-head"><h2>📜 Nhật ký hàng hải</h2>${button('Xem chi tiết →', 'stats')}</div><div class="home-bottom">${metrics()}${root.N3Pomo ? root.N3Pomo.treeCard(true) : ''}</div></section>`;
  }

  // ---------------------------------------------------------------------------
  // Luyện tập & đảo (danh sách đề)
  // ---------------------------------------------------------------------------
  function tiles() {
    return `<div class="cards">${[1, 2, 3, 4, 5].map(m => {
      const info = ctx.db.mondai[m].info, isle = A.ISLANDS[m];
      return `<button class="tile m${m}" data-action="island" data-mode="${m}">
        <span class="tile-top"><span class="tile-icon">${face(isle.host)}</span><span class="tile-num">Mondai ${m} ${isle.flag}</span></span>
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
    return `<section class="panel stack review-panel"><h2>📚 Ôn tập</h2>
      <div class="review-grid">
        <div class="review-box"><div><b>👾 Câu sai cần ôn</b> <span class="tag">${wrong.length}</span></div>
          <p class="small muted">Câu mà lần làm gần nhất vẫn sai. Làm đúng lại thì tự ra khỏi danh sách.</p>${detail(wrong)}
          ${button(wrong.length ? `Ôn ${Math.min(REVIEW_SIZE, wrong.length)} câu` : 'Chưa có câu sai', 'review-wrong', wrong.length ? '' : 'disabled', 'primary')}</div>
        <div class="review-box"><div><b>🔖 Câu đã đánh dấu</b> <span class="tag">${flagged.length}</span></div>
          <p class="small muted">Bấm 🔖 khi đang làm bài để đánh dấu câu muốn xem lại.</p>${detail(flagged)}
          ${button(flagged.length ? `Ôn ${Math.min(REVIEW_SIZE, flagged.length)} câu` : 'Chưa đánh dấu câu nào', 'review-flag', flagged.length ? '' : 'disabled', 'primary')}</div>
      </div></section>`;
  }

  function furiButton() {
    const on = S().furigana;
    return `<button class="mode-icon furi-btn" data-action="furigana" aria-pressed="${on}" title="${on ? 'Ẩn furigana' : 'Hiện furigana'}" aria-label="Furigana"><span lang="ja">ふ</span></button>`;
  }

  function flagButton(q, compact) {
    const on = P.qStats(B(), q.id).flag;
    return `<button class="${compact ? 'mode-icon flag-btn' : 'btn ghost'}" data-action="flag" data-id="${esc(q.id)}" aria-pressed="${on}" title="${on ? 'Bỏ đánh dấu' : 'Đánh dấu để ôn lại'}">${on ? '🔖' : '📑'}${compact ? '' : on ? ' Đã đánh dấu' : ' Đánh dấu'}</button>`;
  }

  function practice() {
    const s = ctx.session;
    return `${title('⚔️ Luyện tập', 'Chọn một đảo (mondai) để làm theo từng đề, hoặc thi thử như đề thật.')}
      ${reviewPanel()}
      <div class="panel stack"><div class="row"><span>🏴‍☠️ <b>Thi thử như đề thật</b> · 35 câu · ${Q.MOCK_MINUTES} phút · lấy ngẫu nhiên từ toàn bộ ngân hàng câu hỏi</span>
      ${button('Bắt đầu thi thử', 'mock', '', 'primary')}</div>${runList('mock', 5) ? `<div><small class="muted">Các lần thi thử gần đây · cao nhất ${setBest('mock')}%</small>${runList('mock', 5)}</div>` : ''}</div>
      <div class="section stack">${tiles()}<div id="practiceMsg" role="status"></div>${s && !s.finished ? button('▶ Tiếp tục phiên đang làm: ' + esc(s.label), 'resume', '', 'primary') : ''}</div>`;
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
      <section class="panel island-head m${m}"><div class="buddy"><span class="face">${face(isle.host, 2)}</span>
        <div><span class="kicker tag">MONDAI ${m} · ${isle.flag} ${isle.name}</span><h1>${esc(info.vi)} ${jp(info.ja)}</h1><p class="muted">${esc(info.task)}</p></div></div>
        <p class="small muted">${done}/${all.length} đề đã làm · điểm trung bình ${pct}%</p>${progress(pct, 100, 'Tiến độ đảo')}
        <div class="row" style="justify-content:flex-start;margin-top:12px">${button(`🎲 Trộn ${Q.RANDOM_SIZE} câu ngẫu nhiên`, 'random', `data-mode="${m}"`, 'primary')}</div>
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
      run: s.run, best: s.best, exp: s.exp, elapsedMs: elapsed(s), savedAt: Date.now(), done: !!s.finished || undefined
    };
    changed();
  }

  function startSession(opts) {
    if (!opts.questions.length) { toast('Không có câu hỏi nào'); return; }
    clearInterval(timer);
    ctx.session = Object.assign({
      id: Store.dev + '-' + Date.now().toString(36), index: 0, answers: [], run: 0, best: 0, exp: 0,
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
      run: saved.run || 0, best: saved.best || 0, exp: saved.exp || 0, finished: false, expired: false,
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
      label: '🏴‍☠️ Đảo Tứ Hoàng · Thi thử như đề thật' });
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
      v && !B().srs[v.id] ? button('🃏 Vào rương', 'add', `data-id="${esc(v.id)}"`, 'ghost') : '',
      ctx.page === 'results' ? flagButton(q) : ''].join('');
    return body + `<div class="row explain-actions">${actions}</div>`;
  }

  function quiz() {
    const s = ctx.session;
    if (!s || s.finished) return s ? results() : practice();
    const { index, questions, run, timed, label, answers } = s, q = questions[index], answered = answers[index];
    const c = crew(), info = ctx.db.mondai[q.mondai].info;
    const back = s.kind === 'set' || s.kind === 'random' ? `<button class="plain" data-action="island" data-mode="${s.mondai}">← Về đảo</button>` : '<button class="plain" data-action="practice">← Về bến</button>';
    return `<div class="narrow stack">
      <div class="row">${back}<span class="row" style="gap:8px"><strong>${esc(label)}</strong>${furiButton()}${flagButton(q, true)}</span></div>
      <div class="panel"><div class="row"><strong>Câu ${index + 1}/${questions.length}</strong><span class="combo">${run >= 2 ? '🔥 Combo x' + run : 'Đúng liên tiếp: ' + run}</span>${timed ? `<strong>⏱️ <span id="clock">${timeLabel()}</span></strong>` : `<span class="small muted">+${s.exp} EXP</span>`}</div>${progress(index + (answered ? 1 : 0), questions.length, 'Tiến độ bài làm')}</div>
      <section class="panel quiz-panel" aria-labelledby="quizPrompt">
        <div class="quiz-head"><span class="face">${face(A.ISLANDS[q.mondai].host, 2)}</span><p class="muted"><strong>Mondai ${q.mondai}</strong> · ${esc(info.task)}${q.years ? ` <span class="tag">${q.years.join(' · ')}</span>` : ''}</p></div>
        <h1 id="quizPrompt" class="prompt jp m${q.mondai}" lang="ja" tabindex="-1">${promptHTML(q, !!answered)}</h1>
        ${answered && s.kind !== 'mock' ? viHTML(q) : ''}
        <div class="answers ${q.mondai === 5 ? 'sentences' : ''}">
        ${q.choices.map((choice, i) => {
          const n = i + 1;
          const style = answered ? (n === q.answer ? 'right' : n === answered.choice ? 'wrong' : '') : '';
          return `<button class="answer ${style}" data-action="answer" data-choice="${n}" ${answered ? 'disabled' : ''}><span aria-hidden="true">${NUM[i]}</span><span class="sr">Phương án ${n}. </span><span class="jp" lang="ja">${choiceHTML(q, choice, !!answered)}</span>${style ? `<span aria-label="${style === 'right' ? 'Đáp án đúng' : 'Bạn chọn sai'}">${style === 'right' ? '✓' : '✕'}</span>` : ''}</button>`;
        }).join('')}</div>
        ${answered ? `<div class="feedback ${answered.correct ? 'right' : 'wrong'}"><span class="face">${face(companion(), level())}</span><div class="stack" style="gap:6px"><p><strong>${answered.correct ? 'Chính xác! +10 EXP' : 'Chưa chính xác'}</strong> <span class="muted small">${c.name}: “${esc(answered.say)}”</span></p>${explainHTML(q)}</div></div>` : ''}
        <div class="row quiz-actions"><small class="muted"><span class="kbd-hint">Phím tắt 1–4 · Enter sang câu · F đánh dấu · R furigana · </span>Tự lưu sau mỗi câu</small><div>
        ${timed && (!answered || index + 1 < questions.length) ? button('Nộp bài', 'submit') : ''}
        ${answered ? button(index + 1 === questions.length ? 'Xem kết quả' : 'Câu tiếp theo →', 'next', 'id="next"', 'primary') : ''}</div></div>
      </section></div>`;
  }

  function playFeedback(correct) {
    if (!correct && S().vibrate && navigator.vibrate) navigator.vibrate(80);
    if (!S().sound) return;
    try {
      audio = audio || new AudioContext();
      audio.resume().catch(() => {});
      const notes = correct ? [660, 880] : [260, 200];
      notes.forEach((f, k) => {
        const tone = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + k * 0.09;
        tone.type = correct ? 'triangle' : 'sine';
        tone.frequency.value = f;
        gain.gain.setValueAtTime(0.05, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        tone.connect(gain).connect(audio.destination);
        tone.start(t);
        tone.stop(t + 0.15);
      });
    } catch { /* không có âm thanh */ }
  }

  function recordAnswer(choice) {
    const s = ctx.session;
    if (!s || s.finished || s.answers[s.index]) return;
    if (s.timed && Date.now() >= deadlineOf(s)) { finish(true); return; }
    const q = s.questions[s.index], correct = Q.isCorrect(q, choice), c = crew();
    s.answers[s.index] = { choice, correct, say: U.pick(correct ? c.ok : c.ng) };
    s.run = correct ? s.run + 1 : 0;
    s.best = Math.max(s.best, s.run);
    const gain = correct ? 10 + (s.run >= 3 ? 5 : 0) : 2;
    s.exp += gain;
    gainExp(gain);
    if (correct && root.N3Pomo) root.N3Pomo.growTree(5);
    if (correct && s.run >= 3 && s.run % 3 === 0) toast('🔥 Combo x' + s.run + '! +5 EXP thưởng');
    P.recordAnswer(B(), dev(), q.id, choice, correct);
    // Câu sai: từ vựng liên quan tự vào rương flashcard để ôn
    if (!correct && q.vocab && ctx.db.vocab.has(q.vocab) && !B().srs[q.vocab]) B().srs[q.vocab] = SRS.newCard(Date.now() - 1);
    persistSession();
    playFeedback(correct);
    render();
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
    s.loot = s.kind === 'set' || s.kind === 'mock' ? stars * (s.kind === 'mock' ? 40 : 20) + (s.newStars ? 50 : 0) : stars * 10;
    addDaily('berry', s.loot);
    if (stars === 3 && s.newStars) { addDaily('fert', 1); s.fertBonus = 1; }
    persistSession();
    Store.flush();
    if (ctx.page === 'quiz') navigate('results');
  }

  function nextSetOf(set) {
    const list = [...ctx.db.mondai[set.mondai].sets, ...ctx.db.mondai[set.mondai].predict];
    const i = list.findIndex(x => x.id === set.id);
    return list[i + 1] || null;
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
        <p class="muted">${expired ? 'Đã hết giờ. Bài được nộp tự động.' : esc(s.label)}</p>
        ${starHTML(stars)}<h1>${correct}/${questions.length} câu đúng</h1>
        <p>${msg}</p>
        <div class="loot"><span class="chip lv">+${s.exp} EXP</span><span class="chip berry">🪙 +${s.loot} berry</span>${s.newStars ? '<span class="chip">⭐ Kỷ lục mới</span>' : ''}${s.fertBonus ? '<span class="chip">🧴 +1 phân bón</span>' : ''}</div>
        <p class="small muted">${pct}% chính xác · Combo dài nhất: ${best} · Chưa trả lời: ${questions.length - answered} · ${fmtMin(s.ms || 0)}${s.setId && setBest(s.setId) != null ? ' · Cao nhất của đề: ' + setBest(s.setId) + '%' : ''}</p>
      </div>
      ${review.length ? `<div class="panel"><h3>📌 Câu cần ôn (từ liên quan đã vào rương flashcard)</h3><ol class="list review-list">${review.map(([q, i]) => `<li>
        <p><span class="tag">Mondai ${q.mondai}</span> <span class="jp" lang="ja">${promptHTML(q, true)}</span> · <span class="muted">${answers[i] ? 'Bạn chọn ' + NUM[answers[i].choice - 1] : 'Chưa trả lời'}</span></p>
        ${viHTML(q)}${explainHTML(q)}</li>`).join('')}</ol></div>` : ''}
      <div class="row">${button('🗺️ Về hải đồ', 'home')}${s.mondai ? button('🏝️ Về đảo', 'island', `data-mode="${s.mondai}"`) : ''}${review.length ? button('🔁 Làm lại ' + review.length + ' câu sai', 'retry', '', 'primary') : next ? button('⛵ ' + esc(next.title), 'set', `data-id="${esc(next.id)}"`, 'primary') : ''}</div></div>`;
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
    $('#resumeText').innerHTML = `<b>${esc(saved.label)}</b><br>Đã làm ${done}/${qs.length} câu · ${fmtMin(saved.elapsedMs || 0)}${saved.timed ? ` · còn ${fmtMin(Math.max(0, limitMs() - (saved.elapsedMs || 0)))}` : ''}<br><small class="muted">Lưu lúc ${new Date(saved.savedAt).toLocaleString('vi-VN')}</small>`;
    $('#resumeFace').innerHTML = face(saved.host && A.CREW[saved.host] ? saved.host : companion(), 2);
    if (!dlg.open) dlg.showModal();
  }

  // ---------------------------------------------------------------------------
  // Flashcard (SRS)
  // ---------------------------------------------------------------------------
  function currentFlash() {
    const due = dueIds();
    if (!due.includes(ctx.flashId)) ctx.flashId = due[0] || null;
    return { due, word: ctx.flashId ? ctx.db.vocab.get(ctx.flashId) : null };
  }
  function srsSummary() {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const [id, card] of Object.entries(B().srs)) if (ctx.db.vocab.has(id)) counts[SRS.badge(card)]++;
    return `<div class="srs-row">${counts.map((n, i) => `<div class="srs-cell"><small>${SRS_BADGE[i]}</small><strong>${n}</strong></div>`).join('')}</div>`;
  }
  function flashBack(word) {
    return `${wordRuby(word.kanji, word.reading, 'head word')}
      <strong>${esc(word.hanViet)}${word.hanViet ? ' · ' : ''}${esc(word.meaning)}</strong>
      ${word.synonym ? `<span>${synonymHTML(word.synonym)}</span>` : ''}
      ${word.examples ? `<span class="jp" lang="ja">${ruby(word.examples[0].ja)}</span>${word.examples[0].vi ? `<span class="small">${esc(word.examples[0].vi)}</span>` : ''}` : ''}
      <small>Bấm để xem mặt trước</small>`;
  }
  function flashView() {
    const { due, word } = currentFlash(), c = crew();
    const unseen = ctx.db.vocab.size - Object.keys(B().srs).filter(id => ctx.db.vocab.has(id)).length;
    const card = word && B().srs[word.id];
    return `<div class="narrow stack">${title('🃏 Rương flashcard', due.length + ' thẻ đến hạn ôn · lặp lại ngắt quãng, nhớ càng lâu khoảng cách càng dài')}
      ${srsSummary()}
      ${word ? `<button class="flash" id="flashCard" data-action="flip" aria-pressed="${ctx.flipped}">
        <small>Mondai ${word.mondai} · ${SRS_BADGE[SRS.badge(card)]}</small>
        ${ctx.flipped ? flashBack(word) : `<span class="big jp" lang="ja">${esc(word.kanji)}</span><small>Bấm để lật<span class="kbd-hint"> · phím cách</span></small>`}</button>
        <div class="row">${button('← Chưa nhớ', 'review', 'data-remember="0"')}<span class="row" style="gap:6px">${button('♪', 'say', `data-say="${esc(kanaOf(word))}" aria-label="Phát âm"`)}${hasKanji(word.kanji) ? button('✍️', 'strokes', `data-word="${esc(word.kanji)}" data-tab="write" aria-label="Tự viết Kanji"`) : ''}</span>${button('Nhớ rồi →', 'review', 'data-remember="1"', 'primary')}</div>
        <p class="muted small">Vuốt hoặc dùng phím mũi tên trái/phải để đánh giá. Mỗi thẻ ôn +3 EXP.</p>` :
      `<div class="panel buddy"><span class="face">${face(companion(), level())}</span><div class="stack"><p><strong>${c.name}:</strong> Rương trống rồi~ Hết thẻ đến hạn!</p>
        <div class="row" style="justify-content:flex-start">${unseen ? `<label>Thêm 10 thẻ mới từ <select id="addFrom">${[1, 2, 3, 4, 5].map(m => `<option value="${m}">Mondai ${m} · ${esc(ctx.db.mondai[m].info.vi)}</option>`).join('')}</select></label>${button('+ Thêm thẻ', 'add-batch', '', 'primary')}` : ''}${button('Tra thêm từ', 'dict')}</div></div></div>`}</div>`;
  }
  function review(remembered) {
    const { word } = currentFlash();
    if (!word) return;
    B().srs[word.id] = SRS.review(B().srs[word.id], remembered);
    addDaily('v', 1);
    gainExp(3);
    if (root.N3Pomo) root.N3Pomo.growTree(3);
    changed();
    ctx.flashId = null;
    ctx.flipped = false;
    render();
    announce(remembered ? 'Đã nhớ. Thẻ đã được lên lịch ôn.' : 'Chưa nhớ. Thẻ sẽ xuất hiện lại sau 10 phút.');
    const card = $('#flashCard');
    if (card) card.focus();
  }
  function flip() {
    const { word } = currentFlash();
    if (!word) return;
    ctx.flipped = !ctx.flipped;
    render();
    const card = $('#flashCard');
    if (card) card.focus();
    if (ctx.flipped && S().auto) speak(kanaOf(word));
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
  // Từ điển
  // ---------------------------------------------------------------------------
  function dictionary() {
    const chips = [0, 1, 2, 3, 4, 5].map(m => `<button class="chip-btn" data-action="dict-filter" data-mode="${m}" aria-pressed="${ctx.dictMondai === m}">${m ? 'Mondai ' + m : 'Tất cả'}</button>`).join('');
    return `<div class="narrow">${title('🔎 Từ điển', `Tra ${ctx.db.vocab.size} từ bằng Hán tự, hiragana, romaji, Hán Việt hoặc tiếng Việt.`)}
      <label class="sr" for="query">Tìm từ vựng</label><input class="search" type="search" id="query" placeholder="Ví dụ: 位置, いち, ichi, vị trí" value="${esc(ctx.query)}" autocomplete="off">
      <div class="row chips" style="justify-content:flex-start;margin-top:10px">${chips}</div>
      <div id="matches" class="stack search-results"></div></div>`;
  }
  function dictionaryResults() {
    const key = U.fold(ctx.query);
    const loose = s => s.replace(/ou/g, 'o').replace(/uu/g, 'u');
    const matches = [...ctx.db.vocab.values()].filter(w => (!ctx.dictMondai || w.mondai === ctx.dictMondai) && (!key ||
      [w.kanji, kanaOf(w), w.romaji, w.hanViet, w.meaning, w.synonym && w.synonym.word].some(value => {
        const k = U.fold(value);
        return k.includes(key) || loose(k).includes(loose(key));
      })));
    $('#matches').innerHTML = `<p class="muted small" role="status">${matches.length} từ${matches.length > DICT_LIMIT ? ` · hiện ${DICT_LIMIT} kết quả đầu` : ''}</p>` +
      matches.slice(0, DICT_LIMIT).map(w => {
        const card = B().srs[w.id];
        const when = [...(w.years || []), ...(w.periods || [])].join(', ');
        return `<article class="panel entry m${w.mondai}"><div class="row"><div><span class="tag">Mondai ${w.mondai}</span>${when ? ` <span class="small muted">${esc(when)}</span>` : ''}${w.tags ? ` <span class="small muted">· ${esc(w.tags.join(', '))}</span>` : ''}
          <h2>${wordRuby(w.kanji, w.reading, 'head')}</h2><p class="muted">${esc(w.romaji)}</p></div>
          <div class="row" style="gap:6px">${button('♪', 'say', `data-say="${esc(kanaOf(w))}" aria-label="Phát âm"`)}${hasKanji(w.kanji) ? button('👀 Nét viết', 'strokes', `data-word="${esc(w.kanji)}"`) + button('✍️ Tự viết', 'strokes', `data-word="${esc(w.kanji)}" data-tab="write"`) : ''}${button(card ? SRS_BADGE[SRS.badge(card)] : '+ Vào rương', 'add', `data-id="${esc(w.id)}" ${card ? 'disabled' : ''}`)}</div></div>
          <p><strong>${esc(w.hanViet)}</strong>${w.hanViet ? ' · ' : ''}${esc(w.meaning)}</p>
          ${w.synonym ? `<p>${synonymHTML(w.synonym)}</p>` : ''}
          ${(w.examples || []).map(ex => `<p class="jp example" lang="ja">${ruby(ex.ja)}</p>${ex.vi ? `<p class="muted">${esc(ex.vi)}</p>` : ''}`).join('')}</article>`;
      }).join('');
  }

  // ---------------------------------------------------------------------------
  // Nhật ký (thống kê)
  // ---------------------------------------------------------------------------
  function missList(n, m) {
    return Object.keys(B().q).filter(id => ctx.db.questions.has(id) && (!m || ctx.db.questions.get(id).mondai === m)).map(id => [id, P.qStats(B(), id)]).filter(([, s]) => s.wrong > 0)
      .sort((a, b) => b[1].wrong - a[1].wrong || b[1].last - a[1].last || (a[0] < b[0] ? -1 : 1)).slice(0, n);
  }
  /**
   * Biểu đồ cột chồng N ngày: câu đúng (dưới) + câu sai (trên) — một trục, chú thích + tooltip + bảng số liệu.
   * Màu đã kiểm tra bằng validator của skill dataviz (sáng: #2A7BBF/#D9467A, tối: #3D9DD9/#E0628F).
   */
  function dailyChart(n) {
    const days = U.lastDays(n).map(day => { const d = P.dayTotals(B(), day); return { day, ok: d.c, bad: Math.max(0, d.a - d.c) }; });
    const max = Math.max(5, ...days.map(d => d.ok + d.bad));
    const step = max <= 10 ? 5 : max <= 40 ? 10 : max <= 100 ? 25 : Math.ceil(max / 4 / 50) * 50;
    const top = Math.ceil(max / step) * step;
    const W = 600, H = 190, L = 34, R = 6, T = 8, Bm = 24, cw = (W - L - R) / n, bw = Math.max(4, cw - 4);
    const y = v => T + (H - T - Bm) * (1 - v / top);
    const label = day => day.slice(8) + '/' + day.slice(5, 7);
    const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    // Cột: bo 4px ở đầu dữ liệu, khe 2px giữa hai đoạn
    const bar = (x, y0, y1, cls, round) => {
      const h = y0 - y1;
      if (h <= 0) return '';
      const r = round ? Math.min(4, h, bw / 2) : 0;
      return `<path class="${cls}" d="M${x} ${y0}V${y1 + r}${r ? `Q${x} ${y1} ${x + r} ${y1}H${x + bw - r}Q${x + bw} ${y1} ${x + bw} ${y1 + r}` : `H${x + bw}`}V${y0}Z"/>`;
    };
    const cols = days.map((d, i) => {
      const x = L + i * cw + (cw - bw) / 2, base = y(0), yOk = y(d.ok), yAll = y(d.ok + d.bad);
      const okTop = d.bad ? yOk : yOk;
      return `<g class="col" data-tip="${label(d.day)}: ${d.ok + d.bad} câu · ${d.ok} đúng · ${d.bad} sai">
        <rect class="hit" x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - Bm}"/>
        ${bar(x, base, okTop, 'ok', !d.bad)}${d.bad ? bar(x, d.ok ? yOk - 2 : base, yAll, 'bad', true) : ''}</g>`;
    }).join('');
    const xlabels = days.map((d, i) => (i % 7 === (n - 1) % 7 ? `<text class="axis" x="${L + i * cw + cw / 2}" y="${H - 6}" text-anchor="middle">${label(d.day)}</text>` : '')).join('');
    const grid = ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const total = days.reduce((a, d) => a + d.ok + d.bad, 0);
    return `<div class="chart-wrap">
      <div class="legend" aria-hidden="true"><span><i class="sw ok"></i>Câu đúng</span><span><i class="sw bad"></i>Câu sai</span></div>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ số câu đúng và sai mỗi ngày trong ${n} ngày, tổng ${total} câu">${grid}${cols}<line class="base" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>${xlabels}</svg>
      <div class="chart-tip" role="status" hidden></div>
      <details class="small"><summary>Xem bảng số liệu</summary><table class="data-table"><thead><tr><th>Ngày</th><th>Đúng</th><th>Sai</th><th>Tỉ lệ</th></tr></thead><tbody>
      ${days.filter(d => d.ok + d.bad).reverse().map(d => `<tr><td>${label(d.day)}</td><td>${d.ok}</td><td>${d.bad}</td><td>${Math.round(100 * d.ok / (d.ok + d.bad))}%</td></tr>`).join('') || '<tr><td colspan="4">Chưa có dữ liệu</td></tr>'}</tbody></table></details>
    </div>`;
  }

  function stats() {
    const confusions = new Map();
    for (const id of Object.keys(B().q)) {
      const q = ctx.db.questions.get(id);
      if (!q || ![1, 2, 4].includes(q.mondai)) continue;
      const picks = P.qStats(B(), id).picks;
      for (const [k, n] of Object.entries(picks)) {
        const pair = JSON.stringify([q.choices[q.answer - 1], q.choices[Number(k) - 1], q.mondai === 1 && hasKanji(q.target) ? q.target : '']);
        confusions.set(pair, (confusions.get(pair) || 0) + n);
      }
    }
    const ranking = (map, n) => [...map].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
    const goalMin = S().dailyMin, misses = missList(10, ctx.statsMondai), t = totals();
    const chips = [0, 1, 2, 3, 4, 5].map(m => `<button class="chip-btn" data-action="stats-filter" data-mode="${m}" aria-pressed="${(ctx.statsMondai || 0) === m}">${m ? 'M' + m : 'Tất cả'}</button>`).join('');
    return `${title('📜 Nhật ký hàng hải', 'Thói quen học, độ chính xác từng đảo và những câu cần ôn.')}${metrics()}
    <div class="section stack">
      <section class="panel"><h2>📈 Tiến bộ 30 ngày</h2><p class="muted">Số câu đã làm mỗi ngày, chia đúng / sai. Rê chuột hoặc chạm vào cột để xem số.</p>${dailyChart(30)}</section>
      <section class="panel"><h2>🗓️ Hoạt động 28 ngày</h2><p class="muted">Ô càng hồng càng nhiều phút học (đậm nhất = đủ ${goalMin} phút). Từ cũ đến mới. Tổng: ${Math.floor(t.sec / 60)} phút học thực · ${t.a} câu · ${t.v} thẻ · ${t.w} chữ viết · ${t.pc} 🍅 (${t.pm} phút).</p><div class="strip" role="list">
      ${U.lastDays(28).map(date => {
        const d = P.dayTotals(B(), date), min = Math.floor(d.sec / 60), n = d.a + d.v;
        const lv = min >= goalMin ? 3 : min >= Math.ceil(goalMin / 2) ? 2 : (min || n) ? 1 : 0;
        return `<span role="listitem" class="day" data-lv="${lv}" title="${date}: ${min} phút · ${n} lượt"><span class="sr">${date}, ${min} phút, ${n} lượt học</span></span>`;
      }).join('')}</div></section>
      <section class="panel"><h2>🏝️ Độ chính xác theo đảo</h2>${[1, 2, 3, 4, 5].map(m => {
        const acc = accuracy(m), info = ctx.db.mondai[m].info;
        return `<div class="setting"><div class="row"><span>${A.ISLANDS[m].flag} Mondai ${m} · ${esc(info.vi)} ${starHTML(islandStars(m))}</span><strong>${acc ? acc.pct + '% · ' + acc.n + ' lượt' : 'Chưa luyện'}</strong></div>${acc ? progress(acc.pct, 100, info.vi) : ''}</div>`;
      }).join('')}</section>
      <section class="panel"><div class="row"><h2>👾 Câu hay sai</h2>${misses.length ? button('🔁 Làm lại các câu này', 'retry-misses', '', 'primary') : ''}</div><div class="row chips" style="justify-content:flex-start;margin:6px 0">${chips}</div>${misses.length ? `<ol class="list">${misses.map(([id, s]) => {
        const q = ctx.db.questions.get(id);
        return `<li><span class="tag">M${q.mondai}</span> <span class="jp" lang="ja">${promptHTML(q, true)}</span> → <span class="jp" lang="ja">${correctHTML(q)}</span> · <b>sai ${s.wrong}/${s.n} lần</b>${viHTML(q)}</li>`;
      }).join('')}</ol>` : "<p class='muted'>Câu đã trả lời sai sẽ xuất hiện ở đây.</p>"}</section>
      <section class="panel"><h2>🔀 Cặp dễ nhầm</h2>${confusions.size ? `<p class="muted">Đáp án đúng → phương án đã chọn (Mondai 1, 2, 4)</p><ul class="list">${ranking(confusions, 8).map(([k, n]) => {
        const [expected, selected, target] = JSON.parse(k);
        const shown = target ? root.N3Ruby.targetRuby(target, expected) : esc(expected);
        return `<li><span class="jp" lang="ja">${shown} → ${esc(selected)}</span> · ${n} lần</li>`;
      }).join('')}</ul>` : "<p class='muted'>Cặp từ và cách đọc bị nhầm sẽ xuất hiện ở đây.</p>"}</section>
    </div>`;
  }

  // ---------------------------------------------------------------------------
  // Cài đặt
  // ---------------------------------------------------------------------------
  /** Mục "🎯 Mục tiêu học" (bản 2.0) — sửa lại mọi lựa chọn của phần thiết lập */
  function stageTotal() {
    let n = 0;
    for (let m = 1; m <= 5; m++) n += Plan.stageCount(ctx.db.mondai[m].sets.reduce((a, set) => a + set.questions.length, 0));
    return n;
  }
  function goalSection() {
    const s = S(), now = Date.now(), y = new Date(now).getFullYear();
    const left = Plan.daysLeft(s.examMonth, s.examYear, now);
    const total = stageTotal(), remaining = total - Object.values(B().path).filter(r => r.done).length;
    const sug = Plan.suggestPace(remaining, left != null && left >= 0 ? left : null);
    const years = [...new Set([y, y + 1, y + 2, s.examYear].filter(Boolean))].sort();
    const mins = [...new Set([...Plan.DAILY_MIN_OPTIONS, s.dailyMin])].sort((a, b) => a - b);
    const p = ST.progress(todaySec(), s.dailyMin);
    const examLine = left == null ? 'Chưa chọn kỳ thi'
      : left < 0 ? `Kỳ ${Plan.examLabel(s.examMonth, s.examYear)} đã qua — hãy chọn kỳ sau`
        : `Thi ${Plan.examLabel(s.examMonth, s.examYear)} · còn <b>${left}</b> ngày`;
    return `<section class="panel stack" id="goalSection"><h2>🎯 Mục tiêu học</h2>
      <p class="goal-line">${examLine} · hôm nay ${p.min}/${p.goal} phút</p>
      <label class="row setting">Kỳ thi JLPT N3 <span class="row" style="gap:6px">
        <select data-setting="examMonth" aria-label="Tháng thi">${s.examMonth ? '' : '<option value="0" selected>Chưa chọn</option>'}${Plan.EXAM_MONTHS.map(m => `<option value="${m}" ${m === s.examMonth ? 'selected' : ''}>Tháng ${m}</option>`).join('')}</select>
        <select data-setting="examYear" aria-label="Năm thi">${s.examYear ? '' : '<option value="0" selected>Năm</option>'}${years.map(v => `<option value="${v}" ${v === s.examYear ? 'selected' : ''}>${v}</option>`).join('')}</select></span></label>
      <label class="row setting">Thời gian học mỗi ngày <select data-setting="dailyMin">${mins.map(m => `<option value="${m}" ${m === s.dailyMin ? 'selected' : ''}>${m} phút</option>`).join('')}</select></label>
      <label class="row setting"><span>Số chặng lộ trình mỗi ngày <small class="muted">· lộ trình ${total} chặng${left != null && left >= 0 ? ` · gợi ý ${sug.pace} chặng/ngày` : ''}</small></span>
        <select data-setting="pathPerDay">${Plan.PACE_OPTIONS.map(v => `<option value="${v}" ${v === s.pathPerDay ? 'selected' : ''}>${v} chặng</option>`).join('')}</select></label>
      <div class="row" style="justify-content:flex-start">${button('🧭 Chạy lại phần thiết lập', 'setup-again')}</div></section>`;
  }

  function settings() {
    const s = S(), idx = ctx.db.index, size = (JSON.stringify(B()).length / 1024).toFixed(0);
    const voices = jaVoices();
    return `<div class="narrow stack">${title('⚙️ Cài đặt', 'Mục tiêu học, tài khoản, bạn đồng hành, cách học và sao lưu tiến độ.')}
      ${goalSection()}
      ${root.N3Cloud ? `<section class="panel stack" id="cloudSection">${root.N3Cloud.sectionHTML()}</section>` : ''}
      <section class="panel stack"><h2>🐾 Bạn đồng hành</h2><p class="muted">Bạn đồng hành cổ vũ khi bạn trả lời và đội vương miện từ cấp 3.</p>
      <div class="crew">${Object.entries(A.CREW).map(([id, c]) => `<button data-action="crew" data-id="${id}" aria-pressed="${companion() === id}"><span class="face">${face(id, companion() === id ? level() : 1)}</span>${c.name}<span class="jp small" lang="ja">${c.jp}</span></button>`).join('')}</div></section>
      <section class="panel"><h2>Trải nghiệm</h2>
      ${[['dark', 'Giao diện tối (biển đêm)'], ['furigana', 'Furigana trên Hán tự (ẩn ở từ được hỏi cho tới khi trả lời)'], ['sound', 'Âm báo đúng/sai'], ['auto', 'Tự phát âm khi lật thẻ'], ['vibrate', 'Rung khi trả lời sai']].map(([key, label]) => `<label class="row setting">${label}<input type="checkbox" data-setting="${key}" ${s[key] ? 'checked' : ''}></label>`).join('')}
      <label class="row setting"><span>Hiện bản dịch câu đề (sau khi trả lời) <small class="muted">· đã duyệt ${viCount().toLocaleString('vi-VN')}/${ctx.db.questions.size.toLocaleString('vi-VN')} câu</small></span><input type="checkbox" data-setting="showVi" ${showVi() ? 'checked' : ''}></label>
      <label class="row setting">Giọng đọc tiếng Nhật <span class="row" style="gap:6px"><select data-setting="voice"><option value="">Tự động · ưu tiên giọng nữ${root.N3Voice.auto(voices) ? ' (' + esc(root.N3Voice.auto(voices).name) + ')' : ''}</option>${voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>${button('♪', 'say', 'data-say="こんにちは、いっしょにがんばろう" aria-label="Nghe thử"')}</span></label></section>
      <section class="panel stack"><h2>💾 Sao lưu tiến độ</h2>
        <p class="muted">${Store.error ? esc(Store.error) : 'Tự lưu trên máy này sau mỗi câu trả lời.'} Xuất tệp để giữ một bản sao; nhập tệp sẽ <b>gộp</b> với tiến độ hiện có (không ghi đè).</p>
        <p class="small muted">Hiện có: ${Object.keys(B().q).length} câu đã làm · ${Object.keys(B().srs).length} thẻ · ${Object.keys(B().sets).length} đề có điểm · ${size} KB · schema ${B().schema}${Store.imported.length ? ' · đã gộp dữ liệu từ bản mẫu cũ' : ''}</p>
      <div class="row" style="justify-content:flex-start">${button('Xuất tiến độ (.json)', 'export-save')}<label class="btn">Nhập &amp; gộp tiến độ<input type="file" id="restore" accept=".json,application/json" class="sr"></label>${button('Xóa toàn bộ', 'reset')}</div><div id="saveStatus" role="status"></div></section>
      <section class="panel stack"><h2>📚 Dữ liệu đề</h2>
        <p class="muted">Phiên bản dữ liệu <b>${esc(idx.version)}</b> · ${ctx.db.vocab.size} từ vựng · ${idx.mondai.reduce((n, m) => n + m.questions, 0)} câu theo Mondai · ${idx.tongHop.questions} câu đề dự đoán.</p>
        <ul class="list small">${idx.mondai.map(m => `<li>Mondai ${m.mondai} ${jp(m.ja)} ${esc(m.vi)}: ${m.questions} câu / ${m.sets} đề · ${m.vocab} từ</li>`).join('')}</ul>
        <p class="small muted">Nét viết Kanji: dữ liệu <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer">KanjiVG</a> (CC BY-SA 3.0).</p></section></div>`;
  }
  function downloadJSON(name, value) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Nhập file sao lưu: bundle (schema) hoặc file "Xuất tiến độ" của bản mẫu → gộp, không ghi đè */
  function importBackup(data) {
    let incoming;
    if (data && data.schema != null) incoming = P.normalize(data);
    else if (data && Array.isArray(data.events) && data.cards && typeof data.cards === 'object') incoming = P.fromLegacy(data, 'legacy');
    else throw new Error('Tệp không phải bản sao lưu tiến độ.');
    incoming.epoch = B().epoch; // người dùng chủ động nhập → giữ dữ liệu của tệp, không để mốc "xóa" của hai bên loại nhau
    const before = Object.keys(B().q).length;
    Store.replace(P.merge(B(), incoming), 'local');
    return Object.keys(B().q).length - before;
  }

  // ---------------------------------------------------------------------------
  // Điều hướng & vẽ
  // ---------------------------------------------------------------------------
  Object.assign(ctx.pages, { home, practice, island, quiz, results, flash: flashView, dict: dictionary, stats, settings });

  function setTheme() {
    document.documentElement.dataset.theme = S().dark ? 'dark' : 'light';
    document.body.classList.toggle('no-furi', !S().furigana);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = S().dark ? '#1E2838' : '#FFF6EA';
  }
  function render() {
    setTheme();
    hud();
    if (!ctx.db) return;
    if (ctx.page === 'results' && !ctx.session) ctx.page = 'practice';
    if (ctx.page === 'island' && !ctx.db.mondai[ctx.param]) ctx.page = 'practice';
    // Giữ chữ đang gõ trong ô tìm kiếm khi vẽ lại
    app.innerHTML = ctx.pages[ctx.page]();
    const active = ['quiz', 'results', 'island'].includes(ctx.page) ? 'practice' : ctx.page;
    document.querySelectorAll('nav [data-page]').forEach(b => {
      if (b.dataset.page === active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (ctx.page === 'dict') dictionaryResults();
    document.body.dataset.page = ctx.page;
    if (root.N3Pomo) root.N3Pomo.paint();
  }
  function navigate(next, param) {
    if (!ctx.pages[next]) return;
    studyTick();
    commitStudy();
    ctx.page = next;
    if (param !== undefined) ctx.param = param;
    render();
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
      persistSession();
      render();
      const p = $('#quizPrompt');
      if (p) p.focus();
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
      el.textContent = (on ? '🔖' : '📑') + (el.classList.contains('flag-btn') ? '' : on ? ' Đã đánh dấu' : ' Đánh dấu');
      toast(on ? '🔖 Đã đánh dấu câu này' : 'Đã bỏ đánh dấu');
    },
    'stats-filter': el => { ctx.statsMondai = Number(el.dataset.mode); render(); },
    'retry-misses': () => startRetry(missList(10, ctx.statsMondai).map(([id]) => ctx.db.questions.get(id)), '👾 Ôn câu hay sai'),
    'resume-yes': () => {
      $('#resumeDialog').close();
      if (restoreSession(B().session)) { navigate('quiz'); toast('▶ Làm tiếp từ câu ' + (ctx.session.index + 1)); }
    },
    'resume-no': () => { $('#resumeDialog').close(); dropSession(); toast('Đã bỏ phiên làm dở'); render(); },
    flip: () => { if (Date.now() > skipClickUntil) flip(); },
    review: el => review(el.dataset.remember === '1'),
    say: el => speak(el.dataset.say),
    strokes: el => root.N3Strokes.open(el.dataset.word, { tab: el.dataset.tab }),
    'stroke-close': () => root.N3Strokes.close(),
    'stroke-replay': () => root.N3Strokes.replay(),
    add: el => {
      const id = el.dataset.id;
      if (!ctx.db.vocab.has(id) || B().srs[id]) return;
      B().srs[id] = SRS.newCard(Date.now() - 1);
      changed();
      hud();
      if (ctx.page === 'dict') { dictionaryResults(); $('#query').focus(); } else { el.disabled = true; el.textContent = '🃏 Đã vào rương'; }
      announce('Đã thêm vào rương flashcard.');
      toast('🃏 Đã cho vào rương');
    },
    'add-batch': () => {
      const m = Number($('#addFrom').value);
      const fresh = ctx.db.mondai[m].vocab.filter(w => !B().srs[w.id]).slice(0, 10);
      if (!fresh.length) { toast('Mondai ' + m + ' đã vào rương hết rồi'); return; }
      const now = Date.now() - 1;
      for (const w of fresh) B().srs[w.id] = SRS.newCard(now);
      changed();
      render();
      toast('🃏 +' + fresh.length + ' thẻ Mondai ' + m);
    },
    'dict-filter': el => { ctx.dictMondai = Number(el.dataset.mode); render(); },
    crew: el => { P.setPref(B(), 'companion', el.dataset.id); changed(); render(); toast(A.CREW[el.dataset.id].hi); },
    'export-save': () => {
      if (ctx.session && !ctx.session.finished) persistSession();
      const b = P.normalize(B());
      b.exportedAt = new Date().toISOString();
      downloadJSON('haitrinh-n3-tien-do-' + U.dayKey() + '.json', b);
      toast('💾 Đã xuất file sao lưu');
    },
    reset: el => {
      if (Date.now() - resetArmed > 4000) { resetArmed = Date.now(); el.textContent = 'Bấm lần nữa để xóa'; return; }
      const fresh = P.empty();
      fresh.epoch = Date.now();
      fresh.settings = Object.assign({}, S());
      ctx.session = null;
      clearInterval(timer);
      Store.replace(fresh, 'local');
      navigate('home');
      toast('Đã xóa toàn bộ tiến độ');
    }
  });

  document.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) {
      if (event.target.id === 'strokeDialog' && !root.N3Strokes.busy()) root.N3Strokes.close();
      return;
    }
    if (el.id === 'theme') { P.setSetting(B(), 'dark', !S().dark); changed(); render(); }
    else if (el.dataset.page) navigate(el.dataset.page);
    else if (ctx.handlers[el.dataset.action]) ctx.handlers[el.dataset.action](el);
  });
  document.addEventListener('input', event => {
    if (event.target.id !== 'query') return;
    ctx.query = event.target.value;
    dictionaryResults();
  });
  document.addEventListener('change', async event => {
    const el = event.target;
    if (el.id === 'restore') {
      const file = el.files && el.files[0];
      el.value = '';
      if (!file) return;
      try {
        const added = importBackup(JSON.parse(await file.text()));
        render();
        toast('💾 Đã gộp file sao lưu' + (added > 0 ? ` (+${added} câu đã làm)` : ''));
      } catch (e) {
        const box = $('#saveStatus');
        if (box) box.textContent = e instanceof SyntaxError ? 'Tệp không phải JSON hợp lệ.' : e.message;
      }
      return;
    }
    // Cài đặt riêng của máy (n3mondai-local, không đồng bộ) — hiện chưa có công tắc nào dùng
    if (el.dataset.local) {
      Store.local[el.dataset.local] = el.checked;
      Store.saveLocal();
      return;
    }
    const key = el.dataset.setting;
    if (!key) return;
    if (key === 'goal') {
      if (!el.checkValidity() || !el.value) { el.value = S().goal; announce('Mục tiêu cần từ 1 đến 200.'); return; }
      P.setSetting(B(), 'goal', Number(el.value));
    } else if (key === 'voice') P.setSetting(B(), 'voice', el.value);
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
    if ($('#strokeDialog').open || $('#resumeDialog').open || event.target.matches('input,select,textarea,[contenteditable],a')) return;
    const s = ctx.session;
    if (ctx.page === 'quiz' && s && !s.finished) {
      const key = event.key.toLowerCase();
      if (key === 'r') { event.preventDefault(); const b = $('.furi-btn'); if (b) ctx.handlers.furigana(b); return; }
      if (key === 'f') { event.preventDefault(); const b = $('.flag-btn'); if (b) ctx.handlers.flag(b); return; }
      if (!s.answers[s.index]) {
        const map = { 1: 1, 2: 2, 3: 3, 4: 4, a: 1, b: 2, c: 3, d: 4 };
        if (Object.prototype.hasOwnProperty.call(map, key)) { event.preventDefault(); recordAnswer(map[key]); }
      } else if (key === 'enter' && event.target.id !== 'next' && !event.target.closest('button')) { event.preventDefault(); ctx.handlers.next(); }
    } else if (ctx.page === 'flash') {
      if (event.key === ' ' && !event.target.closest('button')) { event.preventDefault(); flip(); }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); review(event.key === 'ArrowRight'); }
    }
  });
  function chartTip(event) {
    const col = event.target.closest && event.target.closest('.chart .col');
    const wrap = event.target.closest && event.target.closest('.chart-wrap');
    document.querySelectorAll('.chart .col.on').forEach(c => { if (c !== col) c.classList.remove('on'); });
    if (!wrap) return;
    const tip = wrap.querySelector('.chart-tip');
    if (!col) { tip.hidden = true; return; }
    col.classList.add('on');
    tip.textContent = col.dataset.tip;
    tip.hidden = false;
    const box = wrap.getBoundingClientRect(), r = col.querySelector('.hit').getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min(box.width - tip.offsetWidth, r.left - box.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
  }
  app.addEventListener('pointermove', chartTip);
  app.addEventListener('pointerleave', () => { const t = document.querySelector('.chart-tip'); if (t) t.hidden = true; });
  app.addEventListener('pointerdown', event => {
    chartTip(event);
    if (event.pointerType === 'mouse' || !event.target.closest('#flashCard')) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.target.closest('#flashCard').setPointerCapture(event.pointerId);
  });
  app.addEventListener('pointercancel', () => { swipe = null; });
  app.addEventListener('pointerup', event => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
    skipClickUntil = Date.now() + 350;
    review(dx > 0);
  });
  // Lưu thời gian làm bài khi rời trang (đồng hồ tạm dừng khi trang đóng)
  const saveClock = () => { studyTick(); commitStudy(); if (ctx.session && !ctx.session.finished) persistSession(); Store.flush(); };
  root.addEventListener('pagehide', saveClock);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveClock(); });
  Store.subscribe(source => { if (source === 'external') onExternalChange(); });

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
    render();
    if (Store.imported.length) toast('📦 Đã chuyển tiến độ từ bản cũ sang');
    // Bản 2.0: đăng nhập bắt buộc → thiết lập mục tiêu → (nếu có) hỏi "Làm tiếp?"
    if (root.N3Onboard) root.N3Onboard.start(offerResume); else offerResume();
    if (root.N3Cloud) root.N3Cloud.init();
  }

  root.N3App = Object.assign(ctx, {
    start, render, navigate, toast, announce, gainExp, addDaily, level, crew, companion, face, button, progress, title, starHTML,
    finish, recordAnswer, startSession, speak, totals, persistSession, offerResume, importBackup, changed, stageTotal,
    _study: { commit: commitStudy, tick: studyTick, state: study, studying }
  });
})(typeof window !== 'undefined' ? window : globalThis);
