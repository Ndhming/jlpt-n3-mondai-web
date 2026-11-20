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

  // 1) Trang chủ (điện thoại)
  await send('Page.navigate', { url: BASE });
  check(await ready(), 'Dữ liệu đề tải xong');
  await sleep(800);
  console.log('DB', await evalJs(`JSON.stringify({vocab: N3App.db.vocab.size, questions: N3App.db.questions.size, sets: N3App.db.sets.size, islands: document.querySelectorAll('.island').length})`));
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
  const fb = await evalJs(`JSON.stringify({feedback: !!document.querySelector('.feedback.wrong'), explain: (document.querySelector('.explain') || {}).innerText, strokes: !!document.querySelector('[data-action=strokes]'), wrongVocab: N3App.session.questions[2].vocab})`);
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

  // 5) Tải lại trang → tiến trình vẫn còn
  const before = await evalJs(`JSON.stringify({events: N3App.state.events.length, cards: Object.keys(N3App.state.cards).length, exp: N3App.state.game.exp})`);
  await sleep(600); // chờ debounce lưu
  await send('Page.navigate', { url: BASE });
  await ready(); await sleep(500);
  const after = await evalJs(`JSON.stringify({events: N3App.state.events.length, cards: Object.keys(N3App.state.cards).length, exp: N3App.state.game.exp})`);
  console.log('BEFORE', before, 'AFTER', after);
  check(before === after && JSON.parse(after).events === 3, 'Tải lại trang: tiến trình (3 câu, thẻ, EXP) vẫn còn');

  // 6) Làm trọn Đề 01 → kết quả, điểm cao nhất của đề được lưu
  await evalJs(`N3App.handlers.set({dataset:{id:'m1-de01'}})`); await sleep(200);
  for (let i = 0; i < 10; i++) { await answer(i !== 4); await evalJs(`N3App.handlers.next()`); }
  await sleep(400);
  console.log('RESULT', await evalJs(`N3App.page + ' · ' + document.querySelector('.result-hero h1').innerText + ' · best ' + N3App.state.game.bestSet['m1-de01']`));
  check(await evalJs(`N3App.state.game.bestSet['m1-de01'] === 90`), 'Đề 01: điểm cao nhất 90%');
  await shot('5-results');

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
