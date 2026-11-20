/** Tiện ích chung (không phụ thuộc DOM). */
(function (root) {
  'use strict';

  function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const pad2 = n => String(n).padStart(2, '0');

  /** Ngày theo giờ máy, dạng YYYY-MM-DD */
  function dayKey(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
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

  function sortedObject(obj) {
    const out = {};
    Object.keys(obj || {}).sort().forEach(k => { out[k] = obj[k]; });
    return out;
  }

  /** Hash ngắn ổn định cho chuỗi (dùng làm id) */
  function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  const api = { shuffle, escapeHtml, dayKey, startOfDay, addDays, sortedObject, hashString };
  root.KanjiUtil = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
