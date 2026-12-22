/**
 * Daily Boss Challenge — logic thuần (UMD: window.N3Boss, test Node: tests/boss.test.js).
 * 7 Boss xoay tua cố định T2→CN (Full Sprite idle/hurt/ko), khung giờ vàng UTC+7,
 * Pop-up đếm ngược, 6 NPC Boosters (gồm Jinbei Safe Skip), công thức Damage kiểu Kahoot & thưởng chống lạm phát.
 */
(function (root) {
  'use strict';

  const UTC7_MS = 7 * 3600 * 1000;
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

  function heroFrames(crewId, stage = 1) {
    return HERO_ANIMATIONS[`${crewId}:${stage}`] || null;
  }

  // Mất máu còn tim -> Hurt 1; mất hết 3 tim (0 tim) -> Hurt 2 (choáng mắt xoáy thua trận)
  function heroHurtFrame(heartsAfterHit) {
    return Number(heartsAfterHit) <= 0 ? 'hurt2' : 'hurt1';
  }

  const makeBoss = (dayOfWeek, id, name, title, hp, tier, dayType, quote, frames = null) => ({
    dayOfWeek, id, name, title, hp, tier, dayType, quote,
    arena: tier === 'yonko' ? 'img/boss/arena/arena-onigashima.webp' : 'img/boss/arena/arena-sea-day.webp',
    popupRing: tier === 'yonko' ? 'img/boss/ui/boss-popup-ring-yonko.webp' : 'img/boss/ui/boss-popup-ring-normal.webp',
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

  const makeNpc = (id, name, skill, short, icon, accent, callout, vfx, desc) => ({
    id, name, skill, short, icon, uses: 2,
    sprite: `img/npc/${id}.webp`,
    boosterIcon: `img/boss/booster/icon-booster-${id}.webp`,
    cameoFrames: {
      enter: `img/boss/npc/${id}-enter.webp`,
      cast: `img/boss/npc/${id}-cast.webp`,
      exit: `img/boss/npc/${id}-exit.webp`
    },
    vfx, accent, callout, desc
  });

  const NPC_BOOSTERS = [
    makeNpc('law', 'Law', 'ROOM', '50/50', '💠', '#06b6d4', 'ROOM!', 'img/vfx/booster-law-room.webp', 'Cắt bỏ 2 đáp án sai của câu hiện tại.'),
    makeNpc('ace', 'Ace', 'Hỏa Quyền', '×2 DMG', '🔥', '#f97316', 'HỎA QUYỀN!', 'img/vfx/booster-ace-fire.webp', 'Bật trước khi chọn: đúng gây ×2 Damage câu đó.'),
    makeNpc('shirahoshi', 'Shirahoshi', 'Hải Vương Khiên', 'Khiên', '🐚', '#ec4899', 'HẢI VƯƠNG KHIÊN!', 'img/vfx/booster-shirahoshi-shield.webp', 'Đỡ khi sai/hết giờ: không mất Tim, không đứt Combo.'),
    makeNpc('boa', 'Boa Hancock', 'Hóa Đá Mero Mero', 'Đóng băng', '💎', '#a855f7', 'MERO MERO!', 'img/vfx/booster-boa-freeze.webp', 'Đóng băng đồng hồ 15s, giữ nguyên hệ số tốc độ.'),
    makeNpc('shanks', 'Shanks', 'Haki Quan Sát', 'Gợi ý/Thử lại', '👑', '#ef4444', 'HAKI QUAN SÁT!', 'img/vfx/booster-shanks-haki.webp', 'Hé lộ Hán Việt + loại từ; nếu sai được chọn lại 1 lần.'),
    makeNpc('jinbei', 'Jinbei', 'Hải Lưu Đổi Hướng', 'Safe Skip', '🌊', '#0ea5e9', 'HẢI LƯU!', '', 'Bỏ qua câu khó an toàn: 0 Damage, giữ nguyên Tim & Combo.')
  ];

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

  function bossForDay(dayKey) {
    let dow;
    if (typeof dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
      const [y, m, d] = dayKey.split('-').map(Number);
      dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    } else {
      dow = utc7Parts(dayKey).dow;
    }
    return BOSS_ROSTER.find(b => b.dayOfWeek === dow) || BOSS_ROSTER[0];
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

  function canEnterBoss({ level = 1, completedSets = 0, playedToday = false } = {}) {
    if (level < 5) return { ok: false, reason: 'level', message: 'Cần đạt tối thiểu Lv.5 để mở khóa Daily Boss.' };
    if (completedSets < 3) return { ok: false, reason: 'sets', message: 'Cần hoàn thành tối thiểu 3 bộ đề hoặc 3 chặng Lộ trình.' };
    if (playedToday) return { ok: false, reason: 'played', message: 'Bạn đã khiêu chiến Boss hôm nay rồi. Hẹn gặp lại ngày mai!' };
    return { ok: true, reason: '', message: '' };
  }

  function shouldShowBossPopup({ date, level = 1, completedSets = 0, playedToday = false, inQuiz = false, dismissed = false } = {}) {
    if (inQuiz || dismissed) return false;
    if (!canEnterBoss({ level, completedSets, playedToday }).ok) return false;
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

  function calcDamage({ correct = false, elapsedSec = 15, combo = 1, stage = 1, doubleActive = false } = {}) {
    if (!correct) return { damage: 0, critSpeed: false, skillBurst: false };
    const t = Math.max(0, Math.min(15, Number(elapsedSec) || 0));
    const speedMul = t <= 2 ? 1.5 : 1 + 0.5 * Math.max(0, (15 - t) / 13);
    const critSpeed = t <= 2;
    const c = Math.max(1, Math.floor(Number(combo) || 1));
    const comboMul = 1 + Math.min(c - 1, 8) * 0.08;
    const stageMul = stage >= 2 ? 1.1 : 1.0;
    const skillBurst = c >= 3 && c <= 15 && c % 3 === 0;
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

  function calcBossRewards({ defeated = false, isFirstKill = false, dayType = 'normal', rng = Math.random } = {}) {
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
    return { berry, exp, items, firstKillDrop };
  }

  const api = {
    WINDOWS, BOSS_ROSTER, NPC_BOOSTERS, ARENA_BACKGROUNDS,
    pickRandomArena, heroFrames, heroHurtFrame,
    bossForDay, windowStatus, isWindowOpen, formatCountdown,
    canEnterBoss, shouldShowBossPopup, buildBossDeck,
    calcDamage, applySafeSkip, calcBossRewards, ragePercent
  };
  root.N3Boss = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
