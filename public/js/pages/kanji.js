/**
 * Trang "✍️ Luyện Kanji" (bản 2.1): luyện chữ ngoài câu hỏi — Tự viết Kanji + 2 mini game (Ghép đôi, Đua ghép thẻ).
 * Logic thuần ở lib/games.js; hộp thoại viết dùng lại js/strokes.js (N3Strokes.open). Nút ✍️ sau phần đáp án vẫn giữ ở app.js.
 *
 * ctx.param của trang 'kanji': null = màn chọn · 'match' = Ghép đôi · 'race' = Đua ghép thẻ.
 * Nguồn từ (Mondai 1–5, rương flashcard hoặc album "album:<id>" — bản 2.4.1) lưu theo máy ở Store.local.kanjiSrc.
 * Kỷ lục chỉ ghi khi nguồn là một Mondai (bundle.games.{match,race}[mondai]).
 */
(function (root) {
  'use strict';

  const U = root.N3Util, AL = root.N3Albums, G = root.N3Games, P = root.N3Progress, SRS = root.N3SRS, App = root.N3App, Store = root.N3Store;
  const { esc } = U;
  const $ = s => document.querySelector(s);
  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const WRITE_BATCH = 5;
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PAIR_KIND = { 1: 'Hán tự ↔ cách đọc', 2: 'cách đọc ↔ Hán tự', 3: 'Hán tự ↔ nghĩa', 4: 'từ ↔ từ gần nghĩa', 5: 'Hán tự ↔ nghĩa' };

  // Ván đang chơi (chỉ trong bộ nhớ — rời trang là bỏ)
  const game = { kind: null, st: null, src: null, busy: false, timer: null, result: null };

  // ---------------------------------------------------------------------------
  // Nguồn từ
  // ---------------------------------------------------------------------------
  const albumOf = s => (typeof s === 'string' && s.startsWith('album:') ? AL.get(B().albums, s.slice(6)) : null);
  // Album đã xoá (kể cả từ thiết bị khác) → về Mondai 1 và dọn localStorage
  const src = () => {
    const s = Store.local.kanjiSrc;
    if (s === 'srs' || /^[1-5]$/.test(s) || albumOf(s)) return s;
    if (s && s.startsWith('album:')) setSrc('1');
    return '1';
  };
  function setSrc(s) { Store.local.kanjiSrc = s; Store.saveLocal(); }
  function wordsOf(s) {
    const db = App.db, a = albumOf(s);
    if (s === 'srs') return Object.keys(B().srs).filter(id => db.vocab.has(id)).map(id => db.vocab.get(id));
    if (a) return AL.activeIds(a).filter(id => db.vocab.has(id)).map(id => db.vocab.get(id));
    return db.mondai[Number(s)].vocab;
  }
  const isMondai = s => /^[1-5]$/.test(s);
  const srcLabel = s => (s === 'srs' ? '🃏 Rương flashcard' : albumOf(s) ? '📁 ' + AL.displayName(albumOf(s)) : 'Mondai ' + s);
  const mondaiOf = s => (isMondai(s) ? Number(s) : null);
  const kindLine = s => (isMondai(s) ? PAIR_KIND[s] : 'mỗi từ ghép theo dạng Mondai của nó');

  // ---------------------------------------------------------------------------
  // Màn chọn
  // ---------------------------------------------------------------------------
  function bestLine(kind, s) {
    const m = mondaiOf(s);
    if (!m) return `<span class="muted">Không lưu kỷ lục với ${s === 'srs' ? 'rương flashcard' : 'album'}</span>`;
    const row = B().games[kind][m];
    if (!row) return '<span class="muted">Chưa có kỷ lục</span>';
    return kind === 'race' ? `${root.N3Art.uiIcon('trophy')} Kỷ lục: <b>${G.fmtSec(row.bestMs)} giây</b>` : `${root.N3Art.uiIcon('trophy')} Kỷ lục: <b>${row.bestErr} lỗi</b>`;
  }
  function hub() {
    const s = src(), words = wordsOf(s), table = G.kanjiTable(words), chars = table.map(t => t.ch);
    const sum = G.writingSummary(chars, B().writing);
    const nMatch = G.pairsFor(words, G.MATCH_PAIRS, Math.random).length, nRace = G.pairsFor(words, G.RACE_PAIRS, Math.random).length;
    const canMatch = nMatch >= G.SLOTS, canRace = nRace >= G.RACE_PAIRS;
    const srsCount = wordsOf('srs').length;
    const chips = ['1', '2', '3', '4', '5', 'srs'].map(k => `<button class="chip-btn" data-action="kt-src" data-src="${k}" aria-pressed="${k === s}">${k === 'srs' ? `${root.N3Art.uiIcon('chest')} Rương (${srsCount})` : 'Mondai ' + k}</button>`).join('')
      + AL.list(B().albums).map(a => { const k = 'album:' + a.id; return `<button class="chip-btn kt-album" data-action="kt-src" data-src="${esc(k)}" aria-pressed="${k === s}">${root.N3Art.uiIcon('album')} <span class="album-chip-name">${esc(a.name)}</span> (${a.count})</button>`; }).join('');
    // Nguồn ít từ (rương / album): ghi rõ vì sao nút bị tắt
    const why = (n, need) => (n < need ? `<p class="small kt-why">Cần ${need} cặp ghép được — nguồn này mới có ${n}.</p>` : '');
    const info = s === 'srs' ? `${srsCount} từ trong rương flashcard` : albumOf(s) ? `Album “${esc(AL.displayName(albumOf(s)))}” · ${words.length} từ` : `Mondai ${s} · ${esc(App.db.mondai[Number(s)].info.vi)} · ${words.length} từ`;
    const wall = table.map(({ ch, words: ws }) => {
      const r = B().writing[ch], best = r ? r.best || 0 : 0;
      const tip = ws.slice(0, 3).map(w => w.kanji).join('、');
      return `<button class="kt-ch jp s${r ? best : 'x'}" lang="ja" data-action="kt-write" data-ch="${esc(ch)}" title="${esc(tip)}" aria-label="${esc(ch)}: ${r ? best + ' sao, viết ' + r.n + ' lần' : 'chưa viết'}">${esc(ch)}</button>`;
    }).join('');
    return `<div class="stack">${App.title(root.N3Art.navIcon('kanji') + ' Luyện Kanji', 'Luyện chữ ngoài câu hỏi: tự viết từng nét và 2 trò ghép thẻ. Chọn nguồn từ rồi chọn cách luyện.')}
      <section class="panel stack kt-src"><h2 class="sr">Nguồn từ</h2>
        <div class="row chips" style="justify-content:flex-start">${chips}</div>
        <p class="muted small">${info} · ${table.length} chữ Kanji</p>
      </section>
      <div class="kt-modes">
        <section class="panel kt-mode"><h2>✍️ Tự viết</h2>
          <p class="muted small">Vẽ từng nét lên khung, web chấm thứ tự, hướng và vị trí nét.</p>
          <p class="kt-stat">Đã viết <b>${sum.written}</b>/${sum.total} chữ · <b>${sum.mastered}</b> chữ 3★</p>
          ${App.progress(sum.written, sum.total || 1, 'Số chữ đã viết')}
          ${App.button(`✍️ Viết ${Math.min(WRITE_BATCH, chars.length)} chữ`, 'kt-write-batch', chars.length ? '' : 'disabled', 'primary')}
          ${chars.length ? '' : '<p class="small kt-why">Nguồn này chưa có từ nào chứa chữ Kanji.</p>'}
        </section>
        <section class="panel kt-mode"><h2>${root.N3Art.uiIcon('puzzle')} Ghép đôi</h2>
          <p class="muted small">Nối ${G.MATCH_PAIRS} cặp (${esc(kindLine(s))}). 3 tim, không tính giờ.</p>
          <p class="kt-stat">${bestLine('match', s)}</p>
          ${App.button(root.N3Art.uiIcon('puzzle') + ' Chơi Ghép đôi', 'kt-play', `data-kind="match" ${canMatch ? '' : 'disabled'}`, 'primary')}
          ${why(nMatch, G.SLOTS)}
        </section>
        <section class="panel kt-mode"><h2>${root.N3Art.uiIcon('timer')} Đua ghép thẻ</h2>
          <p class="muted small">${G.RACE_PAIRS * 2} thẻ xáo lẫn, ghép càng nhanh càng tốt. Sai +1 giây.</p>
          <p class="kt-stat">${bestLine('race', s)}</p>
          ${App.button(root.N3Art.uiIcon('timer') + ' Chơi Đua ghép', 'kt-play', `data-kind="race" ${canRace ? '' : 'disabled'}`, 'primary')}
          ${why(nRace, G.RACE_PAIRS)}
        </section>
      </div>
      ${!isMondai(s) && !canRace ? `<p class="panel muted">${s === 'srs' ? 'Rương' : 'Album'} còn ít từ để chơi. Thêm từ ở ${App.button(root.N3Art.uiIcon('chest') + ' Flashcard', 'flash-go')} hoặc ${App.button(root.N3Art.uiIcon('dict') + ' Từ điển', 'dict')}.</p>` : ''}
      <section class="panel stack"><div class="row"><h2>🀄 Bảng chữ (${table.length})</h2>
        <span class="small muted kt-legend"><span class="kt-dot sx"></span>chưa viết <span class="kt-dot s1"></span>1★ <span class="kt-dot s2"></span>2★ <span class="kt-dot s3"></span>3★</span></div>
        <p class="muted small">Bấm một chữ để viết riêng chữ đó.</p>
        ${table.length ? `<div class="kt-wall">${wall}</div>` : '<p class="muted">Nguồn này không có chữ Kanji.</p>'}
      </section></div>`;
  }

  // ---------------------------------------------------------------------------
  // Ván chơi
  // ---------------------------------------------------------------------------
  /**
   * Bắt đầu ván. opts (tuỳ chọn, dùng cho vòng tổng hợp của Lộ trình — js/pages/path.js):
   *   { words, pairs, mondai, label, onDone(result), next(), nextLabel, exitLabel, exit() }
   */
  function start(kind, opts) {
    const o = opts || null, s = o ? String(o.mondai) : src(), words = o && o.words ? o.words : wordsOf(s);
    stopTimer();
    game.kind = kind; game.src = s; game.opts = o; game.result = null; game.busy = false;
    if (kind === 'match') game.st = G.matchCreate(G.pairsFor(words, (o && o.pairs) || G.MATCH_PAIRS));
    else { game.st = G.raceCreate(G.pairsFor(words, (o && o.pairs) || G.RACE_PAIRS), Date.now()); game.timer = setInterval(paintClock, 100); }
    game.entering = true;          // vừa bấm "Chơi" (kể cả từ trang Lộ trình) → không coi là "vào lại trang"
    App.navigate('kanji', kind);
    game.entering = false;
    const first = $('#ktBoard button:not([disabled])');
    if (first) first.focus();
    App.announce(kind === 'match' ? 'Bắt đầu Ghép đôi. Chọn một thẻ bên trái rồi thẻ nối với nó bên phải.' : 'Bắt đầu Đua ghép thẻ. Đồng hồ đang chạy.');
  }
  const label = () => (game.opts && game.opts.label) || srcLabel(game.src);
  function stopTimer() { if (game.timer) { clearInterval(game.timer); game.timer = null; } }
  const playing = () => App.page === 'kanji' && (App.param === 'match' || App.param === 'race') && game.st && !game.st.done;

  const card = (side, text, ja, attrs, cls) =>
    `<button class="kt-card ${ja ? 'jp' : 'vi'} ${cls || ''} ${text.length > 9 ? 'long' : ''}" ${ja ? 'lang="ja"' : ''} ${attrs}>${esc(text)}</button>`;

  function matchBoard() {
    const st = game.st, rows = [];
    for (let i = 0; i < G.SLOTS; i++) {
      const cell = (side, p) => {
        if (p == null) return '<span class="kt-card empty" aria-hidden="true"></span>';
        const face = st.pairs[p][side], sel = st.sel && st.sel.side === side && st.sel.slot === i;
        return card(side, face.text, face.ja, `data-action="kt-pick" data-side="${side}" data-slot="${i}" aria-pressed="${!!sel}"`);
      };
      rows.push(cell('a', st.left[i]), cell('b', st.right[i]));
    }
    return rows.join('');
  }
  function raceBoard() {
    const st = game.st;
    return st.cards.map((c, i) => {
      if (c.gone) return '<span class="kt-card gone" aria-hidden="true"></span>';
      const face = st.pairs[c.pair][c.side];
      return card(c.side, face.text, face.ja, `data-action="kt-pick" data-i="${i}" aria-pressed="${st.sel === i}"`);
    }).join('');
  }
  function hearts(n) { return `<span class="kt-hearts" aria-label="Còn ${n} tim">${[0, 1, 2].map(i => root.N3Art.heartIcon(i < n)).join('')}</span>`; }

  function play() {
    const kind = App.param, st = game.st;
    if (!st || game.kind !== kind) { App.param = null; return hub(); }
    if (game.result) return resultView();
    if (kind === 'race' && !st.done && !game.timer) game.timer = setInterval(paintClock, 100);   // quay lại ván đang chơi
    const head = kind === 'match'
      ? `<span class="tag">${root.N3Art.richLabel(label())}</span>${hearts(st.hearts)}<span class="kt-count"><b>${st.solved}</b>/${st.pairs.length}</span>`
      : `<span class="tag">${root.N3Art.richLabel(label())}</span><span class="kt-clock" aria-live="off">${root.N3Art.uiIcon('timer')} <span id="ktClock">${G.fmtSec(G.raceTime(st, Date.now()))}s</span></span><span class="kt-count"><b>${st.pairs.length - st.left}</b>/${st.pairs.length}</span>`;
    return `<div class="stack kt-play">
      <div class="row kt-head"><h1>${kind === 'match' ? root.N3Art.uiIcon('puzzle') + ' Ghép đôi' : root.N3Art.uiIcon('timer') + ' Đua ghép thẻ'}</h1>${App.button('✕ Thoát', 'kt-exit')}</div>
      <div class="row kt-bar">${head}</div>
      ${kind === 'match' ? App.progress(st.solved, st.pairs.length, 'Số cặp đã ghép') : ''}
      <div id="ktBoard" class="kt-board ${kind}" role="group" aria-label="${kind === 'match' ? 'Hai cột thẻ: trái và phải' : 'Lưới thẻ'}">${kind === 'match' ? matchBoard() : raceBoard()}</div>
      <p class="muted small center">${kind === 'match' ? 'Chạm một thẻ bên trái rồi thẻ nối với nó bên phải (hoặc ngược lại).' : 'Chạm 2 thẻ cùng một cặp để xoá. Sai bị cộng 1 giây.'}</p>
    </div>`;
  }
  function paintBoard(focusSel) {
    const board = $('#ktBoard');
    if (!board) return;
    board.innerHTML = game.kind === 'match' ? matchBoard() : raceBoard();
    const bar = $('.kt-bar .kt-count');
    if (bar) bar.innerHTML = `<b>${game.kind === 'match' ? game.st.solved : game.st.pairs.length - game.st.left}</b>/${game.st.pairs.length}`;
    const h = $('.kt-hearts');
    if (h && game.kind === 'match') h.outerHTML = hearts(game.st.hearts);
    const pb = $('.kt-play .bar');
    if (pb && game.kind === 'match') pb.outerHTML = App.progress(game.st.solved, game.st.pairs.length, 'Số cặp đã ghép');
    const f = focusSel && (board.querySelector(focusSel) || board.querySelector('button'));
    if (f) f.focus();
  }
  function paintClock() {
    if (!playing() || game.kind !== 'race') { if (!(App.page === 'kanji' && App.param === 'race')) stopTimer(); return; }
    const c = $('#ktClock');
    if (c) c.textContent = G.fmtSec(G.raceTime(game.st, Date.now())) + 's';
  }
  function flash(selectors, cls, ms) {
    const els = selectors.map(sel => $('#ktBoard ' + sel)).filter(Boolean);
    els.forEach(el => el.classList.add(cls));
    return new Promise(r => setTimeout(() => { els.forEach(el => el.classList.remove(cls)); r(); }, reduced() ? Math.min(ms, 150) : ms));
  }
  function buzz() { if (S().vibrate && navigator.vibrate) navigator.vibrate(120); }

  async function pick(el) {
    if (game.busy || !game.st) return;
    const st = game.st;
    if (game.kind === 'match') {
      const side = el.dataset.side, slot = Number(el.dataset.slot);
      const res = G.matchPick(st, side, slot);
      const sel = (s, i) => `[data-side="${s}"][data-slot="${i}"]`;
      if (res.kind === 'select' || res.kind === 'unselect') { if (root.N3FX) root.N3FX.tap(); paintBoard(sel(side, slot)); return; }
      if (res.kind === 'correct') {
        game.busy = true;
        if (root.N3FX) root.N3FX.ok(st.solved);
        const ok = st.pairs[res.pair];
        App.announce('Đúng: ' + ok.a.text + ' — ' + ok.b.text);
        await flash([sel('a', res.slots.a), sel('b', res.slots.b)], 'ok', 380);
        game.busy = false;
        if (st.done) { finish(); return; }
        paintBoard(res.wave ? 'button' : sel(side, slot));
        if (res.wave && !reduced()) {
          document.querySelectorAll('#ktBoard button.kt-card').forEach(x => x.classList.add('in'));
        }
        return;
      }
      if (res.kind === 'wrong') {
        game.busy = true; buzz();
        if (root.N3FX) root.N3FX.bad();
        paintBoard();
        App.announce('Chưa đúng. Còn ' + st.hearts + ' tim.');
        await flash([sel('a', res.slots.a), sel('b', res.slots.b)], 'bad', 400);
        game.busy = false;
        const f = $('#ktBoard ' + sel(side, slot));
        if (f) f.focus();
      }
      return;
    }
    // Đua ghép thẻ
    const i = Number(el.dataset.i), res = G.racePick(st, i, Date.now());
    const sel = k => `[data-i="${k}"]`;
    if (res.kind === 'select' || res.kind === 'unselect') { if (root.N3FX) root.N3FX.tap(); paintBoard(sel(i)); return; }
    if (res.kind === 'correct') {
      game.busy = true;
      if (root.N3FX) root.N3FX.ok(st.pairs.length - st.left);
      await flash(res.cards.map(sel), 'ok', 220);
      game.busy = false;
      if (st.done) { finish(); return; }
      paintBoard();
      const next = $('#ktBoard button');
      if (next) next.focus();
      return;
    }
    if (res.kind === 'wrong') {
      game.busy = true; buzz();
      if (root.N3FX) root.N3FX.bad();
      paintBoard();
      App.announce('Sai, cộng 1 giây.');
      paintClock();
      await flash(res.cards.map(sel), 'bad', 400);
      game.busy = false;
      const f = $('#ktBoard ' + sel(i));
      if (f) f.focus();
    }
  }

  // ---------------------------------------------------------------------------
  // Kết thúc ván: kỷ lục, thưởng, từ hay sai
  // ---------------------------------------------------------------------------
  function finish() {
    stopTimer();
    const st = game.st, m = game.opts && game.opts.noRecord ? null : mondaiOf(game.src);   // vòng tổng hợp (số cặp khác) không ghi kỷ lục
    const r = { kind: game.kind, record: false, exp: 0, berry: 0 };
    if (game.kind === 'match') {
      r.stars = G.matchStars(st);
      r.errors = st.errors;
      if (m) r.record = P.recordGame(B(), 'match', m, st.errors);
    } else {
      r.ms = G.raceTime(st, Date.now());
      r.errors = st.errors;
      if (m) {
        const had = !!B().games.race[m];
        r.record = P.recordGame(B(), 'race', m, r.ms);
        if (r.record && had) r.berry = 5;
      }
    }
    // Cân bằng EXP lần 2: mỗi ván 10 EXP, chỉ 5 ván đầu trong ngày. Nội tại: Luffy (ván trong Lộ trình) / Robin (Luyện Kanji)
    const crewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : 'luffy';
    const stage = root.N3CrewPage ? root.N3CrewPage.activeCrewStage() : 1;
    const k = (P.dayTotals(B(), U.dayKey()).kg || 0) + 1;
    const base = root.N3Economy.kanjiGameExp(k);
    r.exp = root.N3Crew ? root.N3Crew.applyPassive(crewId, stage, 'exp', base, { feature: game.opts ? 'path' : 'kanji' }) : base;
    r.k = k;
    r.capped = !base;
    App.addDaily('kg', 1);
    if (r.berry) App.addDaily('berry', r.berry);
    App.gainExp(r.exp);
    if (root.N3Pomo) root.N3Pomo.growTree(5);
    App.changed();
    if (game.opts && game.opts.onDone) game.opts.onDone(r);
    r.wrong = Object.entries(st.wrong).sort((x, y) => y[1] - x[1]).map(([id]) => id).filter(id => App.db.vocab.has(id));
    game.result = r;
    App.render();
    if (root.N3FX) { root.N3FX.win(); root.N3FX.confetti(r.record || r.stars === 3 ? 36 : 22); }
    const h = $('#ktResult');
    if (h) h.focus();
    App.announce(r.kind === 'match' ? `Xong! ${r.errors} lỗi.` : `Xong! ${G.fmtSec(r.ms)} giây.`);
  }
  function resultView() {
    const o = game.opts, r = game.result, c = App.crew(), m = mondaiOf(game.src);
    const row = m ? B().games[r.kind][m] : null;
    const main = r.kind === 'match'
      ? `<p class="kt-big">${r.errors === 0 ? 'Không sai lần nào!' : r.errors + ' lỗi'}</p>${App.starHTML(r.stars)}`
      : `<p class="kt-big">${G.fmtSec(r.ms)} giây</p><p class="muted small">${r.errors ? `gồm ${r.errors} giây phạt` : 'không bị phạt giây nào'}</p>`;
    const say = r.record ? (r.kind === 'race' ? 'Kỷ lục mới! Nhanh như gió luôn~' : 'Kỷ lục mới! Giỏi quá đi~') : r.kind === 'match' && r.stars === 3 ? 'Hoàn hảo! Không sót cặp nào~' : 'Xong rồi! Chơi thêm ván nữa nha~';
    const wrong = r.wrong.slice(0, 8).map(id => {
      const w = App.db.vocab.get(id), p = G.pairOf(w);
      return `<li><span class="jp" lang="ja">${esc(w.kanji)}</span> <span class="muted">${esc(G.plainReading(w.reading))}</span> · ${esc(G.shortMeaning(w.meaning))}${p && p.b.ja && p.b.text !== G.plainReading(w.reading) && p.b.text !== w.kanji ? ` <span class="jp" lang="ja">≒ ${esc(p.b.text)}</span>` : ''}</li>`;
    }).join('');
    return `<div class="narrow stack kt-done">
      <section class="panel buddy" id="ktResult" tabindex="-1"><span class="face">${App.face(App.companion(), App.level())}</span>
        <div class="stack"><h1>${r.kind === 'match' ? root.N3Art.uiIcon('puzzle') + ' Ghép đôi' : root.N3Art.uiIcon('timer') + ' Đua ghép thẻ'} · ${root.N3Art.richLabel(label())}</h1>
          ${main}
          <p><strong>${c.name}:</strong> ${say}</p>
          <div class="loot"><span class="chip lv">+${r.exp} EXP</span>${r.berry ? `<span class="chip berry">${root.N3Art.uiIcon('berry-coin')} +${r.berry} berry</span>` : ''}${r.record ? '<span class="chip">' + root.N3Art.uiIcon('trophy') + ' Kỷ lục mới</span>' : ''}</div>
          ${r.capped ? `<p class="small muted">Hôm nay đã đủ ${root.N3Economy.KANJI_GAME_EXP_PER_DAY} ván có EXP. Chơi tiếp vẫn được luyện chữ nhé!</p>` : ''}
          ${row ? `<p class="muted small">Kỷ lục Mondai ${m}: ${r.kind === 'race' ? G.fmtSec(row.bestMs) + ' giây' : row.bestErr + ' lỗi'}</p>` : ''}
        </div></section>
      ${wrong ? `<section class="panel stack"><h2>${root.N3Art.uiIcon('seaking')} Từ bị nhầm</h2><ul class="kt-wrong">${wrong}</ul></section>` : ''}
      <div class="row">${App.button(o && o.exitLabel ? o.exitLabel : '← Luyện Kanji', 'kt-exit')}<span class="row" style="gap:8px">${r.wrong.length && !o ? App.button(root.N3Art.uiIcon('chest') + ' Ôn bằng flashcard', 'kt-to-flash') : ''}${r.wrong.length && root.N3AlbumPicker ? root.N3AlbumPicker.listButton(`${root.N3Art.uiIcon('album')} Lưu ${r.wrong.length} từ nhầm`, r.wrong, 'Từ nhầm · ' + label()) : ''}${App.button('🔁 Chơi lại', 'kt-play', `data-kind="${r.kind}" data-again="1"`, o && o.next ? '' : 'primary')}${o && o.next ? App.button(o.nextLabel || 'Tiếp tục →', 'kt-next', '', 'primary') : ''}</span></div>
    </div>`;
  }

  function page() {
    // Vào lại trang từ trang khác (thanh menu) khi ván đã xong → về màn chọn; ván đang chơi dở thì chơi tiếp
    if (!game.entering && document.body.dataset.page !== 'kanji' && (game.result || game.opts)) { stopTimer(); game.st = null; game.result = null; game.opts = null; App.param = null; }
    return App.param === 'match' || App.param === 'race' ? play() : hub();
  }

  // ---------------------------------------------------------------------------
  // Tự viết: mở hộp thoại viết với một lượt chữ
  // ---------------------------------------------------------------------------
  function writeBatch() {
    const chars = G.kanjiTable(wordsOf(src())).map(t => t.ch);
    const pick = G.pickToWrite(chars, B().writing, WRITE_BATCH);
    if (pick.length) root.N3Strokes.open(pick.join(''), { tab: 'write' });
  }

  App.pages.kanji = page;
  App.routes.kanji = {
    get: () => (App.param === 'match' || App.param === 'race' ? [App.param] : []),
    set: ([kind]) => ({ param: game.st && game.kind === kind ? kind : null })   // ván không còn trong bộ nhớ → màn chọn
  };
  Object.assign(App.handlers, {
    'kanji-go': () => App.navigate('kanji', null),
    'kt-src': el => { setSrc(el.dataset.src); App.render(); const b = $(`[data-action="kt-src"][data-src="${CSS.escape(el.dataset.src)}"]`); if (b) b.focus(); },
    'kt-play': el => start(el.dataset.kind, el.dataset.again ? game.opts : null),
    'kt-next': () => { const o = game.opts; if (o && o.next) { stopTimer(); game.st = null; game.result = null; game.opts = null; o.next(); } },
    'kt-pick': el => pick(el),
    'kt-exit': () => {
      const o = game.opts;
      stopTimer(); game.st = null; game.result = null; game.opts = null;
      if (o && o.exit) o.exit(); else App.navigate('kanji', null);
    },
    'kt-write': el => root.N3Strokes.open(el.dataset.ch, { tab: 'write' }),
    'kt-write-batch': writeBatch,
    'kt-to-flash': () => {
      const r = game.result;
      if (!r) return;
      let added = 0;
      for (const id of r.wrong) if (!B().srs[id]) { B().srs[id] = SRS.newCard(Date.now() - 1); added++; }
      App.changed();
      game.st = null; game.result = null; App.param = null;
      App.toast(added ? `🃏 Đã thêm ${added} từ vào rương` : '🃏 Các từ này đã có trong rương');
      App.navigate('flash');
    }
  });
  // Viết xong / đóng hộp thoại viết → vẽ lại bảng chữ (sao mới)
  const dlg = document.getElementById('strokeDialog');
  if (dlg) dlg.addEventListener('close', () => { if (App.page === 'kanji' && !App.param) App.render(); });

  // Thanh menu: ván của vòng tổng hợp thuộc "Lộ trình"
  const navFor = () => (game.opts && game.st ? 'path' : null);
  root.N3Kanji = { studying: playing, _game: game, start, navFor };
})(typeof window !== 'undefined' ? window : globalThis);
