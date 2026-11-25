/**
 * Trang "🧭 Lộ trình học" (bản 2.2) — lối học chính: chơi chặng 20 câu → xem kết quả → học từ mới → chặng tiếp;
 * hết chặng của một Mondai → "Chơi tổng hợp" 3 vòng (Ghép đôi 15 cặp → ABCD 10 câu đề dự đoán → Đua ghép 6 cặp) → chinh phục.
 * Logic thuần ở lib/path.js. Bài làm dùng phiên sẵn có của app.js (kind 'path' / 'path-abcd', "Làm tiếp?" như cũ);
 * 2 game dùng lại js/kanji.js (N3Kanji.start với opts). Chế độ làm đề theo đảo và thi thử giữ nguyên.
 *
 * App.param của trang 'path': null = bản đồ lộ trình · 'words' = học từ mới của chặng · 'next' = màn chuyển tiếp · 'review' = chơi tổng hợp.
 */
(function (root) {
  'use strict';

  const U = root.N3Util, LP = root.N3Path, P = root.N3Progress, SRS = root.N3SRS, A = root.N3Art, App = root.N3App, Store = root.N3Store;
  const { esc } = U;
  const $ = s => document.querySelector(s);
  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const H = App._;
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Trạng thái màn (chỉ trong bộ nhớ)
  const ui = { words: null, after: null, reviewM: 1, justOpened: null };
  let cache = null;
  const path = () => (cache && cache.db === App.db ? cache.path : (cache = { db: App.db, path: LP.buildPath(App.db) }).path);
  const status = () => LP.status(path(), B());
  const owns = s => !!s && (s.kind === 'path' || s.kind === 'path-abcd');
  const stageLabel = st => `Mondai ${st.mondai} · Chặng ${st.index + 1}/${path()[st.mondai].length}`;
  const today = () => LP.todayPlan(P.dayTotals(B(), U.dayKey()), S(), App._study.state.pending);
  const say = (text, who) => `<div class="panel buddy path-say"><span class="face">${App.face(who || App.companion(), App.level())}</span><p><strong>${esc(App.crew().name)}:</strong> ${text}</p></div>`;

  // ---------------------------------------------------------------------------
  // Bắt đầu chặng / vòng tổng hợp
  // ---------------------------------------------------------------------------
  function startStage(id) {
    const st = LP.findStage(path(), id);
    if (!st) return;
    if (!LP.isOpen(status(), id)) { App.toast('🔒 Hoàn thành chặng trước để mở chặng này'); return; }
    const questions = LP.shuffle(st.qids).map(q => App.db.questions.get(q)).filter(Boolean);
    App.startSession({ kind: 'path', mondai: st.mondai, setId: st.id, questions, host: A.ISLANDS[st.mondai].host, label: '🧭 ' + stageLabel(st) });
  }
  const wordsOfMondai = m => LP.mondaiVocab(path(), m).map(id => App.db.vocab.get(id)).filter(Boolean);
  function conquerCheck(m, round) {
    if (P.recordReview(B(), m, round)) {
      App.gainExp(50);
      App.addDaily('berry', 50);
      App.toast(`🏁 Đã chinh phục Mondai ${m}! +50 EXP · +50 berry`);
      App.announce(`Đã chinh phục Mondai ${m}.`);
    }
    App.changed();
  }
  function startRound(m, round) {
    const exit = () => App.navigate('path', 'review');
    const base = { words: wordsOfMondai(m), mondai: m, noRecord: true, exitLabel: '← Chơi tổng hợp', exit };
    if (round === 'match') {
      root.N3Kanji.start('match', Object.assign({}, base, { pairs: LP.REVIEW.matchPairs, label: `🏁 Mondai ${m} · Vòng 1/3`,
        onDone: () => conquerCheck(m, 'match'), next: () => startRound(m, 'abcd'), nextLabel: 'Vòng 2: Trắc nghiệm →' }));
    } else if (round === 'abcd') {
      App.startSession({ kind: 'path-abcd', mondai: m, setId: `review-m${m}`, questions: LP.reviewQuestions(App.db, m, LP.REVIEW.abcd),
        host: A.ISLANDS[m].host, label: `🏁 Mondai ${m} · Vòng 2/3 · Trắc nghiệm` });
    } else {
      root.N3Kanji.start('race', Object.assign({}, base, { pairs: LP.REVIEW.racePairs, label: `🏁 Mondai ${m} · Vòng 3/3`,
        onDone: () => conquerCheck(m, 'race'), next: () => { ui.reviewM = m; App.navigate('path', 'review'); }, nextLabel: 'Xem kết quả tổng hợp →' }));
    }
  }

  /** Gọi từ app.js finish() khi phiên của Lộ trình xong → ghi tiến độ, trả về { loot, newStars } */
  function onFinish(s, score) {
    if (s.kind === 'path-abcd') {
      conquerCheck(s.mondai, 'abcd');
      return { loot: score.stars * 10, newStars: false };
    }
    const before = status();
    const first = P.recordPath(B(), s.setId, score.pct);
    if (first) {
      App.addDaily('path', 1);
      if (root.N3Pomo) root.N3Pomo.growTree(10);
      const after = status(), m = s.mondai;
      // Chặng vừa mở khoá (để bản đồ có hiệu ứng)
      const opened = after.next.type === 'stage' && !LP.isOpen(before, after.next.id) ? after.next.id : null;
      ui.justOpened = opened;
      const t = today();
      if (t.stages === t.stagesGoal) App.toast(`🎉 Đủ ${t.stagesGoal} chặng hôm nay! ${App.crew().name} tự hào ghê~`);
      else if (after.mondai[m].allDone && !before.mondai[m].allDone) App.toast(`🗺️ Xong hết chặng Mondai ${m}! Chơi tổng hợp để chinh phục nhé`);
    }
    App.changed();
    return { loot: score.stars * 20 + (first ? 30 : 0), newStars: false, pathFirst: first };
  }

  /** Hàng nút ở màn kết quả của phiên Lộ trình */
  function resultRow(s, nWrong) {
    if (s.kind === 'path-abcd') {
      return `<div class="row">${App.button('← Chơi tổng hợp', 'path-review', `data-m="${s.mondai}"`)}${App.button('Vòng 3: Đua ghép thẻ →', 'path-round', `data-m="${s.mondai}" data-round="race"`, 'primary')}</div>`;
    }
    const st = LP.findStage(path(), s.setId), n = st ? st.vocabIds.length : 0;
    return `<div class="row">${App.button('← Lộ trình', 'path-go')}<span class="row" style="gap:8px">${nWrong ? App.button('🔁 Làm lại ' + nWrong + ' câu sai', 'retry') : ''}
      ${n ? App.button(`📖 Học ${n} từ của chặng →`, 'path-words', `data-id="${esc(s.setId)}"`, 'primary') : App.button('Tiếp tục →', 'path-after', `data-id="${esc(s.setId)}"`, 'primary')}</span></div>`;
  }

  // ---------------------------------------------------------------------------
  // Bản đồ lộ trình
  // ---------------------------------------------------------------------------
  function todayBar() {
    const t = today();
    return `<div class="path-today" aria-label="Hôm nay">
      <div><span class="small muted">Chặng hôm nay</span><strong>${t.stages}<small>/${t.stagesGoal}</small></strong>${App.progress(t.stages, t.stagesGoal, 'Chặng đã xong hôm nay')}</div>
      <div><span class="small muted">Phút học</span><strong>${t.min}<small>/${t.minGoal}</small></strong>${App.progress(t.min, t.minGoal, 'Phút học hôm nay')}</div></div>`;
  }
  function nextLine(st) {
    const n = st.next;
    if (n.type === 'stage') return stageLabel(LP.findStage(path(), n.id));
    if (n.type === 'review') return `Chơi tổng hợp Mondai ${n.mondai}`;
    return 'Đã chinh phục cả 5 Mondai!';
  }
  function continueButton(st, cls) {
    const n = st.next;
    if (n.type === 'finished') return App.button(`🏴‍☠️ Thi thử ${root.N3Quiz.MOCK_MINUTES} phút`, 'mock', '', 'primary ' + (cls || ''));
    return App.button(`▶ Học tiếp lộ trình`, 'path-continue', '', 'primary ' + (cls || ''));
  }
  function stageButton(s) {
    const just = ui.justOpened === s.id;
    if (s.state === 'locked') return `<button class="pstage locked" disabled title="Hoàn thành chặng trước" aria-label="Chặng ${s.index + 1}: đang khoá, hoàn thành chặng trước để mở">🔒<small>${s.index + 1}</small></button>`;
    if (s.state === 'done') return `<button class="pstage done" data-action="path-stage" data-id="${s.id}" aria-label="Chặng ${s.index + 1}: đã qua, cao nhất ${s.best}%. Làm lại">⭐<small>${s.index + 1} · ${s.best}%</small></button>`;
    return `<button class="pstage current${just && !reduced() ? ' just' : ''}" data-action="path-stage" data-id="${s.id}" aria-label="Chặng ${s.index + 1}: đang học">▶<small>${s.index + 1}</small></button>`;
  }
  function mondaiBlock(m, x) {
    const info = App.db.mondai[m].info, isle = A.ISLANDS[m];
    const rounds = LP.ROUNDS.map((k, i) => `<span class="pround ${x.review[k] ? 'ok' : ''}">${x.review[k] ? '✓' : i + 1} ${['Ghép đôi', 'ABCD', 'Đua ghép'][i]}</span>`).join('');
    return `<section class="panel path-m m${m} ${x.unlocked ? '' : 'is-locked'}" aria-labelledby="pm${m}">
      <div class="row"><h2 id="pm${m}"><span class="tile-icon">${App.face(isle.host)}</span>Mondai ${m} <span class="muted small">· ${esc(info.vi)}</span></h2>
        ${x.conquered ? '<span class="tag pwin">🏁 Đã chinh phục</span>' : `<span class="tag">${x.done}/${x.total} chặng</span>`}</div>
      ${x.unlocked ? '' : `<p class="muted small">🔒 Xong hết chặng Mondai ${m - 1} để mở.</p>`}
      <div class="pchain">${x.stages.map(stageButton).join('<span class="plink" aria-hidden="true"></span>')}</div>
      <div class="row preview"><span class="row prounds">${rounds}</span>
        ${App.button(x.conquered ? '🏁 Chơi lại tổng hợp' : '🏁 Chơi tổng hợp', 'path-review', `data-m="${m}" ${x.allDone ? '' : 'disabled title="Xong hết chặng của Mondai này để mở"'}`, x.allDone && !x.conquered ? 'primary' : '')}</div>
    </section>`;
  }
  function mapView() {
    const st = status();
    const html = `<div class="stack">${App.title('🧭 Lộ trình học', 'Học lần lượt từng chặng 20 câu: làm bài → học từ mới → chặng tiếp. Hết chặng của một Mondai thì chơi tổng hợp 3 vòng để chinh phục.')}
      <section class="panel path-head"><div class="stack" style="gap:6px"><span class="small muted">Tiếp theo</span><h2>${esc(nextLine(st))}</h2>${continueButton(st, 'big-btn')}</div>${todayBar()}</section>
      ${[1, 2, 3, 4, 5].map(m => mondaiBlock(m, st.mondai[m])).join('')}
      ${st.next.type === 'finished' ? say('Cả 5 Mondai đã chinh phục! Thử sức với đề thi thử như thật nào~') : ''}</div>`;
    ui.justOpened = null;
    return html;
  }

  // ---------------------------------------------------------------------------
  // Học từ mới của chặng
  // ---------------------------------------------------------------------------
  function openWords(stageId) {
    const st = LP.findStage(path(), stageId);
    if (!st) return;
    const s = App.session;
    const wrong = s && s.setId === stageId ? s.questions.filter((q, i) => !(s.answers[i] && s.answers[i].correct)).map(q => q.vocab).filter(Boolean) : [];
    const queue = LP.wordQueue(st, wrong).filter(w => App.db.vocab.has(w.id));
    ui.words = { stageId, queue, total: queue.length, learned: 0, flipped: false };
    if (!queue.length) { afterStage(stageId); return; }
    App.navigate('path', 'words');
    App.announce(`Học ${queue.length} từ của chặng. Bấm thẻ để lật.`);
  }
  function wordsView() {
    const w = ui.words;
    if (!w || !w.queue.length) { App.param = null; return mapView(); }
    const cur = w.queue[0], word = App.db.vocab.get(cur.id), st = LP.findStage(path(), w.stageId), card = B().srs[cur.id];
    const back = `${H.wordRuby(word.kanji, word.reading, 'head word')}
      <strong>${esc(word.hanViet)}${word.hanViet ? ' · ' : ''}${esc(word.meaning)}</strong>
      ${word.synonym ? `<span>${H.synonymHTML(word.synonym)}</span>` : ''}
      ${word.examples ? `<span class="jp" lang="ja">${H.ruby(word.examples[0].ja)}</span>${word.examples[0].vi ? `<span class="small">${esc(word.examples[0].vi)}</span>` : ''}` : ''}
      <small>Bấm để xem mặt trước</small>`;
    return `<div class="narrow stack path-words">
      <div class="row"><button class="plain" data-action="path-after" data-id="${esc(w.stageId)}">Bỏ qua, học sau →</button><strong>📖 Từ mới · ${esc(stageLabel(st))}</strong></div>
      <div class="panel"><div class="row"><strong>Đã nhớ ${w.learned}/${w.total}</strong><span class="small muted">còn ${w.queue.length} thẻ</span></div>${App.progress(w.learned, w.total, 'Số từ đã nhớ')}</div>
      <button class="flash" id="pathCard" data-action="path-flip" aria-pressed="${w.flipped}">
        <small>${cur.wrong ? '<span class="tag pwrong">❗ Bạn vừa sai</span> ' : ''}Mondai ${word.mondai}${card ? ' · ' + H.SRS_BADGE[SRS.badge(card)] : ''}</small>
        ${w.flipped ? back : `<span class="big jp" lang="ja">${esc(word.kanji)}</span><small>Bấm để lật<span class="kbd-hint"> · phím cách</span></small>`}</button>
      <div class="row">${App.button('← Chưa nhớ', 'path-mem', 'data-ok="0"')}<span class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(word))}" aria-label="Phát âm"`)}${H.hasKanji(word.kanji) ? App.button('✍️', 'strokes', `data-word="${esc(word.kanji)}" data-tab="write" aria-label="Tự viết Kanji"`) : ''}</span>${App.button('Đã nhớ →', 'path-mem', 'data-ok="1"', 'primary')}</div>
      <p class="muted small">"Đã nhớ" đưa thẻ vào rương flashcard để ôn ngắt quãng. "Chưa nhớ" xếp thẻ xuống cuối hàng. Phím ← / → / cách.</p></div>`;
  }
  function memorize(ok) {
    const w = ui.words;
    if (!w || !w.queue.length) return;
    const cur = w.queue.shift(), now = Date.now();
    if (ok) {
      B().srs[cur.id] = SRS.review(B().srs[cur.id] || SRS.newCard(now - 1), true, now);
      w.learned++;
      App.addDaily('v', 1);
      App.gainExp(3);
    } else {
      if (!B().srs[cur.id]) B().srs[cur.id] = SRS.newCard(now - 1);
      w.queue.push(Object.assign({}, cur));
    }
    App.changed();
    w.flipped = false;
    if (!w.queue.length) { App.toast(`📖 Đã nhớ ${w.learned} từ!`); afterStage(w.stageId); return; }
    App.render();
    const c = $('#pathCard');
    if (c) c.focus();
    App.announce(ok ? 'Đã nhớ.' : 'Chưa nhớ, thẻ xếp xuống cuối.');
  }

  // ---------------------------------------------------------------------------
  // Màn chuyển tiếp sau chặng
  // ---------------------------------------------------------------------------
  function afterStage(stageId) {
    ui.after = stageId;
    ui.words = null;
    App.navigate('path', 'next');
  }
  function nextView() {
    const st = status(), from = LP.findStage(path(), ui.after), t = today();
    const n = st.next;
    let text, action;
    if (n.type === 'stage' && from && n.mondai === from.mondai) {
      text = `Chơi tiếp chặng ${n.index + 1}! Mình đi cùng bạn nè~`;
      action = App.button(`▶ Chặng ${n.index + 1}/${path()[n.mondai].length}`, 'path-continue', '', 'primary big-btn');
    } else if (n.type === 'review') {
      text = `Xong hết chặng Mondai ${n.mondai} rồi! Chơi tổng hợp 3 vòng để chinh phục nhé~`;
      action = App.button('🏁 Chơi tổng hợp', 'path-review', `data-m="${n.mondai}"`, 'primary big-btn');
    } else if (n.type === 'stage') {
      text = `Sang Mondai ${n.mondai} nào! ${esc(App.db.mondai[n.mondai].info.vi)}.`;
      action = App.button(`▶ Mondai ${n.mondai} · Chặng 1`, 'path-continue', '', 'primary big-btn');
    } else {
      text = 'Cả lộ trình đã xong! Thử đề thi thử như thật nhé~';
      action = App.button(`🏴‍☠️ Thi thử ${root.N3Quiz.MOCK_MINUTES} phút`, 'mock', '', 'primary big-btn');
    }
    const goal = t.stagesDone ? `<p class="small">🎉 Đã đủ mục tiêu ${t.stagesGoal} chặng hôm nay — nghỉ ngơi hoặc học thêm tuỳ bạn.</p>` : `<p class="small muted">Hôm nay: ${t.stages}/${t.stagesGoal} chặng · ${t.min}/${t.minGoal} phút</p>`;
    return `<div class="narrow stack path-next">${say(text)}${goal}<div class="row">${App.button('← Lộ trình', 'path-go')}${action}</div></div>`;
  }

  // ---------------------------------------------------------------------------
  // Chơi tổng hợp
  // ---------------------------------------------------------------------------
  function reviewView() {
    const m = ui.reviewM, x = status().mondai[m];
    if (!x || !x.allDone) { App.param = null; return mapView(); }
    const nWords = LP.mondaiVocab(path(), m).length;
    const card = (k, i, icon, name, desc) => `<section class="panel kt-mode ${x.review[k] ? 'pdone' : ''}"><h2>${icon} Vòng ${i + 1}: ${name}</h2><p class="muted small">${desc}</p>
      <p class="kt-stat">${x.review[k] ? '✓ Đã xong' : 'Chưa chơi'}</p>${App.button(x.review[k] ? 'Chơi lại' : 'Chơi', 'path-round', `data-m="${m}" data-round="${k}"`, x.review[k] ? '' : 'primary')}</section>`;
    const firstTodo = LP.ROUNDS.find(k => !x.review[k]);
    return `<div class="stack">${App.title(`🏁 Chơi tổng hợp · Mondai ${m}`, `Ba vòng nối tiếp với ${nWords} từ của Mondai ${m}. Xong cả 3 vòng → Mondai được đánh dấu "Đã chinh phục".`)}
      ${x.conquered ? say(`Mondai ${m} đã chinh phục! 🏁 Chơi lại bao nhiêu lần cũng được nha~`) : say(`Đã xong ${x.rounds}/3 vòng. ${firstTodo ? 'Tiếp tục nào!' : ''}`)}
      <div class="kt-modes">${card('match', 0, '🧩', 'Ghép đôi', `${LP.REVIEW.matchPairs} cặp, 3 tim.`)}${card('abcd', 1, '📝', 'Trắc nghiệm', `${LP.REVIEW.abcd} câu từ đề dự đoán.`)}${card('race', 2, '⏱️', 'Đua ghép thẻ', `${LP.REVIEW.racePairs} cặp, tính giờ.`)}</div>
      <div class="row">${App.button('← Lộ trình', 'path-go')}${firstTodo ? App.button('▶ Chơi vòng ' + (LP.ROUNDS.indexOf(firstTodo) + 1), 'path-round', `data-m="${m}" data-round="${firstTodo}"`, 'primary') : ''}</div></div>`;
  }

  // ---------------------------------------------------------------------------
  // Trang chủ: thẻ "Học tiếp lộ trình"
  // ---------------------------------------------------------------------------
  function homeCard() {
    if (!App.db) return '';
    const st = status(), t = today();
    return `<section class="panel path-cta" aria-label="Lộ trình học"><div class="stack" style="gap:4px"><span class="kicker">🧭 LỘ TRÌNH HỌC</span>
      <h2>${esc(nextLine(st))}</h2><p class="small muted">Hôm nay: <b>${t.stages}/${t.stagesGoal}</b> chặng · <b>${t.min}/${t.minGoal}</b> phút · ${H.dueIds().length} thẻ đến hạn</p></div>
      <div class="row" style="gap:8px">${App.button('Xem lộ trình', 'path-go')}${continueButton(st, 'big-btn')}</div></section>`;
  }

  function page() {
    if (App.param === 'words') return wordsView();
    if (App.param === 'next') return nextView();
    if (App.param === 'review') return reviewView();
    return mapView();
  }

  App.pages.path = page;
  Object.assign(App.handlers, {
    'path-go': () => App.navigate('path', null),
    'path-stage': el => startStage(el.dataset.id),
    'path-continue': () => {
      const n = status().next;
      if (n.type === 'stage') startStage(n.id);
      else if (n.type === 'review') { ui.reviewM = n.mondai; App.navigate('path', 'review'); }
      else App.handlers.mock();
    },
    'path-words': el => openWords(el.dataset.id),
    'path-after': el => afterStage(el.dataset.id),
    'path-flip': () => {
      if (!ui.words) return;
      ui.words.flipped = !ui.words.flipped;
      App.render();
      const c = $('#pathCard');
      if (c) c.focus();
      if (ui.words.flipped && S().auto) App.speak(H.kanaOf(App.db.vocab.get(ui.words.queue[0].id)));
    },
    'path-mem': el => memorize(el.dataset.ok === '1'),
    'path-review': el => { ui.reviewM = Number(el.dataset.m) || 1; App.navigate('path', 'review'); },
    'path-round': el => startRound(Number(el.dataset.m), el.dataset.round)
  });
  document.addEventListener('keydown', event => {
    if (App.page !== 'path' || App.param !== 'words' || event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if ($('#strokeDialog').open || event.target.matches('input,select,textarea')) return;
    if (event.key === ' ' && event.target.id !== 'pathCard') { event.preventDefault(); App.handlers['path-flip'](); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); memorize(true); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); memorize(false); }
  });

  root.N3PathPage = { owns, onFinish, resultRow, homeCard, startStage, startRound, _ui: ui, _path: path, _status: status };
})(typeof window !== 'undefined' ? window : globalThis);
