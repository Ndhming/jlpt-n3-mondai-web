/**
 * E2E bản 2.4.1 — Bảng chọn album ở các trang khác: Từ điển (1 từ, bật/tắt), Làm bài (giải thích + kết quả "từ sai"),
 * Lộ trình ("Lưu thành album"), Luyện Kanji (nguồn album, album ít từ, album bị xoá, kết quả "từ nhầm"); phím không lọt xuống trang.
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/album2.js http://localhost:3123/
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9354;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-album2-profile-' + Date.now());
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
    const f = path.join(OUT, 'n3-e2e-album2-' + name + '.png');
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
  const dlgOpen = () => evalJs(`document.getElementById('albumDialog').open`);
  const albumList = async () => { const r = await evalJs(`N3Albums.list(N3Store.bundle.albums)`); if (!Array.isArray(r)) { console.log('albumList lỗi:', r); return []; } return r; };
  const submitAp = value => evalJs(`(() => { const i = document.getElementById('apName'); if (${value != null}) i.value = ${JSON.stringify(value || '')}; i.form.requestSubmit(); return 'ok'; })()`);
  const noOverflow = () => evalJs(`document.documentElement.scrollWidth <= innerWidth`);
  const closeDlg = () => evalJs(`document.getElementById('albumDialog').close()`);

  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*gstatic.com/firebasejs*' }] });

  const SETUP = `localStorage.setItem('n3mondai-progress', JSON.stringify({ schema: 3, profile: { onboarded: [true, 5], name: ['Hải tặc Test', 5] }, settings: { t: 5 }, albums: {} }))`;
  check(await fresh(SETUP), 'Trang tải xong');
  await evalJs(`N3Cloud.simulate()`); await sleep(300);
  await viewport(390, 844, true);

  // ---- 1) Từ điển: nút 📁 cho 1 từ → chưa có album → tạo album mới (thêm luôn từ đó)
  await evalJs(`N3App.navigate('dict')`); await sleep(200);
  await typeInto('#query', '位置'); await sleep(150);
  const word = await evalJs(`document.querySelector('#matches [data-action=album-open]').dataset.ids`);
  check(typeof word === 'string' && word.length > 0, 'Từ điển: có nút 📁 ở kết quả');
  await click('#matches [data-action=album-open]'); await sleep(150);
  check(await dlgOpen(), 'Bấm 📁 → mở bảng chọn album');
  check(await evalJs(`/chưa có album/.test(document.getElementById('albumDialog').innerText) && document.activeElement.id === 'apName'`), 'Chưa có album: gợi ý tạo, con trỏ ở ô tên');
  await shot('390-sang-tudien-trong');
  await submitAp('Từ điển'); await sleep(150);
  let L = await albumList();
  check(L.length === 1 && L[0].name === 'Từ điển' && L[0].count === 1, 'Tạo album "Từ điển" có 1 từ');
  check(await evalJs(`!N3Store.bundle.srs[${JSON.stringify(word)}]`), 'Thêm vào album không tạo thẻ SRS');
  check(await evalJs(`document.querySelector('#albumDialog [data-action=ap-toggle]').getAttribute('aria-pressed') === 'true'`), 'Album mới hiện trong bảng, đã tích');
  await click('#albumDialog [data-action=ap-close]'); await sleep(150);
  check(!(await dlgOpen()) && await evalJs(`document.querySelector('#matches [data-action=album-open] .ap-n')?.textContent === '1' && document.activeElement?.dataset.action === 'album-open'`), 'Đóng: nút 📁 hiện số 1, con trỏ về nút');

  // Bật / tắt
  await click('#matches [data-action=album-open]'); await sleep(150);
  await click('#albumDialog [data-action=ap-toggle]'); await sleep(100);
  check((await albumList())[0].count === 0, 'Bấm album đã tích → gỡ từ');
  await click('#albumDialog [data-action=ap-toggle]'); await sleep(100);
  check((await albumList())[0].count === 1, 'Bấm lại → thêm lại');
  await shot('390-sang-tudien-chon');
  check(await noOverflow(), 'Bảng chọn album: không tràn ngang (390)');
  await closeDlg(); await sleep(100);

  // ---- 2) Làm bài: nút 📁 trong khung giải thích; phím 1–4 trong bảng không lọt xuống trang
  await evalJs(`N3App.handlers.set({dataset:{id:'m4-de01'}})`); await sleep(300);
  await evalJs(`(() => { const s = N3App.session, q = s.questions[s.index]; N3App.recordAnswer(q.answer === 1 ? 2 : 1); })()`); await sleep(250);
  check(await evalJs(`!!document.querySelector('.feedback [data-action=album-open]')`), 'Làm bài: khung giải thích có nút 📁');
  await evalJs(`N3App.handlers.next()`); await sleep(150);
  const idx = await evalJs(`N3App.session.index`);
  await evalJs(`N3AlbumPicker.open([${JSON.stringify(word)}])`); await sleep(150);
  await evalJs(`document.querySelector('#albumDialog button').dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }))`); await sleep(100);
  check(await evalJs(`!N3App.session.answers[${idx}]`), 'Phím 1 trong bảng chọn không trả lời câu bên dưới');
  await closeDlg(); await sleep(100);
  // Làm sai hết rồi xem kết quả
  await evalJs(`(() => { const s = N3App.session; for (;;) { const q = s.questions[s.index]; if (!s.answers[s.index]) N3App.recordAnswer(q.answer === 1 ? 2 : 1); if (s.index + 1 >= s.questions.length) { N3App.finish(); break; } N3App.handlers.next(); } return 'ok'; })()`); await sleep(400);
  const wrongIds = await evalJs(`[...new Set(N3App.session.questions.map(q => q.vocab).filter(id => id && N3App.db.vocab.has(id)))]`);
  check(await evalJs(`N3App.page === 'results' && document.getElementById('app').innerText.includes('Lưu ${wrongIds.length} từ sai vào album')`), `Kết quả: nút "Lưu ${wrongIds.length} từ sai vào album"`);
  await click('.review-head [data-action=album-open]'); await sleep(150);
  check(await evalJs(`document.getElementById('apName').value.startsWith('Từ sai · Mondai 4')`), 'Tên gợi ý: "Từ sai · Mondai 4…" (bỏ emoji)');
  await click('#albumDialog [data-action=ap-toggle]'); await sleep(100);
  L = await albumList();
  check(L[0].count === new Set([word, ...wrongIds]).size, 'Bấm album "Từ điển" → thêm các từ sai còn thiếu');
  check(await evalJs(`document.querySelector('#albumDialog [data-action=ap-toggle]').getAttribute('aria-disabled') === 'true'`), 'Đã có đủ → nút album tắt (không gỡ hàng loạt)');
  await shot('390-sang-ketqua');
  await closeDlg(); await sleep(100);

  // ---- 3) Lộ trình: danh sách từ chặng → "Lưu thành album"
  const stage = await evalJs(`N3PathPage._path()[1][0].id`);
  await evalJs(`N3App.handlers['path-words']({ dataset: { id: ${JSON.stringify(stage)}, list: '1' } })`); await sleep(250);
  const stageIds = await evalJs(`N3PathPage._ui.words.all.map(x => x.id)`);
  check(await evalJs(`!!document.querySelector('.path-words [data-action=album-open]')`), 'Lộ trình (Danh sách): có nút "📁 Lưu thành album"');
  await click('.path-words [data-action=album-open]'); await sleep(150);
  check(await evalJs(`document.getElementById('apName').value === 'Mondai 1 · Chặng 1'`), 'Tên gợi ý: "Mondai 1 · Chặng 1"');
  await submitAp(); await sleep(150);
  L = await albumList();
  const stageAlbum = L.find(a => a.name === 'Mondai 1 · Chặng 1');
  check(!!stageAlbum && stageAlbum.count === stageIds.length, `Tạo album chặng với ${stageIds.length} từ`);
  await closeDlg(); await sleep(100);

  // ---- 4) Luyện Kanji: nguồn album
  await evalJs(`N3App.navigate('kanji', null)`); await sleep(200);
  check(await evalJs(`document.querySelectorAll('[data-action=kt-src][data-src^="album:"]').length === 2`), 'Luyện Kanji: có 2 chip album');
  const small = L.find(a => a.name === 'Từ điển');
  // Album "Từ điển" chỉ còn ít từ: gỡ bớt cho chắc còn 1 từ
  await evalJs(`(() => { const a = N3Albums.get(N3Store.bundle.albums, ${JSON.stringify(small.id)}); N3Albums.activeIds(a).slice(1).forEach(w => N3Albums.setWord(N3Store.bundle.albums, ${JSON.stringify(small.id)}, w, false)); N3Store.changed(); N3App.render(); })()`); await sleep(150);
  await click(`[data-action=kt-src][data-src="album:${small.id}"]`); await sleep(200);
  check(await evalJs(`N3Store.local.kanjiSrc === 'album:${small.id}' && document.querySelector('[data-kind=match]').disabled && document.querySelector('[data-kind=race]').disabled`), 'Album 1 từ: tắt Ghép đôi / Đua ghép');
  check(await evalJs(`document.querySelectorAll('.kt-why').length >= 2 && document.getElementById('app').innerText.includes('Album còn ít từ')`), 'Album ít từ: ghi lý do');
  await shot('390-sang-kanji-it');
  await click(`[data-action=kt-src][data-src="album:${stageAlbum.id}"]`); await sleep(200);
  check(await evalJs(`!document.querySelector('[data-kind=match]').disabled`), 'Album chặng: Ghép đôi bật');
  await click('[data-kind=match]'); await sleep(250);
  check(await evalJs(`N3App.param === 'match' && document.querySelector('.kt-bar').innerText.includes('Mondai 1 · Chặng 1') && !!document.querySelector('.kt-bar img[src="img/ui/album.webp"]')`), 'Chơi Ghép đôi với nguồn album (nhãn 📁 → ảnh album)');
  // Giả lập kết thúc ván có từ bị nhầm
  await evalJs(`(() => { const g = N3Kanji._game; g.st.done = true; g.result = { kind: 'match', stars: 2, errors: 1, exp: 20, berry: 0, record: false, wrong: ${JSON.stringify(stageIds.slice(0, 2))} }; N3App.render(); })()`); await sleep(200);
  check(await evalJs(`document.getElementById('app').innerText.includes('Lưu 2 từ nhầm')`), 'Kết quả mini game: nút "📁 Lưu 2 từ nhầm"');
  await click('.kt-done [data-action=album-open]'); await sleep(150);
  check(await evalJs(`document.getElementById('apName').value === 'Từ nhầm · Mondai 1 · Chặng 1'`), 'Tên gợi ý: "Từ nhầm · Mondai 1 · Chặng 1"');
  await closeDlg(); await sleep(100);
  await click('[data-action=kt-exit]'); await sleep(200);

  // Album đang chọn bị xoá (vd từ máy khác) → về Mondai 1
  await evalJs(`(() => { N3Albums.remove(N3Store.bundle.albums, ${JSON.stringify(stageAlbum.id)}); N3Store.changed(); N3App.render(); })()`); await sleep(200);
  check(await evalJs(`document.querySelector('[data-action=kt-src][aria-pressed=true]').dataset.src === '1'`), 'Album nguồn bị xoá → Luyện Kanji về Mondai 1');

  // ---- 5) Ảnh: bảng chọn ở 1366 và tối
  for (const [w, h, mob, dark, tag] of [[1366, 768, false, false, '1366-sang'], [390, 844, true, true, '390-toi']]) {
    await viewport(w, h, mob); await setDark(dark);
    await evalJs(`N3App.navigate('dict')`); await sleep(200);
    await click('#matches [data-action=album-open]'); await sleep(200);
    await shot(tag + '-chon');
    check(await noOverflow(), `[${tag}] bảng chọn: không tràn ngang`);
    await closeDlg(); await sleep(100);
  }

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon|gstatic\.com\/firebasejs|ERR_INTERNET_DISCONNECTED|Không tải được/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
