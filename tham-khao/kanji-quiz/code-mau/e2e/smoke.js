// Smoke test E2E trên Edge headless (CDP). Chạy: npm start (cửa sổ khác), rồi node tests/e2e/smoke.js http://localhost:3000/
// Dùng hồ sơ trình duyệt trống, nạp dữ liệu bản cũ để thử chuyển đổi, làm bài, đổi chế độ, mở các cửa sổ, chụp ảnh vào thư mục tạm (E2E_OUT).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9334;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'kanji-e2e-profile-' + Date.now());
const BASE = process.argv[2] || 'http://localhost:3000/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(250); } }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const logs = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text).split('\n').slice(0, 3).join(' | '));
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type))
      logs.push(msg.params.type.toUpperCase() + ': ' + msg.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') logs.push('LOG: ' + msg.params.entry.text.slice(0, 200) + ' ' + (msg.params.entry.url || ''));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async expr => {
    const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.result.exceptionDetails) return 'EVAL ERROR: ' + (res.result.exceptionDetails.exception?.description || res.result.exceptionDetails.text);
    return res.result.result.value;
  };
  const shot = async name => {
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const f = path.join(OUT, 'kanji-e2e-' + name + '.png');
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', f);
  };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');

  // 1) Seed legacy (v1) data to test migration
  await send('Page.navigate', { url: BASE + 'favicon.svg' });
  await sleep(1500);
  await evalJs(`localStorage.setItem('kanji_n3_app_state_v6', JSON.stringify({masteredWords:['安定','安否'],historyLogs:[{setId:1,isMega:false,isWeakest:false,words:[{kanji:'安定'}],passed:true,p1Score:20,p2Score:20,p3Score:20,attempts:3,date:'1/10/2026'}],wordMistakeMap:{'安否':4},currentSetIndex:2,setAttemptCount:1})); localStorage.setItem('kanji_ui_theme','washi'); 'ok'`);

  await send('Page.navigate', { url: BASE });
  await sleep(9000);
  const state = () => evalJs(`JSON.stringify({deck: KanjiApp.state.deckId, title: KanjiApp.state.deckTitle, words: KanjiApp.state.words.length, mode: KanjiApp.state.mode,
     run: KanjiApp.state.run && {kind: KanjiApp.state.run.kind, set: KanjiApp.state.run.setIndex, phase: KanjiApp.state.run.phaseIdx, q: KanjiApp.state.run.qIndex, scores: KanjiApp.state.run.scores},
     prompt: document.getElementById('questionKanji').innerText.trim(), hud: document.getElementById('deckPctText').innerText + ' ' + document.getElementById('unseenCountText').innerText + ' | ' + document.getElementById('questionCounterText').innerText + ' | ' + document.getElementById('dailyGoalText').innerText,
     cloud: KanjiCloud._status().status, opts: [0,1,2,3].map(i=>document.getElementById('optionText-'+i).innerText)})`);
  console.log('INIT', await state());
  console.log('MIGRATED', await evalJs(`JSON.stringify({m: KanjiStore.bundle.decks.n3.masteredWords, logs: KanjiStore.bundle.decks.n3.historyLogs.length, mist: KanjiStore.bundle.decks.n3.wordMistakeMap})`));
  // Lần mở đầu trong ngày trên điện thoại: cửa sổ Hôm nay tự mở
  console.log('TODAY', await evalJs(`KanjiUI.isOpen('todayModal') + ' | ' + [...document.querySelectorAll('#todayModalBody .today-step')].map(li => li.className.replace('today-step','').trim() + ':' + li.querySelector('.today-title').innerText).join(' / ')`));
  await shot('0-today');
  await evalJs(`KanjiUI.closeModal('todayModal')`);
  console.log('MOBILE UI', await evalJs(`JSON.stringify({nav: getComputedStyle(document.getElementById('bottomNav')).display, reviewBtn: getComputedStyle(document.getElementById('reviewBtn')).display, side: getComputedStyle(document.getElementById('sideCol')).display, dots: document.querySelectorAll('#progressDots .q-dot').length, kbdHint: getComputedStyle(document.querySelector('.kbd-hint')).display})`));
  await shot('1-quiz');

  // 2) Answer: 3 correct then 1 wrong (MCQ)
  const answer = async correct => evalJs(`(() => { const btns=[0,1,2,3].map(i=>document.getElementById('optionBtn-'+i)); const b = btns.find(b => (b.dataset.correct==='true')===${correct}); b.click(); return document.getElementById('feedbackTitle').innerText; })()`);
  for (let i = 0; i < 3; i++) { console.log('ans', await answer(true)); await sleep(400); await evalJs(`KanjiApp.nextQuestion()`); }
  console.log('ans', await answer(false)); await sleep(400);
  console.log('SHEET', await evalJs(`(() => { const r = document.getElementById('feedbackBox').getBoundingClientRect(); return getComputedStyle(document.getElementById('feedbackBox')).position + ' bottom=' + Math.round(r.bottom) + '/' + innerHeight + ' dots=' + [...document.querySelectorAll('#progressDots .q-dot')].slice(0,5).map(d => d.className.replace('q-dot','').trim() || '-').join(','); })()`));
  await shot('2-wrong');
  // Cặp hay nhầm được ghi + khung báo sai nêu từ đã chọn nhầm; Hán Việt từng chữ mở cửa sổ chữ
  console.log('CONFUSION', await evalJs(`JSON.stringify(KanjiStore.bundle.decks.n3.confusions) + ' | ' + (document.querySelector('#feedbackDetail .chosen-wrong') || {}).innerText + ' | chips ' + [...document.querySelectorAll('#feedbackDetail .char-chip')].map(b => b.innerText.replace(/\\s+/g, ' ')).join(', ')`));
  await evalJs(`document.querySelector('#feedbackDetail .char-chip').click()`); await sleep(1500);
  console.log('CHAR', await evalJs(`KanjiUI.isOpen('charModal') + ' | ' + document.getElementById('charTitle').innerText + ' | ' + document.getElementById('charHan').innerText + ' | ' + document.getElementById('charCount').innerText + ' | rows ' + document.querySelectorAll('#charWordList .mini-word').length`));
  await shot('2c-char');
  await evalJs(`KanjiUI.closeModal('charModal')`);
  await evalJs(`KanjiApp.nextQuestion()`);
  console.log('AFTER4', await state());
  console.log('SRS', await evalJs(`Object.keys(KanjiStore.bundle.srs).length + ' cards; daily ' + JSON.stringify(KanjiStore.dayTotals(KanjiUtil.dayKey()))`));

  // 2b) Làm hết Lần 1 (sai 1 câu ở trên) → tổng kết có danh sách từ sai → học riêng từ sai → về đề
  for (let i = 0; i < 25 && await evalJs(`!KanjiUI.isOpen('setResultModal')`); i++) { await answer(true); await sleep(380); await evalJs(`KanjiApp.nextQuestion()`); }
  console.log('SUMMARY', await evalJs(`document.getElementById('resultModalTitle').innerText + ' | ' + document.getElementById('resultWrongTitle').innerText + ' | rows ' + document.querySelectorAll('#resultWrongList .mini-word').length + ' | btns ' + [...document.querySelectorAll('#resultMoreBtns button')].map(b => b.innerText).join(', ')`));
  await shot('2b-summary');
  await evalJs(`document.querySelector('#resultMoreBtns button').click()`); await sleep(400);
  console.log('FIX RUN', await state());
  await evalJs(`KanjiApp.returnToMain()`); await sleep(300);
  console.log('BACK FROM FIX', await state());

  // 3) Reload → resume
  await send('Page.navigate', { url: BASE });
  await sleep(8000);
  console.log('RESUME', await state());

  // 4) Typing mode: type right answer via romaji
  await evalJs(`KanjiApp.setMode('typing')`); await sleep(500);
  const typing = await evalJs(`(() => { const w = KanjiApp.state.run.order[KanjiApp.state.run.qIndex]; const inp = document.getElementById('answerInput'); inp.value = w.hiragana; KanjiApp.handleLiveTyping(inp.value); return w.kanji + ' ' + document.getElementById('feedbackTitle').innerText; })()`);
  console.log('TYPING', typing);
  await sleep(400); await evalJs(`KanjiApp.nextQuestion()`);
  await evalJs(`(() => { const inp = document.getElementById('answerInput'); inp.value = 'xyz'; KanjiApp.submitTypingAnswer(); })()`);
  await sleep(300);
  await shot('3-typing-wrong');

  // 5) Reverse + listen
  await evalJs(`KanjiApp.setMode('reverse')`); await sleep(500);
  console.log('REVERSE', await state()); await shot('4-reverse');
  await evalJs(`KanjiApp.setMode('listen')`); await sleep(800);
  console.log('LISTEN', await state()); await shot('5-listen');
  await evalJs(`KanjiApp.setMode('quiz')`); await sleep(300);

  // 6) Modals
  await evalJs(`KanjiUI.openModal('statsModal')`); await sleep(600); await shot('6-stats');
  console.log('STATS', await evalJs(`document.getElementById('statsTodaySets').innerText + ' đề, ôn ' + document.getElementById('statsTodayReview').innerText + ' | ' + document.getElementById('statsTodayMsg').innerText + ' | due ' + document.getElementById('srsDue').innerText + ' | cells ' + document.querySelectorAll('#heatmapGrid .heat-cell').length`));
  await evalJs(`KanjiUI.closeModal('statsModal'); KanjiUI.openModal('deckModal')`); await sleep(400); await shot('7-decks');
  await evalJs(`KanjiApp.chooseDeck('n2gt~p3')`); await sleep(2500);
  console.log('DECK P3', await state());
  await evalJs(`KanjiUI.openModal('dictionaryModal')`); await sleep(500);
  console.log('DICT', await evalJs(`document.getElementById('dictCount').innerText`));
  await evalJs(`document.getElementById('dictSearchInput').value='hyouban'; KanjiApp.filterDictionary()`); await sleep(300);
  console.log('DICT romaji search', await evalJs(`document.getElementById('dictCount').innerText`));
  await evalJs(`KanjiUI.closeModal('dictionaryModal'); KanjiStrokes.open('評判')`); await sleep(4500); await shot('8-strokes');
  console.log('STROKES', await evalJs(`document.querySelectorAll('#strokeCanvas svg').length + ' svgs, ' + document.querySelectorAll('#strokeCanvas .stroke-live').length + ' strokes'`));
  await evalJs(`KanjiUI.closeModal('strokeModal')`);

  // 7) Back to n3: progress kept per deck
  await evalJs(`KanjiApp.chooseDeck('n3')`); await sleep(1500);
  console.log('BACK N3', await state());

  // 7b) Cặp hay nhầm: tab trong cửa sổ Từ hay sai, đề ôn các cặp (từ kia luôn là đáp án gây nhiễu)
  await evalJs(`KanjiUI.openModal('weakestModal'); KanjiApp.setWeakTab('pairs')`); await sleep(300);
  console.log('PAIRS', await evalJs(`document.querySelectorAll('#weakestListContainer .pair-row').length + ' cặp | ' + document.getElementById('weakestTopMistake').innerText`));
  await shot('9b-pairs');
  await evalJs(`KanjiApp.startWeakTab()`); await sleep(400);
  console.log('CONFUSE RUN', await evalJs(`(() => { const r = KanjiApp.state.run; const w = r.order[r.qIndex]; const opts = [0,1,2,3].map(i => document.getElementById('optionBtn-'+i).dataset.kanji); return r.kind + ' ' + r.words.length + ' từ | hỏi ' + w.kanji + ' | đáp án thuộc ' + opts.join(','); })()`));
  await evalJs(`KanjiApp.setWeakTab('words'); KanjiApp.returnToMain()`); await sleep(300);

  // 7c) Ôn tất cả bộ: một từ chỉ có ở bộ N2 giáo trình đến hạn → nút Ôn tập ôn được ngay khi đang ở bộ N3
  console.log('REVIEW ALL', await evalJs(`(async () => {
    await KanjiApp.ensureAllWords();
    const other = [...KanjiApp.state.allByKanji.values()].find(w => !KanjiApp.state.byKanji.has(w.kanji));
    KanjiStore.bundle.srs[other.kanji] = { d: Date.now() - 86400000 * 2, i: 1, e: 2.5, r: 1, l: 0, t: Date.now() - 86400000 * 3 };
    // Thẻ của từ không còn trong bộ nào: không được tính vào mục tiêu ngày
    KanjiStore.bundle.srs['無効語'] = { d: Date.now() - 86400000 * 2, i: 1, e: 2.5, r: 1, l: 0, t: Date.now() - 86400000 * 3 };
    KanjiApp.updateMetrics();
    const badge = document.getElementById('reviewDueBadge').innerText;
    const today = KanjiStore.todayGoal().pending;
    await KanjiApp.startReview();
    const r = KanjiApp.state.run;
    return 'badge ' + badge + ' | pending ' + today + ' | ' + r.kind + ' gồm ' + r.words.map(w => w.kanji).join(',') + ' | có từ bộ khác: ' + r.words.some(w => w.kanji === other.kanji);
  })()`));
  await evalJs(`KanjiApp.returnToMain()`); await sleep(300);
  // 8) Weakest run + return to main
  await evalJs(`KanjiApp.startWeakest()`); await sleep(300);
  console.log('WEAK', await state());
  await evalJs(`KanjiApp.returnToMain()`); await sleep(300);
  console.log('MAIN', await state());
  await evalJs(`KanjiUI.openModal('historyModal')`); await sleep(300); await shot('9-history');
  await evalJs(`KanjiUI.closeModal('historyModal'); KanjiUI.openModal('cloudModal')`); await sleep(300); await shot('10-cloud');

  // 9) Theme dark + desktop width
  await evalJs(`KanjiUI.closeModal('cloudModal'); KanjiUI.applyUiTheme('sakura')`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE }); await sleep(7000);
  await evalJs(`(() => { const b = [0,1,2,3].map(i=>document.getElementById('optionBtn-'+i)).find(b => b.dataset.correct !== 'true'); b.click(); })()`); await sleep(2500);
  console.log('DESKTOP SIDE', await evalJs(`JSON.stringify({side: getComputedStyle(document.getElementById('sideCol')).display, nav: getComputedStyle(document.getElementById('bottomNav')).display, sheet: getComputedStyle(document.getElementById('feedbackBox')).position, today: document.querySelectorAll('#todaySide .today-step').length, wrong: document.querySelectorAll('#recentWrongSide .mini-word').length, strokes: document.querySelectorAll('#strokeSide svg').length + ' svg ' + document.getElementById('strokeSideWord').innerText, todayModal: KanjiUI.isOpen('todayModal')})`));
  await shot('11-desktop-sakura');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await evalJs(`KanjiUI.applyUiTheme('washi')`); await sleep(300); await shot('12-desktop-washi');
  console.log('typing.html →', await (async () => { await send('Page.navigate', { url: BASE + 'typing.html' }); await sleep(6000); return evalJs('location.href + " mode=" + KanjiApp.state.mode'); })());

  console.log('--- LOGS ---');
  console.log(logs.filter(l => !/Tracking Prevention|tailwindcss.com should not|will be deprecated/.test(l)).join('\n') || '(no errors)');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(0), 500);
})().catch(e => { console.error(e); process.exit(1); });
