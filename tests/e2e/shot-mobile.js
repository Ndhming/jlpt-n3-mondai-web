// Chụp phóng to (×2) phần câu hỏi + phương án trên điện thoại (390px) để soát furigana / cỡ chữ.
// Chạy: node tests/e2e/shot-mobile.js http://localhost:3123/ <thư mục ảnh> [id đề] [số câu trả lời trước]
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9336;
const BASE = process.argv[2] || 'http://localhost:3123/';
const OUT = process.argv[3] || require('os').tmpdir();
const SETS = (process.argv[4] || 'm1-de01,m3-de01,m5-de01').split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = path.join(OUT, 'n3-shot-profile-' + Date.now());
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.result.value;
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: BASE });
  for (let i = 0; i < 60 && !(await evalJs('!!(window.N3App && N3App.db)')); i++) await sleep(250);
  await evalJs(`document.getElementById('resumeDialog').open && document.getElementById('resumeDialog').close()`);
  for (const set of SETS) {
    await evalJs(`N3App.handlers.set({dataset:{id:'${set}'}})`);
    await sleep(1500);
    // trả lời đúng để hiện cả furigana của từ được hỏi + phần giải thích
    await evalJs(`(() => { const s = N3App.session, q = s.questions[s.index]; N3App.recordAnswer(q.answer); window.scrollTo(0, 0); })()`);
    await sleep(1200);
    const box = await evalJs(`(() => { const r = document.querySelector('.quiz-panel').getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: Math.min(r.height, 1200) }; })()`);
    const metrics = await evalJs(`(() => {
      const p = document.getElementById('quizPrompt'), rt = p.querySelector('rt'), rb = rt && rt.parentElement;
      const g = el => el.getBoundingClientRect();
      const base = rb && (() => { const r = document.createRange(); r.selectNodeContents(rb.firstChild); return r.getBoundingClientRect(); })();
      return { prompt: getComputedStyle(p).fontSize, answer: getComputedStyle(document.querySelector('.answer .jp')).fontSize,
        rt: rt && getComputedStyle(rt).fontSize, gap: rt && base ? Math.round(base.top - g(rt).bottom) : null };
    })()`);
    console.log(set, JSON.stringify(metrics));
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 }, captureBeyondViewport: true });
    const f = path.join(OUT, `n3-mobile-${set}.png`);
    fs.writeFileSync(f, Buffer.from(shot.result.data, 'base64'));
    console.log('SHOT', f);
  }
  ws.close(); proc.kill();
  setTimeout(() => process.exit(0), 300);
})().catch(e => { console.error(e); process.exit(1); });
