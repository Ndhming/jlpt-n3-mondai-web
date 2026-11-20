/**
 * Đọc bảng từ vựng (mảng các dòng, dòng đầu là tiêu đề) → [{ kanji, hiragana, han, meaning }].
 * Dùng chung cho trình duyệt (nạp Excel) và scripts/build-decks.js (Node).
 */
(function (root) {
  'use strict';

  // Thứ tự quan trọng: cột đã nhận thì không nhận lại cho trường khác.
  const FIELD_RULES = [
    ['hiragana', h => h.includes('hira') || h.includes('cách đọc') || h.includes('kana')],
    ['meaning', h => h.includes('nghĩa') || h.includes('tiếng việt') || h.includes('dịch')],
    ['han', h => h.includes('hán việt') || h.includes('âm hán') || h.includes('phiên âm')],
    ['kanji', h => h.includes('kanji') || h.includes('hán tự') || h.includes('từ')],
    ['han', h => h.includes('hán')]
  ];
  const FALLBACK = { kanji: 0, hiragana: 1, han: 2, meaning: 3 };

  function detectColumns(headerRow) {
    const headers = (headerRow || []).map(h => String(h == null ? '' : h).trim().toLowerCase());
    const cols = {};
    const used = new Set();
    for (const [field, test] of FIELD_RULES) {
      if (cols[field] !== undefined) continue;
      const idx = headers.findIndex((h, i) => !used.has(i) && h && test(h));
      if (idx >= 0) { cols[field] = idx; used.add(idx); }
    }
    // Bảng có cột STT ở đầu: dịch các cột mặc định sang phải một cột
    const shift = /^(stt|#|no\.?|số thứ tự)$/.test(headers[0] || '') ? 1 : 0;
    for (const f in FALLBACK) if (cols[f] === undefined) cols[f] = FALLBACK[f] + shift;
    return cols;
  }

  const cell = v => String(v == null ? '' : v).trim();

  /** rows: mảng 2 chiều. Bỏ dòng thiếu Kanji/Hiragana, bỏ Kanji trùng (giữ dòng đầu). */
  function parseRows(rows) {
    if (!rows || rows.length < 2) return { words: [], duplicates: 0 };
    const cols = detectColumns(rows[0]);
    const words = [];
    const seen = new Set();
    let duplicates = 0;
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i] || [];
      const w = {
        kanji: cell(row[cols.kanji]),
        hiragana: cell(row[cols.hiragana]),
        han: cell(row[cols.han]),
        meaning: cell(row[cols.meaning])
      };
      if (!w.kanji || !w.hiragana) continue;
      if (seen.has(w.kanji)) { duplicates++; continue; }
      seen.add(w.kanji);
      words.push(w);
    }
    return { words, duplicates };
  }

  const api = { detectColumns, parseRows };
  root.KanjiVocab = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
