/**
 * Cân bằng EXP / Level và hệ thống Mở cây – Nuôi cây (logic thuần, UMD: window.N3Economy).
 */
(function (root) {
  'use strict';

  const TREE_IDS = ['sakura', 'orange', 'apple', 'maple'];
  const TREE_SPEC = {
    sakura: { goal: 600, minLevel: 1, minTrees: 0, cost: 0, exp: 50, berry: 30, fert: 0 },
    orange: { goal: 800, minLevel: 4, minTrees: 1, cost: 150, exp: 70, berry: 60, fert: 0 },
    apple:  { goal: 1000, minLevel: 7, minTrees: 3, cost: 300, exp: 100, berry: 50, fert: 1 },
    maple:  { goal: 1200, minLevel: 12, minTrees: 5, cost: 500, exp: 150, berry: 80, fert: 0 }
  };

  const MAX_FERT_PER_DAY = 3;
  const FERT_POINTS = 35;
  const POMO_TREE_POINTS = 45;
  const POMO_FERT_GAIN = 1;
  const FOUR_SEASONS_BERRY = 200;

  // Chống lạm phát Berry & Trần rơi Item Level Up (v3)
  const DAILY_REPEAT_BERRY_CAP = 250;
  const MAX_REPEAT_SETS_PER_DAY = 3;
  const MAX_REPEAT_WANO_PER_DAY = 1;
  const MAX_POMO_BERRY_PER_DAY = 4;
  const DAILY_ITEM_DROP_CAP = 2;
  const SET_STAR_BERRY = [0, 15, 30, 60];
  const WANO_STAR_BERRY = [0, 30, 60, 120];
  const CREW_IDS = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook'];
  const TREE_ITEM_DROP = { sakura: 0.30, orange: 0.50, apple: 0.70, maple: 1.00 };

  /**
   * Giảm dần phần thưởng khi làm lại (bản cân bằng 18/12 — không có trần/ngày, chỉ giảm theo số lần đã làm).
   * Chỉ số = lần làm thứ k: 1 = lần đầu (100%), 2 = làm lại lần 1 (70%), 3 = làm lại lần 2 (40%)… sàn 10% (không về 0).
   */
  const REPLAY_DECAY = [1, 0.7, 0.4, 0.25, 0.15, 0.1];
  const replayFactor = k => {
    const i = Math.floor(Number(k));
    if (!Number.isFinite(i) || i < 1) return 1;
    return REPLAY_DECAY[Math.min(i, REPLAY_DECAY.length) - 1];
  };
  /** Nội tại (Berry / Cây…): giữ nguyên phần gốc, chỉ phần cộng thêm bị nhân hệ số làm lại */
  const decayBonus = (base, withPassive, k) => {
    const b = Number(base) || 0, w = Number(withPassive) || 0;
    return w <= b ? w : b + Math.round((w - b) * replayFactor(k));
  };

  // Cân bằng EXP lần 2 (18/12/2026): bài trắc nghiệm 20 EXP (lib/crew.js calcSessionExp); các nguồn khác:
  const KANJI_GAME_EXP = 10, KANJI_GAME_EXP_PER_DAY = 5;
  const FLASH_ROUND_EXP = 10, FLASH_ROUND_BERRY = 5, FLASH_ROUND_MAX = 3, FLASH_ROUND_MIN_CARDS = 10;
  const PATH_WORDS_EXP = 10, POMO_EXP = 20, WATER_EXP = 5;
  /** EXP ván mini game Kanji thứ k trong ngày: 5 ván đầu 10 EXP, sau đó 0 */
  const kanjiGameExp = k => (Math.floor(Number(k) || 1) <= KANJI_GAME_EXP_PER_DAY ? KANJI_GAME_EXP : 0);
  /** Phần Berry cộng thêm (nội tại) bị kẹp theo trần Berry lặp lại trong ngày */
  const clampBerryBonus = (bonus, rbToday) => Math.max(0, Math.min(Math.floor(Number(bonus) || 0), DAILY_REPEAT_BERRY_CAP - (Number(rbToday) || 0)));

  /** EXP cần để lên từ cấp lv → lv + 1: Lv.1→2 = 100, mỗi cấp tăng +60 */
  const expForLevel = lv => 100 + Math.max(0, Math.floor(lv) - 1) * 60;

  /** Tính cấp hiện tại, EXP trong cấp, EXP cần cho cấp kế và phần trăm */
  function levelInfo(totalExp) {
    let rem = Math.max(0, Math.floor(Number(totalExp) || 0));
    let level = 1;
    let need = expForLevel(level);
    while (rem >= need) {
      rem -= need;
      level++;
      need = expForLevel(level);
    }
    return { level, inLevel: rem, need, pct: Math.min(100, Math.round((rem * 100) / need)) };
  }

  /** Thưởng khi đạt cấp mới: mốc tròn 5/10/15... nhận +50 berry & +1 bình nước; cấp thường +20 berry */
  function levelReward(newLevel) {
    const milestone = newLevel > 1 && newLevel % 5 === 0;
    return { berry: milestone ? 50 : 20, fert: milestone ? 1 : 0 };
  }

  const treeSpec = type => TREE_SPEC[type] || TREE_SPEC.sakura;
  const treeGoal = type => treeSpec(type).goal;
  /** Phần thưởng đợt thu hoạch khi cây đạt Stage 7 */
  const harvestReward = type => { const s = treeSpec(type); return { exp: s.exp, berry: s.berry, fert: s.fert }; };

  /** 7 giai đoạn theo tỉ lệ điểm / mốc trưởng thành của giống cây */
  function treeStage(pts, type = 'sakura') {
    const p = Math.max(0, Number(pts) || 0) / treeGoal(type);
    return p >= 1 ? 7 : p >= 0.84 ? 6 : p >= 0.66 ? 5 : p >= 0.48 ? 4 : p >= 0.30 ? 3 : p >= 0.14 ? 2 : 1;
  }

  /** Chỉ cho đổi giống tự do ở Giai đoạn 1–2 (< 30%), khóa từ Giai đoạn 3 trở đi để tránh lách thưởng */
  const canSwitchTree = (pts, type = 'sakura') => treeStage(pts, type) <= 2;

  /** Kiểm tra điều kiện mở khóa giống cây */
  function canUnlockTree(type, state = {}) {
    const spec = TREE_SPEC[type];
    if (!spec) return { ok: false, already: false, meetsReq: false, hasBerry: false, spec: TREE_SPEC.sakura };
    const unlocked = new Set(Array.isArray(state.unlocked) ? state.unlocked : ['sakura']);
    unlocked.add('sakura');
    if (unlocked.has(type)) return { ok: false, already: true, meetsReq: true, hasBerry: true, spec };
    const lv = Number(state.level) || 1;
    const tc = Number(state.treeCount) || 0;
    const berry = Number(state.berry) || 0;
    const meetsReq = lv >= spec.minLevel || tc >= spec.minTrees;
    const hasBerry = berry >= spec.cost;
    return { ok: meetsReq && hasBerry, already: false, meetsReq, hasBerry, spec };
  }

  /** Kiểm tra đã thu hoạch đủ cả 4 giống cây ít nhất 1 lần chưa */
  function hasFourSeasons(trees) {
    const set = new Set((Array.isArray(trees) ? trees : []).map(t => t && t.type).filter(Boolean));
    return TREE_IDS.every(id => set.has(id));
  }

  /** Quy đổi % điểm sang mốc sao: 100% = 3★, ≥80% = 2★, ≥60% = 1★ */
  const starsForPct = pct => (pct >= 100 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0);

  /**
   * Hệ số thưởng theo số câu cho bài tự gom câu (ôn / làm lại / ngẫu nhiên): đủ 10 câu → 1, ít hơn → n/10.
   * Đề, chặng, thi thử có số câu soạn sẵn nên luôn đủ thưởng (đề Mondai 5 chỉ có 5 câu).
   */
  const FULL_SIZE = 10, SCALED_KINDS = ['review', 'retry', 'random'];
  const sizeFactor = (kind, total) => (SCALED_KINDS.includes(kind) ? Math.min(1, Math.max(0, Number(total) || 0) / FULL_SIZE) : 1);
  /** Berry bài ôn / làm lại / ngẫu nhiên: 5 mỗi sao × hệ số số câu, trong trần Berry lặp lại 250/ngày */
  const calcReviewBerry = ({ stars = 0, size = 1, repeatBerryToday = 0 } = {}) => clampBerryBonus(stars * 5 * size, repeatBerryToday);

  /** Tính Berry chống lạm phát cho đề Mondai / Thi thử Đảo Wano */
  function calcSetBerry(opts = {}) {
    const pct = Number(opts.pct) || 0;
    const prevStars = Math.max(0, Math.min(3, Math.floor(Number(opts.prevStars) || 0)));
    const newStars = Math.max(prevStars, starsForPct(pct));
    const isWano = !!opts.isWano;
    const table = isWano ? WANO_STAR_BERRY : SET_STAR_BERRY;
    const repeatCountToday = Math.max(0, Math.floor(Number(opts.repeatCountToday) || 0));
    const repeatBerryToday = Math.max(0, Math.floor(Number(opts.repeatBerryToday) || 0));

    // 1) First-Clear: chỉ trả phần chênh lệch khi lên mốc sao mới (miễn Daily Soft Cap)
    if (newStars > prevStars) {
      return { berry: table[newStars] - table[prevStars], isFirstClear: true, isRepeat: false, newStars };
    }
    // 2) Repeat: chỉ thưởng nếu ≥ 80%, còn lượt lặp ngày và chưa chạm Daily Soft Cap 250 Berry
    const maxRepeats = isWano ? MAX_REPEAT_WANO_PER_DAY : MAX_REPEAT_SETS_PER_DAY;
    const repeatAmt = isWano ? 15 : 5;
    if (pct < 80 || repeatCountToday >= maxRepeats || repeatBerryToday >= DAILY_REPEAT_BERRY_CAP) {
      return { berry: 0, isFirstClear: false, isRepeat: true, newStars, capped: repeatBerryToday >= DAILY_REPEAT_BERRY_CAP || repeatCountToday >= maxRepeats };
    }
    const berry = Math.min(repeatAmt, DAILY_REPEAT_BERRY_CAP - repeatBerryToday);
    return { berry, isFirstClear: false, isRepeat: true, newStars, capped: false };
  }

  /** Tính Berry chống lạm phát cho chặng Lộ trình (First-Clear 40 / Repeat 5) */
  function calcPathBerry({ firstClear, pct, repeatBerryToday = 0 } = {}) {
    if ((Number(pct) || 0) < 80) return { berry: 0, isFirstClear: false, isRepeat: !firstClear };
    if (firstClear) return { berry: 40, isFirstClear: true, isRepeat: false };
    if (repeatBerryToday >= DAILY_REPEAT_BERRY_CAP) return { berry: 0, isFirstClear: false, isRepeat: true, capped: true };
    return { berry: Math.min(5, DAILY_REPEAT_BERRY_CAP - repeatBerryToday), isFirstClear: false, isRepeat: true, capped: false };
  }

  /** Tính Berry cho Pomodoro ≥ 25 phút (15 Berry, tối đa 4 phiên/ngày) */
  function calcPomoBerry({ minutes = 25, pomoCountToday = 0, repeatBerryToday = 0 } = {}) {
    if (minutes < 25 || pomoCountToday >= MAX_POMO_BERRY_PER_DAY || repeatBerryToday >= DAILY_REPEAT_BERRY_CAP) {
      return { berry: 0, capped: true };
    }
    return { berry: Math.min(15, DAILY_REPEAT_BERRY_CAP - repeatBerryToday), capped: false };
  }

  /** Roll rớt Item Level Up (9 loại Mũ Rơm), có trần 2 mảnh/ngày từ bài thường */
  function rollItemDrop(opts = {}) {
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const source = opts.source || 'set';
    const dailyDrops = Math.max(0, Math.floor(Number(opts.dailyDrops) || 0));
    const active = CREW_IDS.includes(opts.activeCrewId) ? opts.activeCrewId : 'luffy';
    const pct = Number(opts.pct) || 0;
    const prevStars = Math.max(0, Math.floor(Number(opts.prevStars) || 0));
    const repeatCountToday = Math.max(0, Math.floor(Number(opts.repeatCountToday) || 0));
    const pomoCountToday = Math.max(0, Math.floor(Number(opts.pomoCountToday) || 0));

    let rate = 0;
    let focusChance = 0.60;
    let bypassCap = false;

    if (source === 'tree') {
      rate = TREE_ITEM_DROP[opts.treeType] || 0.30;
      focusChance = 0.70;
      bypassCap = true;
    } else if (source === 'path') {
      rate = pct >= 80 ? 0.25 : 0;
      focusChance = 0.65;
    } else if (source === 'pomo') {
      rate = (Number(opts.minutes) || 0) >= 25 && pomoCountToday < MAX_POMO_BERRY_PER_DAY ? 0.15 : 0;
    } else {
      const stars = starsForPct(pct);
      if (prevStars === 0 && stars >= 3) { rate = 0.30; focusChance = 0.70; }
      else if (prevStars === 0 && stars >= 2) { rate = 0.15; focusChance = 0.60; }
      else if (pct >= 80 && repeatCountToday < MAX_REPEAT_SETS_PER_DAY) { rate = 0.05; focusChance = 0.60; }
    }

    if (!bypassCap && dailyDrops >= DAILY_ITEM_DROP_CAP) return { dropped: false, crewId: null, bypassCap };
    if (rate <= 0 || rng() >= rate) return { dropped: false, crewId: null, bypassCap };
    const crewId = rng() < focusChance ? active : CREW_IDS[Math.floor(rng() * CREW_IDS.length) % CREW_IDS.length];
    return { dropped: true, crewId, bypassCap };
  }

  const api = {
    TREE_IDS, TREE_SPEC, MAX_FERT_PER_DAY, FERT_POINTS, POMO_TREE_POINTS, POMO_FERT_GAIN, FOUR_SEASONS_BERRY,
    DAILY_REPEAT_BERRY_CAP, MAX_REPEAT_SETS_PER_DAY, MAX_REPEAT_WANO_PER_DAY, MAX_POMO_BERRY_PER_DAY, DAILY_ITEM_DROP_CAP,
    expForLevel, levelInfo, levelReward, treeSpec, treeGoal, harvestReward, treeStage, canSwitchTree, canUnlockTree, hasFourSeasons,
    starsForPct, FULL_SIZE, sizeFactor, calcReviewBerry, calcSetBerry, calcPathBerry, calcPomoBerry, rollItemDrop,
    REPLAY_DECAY, replayFactor, decayBonus,
    KANJI_GAME_EXP, KANJI_GAME_EXP_PER_DAY, FLASH_ROUND_EXP, FLASH_ROUND_BERRY, FLASH_ROUND_MAX, FLASH_ROUND_MIN_CARDS,
    PATH_WORDS_EXP, POMO_EXP, WATER_EXP, kanjiGameExp, clampBerryBonus
  };
  root.N3Economy = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
