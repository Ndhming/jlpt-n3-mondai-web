/**
 * Tiện ích dùng chung cho các bài test E2E (Edge headless qua Chrome DevTools Protocol).
 * Tách phần khởi tạo trình duyệt / WebSocket / evalJs / chụp ảnh khỏi smoke.js, viet.js, v2.js, kanji.js.
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openEdge(opts = {}) {
  const port = opts.port || 9335;
  const outDir = opts.outDir || process.env.E2E_OUT || os.tmpdir();
  const profile = path.join(outDir, (opts.profilePrefix || 'n3-e2e-profile-') + Date.now());
  const size = opts.size || '390,844';
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${size}`, 'about:blank'], { stdio: 'ignore' });

  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(250); }
  }
  const page = targets && targets.find(t => t.type === 'page');
  if (!page) { try { proc.kill(); } catch {} throw new Error('Không kết nối được Edge headless trên cổng ' + port); }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));

  let id = 0;
  const pending = new Map();
  const logs = [];
  let fetchHandler = opts.onFetch || null;

  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Fetch.requestPaused') {
      const rid = msg.params.requestId;
      if (fetchHandler && fetchHandler(msg.params)) {
        ws.send(JSON.stringify({ id: ++id, method: 'Fetch.failRequest', params: { requestId: rid, errorReason: 'InternetDisconnected' } }));
      } else {
        ws.send(JSON.stringify({ id: ++id, method: 'Fetch.continueRequest', params: { requestId: rid } }));
      }
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      logs.push('EXCEPTION: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text).split('\n').slice(0, 3).join(' | '));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      logs.push(msg.params.type.toUpperCase() + ': ' + msg.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      logs.push('LOG: ' + msg.params.entry.text.slice(0, 200) + ' ' + (msg.params.entry.url || ''));
    }
  });

  const send = (method, params = {}) => new Promise(r => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evalJs = async expr => {
    const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.result.exceptionDetails) return 'EVAL ERROR: ' + (res.result.exceptionDetails.exception?.description || res.result.exceptionDetails.text);
    return res.result.result.value;
  };
  const shot = async (name, prefix = 'n3-e2e-') => {
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const f = path.join(outDir, prefix + name + '.png');
    fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', f);
    return f;
  };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);
  const ready = async (extra = 'true') => {
    for (let i = 0; i < 60; i++) {
      if (await evalJs(`!!(window.N3App && N3App.db && (${extra}))`)) return true;
      await sleep(250);
    }
    return false;
  };
  const close = () => {
    try { ws.close(); } catch {}
    try { proc.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  };

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');

  return {
    proc, ws, logs, outDir,
    send, evalJs, shot, click, ready, close,
    setFetchHandler(fn) { fetchHandler = fn; }
  };
}

module.exports = { EDGE, sleep, openEdge };
