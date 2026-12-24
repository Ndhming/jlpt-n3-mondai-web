/**
 * Super Saiyan Admin Sandbox — logic thuần (UMD: window.N3Admin, test Node: tests/admin.test.js).
 * Không lưu mật khẩu dạng chữ trần (chỉ lưu SHA-256 có muối).
 * Chuyên chỉnh thông số tiến độ, nạp Preset 1 bấm, fill data ảo cho mọi màn hình và tạo BXH mẫu 3 Tab.
 */
(function (root) {
  'use strict';

  const req = name => (typeof require === 'function' ? require(name) : null);
  const U = root.N3Util || req('./util.js');
  const P = root.N3Progress || req('./progress.js');
  const E = root.N3Economy || req('./economy.js');
  const C = root.N3Crew || req('./crew.js');
  const SRS = root.N3SRS || req('./srs.js');
  const Albums = root.N3Albums || req('./albums.js');
  const Path = root.N3Path || req('./path.js');
  const LB = root.N3Leaderboard || req('./leaderboard.js');

  const PASS_SALT = 'n3-ssj-v1:';
  const PASS_HASH = '006da65a0d42f4d62d97fc38be883f1c13fa795fbca2c222d3d9cd79fef4d928';
  const DAY_MS = 86400000;

  // ---------------------------------------------------------------------------
  // SHA-256 thuần JS (đồng bộ, chạy được trên cả HTTP thường lẫn HTTPS và Node)
  // ---------------------------------------------------------------------------
  const K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function sha256(str) {
    const bytes = utf8Bytes(String(str));
    const bitLen = bytes.length * 8;
    const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(totalLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < totalLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(x => x.toString(16).padStart(8, '0')).join('');
  }

  function verifyPasscode(input) {
    const clean = String(input || '').trim().toLowerCase();
    if (!clean) return false;
    return sha256(PASS_SALT + clean) === PASS_HASH;
  }

  function isLocalHost(hostname) {
    const h = String(hostname || '').toLowerCase();
    return h === '' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
  }

  // ---------------------------------------------------------------------------
  // Tính toán & chỉnh sửa thông số chính xác
  // ---------------------------------------------------------------------------
  function toDate(now) {
    return now instanceof Date ? now : new Date(now == null ? Date.now() : now);
  }
  function shiftDayKey(now, offsetDays) {
    const d = new Date(toDate(now).getTime() + offsetDays * DAY_MS);
    return U.dayKey(d);
  }

  function expForTotalLevel(targetLv) {
    const lv = Math.max(1, Math.min(99, Math.floor(Number(targetLv) || 1)));
    let sum = 0;
    for (let i = 1; i < lv; i++) sum += E.expForLevel(i);
    return sum;
  }

  function clearDailyField(b, field) {
    Object.keys(b.daily || {}).forEach(day => {
      Object.keys(b.daily[day] || {}).forEach(dev => {
        if (b.daily[day][dev] && field in b.daily[day][dev]) delete b.daily[day][dev][field];
      });
    });
  }

  function setExactExp(b, dev, targetExp, now) {
    const target = Math.max(0, Math.round(Number(targetExp) || 0));
    clearDailyField(b, 'exp');
    if (target > 0) P.addDaily(b, dev, U.dayKey(toDate(now)), 'exp', target);
    return b;
  }

  function setExactLevel(b, dev, targetLv, now) {
    return setExactExp(b, dev, expForTotalLevel(targetLv), now);
  }

  function setExactBerry(b, dev, targetBerry, now) {
    const target = Math.max(0, Math.round(Number(targetBerry) || 0));
    clearDailyField(b, 'berry');
    clearDailyField(b, 'sb');
    if (target > 0) P.addDaily(b, dev, U.dayKey(toDate(now)), 'berry', target);
    return b;
  }

  function setExactStreak(b, dev, streakDays, now) {
    const n = Math.max(0, Math.min(365, Math.floor(Number(streakDays) || 0)));
    const base = toDate(now);
    // Xóa dấu hoạt động cũ để chuỗi ngày khớp đúng con số mong muốn
    ['a', 'c', 'v', 'sec', 'w', 'done'].forEach(f => clearDailyField(b, f));
    for (let i = 0; i < n; i++) {
      const dk = shiftDayKey(base, -i);
      const qCount = 8 + ((i * 3) % 10);
      P.addDaily(b, dev, dk, 'a', qCount);
      P.addDaily(b, dev, dk, 'c', Math.max(1, qCount - 1));
      P.addDaily(b, dev, dk, 'v', 4 + (i % 6));
      P.addDaily(b, dev, dk, 'sec', 300 + (i % 5) * 180);
      P.addDaily(b, dev, dk, 'done', 1);
    }
    return b;
  }

  function unlockAllCrew(b, dev, opts = {}) {
    const stage = opts.stage === 1 ? 1 : 2;
    const t = toDate(opts.now).getTime();
    const cs = b.game.crew;
    cs.unlocked = C.CREW_ROSTER.map(c => c.id);
    cs.npcs = C.NPC_ROSTER.map(n => n.id);
    cs.npcClaimed = true;
    if (!cs.npc[0]) cs.npc = ['law', t];
    C.CREW_ROSTER.forEach(c => {
      cs.stages[c.id] = stage;
      if (P.crewItemsLeft(b, c.id) < 10) P.addCrewItem(b, dev, c.id, 10);
      if (P.crewUsedQ(b, c.id) < 60) P.addCrewUsedQ(b, dev, c.id, 60);
    });
    cs.unlockSeen = { crew: true, rank: true, boss: true };
    return b;
  }

  function prepareEvolution(b, dev, crewId, now) {
    const id = C.crewById(crewId) ? crewId : 'luffy';
    const t = toDate(now).getTime();
    const cs = b.game.crew;
    if (!cs.unlocked.includes(id)) cs.unlocked.push(id);
    cs.stages[id] = 1;
    cs.active = [id, Math.max((cs.active && cs.active[1]) || 0, t) + 1];
    cs.unlockSeen.crew = true;
    const req = C.EVOLVE_REQ || { questions: 60, items: 6, berry: 500 };
    const needQ = Math.max(0, req.questions - P.crewUsedQ(b, id));
    if (needQ > 0) P.addCrewUsedQ(b, dev, id, needQ);
    const needItems = Math.max(0, req.items - P.crewItemsLeft(b, id));
    if (needItems > 0) P.addCrewItem(b, dev, id, needItems);
    const curBerry = P.totals(b).berry;
    if (curBerry < req.berry + 500) {
      P.addDaily(b, dev, U.dayKey(toDate(now)), 'berry', req.berry + 500 - curBerry);
    }
    return b;
  }

  function setTreeStage(b, dev, type, stage, now) {
    const tType = E.TREE_IDS.includes(type) ? type : 'sakura';
    const st = Math.max(1, Math.min(7, Math.floor(Number(stage) || 1)));
    const goal = E.treeGoal(tType);
    const pctMap = { 1: 0.05, 2: 0.20, 3: 0.36, 4: 0.54, 5: 0.72, 6: 0.90, 7: 1.0 };
    const wantRaw = Math.ceil(goal * pctMap[st]);
    const lastHarvest = b.game.trees.length ? b.game.trees[b.game.trees.length - 1].pts : 0;
    if (!b.game.unlocks.includes(tType)) b.game.unlocks.push(tType);
    P.setPref(b, 'treeType', tType, toDate(now).getTime());
    clearDailyField(b, 'tree');
    P.addDaily(b, dev, U.dayKey(toDate(now)), 'tree', lastHarvest + wantRaw);
    return b;
  }

  function completeIslands(b, db, mondaiList, now) {
    const t = toDate(now).getTime();
    const list = (Array.isArray(mondaiList) ? mondaiList : [1, 2, 3, 4, 5]).map(Number).filter(m => m >= 1 && m <= 5);
    if (!db) return b;
    list.forEach(m => {
      const ids = typeof db.allSetIds === 'function' ? db.allSetIds(m) : [];
      ids.forEach((sid, idx) => {
        const score = 9 + (idx % 2);
        P.recordRun(b, sid, { id: `adm-${sid}`, t: t - (idx + 1) * 60000, score, total: 10, ms: 42000 });
      });
      // Đánh dấu xong vòng tổng hợp Mondai
      P.REVIEW_ROUNDS.forEach(r => P.recordReview(b, m, r, t));
    });
    // Đánh dấu xong các chặng Lộ trình tương ứng nếu có N3Path
    if (Path && typeof Path.buildPath === 'function') {
      try {
        const stages = Path.buildPath(db) || [];
        stages.forEach(st => {
          if (list.includes(Number(st.mondai))) P.recordPath(b, st.id, 95, t);
        });
      } catch { /* bỏ qua nếu db tối giản trong test */ }
    }
    return b;
  }

  function fillMockActivity(b, dev, db, now, opts = {}) {
    const base = toDate(now);
    const t = base.getTime();
    const days = Math.max(1, Math.min(30, Number(opts.days) || 14));
    for (let i = 0; i < days; i++) {
      const dk = shiftDayKey(base, -i);
      const a = 10 + ((i * 5) % 16);
      const c = Math.max(6, a - (i % 4));
      P.addDaily(b, dev, dk, 'a', a);
      P.addDaily(b, dev, dk, 'c', c);
      P.addDaily(b, dev, dk, 'v', 6 + (i % 8));
      P.addDaily(b, dev, dk, 'sec', 600 + (i % 4) * 300);
      P.addDaily(b, dev, dk, 'done', 1);
      if (i % 2 === 0) {
        P.addDaily(b, dev, dk, 'pc', 1);
        P.addDaily(b, dev, dk, 'pm', 25);
      }
      if (i % 3 === 0) P.addDaily(b, dev, dk, 'w', 2);
    }

    if (db && db.questions && db.questions.size) {
      const allQs = [...db.questions.values()];
      // Tạo 8 câu sai & 6 câu đánh dấu để màn Ôn tập & Nhật ký có sẵn dữ liệu
      allQs.slice(0, 8).forEach((q, idx) => {
        const wrongChoice = q.answer === 1 ? 2 : 1;
        P.recordAnswer(b, dev, q.id, wrongChoice, false, t - (idx + 1) * 30000);
      });
      allQs.slice(4, 10).forEach((q, idx) => {
        P.setFlag(b, q.id, true, t - (idx + 1) * 10000);
      });
    }

    if (db && db.vocab && db.vocab.size) {
      const allV = [...db.vocab.values()];
      // 15 thẻ Flashcard (10 thẻ đến hạn ôn ngay, 5 thẻ đã thuộc mức cao)
      allV.slice(0, 15).forEach((v, idx) => {
        if (idx < 10) {
          b.srs[v.id] = SRS ? SRS.newCard(t - 3600000) : { d: t - 3600000, i: 0, e: 2.5, r: 0, l: 0, t };
        } else {
          b.srs[v.id] = { d: t + 7 * DAY_MS, i: 7, e: 2.5, r: 4, l: 0, t };
        }
      });
      // 2 Album mẫu
      if (Albums && typeof Albums.create === 'function') {
        const ids1 = allV.slice(0, 8).map(v => v.id);
        const ids2 = allV.slice(8, 16).map(v => v.id);
        const a1 = Albums.create(b.albums, 'Từ N3 hay nhầm (Mẫu)', t);
        if (a1 && ids1.length) Albums.addMany(b.albums, a1, ids1, t);
        const a2 = Albums.create(b.albums, 'Kanji Wano ưu tiên (Mẫu)', t + 1000);
        if (a2 && ids2.length) Albums.addMany(b.albums, a2, ids2, t + 1000);
      }
    }

    // Vườn cây mẫu
    E.TREE_IDS.forEach(id => { if (!b.game.unlocks.includes(id)) b.game.unlocks.push(id); });
    if (opts.fourSeasons) {
      let pts = 0;
      b.game.trees = E.TREE_IDS.map((type, idx) => {
        pts += E.treeGoal(type);
        return { id: `adm-tree-${idx + 1}`, type, date: shiftDayKey(base, -(10 - idx * 2)), pts };
      });
      b.game.seasons = true;
      setTreeStage(b, dev, 'maple', 7, base);
    } else if (!b.game.trees.length) {
      const g = E.treeGoal('sakura');
      b.game.trees = [{ id: 'adm-tree-1', type: 'sakura', date: shiftDayKey(base, -5), pts: g }];
      setTreeStage(b, dev, 'orange', 5, base);
    }
    P.addDaily(b, dev, U.dayKey(base), 'fert', 5);
    return b;
  }

  function buildMockLeaderboard(now) {
    const d = toDate(now);
    const dk = LB ? LB.dayKeyUTC7(d) : U.dayKey(d);
    const wk = LB ? LB.weekKeyUTC7(d) : '2026-W51';
    return {
      boss: {
        [dk]: [
          { uid: 'mock-zoro', name: 'Roronoa Zoro', crew: 'zoro', stage: 2, damage: 18450, correct: 15, defeated: true, streak: 32 },
          { uid: 'mock-law', name: 'Trafalgar Law', crew: 'robin', stage: 2, damage: 16200, correct: 15, defeated: true, streak: 19 },
          { uid: 'mock-nami', name: 'Nami Hoa Tiêu', crew: 'nami', stage: 2, damage: 14100, correct: 14, defeated: true, streak: 14 },
          { uid: 'mock-sanji', name: 'Vinsmoke Sanji', crew: 'sanji', stage: 1, damage: 11850, correct: 13, defeated: true, streak: 8 },
          { uid: 'mock-chopper', name: 'Chopper Bác Sĩ', crew: 'chopper', stage: 1, damage: 9400, correct: 11, defeated: false, streak: 5 },
          { uid: 'mock-usopp', name: 'God Usopp', crew: 'usopp', stage: 1, damage: 7200, correct: 9, defeated: false, streak: 2 }
        ]
      },
      expWeeks: {
        [wk]: [
          { uid: 'mock-zoro', name: 'Roronoa Zoro', crew: 'zoro', stage: 2, exp: 3420, level: 16, streak: 32 },
          { uid: 'mock-nami', name: 'Nami Hoa Tiêu', crew: 'nami', stage: 2, exp: 2680, level: 13, streak: 14 },
          { uid: 'mock-law', name: 'Trafalgar Law', crew: 'robin', stage: 2, exp: 2150, level: 11, streak: 19 },
          { uid: 'mock-sanji', name: 'Vinsmoke Sanji', crew: 'sanji', stage: 1, exp: 1640, level: 9, streak: 8 },
          { uid: 'mock-chopper', name: 'Chopper Bác Sĩ', crew: 'chopper', stage: 1, exp: 1120, level: 6, streak: 5 }
        ]
      },
      profiles: [
        { uid: 'mock-zoro', name: 'Roronoa Zoro', crew: 'zoro', stage: 2, level: 16, totalExp: expForTotalLevel(16), pathDone: 38, pathTotal: 40, pathUnits: 41, pathAvgBest: 97, pathRankScore: 41097, pathCompletedAt: 1000, islandId: 'wano', streak: 32 },
        { uid: 'mock-nami', name: 'Nami Hoa Tiêu', crew: 'nami', stage: 2, level: 13, totalExp: expForTotalLevel(13), pathDone: 31, pathTotal: 40, pathUnits: 34, pathAvgBest: 94, pathRankScore: 34094, pathCompletedAt: 2000, islandId: 'wholecake', streak: 14 },
        { uid: 'mock-law', name: 'Trafalgar Law', crew: 'robin', stage: 2, level: 11, totalExp: expForTotalLevel(11), pathDone: 25, pathTotal: 40, pathUnits: 27, pathAvgBest: 92, pathRankScore: 27092, pathCompletedAt: 3000, islandId: 'fishman', streak: 19 },
        { uid: 'mock-sanji', name: 'Vinsmoke Sanji', crew: 'sanji', stage: 1, level: 9, totalExp: expForTotalLevel(9), pathDone: 17, pathTotal: 40, pathUnits: 19, pathAvgBest: 89, pathRankScore: 19089, pathCompletedAt: 4000, islandId: 'water7', streak: 8 },
        { uid: 'mock-chopper', name: 'Chopper Bác Sĩ', crew: 'chopper', stage: 1, level: 6, totalExp: expForTotalLevel(6), pathDone: 10, pathTotal: 40, pathUnits: 11, pathAvgBest: 86, pathRankScore: 11086, pathCompletedAt: 5000, islandId: 'skypiea', streak: 5 }
      ]
    };
  }

  function buildPreset(name, dev, db, now) {
    const base = toDate(now);
    const t = base.getTime();
    const b = P.empty();
    P.setOnboarded(b, true, t);

    if (name === 'rookie') {
      return P.normalize(b);
    }

    if (name === 'mid') {
      fillMockActivity(b, dev, db, base, { days: 7 });
      completeIslands(b, db, [1], base);
      setExactLevel(b, dev, 4, base);
      setExactBerry(b, dev, 3200, base);
      prepareEvolution(b, dev, 'luffy', base);
      b.game.crew.npcs = ['law', 'ace'];
      b.game.crew.npc = ['law', t];
      b.game.crew.npcClaimed = true;
      b.game.crew.unlockSeen = { crew: true, rank: true, boss: false };
      return P.normalize(b);
    }

    if (name === 'king') {
      fillMockActivity(b, dev, db, base, { days: 14, fourSeasons: true });
      setExactStreak(b, dev, 35, base);
      completeIslands(b, db, [1, 2, 3, 4, 5], base);
      unlockAllCrew(b, dev, { stage: 2, now: base });
      setExactLevel(b, dev, 25, base);
      setExactBerry(b, dev, 99999, base);
      b.game.boss.wins = 12;
      b.game.boss.bestDmg = 19800;
      b.game.boss.defeatedIds = ['buggy', 'crocodile', 'enel', 'caesar', 'doflamingo', 'bigmom', 'kaido'];
      return P.normalize(b);
    }

    // Mặc định: 'ready' — Đầy đủ để test (Lv.10 · 20.000 Berry · 14 ngày data · mở hết tính năng)
    fillMockActivity(b, dev, db, base, { days: 14 });
    completeIslands(b, db, [1, 2, 3], base);
    unlockAllCrew(b, dev, { stage: 1, now: base });
    b.game.crew.stages.zoro = 2; // 1 NV đã lên Stage 2 để xem đối chiếu, còn Luffy sẵn sàng tiến hóa
    prepareEvolution(b, dev, 'luffy', base);
    setExactLevel(b, dev, 10, base);
    setExactBerry(b, dev, 20000, base);
    b.game.boss.wins = 3;
    b.game.boss.bestDmg = 13500;
    b.game.boss.defeatedIds = ['buggy', 'crocodile', 'enel'];
    return P.normalize(b);
  }

  const api = {
    sha256,
    verifyPasscode,
    isLocalHost,
    expForTotalLevel,
    setExactExp,
    setExactLevel,
    setExactBerry,
    setExactStreak,
    unlockAllCrew,
    prepareEvolution,
    setTreeStage,
    completeIslands,
    fillMockActivity,
    buildMockLeaderboard,
    buildPreset
  };
  root.N3Admin = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
