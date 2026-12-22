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

  const api = {
    TREE_IDS, TREE_SPEC, MAX_FERT_PER_DAY, FERT_POINTS, POMO_TREE_POINTS, POMO_FERT_GAIN, FOUR_SEASONS_BERRY,
    expForLevel, levelInfo, levelReward, treeSpec, treeGoal, harvestReward, treeStage, canSwitchTree, canUnlockTree, hasFourSeasons
  };
  root.N3Economy = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
