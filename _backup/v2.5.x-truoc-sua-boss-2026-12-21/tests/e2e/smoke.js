// Smoke test E2E trên Edge headless (CDP) — mẫu từ app Luyện Kanji.
// Chạy: npm start (cửa sổ khác), rồi: node tests/e2e/smoke.js http://localhost:3123/
// Ảnh chụp ghi vào thư mục E2E_OUT (mặc định thư mục tạm của máy).
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9335;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-profile-' + Date.now());
const BASE = process.argv[2] || 'http://localhost:3123/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const failures = [];
const check = (ok, label) => { console.log((ok ? 'OK   ' : 'FAIL ') + label); if (!ok) failures.push(label); };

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
    const f = path.join(OUT, 'n3-e2e-' + name + '.png');
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', f);
  };
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db)')) return true; await sleep(250); } return false; };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);
  // Trả lời câu hiện tại: đúng hoặc sai
  const answer = correct => evalJs(`(() => { const s = N3App.session, q = s.questions[s.index]; const n = ${correct} ? q.answer : (q.answer % 4) + 1; document.querySelector('[data-action=answer][data-choice="' + n + '"]').click(); return q.id + (${correct} ? ' đúng' : ' sai'); })()`);
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');

  // 0) Dữ liệu của bản mẫu HTML cũ (khoá chiikawa-haitrinh-n3-v1) → phải được chuyển sang, khoá cũ giữ nguyên
  const LEGACY = JSON.stringify({ settings: { dark: false, sound: true, goal: 25, focusMin: 25 }, game: { exp: 245, berry: 90, companion: 'hachiware', treePoints: 120, fert: 3, trees: [{ type: 'apple', date: '2026-11-01' }], treeType: 'apple' },
    events: [{ day: '2026-11-18', kind: 'quiz', mondai: 1, wordId: 'm1:位置:いち', correct: true }, { day: '2026-11-19', kind: 'pomo' }], cards: { 'm1:位置:いち': { level: 2, due: 0 } } });
  await send('Page.navigate', { url: BASE + 'data/index.json' }); await sleep(800);
  await evalJs(`localStorage.setItem('chiikawa-haitrinh-n3-v1', ${JSON.stringify(LEGACY)}); 'ok'`);

  // 1) Trang chủ (điện thoại)
  await send('Page.navigate', { url: BASE });
  check(await ready(), 'Dữ liệu đề tải xong');
  // Bản 2.0: đăng nhập bắt buộc → giả lập đã đăng nhập + đã thiết lập (e2e không dùng tài khoản Google thật)
  check(await evalJs(`(() => { N3Progress.setOnboarded(N3Store.bundle, true); N3Progress.setProfileName(N3Store.bundle, 'Hải tặc Test'); N3Store.changed(); N3Cloud.simulate(); return !N3Onboard.isOpen(); })()`), 'Giả lập đăng nhập + đã thiết lập → không còn hộp thoại chặn');
  await sleep(800);
  console.log('DB', await evalJs(`JSON.stringify({vocab: N3App.db.vocab.size, questions: N3App.db.questions.size, sets: N3App.db.sets.size, islands: document.querySelectorAll('.island').length})`));
  const mig = await evalJs(`JSON.stringify({exp: N3App.totals().exp, berry: N3App.totals().berry, tree: N3App.totals().treePoints, fert: N3App.totals().fertLeft, card: !!N3Store.bundle.srs['m1:位置:いち'], buddy: N3App.companion(), goal: N3Store.bundle.settings.goal, legacyKept: localStorage.getItem('chiikawa-haitrinh-n3-v1') === ${JSON.stringify(LEGACY)}})`);
  console.log('MIGRATE', mig);
  check(/"exp":245,"berry":90,"tree":120,"fert":3,"card":true,"buddy":"luffy","goal":25,"legacyKept":true/.test(mig), 'Chuyển dữ liệu bản mẫu cũ (EXP, berry, cây, thẻ, cài đặt), khoá cũ giữ nguyên');
  await shot('1-home');

  // 2) Đảo Mondai 1 → danh sách đề
  await evalJs(`N3App.navigate('island', 1)`); await sleep(400);
  console.log('ISLAND', await evalJs(`document.querySelectorAll('.set-tile').length + ' đề'`));
  await shot('2-island');

  // 3) Làm Đề 01: đúng, đúng, sai → giải thích có nút Nét viết
  await click('[data-action=set][data-id="m1-de01"]'); await sleep(300);
  console.log(await answer(true)); await evalJs(`N3App.handlers.next()`);
  console.log(await answer(true)); await evalJs(`N3App.handlers.next()`);
  console.log(await answer(false)); await sleep(300);
  const fb = await evalJs(`JSON.stringify({feedback: !!document.querySelector('.feedback.wrong'), explain: (document.querySelector('.explain') || {}).innerText, strokes: !!document.querySelector('[data-action=strokes]')})`);
  console.log('FEEDBACK', fb);
  check(JSON.parse(fb).feedback && JSON.parse(fb).strokes, 'Câu sai hiện giải thích + nút Nét viết');
  await sleep(1500);
  await shot('3-quiz-wrong');

  // 4) Nét viết (cần mạng tới cdn.jsdelivr.net)
  await click('[data-action=strokes]'); await sleep(5000);
  const strokes = await evalJs(`document.getElementById('strokeDialog').open + ' · ' + document.querySelectorAll('#strokeCanvas svg').length + ' chữ, ' + document.querySelectorAll('#strokeCanvas .stroke-live').length + ' nét'`);
  console.log('STROKES', strokes);
  check(/^true · [1-9]/.test(strokes), 'Hộp thoại nét viết vẽ được chữ');
  await shot('4-strokes');
  await evalJs(`N3Strokes.close()`);

  // 5) Tải lại trang → hỏi "Làm tiếp?" → tiếp đúng câu 3, giữ đáp án đã chọn
  const before = await evalJs(`JSON.stringify({a: N3App.totals().a, exp: N3App.totals().exp, cards: Object.keys(N3Store.bundle.srs).length})`);
  await sleep(700);
  await send('Page.navigate', { url: BASE });
  await ready();
  await evalJs(`N3Cloud.simulate()`);   // phiên đăng nhập (giả lập) được khôi phục khi mở lại trang
  await sleep(800);
  const after = await evalJs(`JSON.stringify({a: N3App.totals().a, exp: N3App.totals().exp, cards: Object.keys(N3Store.bundle.srs).length})`);
  console.log('BEFORE', before, 'AFTER', after);
  check(before === after, 'Tải lại trang: tiến trình (số câu, EXP, thẻ) vẫn còn');
  check(await evalJs(`document.getElementById('resumeDialog').open`), 'Mở lại trang: hiện hộp thoại "Làm tiếp?"');
  await shot('5a-resume');
  await click('[data-action=resume-yes]'); await sleep(400);
  const resumed = await evalJs(`(() => { const s = N3App.session; return N3App.page + ' · câu ' + (s.index + 1) + ' · đã trả lời ' + s.answers.filter(Boolean).length + ' · ' + document.querySelectorAll('.answer.wrong').length + ' ô sai'; })()`);
  console.log('RESUMED', resumed);
  check(resumed === 'quiz · câu 3 · đã trả lời 3 · 1 ô sai', 'Làm tiếp đúng câu đang làm, giữ đáp án đã chọn');

  // 6) Làm nốt Đề 01 → kết quả, điểm cao nhất + lịch sử lần làm được lưu
  await evalJs(`N3App.handlers.next()`);
  for (let i = 3; i < 10; i++) { await answer(true); await evalJs(`N3App.handlers.next()`); }
  await sleep(400);
  console.log('RESULT', await evalJs(`N3App.page + ' · ' + document.querySelector('.result-hero h1').innerText + ' · best ' + N3Store.bundle.sets['m1-de01'].best + ' · ' + N3Store.bundle.sets['m1-de01'].runs.length + ' lần · session done ' + N3Store.bundle.session.done`));
  check(await evalJs(`N3Store.bundle.sets['m1-de01'].best === 90 && N3Store.bundle.sets['m1-de01'].runs.length === 1 && N3Store.bundle.session.done === true`), 'Đề 01: điểm cao nhất 90%, lịch sử 1 lần, phiên đã đóng');
  await shot('5-results');

  // 6b) Thi thử: làm 2 câu, tải lại → khôi phục câu & đồng hồ; lần sau chọn "Bỏ phiên này"
  await evalJs(`N3App.handlers.mock()`); await sleep(300);
  const mockIds = await evalJs(`N3App.session.questions.map(q => q.id).join(',')`);
  await answer(true); await evalJs(`N3App.handlers.next()`); await answer(false);
  await sleep(2500);
  await send('Page.navigate', { url: BASE }); await ready(); await sleep(800);
  await click('[data-action=resume-yes]'); await sleep(400);
  const mockBack = await evalJs(`(() => { const s = N3App.session; return (s.questions.map(q => q.id).join(',') === ${JSON.stringify(mockIds)}) + ' · câu ' + (s.index + 1) + ' · ' + document.getElementById('clock').innerText; })()`);
  console.log('MOCK RESUMED', mockBack);
  check(/^true · câu 2 · 29:5\d$/.test(mockBack), 'Thi thử: khôi phục đúng 35 câu, câu đang làm và đồng hồ');
  await send('Page.navigate', { url: BASE }); await ready(); await sleep(800);
  await click('[data-action=resume-no]'); await sleep(300);
  check(await evalJs(`N3Store.bundle.session.done === true && !document.getElementById('resumeDialog').open`), '"Bỏ phiên này" đóng phiên làm dở');

  // 6c) Nhập file sao lưu: gộp, không ghi đè
  const imp = await evalJs(`(() => {
    const before = Object.keys(N3Store.bundle.q).length, a = N3App.totals().a;
    const file = N3Progress.empty();
    N3Progress.recordAnswer(file, 'may-khac', 'm2-de01-q1', 2, false);
    N3Progress.recordAnswer(file, 'may-khac', 'm1-de01-q1', 3, true);
    const added = N3App.importBackup(JSON.parse(JSON.stringify(file)));
    const again = N3App.importBackup(JSON.parse(JSON.stringify(file)));
    return [before, Object.keys(N3Store.bundle.q).length, added, again, N3App.totals().a - a, N3Store.bundle.sets['m1-de01'].best].join(',');
  })()`);
  console.log('IMPORT', imp);
  const [qb, qa, added, again, da, bestAfter] = imp.split(',').map(Number);
  check(qa === qb + 1 && added === 1 && again === 0 && da === 2 && bestAfter === 90, 'Nhập file sao lưu: gộp thêm dữ liệu, nhập lại không nhân đôi, không mất điểm cũ');

  // 6d) Bước 5: đánh dấu câu (🔖 / phím F), ôn câu sai, ôn câu đã đánh dấu
  await evalJs(`N3App.handlers.set({dataset:{id:'m2-de01'}})`); await sleep(300);
  await click('.flag-btn'); await sleep(200);
  check(await evalJs(`N3Progress.qStats(N3Store.bundle, 'm2-de01-q1').flag === true && document.querySelector('.flag-btn').getAttribute('aria-pressed') === 'true'`), 'Bấm 🔖 đánh dấu câu đang làm');
  await answer(false); await sleep(200);
  await evalJs(`N3App.navigate('practice')`); await sleep(300);
  const rv = await evalJs(`[...document.querySelectorAll('.review-box')].map(b => b.innerText.replace(/\\s+/g, ' ').slice(0, 40)).join(' | ')`);
  console.log('REVIEW', rv);
  await shot('5b-review');
  await click('[data-action=review-wrong]'); await sleep(300);
  const rw = await evalJs(`N3App.session.kind + ' · ' + N3App.session.questions.length + ' câu · có m1-de01-q3: ' + N3App.session.questions.some(q => q.id === 'm1-de01-q3') + ' · có m1-de01-q1: ' + N3App.session.questions.some(q => q.id === 'm1-de01-q1') + ' · có m2-de01-q1: ' + N3App.session.questions.some(q => q.id === 'm2-de01-q1')`);
  console.log('REVIEW WRONG', rw);
  check(/^review · \d+ câu · có m1-de01-q3: true · có m1-de01-q1: false · có m2-de01-q1: true$/.test(rw), 'Ôn câu sai: gồm câu lần gần nhất còn sai, không gồm câu đã làm đúng');
  await evalJs(`N3App.navigate('practice')`); await sleep(200);
  await click('[data-action=review-flag]'); await sleep(300);
  check(await evalJs(`N3App.session.questions.map(q => q.id).join() === 'm2-de01-q1'`), 'Ôn câu đã đánh dấu');
  await evalJs(`N3App.navigate('stats')`); await sleep(500);
  const chart = await evalJs(`(() => { const cols = document.querySelectorAll('.chart .col'); const last = cols[cols.length - 1]; last.querySelector('.hit').dispatchEvent(new PointerEvent('pointermove', {bubbles: true})); const tip = document.querySelector('.chart-tip'); return cols.length + ' cột · ' + document.querySelectorAll('.chart .ok').length + ' cột đúng · tip: ' + (!tip.hidden && tip.innerText) + ' · bảng ' + document.querySelectorAll('.data-table tbody tr').length + ' dòng'; })()`);
  console.log('CHART', chart);
  check(/^30 cột · [1-9]\d* cột đúng · tip: \d\d\/\d\d: \d+ câu/.test(chart), 'Biểu đồ 30 ngày có cột, tooltip, bảng số liệu');
  await sleep(600);
  await shot('5c-chart');
  // PWA: service worker đăng ký, manifest có
  const pwa = await evalJs(`(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r + ' · ' + !!document.querySelector('link[rel=manifest]'); })()`);
  console.log('PWA', pwa);
  check(pwa === 'true · true', 'PWA: service worker đã đăng ký, có manifest');

  // 6e) Furigana: hiện trên Hán tự; KHÔNG lộ đáp án trước khi trả lời (M1: từ gạch chân, M2: các phương án)
  await evalJs(`N3App.handlers.set({dataset:{id:'m1-de02'}})`); await sleep(300);
  const f1 = await evalJs(`(() => { const p = document.getElementById('quizPrompt'); return p.querySelectorAll('rt').length + ' rt · trong từ gạch chân: ' + p.querySelectorAll('u rt').length; })()`);
  await shot('5d-furigana-m1-truoc');
  await answer(true); await sleep(300);
  const f1b = await evalJs(`document.querySelectorAll('#quizPrompt u rt').length`);
  console.log('FURI M1', f1, '→ sau khi trả lời:', f1b);
  check(/^[1-9]\d* rt · trong từ gạch chân: 0$/.test(f1) && f1b > 0, 'Furigana M1: có trên câu, ẩn ở từ được hỏi tới khi trả lời');
  await sleep(800);
  await shot('5e-furigana-m1-sau');
  await evalJs(`N3App.handlers.set({dataset:{id:'m2-de01'}})`); await sleep(300);
  const f2 = await evalJs(`document.querySelectorAll('.answers rt').length`);
  await answer(false); await sleep(200);
  const f2b = await evalJs(`document.querySelectorAll('.answers rt').length`);
  console.log('FURI M2', f2, '→', f2b);
  check(f2 === 0 && f2b > 0, 'Furigana M2: các phương án Hán tự chỉ có furigana sau khi trả lời');
  await click('.furi-btn'); await sleep(200);
  const off = await evalJs(`document.body.classList.contains('no-furi') + ' · ' + getComputedStyle(document.querySelector('.answers rt')).display + ' · ' + N3Store.bundle.settings.furigana`);
  await click('.furi-btn'); await sleep(200);
  console.log('FURI TOGGLE', off);
  check(off === 'true · none · false' && await evalJs(`!document.body.classList.contains('no-furi')`), 'Nút ふ bật / tắt furigana');

  // 6f) Bản 1.5: cách đọc nằm TRÊN chữ (<ruby>), không còn "ころ(ぶ)"; tiêu đề từ luôn có furigana kể cả khi tắt ふ
  await evalJs(`N3App.handlers.set({dataset:{id:'m1-de01'}})`); await sleep(300);
  await evalJs(`(() => { const s = N3App.session; N3App.recordAnswer(s.questions[s.index].answer); })()`); await sleep(300);
  const fb15 = await evalJs(`(() => { const f = document.querySelector('.feedback'), clone = f.cloneNode(true);
    clone.querySelectorAll('.example, .muted').forEach(e => e.remove());
    const head = f.querySelector('.explain .head'), ans = f.querySelector('p strong + .jp');
    return JSON.stringify({ id: N3App.session.questions[N3App.session.index].id, ruby: f.querySelectorAll('ruby').length, paren: /[ぁ-んァ-ン][(（]/.test(clone.textContent),
      head: head && head.innerHTML, ans: ans && ans.innerHTML });
  })()`);
  console.log('FURI 1.5', fb15);
  const f15 = JSON.parse(fb15);
  check(f15.ruby > 0 && !f15.paren && /<rt>/.test(f15.head) && /<rt>/.test(f15.ans), 'Giải thích M1: tiêu đề từ + "Đáp án đúng" có furigana trên chữ, không còn ngoặc');
  await click('.furi-btn'); await sleep(200);
  const headOff = await evalJs(`getComputedStyle(document.querySelector('.explain .head rt')).display`);
  await click('.furi-btn'); await sleep(200);
  check(headOff !== 'none', 'Tắt ふ: tiêu đề từ trong phần giải thích vẫn có furigana');

  // 7) Mondai 5 (câu cách dùng) và Mondai 3
  await evalJs(`N3App.handlers.random({dataset:{mode:'5'}})`); await sleep(300);
  console.log('M5', await evalJs(`document.getElementById('quizPrompt').innerText + ' | gạch chân trong đáp án: ' + document.querySelectorAll('.answers.sentences u').length`));
  await answer(true); await sleep(1500);
  await shot('6-m5');
  await evalJs(`N3App.handlers.set({dataset:{id:'m3-de01'}})`); await sleep(1200);
  await shot('7-m3');

  // 8) Thi thử như đề thật
  await evalJs(`N3App.handlers.mock()`); await sleep(300);
  const mock = await evalJs(`(() => { const s = N3App.session; const c = [1,2,3,4,5].map(m => s.questions.filter(q => q.mondai === m).length); return s.questions.length + ' câu ' + c.join('/') + ' · ' + document.getElementById('clock').innerText; })()`);
  console.log('MOCK', mock);
  check(/^35 câu 8\/6\/11\/5\/5 · (30:00|29:5\d)/.test(mock), 'Thi thử: 35 câu 8/6/11/5/5, 30 phút');

  // 9) Flashcard, Từ điển, Nhật ký
  await evalJs(`N3App.navigate('flash')`); await sleep(300);
  await click('#flashCard'); await sleep(1200);
  await shot('8-flash');
  await evalJs(`N3App.navigate('dict')`); await sleep(200);
  await evalJs(`(() => { const i = document.getElementById('query'); i.value = 'ichi'; i.dispatchEvent(new Event('input', {bubbles: true})); })()`); await sleep(300);
  const dict = await evalJs(`document.querySelector('#matches [role=status]').innerText + ' · ' + [...document.querySelectorAll('#matches .entry h2')].slice(0,3).map(h => h.innerText).join(',')`);
  console.log('DICT', dict);
  check(/位置/.test(dict), 'Từ điển: tìm "ichi" ra 位置');
  await shot('9-dict');
  await evalJs(`N3App.navigate('stats')`); await sleep(1200);
  await shot('10-stats');

  // 9b) Bản dịch câu đề (1.6): dữ liệu chưa duyệt câu nào → gắn q.vi giả cho câu dài nhất M3, M5 và một câu M1
  const VI_SETUP = `(() => {
    const longest = m => [...N3App.db.questions.values()].filter(q => q.mondai === m).sort((a, b) => (b.prompt + b.choices.join('')).length - (a.prompt + a.choices.join('')).length)[0];
    const qs = [longest(3), longest(5), N3App.db.questions.get('m1-de01-q2')];
    qs.forEach(q => { q.vi = 'BẢN DỊCH THỬ ' + q.id + ' — câu tiếng Việt khá dài để xem dòng chữ có xuống dòng gọn gàng trên màn hình hẹp hay không'; });
    return qs.map(q => q.id);
  })()`;
  const viIds = await evalJs(VI_SETUP);
  console.log('VI', viIds);
  const viState = `(() => { const t = document.getElementById('app').innerText + ' ' + document.getElementById('notice').textContent; const el = document.querySelector('.quiz-panel .vi-line');
    return { line: !!el, lang: el ? el.lang : '', leak: /BẢN DỊCH THỬ/.test(t.replace(el ? el.innerText : '', '')), text: el ? el.innerText : '' }; })()`;
  const viRun = async tag => {
    await evalJs(`N3App.startSession({ kind: 'review', mondai: null, questions: ${JSON.stringify(viIds)}.map(id => N3App.db.questions.get(id)), host: N3App.companion(), label: 'Thử bản dịch' })`); await sleep(300);
    const before = await evalJs(viState);
    check(!before.line && !before.leak, `[${tag}] Trước khi trả lời: không có bản dịch (cả trang lẫn vùng announce)`);
    await answer(false); await sleep(400);
    const after = await evalJs(viState);
    check(after.line && after.lang === 'vi' && /^Dịch câu → BẢN DỊCH THỬ m3-/.test(after.text), `[${tag}] Sau khi trả lời M3: hiện khung "Dịch câu →", lang="vi"`);
    await evalJs(`window.scrollTo(0, 0)`); await shot(`vi-${tag}-m3`);
    await click('[data-action=next]'); await sleep(300);
    await answer(false); await sleep(400);
    const m5 = await evalJs(viState);
    check(/Câu [1-4１-４①-④]/.test(m5.text) && /m5-|th-/.test(m5.text), `[${tag}] M5: bản dịch ghi rõ câu đúng`);
    await evalJs(`document.querySelector('.quiz-panel .vi-line').scrollIntoView({block: 'center'})`); await sleep(200);
    await shot(`vi-${tag}-m5`);
    await evalJs(`N3App.finish()`); await sleep(600);
    const res = await evalJs(`document.querySelectorAll('.review-list .vi-line').length`);
    check(res === 3, `[${tag}] Trang Kết quả: bản dịch dưới mỗi câu cần ôn (2 sai + 1 chưa trả lời) (${res})`);
    await shot(`vi-${tag}-ketqua`);
  };
  await viRun('390-sang');
  // Thi thử: không hiện khi làm bài
  await evalJs(`N3App.handlers.mock()`); await sleep(300);
  await evalJs(`N3App.session.questions[0].vi = 'BẢN DỊCH THỬ mock'`);
  await answer(true); await sleep(300);
  check(await evalJs(`!document.querySelector('.quiz-panel .vi-line')`), 'Thi thử: không hiện bản dịch khi đang làm');
  await evalJs(`N3Store.bundle.session.done = true; N3App.navigate('home')`); await sleep(200);
  // Công tắc Cài đặt
  await evalJs(`N3App.navigate('settings')`); await sleep(300);
  await click('[data-setting=showVi]'); await sleep(600);
  check(await evalJs(`N3Store.bundle.settings.showVi === false && JSON.parse(localStorage.getItem('n3mondai-progress')).settings.showVi === false`), 'Cài đặt: tắt "Hiện bản dịch", lưu vào settings (đồng bộ được)');
  await evalJs(`N3App.startSession({ kind: 'review', mondai: null, questions: [N3App.db.questions.get('m1-de01-q2')], host: N3App.companion(), label: 'x' })`); await sleep(300);
  await answer(true); await sleep(300);
  check(await evalJs(`!document.querySelector('.vi-line')`), 'Tắt bản dịch: sau khi trả lời không hiện');
  await evalJs(`N3App.navigate('settings')`); await sleep(300);
  await click('[data-setting=showVi]'); await sleep(200);
  await evalJs(`N3App.navigate('home')`); await sleep(200);

  // 10) Giao diện tối + màn hình máy tính
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await evalJs(`N3App.navigate('home')`); await sleep(1500);
  await shot('11-desktop-light');
  await click('#theme'); await sleep(1500);
  check(await evalJs(`document.documentElement.dataset.theme === 'dark'`), 'Bật giao diện tối');
  await shot('12-desktop-dark');
  await evalJs(`N3App.navigate('island', 4)`); await sleep(1200);
  await shot('13-desktop-dark-island');
  await evalJs(`N3App.navigate('garden')`); await sleep(1200);
  await shot('14-desktop-dark-garden');
  await evalJs(`N3App.navigate('settings')`); await sleep(800);
  console.log('CLOUD', await evalJs(`document.getElementById('cloudSection').innerText.replace(/\s+/g, ' ').slice(0, 140)`));
  await shot('15-desktop-dark-settings');
  // Bản dịch: máy tính 1366×768 tối, điện thoại tối, máy tính sáng
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await viRun('1366-toi');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await viRun('390-toi');
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await click('#theme'); await sleep(800);
  await viRun('1366-sang');
  const overflow = await evalJs(`document.documentElement.scrollWidth <= innerWidth`);
  check(overflow, 'Không tràn ngang');

  // 11) Không chèn HTML thô từ dữ liệu: không có thẻ <script> lạ trong #app
  check(await evalJs(`document.querySelectorAll('#app script').length === 0`), 'Không có <script> trong nội dung trang');

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
