/**
 * E2E bản 2.4 — Album flashcard: schema 2 → 3, tạo album → chọn từ (tìm, theo lô, từ hay sai, gỡ) → ôn (20 từ mới / lượt)
 * → ôn gấp (không ghi SRS) → đổi tên → tải lại → xoá (giữ SRS); ảnh 390/1366 sáng/tối.
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/album.js http://localhost:3123/
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9353;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-album-profile-' + Date.now());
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
    if (msg.method === 'Fetch.requestPaused') ws.send(JSON.stringify({ id: ++id, method: 'Fetch.failRequest', params: { requestId: msg.params.requestId, errorReason: 'InternetDisconnected' } }));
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
    const f = path.join(OUT, 'n3-e2e-album-' + name + '.png');
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', f);
  };
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db && window.N3Onboard)')) return true; await sleep(250); } return false; };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);
  const fresh = async setup => {
    await send('Page.navigate', { url: BASE + 'data/index.json' }); await sleep(400);
    await evalJs(`localStorage.clear(); ${setup || ''}; 'ok'`);
    await send('Page.navigate', { url: BASE });
    return ready();
  };
  const viewport = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const setDark = on => evalJs(`(() => { N3Progress.setSetting(N3Store.bundle, 'dark', ${on}); N3Store.changed(); N3App.render(); return document.documentElement.dataset.theme; })()`);
  const typeInto = (sel, value) => evalJs(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input', { bubbles: true })); return 'ok'; })()`);
  const submitName = value => evalJs(`(() => { const i = document.getElementById('albumName'); i.value = ${JSON.stringify(value)}; i.form.requestSubmit(); return 'ok'; })()`);
  const cur = `N3Albums.get(N3Store.bundle.albums, N3Store.local.flashAlbum)`;
  const count = () => evalJs(`N3Albums.count(${cur})`);

  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*gstatic.com/firebasejs*' }] });

  // Dữ liệu cũ schema 2 (như bản 2.3.1 lưu ra)
  const SETUP = `localStorage.setItem('n3mondai-progress', JSON.stringify({ schema: 2, profile: { onboarded: [true, 5], name: ['Hải tặc Test', 5] }, settings: { t: 5 } }))`;
  check(await fresh(SETUP), 'Trang tải xong (dữ liệu cũ schema 2)');
  await evalJs(`N3Cloud.simulate()`); await sleep(300);
  await viewport(390, 844, true);
  check(await evalJs(`N3Store.bundle.schema === N3Progress.SCHEMA && JSON.parse(localStorage.getItem('n3mondai-progress')).schema === N3Progress.SCHEMA && JSON.stringify(N3Store.bundle.albums) === '{}'`), 'Schema 2 → schema hiện tại: có albums rỗng, đã lưu lại');

  // Làm sai 2 câu (để thử "Từ hay làm sai")
  const wrongWords = await evalJs(`(() => {
    const qs = [...N3App.db.questions.values()].filter(q => q.vocab && N3App.db.vocab.has(q.vocab) && q.vocab.startsWith('m4:')).slice(0, 2);
    qs.forEach(q => N3Progress.recordAnswer(N3Store.bundle, N3Store.dev, q.id, q.answer === 1 ? 2 : 1, false));
    N3Store.changed(); return qs.map(q => q.vocab); })()`);
  check(Array.isArray(wrongWords) && wrongWords.length === 2, 'Chuẩn bị: 2 câu Mondai 4 làm sai');

  // ---- 1) Thanh album
  await evalJs(`N3App.navigate('flash')`); await sleep(200);
  check(await evalJs(`!!document.querySelector('[data-action=album-pick][data-id=""][aria-pressed=true]') && !!document.querySelector('[data-action=album-new]')`), 'Rương: chip "Tất cả" đang chọn, có "+ Tạo album"');

  // ---- 2) Tạo album → vào thẳng màn chọn từ
  await click('[data-action=album-new]'); await sleep(150);
  check(await evalJs(`document.activeElement && document.activeElement.id === 'albumName'`), 'Tạo album: con trỏ ở ô tên');
  await submitName('   '); await sleep(150);
  check(await evalJs(`N3Albums.list(N3Store.bundle.albums).length === 0 && !!document.getElementById('albumName')`), 'Tên rỗng: không tạo, vẫn ở ô tên');
  await submitName('  Từ hay nhầm  '); await sleep(250);
  const albumId = await evalJs(`N3Store.local.flashAlbum`);
  check(await evalJs(`N3Albums.list(N3Store.bundle.albums).length === 1 && N3Albums.list(N3Store.bundle.albums)[0].name === 'Từ hay nhầm' && !!document.getElementById('albumQuery')`), 'Tạo album "Từ hay nhầm" → màn chọn từ');
  await shot('390-sang-chontu-trong');

  // ---- 3) Tìm & tích từng từ — không tạo thẻ SRS
  await typeInto('#albumQuery', 'ichi'); await sleep(150);
  const firstId = await evalJs(`(document.querySelector('[data-action=album-toggle]') || { dataset: {} }).dataset.id`);
  await click('[data-action=album-toggle]'); await sleep(150);
  check(await evalJs(`N3Albums.has(${cur}, ${JSON.stringify(firstId)}) && Object.keys(N3Store.bundle.srs).length === 0`), 'Tích 1 từ: vào album, KHÔNG tạo thẻ SRS');
  check(await evalJs(`document.querySelector('[data-action=album-toggle]').getAttribute('aria-pressed') === 'true' && document.getElementById('albumInHead').textContent.includes('(1/500)')`), 'Nút đã tích + "Trong album (1/500)"');
  check(await evalJs(`document.activeElement && document.activeElement.dataset.action === 'album-toggle'`), 'Sau khi tích: con trỏ vẫn ở nút vừa bấm');

  // ---- 4) Thêm cả Mondai 2 (> 50 từ → hỏi lại)
  await typeInto('#albumQuery', '');
  await click('[data-action=album-filter][data-mode="2"]'); await sleep(150);
  await click('[data-action=album-add-filter]'); await sleep(150);
  check(await evalJs(`!!document.querySelector('.album-confirm-inline')`), 'Thêm theo lô > 50 từ: hỏi xác nhận');
  await click('[data-action=album-add-filter][data-ok="1"]'); await sleep(200);
  const m2 = await evalJs(`N3App.db.mondai[2].vocab.filter(w => w.id !== ${JSON.stringify(firstId)}).length`);
  check(await count() === Math.min(500, 1 + m2), 'Đã thêm cả Mondai 2 (' + m2 + ' từ)');

  // ---- 5) Từ hay làm sai
  await click('[data-action=album-add-wrong]'); await sleep(200);
  check(await evalJs(`${JSON.stringify(wrongWords)}.every(w => N3Albums.has(${cur}, w))`), 'Gom "Từ hay làm sai" vào album');
  check(await evalJs(`document.querySelector('[data-action=album-add-wrong]').disabled`), 'Gom xong: nút "Từ hay làm sai (0)" tắt');

  // ---- 6) Gỡ 1 từ
  const before = await count();
  await click('[data-action=album-remove]'); await sleep(150);
  check(await count() === before - 1, 'Gỡ 1 từ bằng ✕');
  check(await evalJs(`document.activeElement && document.activeElement.dataset.action === 'album-remove'`), 'Gỡ xong: con trỏ sang nút ✕ kế tiếp');
  await shot('390-sang-chontu');
  check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), '[390] màn chọn từ: không tràn ngang');

  // ---- 7) Ôn trong album: từ mới, tối đa 20 / lượt
  await click('[data-action=album-setup-done]'); await sleep(200);
  check(await evalJs(`!!document.getElementById('flashCard') && /Từ mới/.test(document.getElementById('flashCard').innerText)`), 'Ôn album: thẻ "✨ Từ mới"');
  await shot('390-sang-onalbum');
  const exp0 = await evalJs(`N3App.totals().exp`);
  await evalJs(`(() => { for (let i = 0; i < 25; i++) { if (!document.getElementById('flashCard')) break; N3App.handlers.review({ dataset: { remember: '1' } }); } })()`); await sleep(200);
  check(await evalJs(`Object.keys(N3Store.bundle.srs).length`) === 20, 'Chấm 20 từ mới → đúng 20 thẻ SRS');
  check(await evalJs(`!document.getElementById('flashCard') && !!document.querySelector('[data-action=album-more]') && !!document.querySelector('[data-action=album-cram]')`), 'Hết 20 từ mới: có "Học tiếp" và "Ôn gấp"');
  check(await evalJs(`N3App.totals().exp`) - exp0 === 10 && await evalJs(`N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey()).fr`) === 1, 'Xong 1 lượt 20 thẻ: +10 EXP (không cộng từng thẻ), đếm 1 lượt');
  check(await evalJs(`N3App._.dueIds().length === 0`), 'Từ chưa học trong album không làm tăng "thẻ đến hạn" ở HUD');
  await shot('390-sang-hettumoi');

  // ---- 8) Ôn gấp: không ghi SRS, không EXP
  const srsBefore = await evalJs(`JSON.stringify(N3Store.bundle.srs)`), exp1 = await evalJs(`N3App.totals().exp`);
  await click('[data-action=album-cram]'); await sleep(200);
  check(await evalJs(`/không đổi lịch ôn/.test(document.querySelector('.album-note').innerText) && !!document.getElementById('flashCard')`), 'Ôn gấp: có ghi chú "không đổi lịch ôn"');
  await click('#flashCard'); await sleep(150);
  await shot('390-sang-ongap');
  await evalJs(`(() => { let k = 0; while (document.querySelector('[data-action=cram-mark]') && k < 600) { N3App.handlers['cram-mark']({ dataset: { remember: k % 3 ? '1' : '0' } }); k++; } })()`); await sleep(200);
  check(await evalJs(`!!document.querySelector('.album-done') && !!document.querySelector('[data-action=cram-miss]')`), 'Ôn gấp xong: tổng kết + "Ôn lại từ chưa nhớ"');
  check(await evalJs(`JSON.stringify(N3Store.bundle.srs)`) === srsBefore && await evalJs(`N3App.totals().exp`) === exp1, 'Ôn gấp KHÔNG đổi SRS, không cộng EXP');
  await click('[data-action=cram-miss]'); await sleep(150);
  check(await evalJs(`/Thẻ 1 \\/ \\d+/.test(document.getElementById('app').innerText)`), 'Ôn lại từ chưa nhớ');
  await click('[data-action=cram-exit]'); await sleep(150);

  // ---- 9) Đổi tên; Esc huỷ
  await click('[data-action=album-rename]'); await sleep(150);
  await submitName('Ôn trước ngày thi'); await sleep(200);
  check(await evalJs(`N3Albums.list(N3Store.bundle.albums)[0].name === 'Ôn trước ngày thi' && /Ôn trước ngày thi/.test(document.querySelector('.page-title h1').innerText)`), 'Đổi tên album');
  await click('[data-action=album-rename]'); await sleep(100);
  await evalJs(`document.getElementById('albumName').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(100);
  check(await evalJs(`!document.getElementById('albumName')`), 'Esc huỷ đổi tên');

  // ---- 10) Tải lại trang: album còn, vẫn đang chọn
  await evalJs(`N3Store.flush()`);
  await send('Page.reload'); await ready(); await evalJs(`N3Cloud.simulate()`); await sleep(300);
  await evalJs(`N3App.navigate('flash')`); await sleep(200);
  check(await evalJs(`N3Store.local.flashAlbum === ${JSON.stringify(albumId)} && !!document.querySelector('[data-action=album-pick][aria-pressed=true][data-id=${JSON.stringify(albumId)}]')`), 'Tải lại: album còn và vẫn đang chọn');

  // ---- 11) Ảnh 390 tối, 1366 sáng/tối
  for (const [w, h, mob, dark, tag] of [[390, 844, true, true, '390-toi'], [1366, 768, false, false, '1366-sang'], [1366, 768, false, true, '1366-toi']]) {
    await viewport(w, h, mob); await setDark(dark); await sleep(150);
    await shot(tag + '-onalbum');
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] ôn album: không tràn ngang`);
    await click('[data-action=album-setup]'); await sleep(200);
    await shot(tag + '-chontu');
    check(await evalJs(`document.documentElement.scrollWidth <= innerWidth`), `[${tag}] chọn từ: không tràn ngang`);
    await click('[data-action=album-setup-done]'); await sleep(150);
  }
  await viewport(390, 844, true); await setDark(false);

  // ---- 12) Xoá album: thẻ SRS vẫn giữ
  await click('[data-action=album-del]'); await sleep(150);
  check(await evalJs(`/vẫn được giữ/.test(document.querySelector('.album-confirm').innerText)`), 'Xoá: hỏi lại, nhắc giữ tiến độ');
  await shot('390-sang-xoa');
  await click('[data-action=album-del-yes]'); await sleep(200);
  check(await evalJs(`N3Albums.list(N3Store.bundle.albums).length === 0 && N3Store.bundle.albums[${JSON.stringify(albumId)}].del > 0 && N3Store.local.flashAlbum === ''`), 'Xoá album: còn vỏ đã xoá, về "Tất cả"');
  check(await evalJs(`Object.keys(N3Store.bundle.srs).length`) === 20, 'Xoá album không mất 20 thẻ SRS');

  // ---- 13) Cài đặt: dòng thống kê
  await evalJs(`N3App.navigate('settings')`); await sleep(200);
  check(await evalJs(`new RegExp('0 album · .*schema ' + N3Progress.SCHEMA).test(document.getElementById('app').innerText)`), 'Cài đặt: "· 0 album" và schema hiện tại');

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon|gstatic\.com\/firebasejs|ERR_INTERNET_DISCONNECTED|Không tải được/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
