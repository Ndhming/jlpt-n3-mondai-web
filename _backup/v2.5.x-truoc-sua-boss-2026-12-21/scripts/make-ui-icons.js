#!/usr/bin/env node
'use strict';
/**
 * Chuyển ảnh PNG vẽ tay (thư mục Drive "Chung") thành icon WebP nền trong suốt cho giao diện.
 * Máy không có sharp / python / ImageMagick nên mượn Edge headless (CDP + canvas) giống e2e.
 *
 * Cách dùng: node scripts/make-ui-icons.js            (tạo tất cả)
 *            node scripts/make-ui-icons.js lock trophy (chỉ tạo vài icon)
 *
 * Mỗi ảnh: xoá nền trắng nối từ mép ảnh (flood-fill) → cắt sát hình → co vừa khung vuông SIZE px → WebP.
 * Ảnh gốc trong tai-nguyen/ chỉ đọc, không sửa.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'tai-nguyen', 'ai-gen-onepiece', 'Item', 'Chung');
const DST = path.join(ROOT, 'public', 'img');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9341;
const SIZE = 192;
const MAX_BYTES = 15 * 1024;

// nguồn (Chung/IMG_xxxx.PNG) → đích (public/img/…) [, tuỳ chọn]
// allWhite: xoá cả vùng trắng bị viền khép kín bao quanh (vd cây non nằm trong vòng tròn)
const MAP = [
  ['IMG_2985', 'ui/lock'], ['IMG_2984', 'ui/trophy'], ['IMG_2983', 'ui/puzzle'], ['IMG_2978', 'ui/bookmark'],
  ['IMG_2980', 'ui/book-open'], ['IMG_2982', 'ui/quill'], ['IMG_2981', 'ui/dice'], ['IMG_2976', 'ui/seaking'],
  ['IMG_2987', 'vfx/heart-full'], ['IMG_2988', 'vfx/heart-broken'], ['IMG_3153', 'ui/ace-flame'], ['IMG_2989', 'ui/alliance'],
  ['IMG_2991', 'ui/calendar'], ['IMG_2979', 'ui/books'], ['IMG_2913', 'ui/sprout', { allWhite: true }], ['IMG_2990', 'ui/chart'],
  ['IMG_2993', 'ui/admin'], ['IMG_2986', 'ui/torii']
];

// Chạy trong trang: nhận data URL PNG, trả data URL WebP
const PAGE_FN = `async (src, size, quality, allWhite) => {
  const img = new Image(); img.src = src; await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H), p = d.data;
  // Nền = điểm sáng, gần như không màu, nối liền với mép ảnh
  const isBg = i => { const r = p[i], g = p[i + 1], b = p[i + 2]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx >= 232 && mx - mn <= 26; };
  const seen = new Uint8Array(W * H), stack = [];
  for (let i = 0; i < W; i++) stack.push(i, (H - 1) * W + i);
  for (let j = 0; j < H; j++) stack.push(j * W, j * W + W - 1);
  if (allWhite) for (let k = 0; k < W * H; k++) if (isBg(k * 4)) stack.push(k);
  while (stack.length) {
    const k = stack.pop(); if (seen[k]) continue;
    if (!isBg(k * 4)) continue;
    seen[k] = 1; p[k * 4 + 3] = 0;
    const cx = k % W, cy = (k / W) | 0;
    if (cx > 0) stack.push(k - 1); if (cx < W - 1) stack.push(k + 1);
    if (cy > 0) stack.push(k - W); if (cy < H - 1) stack.push(k + W);
  }
  // Viền mềm: điểm sáng sát nền → trong suốt một phần theo độ sáng
  for (let k = 0; k < W * H; k++) {
    if (seen[k]) continue;
    const cx = k % W, cy = (k / W) | 0;
    const nearBg = (cx > 0 && seen[k - 1]) || (cx < W - 1 && seen[k + 1]) || (cy > 0 && seen[k - W]) || (cy < H - 1 && seen[k + W]);
    if (!nearBg) continue;
    const i = k * 4, mx = Math.max(p[i], p[i + 1], p[i + 2]);
    if (mx > 200) p[i + 3] = Math.round(255 * Math.min(1, (255 - mx) / 55 + 0.25));
  }
  x.putImageData(d, 0, 0);
  // Khung bao phần có hình (bỏ qua điểm gần trong suốt)
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (p[(y * W + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, pad = Math.round(Math.max(bw, bh) * 0.03);
  // Co nhỏ từng nấc 1/2 cho nét mịn
  let cur = c, sx = x0, sy = y0, sw = bw, sh = bh;
  const target = size - 8, scale = target / Math.max(bw + pad * 2, bh + pad * 2);
  const finalMax = Math.max(bw, bh) * scale;
  while (Math.max(sw, sh) / 2 >= finalMax) {
    const n = document.createElement('canvas'); n.width = Math.ceil(sw / 2); n.height = Math.ceil(sh / 2);
    const nx = n.getContext('2d'); nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, sx, sy, sw, sh, 0, 0, n.width, n.height);
    cur = n; sx = 0; sy = 0; sw = n.width; sh = n.height;
  }
  const out = document.createElement('canvas'); out.width = size; out.height = size;
  const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
  const dw = Math.round(bw * scale), dh = Math.round(bh * scale);
  o.drawImage(cur, sx, sy, sw, sh, Math.round((size - dw) / 2), Math.round((size - dh) / 2), dw, dh);
  return { url: out.toDataURL('image/webp', quality), box: [bw, bh] };
}`;

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const only = process.argv.slice(2);
  const jobs = MAP.filter(([, dst]) => !only.length || only.includes(dst.split('/')[1]));
  const profile = path.join(os.tmpdir(), 'n3-icons-' + Date.now());
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 40 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

  let failed = 0;
  try {
    for (const [src, dst, opt = {}] of jobs) {
      const file = path.join(SRC, src + '.PNG');
      if (!fs.existsSync(file)) { console.log('THIẾU nguồn', file); failed++; continue; }
      const dataUrl = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
      let bytes = 0, q = 0.86, res;
      for (; q >= 0.5; q -= 0.08) {
        res = await send('Runtime.evaluate', { expression: `(${PAGE_FN})(${JSON.stringify(dataUrl)}, ${SIZE}, ${q}, ${!!opt.allWhite})`, awaitPromise: true, returnByValue: true });
        if (res.result.exceptionDetails) throw new Error(src + ': ' + JSON.stringify(res.result.exceptionDetails).slice(0, 300));
        bytes = Buffer.from(res.result.result.value.url.split(',')[1], 'base64').length;
        if (bytes <= MAX_BYTES) break;
      }
      const buf = Buffer.from(res.result.result.value.url.split(',')[1], 'base64');
      const out = path.join(DST, dst + '.webp');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, buf);
      console.log(`${src} → img/${dst}.webp  ${(buf.length / 1024).toFixed(1)} KB  q=${q.toFixed(2)}  khung ${res.result.result.value.box.join('×')}`);
    }
  } finally {
    ws.close(); proc.kill();
  }
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
