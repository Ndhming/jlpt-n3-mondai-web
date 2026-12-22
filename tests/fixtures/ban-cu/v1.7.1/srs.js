/**
 * Lặp lại ngắt quãng (SRS) kiểu SM-2 rút gọn — lấy từ app Luyện Kanji. UMD: window.N3SRS
 * Thẻ: { d: hạn ôn (ms), i: khoảng cách (ngày), e: hệ số dễ (ease), r: số lần nhớ liên tiếp, l: số lần quên, t: lần ôn cuối (ms) }
 *
 * - Nhớ: 1 ngày → 3 ngày → khoảng cách × hệ số dễ … (tối đa 1 lần tăng mỗi ngày).
 * - Quên: về đầu, ôn lại sau 10 phút, hệ số dễ giảm.
 */
(function (root) {
  'use strict';

  const U = root.N3Util || (typeof require === 'function' ? require('./util.js') : null);

  const EASE_START = 2.5;
  const EASE_MIN = 1.3;
  const EASE_MAX = 3.0;
  const RELEARN_MS = 10 * 60 * 1000;
  const MAX_IVL = 365;
  const MATURE_IVL = 21;
  /** 6 mức huy hiệu của bản mẫu: 🌰 Mới · 🌱 1 ngày · 🌿 3 ngày · 🌸 7 ngày · 🌳 14 ngày · 👑 30 ngày */
  const BADGE_STEPS = [0, 1, 3, 7, 14, 30];

  function newCard(now) {
    return { d: now == null ? 0 : now, i: 0, e: EASE_START, r: 0, l: 0, t: 0 };
  }

  /** Trả về thẻ mới sau khi ôn (không sửa thẻ cũ). */
  function review(card, correct, now) {
    now = now == null ? Date.now() : now;
    const c = Object.assign(newCard(), card);
    const sameDay = c.t && U.dayKey(c.t) === U.dayKey(now);

    if (!correct) {
      c.l += sameDay && c.r === 0 && c.i === 0 ? 0 : 1;
      c.r = 0;
      c.i = 0;
      c.e = Math.max(EASE_MIN, +(c.e - 0.2).toFixed(2));
      c.d = now + RELEARN_MS;
    } else if (sameDay && c.r > 0) {
      // Đã tăng khoảng cách hôm nay rồi → giữ lịch (nhưng không để thẻ vẫn "đến hạn")
      if (c.d <= now) c.d = U.addDays(U.startOfDay(now), Math.max(1, c.i));
    } else {
      c.r += 1;
      c.i = c.r === 1 ? 1 : c.r === 2 ? 3 : Math.min(MAX_IVL, Math.round(c.i * c.e));
      c.e = Math.min(EASE_MAX, +(c.e + 0.05).toFixed(2));
      c.d = U.addDays(U.startOfDay(now), c.i);
    }
    c.t = now;
    return c;
  }

  function isDue(card, now) {
    return !!card && card.d <= (now == null ? Date.now() : now);
  }

  /** Mức huy hiệu 0–5 theo khoảng cách ôn */
  function badge(card) {
    if (!card || !card.i) return 0;
    let lv = 0;
    BADGE_STEPS.forEach((step, k) => { if (card.i >= step) lv = k; });
    return lv;
  }

  /** Id thẻ đến hạn (hạn sớm nhất trước) */
  function dueIds(cards, now) {
    now = now == null ? Date.now() : now;
    return Object.keys(cards || {}).filter(id => isDue(cards[id], now)).sort((a, b) => cards[a].d - cards[b].d || (a < b ? -1 : 1));
  }

  /** Gộp thẻ từ 2 nơi: bản ôn gần nhất thắng (đối xứng, cố định). */
  function mergeCards(a, b) {
    const out = {};
    new Set([...Object.keys(a || {}), ...Object.keys(b || {})]).forEach(k => {
      const x = a && a[k], y = b && b[k];
      if (!x) out[k] = y;
      else if (!y) out[k] = x;
      else if ((x.t || 0) !== (y.t || 0)) out[k] = (x.t || 0) > (y.t || 0) ? x : y;
      else out[k] = JSON.stringify(x) >= JSON.stringify(y) ? x : y;
    });
    return U.sortedObject(out);
  }

  const api = { newCard, review, isDue, badge, dueIds, mergeCards, MATURE_IVL, RELEARN_MS, BADGE_STEPS };
  root.N3SRS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
