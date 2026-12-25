/**
 * E2E thẻ tự viết: form dùng chung trong màn thêm từ của album, tự kiểm tra trùng với kho, bộ "Thẻ của tôi",
 * Từ điển ("Từ mới thêm"), user thường không thấy gì.
 * Chạy: npm start (cửa sổ khác) rồi  node tests/e2e/cards.js http://localhost:3123/
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9361;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-cards-profile-' + Date.now());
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
    const f = path.join(OUT, 'n3-e2e-cards-' + name + '.png');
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

  // ---- 1) Chưa mở Admin: không thấy tính năng, kể cả khi tài khoản đã có thẻ
  const inApp = re => evalJs(`${re}.test(document.getElementById('app').innerText)`);
  const go = async (page, param) => { await evalJs(`N3App.navigate('${page}')`); await sleep(200); };
  await evalJs(`(() => { const r = N3Cards.create(N3Store.bundle.cards, { k: '秘密語', m: 'thẻ có sẵn' }); N3Store.bundle.srs[r.id] = N3SRS.newCard(1); N3Store.changed(); return r.id; })()`);
  await go('flash');
  check(!(await inApp('/Thẻ của tôi|秘密語/')) && await evalJs('N3App._.dueIds().length === 0'), 'User thường: Flashcard không có bộ "Thẻ của tôi", thẻ không lọt vào hàng ôn');
  await evalJs("location.hash = '#/flash/viet'"); await sleep(300);
  check(await evalJs("N3App.page === 'flash' && !document.getElementById('cardK')"), 'User thường: link viết thẻ chỉ mở trang Flashcard');
  await go('dict');
  check(!(await inApp('/Từ mới thêm/')), 'User thường: Từ điển không có mục mới');
  await typeInto('#query', 'zzzz'); await sleep(100);
  check(!(await inApp('/Viết thẻ/')), 'User thường: tra không ra cũng không mời viết thẻ');
  await go('flash'); await click('[data-action=album-new]'); await submitName('Thường'); await sleep(200);
  check(await evalJs("!!document.getElementById('albumQuery') && !document.getElementById('cardK')"), 'User thường: màn thêm từ như cũ');

  // ---- 2) Máy đã mở Admin: màn thêm từ của album có form
  check(await fresh(SETUP + "; localStorage.setItem('n3mondai-local', JSON.stringify({ tester: true }))"), 'Tải lại với máy đang thử tính năng');
  await evalJs('N3Cloud.simulate()'); await sleep(300);
  await go('flash'); await click('[data-action=album-new]'); await submitName('Công ty'); await sleep(250);
  const album = await evalJs('N3Store.local.flashAlbum');
  check(await evalJs("document.activeElement.id === 'cardK' && ['cardK','cardR','cardM','cardEx'].every(i => document.getElementById(i))"), 'Tạo album → vào form viết thẻ: từ, cách đọc, nghĩa, ví dụ');
  await shot('390-sang-form');
  await evalJs("document.querySelector('[data-form=card]').requestSubmit()"); await sleep(100);
  check(await evalJs("N3Cards.count(N3Store.bundle.cards) === 0 && document.getElementById('cardK').getAttribute('aria-invalid') === 'true'"), 'Thiếu từ: không lưu, đánh dấu ô thiếu');
  await typeInto('#cardK', '位置'); await sleep(150);
  check(await evalJs("/đã có trong kho/i.test(document.getElementById('cardSame').innerText) && /vị trí/.test(document.getElementById('cardSame').innerText)"), 'Gõ từ có trong kho: báo ngay, hiện nghĩa có sẵn');
  check(await evalJs("document.querySelectorAll('#cardSame .album-row').length === 1"), 'Từ nằm ở nhiều Mondai chỉ hiện một dòng');
  await shot('390-sang-trung');
  await click('[data-action=card-use]'); await sleep(200);
  check(await evalJs(`N3Albums.activeIds(${cur}).join() === 'm1:位置:いち' && document.getElementById('cardK').value === ''`), 'Bấm dùng từ có sẵn: vào album, form trống lại');

  const fill = async o => { for (const [k, v] of Object.entries(o)) await typeInto('#card' + k, v); await sleep(120); };
  await fill({ K: '転勤<b>', R: 'てんきん', M: '<img src=x onerror="window.__xss=1">chuyển công tác', Ex: '来月<i>転勤</i>する。', ExVi: 'Tháng sau.' });
  check(await evalJs("!!document.querySelector('#cardPreview .flash') && !document.querySelector('#cardPreview img, #cardPreview b.x')"), 'Có thẻ xem trước');
  await click('#cardPreview .flash'); await sleep(100);
  check(await evalJs("document.querySelector('#cardPreview .flash').classList.contains('is-flipped')"), 'Lật được thẻ xem trước');
  await evalJs('N3App.render()'); await sleep(150);
  check(await evalJs("document.getElementById('cardR').value === 'てんきん'"), 'Trang vẽ lại: chữ đang gõ còn nguyên');
  await click('[data-more="1"]'); await sleep(250);
  const cid = await evalJs('(N3Cards.list(N3Store.bundle.cards)[0] || {}).id');
  check(/^my_/.test(cid) && await evalJs(`N3Albums.has(${cur}, '${cid}') && document.getElementById('cardK').value === '' && document.activeElement.id === 'cardK'`), 'Lưu, viết tiếp: thẻ vào album, form trống, con trỏ về ô Từ');
  check(await evalJs(`!N3Store.bundle.srs['${cid}'] && !window.__xss && !document.querySelector('#app img[src=x]')`), 'Thẻ mới chưa vào lịch ôn; chữ HTML không chạy');
  check(await evalJs("/転勤<b>/.test(document.getElementById('albumIn').innerText)"), 'Danh sách trong album có thẻ vừa viết');

  // ---- 3) Kho N3 vẫn chọn được
  await click('[data-action=album-mode][data-mode=kho]'); await sleep(200);
  check(await evalJs("!!document.getElementById('albumQuery') && document.querySelectorAll('#albumMatches .album-pick').length > 10"), 'Chuyển sang chọn từ kho N3');
  await shot('390-sang-kho');
  await typeInto('#albumQuery', '転勤'); await sleep(150);
  check(await evalJs("/Thẻ của tôi/.test(document.getElementById('albumMatches').innerText)"), 'Tìm trong kho ra cả thẻ tự viết, có nhãn riêng');

  // ---- 4) Ôn album: thẻ tự viết đi qua SRS
  await click('[data-action=album-setup-done]'); await sleep(200);
  check(await evalJs("document.querySelectorAll('.album-chip').length === 4 && /2 từ trong album/.test(document.getElementById('app').innerText)"), 'Về ôn tập: có chip "Thẻ của tôi", album đếm 2 từ');
  for (let i = 0; i < 2; i++) { await click('[data-action=review][data-remember="1"]'); await sleep(200); }
  check(await evalJs(`!!N3Store.bundle.srs['${cid}'] && N3Store.bundle.srs['${cid}'].i === 1`), 'Chấm thẻ tự viết: vào lịch ôn');
  await click('[data-action=album-cram]'); await sleep(200);
  check(await inApp('/ôn gấp/') && !(await inApp('/Mondai 0/')), 'Ôn gấp chạy được, không ghi "Mondai 0"');
  await click('[data-action=cram-exit]'); await sleep(150);

  // ---- 5) Bộ "Thẻ của tôi": link từ widget, sửa, trùng, xoá
  await evalJs("location.hash = '#/flash/viet'"); await sleep(350);
  check(await evalJs("N3App.page === 'flash' && document.activeElement && !!document.getElementById('cardK') && !document.querySelector('[data-action=album-mode]')"), 'Link #/flash/viet mở thẳng form ở "Thẻ của tôi"');
  await fill({ K: '転勤<b>', R: 'てんきん' });
  check(await evalJs("/đã viết thẻ này/i.test(document.getElementById('cardSame').innerText)"), 'Trùng thẻ đã viết: báo và cho mở thẻ cũ');
  await click('#cardSame [data-action=card-edit]'); await sleep(200);
  check(await evalJs("/chuyển công tác/.test(document.getElementById('cardM').value) && document.getElementById('cardExVi').value === 'Tháng sau.'"), 'Mở thẻ cũ: form điền đủ');
  const due = await evalJs(`N3Store.bundle.srs['${cid}'].d`);
  await fill({ K: '転勤', M: 'chuyển công tác', Ex: '来月転勤する。' });
  await evalJs("document.querySelector('[data-form=card]').requestSubmit()"); await sleep(250);
  check(await evalJs(`N3Cards.count(N3Store.bundle.cards) === 1 && N3Store.bundle.cards['${cid}'].k === '転勤' && N3Store.bundle.srs['${cid}'].d === ${due}`), 'Sửa thẻ: không tạo thẻ mới, giữ lịch ôn');
  await fill({ K: '残業', M: 'làm thêm giờ' });
  check(await fresh(`const keep = { p: null }; localStorage.setItem('n3mondai-local', JSON.stringify({ tester: true, cardDraft: { k: '残業', m: 'làm thêm giờ' } })); ${SETUP}`), 'Tải lại trang');
  await evalJs('N3Cloud.simulate()'); await sleep(300);
  await evalJs("location.hash = '#/flash/viet'"); await sleep(350);
  check(await evalJs("document.getElementById('cardK').value === '残業' && document.getElementById('cardM').value === 'làm thêm giờ'"), 'Thoát giữa chừng: bản nháp còn nguyên');
  await click('[data-form=card] .btn.primary'); await sleep(250);
  check(await evalJs("!document.getElementById('cardK') && !!document.getElementById('flashCard') && N3Store.local.flashAlbum === 'mine'"), 'Lưu thẻ: về màn ôn của bộ "Thẻ của tôi"');
  check(await evalJs("!N3Store.local.cardDraft"), 'Lưu xong thì bỏ bản nháp');
  await shot('390-sang-on');

  // ---- 6) Từ điển
  await go('dict'); await click('[data-action=dict-filter][data-mode="6"]'); await sleep(200);
  check(await evalJs("document.querySelectorAll('#matches .entry').length === 1 && /残業/.test(document.getElementById('matches').innerText)"), 'Từ điển: mục "Từ mới thêm" có thẻ vừa viết');
  check(await evalJs("!document.querySelector('#matches .entry h2 rt')"), 'Từ điển: thẻ không ghi cách đọc thì không lặp chữ Hán làm furigana');
  await shot('390-sang-tudien');
  await click('[data-action=dict-filter][data-mode="0"]'); await sleep(150);
  await typeInto('#query', '猫舌'); await sleep(150);
  await click('[data-action=card-from-dict]'); await sleep(300);
  check(await evalJs("N3App.page === 'flash' && document.getElementById('cardK').value === '猫舌'"), 'Tra không ra: bấm viết thẻ, từ điền sẵn');
  await click('[data-action=album-setup-done]'); await sleep(150); await click('[data-action=album-setup]'); await sleep(200);
  const did = await evalJs('N3Cards.list(N3Store.bundle.cards)[0].id');
  await evalJs(`N3Store.bundle.srs['${did}'] = N3SRS.newCard(1); 'ok'`);
  await click(`[data-action=card-del][data-id="${did}"]`); await sleep(120);
  check(await evalJs("N3Cards.count(N3Store.bundle.cards) === 1 && !!document.querySelector('[data-action=card-del-yes]')"), 'Xoá: hỏi lại trước');
  await click('[data-action=card-del-yes]'); await sleep(200);
  check(await evalJs(`N3Cards.count(N3Store.bundle.cards) === 0 && !N3Store.bundle.srs['${did}']`), 'Xoá thẻ: mất cả lịch ôn');

  // ---- 7) Giao diện: màn tối, máy tính, iPhone SE
  for (const [w, h, mob, dark, tag] of [[1366, 768, false, false, '1366-sang'], [390, 844, true, true, '390-toi'], [320, 568, true, false, '320-sang']]) {
    await viewport(w, h, mob); await setDark(dark);
    await fill({ K: '残業', R: 'ざんぎょう', M: 'làm thêm giờ', Ex: '毎日残業で疲れた。' }); await sleep(150);
    await shot(tag);
    check(await noOverflow(), `[${tag}] không tràn ngang`);
  }

  console.log('--- LOGS ---');
  const errs = logs.filter(l => !/Tracking Prevention|favicon|gstatic\.com\/firebasejs|ERR_INTERNET_DISCONNECTED|Không tải được/.test(l));
  console.log(errs.join('\n') || '(không có lỗi)');
  if (errs.length) failures.push('Có lỗi trong console');
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTẤT CẢ ĐẠT');
  ws.close(); proc.kill();
  setTimeout(() => process.exit(failures.length ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(1); });
