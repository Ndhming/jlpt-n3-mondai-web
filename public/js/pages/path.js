/**
 * Trang "🧭 Lộ trình học" — lối học chính.
 * Mỗi chặng (bản 2.3): ① 📖 HỌC TỪ (đọc hết từ của chặng: lật thẻ hoặc xem danh sách) → ② 🎮 ÔN BẰNG MINI GAME (tuỳ chọn, người dùng
 * chọn Ghép đôi / Đua ghép thẻ với từ của chặng) → ③ 📝 LÀM 20 CÂU để "đúc" lại → qua chặng, mở chặng sau.
 * Hết chặng của một Mondai → "Chơi tổng hợp" 3 vòng (Ghép đôi 15 cặp → ABCD 10 câu đề dự đoán → Đua ghép 6 cặp) → chinh phục.
 * Logic thuần ở lib/path.js. Bài làm dùng phiên sẵn có của app.js (kind 'path' / 'path-abcd', "Làm tiếp?" như cũ);
 * 2 game dùng lại js/kanji.js (N3Kanji.start với opts). Chế độ làm đề theo đảo và thi thử giữ nguyên.
 *
 * App.param của trang 'path': null = bản đồ · 'stage' = 3 bước của một chặng · 'words' = học từ · 'next' = màn chuyển tiếp · 'review' = chơi tổng hợp.
 * Bước đã xong của chặng (học từ / mini game) nhớ theo máy ở Store.local.pathSteps = { [chặng]: { w: 1, g: 'match'|'race' } }.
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
  const STAGE_GAME = { match: 10, race: 6 };   // số cặp mini game của chặng (chặng ít từ thì lấy hết)

  // Trạng thái màn (chỉ trong bộ nhớ)
  const ui = { stageId: null, words: null, after: null, reviewM: 1, justOpened: null };
  let cache = null;
  const path = () => (cache && cache.db === App.db ? cache.path : (cache = { db: App.db, path: LP.buildPath(App.db) }).path);
  const status = () => LP.status(path(), B());
  const owns = s => !!s && (s.kind === 'path' || s.kind === 'path-abcd');
  const stageLabel = st => `Mondai ${st.mondai} · Chặng ${st.index + 1}/${path()[st.mondai].length}`;
  const today = () => LP.todayPlan(P.dayTotals(B(), U.dayKey()), S(), App._study.state.pending);
  const say = (text, who) => `<div class="panel buddy path-say"><span class="face">${App.face(who || App.companion(), App.level())}</span><p><strong>${esc(App.crew().name)}:</strong> ${text}</p></div>`;
  const stageWords = st => st.vocabIds.map(id => App.db.vocab.get(id)).filter(Boolean);

  // Bước đã xong của chặng (theo máy)
  function steps(id) { const all = Store.local.pathSteps; return (all && all[id]) || {}; }
  function markStep(id, patch) {
    const all = Object.assign({}, Store.local.pathSteps);
    all[id] = Object.assign({}, all[id], patch);
    const keys = Object.keys(all);                 // giữ gọn: nhớ tối đa 60 chặng gần nhất
    if (keys.length > 60) delete all[keys[0]];
    Store.local.pathSteps = all;
    Store.saveLocal();
  }

  // ---------------------------------------------------------------------------
  // Chặng: màn 3 bước
  // ---------------------------------------------------------------------------
  function openStage(id) {
    const st = LP.findStage(path(), id);
    if (!st) return;
    if (!LP.isOpen(status(), id)) { App.toast('🔒 Hoàn thành chặng trước để mở chặng này'); return; }
    ui.stageId = id;
    App.navigate('path', 'stage');
  }
  function stageView() {
    const st = LP.findStage(path(), ui.stageId);
    if (!st) { App.param = null; return mapView(); }
    const sp = steps(st.id), rec = B().path[st.id], nWords = stageWords(st).length;
    const done = { w: !!sp.w, g: !!sp.g, q: !!(rec && rec.done) };
    const todo = !done.w ? 'w' : !done.q ? (done.g ? 'q' : 'g') : null;
    const mark = (k, n) => `<span class="pstep-num ${done[k] ? 'ok' : ''}" aria-hidden="true">${done[k] ? '✓' : n}</span>`;
    const cur = k => (todo === k ? ' is-now' : '');
    const gameBtn = (kind, label) => App.button(label, 'path-sgame', `data-id="${st.id}" data-kind="${kind}" ${nWords >= 2 ? '' : 'disabled'}`, todo === 'g' ? 'primary' : '');
    const tip = todo === 'w' ? `Chặng này có ${nWords} từ. Đọc hết từ trước rồi mới làm câu hỏi nha~`
      : todo === 'g' ? 'Đọc xong từ rồi! Chơi một ván mini game để nhớ chắc hơn, hoặc làm câu hỏi luôn cũng được~'
        : todo === 'q' ? 'Giờ đúc lại bằng 20 câu hỏi nào!' : `Chặng này xong rồi (cao nhất ${rec.best}%). Học lại bao nhiêu lần cũng được~`;
    return `<div class="narrow stack path-stage">
      <div class="row"><button class="plain" data-action="path-go">← Lộ trình</button><strong>${A.navIcon('lo-trinh')} ${esc(stageLabel(st))}</strong></div>
      ${say(tip, A.ISLANDS[st.mondai].host)}
      <ol class="psteps">
        <li class="panel pstep${cur('w')}">${mark('w', 1)}<div class="stack"><h2>${A.uiIcon('book-open')} Học từ</h2><p class="muted small">${nWords} từ của chặng · lật thẻ hoặc xem cả danh sách. "Đã nhớ" đưa thẻ vào rương flashcard.</p>
          <div class="row" style="justify-content:flex-start">${App.button(done.w ? 'Học lại từ' : A.uiIcon('book-open') + ' Bắt đầu học từ', 'path-words', `data-id="${st.id}"`, todo === 'w' ? 'primary' : '')}${App.button('📋 Xem danh sách', 'path-words', `data-id="${st.id}" data-list="1"`)}</div></div></li>
        <li class="panel pstep${cur('g')}">${mark('g', 2)}<div class="stack"><h2>${A.uiIcon('dice')} Ôn bằng mini game <span class="tag">tuỳ chọn</span></h2><p class="muted small">Chọn trò bạn thích, chơi với từ của chặng.${sp.g ? ` Đã chơi: ${sp.g === 'race' ? 'Đua ghép thẻ' : 'Ghép đôi'}.` : ''}</p>
          <div class="row" style="justify-content:flex-start">${gameBtn('match', `${A.uiIcon('puzzle')} Ghép đôi (${Math.min(STAGE_GAME.match, nWords)} cặp)`)}${gameBtn('race', `${A.uiIcon('timer')} Đua ghép thẻ (${Math.min(STAGE_GAME.race, nWords)} cặp)`)}</div></div></li>
        <li class="panel pstep${cur('q')}">${mark('q', 3)}<div class="stack"><h2>${A.uiIcon('quill')} Làm ${st.qids.length} câu hỏi</h2><p class="muted small">Làm hết ${st.qids.length} câu là qua chặng, mở chặng sau. Có giải thích + dịch sau mỗi câu.</p>
          <div class="row" style="justify-content:flex-start">${App.button(done.q ? 'Làm lại câu hỏi' : A.uiIcon('quill') + ' Làm câu hỏi', 'path-quiz', `data-id="${st.id}"`, todo === 'q' ? 'primary' : '')}</div></div></li>
      </ol>
      ${todo === null ? `<div class="row">${App.button('← Lộ trình', 'path-go')}${App.button('▶ Học tiếp lộ trình', 'path-continue', '', 'primary')}</div>` : ''}</div>`;
  }

  // ---------------------------------------------------------------------------
  // Bắt đầu câu hỏi / mini game của chặng / vòng tổng hợp
  // ---------------------------------------------------------------------------
  function startQuiz(id) {
    const st = LP.findStage(path(), id);
    if (!st) return;
    if (!LP.isOpen(status(), id)) { App.toast('🔒 Hoàn thành chặng trước để mở chặng này'); return; }
    const questions = LP.shuffle(st.qids).map(q => App.db.questions.get(q)).filter(Boolean);
    App.startSession({ kind: 'path', mondai: st.mondai, setId: st.id, questions, host: A.ISLANDS[st.mondai].host, label: '🧭 ' + stageLabel(st) });
  }
  function startStageGame(id, kind) {
    const st = LP.findStage(path(), id), words = st && stageWords(st);
    if (!words || words.length < 2) return;
    const back = () => { ui.stageId = id; App.navigate('path', 'stage'); };
    root.N3Kanji.start(kind, {
      words, mondai: st.mondai, pairs: Math.min(STAGE_GAME[kind], words.length), noRecord: true,
      label: `🧭 ${stageLabel(st)}`, exitLabel: '← Chặng', exit: back,
      onDone: () => markStep(id, { g: kind }), next: () => startQuiz(id), nextLabel: `${A.uiIcon('quill')} Làm ${st.qids.length} câu hỏi →`
    });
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
      ui.justOpened = after.next.type === 'stage' && !LP.isOpen(before, after.next.id) ? after.next.id : null;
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
    return `<div class="row">${App.button('← Chặng', 'path-stage', `data-id="${esc(s.setId)}"`)}<span class="row" style="gap:8px">${nWrong ? App.button('🔁 Làm lại ' + nWrong + ' câu sai', 'retry') : ''}
      ${App.button('Tiếp tục →', 'path-after', `data-id="${esc(s.setId)}"`, 'primary')}</span></div>`;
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
    if (st.next.type === 'finished') return App.button(`${A.uiIcon('jolly-roger')} Thi thử ${root.N3Quiz.MOCK_MINUTES} phút`, 'mock', '', 'primary ' + (cls || ''));
    return App.button('▶ Học tiếp lộ trình', 'path-continue', '', 'primary ' + (cls || ''));
  }
  function stageButton(s) {
    const just = ui.justOpened === s.id;
    if (s.state === 'locked') return `<button class="pstage locked" disabled title="Hoàn thành chặng trước" aria-label="Chặng ${s.index + 1}: đang khoá, hoàn thành chặng trước để mở">${A.uiIcon('lock')}<small>${s.index + 1}</small></button>`;
    if (s.state === 'done') return `<button class="pstage done" data-action="path-stage" data-id="${s.id}" aria-label="Chặng ${s.index + 1}: đã qua, cao nhất ${s.best}%. Học lại">⭐<small>${s.index + 1} · ${s.best}%</small></button>`;
    const w = steps(s.id).w;
    return `<button class="pstage current${just && !reduced() ? ' just' : ''}" data-action="path-stage" data-id="${s.id}" aria-label="Chặng ${s.index + 1}: đang học${w ? ', đã học từ' : ''}">${w ? A.uiIcon('quill') : '▶'}<small>${s.index + 1}</small></button>`;
  }
  function mondaiBlock(m, x) {
    const info = App.db.mondai[m].info, isle = A.ISLANDS[m];
    const rounds = LP.ROUNDS.map((k, i) => `<span class="pround ${x.review[k] ? 'ok' : ''}">${x.review[k] ? '✓' : i + 1} ${['Ghép đôi', 'ABCD', 'Đua ghép'][i]}</span>`).join('');
    return `<section class="panel path-m m${m} ${x.unlocked ? '' : 'is-locked'}" aria-labelledby="pm${m}">
      <div class="row"><h2 id="pm${m}"><span class="tile-icon">${A.islandArt(isle)}</span>Mondai ${m} <span class="muted small">· ${esc(isle.name)} · ${esc(info.vi)}</span></h2>
        ${x.conquered ? '<span class="tag pwin">🏁 Đã chinh phục</span>' : `<span class="tag">${x.done}/${x.total} chặng</span>`}</div>
      ${x.unlocked ? '' : `<p class="muted small">${A.uiIcon('lock')} Xong hết chặng Mondai ${m - 1} để mở.</p>`}
      <div class="pchain">${x.stages.map(stageButton).join('<span class="plink" aria-hidden="true"></span>')}</div>
      <div class="row preview"><span class="row prounds">${rounds}</span>
        ${App.button(x.conquered ? '🏁 Chơi lại tổng hợp' : '🏁 Chơi tổng hợp', 'path-review', `data-m="${m}" ${x.allDone ? '' : 'disabled title="Xong hết chặng của Mondai này để mở"'}`, x.allDone && !x.conquered ? 'primary' : '')}</div>
    </section>`;
  }
  function mapView() {
    const st = status();
    const html = `<div class="stack">${App.title(A.navIcon('lo-trinh') + ' Lộ trình học', 'Mỗi chặng: ' + A.uiIcon('book-open') + ' học hết từ → ' + A.uiIcon('dice') + ' ôn bằng mini game (tuỳ chọn) → ' + A.uiIcon('quill') + ' làm 20 câu. Hết chặng của một Mondai thì chơi tổng hợp 3 vòng để chinh phục.')}
      <section class="panel path-head"><div class="stack" style="gap:6px"><span class="small muted">Tiếp theo</span><h2>${esc(nextLine(st))}</h2>${continueButton(st, 'big-btn')}</div>${todayBar()}</section>
      ${[1, 2, 3, 4, 5].map(m => mondaiBlock(m, st.mondai[m])).join('')}
      ${st.next.type === 'finished' ? say('Cả 5 Mondai đã chinh phục! Thử sức với đề thi thử như thật nào~') : ''}</div>`;
    ui.justOpened = null;
    return html;
  }

  // ---------------------------------------------------------------------------
  // ① Học từ của chặng (lật thẻ / danh sách)
  // ---------------------------------------------------------------------------
  function prepareWords(stageId, list) {
    const st = LP.findStage(path(), stageId);
    if (!st) return null;
    // Từ của câu bạn từng trả lời sai (ở đảo, ôn tập…) lên trước
    const wrong = st.qids.filter(id => P.qStats(B(), id).wrong > 0).map(id => (App.db.questions.get(id) || {}).vocab).filter(Boolean);
    const queue = LP.wordQueue(st, wrong).filter(w => App.db.vocab.has(w.id));
    ui.stageId = stageId;
    ui.words = { stageId, queue, all: queue.slice(), total: queue.length, learned: 0, flipped: false, list: !!list };
    return queue;
  }
  function openWords(stageId, list) {
    const queue = prepareWords(stageId, list);
    if (!queue) return;
    if (!queue.length) { markStep(stageId, { w: 1 }); App.navigate('path', 'stage'); return; }
    App.navigate('path', 'words');
    App.announce(list ? `Danh sách ${queue.length} từ của chặng.` : `Học ${queue.length} từ của chặng. Bấm thẻ để lật.`);
  }
  function wordsDone() {
    const w = ui.words;
    if (!w) return;
    // Cân bằng EXP lần 2: xong bước "Học từ" lần đầu của chặng (lật thẻ, không tính chế độ danh sách) = 10 EXP (+ nội tại Luffy)
    const first = !steps(w.stageId).w && !w.list;
    markStep(w.stageId, { w: 1 });
    ui.words = null;
    let exp = 0;
    if (first) {
      const C = root.N3Crew, cp = root.N3CrewPage, base = root.N3Economy.PATH_WORDS_EXP;
      exp = C && cp ? C.applyPassive(cp.activeCrewId(), cp.activeCrewStage(), 'exp', base, { feature: 'path' }) : base;
      App.gainExp(exp);
    }
    const tail = exp ? ` +${exp} EXP` : '';
    App.toast(w.learned ? `📖 Đã nhớ ${w.learned} từ!${tail} Giờ ôn lại bằng mini game hoặc câu hỏi nhé` : `📖 Đã đọc hết từ của chặng!${tail}`);
    ui.stageId = w.stageId;
    App.navigate('path', 'stage');
  }
  function listHTML(w) {
    return `<ol class="pword-list">${w.all.map(({ id, wrong }) => {
      const v = App.db.vocab.get(id);
      return `<li class="panel"><div class="row"><span>${H.wordRuby(v.kanji, v.reading, 'head')}</span>${App.button('♪', 'say', `data-say="${esc(H.kanaOf(v))}" aria-label="Phát âm ${esc(v.kanji)}"`)}</div>
        <p>${wrong ? '<span class="tag pwrong">❗ Từng sai</span> ' : ''}${v.hanViet ? `<b>${esc(v.hanViet)}</b> · ` : ''}${esc(v.meaning)}</p>
        ${v.synonym ? `<p class="small">${H.synonymHTML(v.synonym)}</p>` : ''}</li>`;
    }).join('')}</ol>`;
  }
  function wordsView() {
    const w = ui.words;
    if (!w) { App.param = null; return mapView(); }
    const st = LP.findStage(path(), w.stageId);
    const tabs = `<div class="row chips" role="group" aria-label="Kiểu xem" style="justify-content:flex-start">
      <button class="chip-btn" data-action="path-wmode" data-list="0" aria-pressed="${!w.list}">${A.uiIcon('chest')} Lật thẻ</button>
      <button class="chip-btn" data-action="path-wmode" data-list="1" aria-pressed="${w.list}">📋 Danh sách (${w.total})</button></div>`;
    const head = `<div class="row"><button class="plain" data-action="path-stage" data-id="${esc(w.stageId)}">← Chặng</button><strong>${A.uiIcon('book-open')} Học từ · ${esc(stageLabel(st))}</strong></div>${tabs}`;
    if (w.list) {
      return `<div class="narrow stack path-words">${head}${listHTML(w)}
        <div class="row">${App.button(A.uiIcon('chest') + ' Lật thẻ từng từ', 'path-wmode', 'data-list="0"')}${root.N3AlbumPicker.listButton(A.uiIcon('album') + ' Lưu thành album', w.all.map(x => x.id), `Mondai ${st.mondai} · Chặng ${st.index + 1}`)}${App.button('✓ Đã đọc hết → Ôn tập', 'path-wdone', '', 'primary')}</div></div>`;
    }
    if (!w.queue.length) { wordsDone(); return ''; }
    const cur = w.queue[0], word = App.db.vocab.get(cur.id), card = B().srs[cur.id];
    const meta = `${cur.wrong ? '<span class="tag pwrong">❗ Từng sai</span> ' : ''}Mondai ${word.mondai}${card ? ' · ' + H.SRS_BADGE[SRS.badge(card)] : ''}`;
    return `<div class="narrow stack path-words">${head}
      <div class="panel"><div class="row"><strong>Đã nhớ ${w.learned}/${w.total}</strong><span class="small muted">còn ${w.queue.length} thẻ</span></div>${App.progress(w.learned, w.total, 'Số từ đã nhớ')}</div>
      ${H.flashCardHTML('pathCard', 'path-flip', w.flipped, meta, word)}
      <div class="row">${App.button('← Chưa nhớ', 'path-mem', 'data-ok="0"')}<span class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(word))}" aria-label="Phát âm"`)}${H.hasKanji(word.kanji) ? App.button('✍️', 'strokes', `data-word="${esc(word.kanji)}" data-tab="write" aria-label="Tự viết Kanji"`) : ''}</span>${App.button('Đã nhớ →', 'path-mem', 'data-ok="1"', 'primary')}</div>
      <p class="muted small">"Đã nhớ" đưa thẻ vào rương flashcard để ôn ngắt quãng. "Chưa nhớ" xếp thẻ xuống cuối hàng. Phím ← / → / cách.
        <button class="plain small" data-action="path-wdone">Đọc xong, sang ôn tập →</button></p></div>`;
  }
  function memorize(ok) {
    const w = ui.words;
    if (!w || w.list || !w.queue.length) return;
    const cur = w.queue.shift(), now = Date.now(), cardEl = $('#pathCard');
    if (ok) {
      // Cân bằng EXP lần 2: không cộng EXP từng thẻ; EXP tính khi xong bước (wordsDone)
      const before = B().srs[cur.id];
      B().srs[cur.id] = SRS.review(before || SRS.newCard(now - 1), true, now);
      w.learned++;
      App.addDaily('v', 1);
      if (root.N3FX) { root.N3FX.ok(1); root.N3FX.floatText('✓ Đã nhớ', cardEl, 'good'); }
    } else {
      if (!B().srs[cur.id]) B().srs[cur.id] = SRS.newCard(now - 1);
      w.queue.push(Object.assign({}, cur));
      if (root.N3FX) root.N3FX.bad();
    }
    App.changed();
    w.flipped = false;
    if (!w.queue.length) { wordsDone(); return; }
    App.render();
    const c = $('#pathCard');
    if (c) c.focus();
    App.announce(ok ? 'Đã nhớ.' : 'Chưa nhớ, thẻ xếp xuống cuối.');
  }

  // ---------------------------------------------------------------------------
  // Màn chuyển tiếp sau khi qua chặng
  // ---------------------------------------------------------------------------
  function afterStage(stageId) {
    ui.after = stageId;
    App.navigate('path', 'next');
  }
  function nextView() {
    const st = status(), from = LP.findStage(path(), ui.after), t = today();
    const n = st.next;
    let text, action;
    if (n.type === 'stage' && from && n.mondai === from.mondai) {
      text = `Qua chặng ${from.index + 1} rồi! Sang chặng ${n.index + 1}: học từ mới trước nha~`;
      action = App.button(`▶ Chặng ${n.index + 1}/${path()[n.mondai].length}`, 'path-continue', '', 'primary big-btn');
    } else if (n.type === 'review') {
      text = `Xong hết chặng Mondai ${n.mondai} rồi! Chơi tổng hợp 3 vòng để chinh phục nhé~`;
      action = App.button('🏁 Chơi tổng hợp', 'path-review', `data-m="${n.mondai}"`, 'primary big-btn');
    } else if (n.type === 'stage') {
      text = `Sang Mondai ${n.mondai} nào! ${esc(App.db.mondai[n.mondai].info.vi)}.`;
      action = App.button(`▶ Mondai ${n.mondai} · Chặng 1`, 'path-continue', '', 'primary big-btn');
    } else {
      text = 'Cả lộ trình đã xong! Thử đề thi thử như thật nhé~';
      action = App.button(`${A.uiIcon('jolly-roger')} Thi thử ${root.N3Quiz.MOCK_MINUTES} phút`, 'mock', '', 'primary big-btn');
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
      <div class="kt-modes">${card('match', 0, A.uiIcon('puzzle'), 'Ghép đôi', `${LP.REVIEW.matchPairs} cặp, 3 tim.`)}${card('abcd', 1, A.uiIcon('quill'), 'Trắc nghiệm', `${LP.REVIEW.abcd} câu từ đề dự đoán.`)}${card('race', 2, A.uiIcon('timer'), 'Đua ghép thẻ', `${LP.REVIEW.racePairs} cặp, tính giờ.`)}</div>
      <div class="row">${App.button('← Lộ trình', 'path-go')}${firstTodo ? App.button('▶ Chơi vòng ' + (LP.ROUNDS.indexOf(firstTodo) + 1), 'path-round', `data-m="${m}" data-round="${firstTodo}"`, 'primary') : ''}</div></div>`;
  }

  // ---------------------------------------------------------------------------
  // Trang chủ: thẻ "Học tiếp lộ trình"
  // ---------------------------------------------------------------------------
  function homeCard() {
    if (!App.db) return '';
    const st = status(), t = today();
    return `<section class="panel path-cta" aria-label="Lộ trình học"><div class="stack" style="gap:4px"><span class="kicker">${A.navIcon('lo-trinh')} LỘ TRÌNH HỌC</span>
      <h2>${esc(nextLine(st))}</h2><p class="small muted">Hôm nay: <b>${t.stages}/${t.stagesGoal}</b> chặng · <b>${t.min}/${t.minGoal}</b> phút · ${H.dueIds().length} thẻ đến hạn</p></div>
      <div class="row" style="gap:8px">${App.button('Xem lộ trình', 'path-go')}${continueButton(st, 'big-btn')}</div></section>`;
  }

  function page() {
    if (App.param === 'stage') return stageView();
    if (App.param === 'words') return wordsView();
    if (App.param === 'next') return nextView();
    if (App.param === 'review') return reviewView();
    return mapView();
  }

  App.pages.path = page;
  // Địa chỉ màn phụ: stage/<chặng> · words/<chặng> · next · review/<mondai>. Chặng sai hoặc còn khoá → bản đồ Lộ trình
  App.routes.path = {
    get: () => (App.param === 'stage' && ui.stageId ? ['stage', ui.stageId] : App.param === 'words' && ui.words ? ['words', ui.words.stageId]
      : App.param === 'next' ? ['next'] : App.param === 'review' ? ['review', ui.reviewM] : []),
    set: ([sub, id]) => {
      if (sub === 'stage' || sub === 'words') {
        if (!LP.findStage(path(), id) || !LP.isOpen(status(), id)) return null;
        ui.stageId = id;
        if (sub === 'stage') return { param: 'stage' };
        const ready = ui.words && ui.words.stageId === id ? ui.words.queue : prepareWords(id, false);
        return { param: ready.length ? 'words' : 'stage' };
      }
      if (sub === 'next') return { param: 'next' };
      if (sub === 'review' && /^[1-5]$/.test(id)) { ui.reviewM = Number(id); return { param: 'review' }; }
      return null;
    }
  };
  Object.assign(App.handlers, {
    'path-go': () => App.navigate('path', null),
    'path-stage': el => openStage(el.dataset.id),
    'path-continue': () => {
      const n = status().next;
      if (n.type === 'stage') openStage(n.id);
      else if (n.type === 'review') { ui.reviewM = n.mondai; App.navigate('path', 'review'); }
      else App.handlers.mock();
    },
    'path-words': el => openWords(el.dataset.id, el.dataset.list === '1'),
    'path-wmode': el => { if (!ui.words) return; ui.words.list = el.dataset.list === '1'; ui.words.flipped = false; App.render(); const b = $(`[data-action="path-wmode"][aria-pressed="true"]`); if (b) b.focus(); },
    'path-wdone': () => wordsDone(),
    'path-sgame': el => startStageGame(el.dataset.id, el.dataset.kind),
    'path-quiz': el => startQuiz(el.dataset.id),
    'path-after': el => afterStage(el.dataset.id),
    'path-flip': () => {
      if (!ui.words || ui.words.list) return;
      ui.words.flipped = !ui.words.flipped;
      const c = $('#pathCard');
      H.flipCardDOM(c, ui.words.flipped);
      if (root.N3FX) root.N3FX.flip();
      if (c) c.focus();
      if (ui.words.flipped && S().auto) App.speak(H.kanaOf(App.db.vocab.get(ui.words.queue[0].id)));
    },
    'path-mem': el => memorize(el.dataset.ok === '1'),
    'path-review': el => { ui.reviewM = Number(el.dataset.m) || 1; App.navigate('path', 'review'); },
    'path-round': el => startRound(Number(el.dataset.m), el.dataset.round)
  });
  document.addEventListener('keydown', event => {
    if (App.page !== 'path' || App.param !== 'words' || !ui.words || ui.words.list || event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if ($('#strokeDialog').open || event.target.matches('input,select,textarea')) return;
    if (event.key === ' ' && event.target.id !== 'pathCard') { event.preventDefault(); App.handlers['path-flip'](); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); memorize(true); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); memorize(false); }
  });

  root.N3PathPage = { owns, onFinish, resultRow, homeCard, openStage, startQuiz, startStageGame, startRound, _ui: ui, _path: path, _status: status, _steps: steps };
})(typeof window !== 'undefined' ? window : globalThis);
