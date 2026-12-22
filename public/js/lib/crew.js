/**
 * Hệ thống Nhân vật Băng Hải Tặc (9 Mũ Rơm 2 Stage + 6 NPC Hỗ trợ + Ngưỡng mở khóa bậc thang).
 * Logic thuần (UMD: window.N3Crew). Bộ ảnh Wano (Stage 3 cũ) được dành làm Skin Đợt 1 — Banner Wano.
 */
(function (root) {
  'use strict';

  const req = name => (typeof require === 'function' ? require(name) : null);
  const P = root.N3Progress || req('./progress.js');
  const E = root.N3Economy || req('./economy.js');

  const MAX_STAGE = 2;
  const EVOLVE_REQ = { questions: 60, items: 6, berry: 500, bonusPct: 10 };

  /** 9 thành viên Băng Mũ Rơm (Slot 1) — tổng phí unlock 8 thành viên = 5.650 Berry */
  const CREW_ROSTER = [
    { id: 'luffy',   name: 'Luffy',   title: 'Thuyền trưởng Mũ Rơm', tier: 0, tierLabel: 'Khởi đầu',       cost: 0,    domain: 'exp',   passive: [10, 18], when: 'path',     passiveDesc: 'Thưởng EXP khi học Lộ trình',               skillName: 'Gomu Gomu no Pistol',   itemName: 'Mũ Rơm Nhỏ',     atkVfx: 'img/vfx/atk-luffy.webp',   color: '#E11D48' },
    { id: 'usopp',   name: 'Usopp',   title: 'Xạ thủ Thiện xạ',      tier: 1, tierLabel: 'East Blue',      cost: 400,  domain: 'berry', passive: [10, 18], when: 'review',   passiveDesc: 'Thưởng Berry khi ôn câu sai / đánh dấu', skillName: 'Hỏa Tinh Bắn Tỉa',      itemName: 'Ná Cao Su',      atkVfx: 'img/vfx/atk-usopp.webp',   color: '#CA8A04' },
    { id: 'nami',    name: 'Nami',    title: 'Hoa tiêu Thiên tài',   tier: 1, tierLabel: 'East Blue',      cost: 400,  domain: 'berry', passive: [10, 18], when: 'flash',    passiveDesc: 'Thưởng Berry khi xong lượt Flashcard',   skillName: 'Sấm Sét Clima-Tact',    itemName: 'Log Pose',       atkVfx: 'img/vfx/atk-nami.webp',    color: '#F97316' },
    { id: 'chopper', name: 'Chopper', title: 'Bác sĩ Băng Mũ Rơm',   tier: 1, tierLabel: 'East Blue',      cost: 400,  domain: 'tree',  passive: [15, 30], when: 'water',    passiveDesc: 'Thưởng điểm Cây khi tưới cây',           skillName: 'Kẹo Bông Hồi Phục',     itemName: 'Rumble Ball',    atkVfx: 'img/vfx/atk-chopper.webp', color: '#EC4899' },
    { id: 'zoro',    name: 'Zoro',    title: 'Kiếm sĩ Tam Kiếm',     tier: 2, tierLabel: 'Grand Line',     cost: 750,  domain: 'exp',   passive: [10, 18], when: 'practice', passiveDesc: 'Thưởng EXP khi làm đề Luyện tập',        skillName: 'Tam Kiếm Quỷ Trảm',     itemName: 'Kiếm Wado',      atkVfx: 'img/vfx/atk-zoro.webp',    color: '#16A34A' },
    { id: 'sanji',   name: 'Sanji',   title: 'Đầu bếp Hắc Cước',     tier: 2, tierLabel: 'Grand Line',     cost: 750,  domain: 'tree',  passive: [15, 30], when: 'pomo',     passiveDesc: 'Thưởng điểm Cây sau phiên Pomodoro',     skillName: 'Diable Jambe',          itemName: 'Nĩa Vàng',       atkVfx: 'img/vfx/atk-sanji.webp',   color: '#EA580C' },
    { id: 'robin',   name: 'Robin',   title: 'Nhà Khảo cổ học',      tier: 2, tierLabel: 'Grand Line',     cost: 750,  domain: 'exp',   passive: [10, 18], when: 'kanji',    passiveDesc: 'Thưởng EXP khi chơi mini game Kanji',    skillName: 'Ngàn Hoa Nở Rộ',        itemName: 'Poneglyph Nhỏ',  atkVfx: 'img/vfx/atk-robin.webp',   color: '#9333EA' },
    { id: 'franky',  name: 'Franky',  title: 'Thợ đóng tàu SUUUPER', tier: 3, tierLabel: 'Tân Thế Giới',   cost: 1100, domain: 'berry', passive: [10, 18], when: 'boss',     passiveDesc: 'Thưởng Berry khi Đấu Boss',              skillName: 'Coup de Vent',          itemName: 'Chai Cola',      atkVfx: 'img/vfx/atk-franky.webp',  color: '#0284C7' },
    { id: 'brook',   name: 'Brook',   title: 'Nhạc công Linh hồn',   tier: 3, tierLabel: 'Tân Thế Giới',   cost: 1100, domain: 'exp',   passive: [10, 18], when: 'mock',     passiveDesc: 'Thưởng EXP khi Thi thử Đảo Wano',        skillName: 'Khúc Ca Băng Giá',      itemName: 'Đàn Violin',     atkVfx: 'img/vfx/atk-brook.webp',   color: '#6366F1' }
  ];

  /** 6 NPC Hỗ trợ (Slot 2) — chọn miễn phí 1/6 ban đầu, 5 NPC còn lại đồng giá 1.400 Berry */
  const NPC_ROSTER = [
    { id: 'law',        name: 'Law',        cost: 1400, icon: '💠', booster: 'ROOM (50/50)',       short: 'Cắt 2 đáp án sai',          desc: 'Cắt bỏ ngay 2 đáp án sai của câu hiện tại (2 lần/trận).',                   uses: 2, callout: 'ROOM!',          color: '#06B6D4', vfx: 'img/vfx/booster-law-room.webp' },
    { id: 'ace',        name: 'Ace',        cost: 1400, icon: '🔥', booster: 'Hỏa Quyền',          short: '+2 EXP · ×2 DMG',           desc: 'Trả lời đúng câu hiện tại: +2 EXP khi nộp bài (làm bài) hoặc ×2 Damage (Đấu Boss).',   uses: 2, callout: 'HỎA QUYỀN ×2!',  color: '#F97316', vfx: 'img/vfx/booster-ace-fire.webp' },
    { id: 'shirahoshi', name: 'Shirahoshi', cost: 1400, icon: '🐚', booster: 'Hải Vương Khiên',   short: 'Đỡ 1 lỗi, giữ Combo',        desc: 'Tự động chắn đòn khi trả lời sai/hết giờ: không đứt Combo, không mất Tim.', uses: 2, callout: 'KHIÊN BẢO VỆ!',  color: '#EC4899', vfx: 'img/vfx/booster-shirahoshi-shield.webp' },
    { id: 'boa',        name: 'Boa Hancock',cost: 1400, icon: '💎', booster: 'Hóa Đá Mero Mero',   short: 'Đóng băng đồng hồ 15s',      desc: 'Đóng băng đồng hồ đếm ngược 15 giây, giữ nguyên tốc độ tối đa.',            uses: 2, callout: 'MERO MERO!',     color: '#A855F7', vfx: 'img/vfx/booster-boa-freeze.webp', modes: ['boss'] },
    { id: 'shanks',     name: 'Shanks',     cost: 1400, icon: '👑', booster: 'Haki Bá Vương',      short: 'Cắt 1 sai · Auto Crit Nộ',  desc: 'Chấn áp cắt 1 đáp án sai: ở Đấu Boss tự động nổ Crit tốc độ & Tuyệt chiêu Nộ khi đúng; ở Làm bài hé lộ nghĩa tiếng Việt (2 lần/trận).', uses: 2, callout: 'HAKI BÁ VƯƠNG!', color: '#EF4444', vfx: 'img/vfx/booster-shanks-haki.webp' },
    { id: 'jinbei',     name: 'Jinbei',     cost: 1400, icon: '🌊', booster: 'Hải Lưu Đổi Hướng', short: 'Bỏ qua an toàn',              desc: 'Qua câu khó an toàn: không mất Tim, không đứt Combo (0 DMG/0 EXP câu đó).', uses: 2, callout: 'HẢI LƯU!',       color: '#0284C7', vfx: '' }  // chưa có ảnh sóng → để trống (QA 21/12)
  ];

  /** Metadata sẵn sàng cho Skin Đợt 1 — Banner Wano (dùng bộ 9 ảnh Wano cũ, mở Gacha ở đợt sau) */
  const BANNER_WANO = {
    id: 'wano',
    name: 'Banner Wano — Võ Sĩ Hoa Anh Đào',
    status: 'upcoming',
    skins: CREW_ROSTER.map(c => ({ id: `wano_${c.id}`, crewId: c.id, name: `${c.name} · Wano`, img: `img/skins/wano/${c.id}.webp` }))
  };

  const crewById = id => CREW_ROSTER.find(c => c.id === id) || null;
  const npcById = id => NPC_ROSTER.find(n => n.id === id) || null;
  /** NPC dùng được ở chế độ nào: 'quiz' (làm bài thường) / 'boss' (Đấu Boss). Không khai `modes` = cả hai. */
  const npcWorksIn = (id, mode) => {
    const n = npcById(id);
    return !!n && (n.modes || ['quiz', 'boss']).includes(mode);
  };
  /** Chữ "phạm vi dùng" của NPC — dùng chung cho pop-up chọn miễn phí, tab Đồng minh, hộp chi tiết. */
  const npcScopeText = (id, bossSoon) => {
    if (!npcWorksIn(id, 'quiz')) return 'Chỉ dùng trong Đấu Boss' + (bossSoon ? ' (sắp ra mắt)' : '');
    return (bossSoon ? 'Luyện đề & Lộ trình' : 'Luyện đề, Lộ trình & Đấu Boss') + ' (tắt ở Thi thử Wano)';
  };

  /** Hệ số sát thương / EXP nền theo 2 Stage: Stage 1 = 1.00, Stage 2 = 1.10 */
  const stageMultiplier = stage => (Number(stage) >= 2 ? 1.1 : 1);

  /** Đường dẫn ảnh nhân vật theo Stage hoặc Skin (có hỗ trợ Banner Wano sau này) */
  function crewImage(id, stage = 1, skinId = '') {
    const cid = crewById(id) ? id : 'luffy';
    if (skinId && skinId.startsWith('wano_')) return `img/skins/wano/${cid}.webp`;
    return Number(stage) >= 2 ? `img/crew-s2/${cid}.webp` : `img/crew/${cid}.webp`;
  }
  function crewPoseImage(id, stage = 1) {
    const cid = crewById(id) ? id : 'luffy';
    return `img/crew-pose/${cid}-s${Number(stage) >= 2 ? 2 : 1}.webp`;
  }
  const skillImage = id => `img/skills/${crewById(id) ? id : 'luffy'}.webp`;
  const itemImage = id => `img/items/${crewById(id) ? id : 'luffy'}.webp`;
  const npcImage = id => `img/npc/${npcById(id) ? id : 'law'}.webp`;

  /** Tên tính năng mỗi nhân vật phụ trách (cân bằng lần 2, 18/12/2026) */
  const FEATURE_LABEL = { path: 'Lộ trình', practice: 'Luyện tập', mock: 'Thi thử Wano', kanji: 'Luyện Kanji', review: 'Ôn câu sai',
    flash: 'Flashcard', boss: 'Đấu Boss', water: 'Tưới cây', pomo: 'Pomodoro' };
  /** Nội tại chỉ có tác dụng ở đúng 1 tính năng của nhân vật. ctx: { feature } */
  const passiveActive = (c, ctx) => !!c && !!ctx && ctx.feature === c.when;
  /** Cộng nội tại theo %; có thưởng gốc thì tối thiểu +1 */
  function applyPassive(crewId, stage, domain, baseValue, ctx) {
    const c = crewById(crewId);
    const val = Number(baseValue) || 0;
    if (!c || c.domain !== domain || val <= 0 || !passiveActive(c, ctx)) return val;
    const amt = Number(stage) >= 2 ? c.passive[1] : c.passive[0];
    return val + Math.max(1, Math.round(val * amt / 100));
  }
  /** Chữ hiển thị mức nội tại: "+18%" */
  const passiveLabel = (c, stage) => `+${Number(stage) >= 2 ? c.passive[1] : c.passive[0]}%`;
  const passiveUnit = c => (c.domain === 'exp' ? 'EXP' : c.domain === 'berry' ? 'Berry' : 'điểm Cây');
  /** "Lộ trình · +10% EXP" — dùng chung cho mọi màn Băng Hải Tặc */
  const passiveText = (c, stage) => `${FEATURE_LABEL[c.when] || ''} · ${passiveLabel(c, stage)} ${passiveUnit(c)}`;

  /** Loại phiên làm bài → tính năng */
  const featureOf = s => {
    const k = s && s.kind;
    return k === 'path' ? 'path' : k === 'set' || k === 'random' ? 'practice' : k === 'mock' ? 'mock' : k === 'review' || k === 'retry' ? 'review' : '';
  };

  /** Mỗi bài hoàn thành cố định 20 EXP; mốc Combo 5 / 10 / 15 → +1 / +2 / +3 (cộng khi nộp bài) */
  const SESSION_EXP = 20, LOW_SCORE_EXP = 10, LOW_SCORE_PCT = 60, ACE_QUIZ_EXP = 2;
  const COMBO_MILESTONES = { 5: 1, 10: 2, 15: 3 };
  const comboMilestone = run => COMBO_MILESTONES[Number(run)] || 0;
  /**
   * EXP 1 bài: { base, combo, ace, passive, total }. Chưa trả lời đủ số câu của bài (nộp non) → 0 + incomplete: true.
   * pct < 60 → gốc 10 (low: true); size < 1 (bài ôn dưới 10 câu, N3Economy.sizeFactor) → gốc giảm theo số câu (short: true).
   */
  function calcSessionExp(o) {
    const x = o || {};
    const ans = Number(x.answered) || 0, tot = Number(x.total) || 0;
    if (!(ans > 0)) return { base: 0, combo: 0, ace: 0, passive: 0, total: 0, ...(tot > 0 ? { incomplete: true } : {}) };
    if (tot > 0 && ans < tot) return { base: 0, combo: 0, ace: 0, passive: 0, total: 0, incomplete: true };
    const combo = Math.max(0, Number(x.comboBonus) || 0), ace = Math.max(0, Number(x.aceBonus) || 0);
    const low = x.pct != null && Number(x.pct) < LOW_SCORE_PCT, size = x.size == null ? 1 : Math.min(1, Math.max(0, Number(x.size) || 0));
    const base = Math.max(1, Math.round((low ? LOW_SCORE_EXP : SESSION_EXP) * size));
    const raw = base + combo + ace;
    const passive = applyPassive(x.crewId, x.stage, 'exp', raw, { feature: x.feature }) - raw;
    return { base, combo, ace, passive, total: raw + passive, ...(low ? { low: true } : {}), ...(size < 1 ? { short: true } : {}) };
  }


  /** Kiểm tra điều kiện mở khóa 1 thành viên Mũ Rơm */
  function canUnlockCrew(bundle, crewId, berryLeft) {
    const c = crewById(crewId);
    if (!c) return { ok: false, reason: 'invalid' };
    const unlocked = (bundle && bundle.game && bundle.game.crew && bundle.game.crew.unlocked) || ['luffy'];
    if (unlocked.includes(crewId)) return { ok: false, already: true, cost: c.cost };
    const berry = Number(berryLeft) || 0;
    return { ok: berry >= c.cost, already: false, hasBerry: berry >= c.cost, cost: c.cost };
  }

  /** Kiểm tra điều kiện mở khóa 1 NPC Hỗ trợ (miễn phí nếu chưa nhận NPC khởi đầu) */
  function canUnlockNpc(bundle, npcId, berryLeft) {
    const n = npcById(npcId);
    if (!n) return { ok: false, reason: 'invalid' };
    const crew = (bundle && bundle.game && bundle.game.crew) || {};
    const npcs = crew.npcs || [];
    if (npcs.includes(npcId)) return { ok: false, already: true, free: false, cost: n.cost };
    const free = !crew.npcClaimed;
    const cost = free ? 0 : n.cost;
    const berry = Number(berryLeft) || 0;
    return { ok: free || berry >= cost, already: false, free, hasBerry: berry >= cost, cost };
  }

  /** Kiểm tra điều kiện Tiến hóa Stage 1 → Stage 2 (60 câu + 6 Item + 500 Berry) */
  function canEvolve(bundle, crewId, berryLeft) {
    const c = crewById(crewId);
    if (!c) return { ok: false, maxed: false };
    const crew = (bundle && bundle.game && bundle.game.crew) || {};
    const unlocked = crew.unlocked || ['luffy'];
    const stage = (crew.stages && crew.stages[crewId]) || 1;
    if (!unlocked.includes(crewId)) return { ok: false, locked: true, stage };
    if (stage >= MAX_STAGE) return { ok: false, maxed: true, stage: MAX_STAGE };
    const questions = P ? P.crewUsedQ(bundle, crewId) : 0;
    const items = P ? P.crewItemsLeft(bundle, crewId) : 0;
    const berry = Number(berryLeft) || 0;
    const hasQuestions = questions >= EVOLVE_REQ.questions;
    const hasItems = items >= EVOLVE_REQ.items;
    const hasBerry = berry >= EVOLVE_REQ.berry;
    return {
      ok: hasQuestions && hasItems && hasBerry,
      maxed: false,
      stage,
      questions, needQuestions: EVOLVE_REQ.questions, hasQuestions,
      items, needItems: EVOLVE_REQ.items, hasItems,
      berry, needBerry: EVOLVE_REQ.berry, hasBerry
    };
  }

  const ITEM_OVERFLOW_BERRY = 30;
  /** Mảnh tiến hóa vừa rơi cho crewId: nhân vật đã tối đa thì đổi thành Berry (cùng mức với Đấu Boss) */
  function itemOrBerry(bundle, crewId) {
    const stages = (bundle && bundle.game && bundle.game.crew && bundle.game.crew.stages) || {};
    return (stages[crewId] || 1) >= MAX_STAGE ? { items: 0, berry: ITEM_OVERFLOW_BERRY } : { items: 1, berry: 0 };
  }

  /** Đếm tổng đề hoặc chặng lộ trình đã hoàn thành */
  function completedUnits(bundle) {
    if (!bundle) return 0;
    const setDone = Object.values(bundle.sets || {}).filter(s => s && s.runs && s.runs.length > 0).length;
    const pathDone = Object.values(bundle.path || {}).filter(p => p && p.done).length;
    return setDone + pathDone;
  }

  /**
   * Ngưỡng mở khóa bậc thang (Progressive Disclosure):
   * - crew (Băng Hải Tặc): Lv.2 HOẶC xong ≥ 1 đề/chặng
   * - rank (BXH 3 Tab):    Lv.3
   * - boss (Đấu Boss):     Lv.5 VÀ xong ≥ 3 đề/chặng
   */
  function featureGates(bundle) {
    const exp = P ? P.totals(bundle).exp : 0;
    const lv = E ? E.levelInfo(exp).level : 1;
    const units = completedUnits(bundle);

    const crewOk = lv >= 2 || units >= 1;
    const crewPct = crewOk ? 100 : Math.min(99, Math.round((exp / (E ? E.expForLevel(1) : 100)) * 100));

    const rankOk = lv >= 3;
    const expLv3 = E ? E.expForLevel(1) + E.expForLevel(2) : 260;
    const rankPct = rankOk ? 100 : Math.min(99, Math.round((exp / expLv3) * 100));

    const bossOk = lv >= 5 && units >= 3;
    const bossPct = bossOk ? 100 : Math.min(99, Math.round((Math.min(1, lv / 5) * 0.5 + Math.min(1, units / 3) * 0.5) * 100));

    return {
      level: lv,
      units,
      crew: {
        unlocked: crewOk,
        progressPct: crewPct,
        badge: 'Lv.2',
        requirement: 'Đạt Lv.2 hoặc hoàn thành 1 đề / chặng đầu tiên',
        hint: crewOk ? 'Đã mở khóa' : `Hoàn thành 1 đề hoặc đạt Lv.2 (hiện Lv.${lv})`
      },
      rank: {
        unlocked: rankOk,
        progressPct: rankPct,
        badge: 'Lv.3',
        requirement: 'Đạt Lv.3 để mở Trung tâm Bảng Xếp Hạng 3 Tab',
        hint: rankOk ? 'Đã mở khóa' : `Cần Lv.3 (hiện Lv.${lv} · ${rankPct}%)`
      },
      boss: {
        unlocked: bossOk,
        progressPct: bossPct,
        badge: 'Lv.5',
        requirement: 'Đạt Lv.5 và hoàn thành tối thiểu 3 đề / chặng',
        hint: bossOk ? 'Đã mở khóa' : `Cần Lv.5 (hiện Lv.${lv}) & 3 đề/chặng (hiện ${units}/3)`
      }
    };
  }

  /** Law ROOM: cắt ngẫu nhiên 2 đáp án sai (dùng chung làm bài & Đấu Boss) */
  function lawEliminate(answer, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const wrongs = [1, 2, 3, 4].filter(c => c !== Number(answer));
    for (let i = wrongs.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = wrongs[i]; wrongs[i] = wrongs[j]; wrongs[j] = t;
    }
    return wrongs.slice(0, 2);
  }
  /** Shanks Haki Bá Vương: cắt ngẫu nhiên 1 đáp án sai (dùng chung làm bài & Đấu Boss) */
  function shanksEliminate(answer, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const wrongs = [1, 2, 3, 4].filter(c => c !== Number(answer));
    if (!wrongs.length) return [];
    return [wrongs[Math.floor(r() * wrongs.length)]];
  }
  /** Shanks Haki Bá Vương (Làm bài): hé lộ nghĩa tiếng Việt (kèm Hán Việt nếu có). v = từ vựng trong db.vocab */
  function shanksHint(v, q) {
    const parts = [];
    if (v && v.meaning) parts.push('Nghĩa: ' + v.meaning);
    else if (q && q.vi) parts.push('Dịch: ' + q.vi);
    if (v && v.hanViet) parts.push('Hán Việt: ' + v.hanViet);
    return parts.length ? parts.join(' · ') : `Mondai ${(q && q.mondai) || ''} — chú ý ngữ cảnh câu`;
  }

  const api = {
    lawEliminate, shanksEliminate, shanksHint,
    MAX_STAGE, EVOLVE_REQ, CREW_ROSTER, NPC_ROSTER, BANNER_WANO,
    crewById, npcById, npcWorksIn, npcScopeText, stageMultiplier, crewImage, crewPoseImage, skillImage, itemImage, npcImage,
    applyPassive, passiveActive, passiveLabel, passiveText, FEATURE_LABEL, featureOf, comboMilestone, calcSessionExp, SESSION_EXP, LOW_SCORE_PCT, ACE_QUIZ_EXP, COMBO_MILESTONES, canUnlockCrew, canUnlockNpc, canEvolve, itemOrBerry, ITEM_OVERFLOW_BERRY, completedUnits, featureGates
  };
  root.N3Crew = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
