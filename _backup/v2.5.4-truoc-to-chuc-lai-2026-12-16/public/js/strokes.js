/**
 * Nét viết Kanji (dữ liệu KanjiVG, CC BY-SA 3.0).
 * - Tab "👀 Xem nét": vẽ lại từng nét có hoạt ảnh (như bản cũ).
 * - Tab "✍️ Tự viết" (bản 1.7): người học tự viết vào khung, chấm từng nét bằng N3StrokeMatch.
 * Chỉ lấy dữ liệu đường nét (thuộc tính d) từ file SVG, không chèn nguyên SVG lạ vào trang.
 * window.N3Strokes.open(word, { tab: 'view' | 'write' })
 */
(function (root) {
  'use strict';

  const BASE = 'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@r20250816/kanji/';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const STROKE_MS = 550;
  const BOX = 109;
  const HINTS = [['mau', 'Mẫu mờ'], ['net', 'Gợi ý nét'], ['khong', 'Không gợi ý']];
  const REASON = {
    'vi-tri': 'Sai vị trí hoặc chưa đúng thứ tự nét',
    huong: 'Sai hướng viết',
    'hinh-dang': 'Hình dạng nét chưa đúng',
    'qua-ngan': 'Nét quá ngắn'
  };
  const cache = new Map();
  let playToken = 0;
  let lastItems = [];

  /** Trạng thái hộp thoại: các chữ của từ đang mở + tiến độ tự viết của từng chữ */
  const st = { word: '', tab: 'view', items: [], cur: 0, loadToken: 0 };
  let drawing = null;        // nét đang vẽ: { id, pts: [{x,y} px], rect }
  let busyUntil = 0;         // vừa vẽ xong → chặn click nền đóng hộp thoại

  const isKanji = ch => /[㐀-䶿一-鿿豈-﫿々]/.test(ch);
  const $ = id => document.getElementById(id);
  const SM = () => root.N3StrokeMatch;
  const App = () => root.N3App;
  const Store = () => root.N3Store;

  function fetchStrokes(ch) {
    if (!cache.has(ch)) {
      const code = ch.codePointAt(0).toString(16).padStart(5, '0');
      const p = fetch(BASE + code + '.svg').then(res => {
        if (!res.ok) throw new Error('không có dữ liệu');
        return res.text();
      }).then(text => {
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        const paths = Array.from(doc.querySelectorAll('path[id*="-s"]')).map(p => p.getAttribute('d')).filter(Boolean);
        const nums = Array.from(doc.querySelectorAll('text')).map(t => {
          const m = /matrix\(1 0 0 1 ([\d.]+) ([\d.]+)\)/.exec(t.getAttribute('transform') || '');
          return m ? { x: +m[1], y: +m[2], n: t.textContent } : null;
        }).filter(Boolean);
        if (!paths.length) throw new Error('không có dữ liệu');
        return { paths, nums };
      });
      p.catch(() => cache.delete(ch));
      cache.set(ch, p);
    }
    return cache.get(ch);
  }

  function el(name, attrs) {
    const node = document.createElementNS(SVG_NS, name);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }

  // ===========================================================================
  // Tab "Xem nét"
  // ===========================================================================
  function buildSvg(data) {
    const svg = el('svg', { viewBox: '0 0 109 109', class: 'stroke-svg', role: 'img' });
    svg.appendChild(el('path', { d: 'M54.5 4v101M4 54.5h101', class: 'stroke-guide' }));
    data.paths.forEach(d => svg.appendChild(el('path', { d, class: 'stroke-ghost' })));
    const live = data.paths.map(d => {
      const p = el('path', { d, class: 'stroke-live' });
      svg.appendChild(p);
      return p;
    });
    const nums = data.nums.map(({ x, y, n }) => {
      const t = el('text', { x, y, class: 'stroke-num' });
      t.textContent = n;
      svg.appendChild(t);
      return t;
    });
    return { svg, live, nums };
  }

  async function animate(items, token) {
    for (const { live, nums } of items) {
      live.forEach(p => {
        const len = p.getTotalLength();
        p.style.transition = 'none';
        p.style.strokeDasharray = len;
        p.style.strokeDashoffset = len;
      });
      nums.forEach(t => t.classList.remove('is-on'));
    }
    const reduce = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { live, nums } of items) {
      for (let i = 0; i < live.length; i++) {
        if (token !== playToken) return;
        const p = live[i];
        p.getBoundingClientRect();
        p.style.transition = reduce ? 'none' : `stroke-dashoffset ${STROKE_MS}ms ease-in-out`;
        p.style.strokeDashoffset = 0;
        if (nums[i]) nums[i].classList.add('is-on');
        if (!reduce) await new Promise(r => setTimeout(r, STROKE_MS + 80));
      }
    }
  }

  function renderView() {
    const box = $('strokeCanvas');
    box.textContent = '';
    lastItems = [];
    st.items.forEach(({ ch, data }) => {
      const cell = document.createElement('figure');
      cell.className = 'stroke-cell';
      const cap = document.createElement('figcaption');
      if (data) {
        const item = buildSvg(data);
        item.svg.setAttribute('aria-label', `Nét viết chữ ${ch}, ${data.paths.length} nét`);
        cell.appendChild(item.svg);
        lastItems.push(item);
        cap.textContent = `${ch} · ${data.paths.length} nét`;
      } else {
        const miss = document.createElement('div');
        miss.className = 'stroke-missing';
        miss.textContent = ch;
        cell.appendChild(miss);
        cap.textContent = 'Không có dữ liệu (cần mạng)';
      }
      cell.appendChild(cap);
      box.appendChild(cell);
    });
  }

  function replay() { animate(lastItems, ++playToken); }

  // ===========================================================================
  // Tab "Tự viết"
  // ===========================================================================
  const hintLevel = () => {
    const h = Store() && Store().bundle && Store().bundle.settings.writeHint;
    return HINTS.some(([k]) => k === h) ? h : 'mau';
  };
  const item = () => st.items[st.cur];

  /** Chuẩn bị dữ liệu chấm cho 1 chữ (lấy mẫu nét 1 lần) */
  function prepare(it) {
    if (!it.data || it.refs) return;
    it.refs = it.data.paths.map(d => SM().pathToPoints(d));
    resetChar(it);
  }
  function resetChar(it) { it.done = 0; it.mistakes = 0; it.fails = 0; it.finished = false; }

  function escText(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderWrite() {
    const panel = $('strokeWrite');
    const it = item();
    if (!it) { panel.innerHTML = '<p class="muted small center">Từ này không có chữ Kanji.</p>'; return; }
    const many = st.items.length > 1;
    const nav = many ? `<div class="write-nav">
        <button class="mode-icon" data-wact="prev" aria-label="Chữ trước" ${st.cur === 0 ? 'disabled' : ''}>‹</button>
        <span>Chữ ${st.cur + 1}/${st.items.length} · <b class="jp" lang="ja">${escText(it.ch)}</b></span>
        <button class="mode-icon" data-wact="next" aria-label="Chữ sau" ${st.cur === st.items.length - 1 ? 'disabled' : ''}>›</button></div>` : '';
    if (!it.data) {
      panel.innerHTML = `${nav}<div class="write-missing"><span class="jp" lang="ja">${escText(it.ch)}</span>
        <p>Chưa tải được nét viết của chữ này. Máy đang mất mạng? Có mạng lại thì mở lại hộp thoại nhé.</p></div>`;
      return;
    }
    prepare(it);
    const hint = hintLevel();
    panel.innerHTML = `${nav}
      <div class="seg" role="radiogroup" aria-label="Mức gợi ý">${HINTS.map(([k, label]) =>
        `<button role="radio" data-wact="hint" data-hint="${k}" aria-checked="${k === hint}">${label}</button>`).join('')}</div>
      <div class="write-box" id="writeBox">
        <svg class="write-svg" viewBox="0 0 109 109" aria-hidden="true">
          <path class="write-grid" d="M54.5 0v109M0 54.5h109"/>
          <g id="writeGhost"></g><g id="writeInk"></g><g id="writeFx"></g>
        </svg>
        <canvas id="writePad" class="write-canvas" role="img"></canvas>
      </div>
      <p id="writeStatus" class="write-status" aria-live="polite"></p>
      <div class="row write-actions" id="writeActions">
        <button class="btn" data-wact="undo"><span class="wi" aria-hidden="true">↶</span> Hoàn tác</button>
        <button class="btn" data-wact="clear"><span class="wi" aria-hidden="true">🗑</span> Viết lại</button>
        <button class="btn ghost" data-wact="demo"><span class="wi" aria-hidden="true">▶</span> Xem mẫu</button>
      </div>
      <div id="writeDone" class="write-done" hidden></div>`;
    bindPad($('writePad'));
    sizePad();
    paint();
  }

  /** Vẽ lại phần SVG (mẫu mờ, nét đã đúng + số thứ tự) và dòng trạng thái theo trạng thái chữ hiện tại */
  function paint(message) {
    const it = item();
    if (!it || !it.refs || !$('writeGhost')) return;
    const total = it.refs.length;
    const hint = hintLevel();
    const ghost = $('writeGhost'), ink = $('writeInk');
    ghost.textContent = '';
    ink.textContent = '';
    it.data.paths.forEach((d, i) => {
      if (i < it.done) {
        ink.appendChild(el('path', { d, class: 'write-ink' }));
        const n = it.data.nums[i];
        if (n) { const t = el('text', { x: n.x, y: n.y, class: 'write-num' }); t.textContent = n.n; ink.appendChild(t); }
      } else if (hint === 'mau' || (hint === 'net' && i === it.done)) {
        ghost.appendChild(el('path', { d, class: i === it.done ? 'write-ghost next' : 'write-ghost' }));
      }
    });
    if (!it.finished && hint !== 'khong' && it.done < total) {
      const p = it.refs[it.done][0];
      ghost.appendChild(el('circle', { cx: p.x, cy: p.y, r: 3.2, class: 'write-start' }));
    }
    const pad = $('writePad');
    if (pad) pad.setAttribute('aria-label', `Khung viết chữ ${it.ch}. ${it.finished ? 'Đã viết xong' : `Nét ${it.done + 1} trên ${total}`}.`);
    const status = $('writeStatus');
    if (status) {
      status.className = 'write-status' + (message && message.bad ? ' bad' : '');
      status.textContent = message ? message.text
        : it.finished ? `Xong ${total}/${total} nét`
          : `Nét ${it.done + 1}/${total}${it.mistakes ? ` · ${it.mistakes} lỗi` : ''}`;
    }
    const actions = $('writeActions');
    if (actions) actions.hidden = !!it.finished;
    const done = $('writeDone');
    if (done) {
      done.hidden = !it.finished;
      if (it.finished) {
        const stars = SM().stars(it.mistakes);
        const next = st.cur < st.items.length - 1;
        done.innerHTML = `<p><span class="write-stars" role="img" aria-label="${stars} trên 3 sao">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></span>
          <strong>${it.mistakes ? `${it.mistakes} lỗi` : 'Không sai nét nào!'}</strong></p>
          <div class="row write-actions"><button class="btn" data-wact="undo"><span class="wi" aria-hidden="true">↶</span> Hoàn tác</button><button class="btn" data-wact="clear"><span class="wi" aria-hidden="true">🗑</span> Viết lại</button>
          ${next ? '<button class="btn primary" data-wact="next">Chữ tiếp <span class="wi" aria-hidden="true">→</span></button>' : '<button class="btn primary" data-wact="close">Xong</button>'}</div>`;
      }
    }
  }

  // ---------- Canvas ----------
  function sizePad() {
    const pad = $('writePad');
    if (!pad) return null;
    const rect = pad.getBoundingClientRect();
    if (!rect.width) return rect;
    const dpr = root.devicePixelRatio || 1;
    const w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr);
    if (pad.width !== w || pad.height !== h) { pad.width = w; pad.height = h; }
    return rect;
  }

  function clearPad() {
    const pad = $('writePad');
    if (pad) pad.getContext('2d').clearRect(0, 0, pad.width, pad.height);
  }

  function drawSegment(pad, pts, rect) {
    const ctx = pad.getContext('2d');
    const dpr = pad.width / rect.width;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = rect.width / BOX * 3.6;
    ctx.strokeStyle = getComputedStyle(pad).color;
    ctx.fillStyle = ctx.strokeStyle;
    const n = pts.length;
    if (n === 1) { ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath();
    if (n === 2) { ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); }
    else {
      // nối quadratic qua trung điểm → nét mượt
      const a = pts[n - 3], b = pts[n - 2], c = pts[n - 1];
      const m1 = n === 3 ? a : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      ctx.moveTo(m1.x, m1.y);
      ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2);
    }
    ctx.stroke();
  }

  function bindPad(pad) {
    const point = (ev, rect) => ({ x: ev.clientX - rect.left, y: ev.clientY - rect.top });
    pad.addEventListener('pointerdown', ev => {
      const it = item();
      if (!it || !it.refs || it.finished || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      ev.preventDefault();
      try { pad.setPointerCapture(ev.pointerId); } catch { /* không hỗ trợ */ }
      const rect = sizePad();
      clearPad();
      drawing = { id: ev.pointerId, pts: [point(ev, rect)], rect };
      drawSegment(pad, drawing.pts, rect);
    });
    pad.addEventListener('pointermove', ev => {
      if (!drawing || ev.pointerId !== drawing.id) return;
      ev.preventDefault();
      const list = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : [];
      (list.length ? list : [ev]).forEach(e => {
        const p = point(e, drawing.rect);
        const last = drawing.pts[drawing.pts.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 0.8) return;
        drawing.pts.push(p);
        drawSegment(pad, drawing.pts, drawing.rect);
      });
    });
    const end = ev => {
      if (!drawing || ev.pointerId !== drawing.id) return;
      const { pts, rect } = drawing;
      drawing = null;
      busyUntil = Date.now() + 400;
      if (ev.type === 'pointercancel') { clearPad(); return; }
      judge(pts.map(p => ({ x: p.x / rect.width * BOX, y: p.y / rect.height * BOX })));
    };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    // Safari cũ: chặn cuộn trang khi kéo trên khung (ngoài touch-action:none)
    pad.addEventListener('touchmove', ev => ev.preventDefault(), { passive: false });
    pad.addEventListener('touchstart', ev => ev.preventDefault(), { passive: false });
  }

  /** Chấm nét vừa vẽ (toạ độ 109×109) */
  function judge(user) {
    const it = item();
    if (!it || it.finished) return;
    const res = SM().matchInKanji(user, it.refs, it.done);
    clearPad();
    if (res.ok) {
      it.done += 1;
      it.fails = 0;
      if (it.done >= it.refs.length) { if (root.N3FX) root.N3FX.charDone(); return finishChar(it); }
      if (root.N3FX) root.N3FX.stroke(it.done);
      paint();
      return;
    }
    it.mistakes += 1;
    it.fails += 1;
    if (root.N3FX) root.N3FX.bad();
    showWrong(user);
    const settings = Store() && Store().bundle && Store().bundle.settings;
    if (settings && settings.vibrate && navigator.vibrate) navigator.vibrate(60);
    let text = `✕ ${REASON[res.reason] || 'Chưa đúng'} — thử lại nét ${it.done + 1}`;
    if (it.fails >= 3) { it.fails = 0; demoStroke(it.done); text = `Xem nét ${it.done + 1} viết thế nào rồi thử lại nhé`; }
    paint({ text, bad: true });
  }

  function showWrong(user) {
    const fx = $('writeFx');
    const box = $('writeBox');
    if (!fx) return;
    const line = el('polyline', { points: user.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), class: 'write-wrong' });
    fx.appendChild(line);
    setTimeout(() => line.remove(), 900);
    if (box) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
  }

  /** Chớp hoạt ảnh nét đúng (sau 3 lần sai cùng một nét) */
  function demoStroke(i) {
    const fx = $('writeFx');
    const it = item();
    if (!fx || !it) return;
    const p = el('path', { d: it.data.paths[i], class: 'write-demo' });
    fx.appendChild(p);
    const reduce = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && p.getTotalLength) {
      const len = p.getTotalLength();
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${STROKE_MS + 250}ms ease-in-out`;
      p.style.strokeDashoffset = 0;
    }
    setTimeout(() => p.remove(), 1900);
  }

  function finishChar(it) {
    it.finished = true;
    paint();
    const stars = SM().stars(it.mistakes);
    const app = App();
    if (Store() && Store().bundle && root.N3Progress) root.N3Progress.recordWriting(Store().bundle, it.ch, stars);
    if (app && app.addDaily) {
      app.addDaily('w', 1);
      if (app.changed) app.changed();
    }
    const msg = `Xong chữ ${it.ch}: ${it.mistakes} lỗi, ${stars} sao.`;
    if (app && app.announce) app.announce(msg);
    const next = $('writeDone') && $('writeDone').querySelector('.primary');
    if (next) next.focus({ preventScroll: true });
  }

  function writeAction(btn) {
    const act = btn.dataset.wact;
    const it = item();
    if (act === 'hint') {
      if (Store() && Store().bundle && root.N3Progress) {
        root.N3Progress.setSetting(Store().bundle, 'writeHint', btn.dataset.hint);
        Store().changed();
      }
      document.querySelectorAll('#strokeWrite [data-wact=hint]').forEach(b => b.setAttribute('aria-checked', String(b === btn)));
      paint();
    } else if (act === 'prev' || act === 'next') {
      const to = st.cur + (act === 'next' ? 1 : -1);
      if (to < 0 || to >= st.items.length) return;
      st.cur = to;
      renderWrite();
      const pad = $('writePad');
      if (pad) pad.focus({ preventScroll: true });
    } else if (act === 'undo' && it && it.refs) {
      if (it.done > 0) it.done -= 1;
      it.finished = false;
      it.fails = 0;
      clearPad();
      paint();
    } else if (act === 'clear' && it && it.refs) {
      resetChar(it);
      clearPad();
      paint();
    } else if (act === 'demo') {
      setTab('view');
      replay();
    } else if (act === 'close') {
      close();
    }
  }

  // ===========================================================================
  // Hộp thoại
  // ===========================================================================
  const dialog = () => $('strokeDialog');

  function setTab(tab) {
    st.tab = tab === 'write' ? 'write' : 'view';
    document.querySelectorAll('#strokeDialog [role=tab]').forEach(b => {
      const on = b.dataset.stab === st.tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $('strokeView').hidden = st.tab !== 'view';
    $('strokeWrite').hidden = st.tab !== 'write';
    if (st.tab === 'view') replay();
    else { ++playToken; renderWrite(); }
  }

  let wired = false;
  function wire() {
    if (wired) return;
    wired = true;
    const dlg = dialog();
    dlg.addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.stab) setTab(b.dataset.stab);
      else if (b.dataset.wact) writeAction(b);
    });
    dlg.addEventListener('keydown', ev => {
      // ← → giữa 2 tab; Ctrl+Z hoàn tác khi đang tự viết
      if (ev.target.getAttribute && ev.target.getAttribute('role') === 'tab' && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
        ev.preventDefault();
        setTab(st.tab === 'view' ? 'write' : 'view');
        const on = dlg.querySelector('[role=tab][aria-selected=true]');
        if (on) on.focus();
      } else if (st.tab === 'write' && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        writeAction({ dataset: { wact: 'undo' } });
      }
    });
    dlg.addEventListener('close', () => { ++playToken; drawing = null; });
    root.addEventListener('resize', () => { if (dlg.open && st.tab === 'write') { sizePad(); clearPad(); } });
  }

  async function open(word, opts) {
    wire();
    const tab = opts && opts.tab === 'write' ? 'write' : 'view';
    const chars = [...new Set(Array.from(word || '').filter(isKanji))];
    st.word = word || '';
    st.cur = 0;
    st.items = [];
    $('strokeWord').textContent = st.word;
    const dlg = dialog();
    if (!dlg.open) dlg.showModal();
    const token = ++st.loadToken;
    ++playToken;
    const box = $('strokeCanvas');
    $('strokeWrite').innerHTML = '';
    box.innerHTML = chars.length ? '<p class="muted small center">Đang tải nét viết…</p>' : '<p class="muted small center">Từ này không có chữ Kanji.</p>';
    st.tab = tab;
    document.querySelectorAll('#strokeDialog [role=tab]').forEach(b => {
      const on = b.dataset.stab === tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      b.disabled = !chars.length && b.dataset.stab === 'write';
    });
    $('strokeView').hidden = tab !== 'view';
    $('strokeWrite').hidden = tab !== 'write';
    if (tab === 'write') $('strokeWrite').innerHTML = '<p class="muted small center">Đang tải nét viết…</p>';
    if (!chars.length) { $('strokeView').hidden = false; $('strokeWrite').hidden = true; return; }
    const results = await Promise.all(chars.map(ch => fetchStrokes(ch).then(data => ({ ch, data })).catch(() => ({ ch, data: null }))));
    if (token !== st.loadToken) return;
    st.items = results;
    renderView();
    setTab(st.tab);
  }

  function close() {
    ++playToken;
    drawing = null;
    const dlg = dialog();
    if (dlg && dlg.open) dlg.close();
  }

  /** Vừa vẽ xong (pointerup có thể rơi ra nền hộp thoại) → app không nên coi là bấm nền để đóng */
  const busy = () => !!drawing || Date.now() < busyUntil;

  root.N3Strokes = {
    open, replay, close, isKanji, busy, setTab, _cache: cache, _state: st,
    /** Cho e2e: điểm mẫu (hệ 109) của nét i ở chữ đang viết */
    _refPoints: i => { const it = item(); return it && it.refs ? it.refs[i] : null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
