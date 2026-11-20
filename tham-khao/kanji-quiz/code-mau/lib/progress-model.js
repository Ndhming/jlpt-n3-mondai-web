/**
 * Mô hình dữ liệu tiến trình (schema 2) + chuyển đổi từ bản cũ + gộp giữa các thiết bị.
 *
 * bundle = {
 *   schema: 2,
 *   decks:    { [deckId]: { masteredWords, historyLogs, wordMistakeMap, currentSetIndex, setAttemptCount,
 *                            updatedAt, resetAt, mistakesResetAt,
 *                            confusions: { 'kanjiA|kanjiB' (xếp theo thứ tự): số lần chọn nhầm giữa hai từ } } },
 *   srs:      { [kanji]: thẻ SRS (xem srs.js) },
 *   daily:    { 'YYYY-MM-DD': { [deviceId]: { a: số câu đã trả lời, c: số câu đúng,
 *                                             s: số đề đạt 20/20, v: số từ đến hạn đã ôn, g: 1 nếu đạt mục tiêu } } },
 *             (s, v, g chỉ ghi khi > 0; bản cũ bỏ qua các trường này)
 *   sessions: { 'deckId|mode': phiên đang làm },
 *   settings: { goal: số câu mỗi ngày (mục tiêu cũ, dùng cho các ngày trước GOAL_V2_SINCE), sets: số đề mỗi ngày, t: lúc đổi }
 * }
 *
 * Gộp phải cố định & đối xứng: merge(A, B) và merge(B, A) cho cùng kết quả, gộp lại lần nữa không đổi.
 */
(function (root) {
  'use strict';

  const req = name => (typeof require === 'function' ? require(name) : null);
  const U = root.KanjiUtil || req('./util.js');
  const SRS = root.KanjiSRS || req('./srs.js');

  const SCHEMA = 2;
  const LEGACY_DECK = 'n3';            // tiến trình bản cũ (chỉ 1 bộ từ) thuộc bộ N3
  const MAX_EXTRA_LOGS = 30;           // giữ 30 lượt ôn (100 từ / từ hay sai / SRS) gần nhất mỗi bộ
  const MAX_DAYS = 400;                // giữ thống kê ~13 tháng
  const DEFAULT_GOAL = 50;
  const DEFAULT_SET_GOAL = 1;
  const GOAL_V2_SINCE = '2026-10-28';  // từ ngày này mục tiêu = số đề + ôn hết từ đến hạn
  const DAILY_EXTRA = ['s', 'v', 'g'];
  const MAX_CONFUSIONS = 200;          // giữ 200 cặp hay nhầm nhất mỗi bộ

  // ---------------------------------------------------------------------------
  // Chuẩn hoá
  // ---------------------------------------------------------------------------
  function emptyDeck() {
    return { masteredWords: [], historyLogs: [], wordMistakeMap: {}, confusions: {}, currentSetIndex: 1, setAttemptCount: 1, updatedAt: 0, resetAt: 0, mistakesResetAt: 0 };
  }

  /** Khoá cặp không phân biệt thứ tự: confusionKey('B', 'A') === confusionKey('A', 'B') */
  function confusionKey(a, b) {
    return a < b ? a + '|' + b : b + '|' + a;
  }

  /** Bỏ cặp hỏng, giữ MAX_CONFUSIONS cặp nhiều lần nhất (hoà thì theo khoá, để kết quả cố định) */
  function normalizeConfusions(c) {
    const entries = Object.entries(c || {})
      .filter(([k, n]) => n > 0 && k.split('|').length === 2)
      .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))
      .slice(0, MAX_CONFUSIONS);
    return U.sortedObject(Object.fromEntries(entries));
  }

  function logKind(log) {
    return log.kind || (log.isMega ? 'mega' : log.isWeakest ? 'weak' : 'set');
  }

  function historyKey(log) {
    const kind = logKind(log);
    if (kind === 'set') return 'set:' + String(log.setId).padStart(5, '0');
    return kind + ':' + (log.id || U.hashString([log.date, log.attempts, JSON.stringify(log.scores || {})].join('|')));
  }

  /** Log bản cũ ({isMega, words:[{kanji…}], p1Score…}) → log mới ({kind, words:[kanji], scores:{mode:[…]}}) */
  function normalizeLog(log) {
    const out = Object.assign({}, log);
    out.kind = logKind(log);
    out.words = (log.words || []).map(w => (typeof w === 'string' ? w : w && w.kanji)).filter(Boolean);
    if (!out.scores) {
      out.scores = {};
      if ('p1Score' in log || 'p2Score' in log || 'p3Score' in log) out.scores.quiz = [log.p1Score || 0, log.p2Score || 0, log.p3Score || 0];
      if ('typingScore' in log) out.scores.typing = [log.typingScore || 0];
    }
    if (out.kind !== 'set' && !out.id) out.id = historyKey(log).split(':')[1];
    ['isMega', 'isWeakest', 'p1Score', 'p2Score', 'p3Score', 'typingScore'].forEach(k => delete out[k]);
    out.attempts = out.attempts || 1;
    out.passed = !!out.passed;
    return out;
  }

  function mergeHistory(a, b) {
    const map = new Map();
    const put = log => {
      const key = historyKey(log);
      const prev = map.get(key);
      if (!prev) { map.set(key, log); return; }
      // Chọn bản "thắng" theo nội dung (không theo thứ tự) để A+B và B+A ra cùng kết quả
      const rank = l => [l.attempts || 0, l.passed ? 1 : 0, JSON.stringify(l)];
      const [ra, rb] = [rank(prev), rank(log)];
      const logWins = rb[0] !== ra[0] ? rb[0] > ra[0] : rb[1] !== ra[1] ? rb[1] > ra[1] : rb[2] > ra[2];
      const [winner, loser] = logWins ? [log, prev] : [prev, log];
      map.set(key, Object.assign({}, loser, winner, {
        scores: Object.assign({}, loser.scores, winner.scores),
        passed: !!(prev.passed || log.passed),
        attempts: Math.max(prev.attempts || 0, log.attempts || 0)
      }));
    };
    a.forEach(put);
    b.forEach(put);
    const keys = Array.from(map.keys()).sort();
    const sets = keys.filter(k => k.startsWith('set:')).map(k => map.get(k));
    // Lượt ôn thêm: chỉ giữ những lượt mới nhất (sắp theo thời gian rồi theo khoá cho cố định)
    const extras = keys.filter(k => !k.startsWith('set:'))
      .map(k => [k, map.get(k)])
      .sort((x, y) => (y[1].ts || 0) - (x[1].ts || 0) || (x[0] < y[0] ? -1 : 1))
      .slice(0, MAX_EXTRA_LOGS)
      .sort((x, y) => (x[1].ts || 0) - (y[1].ts || 0) || (x[0] < y[0] ? -1 : 1))
      .map(([, l]) => l);
    return sets.concat(extras);
  }

  function normalizeDeck(d) {
    d = Object.assign(emptyDeck(), d);
    return {
      masteredWords: Array.from(new Set(d.masteredWords || [])).sort(),
      historyLogs: mergeHistory([], (d.historyLogs || []).map(normalizeLog)),
      wordMistakeMap: U.sortedObject(d.wordMistakeMap),
      confusions: normalizeConfusions(d.confusions),
      currentSetIndex: d.currentSetIndex || 1,
      setAttemptCount: d.setAttemptCount || 1,
      updatedAt: d.updatedAt || 0,
      resetAt: d.resetAt || 0,
      mistakesResetAt: d.mistakesResetAt || 0
    };
  }

  function pruneDaily(daily) {
    const days = Object.keys(daily || {}).sort().slice(-MAX_DAYS);
    const out = {};
    days.forEach(day => { out[day] = U.sortedObject(daily[day]); });
    return out;
  }

  /** Phiên v1 ({phase, scores[3], passed[3]} hoặc {score}) → phiên v2 */
  function migrateSession(s, mode, deckId) {
    if (!s || s.v === 2) return s;
    const quiz = mode === 'quiz';
    return {
      v: 2,
      mode,
      deck: deckId,
      kind: s.isMega ? 'mega' : s.isWeakest ? 'weak' : 'set',
      setIndex: s.setIndex || 1,
      attempt: s.attempt || 1,
      words: s.words || [],
      order: s.order || [],
      qIndex: s.qIndex || 0,
      phaseIdx: quiz ? Math.max(0, (s.phase || 1) - 1) : 0,
      scores: quiz ? (s.scores || [0, 0, 0]) : [s.score || 0],
      passed: quiz ? (s.passed || [false, false, false]) : [false],
      streak: s.streak || 0,
      savedAt: s.savedAt || 0,
      completed: !!s.completed
    };
  }

  /** Bundle schema 1 (bản 28/10, chỉ 1 bộ từ) → schema 2 */
  function migrateV1(b) {
    const p = b.progress || {};
    const meta = b.meta || {};
    const deck = Object.assign({}, p, {
      updatedAt: meta.updatedAt || 0,
      resetAt: meta.resetAt || 0,
      mistakesResetAt: meta.mistakesResetAt || 0
    });
    const sessions = {};
    Object.keys(b.sessions || {}).forEach(mode => {
      sessions[LEGACY_DECK + '|' + mode] = migrateSession(b.sessions[mode], mode, LEGACY_DECK);
    });
    return { schema: SCHEMA, decks: { [LEGACY_DECK]: deck }, srs: {}, daily: {}, sessions, settings: { goal: DEFAULT_GOAL, t: 0 } };
  }

  function normalize(b) {
    b = b || {};
    if (b.progress && !b.decks) b = migrateV1(b);
    const decks = {};
    Object.keys(b.decks || {}).sort().forEach(id => { decks[id] = normalizeDeck(b.decks[id]); });
    const sessions = {};
    Object.keys(b.sessions || {}).sort().forEach(key => {
      const s = b.sessions[key];
      if (!s) return;
      const [deckId, mode] = key.split('|');
      const deck = decks[deckId];
      // Phiên cũ hơn lần "Đặt lại" bộ từ thì bỏ
      if (deck && deck.resetAt && (s.savedAt || 0) < deck.resetAt) return;
      sessions[key] = migrateSession(s, mode, deckId);
    });
    const settings = Object.assign({ goal: DEFAULT_GOAL, sets: DEFAULT_SET_GOAL, t: 0 }, b.settings);
    return {
      schema: SCHEMA,
      decks,
      srs: U.sortedObject(b.srs),
      daily: pruneDaily(b.daily),
      sessions,
      settings: { goal: settings.goal, sets: settings.sets, t: settings.t }
    };
  }

  // ---------------------------------------------------------------------------
  // Gộp
  // ---------------------------------------------------------------------------
  function mergeDeck(L, R) {
    if (!L) return R;
    if (!R) return L;
    // Một bên đã "Đặt lại" sau lần thay đổi cuối của bên kia → bên đặt lại thắng
    if (R.resetAt > L.updatedAt && R.resetAt !== L.resetAt) return R;
    if (L.resetAt > R.updatedAt && L.resetAt !== R.resetAt) return L;

    // Số lần sai và cặp hay nhầm: bên vừa "Xoá thống kê sai" thắng, nếu không thì lấy số lớn nhất
    const maxMerge = (a, b) => {
      const out = Object.assign({}, a);
      for (const k in b) out[k] = Math.max(out[k] || 0, b[k]);
      return out;
    };
    let mistakes, confusions;
    if (R.mistakesResetAt > L.updatedAt && R.mistakesResetAt > L.mistakesResetAt) [mistakes, confusions] = [R.wordMistakeMap, R.confusions];
    else if (L.mistakesResetAt > R.updatedAt && L.mistakesResetAt > R.mistakesResetAt) [mistakes, confusions] = [L.wordMistakeMap, L.confusions];
    else [mistakes, confusions] = [maxMerge(L.wordMistakeMap, R.wordMistakeMap), maxMerge(L.confusions, R.confusions)];

    const higher = L.currentSetIndex !== R.currentSetIndex
      ? (L.currentSetIndex > R.currentSetIndex ? L : R)
      : (L.setAttemptCount >= R.setAttemptCount ? L : R);

    return {
      masteredWords: Array.from(new Set([...L.masteredWords, ...R.masteredWords])).sort(),
      historyLogs: mergeHistory(L.historyLogs, R.historyLogs),
      wordMistakeMap: U.sortedObject(mistakes),
      confusions: normalizeConfusions(confusions),
      currentSetIndex: higher.currentSetIndex,
      setAttemptCount: higher.setAttemptCount,
      updatedAt: Math.max(L.updatedAt, R.updatedAt),
      resetAt: Math.max(L.resetAt, R.resetAt),
      mistakesResetAt: Math.max(L.mistakesResetAt, R.mistakesResetAt)
    };
  }

  function mergeDaily(a, b) {
    const out = {};
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach(day => {
      const x = a[day] || {}, y = b[day] || {};
      const devs = {};
      new Set([...Object.keys(x), ...Object.keys(y)]).forEach(dev => {
        const p = x[dev] || {}, q = y[dev] || {};
        const d = devs[dev] = { a: Math.max(p.a || 0, q.a || 0), c: Math.max(p.c || 0, q.c || 0) };
        DAILY_EXTRA.forEach(k => { const n = Math.max(p[k] || 0, q[k] || 0); if (n) d[k] = n; });
      });
      out[day] = devs;
    });
    return pruneDaily(out);
  }

  function merge(localB, remoteB) {
    const L = normalize(localB);
    if (!remoteB) return L;
    const R = normalize(remoteB);

    const decks = {};
    new Set([...Object.keys(L.decks), ...Object.keys(R.decks)]).forEach(id => {
      decks[id] = mergeDeck(L.decks[id], R.decks[id]);
    });

    const sessions = {};
    new Set([...Object.keys(L.sessions), ...Object.keys(R.sessions)]).forEach(key => {
      const a = L.sessions[key], b = R.sessions[key];
      sessions[key] = !a ? b : !b ? a
        : (a.savedAt || 0) !== (b.savedAt || 0) ? ((b.savedAt || 0) > (a.savedAt || 0) ? b : a)
        : (JSON.stringify(a) >= JSON.stringify(b) ? a : b);
    });

    const settings = L.settings.t !== R.settings.t
      ? (L.settings.t > R.settings.t ? L.settings : R.settings)
      : (JSON.stringify(L.settings) >= JSON.stringify(R.settings) ? L.settings : R.settings);

    // Chuẩn hoá lần nữa để áp dụng các quy tắc bỏ phiên cũ sau khi gộp
    return normalize({
      schema: SCHEMA,
      decks: U.sortedObject(decks),
      srs: SRS.mergeCards(L.srs, R.srs),
      daily: mergeDaily(L.daily, R.daily),
      sessions,
      settings
    });
  }

  /** Thu gọn khi bundle quá lớn (Firestore giới hạn 1 MB mỗi tài liệu) */
  function fitSize(bundle, maxBytes) {
    let b = bundle;
    let json = JSON.stringify(b);
    if (json.length <= maxBytes) return { bundle: b, json, trimmed: false };
    b = JSON.parse(json);
    // 1) bớt thống kê ngày cũ, 2) bớt lượt ôn thêm, 3) bỏ danh sách từ trong log đề đã đạt
    const days = Object.keys(b.daily).sort();
    while (json.length > maxBytes && days.length > 60) { delete b.daily[days.shift()]; json = JSON.stringify(b); }
    for (const id of Object.keys(b.decks)) {
      if (json.length <= maxBytes) break;
      b.decks[id].historyLogs = b.decks[id].historyLogs.filter(l => l.kind === 'set');
      json = JSON.stringify(b);
    }
    for (const id of Object.keys(b.decks)) {
      if (json.length <= maxBytes) break;
      b.decks[id].historyLogs.forEach(l => { if (l.passed) l.words = []; });
      json = JSON.stringify(b);
    }
    return { bundle: b, json, trimmed: true };
  }

  const api = { SCHEMA, LEGACY_DECK, DEFAULT_GOAL, DEFAULT_SET_GOAL, GOAL_V2_SINCE, emptyDeck, normalize, normalizeLog, merge, migrateV1, historyKey, fitSize, confusionKey };
  root.KanjiProgress = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
