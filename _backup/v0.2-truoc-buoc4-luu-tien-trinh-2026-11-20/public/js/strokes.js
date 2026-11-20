/**
 * Thứ tự nét viết Kanji (dữ liệu KanjiVG, CC BY-SA 3.0) — vẽ lại từng nét có hoạt ảnh, giống app Luyện Kanji.
 * Chỉ lấy dữ liệu đường nét (thuộc tính d) từ file SVG, không chèn nguyên SVG lạ vào trang.
 * window.N3Strokes.open(word)
 */
(function (root) {
  'use strict';

  const BASE = 'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@r20250816/kanji/';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const STROKE_MS = 550;
  const cache = new Map();
  let playToken = 0;
  let lastItems = [];

  const isKanji = ch => /[㐀-䶿一-鿿豈-﫿々]/.test(ch);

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
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }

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

  const dialog = () => document.getElementById('strokeDialog');

  async function open(word) {
    const chars = [...new Set(Array.from(word || '').filter(isKanji))];
    const box = document.getElementById('strokeCanvas');
    document.getElementById('strokeWord').textContent = word || '';
    box.textContent = '';
    const dlg = dialog();
    if (!dlg.open) dlg.showModal();
    if (!chars.length) {
      box.innerHTML = '<p class="muted small center">Từ này không có chữ Kanji.</p>';
      return;
    }
    box.innerHTML = '<p class="muted small center">Đang tải nét viết…</p>';
    const token = ++playToken;
    const results = await Promise.all(chars.map(ch => fetchStrokes(ch).then(d => ({ ch, d })).catch(() => ({ ch, d: null }))));
    if (token !== playToken) return;
    box.textContent = '';
    lastItems = [];
    results.forEach(({ ch, d }) => {
      const cell = document.createElement('figure');
      cell.className = 'stroke-cell';
      const cap = document.createElement('figcaption');
      if (d) {
        const item = buildSvg(d);
        item.svg.setAttribute('aria-label', `Nét viết chữ ${ch}, ${d.paths.length} nét`);
        cell.appendChild(item.svg);
        lastItems.push(item);
        cap.textContent = `${ch} · ${d.paths.length} nét`;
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
    animate(lastItems, token);
  }

  function replay() { animate(lastItems, ++playToken); }

  function close() {
    ++playToken;
    const dlg = dialog();
    if (dlg && dlg.open) dlg.close();
  }

  root.N3Strokes = { open, replay, close, isKanji, _cache: cache };
})(typeof window !== 'undefined' ? window : globalThis);
