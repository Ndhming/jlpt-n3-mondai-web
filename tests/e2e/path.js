/**
 * E2E bản 2.2–2.3 — "🧭 Lộ trình học": thẻ trang chủ, menu ☰ Thêm, chặng 1 Mondai 1 theo thứ tự mới: ① học từ (lật thẻ + danh sách)
 * → ② mini game tự chọn → ③ 20 câu (có sai, tải lại giữa chặng → Làm tiếp), mở chặng 2, giả lập xong M1 → 3 vòng tổng hợp → chinh phục; ảnh 390/1366 sáng/tối.
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/path.js http://localhost:3123/
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9343;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-path-profile-' + Date.now());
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
  let blockFirebase = false;
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Fetch.requestPaused') {
      const rid = msg.params.requestId;
      if (blockFirebase) ws.send(JSON.stringify({ id: ++id, method: 'Fetch.failRequest', params: { requestId: rid, errorReason: 'InternetDisconnected' } }));
      else ws.send(JSON.stringify({ id: ++id, method: 'Fetch.continueRequest', params: { requestId: rid } }));
    }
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
    const f = path.join(OUT, 'n3-e2e-path-' + name + '.png');
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', f);
  };
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db && window.N3Onboard)')) return true; await sleep(250); } return false; };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);
  const gate = () => evalJs(`(() => { const d = document.getElementById('gateDialog'); return { open: d.open, mode: N3Onboard.mode, text: d.innerText.replace(/\\s+/g, ' ').slice(0, 400),
    signin: (b => b ? (b.disabled ? 'disabled' : 'enabled') : 'none')(d.querySelector('[data-gate=signin]')), retry: !!d.querySelector('[data-gate=retry]'),
    step: (d.querySelector('.wiz-top') || {}).innerText || '' }; })()`);
  const fresh = async (setup) => {
    await send('Page.navigate', { url: BASE + 'data/index.json' }); await sleep(400);
    await evalJs(`localStorage.clear(); ${setup || ''}; 'ok'`);
    await send('Page.navigate', { url: BASE });
    return ready();
  };
  const viewport = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const setDark = on => evalJs(`(() => { N3Progress.setSetting(N3Store.bundle, 'dark', ${on}); N3Store.changed(); N3App.render(); return document.documentElement.dataset.theme; })()`);
  const waitFor = async (expr, ms) => { for (let t = 0; t < (ms || 8000); t += 200) { if (await evalJs(expr)) return true; await sleep(200); } return false; };

  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*gstatic.com/firebasejs*' }] });

  const SETUP = `localStorage.setItem('n3mondai-progress', JSON.stringify({ schema: 2, profile: { onboarded: [true, 5], name: ['Hải tặc Test', 5] }, settings: { pathPerDay: 1, dailyMin: 15, t: 5 } }))`;
  check(await fresh(SETUP), 'Trang tải xong');
  await evalJs(`N3Cloud.simulate()`); await sleep(300);
  await viewport(390, 844, true);

  // ---- 1) Trang chủ: thẻ Lộ trình + thanh menu 6 mục
  await evalJs(`N3App.navigate('home')`); await sleep(200);
  check(await evalJs(`/Mondai 1 · Chặng 1\\/10/.test(document.querySelector('.path-cta').innerText) && /0\\/1/.test(document.querySelector('.path-cta').innerText)`), 'Trang chủ: "Mondai 1 · Chặng 1/10", hôm nay 0/1 chặng');
  check(await evalJs(`[...document.querySelectorAll('nav > button, nav > .nav-more-wrap > button')].filter(b => b.offsetParent).length === 6`), 'Thanh menu điện thoại: 6 mục (có ☰ Thêm)');
  await shot('390-sang-trangchu');

  // ---- 2) Menu "☰ Thêm"
  await click('#navMore'); await sleep(150);
  check(await evalJs(`!document.getElementById('moreMenu').hidden && document.getElementById('navMore').getAttribute('aria-expanded') === 'true'`), '☰ Thêm mở menu');
  await shot('390-sang-menuthem');
  await click('#moreMenu [data-page=dict]'); await sleep(200);
  check(await evalJs(`N3App.page === 'dict' && document.getElementById('moreMenu').hidden && document.getElementById('navMore').classList.contains('on')`), 'Chọn Từ điển → sang trang, đóng menu, nút Thêm sáng');
  await click('#navMore'); await sleep(100);
  await evalJs(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(100);
  check(await evalJs(`document.getElementById('moreMenu').hidden`), 'Esc đóng menu Thêm');

  // ---- 3) Học tiếp lộ trình → màn 3 bước của chặng 1 (giả lập: câu 1 của chặng từng trả lời sai ở đảo)
  const firstQ = await evalJs(`(() => { const st = N3PathPage._path()[1][0], q = N3App.db.questions.get(st.qids[0]);
    N3Progress.recordAnswer(N3Store.bundle, N3Store.dev, q.id, (q.answer % 4) + 1, false); N3Store.changed(); return q.vocab; })()`);
  await evalJs(`N3App.navigate('home')`); await sleep(150);
  await click('.path-cta [data-action=path-continue]'); await sleep(300);
  const hub = JSON.parse(await evalJs(`JSON.stringify({ page: N3App.page + '/' + N3App.param, steps: document.querySelectorAll('.pstep').length, now: [...document.querySelectorAll('.pstep')].findIndex(s => s.classList.contains('is-now')),
    nav: document.querySelector('nav [data-page=path]').getAttribute('aria-current') })`));
  check(hub.page === 'path/stage' && hub.steps === 3 && hub.now === 0 && hub.nav === 'page', `Học tiếp → màn chặng 1 có 3 bước, bước 1 "Học từ" đang tới lượt (${JSON.stringify(hub)})`);
  check(await evalJs(`(s => !!s[0].querySelector('h2 img[src$="ui/book-open.webp"]') && !!s[1].querySelector('h2 img[src$="ui/dice.webp"]') && !!s[2].querySelector('h2 img[src$="ui/quill.webp"]') && !!s[1].querySelector('img[src$="ui/puzzle.webp"]'))([...document.querySelectorAll('.pstep')])`), 'Icon 3 bước chặng là ảnh vẽ tay (sách mở · xúc xắc · bút lông, Ghép đôi = mảnh ghép)');
  await shot('390-sang-chang');

  // ---- 4) ① Học từ: từng sai lên trước, lật thẻ, Đã nhớ / Chưa nhớ, xem danh sách, đọc xong → bước 2
  await click('.pstep [data-action=path-words]:not([data-list])'); await sleep(250);
  const w0 = JSON.parse(await evalJs(`JSON.stringify({ page: N3App.page + '/' + N3App.param, wrong: /Từng sai/.test(document.getElementById('pathCard').innerText), n: N3PathPage._ui.words.total, first: N3PathPage._ui.words.queue[0].id })`));
  check(w0.page === 'path/words' && w0.wrong && w0.first === firstQ && w0.n > 5, `Học từ: thẻ đầu là từ của câu từng sai (${JSON.stringify(w0)})`);
  check(await evalJs('N3App._study.studying()'), 'Học từ → đếm giờ học');
  await click('#pathCard'); await sleep(150);
  check(await evalJs(`document.getElementById('pathCard').getAttribute('aria-pressed') === 'true'`), 'Lật thẻ');
  // Mặt trước Kanji, mặt sau hiragana (yêu cầu người dùng 25/11/2026)
  const faceCheck = sel => evalJs(`(() => { const card = document.querySelector('${sel}'), w = N3App.db.vocab.get(${sel === '#pathCard' ? 'N3PathPage._ui.words.queue[0].id' : 'N3App.flashId'});
    const flipped = card.getAttribute('aria-pressed'), face = card.querySelector(flipped === 'true' ? '.flash-back' : '.flash-front') || card;
    const kana = String(w.reading).replace(/[()（）～〜]/g, ''), big = face.querySelector('.big');
    return JSON.stringify({ flipped, big: big.textContent, kana, rt: face.querySelectorAll('rt').length, han: /\\p{Script=Han}/u.test(big.textContent), kanji: w.kanji,
      mean: (face.querySelector('.flash-mean') || {}).textContent || '', meaning: (w.hanViet ? w.hanViet + ' · ' : '') + w.meaning, head: face.querySelectorAll('.head').length,
      ex: !w.examples || face.textContent.includes(w.examples[0].vi || '') }); })()`);
  let fc = JSON.parse(await faceCheck('#pathCard'));
  check(fc.flipped === 'true' && fc.big === fc.kana && !fc.han && fc.head === 0 && fc.mean === fc.meaning && fc.ex, `Mặt sau thẻ = hiragana (không lặp Kanji) + Hán Việt · nghĩa + ví dụ (${JSON.stringify(fc)})`);
  await click('#pathCard'); await sleep(150);
  fc = JSON.parse(await faceCheck('#pathCard'));
  check(fc.flipped === 'false' && fc.big === fc.kanji && fc.rt === 0, `Mặt trước thẻ = Kanji, không furigana (${JSON.stringify(fc)})`);
  await click('#pathCard'); await sleep(150);
  await shot('390-sang-tumoi');
  const srsBefore = await evalJs(`N3Store.bundle.srs[${JSON.stringify(w0.first)}] ? N3Store.bundle.srs[${JSON.stringify(w0.first)}].r : -1`);
  await click('[data-action=path-mem][data-ok="1"]'); await sleep(150);
  check(await evalJs(`N3Store.bundle.srs[${JSON.stringify(w0.first)}].r`) > srsBefore && await evalJs(`N3PathPage._ui.words.learned === 1`), '"Đã nhớ" → thẻ vào rương (SRS lên bậc)');
  const second = await evalJs(`N3PathPage._ui.words.queue[0].id`);
  await click('[data-action=path-mem][data-ok="0"]'); await sleep(150);
  check(await evalJs(`(q => q[q.length - 1].id === ${JSON.stringify(second)})(N3PathPage._ui.words.queue) && !!N3Store.bundle.srs[${JSON.stringify(second)}]`), '"Chưa nhớ" → thẻ xuống cuối hàng');
  await evalJs(`N3App.navigate('flash')`); await sleep(200);
  if (await evalJs(`!!document.getElementById('flashCard')`)) {
    let ff = JSON.parse(await faceCheck('#flashCard'));
    check(ff.flipped === 'false' && ff.big === ff.kanji && ff.rt === 0, `Trang Flashcard: mặt trước = Kanji (${JSON.stringify(ff)})`);
    await click('#flashCard'); await sleep(150);
    ff = JSON.parse(await faceCheck('#flashCard'));
    check(ff.flipped === 'true' && ff.big === ff.kana && !ff.han && ff.head === 0 && ff.mean === ff.meaning && ff.ex, `Trang Flashcard: mặt sau = hiragana (không lặp Kanji) + Hán Việt · nghĩa + ví dụ (${JSON.stringify(ff)})`);
    await shot('390-sang-flashcard-matsau');
  } else check(false, 'Trang Flashcard có thẻ đến hạn để kiểm tra');
  await evalJs(`N3App.navigate('path', 'words')`); await sleep(200);
  await click('[data-action=path-wmode][data-list="1"]'); await sleep(200);
  check(await evalJs(`document.querySelectorAll('.pword-list li').length === N3PathPage._ui.words.total && /Từng sai/.test(document.querySelector('.pword-list li').innerText)`), 'Xem danh sách: đủ mọi từ của chặng');
  await shot('390-sang-danhsach');
  await click('[data-action=path-wdone]'); await sleep(250);
  const hub2 = JSON.parse(await evalJs(`JSON.stringify({ page: N3App.page + '/' + N3App.param, ok: document.querySelectorAll('.pstep-num.ok').length, now: [...document.querySelectorAll('.pstep')].findIndex(s => s.classList.contains('is-now')),
    saved: JSON.parse(localStorage.getItem('n3mondai-local')).pathSteps['p-m1-01'] })`));
  check(hub2.page === 'path/stage' && hub2.ok === 1 && hub2.now === 1 && hub2.saved && hub2.saved.w === 1, `Đọc xong → về màn chặng: bước 1 ✓, tới lượt mini game; nhớ trên máy (${JSON.stringify(hub2)})`);
  check(await evalJs(`!N3App._study.studying()`), 'Màn chặng không tính là đang học');

  // ---- 5) ② Mini game tự chọn: Đua ghép thẻ với từ của chặng → nút "Làm 20 câu hỏi"
  await click('[data-action=path-sgame][data-kind=race]'); await sleep(300);
  check(await evalJs(`N3App.page === 'kanji' && N3Kanji._game.kind === 'race' && N3Kanji._game.st.pairs.length === 6 && N3Kanji._game.st.pairs.every(p => N3PathPage._path()[1][0].vocabIds.includes(p.id)) && document.querySelector('nav [data-page=path]').getAttribute('aria-current') === 'page'`), 'Chọn Đua ghép thẻ: 6 cặp từ của chặng (menu vẫn sáng Lộ trình)');
  for (let i = 0; i < 10 && !(await evalJs('!!N3Kanji._game.result')); i++) {
    await evalJs(`(() => { const st = N3Kanji._game.st, i = st.cards.findIndex(c => !c.gone), j = st.cards.findIndex((c, k) => k !== i && !c.gone && c.pair === st.cards[i].pair);
      document.querySelector('#ktBoard [data-i="' + i + '"]').click(); document.querySelector('#ktBoard [data-i="' + j + '"]').click(); })()`);
    await sleep(300);
  }
  check(await evalJs(`N3PathPage._steps('p-m1-01').g === 'race' && /Làm 20 câu hỏi/.test(document.querySelector('[data-action=kt-next]').textContent) && !N3Store.bundle.games.race['1']`), 'Xong game → ghi bước 2, nút "📝 Làm 20 câu hỏi →" (không ghi kỷ lục game thường)');
  await click('[data-action=kt-exit]'); await sleep(250);
  check(await evalJs(`N3App.param === 'stage' && document.querySelectorAll('.pstep-num.ok').length === 2 && [...document.querySelectorAll('.pstep')].findIndex(s => s.classList.contains('is-now')) === 2`), '"← Chặng" → bước 1, 2 ✓, tới lượt câu hỏi');
  await click('.pstep [data-action=path-sgame][data-kind=match]'); await sleep(300);
  check(await evalJs(`N3Kanji._game.kind === 'match' && N3Kanji._game.st.pairs.length === 10`), 'Chọn Ghép đôi: 10 cặp từ của chặng');
  await click('[data-action=kt-exit]'); await sleep(200);

  // ---- 6) ③ 20 câu hỏi: có sai, tải lại giữa chặng → Làm tiếp đúng câu
  await click('[data-action=path-quiz]'); await sleep(300);
  const s0 = JSON.parse(await evalJs(`JSON.stringify({ page: N3App.page, kind: N3App.session.kind, n: N3App.session.questions.length, id: N3App.session.setId, label: N3App.session.label })`));
  check(s0.page === 'quiz' && s0.kind === 'path' && s0.n === 20 && s0.id === 'p-m1-01', `Làm câu hỏi: phiên 'path', 20 câu (${JSON.stringify(s0)})`);
  check(await evalJs(`/Lộ trình/.test(document.querySelector('[data-action=path-go]').textContent)`), 'Bài làm có "← Lộ trình"');
  check(await evalJs('N3App._study.studying()'), 'Đang làm chặng → đếm giờ học');
  const answer = async wrong => evalJs(`(() => { const s = N3App.session, q = s.questions[s.index]; const c = ${wrong} ? (q.answer % 4) + 1 : q.answer;
    document.querySelector('[data-action=answer][data-choice="' + c + '"]').click(); return 'ok'; })()`);
  const nextQ = () => evalJs(`(() => { const b = document.getElementById('next'); if (b) b.click(); return !!b; })()`);
  for (let i = 0; i < 7; i++) { await answer(i < 3); await sleep(60); if (i < 6) { await nextQ(); await sleep(60); } }
  await shot('390-sang-giuachang');
  const order = await evalJs(`JSON.stringify(N3App.session.questions.map(q => q.id))`);
  await send('Page.reload'); await sleep(300);
  await waitFor(`!!(window.N3App && N3App.db && window.N3Onboard)`);
  await evalJs(`N3Cloud.simulate()`); await sleep(400);
  // Từ bản có địa chỉ từng màn: tải lại ở #/quiz mở thẳng bài đang làm, không hỏi (hộp thoại "Làm tiếp?" khi mở web từ đầu: xem smoke.js)
  check(await waitFor(`location.hash === '#/quiz' && N3App.page === 'quiz' && N3App.session.answers.filter(Boolean).length === 7 && !document.getElementById('resumeDialog').open`, 5000), 'Tải lại giữa chặng → mở lại đúng bài đang làm (đã làm 7/20)');
  check(await evalJs(`N3PathPage._steps('p-m1-01').w === 1 && N3PathPage._steps('p-m1-01').g === 'race'`), 'Tải lại: vẫn nhớ đã học từ + đã chơi game');
  check(await evalJs(`N3App.page === 'quiz' && N3App.session.kind === 'path' && N3App.session.index === 6 && JSON.stringify(N3App.session.questions.map(q => q.id)) === ${JSON.stringify(order)}`), 'Làm tiếp: đúng câu 7, đúng thứ tự câu đã xáo');
  await nextQ(); await sleep(60);
  for (let i = 7; i < 20; i++) { await answer(false); await sleep(50); await nextQ(); await sleep(60); }
  check(await evalJs(`N3App.page === 'results' && !!document.querySelector('[data-action=path-after]')`), 'Xong 20 câu → kết quả có nút "Tiếp tục"');
  const pr = JSON.parse(await evalJs(`JSON.stringify({ path: N3Store.bundle.path['p-m1-01'], day: N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey()).path })`));
  check(pr.path && pr.path.done && pr.path.best === 85 && pr.path.runs === 1 && pr.day === 1, `Ghi chặng: 85%, done, daily.path = 1 (${JSON.stringify(pr)})`);
  await shot('390-sang-ketqua');
  await click('[data-action=path-after]'); await sleep(250);
  check(await evalJs(`N3App.param === 'next' && /Sang chặng 2: học từ mới trước/.test(document.getElementById('app').innerText) && /Đã đủ mục tiêu 1 chặng/.test(document.getElementById('app').innerText)`), 'Tiếp tục → màn chuyển tiếp "Sang chặng 2: học từ mới trước", báo đủ mục tiêu hôm nay');
  await shot('390-sang-chuyentiep');
  await click('[data-action=path-continue]'); await sleep(250);
  check(await evalJs(`N3App.param === 'stage' && /Chặng 2\\/10/.test(document.getElementById('app').innerText) && document.querySelectorAll('.pstep-num.ok').length === 0`), 'Sang chặng 2 → màn 3 bước, chưa bước nào xong');

  // ---- 7) Bản đồ lộ trình: chặng 1 ⭐, chặng 2 mở, chặng 3 khoá, Mondai 2 khoá
  await click('[data-action=path-go]'); await sleep(250);
  const map = JSON.parse(await evalJs(`JSON.stringify({ blocks: document.querySelectorAll('.path-m').length, s1: document.querySelector('.path-m.m1 .pstage:nth-of-type(1)').className,
    stages: [...document.querySelectorAll('.path-m.m1 .pstage')].map(b => b.className.replace('pstage ', '') + (b.disabled ? '-x' : '')).slice(0, 3), m2: document.querySelector('.path-m.m2').classList.contains('is-locked') })`));
  check(map.blocks === 5 && map.stages.join() === 'done,current just,locked-x' && map.m2, `Bản đồ: 5 Mondai; chặng 1 xong, chặng 2 vừa mở (hiệu ứng), chặng 3 khoá; Mondai 2 khoá (${JSON.stringify(map)})`);
  await shot('390-sang-lotrinh');
  check(await evalJs(`(b => !!b.querySelector('img[src$="ui/lock.webp"]') && !b.textContent.includes('🔒'))(document.querySelector('.path-m.m1 .pstage.locked'))`), 'Nút chặng khoá dùng ảnh ổ khoá');

  check(await evalJs(`N3App.page === 'path' && !N3App.param`), 'Bấm chặng khoá: không vào được');

  // ---- 8) Giả lập xong mọi chặng M1 → chơi tổng hợp 3 vòng → chinh phục
  await evalJs(`(() => { N3PathPage._path()[1].forEach(st => N3Progress.recordPath(N3Store.bundle, st.id, 80)); N3Store.changed(); N3App.navigate('path', null); })()`); await sleep(200);
  check(await evalJs(`N3PathPage._status().next.type === 'review' && !document.querySelector('.path-m.m1 [data-action=path-review]').disabled && !document.querySelector('.path-m.m2').classList.contains('is-locked')`), 'Xong hết chặng M1 → mở Chơi tổng hợp, Mondai 2 mở khoá');
  await click('.path-head [data-action=path-continue]'); await sleep(250);
  check(await evalJs(`N3App.param === 'review' && document.querySelectorAll('.kt-mode').length === 3`), 'Học tiếp → màn Chơi tổng hợp (3 vòng)');
  await shot('390-sang-tonghop');
  // Vòng 1: Ghép đôi 15 cặp
  await click('[data-action=path-round][data-round=match]'); await sleep(300);
  check(await evalJs(`N3App.page === 'kanji' && N3Kanji._game.st.pairs.length === 15 && document.querySelector('nav [data-page=path]').getAttribute('aria-current') === 'page'`), 'Vòng 1: Ghép đôi 15 cặp (menu vẫn sáng Lộ trình)');
  for (let i = 0; i < 20 && !(await evalJs('!!N3Kanji._game.result')); i++) {
    await evalJs(`(() => { const st = N3Kanji._game.st, a = st.left.findIndex(p => p != null), b = st.right.indexOf(st.left[a]);
      document.querySelector('#ktBoard [data-side=a][data-slot="' + a + '"]').click(); document.querySelector('#ktBoard [data-side=b][data-slot="' + b + '"]').click(); })()`);
    await sleep(500);
  }
  check(await evalJs(`!!N3Store.bundle.review['1'] && N3Store.bundle.review['1'].match > 0 && !N3Store.bundle.games.match['1']`), 'Xong vòng 1 → ghi review.match (không ghi kỷ lục game thường)');
  await click('[data-action=kt-next]'); await sleep(300);
  // Vòng 2: ABCD 10 câu
  check(await evalJs(`N3App.page === 'quiz' && N3App.session.kind === 'path-abcd' && N3App.session.questions.length === 10`), 'Vòng 2: trắc nghiệm 10 câu');
  for (let i = 0; i < 10; i++) { await answer(false); await sleep(50); await nextQ(); await sleep(60); }
  check(await evalJs(`N3App.page === 'results' && N3Store.bundle.review['1'].abcd > 0 && !!document.querySelector('[data-action=path-round][data-round=race]')`), 'Xong vòng 2 → ghi review.abcd, nút "Vòng 3"');
  await click('[data-action=path-round][data-round=race]'); await sleep(300);
  for (let i = 0; i < 10 && !(await evalJs('!!N3Kanji._game.result')); i++) {
    await evalJs(`(() => { const st = N3Kanji._game.st, i = st.cards.findIndex(c => !c.gone), j = st.cards.findIndex((c, k) => k !== i && !c.gone && c.pair === st.cards[i].pair);
      document.querySelector('#ktBoard [data-i="' + i + '"]').click(); document.querySelector('#ktBoard [data-i="' + j + '"]').click(); })()`);
    await sleep(300);
  }
  check(await evalJs(`N3PathPage._status().mondai[1].conquered && /chinh phục Mondai 1/.test(document.getElementById('toast').textContent)`), 'Xong vòng 3 → "🏁 Đã chinh phục Mondai 1"');
  await click('[data-action=kt-next]'); await sleep(250);
  check(await evalJs(`N3App.param === 'review' && /đã chinh phục/i.test(document.getElementById('app').innerText)`), 'Về màn tổng hợp: báo đã chinh phục');
  await click('[data-action=path-go]'); await sleep(200);
  check(await evalJs(`/Đã chinh phục/.test(document.querySelector('.path-m.m1').innerText) && /Mondai 2 · Chặng 1\\/7/.test(document.querySelector('.path-head').innerText)`), 'Bản đồ: Mondai 1 🏁, tiếp theo Mondai 2 · Chặng 1/7');

  // ---- 9) Ảnh + không tràn: 390 / 1366, sáng / tối
  const tour = async tag => {
    for (const [pg, param, name] of [['home', null, 'trangchu'], ['path', null, 'lotrinh'], ['path', 'review', 'tonghop']]) {
      await evalJs(`N3App.navigate('${pg}', ${JSON.stringify(param)})`); await sleep(250);
      await shot(`${tag}-${name}`);
      check(await evalJs(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('header .top').scrollWidth <= document.querySelector('header .top').clientWidth + 1`), `[${tag}] ${name}: không tràn ngang`);
    }
    await evalJs(`N3PathPage.openStage('p-m2-01')`); await sleep(250);
    await shot(`${tag}-chang`);
    check(await evalJs(`N3App.param === 'stage' && document.documentElement.scrollWidth <= innerWidth`), `[${tag}] màn chặng: không tràn ngang`);
    await evalJs(`N3PathPage.startQuiz('p-m2-01')`); await sleep(250);
    await shot(`${tag}-giuachang`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] giữa chặng: không tràn ngang`);
    await evalJs(`N3App.handlers['path-words']({ dataset: { id: 'p-m2-01' } })`); await sleep(250);
    await shot(`${tag}-tumoi`);
    check(await evalJs(`N3App.param === 'words' && document.documentElement.scrollWidth <= innerWidth`), `[${tag}] từ mới: không tràn ngang`);
    await evalJs(`N3App.handlers['path-wmode']({ dataset: { list: '1' } })`); await sleep(200);
    await shot(`${tag}-danhsach`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] danh sách từ: không tràn ngang`);
  };
  await setDark(false); await tour('390-sang');
  await setDark(true); await tour('390-toi');
  await viewport(1366, 768, false);
  await setDark(false); await tour('1366-sang');
  await click('#navMore'); await sleep(150); await shot('1366-sang-menuthem'); await click('#navMore');
  await setDark(true); await tour('1366-toi');
  await viewport(1000, 700, false); await setDark(false);
  await evalJs(`N3App.navigate('home')`); await sleep(200);
  check(await evalJs(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('header .top').scrollWidth <= document.querySelector('header .top').clientWidth + 1`), '[1000] header không tràn');

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon|gstatic\.com\/firebasejs|ERR_INTERNET_DISCONNECTED|Không tải được/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
