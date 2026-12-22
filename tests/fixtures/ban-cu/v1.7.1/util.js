/** Tiện ích chung (không phụ thuộc DOM) — UMD: window.N3Util / require(). */
(function (root) {
  'use strict';

  const DAY = 86400000;

  /** Thoát ký tự HTML — dùng cho mọi dữ liệu lấy từ Excel / người dùng trước khi chèn vào innerHTML */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function shuffle(items, rnd) {
    const r = rnd || Math.random;
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  const pad2 = n => String(n).padStart(2, '0');

  /** Ngày theo giờ máy, dạng YYYY-MM-DD */
  function dayKey(ts) {
    const d = new Date(ts == null ? Date.now() : ts);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function startOfDay(ts) {
    const d = new Date(ts == null ? Date.now() : ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function addDays(ts, days) {
    const d = new Date(ts);
    d.setDate(d.getDate() + days);
    return d.getTime();
  }

  /** n ngày gần nhất (cũ → mới), mỗi phần tử là YYYY-MM-DD */
  function lastDays(n, now) {
    const base = startOfDay(now == null ? Date.now() : now);
    return Array.from({ length: n }, (_, i) => dayKey(addDays(base, i - n + 1)));
  }

  /** Số ngày học liên tiếp tính tới hôm nay (hôm nay chưa học thì tính tới hôm qua) */
  function streak(activeDays, now) {
    const set = activeDays instanceof Set ? activeDays : new Set(activeDays);
    let ts = startOfDay(now == null ? Date.now() : now);
    if (!set.has(dayKey(ts))) ts = addDays(ts, -1);
    let count = 0;
    while (set.has(dayKey(ts))) { count++; ts = addDays(ts, -1); }
    return count;
  }

  /** Chuẩn hoá để tìm kiếm: bỏ dấu tiếng Việt, đ→d, chữ thường, bỏ ký tự không phải chữ/số */
  function fold(value) {
    return String(value == null ? '' : value).normalize('NFC').toLowerCase().normalize('NFD')
      .replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, '');
  }

  function sortedObject(obj) {
    const out = {};
    Object.keys(obj || {}).sort().forEach(k => { out[k] = obj[k]; });
    return out;
  }

  function debounce(fn, ms) {
    let t = null;
    const run = (...args) => { clearTimeout(t); t = setTimeout(() => { t = null; fn(...args); }, ms); };
    run.flush = (...args) => { if (t) { clearTimeout(t); t = null; } fn(...args); };
    run.pending = () => t !== null;
    return run;
  }

  const pick = (list, rnd) => list[Math.floor((rnd || Math.random)() * list.length)];

  const api = { DAY, esc, shuffle, pad2, dayKey, startOfDay, addDays, lastDays, streak, fold, sortedObject, debounce, pick };
  root.N3Util = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
