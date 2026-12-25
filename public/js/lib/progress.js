/**
 * "Progress bundle" — mô hình tiến trình có số phiên bản (schema), gộp được giữa các thiết bị. UMD: window.N3Progress
 *
 * bundle = {
 *   schema: 5,
 *   epoch:  lần "Xóa toàn bộ" gần nhất (ms) — gộp: bên có epoch lớn hơn thắng toàn bộ,
 *   q:      { [qid]: { n: {dev: số lần làm}, c: {dev: số lần đúng}, p: {"1".."4": {dev: số lần chọn sai phương án đó}},
 *                      last: lần làm gần nhất (ms), ok: lần đó đúng?, flag: [đánh dấu?, lúc đổi (ms)] } },
 *   srs:    { [vocabId]: thẻ SRS (lib/srs.js: d, i, e, r, l, t) },
 *   sets:   { [setId | "mock"]: { best: điểm % cao nhất, runs: [{ id, t, score, total, ms }] (30 lần gần nhất) } },
 *   session: phiên đang làm dở | null — { id, kind, mondai, setId, qids[], index, answers[], run, best, exp, timed,
 *            elapsedMs, label, host, savedAt, done? }  (done: true = đã xong / bỏ, giữ lại để gộp đúng)
 *   daily:  { "YYYY-MM-DD": { [dev]: { a: câu đã làm, c: câu đúng, v: thẻ đã ôn, pc: số pomodoro, pm: phút pomodoro,
 *                                    exp, berry, tree: điểm cây, fert: phân bón nhận, fu: phân bón đã dùng } } },
 *   game:   { companion: [giá trị, t], treeType: [giá trị, t], trees: [{ id, type, date, pts }] },
 *   settings: { dark, voice, sound, auto, vibrate, goal, focusMin, breakMin, autoNext,
 *               examMonth: 0|7|12, examYear, dailyMin, pathPerDay, showVi, writeHint: 'mau'|'net'|'khong', t },
 *   ── schema 2 (bản 2.0) ──
 *   profile: { onboarded: [đã thiết lập?, t] }                        — gộp: bản mới nhất thắng
 *   path:    { [chặngId]: { best: %, done: t lần đầu xong, runs } }   — gộp: max (done: lần sớm nhất)
 *   review:  { [mondai]: { match, abcd, race: t xong } }              — gộp: max
 *   games:   { race: { [mondai]: { bestMs } }, match: { [mondai]: { bestErr } } } — gộp: min
 *   writing: { [kanji]: { n: lần viết xong, best: sao } }             — gộp: max
 *   daily[ngày][dev] += { sec: giây học thực, path: chặng xong, w: chữ tự viết xong }
 *   ── schema 3 (bản 2.4) ──
 *   albums:  { [albumId]: { c, del, ids: { [vocabId]: ±t }, name: [tên, t] } } — lib/albums.js; gộp từng trường, từng từ
 *   ── schema 5 (thẻ tự viết) ──
 *   cards:   { ["my_…"]: { c, t, del, k, r, m, hv, ex, exVi } }       — lib/cards.js; gộp từng thẻ, lịch ôn nằm chung ở srs
 * }
 *
 * Bộ đếm tách theo thiết bị (dev) và gộp bằng max → gộp đối xứng, làm lại nhiều lần không đổi (idempotent).
 * Giá trị đơn (cài đặt, phiên, đánh dấu…) gộp theo "bản mới nhất thắng"; hoà thì so chuỗi JSON để cố định.
 * Đổi cấu trúc: tăng SCHEMA và thêm hàm vào MIGRATIONS (không làm mất dữ liệu).
 */
(function (root) {
  'use strict';

  const req = name => (typeof require === 'function' ? require(name) : null);
  const U = root.N3Util || req('./util.js');
  const SRS = root.N3SRS || req('./srs.js');
  const A = root.N3Albums || req('./albums.js');
  const C = root.N3Cards || req('./cards.js');

  const SCHEMA = 5;
  const MAX_RUNS = 30;
  const MAX_DAYS = 800;
  const TREE_GOAL = 500;
  const FERT_START = 2;
  // w: số chữ Kanji tự viết xong (bản 1.7); sec: giây học thực, path: số chặng lộ trình xong (bản 2.0); sb: berry đã tiêu;
  // rb: berry kiếm từ làm lại trong ngày (soft cap 250); rc: số lần làm lại đề được thưởng; rw: số lần thi lại Wano được thưởng; idrop: số mảnh Item rơi từ bài thường
  const DAILY_FIELDS = ['a', 'c', 'v', 'pc', 'pm', 'exp', 'berry', 'sb', 'rb', 'rc', 'rw', 'idrop', 'tree', 'fert', 'fu', 'w', 'sec', 'path', 'kg', 'fr', 'done']; // done = số mốc học đã xong (bài Lộ trình / bài test đủ câu / phiên Boss / Pomodoro)
  const WRITE_HINTS = ['mau', 'net', 'khong'];
  const DEFAULT_SETTINGS = {
    dark: false, furigana: true, voice: '', sound: true, auto: false, vibrate: false, goal: 20, focusMin: 25, breakMin: 5, autoNext: false,
    // bản 2.0: mục tiêu học (wizard) + 2 cài đặt chuyển từ n3mondai-local
    examMonth: 0, examYear: 0, dailyMin: 15, pathPerDay: 1, showVi: true, writeHint: 'mau',
    t: 0
  };
  const SETTING_CHECK = {
    examMonth: v => [0, 7, 12].includes(v), examYear: v => v === 0 || (Number.isInteger(v) && v >= 2020 && v <= 2100),
    dailyMin: v => Number.isInteger(v) && v >= 5 && v <= 240, pathPerDay: v => [1, 2, 3].includes(v), writeHint: v => WRITE_HINTS.includes(v)
  };

  /** Các bước nâng cấp schema: MIGRATIONS[n](bundle schema n) → bundle schema n+1 */
  const MIGRATIONS = {
    // 1 → 2 (bản 2.0): thêm profile / path / review / games / writing; settings mới lấy mặc định (normalize điền).
    // Không đổi dữ liệu cũ. showVi / writeHint ở n3mondai-local do store.js chép sang settings (cần localStorage).
    1: b => Object.assign({}, b, { schema: 2, profile: { onboarded: [false, 0] }, path: {}, review: {}, games: { race: {}, match: {} }, writing: {} }),
    // 2 → 3 (bản 2.4): thêm album flashcard. Không đổi dữ liệu cũ.
    2: b => Object.assign({}, b, { schema: 3, albums: {} }),
    // 3 → 4 (bản 3.0): thêm Băng Hải Tặc (9 Mũ Rơm 2 Stage + 6 NPC + slot Banner Wano) và chống lạm phát First-Clear.
    3: b => Object.assign({}, b, {
      schema: 4,
      game: Object.assign({}, isObj(b.game) ? b.game : {}, {
        crew: normCrew(isObj(b.game) ? b.game.crew : null),
        firstClear: normFirstClear(isObj(b.game) ? b.game.firstClear : null)
      })
    }),
    // 4 → 5: thêm thẻ tự viết. Không đổi dữ liệu cũ; tăng số để bản web cũ không ghi đè làm mất thẻ.
    4: b => Object.assign({}, b, { schema: 5, cards: {} })
  };

  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const num = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);
  const jsonMax = (a, b) => (JSON.stringify(a) >= JSON.stringify(b) ? a : b);

  function empty() {
    return {
      schema: SCHEMA, epoch: 0, q: {}, srs: {}, sets: {}, session: null, daily: {},
      game: { companion: ['chiikawa', 0], treeType: ['sakura', 0], trees: [], unlocks: ['sakura'], seasons: false, boss: normBoss(), rankings: normRankings(), crew: normCrew(), firstClear: normFirstClear(), widget: normWidget(), doneFrom: '' },
      settings: Object.assign({}, DEFAULT_SETTINGS),
      profile: { onboarded: [false, 0] }, path: {}, review: {}, games: { race: {}, match: {} }, writing: {},
      albums: {}, cards: {}
    };
  }

  // ---------------------------------------------------------------------------
  // Chuẩn hoá (đảm bảo đúng cấu trúc, khoá được sắp xếp để JSON cố định)
  // ---------------------------------------------------------------------------
  function counter(x) {
    const out = {};
    if (isObj(x)) Object.keys(x).sort().forEach(dev => { const n = num(x[dev]); if (n) out[dev] = Math.round(n); });
    return out;
  }
  const lww = (x, fallback) => (Array.isArray(x) && x.length === 2 && Number.isFinite(+x[1]) ? [x[0], +x[1]] : [fallback, 0]);

  function normQ(e) {
    const out = { n: counter(e.n), c: counter(e.c) };
    const p = {};
    if (isObj(e.p)) Object.keys(e.p).sort().forEach(k => { if (/^[1-4]$/.test(k)) { const c = counter(e.p[k]); if (Object.keys(c).length) p[k] = c; } });
    if (Object.keys(p).length) out.p = p;
    if (num(e.last)) { out.last = num(e.last); out.ok = !!e.ok; }
    if (Array.isArray(e.flag)) out.flag = [!!e.flag[0], num(e.flag[1])];
    return out;
  }

  function normRuns(runs) {
    const byId = new Map();
    (Array.isArray(runs) ? runs : []).forEach(r => {
      if (!isObj(r) || !r.id) return;
      const run = { id: String(r.id), t: num(r.t), score: num(r.score), total: num(r.total), ms: num(r.ms) };
      const prev = byId.get(run.id);
      byId.set(run.id, prev ? jsonMax(prev, run) : run);
    });
    return [...byId.values()].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)).slice(-MAX_RUNS);
  }

  function normSession(s) {
    if (!isObj(s) || !s.id || !num(s.savedAt)) return null;
    return Object.assign({}, s, { savedAt: num(s.savedAt) });
  }

  function normDaily(daily) {
    const out = {};
    Object.keys(isObj(daily) ? daily : {}).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-MAX_DAYS).forEach(day => {
      const devs = {};
      Object.keys(daily[day] || {}).sort().forEach(dev => {
        const src = daily[day][dev] || {}, row = {};
        DAILY_FIELDS.forEach(k => { const n = num(src[k]); if (n) row[k] = Math.round(n); });
        if (Object.keys(row).length) devs[dev] = row;
      });
      if (Object.keys(devs).length) out[day] = devs;
    });
    return out;
  }

  function normTrees(trees) {
    const byId = new Map();
    (Array.isArray(trees) ? trees : []).forEach(t => { if (isObj(t) && t.id) byId.set(String(t.id), { id: String(t.id), type: String(t.type || 'sakura'), date: String(t.date || ''), pts: num(t.pts) }); });
    return [...byId.values()].sort((a, b) => a.pts - b.pts || (a.id < b.id ? -1 : 1));
  }
  function normUnlocks(u) {
    const set = new Set(['sakura']);
    (Array.isArray(u) ? u : []).forEach(id => { if (typeof id === 'string' && /^[\w-]{1,24}$/.test(id)) set.add(id); });
    return [...set].sort();
  }
  function normNumMap(obj, keyRe) {
    const out = {};
    if (isObj(obj)) Object.keys(obj).filter(k => !keyRe || keyRe.test(k)).sort().forEach(k => { const n = num(obj[k]); if (n) out[k] = Math.round(n); });
    return out;
  }
  function normBoss(b) {
    const x = isObj(b) ? b : {};
    const def = new Set();
    (Array.isArray(x.defeatedIds) ? x.defeatedIds : []).forEach(id => { if (typeof id === 'string' && /^[\w-]{1,24}$/.test(id)) def.add(id); });
    const lastDay = typeof x.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.lastDay) ? x.lastDay : '';
    return {
      lastDay,
      dayPlays: lastDay ? Math.max(0, Math.min(9, Math.round(num(x.dayPlays)))) : 0,
      dayRewardedPart: lastDay ? !!x.dayRewardedPart : false,
      dayRewardedWin: lastDay ? !!x.dayRewardedWin : false,
      bestDmg: Math.round(num(x.bestDmg)),
      wins: Math.round(num(x.wins)),
      npc: typeof x.npc === 'string' && /^[\w-]{1,24}$/.test(x.npc) ? x.npc : 'law',
      defeatedIds: [...def].sort(),
      claimedRanks: normNumMap(x.claimedRanks, /^\d{4}-\d{2}-\d{2}$/)
    };
  }
  function normRankings(r) {
    const x = isObj(r) ? r : {};
    return {
      weeklyExp: normNumMap(x.weeklyExp, /^\d{4}-W\d{2}$/),
      claimedExpWeeks: normNumMap(x.claimedExpWeeks, /^\d{4}-W\d{2}$/),
      pathUnitsAt: normNumMap(x.pathUnitsAt, /^\d{1,3}$/)
    };
  }
  function mergeBoss(a, b) {
    const x = normBoss(a), y = normBoss(b);
    const claimed = {};
    new Set([...Object.keys(x.claimedRanks), ...Object.keys(y.claimedRanks)]).forEach(k => {
      claimed[k] = Math.min(x.claimedRanks[k] || 99, y.claimedRanks[k] || 99);
    });
    const sameDay = x.lastDay && x.lastDay === y.lastDay;
    const xNewer = x.lastDay >= y.lastDay;
    return normBoss({
      lastDay: xNewer ? x.lastDay : y.lastDay,
      dayPlays: sameDay ? Math.max(x.dayPlays, y.dayPlays) : (xNewer ? x.dayPlays : y.dayPlays),
      dayRewardedPart: sameDay ? (x.dayRewardedPart || y.dayRewardedPart) : (xNewer ? x.dayRewardedPart : y.dayRewardedPart),
      dayRewardedWin: sameDay ? (x.dayRewardedWin || y.dayRewardedWin) : (xNewer ? x.dayRewardedWin : y.dayRewardedWin),
      bestDmg: Math.max(x.bestDmg, y.bestDmg),
      wins: Math.max(x.wins, y.wins),
      npc: xNewer ? x.npc : y.npc,
      defeatedIds: [...x.defeatedIds, ...y.defeatedIds],
      claimedRanks: claimed
    });
  }
  function mergeRankings(a, b) {
    const x = normRankings(a), y = normRankings(b);
    const weeklyExp = {}, claimedExpWeeks = {}, pathUnitsAt = {};
    new Set([...Object.keys(x.weeklyExp), ...Object.keys(y.weeklyExp)]).forEach(k => {
      weeklyExp[k] = Math.max(x.weeklyExp[k] || 0, y.weeklyExp[k] || 0);
    });
    new Set([...Object.keys(x.claimedExpWeeks), ...Object.keys(y.claimedExpWeeks)]).forEach(k => {
      claimedExpWeeks[k] = Math.min(x.claimedExpWeeks[k] || 99, y.claimedExpWeeks[k] || 99);
    });
    new Set([...Object.keys(x.pathUnitsAt), ...Object.keys(y.pathUnitsAt)]).forEach(k => {
      const p = x.pathUnitsAt[k], q = y.pathUnitsAt[k];
      pathUnitsAt[k] = !p ? q : !q ? p : Math.min(p, q);
    });
    return normRankings({ weeklyExp, claimedExpWeeks, pathUnitsAt });
  }

  const CREW_IDS_VALID = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook'];
  const NPC_IDS_VALID = ['law', 'ace', 'shirahoshi', 'boa', 'shanks', 'jinbei'];
  function normCounterMap(obj, keyOk) {
    const out = {};
    if (isObj(obj)) Object.keys(obj).filter(k => !keyOk || keyOk(k)).sort().forEach(k => {
      const c = counter(obj[k]);
      if (Object.keys(c).length) out[k] = c;
    });
    return out;
  }
  function normCrew(c) {
    const x = isObj(c) ? c : {};
    const unlocked = new Set(['luffy']);
    (Array.isArray(x.unlocked) ? x.unlocked : []).forEach(id => { if (CREW_IDS_VALID.includes(id)) unlocked.add(id); });
    const npcs = new Set();
    (Array.isArray(x.npcs) ? x.npcs : []).forEach(id => { if (NPC_IDS_VALID.includes(id)) npcs.add(id); });
    const stages = { luffy: 1 };
    if (isObj(x.stages)) Object.keys(x.stages).forEach(id => {
      if (CREW_IDS_VALID.includes(id)) stages[id] = Math.max(1, Math.min(2, Math.round(num(x.stages[id]) || 1)));
    });
    const skins = new Set();
    (Array.isArray(x.skins) ? x.skins : []).forEach(id => { if (typeof id === 'string' && /^[\w-]{1,32}$/.test(id)) skins.add(id); });
    const equippedSkin = {};
    if (isObj(x.equippedSkin)) Object.keys(x.equippedSkin).filter(id => CREW_IDS_VALID.includes(id)).sort().forEach(id => {
      const v = lww(x.equippedSkin[id], '');
      if (typeof v[0] === 'string') equippedSkin[id] = [v[0], num(v[1])];
    });
    const act = lww(x.active, 'luffy');
    const active = [CREW_IDS_VALID.includes(act[0]) ? act[0] : 'luffy', num(act[1])];
    const npcLww = lww(x.npc, '');
    const npc = [NPC_IDS_VALID.includes(npcLww[0]) ? npcLww[0] : '', num(npcLww[1])];
    const us = isObj(x.unlockSeen) ? x.unlockSeen : {};
    return {
      active,
      npc,
      npcClaimed: !!x.npcClaimed || npcs.size > 0,
      unlocked: [...unlocked].sort(),
      npcs: [...npcs].sort(),
      stages: U.sortedObject(stages),
      usedQ: normCounterMap(x.usedQ, id => CREW_IDS_VALID.includes(id)),
      items: normCounterMap(x.items, id => CREW_IDS_VALID.includes(id)),
      spentItems: normNumMap(x.spentItems, id => CREW_IDS_VALID.includes(id)),
      skins: [...skins].sort(),
      equippedSkin,
      unlockSeen: { crew: !!us.crew, rank: !!us.rank, boss: !!us.boss }
    };
  }
  function mergeCrew(a, b) {
    const x = normCrew(a), y = normCrew(b);
    const stages = {};
    new Set([...Object.keys(x.stages), ...Object.keys(y.stages)]).forEach(id => {
      stages[id] = Math.max(x.stages[id] || 1, y.stages[id] || 1);
    });
    const usedQ = {}, items = {}, spentItems = {}, equippedSkin = {};
    new Set([...Object.keys(x.usedQ), ...Object.keys(y.usedQ)]).forEach(id => { usedQ[id] = mergeCounter(x.usedQ[id], y.usedQ[id]); });
    new Set([...Object.keys(x.items), ...Object.keys(y.items)]).forEach(id => { items[id] = mergeCounter(x.items[id], y.items[id]); });
    new Set([...Object.keys(x.spentItems), ...Object.keys(y.spentItems)]).forEach(id => { spentItems[id] = Math.max(x.spentItems[id] || 0, y.spentItems[id] || 0); });
    new Set([...Object.keys(x.equippedSkin), ...Object.keys(y.equippedSkin)]).forEach(id => {
      equippedSkin[id] = !x.equippedSkin[id] ? y.equippedSkin[id] : !y.equippedSkin[id] ? x.equippedSkin[id] : mergeLww(x.equippedSkin[id], y.equippedSkin[id]);
    });
    return normCrew({
      active: mergeLww(x.active, y.active),
      npc: mergeLww(x.npc, y.npc),
      npcClaimed: x.npcClaimed || y.npcClaimed,
      unlocked: [...x.unlocked, ...y.unlocked],
      npcs: [...x.npcs, ...y.npcs],
      stages, usedQ, items, spentItems,
      skins: [...x.skins, ...y.skins],
      equippedSkin,
      unlockSeen: {
        crew: x.unlockSeen.crew || y.unlockSeen.crew,
        rank: x.unlockSeen.rank || y.unlockSeen.rank,
        boss: x.unlockSeen.boss || y.unlockSeen.boss
      }
    });
  }
  function normFirstClear(fc) {
    const x = isObj(fc) ? fc : {};
    const sets = {};
    if (isObj(x.sets)) Object.keys(x.sets).filter(k => /^[\w-]{1,40}$/.test(k)).sort().forEach(k => {
      const s = Math.min(3, Math.round(num(x.sets[k])));
      if (s) sets[k] = s;
    });
    const paths = new Set();
    (Array.isArray(x.paths) ? x.paths : []).forEach(id => { if (typeof id === 'string' && /^[\w-]{1,40}$/.test(id)) paths.add(id); });
    const mondais = new Set();
    (Array.isArray(x.mondais) ? x.mondais : []).forEach(m => { if (/^[1-5]$/.test(String(m))) mondais.add(String(m)); });
    return { sets, paths: [...paths].sort(), mondais: [...mondais].sort(), wano: Math.min(3, Math.round(num(x.wano))) };
  }
  function mergeFirstClear(a, b) {
    const x = normFirstClear(a), y = normFirstClear(b);
    const sets = {};
    new Set([...Object.keys(x.sets), ...Object.keys(y.sets)]).forEach(k => { sets[k] = Math.max(x.sets[k] || 0, y.sets[k] || 0); });
    return normFirstClear({ sets, paths: [...x.paths, ...y.paths], mondais: [...x.mondais, ...y.mondais], wano: Math.max(x.wano, y.wano) });
  }
  const normDay = x => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '');
  const WIDGET_TOKEN_RE = /^w_[a-f0-9]{24,48}$/;
  const WIDGET_ALBUM_RE = /^a_[a-z0-9_]{1,40}$/;
  function normWidget(w) {
    const x = isObj(w) ? w : {};
    const tok = lww(x.token, '');
    const alb = lww(x.album, '');
    return {
      token: [typeof tok[0] === 'string' && WIDGET_TOKEN_RE.test(tok[0]) ? tok[0] : '', num(tok[1])],
      album: [typeof alb[0] === 'string' && WIDGET_ALBUM_RE.test(alb[0]) ? alb[0] : '', num(alb[1])]
    };
  }
  function mergeWidget(a, b) {
    const x = normWidget(a), y = normWidget(b);
    return normWidget({ token: mergeLww(x.token, y.token), album: mergeLww(x.album, y.album) });
  }

  const nonNeg = x => (Number.isFinite(+x) && +x >= 0 ? +x : null);
  /** { key: { field: số } } — chỉ giữ các trường cho phép, số > 0 (hoặc ≥ 0 nếu allowZero) */
  function normTable(x, fields, allowZero, keyOk) {
    const out = {};
    Object.keys(isObj(x) ? x : {}).filter(k => !keyOk || keyOk(k)).sort().forEach(k => {
      const src = x[k];
      if (!isObj(src)) return;
      const row = {};
      fields.forEach(f => {
        if (allowZero) { const n = nonNeg(src[f]); if (n !== null) row[f] = Math.round(n); }
        else { const n = num(src[f]); if (n) row[f] = Math.round(n); }
      });
      if (Object.keys(row).length) out[k] = row;
    });
    return out;
  }
  const mondaiKey = k => /^[1-5]$/.test(k);
  function normPath(x) {
    const out = normTable(x, ['best', 'done', 'runs'], false, k => /^[\w-]{1,40}$/.test(k));
    Object.values(out).forEach(r => { if (r.best) r.best = Math.min(100, r.best); });
    return out;
  }
  const normReview = x => normTable(x, ['match', 'abcd', 'race'], false, mondaiKey);
  function normGames(x) {
    const g = isObj(x) ? x : {};
    return { match: normTable(g.match, ['bestErr'], true, mondaiKey), race: normTable(g.race, ['bestMs'], false, mondaiKey) };
  }
  function normWriting(x) {
    const out = normTable(x, ['n', 'best'], false, k => Array.from(k).length === 1);
    Object.values(out).forEach(r => { if (r.best) r.best = Math.min(3, r.best); });
    return out;
  }
  function normProfile(p) {
    const x = isObj(p) ? p : {};
    const o = lww(x.onboarded, false);
    const out = { onboarded: [!!o[0], num(o[1])] };
    if (Array.isArray(x.name) && x.name.length === 2) {
      const cleanName = typeof x.name[0] === 'string' ? x.name[0].replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) : '';
      const t = num(x.name[1]);
      if (cleanName || t > 0) out.name = [cleanName, t];
    }
    return U.sortedObject(out);
  }

  /** Nâng schema cũ lên schema hiện tại. Schema mới hơn app → lỗi (không được ghi đè dữ liệu của bản app mới hơn). */
  function migrate(b) {
    let x = JSON.parse(JSON.stringify(b));
    if (x.schema == null) x.schema = 1;
    if (x.schema > SCHEMA) throw new Error(`Dữ liệu tiến trình schema ${x.schema} mới hơn ứng dụng (schema ${SCHEMA}). Hãy tải lại trang để cập nhật.`);
    while (x.schema < SCHEMA) {
      const step = MIGRATIONS[x.schema];
      if (!step) throw new Error(`Thiếu hàm chuyển schema ${x.schema} → ${x.schema + 1}`);
      x = step(x);
    }
    return x;
  }

  function normalize(input) {
    if (!isObj(input)) return empty();
    const b = migrate(input);
    const q = {};
    Object.keys(isObj(b.q) ? b.q : {}).sort().forEach(id => { if (isObj(b.q[id])) q[id] = normQ(b.q[id]); });
    const sets = {};
    Object.keys(isObj(b.sets) ? b.sets : {}).sort().forEach(id => {
      const s = b.sets[id];
      if (!isObj(s)) return;
      sets[id] = { best: Math.min(100, num(s.best)), runs: normRuns(s.runs) };
    });
    const cards = C.normalize(b.cards);
    const srs = {};
    // Thẻ tự viết đã xoá thì bỏ luôn lịch ôn
    Object.keys(isObj(b.srs) ? b.srs : {}).sort().forEach(id => { if (isObj(b.srs[id]) && (!C.isCard(id) || C.get(cards, id))) srs[id] = Object.assign(SRS.newCard(), b.srs[id]); });
    const g = isObj(b.game) ? b.game : {};
    const settings = Object.assign({}, DEFAULT_SETTINGS);
    if (isObj(b.settings)) Object.keys(DEFAULT_SETTINGS).forEach(k => {
      const v = b.settings[k];
      if (v !== undefined && typeof v === typeof DEFAULT_SETTINGS[k] && (!SETTING_CHECK[k] || SETTING_CHECK[k](v))) settings[k] = v;
    });
    return {
      schema: SCHEMA,
      epoch: num(b.epoch),
      q, srs, sets,
      session: normSession(b.session),
      daily: normDaily(b.daily),
      game: { companion: lww(g.companion, 'chiikawa'), treeType: lww(g.treeType, 'sakura'), trees: normTrees(g.trees), unlocks: normUnlocks(g.unlocks), seasons: !!g.seasons, boss: normBoss(g.boss), rankings: normRankings(g.rankings), crew: normCrew(g.crew), firstClear: normFirstClear(g.firstClear), widget: normWidget(g.widget), doneFrom: normDay(g.doneFrom) },
      settings: U.sortedObject(settings),
      profile: normProfile(b.profile),
      path: normPath(b.path),
      review: normReview(b.review),
      games: normGames(b.games),
      writing: normWriting(b.writing),
      albums: A.normalize(b.albums),
      cards
    };
  }

  // ---------------------------------------------------------------------------
  // Gộp (đối xứng: merge(A,B) = merge(B,A); idempotent: merge(A, merge(A,B)) = merge(A,B))
  // ---------------------------------------------------------------------------
  function mergeCounter(a, b) {
    const out = {};
    new Set([...Object.keys(a || {}), ...Object.keys(b || {})]).forEach(k => { out[k] = Math.max((a && a[k]) || 0, (b && b[k]) || 0); });
    return counter(out);
  }
  const mergeLww = (a, b) => (a[1] !== b[1] ? (a[1] > b[1] ? a : b) : jsonMax(a, b));

  function mergeQ(a, b) {
    if (!a) return b;
    if (!b) return a;
    const out = { n: mergeCounter(a.n, b.n), c: mergeCounter(a.c, b.c) };
    const p = {};
    new Set([...Object.keys(a.p || {}), ...Object.keys(b.p || {})]).forEach(k => { p[k] = mergeCounter((a.p || {})[k], (b.p || {})[k]); });
    if (Object.keys(p).length) out.p = p;
    if (a.last || b.last) {
      const la = a.last || 0, lb = b.last || 0;
      out.last = Math.max(la, lb);
      out.ok = la !== lb ? (la > lb ? a.ok : b.ok) : !!(a.ok || b.ok);
    }
    if (a.flag || b.flag) out.flag = !a.flag ? b.flag : !b.flag ? a.flag : mergeLww(a.flag, b.flag);
    return normQ(out);
  }

  function mergeDaily(a, b) {
    const out = {};
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach(day => {
      const x = a[day] || {}, y = b[day] || {}, devs = {};
      new Set([...Object.keys(x), ...Object.keys(y)]).forEach(dev => {
        const p = x[dev] || {}, q = y[dev] || {}, row = {};
        DAILY_FIELDS.forEach(k => { const n = Math.max(p[k] || 0, q[k] || 0); if (n) row[k] = n; });
        devs[dev] = row;
      });
      out[day] = devs;
    });
    return normDaily(out);
  }

  /** Gộp bảng { key: { field: số } } theo từng trường bằng hàm pick (max / min…) */
  function mergeTable(a, b, pick) {
    const out = {};
    new Set([...Object.keys(a || {}), ...Object.keys(b || {})]).forEach(k => {
      const x = (a || {})[k] || {}, y = (b || {})[k] || {}, row = {};
      new Set([...Object.keys(x), ...Object.keys(y)]).forEach(f => { row[f] = !(f in x) ? y[f] : !(f in y) ? x[f] : pick(f, x[f], y[f]); });
      out[k] = row;
    });
    return out;
  }
  const pickMax = (f, p, q) => Math.max(p, q);
  // path.done = lần ĐẦU xong → lấy lần sớm nhất; còn lại max
  const pickPath = (f, p, q) => (f === 'done' ? Math.min(p, q) : Math.max(p, q));
  const pickMin = (f, p, q) => Math.min(p, q);

  function merge(left, right) {
    const L = normalize(left);
    if (!right) return L;
    const R = normalize(right);
    if (L.epoch !== R.epoch) return L.epoch > R.epoch ? L : R;

    const q = {};
    new Set([...Object.keys(L.q), ...Object.keys(R.q)]).forEach(id => { q[id] = mergeQ(L.q[id], R.q[id]); });
    const sets = {};
    new Set([...Object.keys(L.sets), ...Object.keys(R.sets)]).forEach(id => {
      const x = L.sets[id], y = R.sets[id];
      sets[id] = !x ? y : !y ? x : { best: Math.max(x.best, y.best), runs: normRuns([...x.runs, ...y.runs]) };
    });
    const a = L.session, b = R.session;
    const session = !a ? b : !b ? a : a.savedAt !== b.savedAt ? (a.savedAt > b.savedAt ? a : b) : jsonMax(a, b);
    const settings = L.settings.t !== R.settings.t ? (L.settings.t > R.settings.t ? L.settings : R.settings) : jsonMax(L.settings, R.settings);

    return normalize({
      schema: SCHEMA, epoch: L.epoch, q, sets, session, settings,
      srs: SRS.mergeCards(L.srs, R.srs),
      daily: mergeDaily(L.daily, R.daily),
      game: {
        companion: mergeLww(L.game.companion, R.game.companion),
        treeType: mergeLww(L.game.treeType, R.game.treeType),
        trees: [...L.game.trees, ...R.game.trees],
        unlocks: [...L.game.unlocks, ...R.game.unlocks],
        seasons: !!(L.game.seasons || R.game.seasons),
        boss: mergeBoss(L.game.boss, R.game.boss),
        rankings: mergeRankings(L.game.rankings, R.game.rankings),
        crew: mergeCrew(L.game.crew, R.game.crew),
        firstClear: mergeFirstClear(L.game.firstClear, R.game.firstClear),
        widget: mergeWidget(L.game.widget, R.game.widget),
        doneFrom: [L.game.doneFrom, R.game.doneFrom].filter(Boolean).sort()[0] || ''
      },
      profile: normProfile({
        onboarded: mergeLww(L.profile.onboarded, R.profile.onboarded),
        name: (L.profile.name || R.profile.name) ? mergeLww(L.profile.name || ['', 0], R.profile.name || ['', 0]) : undefined
      }),
      path: mergeTable(L.path, R.path, pickPath),
      review: mergeTable(L.review, R.review, pickMax),
      games: { match: mergeTable(L.games.match, R.games.match, pickMin), race: mergeTable(L.games.race, R.games.race, pickMin) },
      writing: mergeTable(L.writing, R.writing, pickMax),
      albums: A.merge(L.albums, R.albums),
      cards: C.merge(L.cards, R.cards)
    });
  }

  // ---------------------------------------------------------------------------
  // Ghi (sửa trực tiếp bundle đã chuẩn hoá)
  // ---------------------------------------------------------------------------
  function addDaily(b, dev, day, field, n) {
    if (!n) return;
    const d = b.daily[day] || (b.daily[day] = {});
    const row = d[dev] || (d[dev] = {});
    row[field] = (row[field] || 0) + Math.round(n);
  }

  function recordAnswer(b, dev, qid, choice, correct, now) {
    const t = now == null ? Date.now() : now;
    const e = b.q[qid] || (b.q[qid] = { n: {}, c: {} });
    e.n[dev] = (e.n[dev] || 0) + 1;
    if (correct) e.c[dev] = (e.c[dev] || 0) + 1;
    else {
      const p = e.p || (e.p = {});
      const k = String(choice);
      const c = p[k] || (p[k] = {});
      c[dev] = (c[dev] || 0) + 1;
    }
    e.last = t;
    e.ok = !!correct;
    const day = U.dayKey(t);
    addDaily(b, dev, day, 'a', 1);
    if (correct) addDaily(b, dev, day, 'c', 1);
  }

  function setFlag(b, qid, on, now) {
    const e = b.q[qid] || (b.q[qid] = { n: {}, c: {} });
    e.flag = [!!on, now == null ? Date.now() : now];
  }

  function recordRun(b, key, run) {
    const s = b.sets[key] || (b.sets[key] = { best: 0, runs: [] });
    const pct = run.total ? Math.round(100 * run.score / run.total) : 0;
    const prevBest = s.best;
    s.best = Math.max(s.best, pct);
    s.runs = normRuns([...s.runs, run]);
    return prevBest;
  }

  function setSetting(b, key, value, now) {
    b.settings[key] = value;
    b.settings.t = Math.max((b.settings.t || 0) + 1, now == null ? Date.now() : now);
  }

  function setPref(b, key, value, now) {
    b.game[key] = [value, Math.max(b.game[key][1] + 1, now == null ? Date.now() : now)];
  }

  function setWidgetPref(b, key, value, now) {
    if (key !== 'token' && key !== 'album') return;
    const w = b.game.widget || (b.game.widget = normWidget());
    const clean = key === 'token'
      ? (typeof value === 'string' && WIDGET_TOKEN_RE.test(value) ? value : '')
      : (typeof value === 'string' && WIDGET_ALBUM_RE.test(value) ? value : '');
    const prevT = (w[key] && w[key][1]) || 0;
    w[key] = [clean, Math.max(prevT + 1, now == null ? Date.now() : now)];
  }
  function widgetPrefs(b) {
    const w = normWidget(b && b.game && b.game.widget);
    return { token: w.token[0], album: w.album[0] };
  }

  function setOnboarded(b, on, now) {
    b.profile.onboarded = [!!on, Math.max(b.profile.onboarded[1] + 1, now == null ? Date.now() : now)];
  }
  const onboarded = b => !!(b.profile && b.profile.onboarded[0]);
  function setProfileName(b, name, now) {
    if (!b.profile) b.profile = { name: ['', 0], onboarded: [false, 0] };
    const prev = Array.isArray(b.profile.name) ? num(b.profile.name[1]) : 0;
    const clean = String(name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
    b.profile.name = [clean, Math.max(prev + 1, now == null ? Date.now() : now)];
  }
  const profileName = b => (b && b.profile && Array.isArray(b.profile.name) && typeof b.profile.name[0] === 'string' ? b.profile.name[0] : '');

  /** Viết xong 1 chữ Kanji: n +1, best = max sao */
  function recordWriting(b, ch, stars) {
    const w = b.writing[ch] || (b.writing[ch] = {});
    w.n = (w.n || 0) + 1;
    w.best = Math.min(3, Math.max(w.best || 0, Math.round(stars) || 0));
  }

  /**
   * Lộ trình học (bản 2.2): xong một chặng → path[id] = { best: % cao nhất, done: lúc xong LẦN ĐẦU, runs: số lần }.
   * Trả về true nếu là lần đầu xong chặng này.
   */
  function recordPath(b, id, pct, now) {
    if (!/^[\w-]{1,40}$/.test(String(id))) return false;
    const r = b.path[id] || (b.path[id] = {});
    const first = !r.done;
    r.best = Math.min(100, Math.max(r.best || 0, Math.round(Number(pct) || 0)));
    if (first) r.done = now || Date.now();
    r.runs = (r.runs || 0) + 1;
    return first;
  }
  const REVIEW_ROUNDS = ['match', 'abcd', 'race'];
  /** Chơi tổng hợp Mondai m: ghi lúc xong vòng ('match' | 'abcd' | 'race'). Trả về true khi vừa đủ cả 3 vòng (lần đầu chinh phục). */
  function recordReview(b, mondai, round, now) {
    const m = String(mondai);
    if (!/^[1-5]$/.test(m) || !REVIEW_ROUNDS.includes(round)) return false;
    const r = b.review[m] || (b.review[m] = {});
    const before = REVIEW_ROUNDS.every(k => r[k]);
    r[round] = Math.max(r[round] || 0, now || Date.now());
    return !before && REVIEW_ROUNDS.every(k => r[k]);
  }

  /**
   * Kỷ lục mini game theo Mondai (bản 2.1): 'race' → bestMs (ms, nhỏ hơn là tốt), 'match' → bestErr (số lỗi, 0 hợp lệ).
   * Trả về true khi là kỷ lục mới (kể cả lần đầu).
   */
  function recordGame(b, kind, mondai, value) {
    const field = kind === 'race' ? 'bestMs' : kind === 'match' ? 'bestErr' : null;
    const m = String(mondai), v = Math.round(Number(value));
    if (!field || !/^[1-5]$/.test(m) || !Number.isFinite(v) || v < 0 || (field === 'bestMs' && v === 0)) return false;
    const table = b.games[kind], row = table[m] || (table[m] = {});
    if (field in row && row[field] <= v) return false;
    row[field] = v;
    return true;
  }

  // ---------------------------------------------------------------------------
  // Đọc (giá trị suy ra)
  // ---------------------------------------------------------------------------
  const sum = c => Object.values(c || {}).reduce((s, n) => s + n, 0);

  function totals(b) {
    const t = {};
    DAILY_FIELDS.forEach(k => { t[k] = 0; });
    for (const day of Object.values(b.daily)) for (const row of Object.values(day)) DAILY_FIELDS.forEach(k => { t[k] += row[k] || 0; });
    const lastHarvest = b.game.trees.reduce((m, tr) => Math.max(m, tr.pts), 0);
    t.berryEarned = t.berry;
    t.berry = Math.max(0, t.berry - t.sb);
    t.treeRaw = Math.max(0, t.tree - lastHarvest);
    t.treePoints = Math.max(0, Math.min(TREE_GOAL, t.treeRaw));
    t.fertLeft = Math.max(0, FERT_START + t.fert - t.fu);
    return t;
  }

  function dayTotals(b, day) {
    const out = {};
    DAILY_FIELDS.forEach(k => { out[k] = 0; });
    for (const row of Object.values(b.daily[day] || {})) DAILY_FIELDS.forEach(k => { out[k] += row[k] || 0; });
    return out;
  }

  /** Số lượt học trong ngày (câu trả lời + thẻ ôn) */
  const activity = (b, day) => { const d = dayTotals(b, day); return d.a + d.v; };
  /**
   * Ngày có học (tính chuỗi ngày + nhắc học).
   * Từ game.doneFrom trở đi: phải xong ít nhất 1 mốc (daily.done). Trước đó giữ luật cũ để không làm mất chuỗi đang có:
   * có lượt (câu / thẻ), hoặc học thực ≥ 1 phút, hoặc tự viết xong chữ.
   */
  const activeDays = b => {
    const from = normDay(b.game && b.game.doneFrom);
    return new Set(Object.keys(b.daily).filter(day => {
      const d = dayTotals(b, day);
      return from && day >= from ? d.done > 0 : d.a + d.v > 0 || d.sec >= 60 || d.w > 0;
    }));
  };
  /** Bật luật "xong 1 mốc mới tính" (chỉ đặt 1 lần): đã có dữ liệu → từ ngày mai, chưa có → ngay hôm nay */
  function ensureDoneRule(b, today) {
    if (normDay(b.game.doneFrom)) return false;
    const [y, m, d] = today.split('-').map(Number);
    b.game.doneFrom = Object.keys(b.daily).length ? U.dayKey(new Date(y, m - 1, d + 1).getTime()) : today;
    return true;
  }

  function qStats(b, qid) {
    const e = b.q[qid];
    if (!e) return { n: 0, c: 0, wrong: 0, picks: {}, flag: false, last: 0, ok: false };
    const n = sum(e.n), c = sum(e.c), picks = {};
    Object.keys(e.p || {}).forEach(k => { picks[k] = sum(e.p[k]); });
    return { n, c, wrong: Math.max(0, n - c), picks, flag: !!(e.flag && e.flag[0]), last: e.last || 0, ok: !!e.ok };
  }

  const best = (b, key) => (b.sets[key] ? b.sets[key].best : null);

  // ---------------------------------------------------------------------------
  // Chuyển dữ liệu cũ
  // ---------------------------------------------------------------------------
  /**
   * Bản mẫu HTML (localStorage "chiikawa-haitrinh-n3-v1") hoặc bản tạm Bước 3 ("n3mondai-tam-v0") → bundle.
   * Bộ đếm ghi dưới thiết bị cố định `dev` ("legacy" / "tam") nên chuyển lại nhiều lần cũng không nhân đôi.
   * Bản mẫu không có id câu hỏi → chỉ giữ tổng theo ngày, EXP, berry, cây, thẻ flashcard, cài đặt.
   */
  function fromLegacy(old, dev, now) {
    const b = empty();
    if (!isObj(old)) return b;
    const t = now == null ? Date.now() : now;
    const s = isObj(old.settings) ? old.settings : {}, g = isObj(old.game) ? old.game : {};
    const events = Array.isArray(old.events) ? old.events : [];
    const focusMin = num(s.focusMin) || 25;

    Object.keys(DEFAULT_SETTINGS).forEach(k => { if (k !== 't' && s[k] !== undefined && typeof s[k] === typeof DEFAULT_SETTINGS[k]) b.settings[k] = s[k]; });
    b.settings.t = 1; // cũ hơn mọi thay đổi trên app mới
    if (g.companion) b.game.companion = [String(g.companion), 1];
    if (g.treeType) b.game.treeType = [String(g.treeType), 1];

    for (const e of events) {
      if (!isObj(e) || !/^\d{4}-\d{2}-\d{2}$/.test(e.day || '')) continue;
      if (e.kind === 'quiz') {
        addDaily(b, dev, e.day, 'a', 1);
        if (e.correct) addDaily(b, dev, e.day, 'c', 1);
        if (e.qid) {
          const choice = e.choice || null;
          const q = b.q[e.qid] || (b.q[e.qid] = { n: {}, c: {} });
          q.n[dev] = (q.n[dev] || 0) + 1;
          if (e.correct) q.c[dev] = (q.c[dev] || 0) + 1;
          else if (choice) { const p = q.p || (q.p = {}); const c = p[choice] || (p[choice] = {}); c[dev] = (c[dev] || 0) + 1; }
        }
      } else if (e.kind === 'flash') addDaily(b, dev, e.day, 'v', 1);
      else if (e.kind === 'pomo') { addDaily(b, dev, e.day, 'pc', 1); addDaily(b, dev, e.day, 'pm', num(e.minutes) || focusMin); }
    }
    // EXP, berry, cây, phân bón: ghi một lần vào ngày học đầu tiên (hoặc hôm nay)
    const firstDay = events.map(e => e && e.day).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort()[0] || U.dayKey(t);
    addDaily(b, dev, firstDay, 'exp', num(g.exp));
    addDaily(b, dev, firstDay, 'berry', num(g.berry));
    const trees = Array.isArray(g.trees) ? g.trees : [];
    addDaily(b, dev, firstDay, 'tree', trees.length * TREE_GOAL + Math.min(TREE_GOAL, num(g.treePoints)));
    const fert = Number.isFinite(+g.fert) ? +g.fert : FERT_START;
    addDaily(b, dev, firstDay, fert >= FERT_START ? 'fert' : 'fu', Math.abs(fert - FERT_START));
    b.game.trees = trees.map((tr, i) => ({ id: `${dev}-${i + 1}`, type: String((tr && tr.type) || 'sakura'), date: String((tr && tr.date) || ''), pts: (i + 1) * TREE_GOAL }));

    // Thẻ flashcard: bản mẫu {level 0–5, due}; bản tạm đã là thẻ SRS
    const cards = isObj(old.cards) ? old.cards : {};
    Object.keys(cards).forEach(id => {
      const c = cards[id];
      if (!isObj(c)) return;
      if ('level' in c) {
        const lv = Math.max(0, Math.min(5, Math.round(num(c.level))));
        b.srs[id] = Object.assign(SRS.newCard(), { d: num(c.due), i: SRS.BADGE_STEPS[lv], r: lv, t: 0 });
      } else b.srs[id] = Object.assign(SRS.newCard(), c);
    });
    // Điểm cao nhất theo đề (bản tạm Bước 3)
    if (isObj(g.bestSet)) Object.keys(g.bestSet).forEach(id => { b.sets[id] = { best: Math.min(100, num(g.bestSet[id])), runs: [] }; });
    return normalize(b);
  }

  // ---------------------------------------------------------------------------
  // Kích thước (Firestore giới hạn 1 MB mỗi tài liệu)
  // ---------------------------------------------------------------------------
  function fitSize(bundle, maxBytes) {
    let json = JSON.stringify(bundle);
    if (json.length <= maxBytes) return { bundle, json, trimmed: false };
    const b = JSON.parse(json);
    for (const id of Object.keys(b.sets)) b.sets[id].runs = b.sets[id].runs.slice(-5);
    json = JSON.stringify(b);
    const days = Object.keys(b.daily).sort();
    while (json.length > maxBytes && days.length > 60) { delete b.daily[days.shift()]; json = JSON.stringify(b); }
    return { bundle: b, json, trimmed: true };
  }

  function addCrewUsedQ(b, dev, crewId, n) {
    if (!CREW_IDS_VALID.includes(crewId) || !n) return;
    const c = b.game.crew || (b.game.crew = normCrew());
    const row = c.usedQ[crewId] || (c.usedQ[crewId] = {});
    row[dev] = (row[dev] || 0) + Math.round(n);
  }
  const crewUsedQ = (b, crewId) => sum(b && b.game && b.game.crew && b.game.crew.usedQ && b.game.crew.usedQ[crewId]);

  function addCrewItem(b, dev, crewId, n) {
    if (!CREW_IDS_VALID.includes(crewId) || !n) return;
    const c = b.game.crew || (b.game.crew = normCrew());
    const row = c.items[crewId] || (c.items[crewId] = {});
    row[dev] = (row[dev] || 0) + Math.round(n);
  }
  function spendCrewItem(b, crewId, n) {
    if (!CREW_IDS_VALID.includes(crewId) || !n) return false;
    const c = b.game.crew || (b.game.crew = normCrew());
    if (crewItemsLeft(b, crewId) < n) return false;
    c.spentItems[crewId] = (c.spentItems[crewId] || 0) + Math.round(n);
    return true;
  }
  /** Tổng số lần đã trả lời 1 câu (mọi thiết bị) — dùng tính hệ số làm lại */
  const attempts = (b, qid) => sum(b && b.q && b.q[qid] && b.q[qid].n);
  const crewItemsLeft = (b, crewId) => {
    const c = b && b.game && b.game.crew;
    if (!c) return 0;
    return Math.max(0, sum(c.items && c.items[crewId]) - ((c.spentItems && c.spentItems[crewId]) || 0));
  };

  const api = {
    SCHEMA, MIGRATIONS, TREE_GOAL, FERT_START, DEFAULT_SETTINGS, DAILY_FIELDS, WRITE_HINTS,
    empty, normalize, migrate, merge, addDaily, recordAnswer, setFlag, recordRun, setSetting, setPref, setWidgetPref, widgetPrefs, setOnboarded, onboarded, setProfileName, profileName, recordWriting, recordGame, recordPath, recordReview, REVIEW_ROUNDS,
    addCrewUsedQ, crewUsedQ, addCrewItem, spendCrewItem, crewItemsLeft,
    totals, dayTotals, attempts, activity, activeDays, ensureDoneRule, qStats, best, fromLegacy, fitSize
  };
  root.N3Progress = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
