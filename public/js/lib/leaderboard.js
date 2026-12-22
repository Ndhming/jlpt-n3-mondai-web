/**
 * Trung tâm Bảng Xếp Hạng 3 Tab — logic thuần (UMD: window.N3Leaderboard, test Node: tests/leaderboard.test.js).
 * Hỗ trợ: Tab 1 Daily Boss PK · Tab 2 Bảng Truy Nã (EXP Tuần + Level All-time) · Tab 3 Đại Hải Trình (Lộ trình 5 Đảo)
 * kèm Thẻ Mục tiêu vượt mặt (Rival Banner) và Huy hiệu Streak 🔥.
 */
(function (root) {
  'use strict';

  const UTC7_MS = 7 * 3600 * 1000;

  const ISLANDS = {
    alabasta:  { id: 'alabasta',  name: 'Alabasta',      img: 'img/islands/alabasta.webp' },
    skypiea:   { id: 'skypiea',   name: 'Skypiea',       img: 'img/islands/skypiea.webp' },
    water7:    { id: 'water7',    name: 'Water 7',       img: 'img/islands/water7.webp' },
    fishman:   { id: 'fishman',   name: 'Đảo Người Cá',  img: 'img/islands/fishman.webp' },
    wholecake: { id: 'wholecake', name: 'Đảo Bánh',      img: 'img/islands/wholecake.webp' },
    wano:      { id: 'wano',      name: 'Đảo Wano',      img: 'img/islands/wano.webp' },
    laughtale: { id: 'laughtale', name: 'Laugh Tale 👑', img: 'img/islands/wano.webp' }
  };
  const MONDAI_ISLAND = { 1: 'alabasta', 2: 'skypiea', 3: 'water7', 4: 'fishman', 5: 'wholecake' };

  const pad2 = n => String(n).padStart(2, '0');

  function shiftedUTC7(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    return new Date(d.getTime() + UTC7_MS);
  }

  function dayKeyUTC7(date) {
    const s = shiftedUTC7(date);
    return `${s.getUTCFullYear()}-${pad2(s.getUTCMonth() + 1)}-${pad2(s.getUTCDate())}`;
  }

  function prevDayKeyUTC7(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    return dayKeyUTC7(new Date(d.getTime() - 86400000));
  }

  /** ISO week theo UTC+7, định dạng YYYY-Www (VD: 2026-W51) */
  function weekKeyUTC7(date) {
    const s = shiftedUTC7(date);
    const tmp = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${pad2(weekNo)}`;
  }

  function prevWeekKeyUTC7(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    return weekKeyUTC7(new Date(d.getTime() - 7 * 86400000));
  }

  function islandFromPathStatus(pathStatus) {
    const next = pathStatus && pathStatus.next;
    if (!next || next.type === 'finished') return ISLANDS.laughtale;
    const id = MONDAI_ISLAND[next.mondai] || 'alabasta';
    return ISLANDS[id];
  }

  function computeStreak(bundle, date) {
    const daily = (bundle && bundle.daily) || {};
    const active = new Set();
    Object.keys(daily).forEach(day => {
      const devs = daily[day] || {};
      let ok = false;
      Object.values(devs).forEach(r => {
        if ((r.a || 0) > 0 || (r.v || 0) > 0 || (r.w || 0) > 0 || (r.pc || 0) > 0 || (r.sec || 0) >= 60) ok = true;
      });
      if (ok) active.add(day);
    });
    let streak = 0;
    let cur = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    if (!active.has(dayKeyUTC7(cur))) cur = new Date(cur.getTime() - 86400000);
    while (active.has(dayKeyUTC7(cur))) {
      streak++;
      cur = new Date(cur.getTime() - 86400000);
    }
    return streak;
  }

  function buildProfileSnapshot(bundle, db, userMeta, now) {
    const P = root.N3Progress || (typeof require === 'function' ? require('./progress.js') : null);
    const E = root.N3Economy || (typeof require === 'function' ? require('./economy.js') : null);
    const PathLib = root.N3Path || (typeof require === 'function' ? require('./path.js') : null);

    const totals = P ? P.totals(bundle) : { exp: 0 };
    const totalExp = Math.max(0, Math.round(totals.exp || 0));
    const lv = E ? E.levelInfo(totalExp).level : 1;

    let pathDone = 0, pathTotal = 40, reviewDone = 0, pathAvgBest = 0, islandId = 'alabasta';
    if (PathLib && db && db.mondai) {
      const pMap = PathLib.buildPath(db);
      const st = PathLib.status(pMap, bundle);
      islandId = islandFromPathStatus(st).id;
      let sumBest = 0;
      pathTotal = 0;
      [1, 2, 3, 4, 5].forEach(m => {
        const entry = st.mondai[m];
        if (!entry) return;
        pathTotal += entry.total;
        pathDone += entry.done;
        reviewDone += entry.rounds;
        entry.stages.forEach(s => { if (s.state === 'done') sumBest += (s.best || 0); });
      });
      pathAvgBest = pathDone > 0 ? Math.round(sumBest / pathDone) : 0;
    }

    const pathUnits = pathDone + reviewDone;
    const pathRankScore = pathUnits * 1000 + pathAvgBest;
    const rankings = (bundle && bundle.game && bundle.game.rankings) || {};
    const pathUnitsAt = rankings.pathUnitsAt || {};
    const ts = now == null ? Date.now() : now;
    const pathCompletedAt = pathUnits > 0 ? (Number(pathUnitsAt[String(pathUnits)]) || ts) : ts;

    const crewState = (bundle && bundle.game && bundle.game.crew) || {};
    const crew = (Array.isArray(crewState.active) && crewState.active[0]) || (bundle && bundle.game && Array.isArray(bundle.game.companion) && bundle.game.companion[0]) || 'luffy';
    const stage = Math.max(1, Math.min(2, Number(crewState.stages && crewState.stages[crew]) || 1));
    const streak = computeStreak(bundle, ts);

    return {
      name: String((userMeta && userMeta.name) || 'Hải tặc N3').slice(0, 40),
      crew,
      stage,
      level: lv,
      totalExp,
      pathDone,
      pathTotal,
      reviewDone,
      pathUnits,
      pathAvgBest,
      pathRankScore,
      pathCompletedAt,
      islandId,
      streak,
      updatedAt: ts
    };
  }

  function sortVoyageRows(rows) {
    return (Array.isArray(rows) ? rows.slice() : []).sort((a, b) =>
      (b.pathRankScore || 0) - (a.pathRankScore || 0)
      || (a.pathCompletedAt || Infinity) - (b.pathCompletedAt || Infinity)
      || (b.totalExp || 0) - (a.totalExp || 0)
    );
  }

  function metricOf(row, mode) {
    if (!row) return 0;
    if (mode === 'boss') return Number(row.damage) || 0;
    if (mode === 'weeklyExp') return Number(row.exp) || 0;
    if (mode === 'level') return Number(row.totalExp) || 0;
    if (mode === 'voyage') return Number(row.pathUnits != null ? row.pathUnits : row.pathDone) || 0;
    return 0;
  }

  const UNIT_LABEL = { boss: 'Damage', weeklyExp: 'EXP', level: 'EXP', voyage: 'chặng' };

  function calcRivalHint(rows, myUid, mode) {
    const list = Array.isArray(rows) ? rows : [];
    const idx = list.findIndex(r => r && r.uid === myUid);
    const unitLabel = UNIT_LABEL[mode] || 'điểm';
    if (idx < 0) {
      return { status: 'unranked', targetName: '', gap: 0, unitLabel, myRank: 0, nextRank: list.length + 1 };
    }
    if (idx === 0) {
      const second = list[1];
      const gap = second ? Math.max(0, metricOf(list[0], mode) - metricOf(second, mode)) : 0;
      return { status: 'leading', targetName: second ? second.name : '', gap, unitLabel, myRank: 1, nextRank: 1 };
    }
    const target = list[idx - 1];
    const gap = Math.max(1, metricOf(target, mode) - metricOf(list[idx], mode));
    return { status: 'chase', targetName: target.name || 'Đối thủ', gap, unitLabel, myRank: idx + 1, nextRank: idx };
  }

  function calcWeeklyExpReward(rank) {
    if (rank === 1) return { berry: 25, badge: '🔥 Học bá tuần' };
    if (rank === 2) return { berry: 15, badge: '' };
    if (rank === 3) return { berry: 10, badge: '' };
    return { berry: 0, badge: '' };
  }

  function calcBossRankReward(rank) {
    if (rank === 1) return { berry: 35, items: 1, badge: '👑 Top Boss ngày' };
    if (rank === 2) return { berry: 20, items: 0, badge: '' };
    if (rank === 3) return { berry: 10, items: 0, badge: '' };
    return { berry: 0, items: 0, badge: '' };
  }

  const api = {
    ISLANDS,
    dayKeyUTC7, prevDayKeyUTC7, weekKeyUTC7, prevWeekKeyUTC7,
    islandFromPathStatus, computeStreak, buildProfileSnapshot,
    sortVoyageRows, calcRivalHint, calcWeeklyExpReward, calcBossRankReward
  };
  root.N3Leaderboard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
