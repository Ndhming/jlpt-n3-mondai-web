/**
 * E2E bản 2.1 — trang "✍️ Luyện Kanji": màn chọn, Tự viết (1 chữ / lượt 5 chữ), Ghép đôi, Đua ghép thẻ, kỷ lục, ảnh 390/360/1366.
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/kanji.js http://localhost:3123/
 * Chơi bằng cách đọc đáp án từ N3Kanji._game.st rồi bấm thẻ thật (có 1 lần bấm sai mỗi game).
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9341;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-kanji-profile-' + Date.now());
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
    const f = path.join(OUT, 'n3-e2e-kanji-' + name + '.png');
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

  // Mở trang như người dùng đã đăng nhập + đã thiết lập (đăng nhập giả lập, không gọi Firebase)
  check(await fresh(`localStorage.setItem('n3mondai-progress', JSON.stringify({ schema: 2, profile: { onboarded: [true, 5], name: ['Hải tặc Test', 5] } }))`), 'Trang tải xong');
  await evalJs(`N3Cloud.simulate()`); await sleep(300);
  check(!(await evalJs('N3Onboard.isOpen()')), 'Không còn hộp thoại đăng nhập');

  // ---- 1) Lối vào + màn chọn
  check(await evalJs(`!!document.querySelector('nav [data-page=kanji]')`), 'Thanh menu có "✍️ Kanji"');
  await click('nav [data-page=kanji]'); await sleep(300);
  const hub = await evalJs(`JSON.stringify({ page: N3App.page, h1: document.querySelector('h1').textContent, chips: document.querySelectorAll('[data-action=kt-src]').length,
    modes: document.querySelectorAll('.kt-mode').length, wall: document.querySelectorAll('.kt-ch').length, cur: document.querySelector('nav [data-page=kanji]').getAttribute('aria-current') })`);
  const H = JSON.parse(hub);
  check(H.page === 'kanji' && /Luyện Kanji/.test(H.h1) && H.chips === 6 && H.modes === 3 && H.wall > 150 && H.cur === 'page', `Màn chọn: 6 nguồn, 3 cách luyện, bảng chữ Mondai 1 (${hub})`);

  // ---- 2) Tự viết: 1 chữ trong bảng, rồi lượt 5 chữ
  await click('.kt-ch'); await sleep(300);
  check(await waitFor(`document.getElementById('strokeDialog').open && N3Strokes._state.tab === 'write' && N3Strokes._state.items.length === 1`, 10000), 'Bấm 1 chữ trong bảng → mở Tự viết chữ đó');
  check(await evalJs('N3App._study.studying()'), 'Đang tự viết → đếm giờ học');
  await evalJs(`N3Strokes.close()`); await sleep(300);
  await click('[data-action=kt-write-batch]');
  check(await waitFor(`document.getElementById('strokeDialog').open && N3Strokes._state.items.length === 5 && /Chữ 1\\/5/.test(document.getElementById('strokeDialog').innerText)`, 10000), 'Viết 5 chữ → hộp thoại có "Chữ 1/5"');
  // Giả lập đã viết 3★ một chữ → đóng hộp thoại → ô chữ đổi màu
  const firstCh = await evalJs(`N3Strokes._state.items[0].ch`);
  await evalJs(`N3Progress.recordWriting(N3Store.bundle, ${JSON.stringify(firstCh)}, 3); N3Store.changed(); N3Strokes.close()`); await sleep(300);
  check(await evalJs(`document.querySelector('.kt-ch[data-ch=${JSON.stringify(firstCh)}]').classList.contains('s3') && /<b>1<\\/b> chữ 3★/.test(document.querySelector('.kt-mode .kt-stat').innerHTML)`), `Viết xong → bảng chữ cập nhật (${firstCh} xanh, 1 chữ 3★)`);

  // ---- 3) Ghép đôi Mondai 1: trọn 10 cặp, 1 lần sai
  const expBefore = await evalJs('N3App.totals().exp');
  await click('[data-action=kt-play][data-kind=match]'); await sleep(300);
  check(await evalJs(`N3App.param === 'match' && document.querySelectorAll('#ktBoard button.kt-card').length === 10`), 'Ghép đôi: 2 cột × 5 thẻ');
  check(await evalJs('N3App._study.studying()'), 'Đang chơi → đếm giờ học');
  const matchStep = async wrong => evalJs(`(() => {
    const st = N3Kanji._game.st, a = st.left.findIndex(p => p != null);
    const b = ${wrong} ? st.right.findIndex(p => p != null && p !== st.left[a]) : st.right.indexOf(st.left[a]);
    document.querySelector('#ktBoard [data-side=a][data-slot="' + a + '"]').click();
    document.querySelector('#ktBoard [data-side=b][data-slot="' + b + '"]').click();
    return 'ok';
  })()`);
  await matchStep(true); await sleep(550);
  check(await evalJs(`N3Kanji._game.st.errors === 1 && N3Kanji._game.st.hearts === 2 && (h => h.querySelectorAll('img[src$="vfx/heart-full.webp"]').length === 2 && h.querySelectorAll('img.is-off[src$="vfx/heart-broken.webp"]').length === 1 && !/[❤️🤍]/u.test(h.textContent))(document.querySelector('.kt-hearts'))`), 'Sai 1 lần → mất 1 tim (2 ảnh tim đỏ + 1 tim ma mờ, không còn emoji)');
  check(await waitFor(`[...document.querySelectorAll('.kt-hearts img')].every(i => i.complete && i.naturalWidth > 0)`), 'Ảnh tim tải được');
  await matchStep(false); await sleep(550);
  check(await evalJs(`N3Kanji._game.st.solved === 1 && document.querySelectorAll('#ktBoard button.kt-card').length === 8`), 'Đúng → 2 thẻ biến mất (còn 8 thẻ), không lộ cặp mới');
  await shot('390-sang-ghepdoi');
  for (let i = 0; i < 4; i++) { await matchStep(false); await sleep(550); }
  check(await evalJs(`N3Kanji._game.st.solved === 5 && document.querySelectorAll('#ktBoard button.kt-card').length === 10`), 'Hết 5 cặp đầu → hiện lượt 2 gồm 5 cặp còn lại (10 thẻ)');
  for (let i = 0; i < 8 && !(await evalJs('!!N3Kanji._game.result')); i++) { await matchStep(false); await sleep(550); }
  const mr = await evalJs(`JSON.stringify({ r: N3Kanji._game.result && { errors: N3Kanji._game.result.errors, stars: N3Kanji._game.result.stars, record: N3Kanji._game.result.record, wrong: N3Kanji._game.result.wrong.length },
    best: N3Store.bundle.games.match['1'], view: !!document.getElementById('ktResult') })`);
  check(/"errors":1,"stars":2,"record":true,"wrong":2/.test(mr) && /"bestErr":1/.test(mr) && /"view":true/.test(mr), `Ghép đôi xong: 1 lỗi, 2★, kỷ lục Mondai 1 = 1 lỗi, 2 từ bị nhầm (${mr})`);
  check(await evalJs(`N3App.totals().exp`) > expBefore, 'Được cộng EXP');
  check(!(await evalJs('N3App._study.studying()')), 'Xong ván → thôi đếm giờ học');
  await shot('390-sang-ketqua');
  const wrongIds = await evalJs(`JSON.stringify(N3Kanji._game.result.wrong)`);
  await click('[data-action=kt-to-flash]'); await sleep(300);
  check(await evalJs(`N3App.page === 'flash' && ${wrongIds}.every(id => N3Store.bundle.srs[id])`), '"Ôn bằng flashcard" → từ bị nhầm vào rương, sang trang Flashcard');

  // ---- 4) Đua ghép thẻ Mondai 5 (nghĩa dài): trọn 6 cặp, 1 lần sai (+1 giây)
  await click('nav [data-page=kanji]'); await sleep(200);
  await click('[data-action=kt-src][data-src="5"]'); await sleep(200);
  await click('[data-action=kt-play][data-kind=race]'); await sleep(300);
  check(await evalJs(`N3App.param === 'race' && document.querySelectorAll('#ktBoard button.kt-card').length === 12`), 'Đua ghép: 12 thẻ');
  const raceStep = async wrong => evalJs(`(() => {
    const st = N3Kanji._game.st, i = st.cards.findIndex(c => !c.gone);
    const j = st.cards.findIndex((c, k) => k !== i && !c.gone && (${wrong} ? c.pair !== st.cards[i].pair : c.pair === st.cards[i].pair));
    document.querySelector('#ktBoard [data-i="' + i + '"]').click();
    document.querySelector('#ktBoard [data-i="' + j + '"]').click();
    return 'ok';
  })()`);
  await sleep(600);
  check(await evalJs(`/^\\d+,\\ds$/.test(document.getElementById('ktClock').textContent) && document.getElementById('ktClock').textContent !== '0,0s'`), 'Đồng hồ chạy');
  await raceStep(true); await sleep(500);
  check(await evalJs(`N3Kanji._game.st.penalty === 1000`), 'Sai → phạt +1 giây');
  await raceStep(false); await sleep(300);
  await shot('390-sang-duaghep');
  check(await evalJs(`[...document.querySelectorAll('.kt-card')].every(c => c.scrollWidth <= c.clientWidth + 1 && c.scrollHeight <= c.clientHeight + 1)`), 'Đua ghép 390px: chữ không tràn thẻ');
  for (let i = 0; i < 8 && !(await evalJs('!!N3Kanji._game.result')); i++) { await raceStep(false); await sleep(300); }
  const rr = await evalJs(`JSON.stringify({ ms: N3Kanji._game.result && N3Kanji._game.result.ms, best: N3Store.bundle.games.race['5'], rec: N3Kanji._game.result && N3Kanji._game.result.record })`);
  const R = JSON.parse(rr);
  check(R.rec === true && R.ms >= 1000 && R.best && R.best.bestMs === R.ms, `Đua ghép xong: thời gian có cộng phạt, kỷ lục Mondai 5 (${rr})`);
  check(await evalJs(`/giây/.test(document.querySelector('.kt-big').textContent)`), 'Màn kết thúc hiện thời gian');
  // Chơi lại → ván mới; Thoát → về màn chọn
  await click('[data-action=kt-play][data-kind=race]'); await sleep(200);
  check(await evalJs(`!N3Kanji._game.result && N3Kanji._game.st.left === 6`), 'Chơi lại → ván mới');
  await click('[data-action=kt-exit]'); await sleep(200);
  check(await evalJs(`N3App.param === null && document.querySelectorAll('.kt-mode').length === 3 && /Kỷ lục: \\d+,\\d giây/.test(document.querySelectorAll('.kt-mode')[2].innerText)`), 'Thoát → màn chọn, hiện kỷ lục Đua ghép');

  // ---- 5) Nguồn rương flashcard ít từ → game tắt; Mondai 4 (nhiều từ không có Kanji) vẫn chơi được
  await click('[data-action=kt-src][data-src=srs]'); await sleep(200);
  check(await evalJs(`document.querySelector('[data-kind=race]').disabled && !!document.querySelector('.kt-src') && /Rương còn ít từ/.test(document.getElementById('app').innerText)`), 'Rương chỉ có 2 từ → Đua ghép bị tắt, có gợi ý thêm từ');
  await click('[data-action=kt-src][data-src="4"]'); await sleep(200);
  check(await evalJs(`!document.querySelector('[data-kind=match]').disabled && !document.querySelector('[data-kind=race]').disabled`), 'Mondai 4 chơi được cả 2 game');

  // ---- 6) Nút ✍️ sau phần đáp án vẫn còn
  await evalJs(`N3App.handlers.random({ dataset: { mode: '1' } })`); await sleep(300);
  await click('[data-action=answer][data-choice="1"]'); await sleep(300);
  check(await evalJs(`N3App.page === 'quiz' && !!document.querySelector('#app .explain-actions [data-action=strokes]')`), 'Sau khi trả lời: vẫn có nút ✍️ Nét viết (mở được tab Tự viết)');

  // ---- 7) Ảnh + không tràn: 390 / 360 / 1366, sáng / tối; header 1000px
  const tour = async tag => {
    await evalJs(`N3App.navigate('kanji', null)`); await sleep(300);
    await click('[data-action=kt-src][data-src="3"]'); await sleep(200);
    await shot(`${tag}-chon`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] Màn chọn không tràn ngang`);
    await click('[data-action=kt-play][data-kind=match]'); await sleep(300);
    await shot(`${tag}-ghepdoi`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.kt-card')].every(c => c.scrollWidth <= c.clientWidth + 1)`), `[${tag}] Ghép đôi không tràn`);
    await click('[data-action=kt-exit]'); await sleep(200);
    await click('[data-action=kt-play][data-kind=race]'); await sleep(300);
    await shot(`${tag}-duaghep`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('button.kt-card')].every(c => c.scrollWidth <= c.clientWidth + 1 && c.offsetHeight >= 60)`), `[${tag}] Đua ghép không tràn, thẻ cao ≥ 60px`);
    await click('[data-action=kt-exit]'); await sleep(200);
  };
  await viewport(390, 844, true);
  await setDark(false); await tour('390-sang');
  await setDark(true); await tour('390-toi');
  await viewport(360, 640, true); await tour('360-toi');
  await viewport(1366, 768, false);
  await setDark(false); await tour('1366-sang');
  await setDark(true); await tour('1366-toi');
  await viewport(1000, 700, false); await setDark(false);
  await evalJs(`N3App.navigate('home')`); await sleep(200);
  check(await evalJs(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('header .top').scrollWidth <= document.querySelector('header .top').clientWidth + 1`), '[1000] Header 7 mục menu không tràn');
  await shot('1000-sang-header');

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon|gstatic\.com\/firebasejs|ERR_INTERNET_DISCONNECTED|Không tải được/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
