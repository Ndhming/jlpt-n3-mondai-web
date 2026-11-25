// Chụp phần câu hỏi + giải thích (sau khi trả lời câu 1) và mặt sau flashcard để soát furigana / cỡ chữ.
// Chạy: node tests/e2e/shot-mobile.js http://localhost:3123/ <thư mục ảnh> [id đề, cách nhau dấu phẩy] [--size=390x844] [--dark] [--flash]
//   --size: rộng×cao (≤600px rộng = điện thoại, chụp @2x; rộng hơn = máy tính @1x). Mặc định 390x844.
//   --dark: giao diện tối. --flash: chụp thêm mặt sau flashcard (từ của câu 1 đề đầu tiên).
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9336;
const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v == null ? true : v]; }));
const pos = args.filter(a => !a.startsWith('--'));
const BASE = pos[0] || 'http://localhost:3123/';
const OUT = pos[1] || require('os').tmpdir();
const SETS = (pos[2] || 'm1-de01,m3-de01,m5-de01').split(',');
const [W, H] = String(flags.size || '390x844').split('x').map(Number);
const MOBILE = W <= 600;
const TAG = `${MOBILE ? 'mobile' : 'desktop'}-${W}-${flags.dark ? 'toi' : 'sang'}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = path.join(OUT, 'n3-shot-profile-' + Date.now());
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.result.value;
  const shoot = async (selector, name) => {
    // thanh trên cùng (sticky) đè lên ảnh chụp dài → đưa về vị trí thường khi chụp
    await evalJs(`document.querySelectorAll('header, .topbar').forEach(e => { e.style.position = 'static'; })`);
    const box = await evalJs(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: Math.min(r.height, 1600) }; })()`);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 }, captureBeyondViewport: true });
    const f = path.join(OUT, `n3-${TAG}-${name}.png`);
    fs.writeFileSync(f, Buffer.from(shot.result.data, 'base64'));
    console.log('SHOT', f);
  };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: MOBILE ? 2 : 1, mobile: MOBILE });
  await send('Page.navigate', { url: BASE });
  for (let i = 0; i < 60 && !(await evalJs('!!(window.N3App && N3App.db)')); i++) await sleep(250);
  await evalJs(`document.getElementById('resumeDialog').open && document.getElementById('resumeDialog').close()`);
  if (flags.dark) { await evalJs(`document.getElementById('theme').click()`); await sleep(800); }
  for (const set of SETS) {
    await evalJs(`N3App.handlers.set({dataset:{id:'${set}'}})`);
    await sleep(1500);
    // trả lời đúng để hiện cả furigana của từ được hỏi + phần giải thích
    await evalJs(`(() => { const s = N3App.session, q = s.questions[s.index]; N3App.recordAnswer(q.answer); window.scrollTo(0, 0); })()`);
    await sleep(1200);
    const metrics = await evalJs(`(() => {
      const p = document.getElementById('quizPrompt'), rt = p.querySelector('rt'), head = document.querySelector('.explain .head');
      const overflow = document.documentElement.scrollWidth > innerWidth;
      return { prompt: getComputedStyle(p).fontSize, head: head && getComputedStyle(head).fontSize, rt: rt && getComputedStyle(rt).fontSize,
        headHTML: head && head.innerHTML, ans: (document.querySelector('.feedback p strong + .jp') || {}).innerHTML, cuonNgang: overflow };
    })()`);
    console.log(set, JSON.stringify(metrics));
    await shoot('.quiz-panel', set);
    if (flags.flash && set === SETS[0]) {
      await evalJs(`(() => { const b = document.querySelector('.feedback [data-action=add]'); b && b.click(); })()`); await sleep(300);
    }
  }
  if (flags.flash) {
    await evalJs(`N3App.navigate('flash')`); await sleep(1000);
    await evalJs(`document.getElementById('flashCard').click()`); await sleep(800);
    console.log('FLASH', await evalJs(`document.querySelector('#flashCard .head') && document.querySelector('#flashCard .head').innerHTML`));
    await shoot('#flashCard', 'flash-sau');
  }
  ws.close(); proc.kill();
  setTimeout(() => process.exit(0), 300);
})().catch(e => { console.error(e); process.exit(1); });
