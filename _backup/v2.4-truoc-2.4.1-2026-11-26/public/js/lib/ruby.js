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

  // ---------------------------------------------------------------------------
  // Furigana cho một từ vựng từ cách đọc trong dữ liệu: 転ぶ + ころ(ぶ) → <ruby>転<rt>ころ</rt></ruby>ぶ
  // ---------------------------------------------------------------------------
  const KANJI = /[\p{Script=Han}々〆ヶ]/u;
  const TILDE = /[～〜~]/g;
  const hira = s => String(s || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const JA = /[\p{Script=Han}々〆ヶ\p{Script=Hiragana}\p{Script=Katakana}ー]/u;
  /** Chia từ thành các cụm Hán tự liên tiếp / kana liên tiếp, kèm vị trí (bỏ qua ký tự khác: ～, ngoặc của 一般(に)…) */
  function runsOf(word) {
    const runs = [];
    let pos = 0;
    for (const c of Array.from(word)) {
      const k = KANJI.test(c), skip = !JA.test(c);
      const last = runs[runs.length - 1];
      if (!skip && last && last.k === k && last.end === pos) last.text += c;
      else if (!skip) runs.push({ k, text: c, start: pos });
      pos += c.length;
      if (!skip) runs[runs.length - 1].end = pos;
    }
    return runs;
  }

  /**
   * Căn cách đọc cho từ → { segs: [[vị trí, độ dài, cách đọc]], ok }.
   * ok = false khi phải gắn một khối furigana cho cả từ (dữ liệu không căn được).
   * Ưu tiên cấu trúc ngoặc của cách đọc (う(け)つ(ける): trong ngoặc là okurigana), sau đó so khớp phần kana chung.
   */
  function alignWord(word, reading) {
    const w = String(word == null ? '' : word), rd = String(reading == null ? '' : reading);
    if (!KANJI.test(w)) return { segs: [], ok: true };
    const runs = runsOf(w);
    const plain = hira(rd.replace(TILDE, '').replace(/[()（）\s]/g, ''));
    if (!plain) return { segs: [], ok: false };
    const fromRuns = parts => runs.filter(r => r.k).map((r, i) => [r.start, r.end - r.start, parts[i]]);

    // 1) Cấu trúc ngoặc: ngoài ngoặc ↔ cụm Hán tự, trong ngoặc ↔ cụm kana (theo thứ tự)
    if (/[()（）]/.test(rd)) {
      const parts = [];
      const re = /[(（]([^)）]*)[)）]|([^()（）]+)/g;
      let m;
      while ((m = re.exec(rd.replace(TILDE, '')))) parts.push(m[1] != null ? { k: false, text: m[1] } : { k: true, text: m[2] });
      if (parts.length === runs.length && parts.every((p, i) => p.k === runs[i].k && p.text && (p.k || hira(p.text) === hira(runs[i].text)))) {
        return { segs: fromRuns(parts.filter(p => p.k).map(p => hira(p.text))), ok: true };
      }
    }
    // 2) So khớp: cụm kana của từ phải xuất hiện đúng chỗ trong cách đọc
    const re = new RegExp('^' + runs.map(r => (r.k ? '(.+?)' : escRe(hira(r.text)))).join('') + '$');
    const m = re.exec(plain);
    if (m) return { segs: fromRuns(m.slice(1)), ok: true };
    // Cách đọc thiếu đuôi kana của từ (上品な ↔ じょうひん): căn phần trước đuôi
    const tail = runs[runs.length - 1];
    if (runs.length > 1 && !tail.k) {
      const head = alignWord(w.slice(0, tail.start), plain);
      if (head.ok && head.segs.length) return head;
    }
    // 3) Không căn được: một khối cho cả từ (bỏ kana trùng ở đầu / cuối), không còn ngoặc
    let start = runs[0].start, end = runs[runs.length - 1].end, rest = plain;
    const first = runs[0], last = runs[runs.length - 1];
    if (!first.k && rest.startsWith(hira(first.text))) { start = first.end; rest = rest.slice(first.text.length); }
    if (last !== first && !last.k && rest.endsWith(hira(last.text))) { end = last.start; rest = rest.slice(0, -last.text.length); }
    return { segs: rest && end > start ? [[start, end - start, rest]] : [], ok: false };
  }

  /** HTML từ vựng có furigana (luôn thoát HTML, không còn dấu ngoặc của cách đọc) */
  function readingRuby(word, reading) {
    return html(word, alignWord(word, reading).segs);
  }

  /**
   * Từ được hỏi (Mondai 1) có furigana = phương án đúng: 転んで + ころんで → 転[ころ]んで.
   * promptSegs: đoạn furigana của câu hỏi (furigana.json) đã dời về vị trí trong từ — dùng khi không căn được bằng đáp án.
   */
  function targetRuby(target, answer, promptSegs) {
    const a = alignWord(target, answer);
    if (a.ok || !promptSegs || !promptSegs.length) return html(target, a.segs);
    return html(target, promptSegs);
  }

  const api = { html, esc, alignWord, readingRuby, targetRuby };
  root.N3Ruby = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
