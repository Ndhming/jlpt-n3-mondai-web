/**
 * Logic thuần cho trang "✍️ Luyện Kanji" (bản 2.1): tạo cặp thẻ, trạng thái 2 mini game, chọn chữ để tự viết.
 * Không đụng DOM — giao diện ở js/kanji.js. Có test Node: tests/games.test.js.
 *
 * Loại cặp theo Mondai (00-FLOW.md mục 4):
 *   M1 Hán tự ↔ cách đọc · M2 cách đọc ↔ Hán tự · M3, M5 Hán tự ↔ nghĩa rút gọn · M4 từ ↔ từ gần nghĩa (thiếu thì nghĩa Việt)
 *
 * Ghép đôi (match): 2 cột × SLOTS thẻ; đúng → cặp kế tiếp lấp vào đúng 2 chỗ trống; sai → +1 lỗi, −1 tim (tối thiểu 0).
 * Đua ghép thẻ (race): lưới 2n thẻ xáo lẫn; đúng → 2 thẻ biến mất; sai → phạt +PENALTY_MS; hết thẻ → thời gian cuối.
 */
(function (root) {
  'use strict';

  const SLOTS = 5;            // số hàng của Ghép đôi
  const HEARTS = 3;
  const PENALTY_MS = 1000;    // phạt mỗi lần ghép sai ở Đua ghép thẻ
  const MEANING_MAX = 24;     // nghĩa Việt rút gọn tối đa (ký tự)
  const MATCH_PAIRS = 10;
  const RACE_PAIRS = 6;

  const HAN = /[\p{Script=Han}]/u;
  const isKanji = ch => HAN.test(ch) && Array.from(ch).length === 1;
  const kanjiOf = text => Array.from(String(text || '')).filter(isKanji);

  /** Cách đọc bỏ ngoặc: あず(ける) → あずける */
  const plainReading = r => String(r || '').replace(/[()（）～〜]/g, '').trim();

  /** Rút gọn nghĩa ≤ max ký tự, cắt ở dấu phẩy / chấm phẩy gần nhất; không có thì cắt cứng + "…" */
  function shortMeaning(text, max = MEANING_MAX) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    const cut = Math.max(s.lastIndexOf(',', max), s.lastIndexOf(';', max), s.lastIndexOf('，', max));
    if (cut > 0) return s.slice(0, cut).trim();
    return s.slice(0, max - 1).trim() + '…';
  }

  /**
   * Một từ → một cặp { id, mondai, a: {text, ja}, b: {text, ja}, say } hoặc null khi thiếu dữ liệu / hai mặt trùng nhau.
   * a = cột trái, b = cột phải. say = chữ kana để phát âm.
   */
  function pairOf(w) {
    if (!w || !w.id) return null;
    const kanji = String(w.kanji || '').trim(), reading = plainReading(w.reading), say = reading || kanji;
    const meaning = shortMeaning(w.meaning);
    let a, b;
    switch (Number(w.mondai)) {
      case 1: a = { text: kanji, ja: true }; b = { text: reading, ja: true }; break;
      case 2: a = { text: reading, ja: true }; b = { text: kanji, ja: true }; break;
      case 4: {
        const syn = w.synonym && String(w.synonym.word || '').trim();
        a = { text: kanji, ja: true };
        b = syn ? { text: syn, ja: true } : { text: meaning, ja: false };
        break;
      }
      default: a = { text: kanji, ja: true }; b = { text: meaning, ja: false };
    }
    if (!a.text || !b.text || a.text === b.text) return null;
    return { id: w.id, mondai: Number(w.mondai), a, b, say };
  }

  // Xáo trộn Fisher–Yates với hàm ngẫu nhiên truyền vào (test cố định được)
  function shuffle(list, rnd = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /**
   * Chọn n cặp từ danh sách từ: bỏ từ không tạo được cặp, bỏ từ có thẻ trùng chữ với thẻ đã chọn
   * (vd hai từ cùng cách đọc ở M1/M2) để không có hai thẻ giống hệt nhau trong cùng một ván.
   * `prefer` (tuỳ chọn): Set id ưu tiên đưa lên trước (vd từ hay sai).
   */
  function pairsFor(words, n, rnd = Math.random, prefer) {
    const list = shuffle(words, rnd);
    if (prefer && prefer.size) list.sort((x, y) => (prefer.has(y.id) ? 1 : 0) - (prefer.has(x.id) ? 1 : 0));
    const out = [], seen = new Set(), ids = new Set();
    for (const w of list) {
      if (out.length >= n) break;
      const p = pairOf(w);
      if (!p || ids.has(p.id) || seen.has(p.a.text) || seen.has(p.b.text)) continue;
      out.push(p); ids.add(p.id); seen.add(p.a.text); seen.add(p.b.text);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Ghép đôi (kiểu Duolingo)
  // ---------------------------------------------------------------------------
  function matchCreate(pairs, rnd = Math.random) {
    const first = pairs.slice(0, SLOTS).map((_, i) => i);
    const st = {
      pairs, next: first.length, left: shuffle(first, rnd), right: shuffle(first, rnd),
      sel: null, errors: 0, hearts: HEARTS, solved: 0, wrong: {}, done: pairs.length === 0, rnd
    };
    return st;
  }
  /**
   * Chạm thẻ ở cột side ('a' trái / 'b' phải), hàng slot.
   * Trả về { kind: 'select' | 'unselect' | 'correct' | 'wrong' | 'none', pair?, slots?, fill? }
   *   correct: slots = { a: hàng trái, b: hàng phải } đã được lấp bằng cặp mới (fill = chỉ số cặp mới hoặc null)
   *   wrong: slots = 2 thẻ vừa chạm (để rung đỏ)
   */
  function matchPick(st, side, slot) {
    const col = side === 'a' ? st.left : st.right;
    if (st.done || col[slot] == null) return { kind: 'none' };
    if (!st.sel) { st.sel = { side, slot }; return { kind: 'select' }; }
    if (st.sel.side === side) {
      if (st.sel.slot === slot) { st.sel = null; return { kind: 'unselect' }; }
      st.sel = { side, slot };        // đổi lựa chọn trong cùng cột
      return { kind: 'select' };
    }
    const aSlot = side === 'a' ? slot : st.sel.slot, bSlot = side === 'b' ? slot : st.sel.slot;
    st.sel = null;
    const pa = st.left[aSlot], pb = st.right[bSlot];
    if (pa === pb) {
      st.solved++;
      let fill = null;
      if (st.next < st.pairs.length) {
        fill = st.next++;
        st.left[aSlot] = fill; st.right[bSlot] = fill;
        // Cặp mới không nằm ngay cùng hàng (quá dễ): đổi chỗ thẻ phải với một thẻ phải khác còn trên bàn
        if (aSlot === bSlot) {
          const others = st.right.map((p, i) => (p != null && i !== bSlot ? i : -1)).filter(i => i >= 0);
          if (others.length) {
            const j = others[Math.floor(st.rnd() * others.length)];
            [st.right[bSlot], st.right[j]] = [st.right[j], st.right[bSlot]];
            return finishPick(st, { kind: 'correct', pair: pa, slots: { a: aSlot, b: bSlot }, fill, swapped: j });
          }
        }
      } else {
        st.left[aSlot] = null; st.right[bSlot] = null;
      }
      return finishPick(st, { kind: 'correct', pair: pa, slots: { a: aSlot, b: bSlot }, fill });
    }
    st.errors++;
    st.hearts = Math.max(0, st.hearts - 1);
    // Ghi cả hai từ bị nhầm vào danh sách "hay sai"
    [pa, pb].forEach(i => { const id = st.pairs[i].id; st.wrong[id] = (st.wrong[id] || 0) + 1; });
    return { kind: 'wrong', slots: { a: aSlot, b: bSlot } };
  }
  function finishPick(st, res) {
    if (st.solved >= st.pairs.length) st.done = true;
    return res;
  }
  /** Sao cuối ván Ghép đôi: hết tim → 0; 0 lỗi 3★, 1 lỗi 2★, còn tim 1★ */
  const matchStars = st => (st.hearts <= 0 ? 0 : st.errors === 0 ? 3 : st.errors === 1 ? 2 : 1);

  // ---------------------------------------------------------------------------
  // Đua ghép thẻ (kiểu Quizlet Match)
  // ---------------------------------------------------------------------------
  function raceCreate(pairs, now, rnd = Math.random) {
    const cards = shuffle(pairs.flatMap((p, i) => [{ pair: i, side: 'a' }, { pair: i, side: 'b' }]), rnd)
      .map(c => Object.assign(c, { gone: false }));
    return { pairs, cards, sel: null, start: now, penalty: 0, errors: 0, wrong: {}, left: pairs.length, end: null, done: pairs.length === 0 };
  }
  /** Chạm thẻ thứ i. Trả về { kind: 'select' | 'unselect' | 'correct' | 'wrong' | 'none', cards? } */
  function racePick(st, i, now) {
    const c = st.cards[i];
    if (st.done || !c || c.gone) return { kind: 'none' };
    if (st.sel == null) { st.sel = i; return { kind: 'select' }; }
    if (st.sel === i) { st.sel = null; return { kind: 'unselect' }; }
    const j = st.sel, o = st.cards[j];
    st.sel = null;
    if (o.pair === c.pair && o.side !== c.side) {
      c.gone = o.gone = true;
      st.left--;
      if (!st.left) { st.done = true; st.end = now; }
      return { kind: 'correct', cards: [j, i] };
    }
    st.errors++;
    st.penalty += PENALTY_MS;
    [o.pair, c.pair].forEach(p => { const id = st.pairs[p].id; st.wrong[id] = (st.wrong[id] || 0) + 1; });
    return { kind: 'wrong', cards: [j, i] };
  }
  /** Thời gian đang chạy / cuối cùng (ms, đã cộng phạt) */
  const raceTime = (st, now) => Math.max(0, (st.end != null ? st.end : now) - st.start) + st.penalty;
  /** 12,3 giây */
  const fmtSec = ms => (Math.floor(ms / 100) / 10).toFixed(1).replace('.', ',');

  // ---------------------------------------------------------------------------
  // Tự viết: bảng chữ Kanji từ danh sách từ + chọn lượt viết
  // ---------------------------------------------------------------------------
  /** Các chữ Kanji (không trùng) theo thứ tự xuất hiện, kèm các từ chứa nó */
  function kanjiTable(words) {
    const map = new Map();
    for (const w of words) for (const ch of kanjiOf(w.kanji)) {
      if (!map.has(ch)) map.set(ch, []);
      const list = map.get(ch);
      if (!list.includes(w)) list.push(w);
    }
    return [...map.entries()].map(([ch, ws]) => ({ ch, words: ws }));
  }
  /**
   * Chọn n chữ cho một lượt viết: ưu tiên chữ chưa viết, rồi chữ ít sao, rồi viết ít lần; cùng mức thì ngẫu nhiên.
   * writing = bundle.writing ({ [chữ]: { n, best } })
   */
  function pickToWrite(chars, writing, n, rnd = Math.random) {
    const w = writing || {};
    const rank = ch => { const r = w[ch]; return r ? 1 + (r.best || 0) * 100 + Math.min(r.n || 0, 99) : 0; };
    return shuffle(chars, rnd).sort((x, y) => rank(x) - rank(y)).slice(0, n);
  }
  /** Thống kê viết của một bảng chữ: { total, written, mastered (3★) } */
  function writingSummary(chars, writing) {
    const w = writing || {};
    let written = 0, mastered = 0;
    for (const ch of chars) { const r = w[ch]; if (r && r.n) { written++; if (r.best >= 3) mastered++; } }
    return { total: chars.length, written, mastered };
  }

  const api = {
    SLOTS, HEARTS, PENALTY_MS, MEANING_MAX, MATCH_PAIRS, RACE_PAIRS,
    isKanji, kanjiOf, plainReading, shortMeaning, pairOf, shuffle, pairsFor,
    matchCreate, matchPick, matchStars, raceCreate, racePick, raceTime, fmtSec,
    kanjiTable, pickToWrite, writingSummary
  };
  root.N3Games = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
