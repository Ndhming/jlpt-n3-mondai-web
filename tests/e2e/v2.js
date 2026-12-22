/**
 * E2E bản 2.0 — đăng nhập bắt buộc, thiết lập 4 bước, schema 2, giờ học thực, Cài đặt "Mục tiêu học".
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/v2.js http://localhost:3123/
 * Không dùng tài khoản Google thật: đăng nhập được giả lập bằng N3Cloud.simulate() (không gọi Firebase, không đồng bộ).
 * Lỗi mạng giả lập bằng CDP Fetch (chặn gstatic.com/firebasejs).
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9339;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-v2-profile-' + Date.now());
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
    const f = path.join(OUT, 'n3-e2e-v2-' + name + '.png');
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

  // =========================================================================
  // 1) Máy mới, chưa đăng nhập, Firebase không tải được (mất mạng) → popup chặn + lỗi + Thử lại
  // =========================================================================
  await viewport(390, 844, true);
  //     + tắt bộ nhớ đệm HTTP: trên trang thật SDK đã nằm trong cache từ các bước trước → Fetch không chặn được
  await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true }); await send('Network.setCacheDisabled', { cacheDisabled: true });
  blockFirebase = true;
  check(await fresh(), 'Trang tải xong (máy mới)');
  check(await waitFor(`!!document.querySelector('#gateDialog [data-gate=retry]')`), 'Firebase lỗi → hiện "Thử lại"');
  let g = await gate();
  check(g.open && g.mode === 'login', 'Chưa đăng nhập → hộp thoại đăng nhập hiện ngay');
  check(/Không có kết nối mạng|Không tải được dịch vụ đăng nhập/.test(g.text) && g.retry, `Thông báo lỗi tiếng Việt + nút Thử lại (${g.text.slice(-160)})`);
  check(/Chiikawa/.test(g.text) && /đồng bộ|lưu vào tài khoản/.test(g.text), 'Chiikawa chào + giải thích lý do đăng nhập');
  await shot('390-sang-dangnhap-loi');
  // chặn: Esc và bấm nền không đóng
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(150);
  check((await gate()).open, 'Esc không đóng được hộp thoại đăng nhập');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 6, y: 6, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 6, y: 6, button: 'left', clickCount: 1 });
  await sleep(150);
  check((await gate()).open, 'Bấm ra ngoài không đóng được');
  check(await evalJs(`(() => { const r = document.querySelector('nav [data-page=practice]').getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !el || !!el.closest('#gateDialog') || el === document.documentElement || !el.closest('nav'); })()`), 'Trang phía sau không bấm được (inert)');
  // Thử lại khi có mạng → nút Google bật
  blockFirebase = false;
  await send('Network.setBypassServiceWorker', { bypass: false });
  await click('#gateDialog [data-gate=retry]');
  check(await waitFor(`(b => b && !b.disabled)(document.querySelector('#gateDialog [data-gate=signin]'))`, 15000), 'Có mạng + "Thử lại" → nút "Đăng nhập bằng Google" bấm được');
  await shot('390-sang-dangnhap');

  // =========================================================================
  // 2) Đăng nhập (giả lập) → thiết lập 5 bước (Tên gọi · Kỳ thi · Thời gian · Nhịp · Khởi hành cùng Luffy) → trang chủ
  // =========================================================================
  await evalJs(`N3Cloud.simulate({ displayName: 'Bạn Thử', photoURL: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#4a9"/></svg>') })`);
  await sleep(300);
  g = await gate();
  check(g.open && g.mode === 'wizard' && /Bước 1\/5 · Tên gọi/.test(g.step), `Đăng nhập xong → thiết lập bước 1/5 Tên gọi (${g.step})`);
  // Bước Tên gọi: bỏ trống → báo lỗi, không sang bước sau; nhập tên hợp lệ → sang Kỳ thi
  await evalJs(`(() => { const i = document.getElementById('wizNameInput'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('#gateDialog [data-gate=next]'); await sleep(100);
  check(/Bước 1\/5/.test((await gate()).step) && await evalJs(`document.getElementById('wizNameErr').textContent.trim().length > 0`), 'Tên gọi bỏ trống → báo lỗi, vẫn ở bước 1');
  await evalJs(`(() => { const i = document.getElementById('wizNameInput'); i.value = 'Bạn Thử'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click('#gateDialog [data-gate=next]'); await sleep(100);
  g = await gate();
  check(/Bước 2\/5 · Kỳ thi/.test(g.step), `Nhập tên hợp lệ → bước 2 Kỳ thi (${g.step})`);
  check(/Còn \d+ ngày/.test(g.text), 'Kỳ thi: hiện "Còn N ngày"');
  const exam0 = await evalJs(`JSON.stringify((({ month, year }) => ({ month, year }))(N3Onboard._state.draft))`);
  const expectExam = await evalJs(`JSON.stringify((e => ({ month: e.month, year: e.year }))(N3Plan.defaultExam(Date.now())))`);
  check(exam0 === expectExam, `Kỳ thi: mặc định kỳ gần nhất còn ≥ 30 ngày (${exam0})`);
  await shot('390-sang-b1');
  // chọn tháng 12 bằng bấm, rồi Enter để tiếp
  await click('#gateDialog [data-group=month][data-value="12"]');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await sleep(150);
  g = await gate();
  check(/Bước 3\/5/.test(g.step), 'Phím Enter → bước 3 Thời gian');
  await shot('390-sang-b2');
  await click('#gateDialog [data-group=dailyMin][data-value="30"]');
  // đổi kỳ thi sang kỳ gần nhất rồi sang bước Nhịp: nhịp chưa tự chọn → theo gợi ý mới
  await evalJs(`(() => { const e = N3Plan.upcomingExams(Date.now(), 1)[0]; Object.assign(N3Onboard._state.draft, { month: e.month, year: e.year }); })()`);
  await click('#gateDialog [data-gate=next]');
  check(await evalJs(`(d => d.pace === N3Plan.suggestPace(40, N3Plan.daysLeft(d.month, d.year, Date.now())).pace)(N3Onboard._state.draft)`), 'Nhịp: chưa tự chọn nhịp → nhịp theo gợi ý của kỳ thi đã chọn');
  g = await gate();
  check(/Bước 4\/5/.test(g.step) && /40 chặng/.test(g.text) && /Gợi ý/.test(g.text), `Nhịp: lộ trình 40 chặng + gợi ý nhịp (${g.text.slice(0, 120)})`);
  await shot('390-sang-b3');
  await click('#gateDialog [data-gate=back]');
  check(/Bước 3\/5/.test((await gate()).step) && await evalJs(`document.querySelector('#gateDialog [data-group=dailyMin][data-value="30"]').getAttribute('aria-checked') === 'true'`), 'Quay lại: về bước Thời gian, giữ lựa chọn 30 phút');
  await click('#gateDialog [data-gate=next]');
  await click('#gateDialog [data-group=pace][data-value="2"]');
  await click('#gateDialog [data-gate=next]');
  g = await gate();
  check(/Bước 5\/5/.test(g.step) && /Khởi hành cùng Luffy/.test(g.text) , `Bước cuối: khởi hành cùng Luffy (${g.step})`);
  await shot('390-sang-b4');
  await click('#gateDialog [data-gate=finish]');
  await sleep(300);
  const saved = await evalJs(`JSON.stringify((s => ({ m: s.examMonth, y: s.examYear, min: s.dailyMin, pace: s.pathPerDay, crew: N3Store.bundle.game.companion[0], ob: N3Progress.onboarded(N3Store.bundle), open: N3Onboard.isOpen(), page: N3App.page }))(N3Store.bundle.settings))`);
  const sv = JSON.parse(saved);
  check(sv.min === 30 && sv.pace === 2 && sv.crew === 'luffy' && sv.ob && !sv.open && sv.page === 'home', `"Ra khơi!" → lưu mục tiêu, onboarded, bạn đồng hành Luffy, về trang chủ (${saved})`);
  check(await evalJs(`N3Progress.profileName(N3Store.bundle) === 'Bạn Thử'`), 'Ra khơi: đã lưu tên gọi "Bạn Thử"');
  check(await waitFor(`(p => p.schema === N3Progress.SCHEMA && p.profile.onboarded[0] === true)(JSON.parse(localStorage.getItem('n3mondai-progress')))`), 'Đã lưu xuống máy (schema hiện tại, profile.onboarded)');
  // Header: avatar Google (alt tên) + ⚙️, không tràn
  const head = await evalJs(`JSON.stringify({ alt: (document.querySelector('#cloudChip img') || {}).alt, gear: !!document.querySelector('#hud [data-page=settings]'), theme: !!document.getElementById('theme'), over: document.documentElement.scrollWidth > innerWidth })`);
  check(/"alt":"Bạn Thử","gear":true,"theme":true,"over":false/.test(head), `Header: avatar có alt tên + ⚙️ + nút theme, không tràn (${head})`);
  await evalJs(`window.scrollTo(0, 0)`);
  await shot('390-sang-header');

  // Mở lại trang (đã đăng nhập, đã thiết lập) → không hiện thiết lập nữa
  await send('Page.navigate', { url: BASE }); await ready();
  await evalJs(`N3Cloud.simulate()`); await sleep(300);
  check(!(await gate()).open, 'Mở lại trang: đã thiết lập → không hỏi lại');

  // =========================================================================
  // 3) Thời gian học thực + Cài đặt "Mục tiêu học"
  // =========================================================================
  await evalJs(`N3App.startSession({ kind: 'review', mondai: null, questions: [N3App.db.questions.get('m1-de01-q1'), N3App.db.questions.get('m1-de01-q2')], host: N3App.companion(), label: 'Thử giờ học' })`);
  const sec0 = await evalJs(`N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey()).sec`);
  for (let i = 0; i < 3; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 100, y: 300 }); await evalJs(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))`); await sleep(4000); }
  await evalJs(`N3App._study.tick(); N3App._study.commit()`);
  const sec1 = await evalJs(`N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey()).sec`);
  check(sec1 - sec0 >= 5, `Đang làm bài + có thao tác → cộng giờ học (${sec1 - sec0} giây)`);
  await evalJs(`N3App.navigate('home')`); await sleep(200);
  for (let i = 0; i < 3; i++) { await evalJs(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))`); await sleep(4000); }
  await evalJs(`N3App._study.tick(); N3App._study.commit()`);
  check(await evalJs(`N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey()).sec`) === sec1, 'Ở trang chủ → không cộng giờ học');
  check(await evalJs(`!!document.querySelector('.today-ring') && /\\/30/.test(document.querySelector('.today-ring').innerText)`), 'Trang chủ: thẻ Hôm nay có vòng phút / 30');
  // chúc mừng 1 lần/ngày
  await evalJs(`N3Progress.addDaily(N3Store.bundle, N3Store.dev, N3Util.dayKey(), 'sec', 30 * 60); N3App._study.state.pending = 1; N3App._study.commit()`);
  check(await evalJs(`N3Store.local.celebrated === N3Util.dayKey() && /Đủ 30 phút/.test(document.getElementById('toast').textContent)`), 'Đủ mục tiêu phút → chúc mừng (1 lần/ngày)');
  await evalJs(`document.getElementById('toast').textContent = ''; N3App._study.state.pending = 1; N3App._study.commit()`);
  check(await evalJs(`!/Đủ 30 phút/.test(document.getElementById('toast').textContent)`), 'Không chúc mừng lần 2 trong ngày');
  // Cài đặt: Mục tiêu học đứng đầu
  await evalJs(`N3App.navigate('settings')`); await sleep(300);
  const order = await evalJs(`[...document.querySelectorAll('#app section.panel h2')].slice(0, 3).map(h => h.innerText).join(' | ')`);
  check(/^🪪 Tên gọi của bạn \| *Mục tiêu học \| *(☁️ )?Tài khoản/.test(order), `Cài đặt: "Tên gọi" → "Mục tiêu học" → "Tài khoản & đồng bộ" (${order})`);
  check(await evalJs(`/còn \\d+ ngày/.test(document.getElementById('goalSection').innerText)`), 'Cài đặt: hiện "còn N ngày"');
  await evalJs(`(() => { const s = document.querySelector('[data-setting=dailyMin]'); s.value = '45'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(200);
  check(await evalJs(`N3Store.bundle.settings.dailyMin === 45`), 'Cài đặt: đổi phút/ngày → lưu settings.dailyMin');
  check(await evalJs(`!!document.querySelector('[data-setting=showVi]') && !document.querySelector('[data-setting=goal]')`), 'Cài đặt: "Hiện bản dịch" là settings (đồng bộ); bỏ ô mục tiêu lượt');
  await shot('390-sang-caidat');
  await click('[data-action=setup-again]'); await sleep(200);
  check((await gate()).mode === 'wizard', '"Chạy lại phần thiết lập" mở lại wizard');
  for (let i = 0; i < 4; i++) await click('#gateDialog [data-gate=next]');
  await click('#gateDialog [data-gate=finish]'); await sleep(200);

  // Đăng xuất → quay lại hộp thoại đăng nhập, dữ liệu máy giữ nguyên
  const qBefore = await evalJs(`Object.keys(N3Store.bundle.q).length + '/' + N3Store.bundle.settings.dailyMin`);
  await evalJs(`N3Onboard.onAuth(null)`); await sleep(200);
  g = await gate();
  check(g.open && g.mode === 'login' && await evalJs(`Object.keys(N3Store.bundle.q).length + '/' + N3Store.bundle.settings.dailyMin`) === qBefore, 'Đăng xuất → hộp thoại đăng nhập; dữ liệu máy giữ nguyên');

  // =========================================================================
  // 4) Người dùng cũ: bundle schema 1 + showVi tắt ở n3mondai-local → đăng nhập → "Đã chuyển tiến độ" → thiết lập (điền sẵn) → không mất gì
  // =========================================================================
  const OLD = {
    schema: 1, epoch: 0,
    q: { 'm1-de01-q1': { n: { dOld: 3 }, c: { dOld: 2 }, last: Date.now() - 86400000, ok: true } },
    srs: { 'm1:位置:いち': { d: Date.now() + 86400000, i: 3, e: 2.5, r: 2, l: 0, t: Date.now() - 86400000 } },
    sets: { 'm1-de01': { best: 90, runs: [] } }, session: null,
    daily: { '2026-11-24': { dOld: { a: 12, c: 9, v: 4, exp: 150, w: 2 } } },
    game: { companion: ['hachiware', 5], treeType: ['sakura', 0], trees: [] },
    settings: { dark: false, furigana: true, voice: '', sound: true, auto: false, vibrate: false, goal: 25, focusMin: 25, breakMin: 5, autoNext: false, t: 5 }
  };
  check(await fresh(`localStorage.setItem('n3mondai-progress', ${JSON.stringify(JSON.stringify(OLD))}); localStorage.setItem('n3mondai-local', JSON.stringify({ dev: 'dOld', showVi: false, writeHint: 'khong' }))`), 'Trang tải xong (người dùng cũ)');
  g = await gate();
  check(g.open && g.mode === 'login' && /1 câu đã làm · 1 thẻ/.test(g.text), `Người dùng cũ: hộp thoại đăng nhập báo tiến độ trên máy sẽ được chuyển (${g.text.match(/Máy này[^.]*\./) || ''})`);
  const mig = await evalJs(`JSON.stringify({ schema: N3Store.bundle.schema, q: N3Store.bundle.q['m1-de01-q1'].n.dOld, card: !!N3Store.bundle.srs['m1:位置:いち'], best: N3Store.bundle.sets['m1-de01'].best, w: N3Store.bundle.daily['2026-11-24'].dOld.w, showVi: N3Store.bundle.settings.showVi, hint: N3Store.bundle.settings.writeHint, goal: N3Store.bundle.settings.goal })`);
  const SCH = await evalJs('N3Progress.SCHEMA');
  check(mig === '{"schema":' + SCH + ',"q":3,"card":true,"best":90,"w":2,"showVi":false,"hint":"khong","goal":25}', `Schema 1 → ${SCH} không mất gì; showVi / writeHint chuyển từ n3mondai-local (${mig})`);
  await evalJs(`N3Cloud.simulate()`); await sleep(300);
  check(await evalJs(`/Đã chuyển tiến độ/.test(document.getElementById('toast').textContent)`), 'Đăng nhập xong: báo "Đã chuyển tiến độ"');
  g = await gate();
  check(g.mode === 'wizard' && await evalJs(`document.querySelector('#gateDialog [data-gate=next]') !== null`), 'Người dùng cũ cũng gặp thiết lập 1 lần');
  // Người dùng cũ chưa có tên → bước Tên gọi bắt nhập trước
  await evalJs(`(() => { const i = document.getElementById('wizNameInput'); i.value = 'Bạn Cũ'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await evalJs(`(() => { for (let i = 0; i < 4; i++) document.querySelector('#gateDialog [data-gate=next]').click(); })()`);
  check(/Bước 5\/5/.test((await gate()).step), 'Người dùng cũ: nhập tên rồi đi hết 5 bước');
  await click('#gateDialog [data-gate=finish]'); await sleep(200);
  check(await evalJs(`!N3Onboard.isOpen() && N3Progress.onboarded(N3Store.bundle) && N3Store.bundle.q['m1-de01-q1'].n.dOld === 3`), 'Xong thiết lập: dữ liệu cũ còn nguyên');
  check(await evalJs(`localStorage.getItem('n3mondai-local').includes('"showVi":false')`), 'n3mondai-local cũ không bị xoá (chỉ đọc)');

  // 4b) Máy đã từng đăng nhập + mất mạng (Firebase không tải được) → KHÔNG chặn, vẫn học được
  //     (bỏ qua service worker: nó có thể đã lưu sẵn SDK Firebase → lệnh chặn mạng không có tác dụng)
  await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true });
  blockFirebase = true;
  check(await fresh(`localStorage.setItem('n3mondai-local', JSON.stringify({ dev: 'dOff', signedIn: true })); localStorage.setItem('n3mondai-progress', JSON.stringify({ schema: 2, profile: { onboarded: [true, 5], name: ['Bạn Offline', 5] } }))`), 'Trang tải xong (đã từng đăng nhập, mất mạng)');
  await sleep(2500);
  check(!(await gate()).open, 'Đã từng đăng nhập + mất mạng → không bị chặn, vẫn học được');
  check(await evalJs(`/Mất mạng|Lỗi đồng bộ|Đang kết nối/.test(document.getElementById('cloudChip') ? document.getElementById('cloudChip').title : '')`), 'Chip đồng bộ báo trạng thái mất mạng / lỗi');
  blockFirebase = false;
  await send('Network.setBypassServiceWorker', { bypass: false });

  // =========================================================================
  // 5) Ảnh chụp: 1366×768 sáng/tối, 390×844 tối — đăng nhập, từng bước, Cài đặt, header
  // =========================================================================
  const tour = async tag => {
    await evalJs(`N3Onboard.onAuth(null)`); await sleep(200);
    await shot(`${tag}-dangnhap`);
    await evalJs(`N3Cloud.simulate()`); await sleep(100);
    await evalJs(`N3Onboard.showWizard()`); await sleep(150);
    for (let i = 1; i <= 5; i++) {
      await shot(`${tag}-b${i}`);
      const ov = await evalJs(`(() => { const d = document.getElementById('gateDialog'); return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; })()`);
      check(ov, `[${tag}] Bước ${i}: không tràn ngang`);
      if (i < 5) await click('#gateDialog [data-gate=next]');
    }
    await click('#gateDialog [data-gate=finish]'); await sleep(200);
    await evalJs(`N3App.navigate('settings')`); await sleep(300);
    await shot(`${tag}-caidat`);
    await evalJs(`N3App.navigate('home'); window.scrollTo(0, 0)`); await sleep(300);
    await shot(`${tag}-header`);
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] Không tràn ngang`);
  };
  await viewport(1366, 768, false);
  await setDark(false); await tour('1366-sang');
  await setDark(true); await tour('1366-toi');
  await viewport(390, 844, true);
  await tour('390-toi');
  await setDark(false);

  console.log('--- LOGS ---');
  // lỗi mạng cố ý (chặn Firebase) không tính
  const errs = logs.filter(l => !/Tracking Prevention|favicon|gstatic\.com\/firebasejs|ERR_INTERNET_DISCONNECTED|Không tải được/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
