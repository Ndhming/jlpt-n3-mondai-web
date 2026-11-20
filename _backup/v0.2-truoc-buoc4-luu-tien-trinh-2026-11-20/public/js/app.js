/**
 * Ứng dụng chính: các màn hình Hải đồ, Luyện tập, Đảo (chọn đề), Làm bài, Kết quả, Flashcard, Từ điển,
 * Nhật ký, Cài đặt. Pomodoro & Vườn nằm ở pomo.js. Giao diện / lời thoại giữ theo bản mẫu Chiikawa.
 * Mọi chữ lấy từ dữ liệu (Excel → JSON) đều đi qua esc() trước khi chèn vào HTML.
 */
(function (root) {
  'use strict';

  const U = root.N3Util, Q = root.N3Quiz, SRS = root.N3SRS, A = root.N3Art, Store = root.N3Store;
  const { esc } = U;
  const $ = selector => document.querySelector(selector);
  const app = $('#app');

  const LEVEL_EXP = 100;
  const SRS_BADGE = ['🌰 Mới', '🌱 1 ngày', '🌿 3 ngày', '🌸 7 ngày', '🌳 14 ngày', '👑 30 ngày'];
  const NUM = '①②③④';
  const DICT_LIMIT = 30;

  const ctx = {
    db: null,
    state: Store.load(),
    page: 'home', param: null,
    session: null,
    flashId: null, flipped: false, query: '', dictMondai: 0,
    pages: {}, handlers: {}
  };
  let toastTimer = null, timer = null, audio = null, resetArmed = 0, swipe = null, skipClickUntil = 0;

  // ---------------------------------------------------------------------------
  // Lưu (debounce sau mỗi câu trả lời, lưu ngay khi rời trang)
  // ---------------------------------------------------------------------------
  const saveSoon = U.debounce(() => {
    if (!Store.save(ctx.state)) announce('Trình duyệt không lưu được tiến độ. Bạn vẫn có thể học trong phiên này.');
  }, 400);
  const save = () => saveSoon.flush();
  root.addEventListener('pagehide', () => { if (saveSoon.pending()) save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && saveSoon.pending()) save(); });

  // ---------------------------------------------------------------------------
  // Tiện ích giao diện
  // ---------------------------------------------------------------------------
  const face = (who, lv = 1) => A.face(who, lv);
  const level = () => Math.floor(ctx.state.game.exp / LEVEL_EXP) + 1;
  const crew = () => A.CREW[ctx.state.game.companion] || A.CREW.chiikawa;
  const starHTML = n => `<span class="stars" aria-label="${n} trên 3 sao">${[0, 1, 2].map(i => (i < n ? '★' : '<span class="off">★</span>')).join('')}</span>`;
  const title = (heading, description) => `<div class="page-title"><h1>${heading}</h1><p class="muted">${description}</p></div>`;
  const button = (label, action, extra = '', classes = '') => `<button class="btn ${classes}" data-action="${action}" ${extra}>${label}</button>`;
  const progress = (count, max, label) => `<div class="bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(count, max)}"><span style="width:${max ? 100 * Math.min(count, max) / max : 0}%"></span></div>`;
  const jp = (text, cls = '') => `<span class="jp ${cls}" lang="ja">${esc(text)}</span>`;
  const hasKanji = s => /[\p{Script=Han}]/u.test(s || '');
  const kanaOf = v => String(v.reading || '').replace(/[()（）～〜]/g, '');

  function announce(message) { $('#notice').textContent = message; }
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
  }
  function gainExp(n) {
    const before = level();
    ctx.state.game.exp += n;
    if (level() > before) { toast('🎉 Lên cấp ' + level() + '! ' + crew().name + ' mạnh hơn rồi'); announce('Lên cấp ' + level()); }
  }

  // ---------------------------------------------------------------------------
  // Số liệu suy ra từ trạng thái
  // ---------------------------------------------------------------------------
  const quizEvents = () => ctx.state.events.filter(e => e.kind === 'quiz');
  const rate = items => (items.length ? Math.round(100 * items.filter(i => i.correct).length / items.length) : null);
  const activeDays = () => new Set(ctx.state.events.map(e => e.day));
  const streakDays = () => U.streak(activeDays());
  function dayCounts() {
    const counts = new Map();
    for (const e of ctx.state.events) if (e.kind !== 'pomo') counts.set(e.day, (counts.get(e.day) || 0) + 1);
    return counts;
  }
  const todayCount = () => dayCounts().get(U.dayKey()) || 0;
  const dueIds = () => SRS.dueIds(ctx.state.cards).filter(id => ctx.db.vocab.has(id));
  const mondaiPct = m => Q.averageBest(ctx.db.allSetIds(m), ctx.state.game.bestSet);
  const islandStars = m => Q.starsFor(mondaiPct(m));
  const setBest = id => ctx.state.game.bestSet[id];
  function nextIsland() {
    for (let m = 1; m <= 5; m++) if (islandStars(m) < 3) return m;
    return 0;
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------
  function hud() {
    const s = ctx.state, exp = s.game.exp % LEVEL_EXP, due = ctx.db ? dueIds().length : 0;
    $('#brandFace').innerHTML = face(s.game.companion, level());
    $('#hud').innerHTML = `
      <span class="chip lv" title="${exp}/${LEVEL_EXP} EXP tới cấp sau">Lv.${level()} <span class="xp" aria-hidden="true"><span style="width:${exp}%"></span></span></span>
      <span class="chip berry" title="Berry kiếm được khi phá đảo">🪙 ${s.game.berry}</span>
      <span class="chip" title="Chuỗi ngày học liên tiếp">🔥 ${streakDays()}</span>
      ${due ? `<button class="chip" data-page="flash" title="Thẻ đến hạn ôn">🃏 ${due}</button>` : ''}
      <button class="mode-icon" data-page="settings" aria-label="Cài đặt">⚙️</button>
      <button id="theme" class="mode-icon" aria-label="${s.settings.dark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}">${s.settings.dark ? '☀️' : '🌙'}</button>`;
  }

  // ---------------------------------------------------------------------------
  // Hải đồ
  // ---------------------------------------------------------------------------
  function islandCard(m, side) {
    const isle = A.ISLANDS[m], info = ctx.db.mondai[m].info, stars = islandStars(m);
    const nSets = ctx.db.allSetIds(m).length, nQ = ctx.db.questionsOf(m).length;
    const acc = rate(quizEvents().filter(e => e.mondai === m));
    return `<button class="island m${m} ${side}" data-action="island" data-mode="${m}" aria-label="Mondai ${m}, ${esc(info.vi)}. ${nSets} đề, ${nQ} câu. ${stars} sao">
      ${nextIsland() === m ? '<span class="here">⛵ Thuyền đang ở đây</span>' : ''}
      <span class="isle-badge"><span class="face">${face(isle.host, 2)}</span><span class="flag" aria-hidden="true">${isle.flag}</span></span>
      <span class="isle-info"><span class="kicker">MONDAI ${m} · ${isle.name.toUpperCase()}</span>
        <h3>${esc(info.vi)} ${jp(info.ja)}</h3>
        <p>${esc(info.task)} ${jp(isle.example)}</p></span>
      <span class="isle-side">${starHTML(stars)}<span class="tag">${nSets} đề · ${nQ} câu</span><small class="muted">${acc === null ? 'Chưa ghé' : acc + '% đúng'}</small></span>
    </button>`;
  }

  function seaMap() {
    const sides = [null, 'l', 'c', 'r', 'c', 'l'];
    const cleared = m => islandStars(m) > 0;
    return `<div class="sea-map"><div class="route">
      ${[1, 2, 3, 4, 5].map(m => (m > 1 ? `<div class="hop" aria-hidden="true"><i class="${cleared(m - 1) ? 'done' : ''}"></i></div>` : '') + islandCard(m, sides[m])).join('')}
      <div class="hop" aria-hidden="true"><i class="${cleared(5) ? 'done' : ''}"></i></div>
      <button class="island boss c" data-action="mock" aria-label="Thi thử như đề thật, 35 câu, ${Q.MOCK_MINUTES} phút">
        <span class="isle-badge"><span class="face">${face(A.BOSS.host, 3)}</span><span class="flag" aria-hidden="true">${A.BOSS.flag}</span></span>
        <span class="isle-info"><span class="kicker">TRẬN TRÙM · ${A.BOSS.name.toUpperCase()}</span><h3>Thi thử như đề thật</h3><p>35 câu · ${Q.MOCK_MINUTES} phút · Mondai 1–5: 8 / 6 / 11 / 5 / 5 câu</p></span>
        <span class="isle-side">${starHTML(Q.starsFor(ctx.state.game.boss))}<span class="tag">${ctx.state.game.boss ? 'Kỷ lục ' + ctx.state.game.boss + '%' : 'Khiêu chiến!'}</span></span>
      </button>
    </div></div>`;
  }

  function metrics() {
    const today = todayCount(), goal = ctx.state.settings.goal, accuracy = rate(quizEvents());
    return `<div class="metrics">
      <div class="panel metric"><span class="small muted">📜 Nhật ký hôm nay</span><strong>${today}/${goal}</strong><small class="muted">${today >= goal ? 'Hoàn thành mục tiêu! 🎉' : 'lượt học'}</small>${progress(today, goal, 'Mục tiêu hôm nay')}</div>
      <div class="panel metric"><span class="small muted">🔥 Chuỗi học</span><strong>${streakDays()}</strong><small class="muted">ngày liên tiếp</small></div>
      <div class="panel metric"><span class="small muted">🎯 Độ chính xác</span><strong>${accuracy === null ? '—' : accuracy + '%'}</strong><small class="muted">trắc nghiệm</small></div>
      <div class="panel metric"><span class="small muted">🃏 Thẻ đến hạn</span><strong>${dueIds().length}</strong><small class="muted">${Object.keys(ctx.state.cards).length} thẻ trong rương</small></div>
    </div>`;
  }

  function home() {
    const c = crew(), next = nextIsland(), due = dueIds().length;
    const buddy = face(ctx.state.game.companion, level()).replace('<svg ', '<svg width="64" height="64" ');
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

  function practice() {
    const s = ctx.session;
    return `${title('⚔️ Luyện tập', 'Chọn một đảo (mondai) để làm theo từng đề, hoặc thi thử như đề thật.')}
      <div class="panel row"><span>🏴‍☠️ <b>Thi thử như đề thật</b> · 35 câu · ${Q.MOCK_MINUTES} phút · lấy ngẫu nhiên từ toàn bộ ngân hàng câu hỏi</span>
      ${button('Bắt đầu thi thử', 'mock', '', 'primary')}</div>
      <div class="section stack">${tiles()}<div id="practiceMsg" role="status"></div>${s && !s.finished ? button('▶ Tiếp tục phiên đang làm: ' + esc(s.label), 'resume', '', 'primary') : ''}</div>`;
  }

  function setTile(set) {
    const best = setBest(set.id);
    const done = best != null;
    return `<button class="set-tile m${set.mondai} ${done ? 'done' : ''}" data-action="set" data-id="${esc(set.id)}">
      <strong>${esc(set.title)}</strong>
      <small class="muted">${set.questions.length} câu</small>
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
  // Phiên làm bài
  // ---------------------------------------------------------------------------
  function startSession(opts) {
    if (!opts.questions.length) { toast('Không có câu hỏi nào'); return; }
    clearInterval(timer);
    ctx.session = Object.assign({
      index: 0, answers: [], run: 0, best: 0, exp: 0, finished: false, expired: false, startedAt: Date.now(),
      deadline: opts.timed ? Date.now() + Q.MOCK_MINUTES * 60000 : null
    }, opts);
    if (opts.timed) timer = setInterval(tick, 250);
    navigate('quiz');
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
    startSession({ kind: 'retry', mondai: null, questions, host: ctx.state.game.companion, label });
  }

  function timeLabel() {
    const seconds = Math.max(0, Math.ceil((ctx.session.deadline - Date.now()) / 1000));
    return U.pad2(Math.floor(seconds / 60)) + ':' + U.pad2(seconds % 60);
  }
  function tick() {
    const s = ctx.session;
    if (!s || !s.timed || s.finished) return;
    if (Date.now() >= s.deadline) { finish(true); return; }
    const clock = $('#clock');
    if (clock) clock.textContent = timeLabel();
  }

  /** Câu hỏi: Mondai 1/2/4 gạch chân từ được hỏi, Mondai 3 tô chỗ trống, Mondai 5 chỉ là từ khoá */
  function promptHTML(q) {
    if (q.mondai === 3) return esc(q.prompt).replace(/（　）/g, '<span class="blank">（　　）</span>');
    if (q.mondai === 5) return `<span class="keyword">${esc(q.prompt)}</span>`;
    const parts = Q.splitHighlight(q.prompt, q.target);
    return parts ? esc(parts[0]) + '<u>' + esc(parts[1]) + '</u>' + esc(parts[2]) : esc(q.prompt);
  }
  function choiceHTML(q, text) {
    if (q.mondai !== 5) return esc(text);
    const parts = Q.splitHighlight(text, q.prompt, true);
    return parts ? esc(parts[0]) + '<u>' + esc(parts[1]) + '</u>' + esc(parts[2]) : esc(text);
  }

  /** Giải thích sau khi trả lời: từ vựng đã nối (cách đọc, Hán Việt, nghĩa, từ gần nghĩa, ví dụ) + nút nghe / nét viết */
  function explainHTML(q) {
    const v = q.vocab && ctx.db.vocab.get(q.vocab);
    const correct = q.choices[q.answer - 1];
    const say = v ? kanaOf(v) : q.mondai === 1 ? correct : q.mondai === 2 ? q.target : correct;
    const strokes = Q.strokeWord(q, v);
    let body = `<p><strong>Đáp án đúng: ${NUM[q.answer - 1]}</strong> <span class="jp" lang="ja">${choiceHTML(q, correct)}</span></p>`;
    if (v) {
      body += `<div class="explain"><p>${jp(v.kanji, 'head')} ${v.kanji !== kanaOf(v) ? jp(v.reading) : ''}${v.hanViet ? ` · <b>${esc(v.hanViet)}</b>` : ''}</p>
        <p>${esc(v.meaning)}</p>
        ${v.synonym ? `<p>≒ ${jp(v.synonym.word)}${v.synonym.reading ? ` (${jp(v.synonym.reading)})` : ''}${v.synonym.meaning ? ` · ${esc(v.synonym.meaning)}` : ''}</p>` : ''}
        ${v.examples ? `<p class="example">${jp(v.examples[0].ja)}</p>${v.examples[0].vi ? `<p class="muted small">${esc(v.examples[0].vi)}</p>` : ''}` : ''}</div>`;
    }
    const actions = [button('♪ Nghe', 'say', `data-say="${esc(say)}"`, 'ghost'),
      strokes ? button('✍️ Nét viết', 'strokes', `data-word="${esc(strokes)}"`, 'ghost') : '',
      v && !ctx.state.cards[v.id] ? button('🃏 Vào rương', 'add', `data-id="${esc(v.id)}"`, 'ghost') : ''].join('');
    return body + `<div class="row explain-actions">${actions}</div>`;
  }

  function quiz() {
    const s = ctx.session;
    if (!s || s.finished) return s ? results() : practice();
    const { index, questions, run, timed, label, answers } = s, q = questions[index], answered = answers[index];
    const c = crew(), info = ctx.db.mondai[q.mondai].info;
    const back = s.kind === 'set' || s.kind === 'random' ? `<button class="plain" data-action="island" data-mode="${s.mondai}">← Về đảo</button>` : '<button class="plain" data-action="practice">← Về bến</button>';
    return `<div class="narrow stack">
      <div class="row">${back}<strong>${esc(label)}</strong></div>
      <div class="panel"><div class="row"><strong>Câu ${index + 1}/${questions.length}</strong><span class="combo">${run >= 2 ? '🔥 Combo x' + run : 'Đúng liên tiếp: ' + run}</span>${timed ? `<strong>⏱️ <span id="clock">${timeLabel()}</span></strong>` : `<span class="small muted">+${s.exp} EXP</span>`}</div>${progress(index + (answered ? 1 : 0), questions.length, 'Tiến độ bài làm')}</div>
      <section class="panel quiz-panel" aria-labelledby="quizPrompt">
        <div class="quiz-head"><span class="face">${face(A.ISLANDS[q.mondai].host, 2)}</span><p class="muted"><strong>Mondai ${q.mondai}</strong> · ${esc(info.task)}${q.years ? ` <span class="tag">${q.years.join(' · ')}</span>` : ''}</p></div>
        <h1 id="quizPrompt" class="prompt jp m${q.mondai}" lang="ja" tabindex="-1">${promptHTML(q)}</h1>
        <div class="answers ${q.mondai === 5 ? 'sentences' : ''}">
        ${q.choices.map((choice, i) => {
          const n = i + 1;
          const style = answered ? (n === q.answer ? 'right' : n === answered.choice ? 'wrong' : '') : '';
          return `<button class="answer ${style}" data-action="answer" data-choice="${n}" ${answered ? 'disabled' : ''}><span aria-hidden="true">${NUM[i]}</span><span class="sr">Phương án ${n}. </span><span class="jp" lang="ja">${choiceHTML(q, choice)}</span>${style ? `<span aria-label="${style === 'right' ? 'Đáp án đúng' : 'Bạn chọn sai'}">${style === 'right' ? '✓' : '✕'}</span>` : ''}</button>`;
        }).join('')}</div>
        ${answered ? `<div class="feedback ${answered.correct ? 'right' : 'wrong'}"><span class="face">${face(ctx.state.game.companion, level())}</span><div class="stack" style="gap:6px"><p><strong>${answered.correct ? 'Chính xác! +10 EXP' : 'Chưa chính xác'}</strong> <span class="muted small">${c.name}: “${esc(answered.say)}”</span></p>${explainHTML(q)}</div></div>` : ''}
        <div class="row quiz-actions"><small class="muted">Phím tắt 1–4 · Enter để sang câu</small><div>
        ${timed && (!answered || index + 1 < questions.length) ? button('Nộp bài', 'submit') : ''}
        ${answered ? button(index + 1 === questions.length ? 'Xem kết quả' : 'Câu tiếp theo →', 'next', 'id="next"', 'primary') : ''}</div></div>
      </section></div>`;
  }

  function playFeedback(correct) {
    const st = ctx.state.settings;
    if (!correct && st.vibrate && navigator.vibrate) navigator.vibrate(80);
    if (!st.sound) return;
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
    if (s.timed && Date.now() >= s.deadline) { finish(true); return; }
    const q = s.questions[s.index], correct = Q.isCorrect(q, choice), c = crew();
    s.answers[s.index] = { choice, correct, say: U.pick(correct ? c.ok : c.ng) };
    s.run = correct ? s.run + 1 : 0;
    s.best = Math.max(s.best, s.run);
    const gain = correct ? 10 + (s.run >= 3 ? 5 : 0) : 2;
    s.exp += gain;
    gainExp(gain);
    if (correct && root.N3Pomo) root.N3Pomo.growTree(5);
    if (correct && s.run >= 3 && s.run % 3 === 0) toast('🔥 Combo x' + s.run + '! +5 EXP thưởng');
    ctx.state.events.push({ day: U.dayKey(), kind: 'quiz', mondai: q.mondai, qid: q.id, correct, selected: q.choices[choice - 1], expected: q.choices[q.answer - 1] });
    // Câu sai: từ vựng liên quan tự vào rương flashcard để ôn
    if (!correct && q.vocab && ctx.db.vocab.has(q.vocab) && !ctx.state.cards[q.vocab]) ctx.state.cards[q.vocab] = SRS.newCard(Date.now() - 1);
    saveSoon();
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
    s.finished = true;
    s.expired = expired;
    s.finishedAt = Date.now();
    const { pct } = Q.score(s.questions, s.answers);
    const stars = Q.starsFor(pct), g = ctx.state.game;
    let prev = Infinity;
    if (s.kind === 'set') { prev = Q.starsFor(g.bestSet[s.setId] || 0); g.bestSet[s.setId] = Math.max(g.bestSet[s.setId] || 0, pct); }
    if (s.kind === 'mock') { prev = Q.starsFor(g.boss); g.boss = Math.max(g.boss, pct); }
    s.newStars = stars > prev;
    s.loot = s.kind === 'set' || s.kind === 'mock' ? stars * (s.kind === 'mock' ? 40 : 20) + (s.newStars ? 50 : 0) : stars * 10;
    g.berry += s.loot;
    if (stars === 3 && s.newStars) { g.fert += 1; s.fertBonus = 1; }
    save();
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
    const minutes = Math.max(1, Math.round(((s.finishedAt || Date.now()) - s.startedAt) / 60000));
    return `<div class="narrow stack">
      <div class="panel result-hero"><span class="face">${face(stars ? host : ctx.state.game.companion, level())}</span>
        <p class="muted">${expired ? 'Đã hết giờ. Bài được nộp tự động.' : esc(s.label)}</p>
        ${starHTML(stars)}<h1>${correct}/${questions.length} câu đúng</h1>
        <p>${msg}</p>
        <div class="loot"><span class="chip lv">+${s.exp} EXP</span><span class="chip berry">🪙 +${s.loot} berry</span>${s.newStars ? '<span class="chip">⭐ Kỷ lục mới</span>' : ''}${s.fertBonus ? '<span class="chip">🧴 +1 phân bón</span>' : ''}</div>
        <p class="small muted">${pct}% chính xác · Combo dài nhất: ${best} · Chưa trả lời: ${questions.length - answered} · ${minutes} phút</p>
      </div>
      ${review.length ? `<div class="panel"><h3>📌 Câu cần ôn (từ liên quan đã vào rương flashcard)</h3><ol class="list review-list">${review.map(([q, i]) => `<li>
        <p><span class="tag">Mondai ${q.mondai}</span> <span class="jp" lang="ja">${promptHTML(q)}</span> · <span class="muted">${answers[i] ? 'Bạn chọn ' + NUM[answers[i].choice - 1] : 'Chưa trả lời'}</span></p>
        ${explainHTML(q)}</li>`).join('')}</ol></div>` : ''}
      <div class="row">${button('🗺️ Về hải đồ', 'home')}${s.mondai ? button('🏝️ Về đảo', 'island', `data-mode="${s.mondai}"`) : ''}${review.length ? button('🔁 Làm lại ' + review.length + ' câu sai', 'retry', '', 'primary') : next ? button('⛵ ' + esc(next.title), 'set', `data-id="${esc(next.id)}"`, 'primary') : ''}</div></div>`;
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
    for (const [id, card] of Object.entries(ctx.state.cards)) if (ctx.db.vocab.has(id)) counts[SRS.badge(card)]++;
    return `<div class="srs-row">${counts.map((n, i) => `<div class="srs-cell"><small>${SRS_BADGE[i]}</small><strong>${n}</strong></div>`).join('')}</div>`;
  }
  function flashBack(word) {
    return `<span class="reading jp" lang="ja">${esc(word.reading)}</span><span class="jp" lang="ja" style="font-size:22px">${esc(word.kanji)}</span>
      <strong>${esc(word.hanViet)}${word.hanViet ? ' · ' : ''}${esc(word.meaning)}</strong>
      ${word.synonym ? `<span>≒ ${jp(word.synonym.word)}${word.synonym.meaning ? ' · ' + esc(word.synonym.meaning) : ''}</span>` : ''}
      ${word.examples ? `<span class="jp" lang="ja">${esc(word.examples[0].ja)}</span>${word.examples[0].vi ? `<span class="small">${esc(word.examples[0].vi)}</span>` : ''}` : ''}
      <small>Bấm để xem mặt trước</small>`;
  }
  function flashView() {
    const { due, word } = currentFlash(), c = crew();
    const unseen = ctx.db.vocab.size - Object.keys(ctx.state.cards).filter(id => ctx.db.vocab.has(id)).length;
    const card = word && ctx.state.cards[word.id];
    return `<div class="narrow stack">${title('🃏 Rương flashcard', due.length + ' thẻ đến hạn ôn · lặp lại ngắt quãng, nhớ càng lâu khoảng cách càng dài')}
      ${srsSummary()}
      ${word ? `<button class="flash" id="flashCard" data-action="flip" aria-pressed="${ctx.flipped}">
        <small>Mondai ${word.mondai} · ${SRS_BADGE[SRS.badge(card)]}</small>
        ${ctx.flipped ? flashBack(word) : `<span class="big jp" lang="ja">${esc(word.kanji)}</span><small>Bấm để lật · phím cách</small>`}</button>
        <div class="row">${button('← Chưa nhớ', 'review', 'data-remember="0"')}<span class="row" style="gap:6px">${button('♪', 'say', `data-say="${esc(kanaOf(word))}" aria-label="Phát âm"`)}${hasKanji(word.kanji) ? button('✍️', 'strokes', `data-word="${esc(word.kanji)}" aria-label="Nét viết"`) : ''}</span>${button('Nhớ rồi →', 'review', 'data-remember="1"', 'primary')}</div>
        <p class="muted small">Vuốt hoặc dùng phím mũi tên trái/phải để đánh giá. Mỗi thẻ ôn +3 EXP.</p>` :
      `<div class="panel buddy"><span class="face">${face(ctx.state.game.companion, level())}</span><div class="stack"><p><strong>${c.name}:</strong> Rương trống rồi~ Hết thẻ đến hạn!</p>
        <div class="row" style="justify-content:flex-start">${unseen ? `<label>Thêm 10 thẻ mới từ <select id="addFrom">${[1, 2, 3, 4, 5].map(m => `<option value="${m}">Mondai ${m} · ${esc(ctx.db.mondai[m].info.vi)}</option>`).join('')}</select></label>${button('+ Thêm thẻ', 'add-batch', '', 'primary')}` : ''}${button('Tra thêm từ', 'dict')}</div></div></div>`}</div>`;
  }
  function review(remembered) {
    const { word } = currentFlash();
    if (!word) return;
    ctx.state.cards[word.id] = SRS.review(ctx.state.cards[word.id], remembered);
    ctx.state.events.push({ day: U.dayKey(), kind: 'flash', vocab: word.id, correct: remembered });
    gainExp(3);
    if (root.N3Pomo) root.N3Pomo.growTree(3);
    saveSoon();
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
    if (ctx.flipped && ctx.state.settings.auto) speak(kanaOf(word));
  }

  // ---------------------------------------------------------------------------
  // Phát âm (Web Speech API)
  // ---------------------------------------------------------------------------
  function speak(text) {
    if (!text) return;
    if (!('speechSynthesis' in root)) { announce('Trình duyệt chưa hỗ trợ phát âm.'); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('ja'));
    if (voice) u.voice = voice;
    u.onerror = e => { if (e.error !== 'canceled' && e.error !== 'interrupted') announce('Không phát được âm tiếng Nhật.'); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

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
        const card = ctx.state.cards[w.id];
        const when = [...(w.years || []), ...(w.periods || [])].join(', ');
        return `<article class="panel entry m${w.mondai}"><div class="row"><div><span class="tag">Mondai ${w.mondai}</span>${when ? ` <span class="small muted">${esc(when)}</span>` : ''}${w.tags ? ` <span class="small muted">· ${esc(w.tags.join(', '))}</span>` : ''}
          <h2 class="jp head" lang="ja">${esc(w.kanji)}</h2><p>${jp(w.reading)} · ${esc(w.romaji)}</p></div>
          <div class="row" style="gap:6px">${button('♪', 'say', `data-say="${esc(kanaOf(w))}" aria-label="Phát âm"`)}${hasKanji(w.kanji) ? button('✍️ Nét viết', 'strokes', `data-word="${esc(w.kanji)}"`) : ''}${button(card ? SRS_BADGE[SRS.badge(card)] : '+ Vào rương', 'add', `data-id="${esc(w.id)}" ${card ? 'disabled' : ''}`)}</div></div>
          <p><strong>${esc(w.hanViet)}</strong>${w.hanViet ? ' · ' : ''}${esc(w.meaning)}</p>
          ${w.synonym ? `<p>≒ ${jp(w.synonym.word)}${w.synonym.reading ? ` (${jp(w.synonym.reading)})` : ''}${w.synonym.meaning ? ' · ' + esc(w.synonym.meaning) : ''}</p>` : ''}
          ${(w.examples || []).map(ex => `<p class="jp example" lang="ja">${esc(ex.ja)}</p>${ex.vi ? `<p class="muted">${esc(ex.vi)}</p>` : ''}`).join('')}</article>`;
      }).join('');
  }

  // ---------------------------------------------------------------------------
  // Nhật ký (thống kê)
  // ---------------------------------------------------------------------------
  function stats() {
    const quizE = quizEvents(), wrong = quizE.filter(e => !e.correct);
    const misses = new Map(), confusions = new Map();
    for (const e of wrong) {
      if (e.qid && ctx.db.questions.has(e.qid)) misses.set(e.qid, (misses.get(e.qid) || 0) + 1);
      if (e.selected && e.expected && [1, 2, 4].includes(e.mondai)) {
        const pair = JSON.stringify([e.expected, e.selected]);
        confusions.set(pair, (confusions.get(pair) || 0) + 1);
      }
    }
    const ranking = (map, n) => [...map].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
    const counts = dayCounts(), goal = ctx.state.settings.goal;
    return `${title('📜 Nhật ký hàng hải', 'Thói quen học, độ chính xác từng đảo và những câu cần ôn.')}${metrics()}
    <div class="section stack">
      <section class="panel"><h2>🗓️ Hoạt động 28 ngày</h2><p class="muted">Ô càng hồng càng nhiều lượt học. Từ cũ đến mới.</p><div class="strip" role="list">
      ${U.lastDays(28).map(date => { const n = counts.get(date) || 0; return `<span role="listitem" class="day" data-lv="${n ? (n >= goal ? 3 : n >= Math.ceil(goal / 2) ? 2 : 1) : 0}" title="${date}: ${n} lượt"><span class="sr">${date}, ${n} lượt học</span></span>`; }).join('')}</div></section>
      <section class="panel"><h2>🏝️ Độ chính xác theo đảo</h2>${[1, 2, 3, 4, 5].map(m => {
        const items = quizE.filter(e => e.mondai === m), percent = rate(items), info = ctx.db.mondai[m].info;
        return `<div class="setting"><div class="row"><span>${A.ISLANDS[m].flag} Mondai ${m} · ${esc(info.vi)} ${starHTML(islandStars(m))}</span><strong>${percent === null ? 'Chưa luyện' : percent + '% · ' + items.length + ' lượt'}</strong></div>${percent === null ? '' : progress(percent, 100, info.vi)}</div>`;
      }).join('')}</section>
      <section class="panel"><div class="row"><h2>👾 Câu hay sai</h2>${misses.size ? button('🔁 Làm lại các câu này', 'retry-misses', '', 'primary') : ''}</div>${misses.size ? `<ol class="list">${ranking(misses, 10).map(([id, n]) => {
        const q = ctx.db.questions.get(id);
        return `<li><span class="tag">M${q.mondai}</span> <span class="jp" lang="ja">${promptHTML(q)}</span> → <span class="jp" lang="ja">${esc(q.choices[q.answer - 1])}</span> · <b>sai ${n} lần</b></li>`;
      }).join('')}</ol>` : "<p class='muted'>Câu đã trả lời sai sẽ xuất hiện ở đây.</p>"}</section>
      <section class="panel"><h2>🔀 Cặp dễ nhầm</h2>${confusions.size ? `<p class="muted">Đáp án đúng → phương án đã chọn (Mondai 1, 2, 4)</p><ul class="list">${ranking(confusions, 8).map(([k, n]) => {
        const [expected, selected] = JSON.parse(k);
        return `<li><span class="jp" lang="ja">${esc(expected)} → ${esc(selected)}</span> · ${n} lần</li>`;
      }).join('')}</ul>` : "<p class='muted'>Cặp từ và cách đọc bị nhầm sẽ xuất hiện ở đây.</p>"}</section>
    </div>`;
  }
  function missQuestions() {
    const misses = new Map();
    for (const e of quizEvents()) if (!e.correct && e.qid && ctx.db.questions.has(e.qid)) misses.set(e.qid, (misses.get(e.qid) || 0) + 1);
    return [...misses].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => ctx.db.questions.get(id));
  }

  // ---------------------------------------------------------------------------
  // Cài đặt
  // ---------------------------------------------------------------------------
  function settings() {
    const s = ctx.state, idx = ctx.db.index;
    return `<div class="narrow stack">${title('⚙️ Cài đặt', 'Chọn bạn đồng hành, cá nhân hóa cách học và sao lưu tiến độ.')}
      <section class="panel stack"><h2>🐾 Bạn đồng hành</h2><p class="muted">Bạn đồng hành cổ vũ khi bạn trả lời và đội vương miện từ cấp 3.</p>
      <div class="crew">${Object.entries(A.CREW).map(([id, c]) => `<button data-action="crew" data-id="${id}" aria-pressed="${s.game.companion === id}"><span class="face">${face(id, s.game.companion === id ? level() : 1)}</span>${c.name}<span class="jp small" lang="ja">${c.jp}</span></button>`).join('')}</div></section>
      <section class="panel"><h2>Trải nghiệm</h2>
      ${[['dark', 'Giao diện tối (biển đêm)'], ['sound', 'Âm báo đúng/sai'], ['auto', 'Tự phát âm khi lật thẻ'], ['vibrate', 'Rung khi trả lời sai']].map(([key, label]) => `<label class="row setting">${label}<input type="checkbox" data-setting="${key}" ${s.settings[key] ? 'checked' : ''}></label>`).join('')}
      <label class="row setting">Mục tiêu mỗi ngày (lượt) <input type="number" data-setting="goal" min="1" max="200" step="1" value="${s.settings.goal}"></label></section>
      <section class="panel stack"><h2>📚 Dữ liệu đề</h2>
        <p class="muted">Phiên bản dữ liệu <b>${esc(idx.version)}</b> · ${ctx.db.vocab.size} từ vựng · ${idx.mondai.reduce((n, m) => n + m.questions, 0)} câu theo Mondai · ${idx.tongHop.questions} câu đề dự đoán.</p>
        <ul class="list small">${idx.mondai.map(m => `<li>Mondai ${m.mondai} ${jp(m.ja)} ${esc(m.vi)}: ${m.questions} câu / ${m.sets} đề · ${m.vocab} từ</li>`).join('')}</ul>
        <p class="small muted">Nét viết Kanji: dữ liệu <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer">KanjiVG</a> (CC BY-SA 3.0).</p></section>
      <section class="panel stack"><h2>💾 Sao lưu tiến độ</h2><p class="muted">${Store.failed() ? 'Trình duyệt chưa lưu được dữ liệu.' : 'Tiến độ và thẻ flashcard được lưu trong trình duyệt này.'} Xuất tệp để giữ một bản sao.</p>
      <div class="row" style="justify-content:flex-start">${button('Xuất tiến độ', 'export-save')}<label class="btn">Nhập tiến độ<input type="file" id="restore" accept=".json,application/json" class="sr"></label>${button('Xóa toàn bộ', 'reset')}</div><div id="saveStatus" role="status"></div></section></div>`;
  }
  function downloadJSON(name, value) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------------------------------------------------------------------------
  // Điều hướng & vẽ
  // ---------------------------------------------------------------------------
  Object.assign(ctx.pages, { home, practice, island, quiz, results, flash: flashView, dict: dictionary, stats, settings });

  function setTheme() {
    document.documentElement.dataset.theme = ctx.state.settings.dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = ctx.state.settings.dark ? '#1E2838' : '#FFF6EA';
  }
  function render() {
    setTheme();
    hud();
    if (!ctx.db) return;
    if (ctx.page === 'results' && !ctx.session) ctx.page = 'practice';
    if (ctx.page === 'island' && !ctx.db.mondai[ctx.param]) ctx.page = 'practice';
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
    ctx.page = next;
    if (param !== undefined) ctx.param = param;
    render();
    root.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------------------
  // Sự kiện
  // ---------------------------------------------------------------------------
  Object.assign(ctx.handlers, {
    island: el => navigate('island', Number(el.dataset.mode)),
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
      if (s.timed && Date.now() >= s.deadline) { finish(true); return; }
      if (s.index + 1 === s.questions.length) { finish(); return; }
      s.index++;
      render();
      const p = $('#quizPrompt');
      if (p) p.focus();
    },
    submit: () => finish(),
    retry: () => {
      const s = ctx.session;
      startRetry(s.questions.filter((_, i) => !(s.answers[i] && s.answers[i].correct)), '🔁 Làm lại câu sai');
    },
    'retry-misses': () => startRetry(missQuestions(), '👾 Ôn câu hay sai'),
    flip: () => { if (Date.now() > skipClickUntil) flip(); },
    review: el => review(el.dataset.remember === '1'),
    say: el => speak(el.dataset.say),
    strokes: el => root.N3Strokes.open(el.dataset.word),
    'stroke-close': () => root.N3Strokes.close(),
    'stroke-replay': () => root.N3Strokes.replay(),
    add: el => {
      const id = el.dataset.id;
      if (!ctx.db.vocab.has(id) || ctx.state.cards[id]) return;
      ctx.state.cards[id] = SRS.newCard(Date.now() - 1);
      save();
      hud();
      if (ctx.page === 'dict') { dictionaryResults(); $('#query').focus(); } else { el.disabled = true; el.textContent = '🃏 Đã vào rương'; }
      announce('Đã thêm vào rương flashcard.');
      toast('🃏 Đã cho vào rương');
    },
    'add-batch': () => {
      const m = Number($('#addFrom').value);
      const fresh = ctx.db.mondai[m].vocab.filter(w => !ctx.state.cards[w.id]).slice(0, 10);
      if (!fresh.length) { toast('Mondai ' + m + ' đã vào rương hết rồi'); return; }
      const now = Date.now() - 1;
      for (const w of fresh) ctx.state.cards[w.id] = SRS.newCard(now);
      save();
      render();
      toast('🃏 +' + fresh.length + ' thẻ Mondai ' + m);
    },
    'dict-filter': el => { ctx.dictMondai = Number(el.dataset.mode); render(); },
    crew: el => { ctx.state.game.companion = el.dataset.id; save(); render(); toast(A.CREW[el.dataset.id].hi); },
    'export-save': () => downloadJSON('haitrinh-n3-tien-do-' + U.dayKey() + '.json', ctx.state),
    reset: el => {
      if (Date.now() - resetArmed > 4000) { resetArmed = Date.now(); el.textContent = 'Bấm lần nữa để xóa'; return; }
      ctx.state = Store.base();
      save();
      ctx.session = null;
      navigate('home');
      toast('Đã xóa toàn bộ tiến độ');
    }
  });

  document.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) {
      // Bấm ra ngoài khung nét viết thì đóng
      if (event.target.id === 'strokeDialog') root.N3Strokes.close();
      return;
    }
    if (el.id === 'theme') { ctx.state.settings.dark = !ctx.state.settings.dark; save(); render(); }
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
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!data || typeof data !== 'object' || !Array.isArray(data.events) || typeof data.cards !== 'object') throw new Error();
        ctx.state = Store.normalize(data);
        save();
        render();
        toast('💾 Đã khôi phục tiến độ');
      } catch { $('#saveStatus').textContent = 'Tệp không phải bản sao lưu hợp lệ.'; }
      return;
    }
    const key = el.dataset.setting;
    if (!key) return;
    if (key === 'goal') {
      if (!el.checkValidity() || !el.value) { el.value = ctx.state.settings.goal; announce('Mục tiêu cần từ 1 đến 200.'); return; }
      ctx.state.settings.goal = Number(el.value);
    } else ctx.state.settings[key] = el.checked;
    save();
    setTheme();
    hud();
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if ($('#strokeDialog').open || event.target.matches('input,select,textarea,[contenteditable],a')) return;
    const s = ctx.session;
    if (ctx.page === 'quiz' && s && !s.finished) {
      const key = event.key.toLowerCase();
      if (!s.answers[s.index]) {
        const map = { 1: 1, 2: 2, 3: 3, 4: 4, a: 1, b: 2, c: 3, d: 4 };
        if (Object.prototype.hasOwnProperty.call(map, key)) { event.preventDefault(); recordAnswer(map[key]); }
      } else if (key === 'enter' && event.target.id !== 'next' && !event.target.closest('button')) { event.preventDefault(); ctx.handlers.next(); }
    } else if (ctx.page === 'flash') {
      if (event.key === ' ' && !event.target.closest('button')) { event.preventDefault(); flip(); }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); review(event.key === 'ArrowRight'); }
    }
  });
  app.addEventListener('pointerdown', event => {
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

  async function start() {
    setTheme();
    hud();
    try {
      ctx.db = await root.N3Data.load();
    } catch (err) {
      app.innerHTML = `<div class="panel narrow"><h2>Không tải được dữ liệu đề</h2><p class="muted">${esc(err.message)}</p><p class="small muted">Hãy mở trang qua máy chủ web (ví dụ <code>npm start</code>), không mở trực tiếp file.</p></div>`;
      return;
    }
    render();
  }

  root.N3App = Object.assign(ctx, { start, render, navigate, save, saveSoon, toast, announce, gainExp, level, crew, face, button, progress, title, starHTML, finish, recordAnswer, speak, quizEvents });
})(typeof window !== 'undefined' ? window : globalThis);
