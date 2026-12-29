/**
 * Daily Boss Challenge — logic thuần (UMD: window.N3Boss, test Node: tests/boss.test.js).
 * 7 Boss xoay tua cố định T2→CN (Full Sprite idle/hurt/ko), khung giờ vàng UTC+7,
 * Pop-up đếm ngược, 6 NPC Boosters (gồm Jinbei Safe Skip), công thức Damage kiểu Kahoot & thưởng chống lạm phát.
 */
(function (root) {
  'use strict';

  const UTC7_MS = 7 * 3600 * 1000;
  const QUESTION_TIME_SEC = 20;
  const DAILY_MAX_TRIES = 3;
  const BOSS_HP_STEPS = 15;
  const WINDOWS = [
    { id: 'noon', label: 'Ca Trưa', startMin: 12 * 60, endMin: 13 * 60 + 30 },
    { id: 'night', label: 'Ca Tối', startMin: 19 * 60 + 30, endMin: 22 * 60 }
  ];

  const ARENA_BACKGROUNDS = [
    'img/boss/arena/arena-sea-day.webp',
    'img/boss/arena/arena-onigashima.webp'
  ];

  function pickRandomArena(rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const idx = Math.min(ARENA_BACKGROUNDS.length - 1, Math.max(0, Math.floor(r() * ARENA_BACKGROUNDS.length)));
    return ARENA_BACKGROUNDS[idx];
  }

  const HERO_ANIMATIONS = {
    'luffy:1': {
      idle: 'img/boss/hero/luffy-s1-idle.webp',
      atk1: 'img/boss/hero/luffy-s1-atk-1.webp',
      atk2: 'img/boss/hero/luffy-s1-atk-2.webp',
      atk3: 'img/boss/hero/luffy-s1-atk-3.webp',
      hurt1: 'img/boss/hero/luffy-s1-hurt-1.webp',
      hurt2: 'img/boss/hero/luffy-s1-hurt-2.webp',
      recover: 'img/boss/hero/luffy-s1-recover.webp',
      win: 'img/boss/hero/luffy-s1-win.webp'
    }
  };

  // Kiểm tra nhân vật có bộ sprite animation riêng hay không
  function hasOwnHeroFrames(crewId) {
    return !!(HERO_ANIMATIONS[`${crewId}:1`] || HERO_ANIMATIONS[`${crewId}:2`]);
  }

  // Stage 2 chưa có bộ frame riêng → dùng tạm Stage 1; thành viên chưa có bộ sprite riêng → mặc định dùng bộ sprite động của Luffy S1
  function heroFrames(crewId, stage = 1) {
    return HERO_ANIMATIONS[`${crewId}:${stage}`] || HERO_ANIMATIONS[`${crewId}:1`] || HERO_ANIMATIONS['luffy:1'] || null;
  }

  // Mất máu còn tim -> Hurt 1; mất hết 3 tim (0 tim) -> Hurt 2 (choáng mắt xoáy thua trận)
  function heroHurtFrame(heartsAfterHit) {
    return Number(heartsAfterHit) <= 0 ? 'hurt2' : 'hurt1';
  }

  const makeBoss = (dayOfWeek, id, name, title, hp, tier, dayType, quote, frames = null) => ({
    dayOfWeek, id, name, title, hp, tier, dayType, quote,
    arena: tier === 'yonko' ? 'img/boss/arena/arena-onigashima.webp' : 'img/boss/arena/arena-sea-day.webp',
    sprites: {
      idle: `img/boss/${id}-idle.webp`,
      hurt: `img/boss/${id}-hurt.webp`,
      ko: `img/boss/${id}-ko.webp`
    },
    frames
  });

  const BUGGY_FRAMES = {
    idle: 'img/boss/buggy-idle.webp',
    atk1: 'img/boss/buggy-atk-1.webp',
    atk2: 'img/boss/buggy-atk-2.webp',
    atk3: 'img/boss/buggy-atk-3.webp',
    hurt1: 'img/boss/buggy-hurt-1.webp',
    hurt2: 'img/boss/buggy-hurt-2.webp',
    recover: 'img/boss/buggy-recover.webp',
    rage: 'img/boss/buggy-rage.webp',
    ko: 'img/boss/buggy-ko.webp'
  };

  // Thứ tự T2 (1) → CN (0)
  const BOSS_ROSTER = [
    makeBoss(1, 'buggy', 'Buggy', 'Hề Tứ Hoàng (T2)', 10500, 'normal', 'normal', 'Bara Bara! Đừng hòng đoán đúng Kanji của ta!', BUGGY_FRAMES),
    makeBoss(2, 'crocodile', 'Crocodile', 'Chúa Tể Sa Mạc (T3)', 10500, 'normal', 'normal', 'Bão cát Alabasta sẽ thổi bay trí nhớ của ngươi!'),
    makeBoss(3, 'enel', 'Enel', 'Thần Sấm Skypiea (T4)', 10500, 'normal', 'normal', '200 triệu Volt! Trả lời chậm là ăn sét ngay!'),
    makeBoss(4, 'caesar', 'Caesar', 'Nhà Khoa Học Điên (T5)', 10500, 'normal', 'normal', 'Shulololo! Đề từ vựng độc quyền của ta đây!'),
    makeBoss(5, 'doflamingo', 'Doflamingo', 'Thiên Dạ Xoa (T6)', 10500, 'normal', 'normal', 'Fuffuffu! Xem ngươi thoát khỏi Lồng Chim N3 thế nào!'),
    makeBoss(6, 'bigmom', 'Big Mom', 'Tứ Hoàng Đảo Bánh (T7)', 12000, 'yonko', 'saturday', 'Mamamama! Nộp từ vựng hay nộp Tim đây?'),
    makeBoss(0, 'kaido', 'Kaido', 'Sinh Vật Mạnh Nhất (CN)', 13500, 'yonko', 'sunday', 'Worororo! Chỉ kẻ học chắc N3 mới trụ nổi Đảo Quỷ!')
  ];

  // Boss chỉ ra trận khi đã có đủ ảnh (bộ frame). Chưa đủ → ngày đó gặp Buggy (PO chốt 21/12/2026).
  const isBossReady = b => !!(b && b.frames);

  // NPC: 1 nguồn duy nhất là N3Crew.NPC_ROSTER (lib/crew.js). Ở đây chỉ thêm ảnh riêng của Đấu Boss.
  const Crew = root.N3Crew || (typeof require === 'function' ? require('./crew.js') : null);
  const fromRoster = n => ({
    id: n.id, name: n.name, skill: n.booster, short: n.short, icon: n.icon, uses: n.uses,
    desc: n.desc, callout: n.callout, accent: n.color, vfx: n.vfx || '',
    sprite: `img/npc/${n.id}.webp`,
    boosterIcon: `img/boss/booster/icon-booster-${n.id}.webp`,
    cameoFrames: {
      enter: `img/boss/npc/${n.id}-enter.webp`,
      cast: `img/boss/npc/${n.id}-cast.webp`,
      exit: `img/boss/npc/${n.id}-exit.webp`
    }
  });

  const NPC_BOOSTERS = ((Crew && Crew.NPC_ROSTER) || []).map(fromRoster);

  function ragePercent(combo) {
    const c = Math.max(0, Math.floor(Number(combo) || 0));
    if (c === 0) return 0;
    const mod = c % 3;
    return mod === 0 ? 100 : Math.round((mod / 3) * 100);
  }

  function utc7Parts(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    const shifted = new Date(d.getTime() + UTC7_MS);
    return {
      y: shifted.getUTCFullYear(),
      m: shifted.getUTCMonth() + 1,
      d: shifted.getUTCDate(),
      dow: shifted.getUTCDay(),
      hh: shifted.getUTCHours(),
      mm: shifted.getUTCMinutes(),
      ss: shifted.getUTCSeconds(),
      ms: shifted.getUTCMilliseconds()
    };
  }

  function scheduledBossForDay(dayKey) {
    let dow;
    if (typeof dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
      const [y, m, d] = dayKey.split('-').map(Number);
      dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    } else {
      dow = utc7Parts(dayKey).dow;
    }
    return BOSS_ROSTER.find(b => b.dayOfWeek === dow) || BOSS_ROSTER[0];
  }
  /** Boss thật sự ra trận hôm nay: Boss theo lịch nếu đủ ảnh, không thì Buggy */
  function bossForDay(dayKey) {
    const b = scheduledBossForDay(dayKey);
    return isBossReady(b) ? b : (BOSS_ROSTER.find(isBossReady) || BOSS_ROSTER[0]);
  }

  function windowStatus(date) {
    const p = utc7Parts(date);
    const secOfDay = p.hh * 3600 + p.mm * 60 + p.ss;
    for (const w of WINDOWS) {
      const sSec = w.startMin * 60;
      const eSec = w.endMin * 60;
      if (secOfDay >= sSec && secOfDay < eSec) {
        return { open: true, window: w, remainingMs: (eSec - secOfDay) * 1000, nextInMs: 0, nextWindow: w };
      }
    }
    for (const w of WINDOWS) {
      const sSec = w.startMin * 60;
      if (secOfDay < sSec) {
        return { open: false, window: null, remainingMs: 0, nextInMs: (sSec - secOfDay) * 1000, nextWindow: w };
      }
    }
    const first = WINDOWS[0];
    const nextInSec = (24 * 3600 - secOfDay) + first.startMin * 60;
    return { open: false, window: null, remainingMs: 0, nextInMs: nextInSec * 1000, nextWindow: first };
  }

  const isWindowOpen = date => windowStatus(date).open;

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = n => String(n).padStart(2, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function canEnterBoss({ level = 1, completedSets = 0, playedToday = false, playsToday } = {}) {
    const count = playsToday != null ? Math.max(0, Math.floor(Number(playsToday) || 0)) : (playedToday ? DAILY_MAX_TRIES : 0);
    const remaining = Math.max(0, DAILY_MAX_TRIES - count);
    if (level < 5) return { ok: false, reason: 'level', remaining, message: 'Cần đạt tối thiểu Lv.5 để mở khóa Daily Boss.' };
    if (completedSets < 3) return { ok: false, reason: 'sets', remaining, message: 'Cần hoàn thành tối thiểu 3 bộ đề hoặc 3 chặng Lộ trình.' };
    if (remaining <= 0) return { ok: false, reason: 'played', remaining: 0, message: `Bạn đã dùng hết ${DAILY_MAX_TRIES}/${DAILY_MAX_TRIES} lượt Đấu Boss hôm nay. Hẹn gặp lại ngày mai!` };
    return { ok: true, reason: '', remaining, message: '' };
  }

  function shouldShowBossPopup({ date, level = 1, completedSets = 0, playedToday = false, playsToday, inQuiz = false, dismissed = false } = {}) {
    if (inQuiz || dismissed) return false;
    if (!canEnterBoss({ level, completedSets, playedToday, playsToday }).ok) return false;
    return isWindowOpen(date);
  }

  function shuffle(list, rng) {
    const a = list.slice();
    const r = typeof rng === 'function' ? rng : Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function sumObj(o) {
    if (!o || typeof o !== 'object') return 0;
    return Object.values(o).reduce((s, v) => s + (Number(v) || 0), 0);
  }

  function buildBossDeck(db, bundle, count = 15, rng = Math.random) {
    const allQs = [];
    const byId = new Map();
    const mondaiMap = (db && db.mondai) || {};
    Object.keys(mondaiMap).forEach(m => {
      const entry = mondaiMap[m];
      (entry && entry.sets || []).forEach(set => {
        (set.questions || []).forEach(q => {
          if (q && q.id && !byId.has(q.id)) { byId.set(q.id, q); allQs.push(q); }
        });
      });
    });

    const qRec = (bundle && bundle.q) || {};
    const wrongList = [];
    const staleList = [];
    const seenIds = new Set();

    Object.keys(qRec).forEach(qid => {
      const q = byId.get(qid);
      if (!q) return;
      const r = qRec[qid];
      const n = sumObj(r.n), c = sumObj(r.c);
      if (n <= 0) return;
      seenIds.add(qid);
      const wrong = Math.max(0, n - c);
      if (wrong > 0) wrongList.push({ q, wrong, ok: !!r.ok, last: Number(r.last) || 0 });
      else staleList.push({ q, last: Number(r.last) || 0 });
    });

    wrongList.sort((a, b) => (a.ok === b.ok ? b.wrong - a.wrong : a.ok ? 1 : -1));
    staleList.sort((a, b) => a.last - b.last);

    const picked = [];
    const used = new Set();
    const take = (arr, limit) => {
      for (const item of arr) {
        if (picked.length >= count || limit <= 0) break;
        const q = item.q || item;
        if (!used.has(q.id)) { used.add(q.id); picked.push(q); limit--; }
      }
    };

    const nWrong = Math.round(count * 0.4);
    const nStale = Math.round(count * 0.4);
    take(wrongList, nWrong);
    take(staleList, nStale);

    const randomPool = shuffle(allQs.filter(q => seenIds.has(q.id) && !used.has(q.id)), rng);
    take(randomPool, count - picked.length);

    if (picked.length < count) {
      const fallback = shuffle(allQs.filter(q => !used.has(q.id)), rng);
      take(fallback, count - picked.length);
    }

    return shuffle(picked, rng);
  }

  const TICK_FROM_SEC = 5;
  /** Giây cần kêu tích tắc (5→1), 0 = không kêu. `last` = giây đã kêu gần nhất của câu này */
  function countdownTick(elapsedSec, totalSec, last) {
    const left = Math.ceil(totalSec - elapsedSec - 1e-9);
    return left >= 1 && left <= TICK_FROM_SEC && left !== last ? left : 0;
  }

  function calcDamage({ correct = false, elapsedSec = QUESTION_TIME_SEC, combo = 1, stage = 1, doubleActive = false, hakiActive = false } = {}) {
    if (!correct) return { damage: 0, critSpeed: false, skillBurst: false };
    const t = Math.max(0, Math.min(QUESTION_TIME_SEC, Number(elapsedSec) || 0));
    const speedMul = (hakiActive || t <= 2) ? 1.5 : 1 + 0.5 * Math.max(0, (QUESTION_TIME_SEC - t) / (QUESTION_TIME_SEC - 2));
    const critSpeed = !!hakiActive || t <= 2;
    const c = Math.max(1, Math.floor(Number(combo) || 1));
    const comboMul = 1 + Math.min(c - 1, 8) * 0.08;
    const stageMul = stage >= 2 ? 1.1 : 1.0;
    const skillBurst = !!hakiActive || (c >= 3 && c <= 15 && c % 3 === 0);
    const skillMul = skillBurst ? 1.35 : 1.0;
    const baseDmg = Math.round(500 * speedMul * comboMul * stageMul * skillMul);
    const damage = doubleActive ? baseDmg * 2 : baseDmg;
    return { damage, critSpeed, skillBurst };
  }

  function applySafeSkip(state) {
    if (!state || (state.boosterLeft || 0) <= 0) return { ok: false, state };
    return {
      ok: true,
      state: Object.assign({}, state, {
        boosterLeft: state.boosterLeft - 1,
        index: (state.index || 0) + 1
      })
    };
  }

  const MIN_ANSWERS = 5; // Thua / thoát: phải tự chọn đáp án ≥ 5 câu mới có thưởng tham gia
  const ITEM_OVERFLOW_BERRY = 30; // Item rơi cho nhân vật đã tối đa Stage → đổi thành Berry

  function calcBossRewards({ defeated = false, isFirstKill = false, dayType = 'normal', crewMaxed = false, rng = Math.random } = {}) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const table = {
      normal:   { partBerry: 15, partExp: 30, winBerry: 35, dropChance: 0.35 },
      saturday: { partBerry: 20, partExp: 38, winBerry: 45, dropChance: 0.50 },
      sunday:   { partBerry: 25, partExp: 45, winBerry: 60, dropChance: 0.70 }
    }[dayType] || { partBerry: 15, partExp: 30, winBerry: 35, dropChance: 0.35 };

    let berry = table.partBerry;
    const exp = table.partExp;
    let items = 0;
    let firstKillDrop = false;

    if (defeated) {
      berry += table.winBerry;
      if (isFirstKill) {
        items = 1;
        firstKillDrop = true;
      } else if (r() < table.dropChance) {
        items = 1;
      }
    }
    let itemBerry = 0;
    if (items > 0 && crewMaxed) { itemBerry = items * ITEM_OVERFLOW_BERRY; berry += itemBerry; items = 0; }
    return { berry, exp, items, itemBerry, firstKillDrop };
  }

  // Thưởng 1 lần tốt nhất trong ngày (chống lạm phát khi đánh 3 lượt/ngày):
  // Lượt 1 thua -> nhận thưởng tham gia; lượt sau thắng -> chỉ bù phần chênh thắng + roll Item 1 lần; đã thắng rồi -> 0 thêm.
  function calcDailyBestDelta({ defeated = false, isFirstKill = false, dayType = 'normal', crewMaxed = false, prevPart = false, prevWin = false, answered = Infinity, rng = Math.random } = {}) {
    if (prevWin) return { berry: 0, exp: 0, items: 0, itemBerry: 0, firstKillDrop: false };
    const full = calcBossRewards({ defeated, isFirstKill, dayType, crewMaxed, rng });
    if (!prevPart && !defeated && answered < MIN_ANSWERS) return { berry: 0, exp: 0, items: 0, itemBerry: 0, firstKillDrop: false, tooFew: true };
    if (!prevPart) return full;
    if (!defeated) return { berry: 0, exp: 0, items: 0, itemBerry: 0, firstKillDrop: false };
    const partOnly = calcBossRewards({ defeated: false, isFirstKill: false, dayType, crewMaxed, rng });
    return {
      berry: Math.max(0, full.berry - partOnly.berry),
      exp: Math.max(0, full.exp - partOnly.exp),
      items: full.items,
      itemBerry: full.itemBerry,
      firstKillDrop: full.firstKillDrop
    };
  }

  const api = {
    WINDOWS, BOSS_ROSTER, NPC_BOOSTERS, ARENA_BACKGROUNDS, ITEM_OVERFLOW_BERRY, MIN_ANSWERS,
    QUESTION_TIME_SEC, countdownTick, DAILY_MAX_TRIES, BOSS_HP_STEPS,
    isBossReady, scheduledBossForDay,
    pickRandomArena, heroFrames, hasOwnHeroFrames, heroHurtFrame,
    bossForDay, windowStatus, isWindowOpen, formatCountdown,
    canEnterBoss, shouldShowBossPopup, buildBossDeck,
    calcDamage, applySafeSkip, calcBossRewards, calcDailyBestDelta, ragePercent
  };
  root.N3Boss = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
