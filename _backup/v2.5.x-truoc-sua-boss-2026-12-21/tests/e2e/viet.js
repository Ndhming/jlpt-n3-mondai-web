/**
 * E2E khung tự viết Kanji (bản 1.7) — Edge headless qua CDP.
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/viet.js http://localhost:3123/
 * Dữ liệu nét lấy từ tests/fixtures/kanjivg (gắn vào cache của N3Strokes) → không cần mạng tới KanjiVG.
 * Vẽ bằng Input.dispatchMouseEvent (chuột) và Input.dispatchTouchEvent (cảm ứng).
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9336;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-viet-profile-' + Date.now());
const BASE = process.argv[2] || 'http://localhost:3123/';
const FIX = path.join(__dirname, '..', 'fixtures', 'kanjivg');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const failures = [];
const check = (ok, label) => { console.log((ok ? 'OK   ' : 'FAIL ') + label); if (!ok) failures.push(label); };

const fixtures = {};
for (const f of fs.readdirSync(FIX)) { const k = JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8')); fixtures[k.ch] = { paths: k.paths, nums: k.nums || [] }; }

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
    const f = path.join(OUT, 'n3-e2e-viet-' + name + '.png');
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', f);
  };
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db && window.N3Strokes)')) return true; await sleep(250); } return false; };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');

  const state = () => evalJs(`(() => { const s = N3Strokes._state, it = s.items[s.cur] || {}; return { tab: s.tab, ch: it.ch, done: it.done, mistakes: it.mistakes, finished: !!it.finished,
    status: (document.getElementById('writeStatus') || {}).textContent || '', stars: (document.querySelector('.write-stars') || {}).ariaLabel || (document.querySelector('.write-stars') || { getAttribute: () => '' }).getAttribute('aria-label'),
    ink: document.querySelectorAll('#writeInk .write-ink').length, wrong: document.querySelectorAll('#writeFx .write-wrong').length }; })()`);
  const wToday = () => evalJs(`N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey()).w`);

  /** Mở hộp thoại ở tab Tự viết với dữ liệu fixture */
  const openWrite = async word => {
    const data = {};
    for (const ch of word) if (fixtures[ch]) data[ch] = fixtures[ch];
    await evalJs(`(() => { const d = ${JSON.stringify(data)}; Object.entries(d).forEach(([ch, v]) => N3Strokes._cache.set(ch, Promise.resolve(v))); return N3Strokes.open(${JSON.stringify(word)}, { tab: 'write' }); })()`);
    await sleep(250);
  };

  /** Điểm (hệ 109) → toạ độ màn hình của khung vẽ */
  const toClient = async pts => {
    const r = await evalJs(`(() => { const b = document.getElementById('writePad').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
    return pts.map(p => ({ x: r.x + p.x / 109 * r.w, y: r.y + p.y / 109 * r.h }));
  };
  const refPts = i => evalJs(`N3Strokes._refPoints(${i})`);

  const drawMouse = async pts => {
    const c = await toClient(pts);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c[0].x, y: c[0].y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c[0].x, y: c[0].y, button: 'left', buttons: 1, clickCount: 1 });
    for (const p of c.slice(1)) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1 });
    const e = c[c.length - 1];
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: e.x, y: e.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(120);
  };
  const drawTouch = async pts => {
    const c = await toClient(pts);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c[0].x, y: c[0].y, id: 1 }] });
    for (const p of c.slice(1)) await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(120);
  };
  /** Nét mẫu thứ i, lấy dày hơn + run tay nhẹ cho giống người vẽ */
  const human = async (i, reverse) => {
    const pts = await refPts(i);
    let k = 7;
    const rnd = () => { k = (k * 1103515245 + 12345) % 2147483648; return k / 2147483648; };
    const out = pts.map(p => ({ x: p.x + (rnd() - 0.5) * 2, y: p.y + (rnd() - 0.5) * 2 }));
    return reverse ? out.reverse() : out;
  };

  // ---- Mở trang ----
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE });
  check(await ready(), 'Trang + N3Strokes tải xong');
  // Bản 2.0: đăng nhập bắt buộc → giả lập đã đăng nhập + đã thiết lập (e2e không dùng tài khoản Google thật)
  check(await evalJs(`(() => { N3Progress.setOnboarded(N3Store.bundle, true); N3Progress.setProfileName(N3Store.bundle, 'Hải tặc Test'); N3Store.changed(); N3Cloud.simulate(); return !N3Onboard.isOpen(); })()`), 'Giả lập đăng nhập + đã thiết lập → không còn hộp thoại chặn');
  await sleep(600);
  check(await evalJs(`typeof N3StrokeMatch.matchInKanji === 'function'`), 'stroke-match.js đã nạp trong trang');

  // 1) Chuột: 一 (1 nét) → xong, 3 sao, daily.w +1
  const w0 = await wToday();
  await openWrite('一');
  let s = await state();
  check(s.tab === 'write' && s.ch === '一' && s.done === 0 && /Nét 1\/1/.test(s.status), `Mở thẳng tab Tự viết, chữ 一 trống (${s.status})`);
  await drawMouse(await human(0));
  s = await state();
  check(s.finished && s.mistakes === 0 && s.ink === 1, `Chuột: vẽ đúng nét 1 của 一 → xong (${JSON.stringify(s)})`);
  check(/3 trên 3 sao/.test(s.stars || ''), 'Xong 0 lỗi → 3★');
  check(await wToday() === (w0 || 0) + 1, 'Ghi nhận daily.w +1');
  check(await evalJs(`(w => !!w && w.n === 1 && w.best === 3)(N3Store.bundle.writing['一'])`), 'Ghi nhận writing[一] = { n: 1, best: 3 }');
  check(await evalJs(`/Xong chữ 一/.test(document.getElementById('notice').textContent)`), 'Có announce cho trình đọc màn hình');

  // 2) Chuột: 人 nét 1 đúng, rồi vẽ ngược nét 2 → sai hướng
  await openWrite('人');
  await drawMouse(await human(0));
  s = await state();
  check(s.done === 1 && !s.finished, 'Chuột: vẽ đúng nét 1 của 人');
  await drawMouse(await human(1, true));
  s = await state();
  check(s.done === 1 && s.mistakes === 1 && /Sai hướng/.test(s.status) && s.wrong === 1, `Vẽ ngược nét 2 → báo sai hướng, nét đỏ (${s.status})`);
  // Sai 3 lần → chớp nét đúng
  await drawMouse(await human(1, true)); await drawMouse(await human(1, true));
  check(await evalJs(`!!document.querySelector('#writeFx .write-demo')`), 'Sai 3 lần cùng nét → chớp hoạt ảnh nét đúng');
  await drawMouse(await human(1));
  s = await state();
  check(s.finished && s.mistakes === 3 && /1 trên 3 sao/.test(s.stars || ''), `3 lỗi → 1★ (${s.stars})`);
  check(await evalJs(`getComputedStyle(document.getElementById('writeActions')).display === 'none'`), 'Xong chữ: ẩn hàng nút, chỉ còn khối kết quả');
  // Hoàn tác / Viết lại
  await evalJs(`document.querySelector('[data-wact=undo]').click()`);
  s = await state();
  check(s.done === 1 && !s.finished, 'Hoàn tác: bỏ nét cuối, chưa xong');
  check(await evalJs(`getComputedStyle(document.getElementById('writeDone')).display === 'none' && getComputedStyle(document.getElementById('writeActions')).display !== 'none'`), 'Hoàn tác: ẩn khối kết quả, hiện lại hàng nút');
  await evalJs(`document.querySelector('#strokeWrite [data-wact=clear]').click()`);
  s = await state();
  check(s.done === 0 && s.mistakes === 0, 'Viết lại: về trống');
  // Gợi ý: Không gợi ý → không còn mẫu mờ; nhớ trong settings.writeHint (bản 2.0)
  await evalJs(`document.querySelector('[data-wact=hint][data-hint=khong]').click()`);
  check(await evalJs(`document.querySelectorAll('#writeGhost *').length === 0 && N3Store.bundle.settings.writeHint === 'khong'`), 'Không gợi ý: ẩn mẫu, lưu settings.writeHint');
  await evalJs(`document.querySelector('[data-wact=hint][data-hint=net]').click()`);
  check(await evalJs(`document.querySelectorAll('#writeGhost path').length === 1`), 'Gợi ý nét: chỉ hiện nét kế tiếp');
  await evalJs(`document.querySelector('[data-wact=hint][data-hint=mau]').click()`);
  // Xem mẫu → tab Xem nét
  await evalJs(`document.querySelector('[data-wact=demo]').click()`); await sleep(200);
  check(await evalJs(`N3Strokes._state.tab === 'view' && !document.getElementById('strokeView').hidden && document.getElementById('strokeWrite').hidden`), '▶ Xem mẫu → chuyển tab Xem nét');
  await evalJs(`document.getElementById('strokeTabWrite').click()`); await sleep(100);
  check(await evalJs(`N3Strokes._state.tab === 'write' && !!document.getElementById('writePad')`), 'Bấm tab Tự viết → quay lại khung vẽ');

  // 3) Từ nhiều Kanji: Chữ 1/2 + chuyển chữ
  await openWrite('日大');
  check(await evalJs(`/Chữ 1\\/2/.test(document.querySelector('.write-nav').textContent)`), 'Từ 2 Kanji: hiện "Chữ 1/2"');
  await evalJs(`document.querySelector('[data-wact=next]').click()`); await sleep(100);
  check((await state()).ch === '大', 'Nút › sang chữ 2');

  // 4) Mất mạng: chữ không có trong cache, fetch lỗi → thông báo thân thiện
  await evalJs(`(() => { N3Strokes._cache.set('雪', Promise.reject(new Error('offline'))); N3Strokes._cache.get('雪').catch(() => {}); return N3Strokes.open('雪', { tab: 'write' }); })()`); await sleep(200);
  check(await evalJs(`/mất mạng/.test(document.getElementById('strokeWrite').textContent)`), 'Chưa có dữ liệu → thông báo mất mạng');
  await evalJs(`N3Strokes.close()`);

  // 5) Lối vào: flashcard (mặt sau) + Từ điển
  await evalJs(`N3App.navigate('dict')`); await sleep(200);
  await evalJs(`(() => { const i = document.getElementById('query'); i.value = 'ichi'; i.dispatchEvent(new Event('input', {bubbles: true})); })()`); await sleep(300);
  check(await evalJs(`!!document.querySelector('#matches [data-action=strokes][data-tab=write]')`), 'Từ điển: có nút ✍️ Tự viết');
  await evalJs(`N3App.navigate('flash')`); await sleep(300);
  check(await evalJs(`!!document.querySelector('[data-action=strokes][data-tab=write]') || !document.querySelector('#flashCard')`), 'Flashcard: có nút ✍️ Tự viết');

  // 6) Cảm ứng trên điện thoại: 人 hai nét, trang không cuộn
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await evalJs(`N3App.navigate('home')`); await sleep(400);
  await evalJs(`window.scrollTo(0, 200)`);
  await openWrite('人');
  const sc0 = await evalJs(`JSON.stringify([scrollY, document.getElementById('strokeDialog').scrollTop])`);
  await drawTouch(await human(0));
  s = await state();
  check(s.done === 1, `Cảm ứng: vẽ đúng nét 1 của 人 (${s.status})`);
  // kéo dọc dài (dễ làm cuộn nhất) trên khung — sai, nhưng không được cuộn
  await drawTouch([{ x: 54, y: 5 }, { x: 54, y: 30 }, { x: 54, y: 60 }, { x: 54, y: 100 }]);
  const sc1 = await evalJs(`JSON.stringify([scrollY, document.getElementById('strokeDialog').scrollTop])`);
  check(sc0 === sc1, `Trang không cuộn khi vẽ (${sc0} → ${sc1})`);
  await drawTouch(await human(1));
  s = await state();
  check(s.finished && /2 trên 3 sao/.test(s.stars || ''), `Cảm ứng: vẽ xong 人 (1 lỗi → 2★) (${s.stars})`);
  check(await evalJs(`(() => { const b = document.getElementById('writeBox').getBoundingClientRect(); return b.width <= 320 && b.width >= 280 && Math.abs(b.width - b.height) < 1; })()`), 'Khung vẽ điện thoại vuông, ≤ 320px');
  check(await evalJs(`(() => { const c = document.getElementById('writePad'); return c.width === Math.round(c.getBoundingClientRect().width * 2); })()`), 'Canvas theo devicePixelRatio (×2)');
  await evalJs(`N3Strokes.close()`);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  // 7) Ảnh chụp: 390×844 & 1366×768, sáng/tối — trống, đúng 2 nét, vừa sai, hoàn thành (chữ 日)
  const shots = async tag => {
    await openWrite('日');
    await sleep(150);
    await shot(`${tag}-trong`);
    await drawMouse(await human(0)); await drawMouse(await human(1));
    await shot(`${tag}-2net`);
    await drawMouse(await human(2, true));
    await shot(`${tag}-sai`);
    await sleep(1000);
    await drawMouse(await human(2)); await drawMouse(await human(3));
    await sleep(150);
    await shot(`${tag}-xong`);
    const done = await state();
    check(done.finished && done.ink === 4, `[${tag}] 日 viết xong 4 nét`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] Không tràn ngang`);
    check(await evalJs(`(() => { const d = document.getElementById('strokeDialog'); return d.scrollHeight <= d.clientHeight + 1; })()`), `[${tag}] Hộp thoại lúc xong chữ không phải cuộn`);
    await evalJs(`N3Strokes.close()`);
  };
  // 7b) iOS Safari: vùng hiển thị thật 390×664 (có thanh địa chỉ) — 3 nút 1 hàng, không phải cuộn trong hộp thoại
  const fitCheck = async tag => {
    const r = await evalJs(`(() => {
      const d = document.getElementById('strokeDialog');
      const rowOf = sel => { const box = document.querySelector(sel); if (!box || getComputedStyle(box).display === 'none') return null; const tops = [...box.querySelectorAll('.btn')].map(b => Math.round(b.getBoundingClientRect().top)); return new Set(tops).size; };
      return { rows: rowOf('#writeActions'), doneRows: rowOf('#writeDone .write-actions'), scroll: d.scrollHeight - d.clientHeight, bottom: Math.round(d.getBoundingClientRect().bottom), vh: innerHeight };
    })()`);
    return r;
  };
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 664, deviceScaleFactor: 3, mobile: true });
  await openWrite('日大');
  await drawMouse(await human(0));
  let fit = await fitCheck();
  await shot('390x664-dang-viet');
  check(fit.rows === 1 && fit.scroll <= 1 && fit.bottom <= fit.vh, `[390×664] Đang viết: 3 nút 1 hàng, không cuộn (${JSON.stringify(fit)})`);
  await drawMouse(await human(1)); await drawMouse(await human(2)); await drawMouse(await human(3)); await sleep(150);
  fit = await fitCheck();
  await shot('390x664-xong');
  check(fit.doneRows === 1 && fit.scroll <= 1 && fit.bottom <= fit.vh, `[390×664] Xong chữ: nút "Chữ tiếp →" thấy ngay, không cuộn (${JSON.stringify(fit)})`);
  check(await evalJs(`(() => { const b = document.querySelector('#writeDone [data-wact=next]'); if (!b) return false; const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.bottom <= document.getElementById('strokeDialog').getBoundingClientRect().bottom; })()`), '[390×664] Nút "Chữ tiếp →" nằm trong vùng nhìn thấy');
  await evalJs(`N3Strokes.close()`);
  // 360×640 (Android nhỏ)
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 3, mobile: true });
  await openWrite('日大');
  await drawMouse(await human(0));
  fit = await fitCheck();
  check(fit.rows === 1 && fit.scroll <= 1, `[360×640] Đang viết: 3 nút 1 hàng, không cuộn (${JSON.stringify(fit)})`);
  await drawMouse(await human(1)); await drawMouse(await human(2)); await drawMouse(await human(3)); await sleep(150);
  fit = await fitCheck();
  check(fit.doneRows === 1 && fit.scroll <= 1, `[360×640] Xong chữ: không cuộn (${JSON.stringify(fit)})`);
  await shot('360x640-xong');
  await evalJs(`N3Strokes.close()`);

  const dark = async on => { await evalJs(`(() => { if (N3Store.bundle.settings.dark !== ${on}) document.getElementById('theme').click(); })()`); await sleep(300); };
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await dark(false); await shots('390-sang');
  await dark(true); await shots('390-toi');
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await shots('1366-toi');
  await dark(false); await shots('1366-sang');

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
