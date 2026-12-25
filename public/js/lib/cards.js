/**
 * Thẻ tự viết ("Thẻ của tôi") — từ do người học tự gõ, không nằm trong kho N3. UMD: window.N3Cards
 *
 * bundle.cards = {
 *   [cardId "my_…"]: {
 *     c:   lúc tạo (giây),
 *     t:   lúc sửa gần nhất (giây),
 *     del: 0 | lúc xoá (giây)  — thẻ đã xoá chỉ giữ { c, t, del } để thiết bị khác không làm nó sống lại,
 *     k: từ · r: cách đọc · m: nghĩa · hv: Hán Việt · ex: câu ví dụ · exVi: dịch ví dụ   (ô trống thì không có khoá)
 *   }
 * }
 *
 * Gộp nhiều thiết bị theo TỪNG THẺ: đã xoá là xoá luôn; còn lại bản sửa sau thắng (hoà thì so chuỗi JSON).
 * Gộp đối xứng và làm lại nhiều lần không đổi (idempotent). Gộp KHÔNG bỏ bớt thẻ dù vượt giới hạn; giới hạn chỉ chặn lúc viết.
 * Lịch ôn nằm ở bundle.srs với khoá là cardId; lib/progress.js bỏ lịch ôn của thẻ không còn.
 */
(function (root) {
  'use strict';

  /** cards: số thẻ · bytes: tổng dung lượng JSON (UTF-8) · tombs: số thẻ đã xoá giữ lại · còn lại: số ký tự mỗi ô */
  const LIMITS = { cards: 300, bytes: 200 * 1024, tombs: 500, k: 40, r: 60, m: 120, hv: 40, ex: 120, exVi: 160 };
  const FIELDS = ['k', 'r', 'm', 'hv', 'ex', 'exVi'];
  const ID_RE = /^my_[a-z0-9_]{1,40}$/;

  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const posInt = x => (Number.isFinite(+x) && +x > 0 ? Math.floor(+x) : 0);
  const sec = ms => Math.floor((ms == null ? Date.now() : ms) / 1000);
  const isCard = id => typeof id === 'string' && ID_RE.test(id);
  const bytesOf = x => new TextEncoder().encode(JSON.stringify(x)).length;

  /** Bỏ ký tự điều khiển, gộp khoảng trắng, cắt theo ký tự thật (không cắt đôi emoji) */
  function clean(s, max) {
    const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(t).slice(0, max).join('').trim();
  }
  /** Chữ trên thẻ đã làm sạch; ô trống thì bỏ khoá */
  function textOf(x) {
    const out = {};
    FIELDS.forEach(f => { const v = clean(x && x[f], LIMITS[f]); if (v) out[f] = v; });
    return out;
  }
  const missing = text => (!text.k ? 'k' : !text.m ? 'm' : '');

  function normCard(x) {
    if (!isObj(x)) return null;
    const head = { c: posInt(x.c), t: posInt(x.t), del: posInt(x.del) };
    if (head.del) return head;
    const text = textOf(x);
    return missing(text) ? null : Object.assign(head, text);
  }

  function normalize(x) {
    const out = {};
    Object.keys(isObj(x) ? x : {}).filter(isCard).sort().forEach(id => {
      const card = normCard(x[id]);
      if (card) out[id] = card;
    });
    Object.keys(out).filter(id => out[id].del).sort((p, q) => out[q].del - out[p].del || (p < q ? -1 : 1))
      .slice(LIMITS.tombs).forEach(id => { delete out[id]; });
    return out;
  }

  function mergeCard(x, y) {
    if (!x) return y;
    if (!y) return x;
    const c = x.c && y.c ? Math.min(x.c, y.c) : x.c || y.c, t = Math.max(x.t, y.t), del = Math.max(x.del, y.del);
    if (del) return { c, t, del };
    const p = textOf(x), q = textOf(y);
    const win = x.t !== y.t ? (x.t > y.t ? p : q) : JSON.stringify(p) >= JSON.stringify(q) ? p : q;
    return Object.assign({ c, t, del: 0 }, win);
  }

  function merge(a, b) {
    const A = normalize(a), B = normalize(b), out = {};
    new Set([...Object.keys(A), ...Object.keys(B)]).forEach(id => { out[id] = mergeCard(A[id], B[id]); });
    return normalize(out);
  }

  // ---------------------------------------------------------------------------
  // Đọc
  // ---------------------------------------------------------------------------
  const get = (cards, id) => (cards && Object.prototype.hasOwnProperty.call(cards, id) && cards[id] && !cards[id].del ? cards[id] : null);
  /** Thẻ đang có, viết sau đứng trước: [{ id, c, t, del, k, m, … }] */
  function list(cards) {
    return Object.keys(cards || {}).filter(id => get(cards, id)).map(id => Object.assign({ id }, cards[id]))
      .sort((p, q) => q.c - p.c || (p.id < q.id ? -1 : 1));
  }
  const count = cards => Object.keys(cards || {}).filter(id => get(cards, id)).length;
  const bytes = cards => bytesOf(cards || {});

  /** Thẻ → cùng dạng với từ trong kho (db.vocab). Không ghi cách đọc thì lấy luôn chữ trên thẻ */
  function toWord(id, card) {
    const w = { id, mine: true, mondai: 0, kanji: card.k, reading: card.r || card.k, hanViet: card.hv || '', meaning: card.m };
    if (card.ex) w.examples = [{ ja: card.ex, vi: card.exVi || '' }];
    return w;
  }

  const plain = s => String(s || '').normalize('NFKC').replace(/[()~〜～・\s]/g, '').toLowerCase();
  const kana = s => plain(s).replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  /** 一般(に) → 一般に, 一般 */
  const forms = s => [plain(s), plain(String(s || '').normalize('NFKC').replace(/\([^)]*\)/g, ''))].filter(Boolean);
  /** Từ đang gõ { k, r } trùng từ nào: same = cùng chữ · sound = khác chữ nhưng cùng cách đọc */
  function findSame(input, words) {
    const mine = forms(input && input.k), read = kana((input && input.r) || (input && input.k));
    const same = [], sound = [];
    if (mine.length || read) for (const w of words) {
      if (mine.length && forms(w.kanji).some(f => mine.includes(f))) same.push(w);
      else if (read && kana(w.reading) === read) sound.push(w);
    }
    return { same, sound };
  }

  // ---------------------------------------------------------------------------
  // Ghi (sửa trực tiếp bundle.cards đã chuẩn hoá). now: ms.
  // → { id } hoặc { error: 'k' | 'm' (thiếu ô) | 'full' (đủ thẻ) | 'size' (hết dung lượng) | 'gone' (thẻ không còn) }
  // ---------------------------------------------------------------------------
  function put(cards, id, card) {
    const old = cards[id];
    cards[id] = card;
    if (bytes(cards) <= LIMITS.bytes) return { id };
    if (old) cards[id] = old; else delete cards[id];
    return { error: 'size' };
  }

  function create(cards, input, now, rnd) {
    const text = textOf(input), lack = missing(text);
    if (lack) return { error: lack };
    if (count(cards) >= LIMITS.cards) return { error: 'full' };
    const s = sec(now);
    const random = rnd || (() => Math.random().toString(36).slice(2, 5).padEnd(3, '0'));
    let id;
    do { id = 'my_' + s.toString(36) + '_' + random(); } while (cards[id]);
    return put(cards, id, Object.assign({ c: s, t: s, del: 0 }, text));
  }

  function update(cards, id, input, now) {
    const old = get(cards, id);
    if (!old) return { error: 'gone' };
    const text = textOf(input), lack = missing(text);
    if (lack) return { error: lack };
    if (JSON.stringify(text) === JSON.stringify(textOf(old))) return { id };
    return put(cards, id, Object.assign({ c: old.c, t: Math.max(sec(now), old.t + 1), del: 0 }, text));
  }

  function remove(cards, id, now) {
    const old = get(cards, id);
    if (!old) return false;
    cards[id] = { c: old.c, t: old.t, del: Math.max(sec(now), 1) };
    return true;
  }

  const api = { LIMITS, FIELDS, isCard, normalize, merge, get, list, count, bytes, textOf, toWord, findSame, create, update, remove };
  root.N3Cards = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
