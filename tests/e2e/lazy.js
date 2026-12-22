// Lần mở đầu không tải ảnh của màn phụ (Đấu Boss, Băng Hải Tặc, vườn) và không tải dữ liệu đề 2 lần;
// mở màn đó rồi thì ảnh được lưu để xem khi mất mạng. Tự mở máy chủ riêng để đếm yêu cầu của cả trang lẫn service worker.
// Chạy: node tests/e2e/lazy.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { openEdge, sleep } = require('./lib/cdp');

const PUB = path.join(__dirname, '..', '..', 'public');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const LATE = /^\/img\/(boss|npc|crew-pose|items|garden)\//;
const failures = [];
const check = (ok, label, detail) => {
  console.log((ok ? 'OK   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 300)));
  if (!ok) failures.push(label);
};

(async () => {
  let sent = [], offline = false;   // sent: [đường dẫn, byte] các lần gửi trọn file (không tính 304)
  const server = http.createServer((req, res) => {
    if (offline) { req.socket.destroy(); return; }
    const url = decodeURIComponent(req.url.split('?')[0]), file = path.join(PUB, url === '/' ? 'index.html' : url);
    if (!file.startsWith(PUB) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    const st = fs.statSync(file), ETag = `"${st.size}-${+st.mtime}"`;
    if (req.headers['if-none-match'] === ETag) { res.writeHead(304, { ETag }); res.end(); return; }
    sent.push([url, st.size]);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream', ETag, 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const ed = await openEdge({ port: 9362, size: '390,844', profilePrefix: 'n3-lazy-' });
  const quiet = async () => { let n = -1; while (n !== sent.length) { n = sent.length; await sleep(1500); } };
  const cached = re => ed.evalJs(`caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('n3-app-')).map(k => caches.open(k).then(c => c.keys())))).then(a => a.flat().map(r => new URL(r.url).pathname).filter(p => ${re}.test(p)))`);
  try {
    await ed.send('Page.navigate', { url: base });
    check(await ed.ready(), 'Tải xong trang web');
    await quiet();
    const late = sent.filter(([u]) => LATE.test(u)).map(([u]) => u);
    check(!late.length, 'Lần mở đầu không tải ảnh Đấu Boss / Băng Hải Tặc / vườn', late.length + ' ảnh: ' + late.slice(0, 5));
    const data = sent.filter(([u]) => u.startsWith('/data/')).map(([u]) => u), twice = data.filter((u, i) => data.indexOf(u) !== i);
    check(!twice.length, 'Mỗi file dữ liệu đề chỉ tải 1 lần', twice);
    check((await cached('/^\\/data\\//')).length >= 8, 'Dữ liệu đề vẫn được lưu để học khi mất mạng', await cached('/^\\/data\\//'));
    const kb = l => Math.round(l.reduce((a, [, b]) => a + b, 0) / 1024);
    console.log(`     Tổng lần mở đầu, không tính font: ${kb(sent.filter(([u]) => !u.startsWith('/fonts/')))} KB (chưa nén)`);

    await ed.evalJs(`(() => { const b = N3Store.bundle; N3Progress.setOnboarded(b, true); N3Progress.setProfileName(b, 'Thử'); N3Progress.addDaily(b, N3Store.dev, '2026-12-17', 'exp', 1500);
      b.game.crew.npcClaimed = true; N3Store.changed(); N3Cloud.simulate(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); })()`);
    sent = [];
    await ed.evalJs(`N3App.navigate('crew')`); await quiet();
    check(sent.some(([u]) => u.startsWith('/img/crew-pose/')), 'Mở Băng Hải Tặc mới tải ảnh Băng Hải Tặc', sent.map(x => x[0]));
    await ed.evalJs(`N3App.navigate('garden')`); await quiet();
    check(sent.some(([u]) => u.startsWith('/img/garden/')), 'Mở vườn mới tải ảnh vườn', sent.map(x => x[0]));
    check((await cached('/crew-pose|garden/')).length >= 2, 'Ảnh đã xem được lưu lại', await cached('/crew-pose|garden/'));

    offline = true; server.closeAllConnections();
    await ed.send('Page.reload'); await sleep(500);
    check(await ed.ready(), 'Mất mạng: web vẫn mở được');
    check(await ed.evalJs(`N3App.db.questions.size > 1000 && Object.keys(N3App.db.furigana).length > 0`), 'Mất mạng: đủ câu hỏi và furigana');
    const broken = await ed.evalJs(`(async () => { N3App.navigate('crew'); await new Promise(r => setTimeout(r, 1200)); const i = document.querySelector('.crew-slot-av img'); return i ? i.naturalWidth + ' ' + i.getAttribute('src') : 'không có ảnh'; })()`);
    check(/^[1-9]\d* img\/crew-pose/.test(broken), 'Mất mạng: ảnh đã xem vẫn hiện', broken);
  } finally { await Promise.race([ed.send('Browser.close'), sleep(1500)]); ed.close(); server.close(); }
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTất cả đạt');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
