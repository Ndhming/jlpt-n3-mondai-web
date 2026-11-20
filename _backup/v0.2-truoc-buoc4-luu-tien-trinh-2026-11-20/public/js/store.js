/**
 * Lưu trạng thái vào localStorage (bản tạm của Bước 3 — Bước 4 sẽ thay bằng "progress bundle" có schema,
 * gộp dữ liệu, chuyển dữ liệu từ khoá của bản mẫu `chiikawa-haitrinh-n3-v1`).
 * Không đọc / ghi / xoá khoá của bản mẫu ở bước này.
 */
(function (root) {
  'use strict';

  const KEY = 'n3mondai-tam-v0';
  const MAX_EVENTS = 5000;

  function base() {
    const dark = !!(root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches);
    return {
      settings: { dark, sound: true, auto: false, vibrate: false, goal: 20, focusMin: 25, breakMin: 5, autoNext: false },
      game: { exp: 0, berry: 0, companion: 'chiikawa', bestSet: {}, boss: 0, treePoints: 0, fert: 2, trees: [], treeType: 'sakura', pomoDone: 0 },
      pomo: { mode: 'focus', endAt: null, left: null },
      events: [],   // { day, kind: 'quiz' | 'flash' | 'pomo', mondai?, qid?, vocab?, correct?, selected?, expected? }
      cards: {}     // vocabId → thẻ SRS (lib/srs.js)
    };
  }

  function normalize(saved) {
    const b = base();
    if (!saved || typeof saved !== 'object') return b;
    return Object.assign(b, saved, {
      settings: Object.assign(b.settings, saved.settings),
      game: Object.assign(b.game, saved.game),
      pomo: Object.assign(b.pomo, saved.pomo),
      events: Array.isArray(saved.events) ? saved.events : [],
      cards: saved.cards && typeof saved.cards === 'object' ? saved.cards : {}
    });
  }

  let failed = false;

  function load() {
    try { return normalize(JSON.parse(root.localStorage.getItem(KEY) || 'null')); }
    catch { failed = true; return base(); }
  }

  function save(state) {
    if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
    try { root.localStorage.setItem(KEY, JSON.stringify(state)); failed = false; return true; }
    catch { failed = true; return false; }
  }

  root.N3Store = { KEY, base, normalize, load, save, failed: () => failed };
})(typeof window !== 'undefined' ? window : globalThis);
