/**
 * Lặp lại ngắt quãng (SRS) kiểu SM-2 rút gọn.
 * Thẻ: { d: hạn ôn (ms), i: khoảng cách (ngày), e: hệ số dễ, r: số lần nhớ liên tiếp, l: số lần quên, t: lần ôn cuối (ms) }
 *
 * - Trả lời đúng: 1 ngày → 3 ngày → khoảng cách × hệ số dễ … (tối đa 1 lần tăng mỗi ngày,
 *   nên làm lại cùng từ nhiều lần trong một buổi không đẩy lịch đi quá xa).
 * - Trả lời sai: quay về đầu, ôn lại sau 10 phút, hệ số dễ giảm.
 */
(function (root) {
  'use strict';

  const U = root.KanjiUtil || (typeof require === 'function' ? require('./util.js') : null);

  const EASE_START = 2.5;
  const EASE_MIN = 1.3;
  const EASE_MAX = 3.0;
  const RELEARN_MS = 10 * 60 * 1000;
  const MAX_IVL = 365;
  const MATURE_IVL = 21;

  function newCard() {
    return { d: 0, i: 0, e: EASE_START, r: 0, l: 0, t: 0 };
  }

  /** Trả về thẻ mới sau khi trả lời (không sửa thẻ cũ). */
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
      // Đã tăng khoảng cách hôm nay rồi → giữ nguyên lịch (nhưng không để thẻ vẫn "đến hạn")
      if (c.d <= now) c.d = U.addDays(U.startOfDay(now), Math.max(1, c.i));
      return Object.assign(c, { t: now });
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

  /** Thẻ đến hạn trong danh sách từ, hạn sớm nhất trước */
  function dueWords(cards, words, now) {
    now = now == null ? Date.now() : now;
    return words.filter(w => isDue(cards[w.kanji], now)).sort((a, b) => cards[a.kanji].d - cards[b.kanji].d);
  }

  /** Thống kê nhanh cho một danh sách từ */
  function summary(cards, words, now) {
    now = now == null ? Date.now() : now;
    const endOfToday = U.addDays(U.startOfDay(now), 1);
    let due = 0, dueToday = 0, learning = 0, mature = 0, unseen = 0;
    for (const w of words) {
      const c = cards[w.kanji];
      if (!c) { unseen++; continue; }
      if (c.d <= now) due++;
      if (c.d < endOfToday) dueToday++;
      if (c.i >= MATURE_IVL) mature++; else learning++;
    }
    return { due, dueToday, learning, mature, unseen, total: words.length };
  }

  /** Gộp thẻ từ 2 thiết bị: bản ôn gần nhất thắng (cố định, đối xứng). */
  function mergeCards(a, b) {
    const out = {};
    new Set([...Object.keys(a || {}), ...Object.keys(b || {})]).forEach(k => {
      const x = a && a[k], y = b && b[k];
      if (!x) out[k] = y;
      else if (!y) out[k] = x;
      else if (x.t !== y.t) out[k] = x.t > y.t ? x : y;
      else out[k] = JSON.stringify(x) >= JSON.stringify(y) ? x : y;
    });
    return U.sortedObject(out);
  }

  const api = { newCard, review, isDue, dueWords, summary, mergeCards, MATURE_IVL };
  root.KanjiSRS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
