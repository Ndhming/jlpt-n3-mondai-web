/**
 * Hiện furigana (<ruby>) trên Hán tự — dữ liệu tính sẵn trong data/furigana.json: { "câu": [[vị trí, độ dài, cách đọc], …] }.
 * Mọi chữ đều được thoát HTML. UMD: window.N3Ruby
 *
 * html(text, segs, { underline: [vị trí, độ dài], hide: [vị trí, độ dài] | true })
 *   underline: gạch chân vùng đó (từ được hỏi / từ khoá)
 *   hide: không hiện furigana trong vùng đó (true = cả câu) — để không lộ đáp án Mondai 1 / 2 trước khi trả lời
 */
(function (root) {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const overlaps = (s, l, range) => !!range && s < range[0] + range[1] && s + l > range[0];

  function html(text, segs, opts) {
    const t = String(text == null ? '' : text);
    const o = opts || {};
    const list = (segs || []).filter(([s, l]) => s >= 0 && l > 0 && s + l <= t.length).sort((a, b) => a[0] - b[0]);
    // Mảnh: một cụm Hán tự có furigana, hoặc từng ký tự thường
    const pieces = [];
    let i = 0, k = 0;
    while (i < t.length) {
      while (k < list.length && list[k][0] < i) k++;
      const seg = list[k];
      if (seg && seg[0] === i) {
        const [s, l, r] = seg;
        const base = esc(t.slice(s, s + l));
        const hidden = o.hide === true || overlaps(s, l, o.hide);
        pieces.push({ s, l, html: hidden ? base : `<ruby>${base}<rt>${esc(r)}</rt></ruby>` });
        i = s + l;
        k++;
      } else {
        pieces.push({ s: i, l: 1, html: esc(t[i]) });
        i++;
      }
    }
    if (!o.underline) return pieces.map(p => p.html).join('');
    let out = '', open = false;
    for (const p of pieces) {
      const inU = overlaps(p.s, p.l, o.underline);
      if (inU && !open) { out += '<u>'; open = true; }
      if (!inU && open) { out += '</u>'; open = false; }
      out += p.html;
    }
    return out + (open ? '</u>' : '');
  }

  const api = { html, esc };
  root.N3Ruby = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
