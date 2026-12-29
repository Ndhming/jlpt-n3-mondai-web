/**
 * Trang Trung tâm Bảng Xếp Hạng 3 Tab (Boss PK · Truy Nã EXP Tuần/Level · Đại Hải Trình),
 * Sân đấu Daily Boss (7 Boss Full Sprite + 6 NPC Boosters + Tuyệt chiêu Nộ + Overkill),
 * và Pop-up Icon tròn nổi + bộ đếm ngược giờ vàng (.boss-fab).
 */
(function (root) {
  'use strict';

  const App = root.N3App, Boss = root.N3Boss, LB = root.N3Leaderboard, P = root.N3Progress, Store = root.N3Store, U = root.N3Util;
  if (!App || !Boss || !LB) return;
  const esc = U.esc;

  let clockFn = () => new Date();
  let featureEnabled = true; // Mở công khai có bảo vệ bởi cổng mở khóa bậc thang (Lv.2 / Lv.3 / Lv.5)
  let stepDelayMs = 1250;    // Nhịp diễn animation rõ ~1.25s
  const HIT_RATIO = 0.19;    // Khung ra đòn (atk2) đến sau 19% nhịp → tiếng, giật mình, trừ máu và hiệu ứng trúng đòn cùng lúc này
  const hitDelayMs = () => Math.round(stepDelayMs * HIT_RATIO);
  let restDelayMs = 2000;    // Nghỉ ngắn 2.0s sau khi diễn xong (có nút Tiếp ngay)
  let cameoTimers = [];
  let cameoSeq = 0;
  let animTimers = [];
  let restTimer = null;
  let resolveTimer = null;
  const state = {
    rankTab: 'boss',    // 'boss' | 'wanted' | 'voyage'
    wantedSub: 'week',  // 'week' | 'level'
    dismissedFab: false,
    battle: null,
    battleTimer: null,
    loading: false,
    rows: { boss: [], week: [], level: [], voyage: [] },
    localBossEntry: null,
    lastResult: null,
    leaveTarget: null   // { page, param } khi người dùng bấm sang trang khác giữa trận
  };

  const now = () => clockFn();
  const B = () => Store.bundle;
  const myUid = () => (root.N3Cloud && root.N3Cloud.state().user && root.N3Cloud.state().user.uid) || 'local';
  const myName = () => {
    const pn = P.profileName(B());
    if (pn) return pn;
    const u = root.N3Cloud && root.N3Cloud.state().user;
    return (u && (u.displayName || (u.email || '').split('@')[0])) || 'Hải tặc N3';
  };
  const completedSetsCount = () => {
    const b = B();
    const setsDone = Object.values(b.sets || {}).filter(s => s && s.best > 0).length;
    const pathDone = Object.values(b.path || {}).filter(p => p && p.done).length;
    return setsDone + pathDone;
  };
  const bossState = () => (B().game && B().game.boss) || { lastDay: '', dayPlays: 0, dayRewardedPart: false, dayRewardedWin: false, bestDmg: 0, wins: 0, npc: 'law', defeatedIds: [], claimedRanks: {} };
  const playsTodayFor = dk => {
    const bs = bossState();
    if (bs.lastDay !== dk) return 0;
    return Math.max(1, Number(bs.dayPlays) || 1);
  };
  const syncBodyBattleClass = () => {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('in-boss-battle', !!(state.battle && App.page === 'boss'));
    }
  };
  const ownedNpcIds = () => (B().game && B().game.crew && B().game.crew.npcs) || [];
  const ownsNpc = id => !!Store.adminMode || ownedNpcIds().includes(id);
  // NPC dùng chung cho làm bài & Đấu Boss (PO chốt 21/12). Chưa sở hữu NPC nào → trận không có Booster.
  const activeNpc = () => {
    const crewNpc = root.N3CrewPage ? root.N3CrewPage.activeNpcId() : '';
    const pick = [crewNpc, bossState().npc].find(id => id && ownsNpc(id));
    return (pick && Boss.NPC_BOOSTERS.find(n => n.id === pick)) || null;
  };
  const vocabOf = q => (q && q.vocab && App.db && App.db.vocab && App.db.vocab.get ? App.db.vocab.get(q.vocab) : null);

  function spriteWithFallback(src, fallback, cls, alt) {
    return `<img src="${esc(src)}" alt="${esc(alt || '')}" class="${cls}" onerror="this.onerror=null;this.src='${esc(fallback)}'" decoding="async">`;
  }

  const isFeatureActive = () => featureEnabled && (Store.adminMode || !(root.N3CrewPage && root.N3CrewPage.isComingSoon && root.N3CrewPage.isComingSoon('boss')));

  // ── Đồng bộ BXH sau mỗi phiên học thật ──
  function syncAfterStudy(expGain) {
    if (!isFeatureActive()) return;
    if (!root.N3Cloud || !root.N3Cloud.state().user) return;
    const d = now();
    const wk = LB.weekKeyUTC7(d);
    const b = B();
    const gain = Math.max(0, Math.min(600, Math.round(Number(expGain) || 0)));
    if (gain > 0) {
      const prev = (b.game.rankings.weeklyExp[wk] || 0);
      const nextExp = Math.min(20000, prev + gain);
      b.game.rankings.weeklyExp[wk] = nextExp;
      const snap = LB.buildProfileSnapshot(b, App.db, { name: myName() }, d.getTime());
      if (snap.pathUnits > 0 && !b.game.rankings.pathUnitsAt[String(snap.pathUnits)]) {
        b.game.rankings.pathUnitsAt[String(snap.pathUnits)] = d.getTime();
      }
      App.changed();
      root.N3Cloud.submitWeeklyExp(wk, {
        name: snap.name, crew: snap.crew, stage: snap.stage, level: snap.level,
        exp: nextExp, streak: snap.streak, updatedAt: d.getTime()
      });
      root.N3Cloud.syncLeaderboardProfile(snap);
    }
  }

  // ── Pop-up Icon tròn nổi (.boss-fab) ──
  function refreshFab() {
    const el = document.getElementById('bossFab');
    if (!el) return;
    if (!isFeatureActive()) { el.hidden = true; el.innerHTML = ''; return; }
    const d = now();
    const todayKey = LB.dayKeyUTC7(d);
    const playsToday = playsTodayFor(todayKey);
    const inQuiz = App.page === 'quiz' || App.page === 'boss' || !!state.battle;
    const show = Boss.shouldShowBossPopup({
      date: d,
      level: App.level(),
      completedSets: completedSetsCount(),
      playsToday,
      inQuiz,
      dismissed: state.dismissedFab
    });
    if (!show) { el.hidden = true; el.innerHTML = ''; return; }
    const boss = Boss.bossForDay(todayKey);
    const ws = Boss.windowStatus(d);
    const yonko = boss.tier === 'yonko' ? ' yonko' : '';
    el.hidden = false;
    el.innerHTML = `
      <div class="boss-fab-wrap">
        <button class="boss-fab-btn${yonko}" data-action="boss-fab-open" aria-label="Đấu Boss ${esc(boss.name)} đang mở, còn ${Boss.formatCountdown(ws.remainingMs)}">
          ${spriteWithFallback(boss.sprites.idle, 'img/ui/jolly-roger.webp', '', boss.name)}
        </button>
        <span class="boss-fab-ring" aria-hidden="true"></span>
        <button class="boss-fab-close" data-action="boss-fab-dismiss" aria-label="Ẩn tạm thông báo Boss">✕</button>
      </div>
      <span class="boss-fab-timer${yonko}">⚔️ ${Boss.formatCountdown(ws.remainingMs)}</span>`;
  }

  setInterval(refreshFab, 1000);

  function mergeLocalBoss(rows, dk) {
    const list = Array.isArray(rows) ? rows.slice() : [];
    const loc = state.localBossEntry;
    if (loc && loc.dayKey === dk) {
      const idx = list.findIndex(r => r && r.uid === loc.entry.uid);
      if (idx < 0) list.push(loc.entry);
      else if ((loc.entry.damage || 0) >= (list[idx].damage || 0)) list[idx] = loc.entry;
    }
    return list.sort((a, b) => (b.damage || 0) - (a.damage || 0));
  }

  // ── Tải dữ liệu BXH ──
  async function loadTabData(pageHint) {
    const d = now();
    const dk = LB.dayKeyUTC7(d);
    const wk = LB.weekKeyUTC7(d);
    const page = pageHint || App.page;
    const targetTab = page === 'boss' ? 'boss' : state.rankTab;
    state.loading = true;
    try {
      if (targetTab === 'boss') {
        const fetched = root.N3Cloud ? await root.N3Cloud.fetchBossLeaderboard(dk, 20) : [];
        state.rows.boss = mergeLocalBoss(fetched, dk);
      } else if (targetTab === 'wanted' && state.wantedSub === 'week') {
        state.rows.week = root.N3Cloud ? await root.N3Cloud.fetchWeeklyExpLeaderboard(wk, 20) : [];
      } else if (targetTab === 'wanted' && state.wantedSub === 'level') {
        state.rows.level = root.N3Cloud ? await root.N3Cloud.fetchProfilesLeaderboard('totalExp', 30) : [];
      } else if (targetTab === 'voyage') {
        const raw = root.N3Cloud ? await root.N3Cloud.fetchProfilesLeaderboard('pathRankScore', 30) : [];
        state.rows.voyage = LB.sortVoyageRows(raw);
      }
    } finally {
      state.loading = false;
      if ((App.page === 'boss' || App.page === 'rank') && !state.battle) App.render();
    }
  }

  // ── Render thành phần BXH ──
  function rivalBannerHTML(rows, mode) {
    const hint = LB.calcRivalHint(rows, myUid(), mode);
    if (hint.status === 'unranked') {
      const msg = mode === 'boss'
        ? '⚔️ Đánh 1 trận Daily Boss trong khung giờ vàng để ghi tên lên bảng PK!'
        : '✨ Hoàn thành 1 phiên học để ghi tên lên Bảng xếp hạng!';
      return `<div class="rival-banner"><span>${msg}</span></div>`;
    }
    if (hint.status === 'leading') {
      const tail = hint.targetName ? ` · dẫn trước <b>${esc(hint.targetName)}</b> <b>+${hint.gap.toLocaleString('vi-VN')} ${esc(hint.unitLabel)}</b>` : '';
      return `<div class="rival-banner leading"><span>👑 Bạn đang giữ <b>Top #1</b>${tail}!</span></div>`;
    }
    return `<div class="rival-banner"><span>🎯 Còn cách <b>${esc(hint.targetName)}</b> <b>${hint.gap.toLocaleString('vi-VN')} ${esc(hint.unitLabel)}</b> để lên <b>Hạng #${hint.nextRank}</b>!</span></div>`;
  }

  function streakHTML(streak) {
    const n = Number(streak) || 0;
    if (n <= 0) return '';
    const tier = root.N3Art && root.N3Art.flameTier ? root.N3Art.flameTier(n) : (n >= 7 ? 3 : 1);
    const ic = root.N3Art && root.N3Art.flame ? root.N3Art.flame(n) : '🔥';
    return `<span class="streak-pill t${tier}${tier >= 3 ? ' hot' : ''}" title="Chuỗi ${n} ngày học liên tiếp">${ic} ${n}</span>`;
  }

  function lbRowsHTML(rows, mode) {
    if (!rows.length) return `<p class="muted" style="text-align:center;padding:18px 0">Chưa có hải tặc nào ghi danh. Hãy là người đầu tiên!</p>`;
    const uid = myUid();
    return `<div class="lb-list">${rows.map((r, i) => {
      const rank = i + 1;
      const rCls = rank === 1 ? 'top1' : rank === 2 ? 'top2' : rank === 3 ? 'top3' : '';
      const rankLabel = rank === 1 ? '👑' : `#${rank}`;
      const crewId = r.crew || 'luffy';
      const stg = Number(r.stage) >= 2 ? 2 : 1;
      const crewImg = root.N3Crew ? root.N3Crew.crewImage(crewId, stg) : `img/crew/${crewId}.webp`;
      const stageBadge = stg >= 2 ? ' <span class="tag" style="font-size:.7rem;padding:1px 5px">S2</span>' : '';
      let meta = '', scoreHTML = '';
      if (mode === 'boss') {
        meta = `${r.defeated ? '☠️ Đã hạ Boss' : '⚔️ Đã khiêu chiến'} · ${r.correct || 0}/15 câu`;
        scoreHTML = `${(r.damage || 0).toLocaleString('vi-VN')}<small>Damage</small>`;
      } else if (mode === 'weeklyExp') {
        meta = `Lv.${r.level || 1}`;
        scoreHTML = `+${(r.exp || 0).toLocaleString('vi-VN')}<small>EXP tuần</small>`;
      } else if (mode === 'level') {
        meta = `Tổng ${(r.totalExp || 0).toLocaleString('vi-VN')} EXP`;
        scoreHTML = `Lv.${r.level || 1}<small>Truy Nã</small>`;
      } else {
        const isl = LB.ISLANDS[r.islandId] || LB.ISLANDS.alabasta;
        const pct = r.pathTotal ? Math.round(100 * (r.pathDone || 0) / r.pathTotal) : 0;
        meta = `<span class="island-pill">🧭 ${esc(isl.name)}</span> · TB ${r.pathAvgBest || 0}%`;
        scoreHTML = `${r.pathDone || 0}/${r.pathTotal || 40}<small>${pct}% chặng</small>`;
      }
      return `<div class="lb-row${r.uid === uid ? ' me' : ''}">
        <span class="lb-rank ${rCls}">${rankLabel}</span>
        ${spriteWithFallback(crewImg, 'img/crew/luffy.webp', 'lb-avatar', r.name)}
        <div>
          <div class="lb-name-line"><span>${esc(r.name || 'Hải tặc')}</span>${stageBadge}${streakHTML(r.streak)}</div>
          <div class="lb-meta">${meta}</div>
        </div>
        <div class="lb-score">${scoreHTML}</div>
      </div>`;
    }).join('')}</div>`;
  }

  // ── Logic Trận đấu Boss ──
  function clearBattleTimers() {
    cameoTimers.forEach(clearTimeout); cameoTimers = [];
    animTimers.forEach(clearTimeout); animTimers = [];
    if (resolveTimer) { clearTimeout(resolveTimer); resolveTimer = null; }
    if (restTimer) { clearTimeout(restTimer); restTimer = null; }
  }

  function stopBattleTimer() {
    if (state.battleTimer) { clearInterval(state.battleTimer); state.battleTimer = null; }
    clearBattleTimers();
  }

  const adminFlags = () => (Store.adminMode && root.N3AdminUI ? root.N3AdminUI.flags : null);
  const selectedBoss = dk => {
    const af = adminFlags();
    if (af && af.bossOverrideId) {
      const found = Boss.BOSS_ROSTER.find(b => b.id === af.bossOverrideId);
      if (found) return found;
    }
    return Boss.bossForDay(dk);
  };

  function startBattle() {
    const d = now();
    const dk = LB.dayKeyUTC7(d);
    const af = adminFlags();
    const bypass = !!(af && af.bossAlwaysOpen);
    const playsToday = bypass ? 0 : playsTodayFor(dk);
    const check = Boss.canEnterBoss({ level: App.level(), completedSets: completedSetsCount(), playsToday });
    if (!bypass && !check.ok) { App.toast(check.message); return; }
    if (!bypass && !Boss.isWindowOpen(d)) { App.toast('Chưa đến khung giờ vàng (12:00–13:30 hoặc 19:30–22:00)!'); return; }

    const boss = selectedBoss(dk);
    const deck = Boss.buildBossDeck(App.db, B(), Boss.BOSS_HP_STEPS || 15);
    if (!deck.length) { App.toast('Chưa có đủ câu hỏi để tạo trận Boss!'); return; }

    const npc = activeNpc();
    // Ghi lượt ngày NGAY khi vào trận (tối đa 3 lượt/ngày, F5 không đánh lại lậu — QA 21/12)
    if (!bypass) {
      const gb = B().game.boss;
      if (gb.lastDay !== dk) {
        gb.lastDay = dk;
        gb.dayPlays = 1;
        gb.dayRewardedPart = false;
        gb.dayRewardedWin = false;
      } else {
        gb.dayPlays = Math.max(1, Number(gb.dayPlays) || 1) + 1;
      }
      App.changed();
      if (Store.flush) Store.flush();
    }
    const crewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : (App.companion ? App.companion() : 'luffy');
    const crewStage = root.N3CrewPage ? root.N3CrewPage.activeCrewStage(crewId) : 1;
    const crewSkin = root.N3CrewPage ? root.N3CrewPage.activeSkin(crewId) : '';
    const crewInfo = (root.N3Crew && root.N3Crew.crewById(crewId)) || (App.crew ? App.crew() : { name: 'Luffy' });
    state.lastResult = null;
    clearBattleTimers();
    const arenaBg = Boss.pickRandomArena();
    const heroFrames = Boss.heroFrames(crewId, crewStage);
    const bossFrames = boss.frames || null;
    const maxSteps = deck.length;
    state.battle = {
      dayKey: dk,
      crewStage,
      crewSkin,
      boss,
      npc,
      crewId,
      crewName: crewInfo.name || 'Luffy',
      arenaBg,
      heroFrames,
      bossFrames,
      deck,
      index: 0,
      hp: maxSteps,
      lagHp: maxSteps,
      maxHp: maxSteps,
      hearts: 3,
      combo: 0,
      correct: 0,
      answered: 0,          // số câu tự chọn đáp án (không tính hết giờ / Jinbei) → điều kiện thưởng tham gia
      totalDamage: 0,
      boosterLeft: npc ? npc.uses : 0,
      boosterUsedOnQ: false,
      doubleActive: false,
      hakiActive: false,
      shieldActive: false,
      retryActive: false,
      hintText: '',
      eliminated: [],
      slashing: false,
      selectedChoice: 0,
      answerChoice: 0,
      frozenUntil: 0,
      cameoFreezeUntil: 0,
      qStartMs: Date.now(),
      elapsedSec: 0,
      tickSec: 0,
      hitPending: false,
      resolving: false,
      resting: false,
      finishing: false,
      finishPhase: '',
      restOk: true,
      restText: '',
      spriteState: 'idle',
      heroAnim: 'idle',
      bossAnim: 'idle',
      bossAtkAnim: '',
      playerFx: '',
      atkVfx: '',
      impactVfx: '',
      dmgPop: null,
      clawVfx: false,
      dustVfx: false,
      shieldVfx: false,
      ultBanner: '',
      arenaFx: '',
      cameo: null,
      startedAt: Date.now()
    };
    preloadBattle(state.battle);
    startQuestionTimer();
    syncBodyBattleClass();
    App.render();
  }

  function preloadBattle(bt) {
    const npcList = Store.adminMode ? (Boss.NPC_BOOSTERS || []) : (bt.npc ? [bt.npc] : []);
    const npcUrls = npcList.flatMap(n => [n.boosterIcon, n.vfx, n.sprite].concat(Object.values(n.cameoFrames || {})));
    const urls = [bt.arenaBg]
      .concat(Object.values(bt.heroFrames || {}), Object.values(bt.bossFrames || {}))
      .concat(npcUrls)
      .concat(['img/vfx/hit-spark.webp', 'img/vfx/crit-burst.webp', 'img/vfx/boss-claw.webp', 'img/vfx/dust-burst.webp', 'img/vfx/ko-stamp.webp', 'img/vfx/victory-banner.webp']);
    urls.filter(Boolean).forEach(u => { const im = new Image(); im.decoding = 'async'; im.src = u; });
  }

  // Đồng hồ đứng yên khi ẩn tab / chuyển app / rời trang Boss: không bị tính sai oan
  const battlePaused = () => (typeof document !== 'undefined' && document.hidden) || App.page !== 'boss' || !!state.leaveTarget;
  const Q_SEC = () => Boss.QUESTION_TIME_SEC || 20;

  function startQuestionTimer() {
    if (state.battleTimer) clearInterval(state.battleTimer);
    state.battleTimer = setInterval(() => {
      const bt = state.battle;
      if (!bt) { clearInterval(state.battleTimer); state.battleTimer = null; return; }
      const nowMs = Date.now();
      const qSec = Q_SEC();
      if (bt.resolving || bt.resting || bt.finishing || battlePaused() || nowMs < bt.frozenUntil || nowMs < bt.cameoFreezeUntil) {
        bt.qStartMs = nowMs - bt.elapsedSec * 1000;
        return;
      }
      bt.elapsedSec = Math.min(qSec, (nowMs - bt.qStartMs) / 1000);
      const bar = document.getElementById('bossTimerFill');
      if (bar) bar.style.width = `${Math.max(0, 100 * (qSec - bt.elapsedSec) / qSec)}%`;
      const txt = document.getElementById('bossTimerTxt');
      if (txt) txt.textContent = `${Math.max(0, Math.ceil(qSec - bt.elapsedSec))}s`;
      const tk = Boss.countdownTick(bt.elapsedSec, qSec, bt.tickSec);
      if (tk) { bt.tickSec = tk; if (root.N3FX) root.N3FX.tick(tk); }
      if (bt.elapsedSec >= qSec) handleBossAnswer(0);
    }, 150);
  }

  function swapCameoPhase(phase) {
    const bt = state.battle;
    if (!bt || !bt.cameo) return;
    bt.cameo.phase = phase;
    const frames = bt.cameo.npc && bt.cameo.npc.cameoFrames;
    const nextSrc = frames && frames[phase];
    const wrap = document.querySelector('.boss-cameo');
    if (wrap) {
      wrap.classList.remove('phase-enter', 'phase-cast', 'phase-exit');
      wrap.classList.add('phase-' + phase);
      const img = wrap.querySelector('.cameo-sprite');
      if (img && nextSrc) img.src = nextSrc;
    }
    const ov = document.querySelector('.booster-zoom-overlay');
    if (ov) {
      ov.classList.remove('phase-enter', 'phase-cast', 'phase-exit');
      ov.classList.add('phase-' + phase);
      const heroImg = ov.querySelector('.booster-zoom-hero');
      if (heroImg && nextSrc) heroImg.src = nextSrc;
    }
  }

  function triggerCameo(npc, opts) {
    const bt = state.battle;
    if (!bt || !npc) return;
    cameoTimers.forEach(clearTimeout); cameoTimers = [];
    const dur = Math.max(900, Number(opts && opts.durationMs) || 1060);
    const castAt = Math.round(dur * 0.21);
    const exitAt = Math.round(dur * 0.80);
    bt.cameo = { npc, active: true, phase: 'enter', dur, seq: ++cameoSeq };
    bt.cameoFreezeUntil = Date.now() + dur;
    cameoTimers.push(setTimeout(() => swapCameoPhase('cast'), castAt));
    cameoTimers.push(setTimeout(() => swapCameoPhase('exit'), exitAt));
    cameoTimers.push(setTimeout(() => {
      if (state.battle && state.battle.cameo) {
        state.battle.cameo = null;
        state.battle.slashing = false;
        const el = document.querySelector('.boss-cameo');
        if (el) el.remove();
        const ov = document.querySelector('.booster-zoom-overlay');
        if (ov) ov.remove();
      }
    }, dur));
  }

  function activateBooster() {
    const bt = state.battle;
    const af = adminFlags();
    const inf = !!(af && af.infBooster);
    if (!bt || !bt.npc || bt.resolving || bt.resting || bt.finishing || bt.boosterUsedOnQ || (!inf && bt.boosterLeft <= 0)) return;
    const q = bt.deck[bt.index];
    if (!q) return;
    if (root.N3FX) root.N3FX.booster(bt.npc.id);

    if (bt.npc.id === 'jinbei') {
      const res = Boss.applySafeSkip(bt);
      if (!res.ok && !inf) return;
      if (!inf) bt.boosterLeft = res.state.boosterLeft;
      bt.boosterUsedOnQ = true;
      bt.resolving = true;
      bt.hp = Math.max(0, bt.hp - 1);
      triggerCameo(bt.npc);
      App.toast('🌊 Hải Lưu Đổi Hướng! Qua câu an toàn (0 Damage · giữ Tim & Combo)');
      App.render();
      resolveTimer = setTimeout(() => {
        if (!state.battle) return;
        // Qua an toàn ở câu cuối = thắng trận → vẫn có màn & nhạc thắng
        if (state.battle.index + 1 >= state.battle.deck.length) { playFinishSequence('victory'); return; }
        state.battle.resolving = false;
        state.battle.index++;
        advanceAfterQuestion();
      }, Math.min(stepDelayMs, 1080));
      return;
    }

    if (!inf) bt.boosterLeft--;
    bt.boosterUsedOnQ = true;
    triggerCameo(bt.npc);
    if (bt.npc.id === 'law') {
      bt.eliminated = root.N3Crew.lawEliminate(q.answer);
      bt.slashing = true;
      App.toast('💠 ROOM! Đã cắt bỏ 2 đáp án sai');
    } else if (bt.npc.id === 'ace') {
      bt.doubleActive = true;
      App.toast('🔥 Hỏa Quyền! Câu này đúng gây ×2 Damage');
    } else if (bt.npc.id === 'shirahoshi') {
      bt.shieldActive = true;
      App.toast('🐚 Hải Vương Khiên! Đỡ đòn nếu sai hoặc hết giờ');
    } else if (bt.npc.id === 'boa') {
      bt.frozenUntil = Date.now() + 15000;
      App.toast('💎 Hóa Đá Mero Mero! Đóng băng đồng hồ 15 giây');
    } else if (bt.npc.id === 'shanks') {
      bt.hakiActive = true;
      bt.eliminated = root.N3Crew.shanksEliminate(q.answer);
      bt.slashing = true;
      bt.hintText = '👑 Haki Bá Vương — Đã cắt 1 đáp án sai · Trả lời đúng tự động nổ Crit tốc độ & Tuyệt chiêu Nộ!';
      App.toast('👑 Haki Bá Vương! Cắt 1 đáp án sai · Auto Crit & Tuyệt chiêu Nộ!');
    }
    App.render();
  }

  function applyLiveFrameClasses() {
    const bt = state.battle;
    if (!bt) return;
    document.querySelectorAll('[data-hero-frame]').forEach(im => {
      im.classList.toggle('active', im.dataset.heroFrame === bt.heroAnim);
    });
    document.querySelectorAll('[data-boss-frame]').forEach(im => {
      im.classList.toggle('active', !bt.bossAtkAnim && im.dataset.bossFrame === bt.bossAnim);
    });
    document.querySelectorAll('[data-boss-atk-frame]').forEach(im => {
      im.classList.toggle('active', !!bt.bossAtkAnim && im.dataset.bossAtkFrame === bt.bossAtkAnim);
    });
  }

  function scheduleAnim(fn, ratio) {
    const ms = Math.max(0, Math.round(stepDelayMs * ratio));
    animTimers.push(setTimeout(() => {
      if (!state.battle) return;
      fn(state.battle);
      applyLiveFrameClasses();
    }, ms));
  }

  /** Đúng lúc trúng đòn: phát tiếng và cho thanh máu / tim tụt (hiệu ứng CSS dùng cùng độ trễ qua --hit-delay) */
  function landHit(b, sound) {
    b.hitPending = false;
    if (root.N3FX && sound) sound(root.N3FX);
    const fill = document.querySelector('.boss-hp-fill'), txt = document.querySelector('.boss-hp-txt'), hearts = document.querySelector('.pk-hearts');
    if (fill) fill.style.width = hpPercent(b.hp, b.maxHp) + '%';
    if (txt) txt.textContent = `${b.hp} / ${b.maxHp} HP`;
    if (hearts) hearts.innerHTML = heartsRowHTML(b.hearts);
  }

  function enterRestOrNext(ok, text) {
    const bt = state.battle;
    if (!bt) return;
    bt.resolving = false;
    const isOver = bt.hearts <= 0 || bt.index + 1 >= bt.deck.length;
    const waitMs = stepDelayMs < 300 ? 0 : restDelayMs;
    if (waitMs <= 0 || isOver) {
      bt.index++;
      advanceAfterQuestion();
      return;
    }
    bt.resting = true;
    bt.restOk = ok;
    bt.restText = text;
    App.render();
    restTimer = setTimeout(() => {
      if (!state.battle || !state.battle.resting) return;
      state.battle.resting = false;
      state.battle.index++;
      advanceAfterQuestion();
    }, waitMs);
  }

  function skipRestNow() {
    if (!state.battle || !state.battle.resting) return;
    if (restTimer) { clearTimeout(restTimer); restTimer = null; }
    state.battle.resting = false;
    state.battle.index++;
    advanceAfterQuestion();
  }

  function handleBossAnswer(choice) {
    const bt = state.battle;
    if (!bt || bt.resolving || bt.resting) return;
    const q = bt.deck[bt.index];
    if (!q) return;

    const ok = choice === q.answer;
    if (!ok && bt.retryActive && choice > 0) {
      bt.retryActive = false;
      bt.eliminated.push(choice);
      App.toast('👑 Haki Quan Sát cứu 1 lần! Hãy chọn lại');
      App.render();
      return;
    }

    animTimers.forEach(clearTimeout); animTimers = [];
    if (resolveTimer) { clearTimeout(resolveTimer); resolveTimer = null; }

    bt.resolving = true;
    if (choice > 0) bt.answered++;
    bt.selectedChoice = choice;
    bt.answerChoice = q.answer;
    bt.lagHp = bt.hp;
    bt.lagHearts = bt.hearts;
    bt.hitPending = false;
    bt.playerFx = '';
    bt.atkVfx = '';
    bt.impactVfx = '';
    bt.dmgPop = null;
    bt.clawVfx = false;
    bt.dustVfx = false;
    bt.shieldVfx = false;
    bt.ultBanner = '';
    bt.arenaFx = '';
    bt.bossAtkAnim = '';

    const vocabInfo = vocabOf(q);
    const meaning = (q.vi || (vocabInfo && vocabInfo.meaning) || '').trim();
    let restSummary = '';

    let triggerOneHit = false;
    if (ok) {
      bt.combo++;
      bt.correct++;
      const dmg = Boss.calcDamage({ correct: true, elapsedSec: bt.elapsedSec, combo: bt.combo, stage: bt.crewStage || 1, doubleActive: bt.doubleActive, hakiActive: bt.hakiActive });
      const af = adminFlags();
      const oneHit = !!(af && af.oneHitBoss);
      triggerOneHit = oneHit;
      if (oneHit) { dmg.damage = 99999; dmg.critSpeed = true; dmg.skillBurst = true; }
      const wasAlive = bt.hp > 0;
      const isCrit = dmg.critSpeed || dmg.skillBurst;
      bt.totalDamage += dmg.damage;
      bt.hp = oneHit ? 0 : Math.max(0, bt.hp - 1);
      bt.playerFx = 'attacking';
      bt.heroAnim = 'atk1';
      bt.bossAnim = wasAlive ? 'idle' : 'ko';
      bt.hitPending = true;
      bt.atkVfx = bt.heroFrames ? '' : `img/vfx/atk-${bt.crewId}.webp`;
      bt.impactVfx = isCrit ? 'img/vfx/crit-burst.webp' : 'img/vfx/hit-spark.webp';
      bt.dmgPop = { text: `-${dmg.damage.toLocaleString('vi-VN')}${dmg.skillBurst ? ' ULT!' : dmg.critSpeed ? ' CRIT!' : ''}`, crit: isCrit };
      bt.spriteState = bt.hp === 0 ? 'ko' : 'hurt';
      bt.arenaFx = isCrit ? 'shake' : '';
      bt.ultBanner = dmg.skillBurst ? `⚡ TUYỆT CHIÊU NỘ! +${dmg.damage.toLocaleString('vi-VN')} CRIT!` : '';
      restSummary = `${isCrit ? '⚡ CRIT!' : '✅ Chính xác!'}${meaning ? ' ' + meaning : ''}`;
      scheduleAnim(b => {
        b.heroAnim = 'atk2';
        if (wasAlive) b.bossAnim = 'hurt1';
        landHit(b, FX => (dmg.skillBurst ? FX.bossUlt() : FX.bossHit(dmg.critSpeed)));
      }, HIT_RATIO);
      scheduleAnim(b => { b.heroAnim = 'atk3'; if (b.hp > 0) b.bossAnim = 'hurt2'; }, 0.53);
      scheduleAnim(b => {
        if (b.hp === 0) { b.bossAnim = 'ko'; b.heroAnim = 'win'; }
        else { b.heroAnim = 'idle'; b.bossAnim = (isCrit || b.hp <= Math.ceil(b.maxHp / 2)) ? 'rage' : 'recover'; }
      }, 0.75);
    } else if (bt.shieldActive) {
      bt.shieldActive = false;
      bt.shieldVfx = true;
      bt.hp = Math.max(0, bt.hp - 1);
      restSummary = `🐚 Khiên đỡ đòn!${meaning ? ' ' + meaning : ''}`;
      if (root.N3FX) root.N3FX.shieldBlock();
      App.toast('🐚 Hải Vương Khiên đã đỡ đòn! Giữ nguyên Tim & Combo');
    } else {
      bt.hearts = Math.max(0, bt.hearts - 1);
      bt.combo = 0;
      bt.hp = Math.max(0, bt.hp - 1);
      const hurtPose = Boss.heroHurtFrame(bt.hearts);
      bt.playerFx = 'hit';
      bt.clawVfx = true;
      bt.dustVfx = true;
      bt.arenaFx = 'player-hit';
      const bossCanHit = !!bt.bossFrames && bt.hp > 0;
      bt.bossAtkAnim = bossCanHit ? 'atk1' : '';
      bt.heroAnim = 'idle';
      restSummary = `${choice === 0 ? `⏰ Hết ${Q_SEC()}s!` : '❌ Sai rồi!'}${meaning ? ' ' + meaning : ''}`;
      bt.hitPending = true;
      scheduleAnim(b => {
        b.bossAtkAnim = bossCanHit ? 'atk2' : '';
        b.heroAnim = 'hurt1';
        landHit(b, FX => FX.playerHurt());
      }, HIT_RATIO);
      scheduleAnim(b => {
        b.bossAtkAnim = bossCanHit ? 'atk3' : '';
        b.heroAnim = hurtPose === 'hurt2' ? 'hurt2' : 'recover';
      }, 0.56);
    }

    App.render();
    resolveTimer = setTimeout(() => {
      if (!state.battle) return;
      const b = state.battle;
      b.bossAtkAnim = '';
      if (b.hp > 0) b.bossAnim = 'idle';
      if (b.hearts > 0 && b.hp > 0) b.heroAnim = 'idle';
      // Thắng (hoàn thành 15/15 hoặc Admin 1-Hit) -> Banner VICTORY + "THÀNH CÔNG!" · Thua (hết 3 tim) -> Banner K.O. + "THẤT BẠI!"
      const isLastQ = b.index + 1 >= b.deck.length;
      if (b.hearts <= 0) {
        playFinishSequence('lose');
        return;
      }
      if (b.hp === 0 && b.hearts > 0 && (isLastQ || triggerOneHit)) {
        playFinishSequence('victory');
        return;
      }
      enterRestOrNext(ok || b.shieldVfx, restSummary);
    }, stepDelayMs);
  }

  function playFinishSequence(outcome) {
    const bt = state.battle;
    if (!bt || bt.finishing) return;
    bt.resolving = false;
    bt.resting = false;
    bt.finishing = true;
    bt.hitPending = false;
    bt.doubleActive = false;
    bt.hakiActive = false;
    bt.shieldActive = false;
    bt.frozenUntil = 0;
    if (outcome === 'lose') {
      bt.heroAnim = 'hurt2';
      bt.finishPhase = 'lose';
      if (root.N3FX) root.N3FX.bossLose();
    } else {
      bt.bossAnim = 'ko';
      bt.spriteState = 'ko';
      bt.heroAnim = 'win';
      bt.finishPhase = 'victory';
      if (root.N3FX) { root.N3FX.bossKO(); root.N3FX.confetti(36); }
    }
    if (stepDelayMs < 300) {
      finishBattle();
      return;
    }
    App.render();
    animTimers.push(setTimeout(() => {
      if (!state.battle) return;
      finishBattle();
    }, outcome === 'lose' ? 1250 : 1450));
  }

  function advanceAfterQuestion() {
    const bt = state.battle;
    if (!bt) return;
    bt.doubleActive = false;
    bt.hakiActive = false;
    bt.retryActive = false;
    bt.boosterUsedOnQ = false;
    bt.hintText = '';
    bt.eliminated = [];
    bt.slashing = false;
    bt.selectedChoice = 0;
    bt.answerChoice = 0;
    bt.frozenUntil = 0;
    bt.cameoFreezeUntil = 0;
    bt.lagHp = bt.hp;
    bt.playerFx = '';
    bt.atkVfx = '';
    bt.impactVfx = '';
    bt.dmgPop = null;
    bt.clawVfx = false;
    bt.dustVfx = false;
    bt.shieldVfx = false;
    bt.ultBanner = '';
    bt.arenaFx = '';
    bt.resting = false;
    bt.restText = '';
    bt.bossAtkAnim = '';
    bt.spriteState = bt.hp === 0 ? 'ko' : 'idle';
    bt.bossAnim = bt.hp === 0 ? 'ko' : 'idle';
    bt.heroAnim = bt.hearts <= 0 ? 'hurt2' : (bt.hp === 0 ? 'win' : 'idle');

    if (bt.hearts <= 0 || bt.index >= bt.deck.length) {
      finishBattle();
      return;
    }
    bt.qStartMs = Date.now();
    bt.elapsedSec = 0;
    bt.tickSec = 0;
    App.render();
  }

  async function finishBattle() {
    stopBattleTimer();
    const bt = state.battle;
    if (!bt) return;
    const defeated = bt.hp === 0 && bt.hearts > 0;
    const b = B();
    const gb = b.game.boss;
    const isFirstKill = defeated && !gb.defeatedIds.includes(bt.boss.id);
    const crewMaxed = !!root.N3Crew && (bt.crewStage || 1) >= root.N3Crew.MAX_STAGE;
    const sameDay = gb.lastDay === bt.dayKey;
    const rw = Boss.calcDailyBestDelta({
      defeated, isFirstKill, dayType: bt.boss.dayType, crewMaxed, answered: bt.answered,
      prevPart: sameDay && !!gb.dayRewardedPart,
      prevWin: sameDay && !!gb.dayRewardedWin
    });
    // Nội tại Franky: +Berry thưởng Đấu Boss
    if (root.N3Crew && rw.berry > 0) {
      const withF = root.N3Crew.applyPassive(bt.crewId, bt.crewStage || 1, 'berry', rw.berry, { feature: 'boss' });
      rw.crewBerry = withF - rw.berry; rw.berry = withF;
    }

    if (!sameDay) { gb.dayRewardedPart = false; gb.dayRewardedWin = false; }
    gb.lastDay = bt.dayKey;
    if (!rw.tooFew) gb.dayRewardedPart = true;
    if (defeated) gb.dayRewardedWin = true;
    gb.bestDmg = Math.max(gb.bestDmg || 0, bt.totalDamage);
    if (defeated) {
      gb.wins = (gb.wins || 0) + 1;
      if (isFirstKill) gb.defeatedIds.push(bt.boss.id);
    }
    App.markStudyDone({ kind: 'boss', completed: true });
    if (rw.berry > 0) App.addDaily('berry', rw.berry);
    if (rw.exp > 0) App.gainExp(rw.exp);
    if (rw.items > 0 && P.addCrewItem) P.addCrewItem(b, Store.dev, bt.crewId, rw.items);
    App.changed();

    const ms = Date.now() - bt.startedAt;
    const snap = LB.buildProfileSnapshot(b, App.db, { name: myName() }, Date.now());
    const bossEntry = {
      name: String(snap.name || '').slice(0, 40), crew: snap.crew, stage: snap.stage, npc: bt.npc ? bt.npc.id : '',
      damage: bt.totalDamage, correct: bt.correct, defeated, streak: snap.streak, ms, t: Date.now()
    };

    state.localBossEntry = { dayKey: bt.dayKey, entry: Object.assign({ uid: myUid() }, bossEntry) };
    state.rows.boss = mergeLocalBoss(state.rows.boss, bt.dayKey);
    state.lastResult = { boss: bt.boss, crewId: bt.crewId, defeated, isFirstKill, totalDamage: bt.totalDamage, correct: bt.correct, rewards: rw };
    state.battle = null;
    syncBodyBattleClass();
    refreshFab();
    App.render();
    if (root.N3NotifyClient) root.N3NotifyClient.recordStudyMilestone({ kind: 'boss', completed: true });
    if (root.N3WidgetClient) root.N3WidgetClient.checkMilestonePrompt();

    if (root.N3Cloud) {
      await root.N3Cloud.submitBossScore(bt.dayKey, bossEntry);
    }
    syncAfterStudy(rw.exp);
    await loadTabData('boss');
  }

  function heartIconHTML(full) {
    const src = full ? 'img/vfx/heart-full.webp' : 'img/vfx/heart-broken.webp';
    const fb = full ? '❤️' : '💔';
    return `<span class="pk-heart"><img src="${src}" alt="" onerror="this.style.display='none';this.nextElementSibling.hidden=false" decoding="async"><span hidden>${fb}</span></span>`;
  }

  const heartsRowHTML = n => [0, 1, 2].map(i => heartIconHTML(i < n)).join('');
  const hpPercent = (hp, max) => Math.max(0, Math.round((hp * 100) / max));

  // ── Render chính trang #boss ──
  function renderBattle() {
    const bt = state.battle;
    const q = bt.deck[bt.index];
    // Đòn chưa tới nơi thì vẫn hiện máu / tim cũ
    const shownHp = bt.hitPending ? bt.lagHp : bt.hp;
    const hpPct = hpPercent(shownHp, bt.maxHp);
    const lagPct = Math.max(hpPct, Math.round(((bt.lagHp != null ? bt.lagHp : bt.hp) * 100) / bt.maxHp));
    const ragePct = Boss.ragePercent(bt.combo);
    const spriteSrc = bt.boss.sprites[bt.spriteState] || bt.boss.sprites.idle;
    const ownFrames = !Boss.hasOwnHeroFrames || Boss.hasOwnHeroFrames(bt.crewId);
    const crewImg = ownFrames
      ? (root.N3Crew ? root.N3Crew.crewImage(bt.crewId, bt.crewStage || 1, bt.crewSkin || '') : `img/crew/${bt.crewId}.webp`)
      : 'img/crew/luffy.webp';
    const heartsHTML = heartsRowHTML(bt.hitPending ? bt.lagHearts : bt.hearts);
    const dayTag = bt.boss.dayOfWeek === 0 ? 'Tứ Hoàng CN' : `Boss T${bt.boss.dayOfWeek + 1}`;
    const overkill = '';
    const ult = bt.ultBanner ? `<div class="boss-ult-overlay">${esc(bt.ultBanner)}</div>` : '';
    const edgeAuraCls = bt.previewAura ? `active ${bt.previewAura}` : (bt.doubleActive ? 'active ace' : (bt.hakiActive ? 'active shanks' : (Date.now() < bt.frozenUntil ? 'active boa' : (bt.shieldActive ? 'active shirahoshi' : ''))));
    const edgeAuraHTML = edgeAuraCls ? `<div class="boss-edge-aura ${edgeAuraCls}" aria-hidden="true"></div>` : '';
    const cameoSpriteSrc = bt.cameo && bt.cameo.npc.cameoFrames
      ? (bt.cameo.npc.cameoFrames[bt.cameo.phase || 'enter'] || bt.cameo.npc.sprite)
      : (bt.cameo ? bt.cameo.npc.sprite : '');
    const cameoDurSec = ((bt.cameo && bt.cameo.dur) || 1060) / 1000;
    const zoomImgSrc = bt.cameo && bt.cameo.npc ? (bt.cameo.npc.vfx || bt.cameo.npc.boosterIcon || '') : '';
    const zoomOverlayHTML = bt.cameo && bt.cameo.active ? `
      <div class="booster-zoom-overlay cast phase-${esc(bt.cameo.phase || 'enter')}" data-seq="${bt.cameo.seq || 0}" style="--fx-accent:${esc(bt.cameo.npc.accent)};--cameo-dur:${cameoDurSec}s" aria-hidden="true">
        <div class="booster-zoom-tint"></div>
        <div class="booster-zoom-ring"></div>
        ${zoomImgSrc ? `<img class="booster-zoom-vfx" src="${esc(zoomImgSrc)}" alt="" onerror="this.style.display='none'" decoding="async">` : ''}
        <div class="booster-zoom-stage">
          ${spriteWithFallback(cameoSpriteSrc, bt.cameo.npc.sprite, 'booster-zoom-hero', bt.cameo.npc.name)}
          <div class="booster-zoom-callout">${esc(bt.cameo.npc.callout)}</div>
        </div>
      </div>` : '';
    const finishOverlayHTML = bt.finishing && bt.finishPhase === 'victory' ? `
      <div class="boss-finish-overlay show" aria-hidden="true">
        <div class="boss-finish-wrap victory-pop">
          <div class="boss-finish-stage">
            <img class="boss-finish-banner" src="img/vfx/victory-banner.webp" alt="Victory!" decoding="async">
            <svg class="boss-finish-arc win" viewBox="0 0 640 360" aria-hidden="true">
              <defs><path id="bossWinArc" d="M 114,182 Q 320,224 526,182" /></defs>
              <text text-anchor="middle" dominant-baseline="central"><textPath href="#bossWinArc" startOffset="50%">THÀNH CÔNG!</textPath></text>
            </svg>
          </div>
        </div>
      </div>` : (bt.finishing && bt.finishPhase === 'lose' ? `
      <div class="boss-finish-overlay show" aria-hidden="true">
        <div class="boss-finish-wrap slam">
          <div class="boss-finish-stage">
            <img class="boss-finish-banner" src="img/vfx/ko-stamp.webp" alt="K.O.!" decoding="async">
            <svg class="boss-finish-arc lose" viewBox="0 0 640 360" aria-hidden="true">
              <defs><path id="bossLoseArc" d="M 132,194 Q 330,172 528,194" /></defs>
              <text text-anchor="middle" dominant-baseline="central"><textPath href="#bossLoseArc" startOffset="50%">THẤT BẠI!</textPath></text>
            </svg>
          </div>
        </div>
      </div>` : '');
    const cameo = bt.cameo && bt.cameo.active ? `
      <div class="boss-cameo active phase-${esc(bt.cameo.phase || 'enter')}" data-seq="${bt.cameo.seq || 0}" style="--cameo-accent:${esc(bt.cameo.npc.accent)};--cameo-dur:${cameoDurSec}s">
        <div class="cameo-npc">
          ${spriteWithFallback(cameoSpriteSrc, bt.cameo.npc.sprite, 'cameo-sprite', bt.cameo.npc.name)}
        </div>
      </div>` : '';
    const atkHTML = bt.atkVfx ? `
      <div class="atk-vfx">
        <img src="${esc(bt.atkVfx)}" alt="" onerror="this.style.display='none';this.parentElement.classList.add('fallback')" decoding="async">
      </div>` : '';
    const impactHTML = bt.impactVfx ? `
      <div class="impact-vfx">
        <img src="${esc(bt.impactVfx)}" alt="" onerror="this.style.display='none';this.parentElement.classList.add('fallback')" decoding="async">
      </div>` : '';
    const dmgPopHTML = bt.dmgPop ? `<span class="dmg-pop${bt.dmgPop.crit ? ' crit' : ''}">${esc(bt.dmgPop.text)}</span>` : '';
    const koFxHTML = '';
    const clawHTML = bt.clawVfx ? `
      <div class="claw-vfx">
        <img src="img/vfx/boss-claw.webp" alt="" onerror="this.style.display='none';this.parentElement.classList.add('fallback')" decoding="async">
      </div>` : '';
    const dustHTML = bt.dustVfx ? `<img src="img/vfx/dust-burst.webp" alt="" class="dust-vfx" onerror="this.style.display='none'" decoding="async">` : '';
    const shieldHTML = bt.shieldVfx ? `<div class="shield-vfx"><img src="img/vfx/booster-shirahoshi-shield.webp" alt="" onerror="this.style.display='none'" decoding="async"></div>` : '';

    const heroVisualHTML = bt.heroFrames
      ? Object.keys(bt.heroFrames).map(k =>
          `<img src="${esc(bt.heroFrames[k])}" alt="${esc(bt.crewName)}" data-hero-frame="${k}" class="sprite-layer${bt.heroAnim === k ? ' active' : ''}" decoding="async">`
        ).join('')
      : spriteWithFallback(crewImg, 'img/crew/luffy.webp', 'fighter-img', bt.crewName);

    const bossVisualHTML = bt.bossFrames
      ? ['idle', 'hurt1', 'hurt2', 'recover', 'rage', 'ko'].map(k =>
          `<img src="${esc(bt.bossFrames[k])}" alt="${esc(bt.boss.name)}" data-boss-frame="${k}" class="sprite-layer${!bt.bossAtkAnim && bt.bossAnim === k ? ' active' : ''}" decoding="async">`
        ).join('')
      : spriteWithFallback(spriteSrc, 'img/ui/jolly-roger.webp', 'boss-sprite ' + bt.spriteState, bt.boss.name);

    const bossAtkLayerHTML = bt.bossFrames ? `
      <div class="boss-atk-layer" aria-hidden="true">
        ${['atk1', 'atk2', 'atk3'].map(k =>
          `<img src="${esc(bt.bossFrames[k])}" alt="" data-boss-atk-frame="${k}" class="sprite-layer${bt.bossAtkAnim === k ? ' active' : ''}" decoding="async">`
        ).join('')}
      </div>` : '';

    const af = adminFlags();
    const inf = !!(af && af.infBooster);
    const chargeCls = inf || bt.boosterLeft >= 2 ? 'charge-full' : bt.boosterLeft === 1 ? 'charge-low' : 'charge-empty';
    const dotsHTML = inf
      ? `<span class="booster-inf">∞</span>`
      : [0, 1].map(i => `<span class="booster-dot${i >= bt.boosterLeft ? ' used' : ''}"></span>`).join('');
    const boosterDisabled = !bt.npc || bt.resolving || bt.resting || bt.boosterUsedOnQ || (!inf && bt.boosterLeft <= 0);
    const restBarHTML = bt.resting ? `
      <div class="boss-rest-bar ${bt.restOk ? 'ok' : 'bad'}">
        <span>${esc(bt.restText || (bt.restOk ? '✅ Chính xác!' : '❌ Sai rồi!'))}</span>
        <button class="btn primary boss-next-btn" data-action="boss-next">Tiếp ngay →</button>
      </div>` : '';

    syncBodyBattleClass();
    const qSec = Q_SEC();
    return `
      <div class="boss-arena ${bt.boss.tier === 'yonko' ? 'yonko' : ''} ${bt.arenaFx}" style="--hit-delay:${bt.shieldVfx ? 0 : hitDelayMs()}ms">
        ${edgeAuraHTML}
        ${zoomOverlayHTML}
        ${finishOverlayHTML}
        <div class="boss-stage ${bt.heroFrames ? 'anim-2d' : ''} ${bt.boss.tier === 'yonko' ? 'yonko' : ''} ${bt.arenaFx}">
          <img src="${esc(bt.arenaBg || bt.boss.arena)}" alt="" class="arena-bg" onerror="this.style.display='none'" decoding="async">
          <div class="pk-hud-row">
            <div class="pk-box player">
              ${spriteWithFallback(crewImg, 'img/crew/luffy.webp', 'pk-avatar', bt.crewName)}
              <div class="pk-info">
                <div class="pk-top"><strong>${esc(bt.crewName)} · Lv.${App.level()}</strong><span class="pk-hearts">${heartsHTML}</span></div>
                <div class="pk-sub">Câu ${Math.min(bt.index + 1, bt.deck.length)}/${bt.deck.length} · Combo ×${bt.combo}</div>
                <div class="rage-bar" title="Thanh Nộ (đầy ở Combo ×3, ×6, ×9, ×12, ×15)"><span class="rage-fill${ragePct === 100 ? ' full' : ''}" style="width:${ragePct}%"></span></div>
              </div>
            </div>
            <div class="pk-box boss">
              ${spriteWithFallback(bt.boss.sprites.idle, 'img/ui/jolly-roger.webp', 'pk-avatar', bt.boss.name)}
              <div class="pk-info">
                <div class="pk-top"><strong>${esc(bt.boss.name)}</strong><span class="pk-badge${bt.boss.tier === 'yonko' ? ' yonko' : ''}">${esc(dayTag)}</span></div>
                <div class="boss-hp-bar"><span class="boss-hp-lag" style="width:${lagPct}%"></span><span class="boss-hp-fill" style="width:${hpPct}%"></span></div>
                <div class="pk-sub boss-hp-txt">${shownHp} / ${bt.maxHp} HP</div>
              </div>
            </div>
          </div>

          <div class="boss-fighters">
            <div class="fighter player ${bt.heroFrames ? 'has-frames' : ''} ${bt.playerFx}">
              ${heroVisualHTML}
              ${clawHTML}
              ${dustHTML}
              ${shieldHTML}
            </div>
            ${atkHTML}
            <div class="fighter boss ${bt.bossFrames ? 'has-frames' : ''} ${bt.spriteState}">
              ${dmgPopHTML}
              ${bossVisualHTML}
              ${impactHTML}
              ${koFxHTML}
            </div>
            ${bossAtkLayerHTML}
          </div>

          ${cameo}
          ${overkill}
          ${ult}
        </div>

        ${root.N3AdminUI ? root.N3AdminUI.miniBarHTML('boss') : ''}
        <div class="boss-timer-bar"><span id="bossTimerFill" style="width:${Math.max(0, 100 * (qSec - bt.elapsedSec) / qSec)}%"></span></div>
        <div class="boss-controls layout-1">
          <div class="boss-metrics">
            <span class="boss-metric">💥 <b>${bt.totalDamage.toLocaleString('vi-VN')}</b> DMG</span>
            <span class="boss-metric">⏱ <b id="bossTimerTxt">${Math.max(0, Math.ceil(qSec - bt.elapsedSec))}s</b></span>
            <button class="boss-exit-btn" data-action="boss-exit" title="Thoát trận Đấu Boss">🚪 Thoát</button>
          </div>
          ${bt.npc ? `<button class="boss-booster-btn ${chargeCls}${bt.boosterUsedOnQ ? ' used-on-q' : ''}" style="--npc-accent:${esc(bt.npc.accent)}" data-action="boss-booster" ${boosterDisabled ? 'disabled' : ''} title="${esc(bt.npc.desc)}">
            ${spriteWithFallback(bt.npc.boosterIcon || bt.npc.sprite, bt.npc.sprite, 'booster-btn-icon', bt.npc.skill)}
            <span class="booster-btn-meta">
              <span class="booster-btn-top">
                <span class="booster-btn-name">${esc(bt.npc.skill)}</span>
                <span class="booster-dots">${dotsHTML}</span>
              </span>
              <span class="booster-btn-sub">${bt.boosterUsedOnQ ? 'Đã dùng ở câu này' : esc(bt.npc.short)}</span>
            </span>
          </button>` : `<span class="boss-booster-btn charge-empty" aria-disabled="true">
            <span class="booster-btn-meta"><span class="booster-btn-name">Chưa có Đồng minh</span><span class="booster-btn-sub">Chiêu mộ ở Băng Hải Tặc</span></span>
          </span>`}
        </div>
        ${bt.hintText ? `<p class="small" style="margin:0 0 8px;font-weight:700">${esc(bt.hintText)}</p>` : ''}
        <div class="panel boss-q-panel">
          <div class="small muted" style="margin-bottom:4px">Mondai ${q.mondai} · ${esc((App.db.mondai[q.mondai] && App.db.mondai[q.mondai].name) || '')}</div>
          <div class="jp boss-prompt" lang="ja">${App._.promptHTML(q, false)}</div>
        </div>
        <div class="boss-choices">
          ${q.choices.map((c, idx) => {
            const num = idx + 1;
            const elim = bt.eliminated.includes(num);
            const slashCls = elim && bt.slashing ? ' slashing' : '';
            const revealCls = (bt.resolving || bt.resting)
              ? (num === bt.answerChoice ? ' is-correct' : (num === bt.selectedChoice ? ' is-wrong' : ''))
              : '';
            const xrayCls = !!(af && af.xray && num === q.answer) ? ' admin-xray' : '';
            return `<button class="boss-choice${elim ? ' eliminated' : ''}${slashCls}${revealCls}${xrayCls}" data-action="boss-answer" data-choice="${num}" ${elim || bt.resolving || bt.resting ? 'disabled' : ''}><span class="jp" lang="ja">${App._.choiceHTML(q, c, false)}</span></button>`;
          }).join('')}
        </div>
        ${restBarHTML}
        ${state.leaveTarget ? `
        <div class="boss-rest-bar bad boss-leave-bar" role="alertdialog" aria-label="Rời trận Boss?">
          <span>⏸ Đang tạm dừng. Rời trận bây giờ sẽ <b>kết thúc trận</b> (giữ Damage đã gây, vẫn tính lượt hôm nay).</span>
          <span class="boss-leave-actions">
            <button class="btn primary" data-action="boss-leave-stay">Ở lại đánh tiếp</button>
            <button class="btn ghost" data-action="boss-leave-go">Rời trận</button>
          </span>
        </div>` : ''}
      </div>`;
  }

  function renderBossTab() {
    syncBodyBattleClass();
    const d = now();
    const dk = LB.dayKeyUTC7(d);
    const af = adminFlags();
    const bypass = !!(af && af.bossAlwaysOpen);
    const boss = selectedBoss(dk);
    const ws = Boss.windowStatus(d);
    const playsToday = bypass ? 0 : playsTodayFor(dk);
    const check = Boss.canEnterBoss({ level: App.level(), completedSets: completedSetsCount(), playsToday });
    const canFight = bypass || (ws.open && check.ok);
    const npc = activeNpc();

    const dropCrew = state.lastResult && root.N3Crew ? root.N3Crew.crewById(state.lastResult.crewId || 'luffy') : null;
    const resultHTML = state.lastResult ? `
      <div class="panel" style="margin-bottom:14px;border-color:#22c55e">
        <h3>${state.lastResult.defeated ? '🎉 Đã hạ gục ' + esc(state.lastResult.boss.name) + '!' : '⚔️ Hoàn thành khiêu chiến!'}</h3>
        <p>Tổng Damage PK: <b>${state.lastResult.totalDamage.toLocaleString('vi-VN')}</b> (${state.lastResult.correct}/15 câu) · Thưởng: <b>+${state.lastResult.rewards.berry} Berry</b> · <b>+${state.lastResult.rewards.exp} EXP</b>${state.lastResult.rewards.items ? ` · <img src="${esc(root.N3Crew ? root.N3Crew.itemImage(state.lastResult.crewId || 'luffy') : 'img/items/luffy.webp')}" alt="" class="gomu-ic" decoding="async"> <b>+${state.lastResult.rewards.items} ${esc(dropCrew ? dropCrew.itemName : 'Item Level Up')}</b>${state.lastResult.isFirstKill ? ' (First-Kill!)' : ''}` : ''}${state.lastResult.rewards.itemBerry ? ` · Item đổi thành <b>+${state.lastResult.rewards.itemBerry} Berry</b> (nhân vật đã tối đa)` : ''}</p>
        ${state.lastResult.rewards.tooFew ? `<p class="small muted">Tự trả lời ít nhất ${Boss.MIN_ANSWERS} câu để nhận thưởng tham gia. Lượt sau hôm nay vẫn nhận được nhé!</p>` : ''}
      </div>` : '';

    const activeCrew = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : 'luffy';
    const activeCrewObj = root.N3Crew ? root.N3Crew.crewById(activeCrew) : null;
    const usingLuffyFallback = Boss.hasOwnHeroFrames && !Boss.hasOwnHeroFrames(activeCrew);
    const rolloutNote = usingLuffyFallback
      ? `Đợt 1: <b>Luffy</b> xung phong đấu Boss <b>${esc(boss.name)}</b> (các thành viên & 6 Boss khác sắp cập nhật). Thưởng Item & nội tại vẫn tính cho <b>${esc(activeCrewObj ? activeCrewObj.name : activeCrew)}</b>.`
      : `Đợt 1: <b>Luffy</b> xung phong đấu Boss <b>${esc(boss.name)}</b> — các thành viên & 6 Boss khác sắp cập nhật.`;
    return `
      ${resultHTML}
      <div class="boss-hero ${boss.tier === 'yonko' ? 'yonko' : ''}">
        ${spriteWithFallback(boss.sprites.idle, 'img/ui/jolly-roger.webp', 'boss-portrait', boss.name)}
        <div>
          <span class="pill">${esc(boss.title)} · ${Boss.BOSS_HP_STEPS || 15}/${Boss.BOSS_HP_STEPS || 15} HP</span>
          <h2 style="margin:6px 0 4px">${esc(boss.name)}</h2>
          <p class="small muted" style="margin:0 0 8px">“${esc(boss.quote)}”</p>
          <p class="small muted" style="margin:0 0 8px">🏴‍☠️ ${rolloutNote}</p>
          <p class="small" style="margin:0 0 10px">${bypass
            ? `⚡ <b>Admin Super Saiyan: Đang mở Đấu Boss Daily mọi lúc!</b>`
            : ws.open
              ? `🟢 <b>Đang mở ${esc(ws.window.label)}</b> — còn <b>${Boss.formatCountdown(ws.remainingMs)}</b>`
              : `${root.N3Art.uiIcon('lock')} Ngoài khung giờ vàng (12:00–13:30 & 19:30–22:00) — ca kế sau <b>${Boss.formatCountdown(ws.nextInMs)}</b>`}</p>
          ${!bypass && !check.ok ? `<p class="small muted" style="margin:0 0 8px">⚠️ ${esc(check.message)}</p>` : ''}
          <button class="btn primary" data-action="boss-start" ${canFight ? '' : 'disabled'}>⚔️ Vào Trận${bypass ? ' (Không giới hạn)' : ` (còn ${check.remaining}/${Boss.DAILY_MAX_TRIES || 3} lượt hôm nay)`}</button>
        </div>
      </div>
      <div class="panel" style="margin-bottom:14px">
        <div class="row" style="margin-bottom:4px"><h3 style="margin:0">Đồng minh (<span class="jp" lang="ja">仲間</span>) · 2 lượt/trận</h3><button class="btn ghost boss-crew-btn" data-page="crew">${root.N3Art.uiIcon('jolly-roger', 'jolly-btn-ic')} Băng Hải Tặc →</button></div>
        <p class="small muted boss-npc-current" style="margin:0">${npc
          ? `Đang chọn: <b>${root.N3Art.npcIcon(npc)} ${esc(npc.name)} — ${esc(npc.skill)}</b> (${esc(npc.desc)})`
          : 'Chưa có Đồng minh nào — chiêu mộ ở Băng Hải Tặc để dùng Booster trong trận.'}</p>
        <p class="small muted" style="margin:2px 0 0">ℹ️ Đổi Đồng minh ở đây cũng đổi cho lúc làm bài.</p>
        <div class="npc-grid">
          ${Boss.NPC_BOOSTERS.map(n => {
            const locked = !ownsNpc(n.id);
            return `<button class="npc-card" style="--npc-accent:${esc(n.accent)}" data-action="boss-npc" data-npc="${n.id}" aria-pressed="${!!npc && n.id === npc.id}" ${locked ? 'disabled title="Chiêu mộ trong trang Băng Hải Tặc"' : ''}>
              <span class="npc-card-ic" aria-hidden="true">${root.N3Art.npcIcon(n)}</span>
              <span class="npc-card-body"><strong>${esc(n.name)}${locked ? ' ' + root.N3Art.uiIcon('lock') : ''}</strong><span>${esc(n.skill)} (${esc(n.short)})</span></span>
            </button>`;
          }).join('')}
        </div>
      </div>
      <div class="row" style="margin:10px 0 8px">
        <h3 style="margin:0">${root.N3Art.uiIcon('trophy')} BXH PK Boss Hôm Nay</h3>
        <button class="btn ghost" data-page="rank">Xem đầy đủ BXH →</button>
      </div>
      ${rivalBannerHTML(state.rows.boss, 'boss')}
      ${lbRowsHTML(state.rows.boss, 'boss')}`;
  }

  function renderRankBossTab() {
    const dk = LB.dayKeyUTC7(now());
    const boss = Boss.bossForDay(dk);
    return `
      <div class="row" style="margin-bottom:10px">
        <p class="small muted" style="margin:0">⚔️ PK Damage lên <b>${esc(boss.name)}</b> hôm nay (${esc(boss.title)}).</p>
        <button class="btn primary" data-page="boss">${root.N3Art.uiIcon('boss-clash')} Sang Đấu Boss</button>
      </div>
      ${rivalBannerHTML(state.rows.boss, 'boss')}
      ${lbRowsHTML(state.rows.boss, 'boss')}`;
  }

  function renderWantedTab() {
    const isWeek = state.wantedSub === 'week';
    const rows = isWeek ? state.rows.week : state.rows.level;
    const mode = isWeek ? 'weeklyExp' : 'level';
    return `
      <div class="boss-subtabs" role="tablist" aria-label="Bộ lọc Bảng Truy Nã">
        <button class="boss-subtab" role="tab" data-action="rank-subtab" data-sub="week" aria-selected="${isWeek}">${root.N3Art.uiIcon('ace-flame')} EXP Tuần (Top 1–3 nhận Berry)</button>
        <button class="boss-subtab" role="tab" data-action="rank-subtab" data-sub="level" aria-selected="${!isWeek}">👑 Level Cao (All-time)</button>
      </div>
      ${rivalBannerHTML(rows, mode)}
      ${lbRowsHTML(rows, mode)}`;
  }

  function renderVoyageTab() {
    return `
      <p class="small muted" style="margin:0 0 10px">🧭 Vinh danh hải tặc đi xa nhất trên <b>Đại Hải Trình (5 Đảo N3)</b> — phá hòa theo điểm trung bình và thời điểm cán mốc.</p>
      ${rivalBannerHTML(state.rows.voyage, 'voyage')}
      ${lbRowsHTML(state.rows.voyage, 'voyage')}`;
  }

  App.pages.boss = () => {
    if (state.battle) return renderBattle();
    return `
      ${App.title(root.N3Art.uiIcon('boss-clash') + ' Đấu Boss Hằng Ngày', 'Khung giờ vàng 12:00–13:30 & 19:30–22:00 · 7 Boss xoay tua T2→CN')}
      ${renderBossTab()}`;
  };

  App.pages.rank = () => {
    const signedIn = !!(root.N3Cloud && root.N3Cloud.state().user);
    const guestBanner = !signedIn ? `<div class="panel" style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <div><strong>☁️ Đăng nhập Google để ghi danh Bảng Xếp Hạng</strong><p class="small muted" style="margin:2px 0 0">BXH chỉ hiển thị người chơi thật từ Firestore. Đăng nhập 1 chạm để lưu điểm & đua Top!</p></div>
      <button class="btn primary" data-action="rank-signin">Đăng nhập Google</button>
    </div>` : '';
    return `
    ${App.title(root.N3Art.uiIcon('trophy') + ' Bảng Xếp Hạng', 'PK Boss Ngày · Bảng Truy Nã (EXP Tuần & Level) · Đại Hải Trình')}
    ${guestBanner}
    <div class="boss-tabs" role="tablist" aria-label="Trung tâm Bảng Xếp Hạng">
      <button class="boss-tab" role="tab" data-action="rank-tab" data-tab="boss" aria-selected="${state.rankTab === 'boss'}">${root.N3Art.uiIcon('boss-clash')} PK Boss</button>
      <button class="boss-tab" role="tab" data-action="rank-tab" data-tab="wanted" aria-selected="${state.rankTab === 'wanted'}">📜 Truy Nã</button>
      <button class="boss-tab" role="tab" data-action="rank-tab" data-tab="voyage" aria-selected="${state.rankTab === 'voyage'}">🧭 Đại Hải Trình</button>
    </div>
    ${state.rankTab === 'boss' ? renderRankBossTab() : state.rankTab === 'wanted' ? renderWantedTab() : renderVoyageTab()}`;
  };

  Object.assign(App.handlers, {
    'rank-tab': el => { state.rankTab = el.dataset.tab || 'boss'; App.render(); loadTabData('rank'); },
    'rank-subtab': el => { state.wantedSub = el.dataset.sub || 'week'; App.render(); loadTabData('rank'); },
    'boss-npc': el => {
      const id = el.dataset.npc;
      if (Boss.NPC_BOOSTERS.some(n => n.id === id) && ownsNpc(id)) {
        B().game.boss.npc = id;
        if (B().game.crew) B().game.crew.npc = [id, Date.now()];
        App.changed();
        App.render();
      }
    },
    'rank-signin': () => { if (root.N3Cloud && root.N3Cloud.signIn) root.N3Cloud.signIn(); else App.toast('Chưa cấu hình đăng nhập đám mây.'); },
    'boss-start': () => startBattle(),
    'boss-booster': () => activateBooster(),
    'boss-answer': el => handleBossAnswer(Number(el.dataset.choice)),
    'boss-next': () => skipRestNow(),
    'boss-exit': () => {
      if (!state.battle || state.battle.finishing) return;
      state.leaveTarget = { page: 'boss', param: null };
      App.render();
      const b = document.querySelector('[data-action="boss-leave-stay"]');
      if (b) b.focus();
    },
    'boss-leave-stay': () => { state.leaveTarget = null; App.render(); },
    'boss-leave-go': () => {
      const target = state.leaveTarget;
      state.leaveTarget = null;
      forfeitBattle().then(() => {
        if (target && target.entry != null && root.N3Router) root.N3Router.goTo(target.entry);
        else if (target) App.navigate(target.page, target.param);
      });
    },
    'boss-fab-open': () => { App.navigate('boss'); loadTabData('boss'); },
    'boss-fab-dismiss': () => { state.dismissedFab = true; refreshFab(); }
  });

  /** Gọi từ App.navigate / router: đang có trận thì hỏi trước khi rời (không dùng confirm()). entry = bước lịch sử khi bấm Back */
  function guardLeave(next, param, entry) {
    if (!state.battle || next === 'boss' || App.page !== 'boss') return true;
    state.leaveTarget = { page: next, param, entry };
    App.render();
    const b = document.querySelector('[data-action="boss-leave-stay"]');
    if (b) b.focus();
    return false;
  }
  async function forfeitBattle() {
    if (!state.battle) return;
    clearBattleTimers();
    await finishBattle();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', event => {
      const bt = state.battle;
      if (!bt || App.page !== 'boss' || event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.matches && event.target.matches('input,select,textarea,[contenteditable]')) return;
      const key = event.key.toLowerCase();
      if (state.leaveTarget) { if (key === 'escape') { event.preventDefault(); state.leaveTarget = null; App.render(); } return; }
      if (bt.resting && key === 'enter') { event.preventDefault(); skipRestNow(); return; }
      const map = { 1: 1, 2: 2, 3: 3, 4: 4, a: 1, b: 2, c: 3, d: 4 };
      if (Object.prototype.hasOwnProperty.call(map, key) && !bt.resolving && !bt.resting && !bt.eliminated.includes(map[key])) {
        event.preventDefault(); handleBossAnswer(map[key]);
      }
    });
  }

  function previewVictory(bossId) {
    stopBattleTimer();
    const d = now();
    const dk = LB.dayKeyUTC7(d);
    const boss = (bossId && Boss.BOSS_ROSTER.find(b => b.id === bossId)) || selectedBoss(dk);
    const crewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : 'luffy';
    const rw = Boss.calcBossRewards({ defeated: true, isFirstKill: true, dayType: boss.dayType });
    const dmg = boss.hp + 4850;
    state.battle = null;
    state.lastResult = { boss, crewId, defeated: true, isFirstKill: true, totalDamage: dmg, correct: 15, rewards: rw };
    state.localBossEntry = {
      dayKey: dk,
      entry: { uid: myUid(), name: myName(), crew: crewId, stage: 2, damage: dmg, correct: 15, defeated: true, streak: 14 }
    };
    state.rows.boss = mergeLocalBoss(state.rows.boss, dk);
    if (root.N3FX) { root.N3FX.bossKO(); root.N3FX.confetti(40); }
    App.render();
    App.toast(`🎉 Đã mở màn Chiến thắng K.O. ${boss.name}!`);
  }

  root.N3BossPage = {
    refreshFab,
    syncAfterStudy,
    loadTabData,
    startBattle,
    previewVictory,
    guardLeave,
    asking: () => !!(state.battle && state.leaveTarget),
    /** Admin 1-chạm test trọn kịch bản Thắng (Banner VICTORY + THÀNH CÔNG!) hoặc Thua (Banner K.O. + THẤT BẠI!) */
    testWin: () => {
      const bt = state.battle;
      if (!bt || bt.finishing) return;
      clearBattleTimers();
      bt.hp = 0;
      bt.hearts = Math.max(1, bt.hearts);
      bt.totalDamage = Math.max(bt.totalDamage, 12500);
      bt.correct = Math.max(bt.correct, bt.deck.length);
      playFinishSequence('victory');
    },
    testLose: () => {
      const bt = state.battle;
      if (!bt || bt.finishing) return;
      clearBattleTimers();
      bt.hearts = 0; bt.answered = Math.max(bt.answered, Boss.MIN_ANSWERS);
      playFinishSequence('lose');
    },
    /** Admin 1-chạm diễn thuần animation Cameo + VFX Zoom + Aura của bất kỳ 1/6 NPC nào (không đổi câu/lượt) */
    previewNpc: npcId => {
      const bt = state.battle;
      if (!bt || bt.finishing) return;
      const npc = Array.isArray(Boss.NPC_BOOSTERS) ? Boss.NPC_BOOSTERS.find(n => n.id === npcId) : (Boss.NPC_BOOSTERS && Boss.NPC_BOOSTERS[npcId]);
      if (!npc) return;
      if (root.N3FX) root.N3FX.booster(npc.id);
      // Xóa DOM cameo/overlay cũ trước khi render để animation CSS luôn khởi động lại từ đầu kể cả bấm liên tiếp
      document.querySelectorAll('.boss-cameo, .booster-zoom-overlay').forEach(el => el.remove());
      bt.previewAura = npcId;
      triggerCameo(npc, { durationMs: 1500 });
      cameoTimers.push(setTimeout(() => {
        if (state.battle) {
          state.battle.previewAura = '';
          const aura = document.querySelector('.boss-edge-aura');
          if (aura && !state.battle.doubleActive && !state.battle.hakiActive && Date.now() >= state.battle.frozenUntil && !state.battle.shieldActive) {
            aura.remove();
          }
        }
      }, 1520));
      App.render();
      App.toast(`🎬 Preview: ${npc.name} — ${npc.callout}`);
    },
    /** Bỏ trận đang dở, không ghi thưởng (chỉ Admin Sandbox dùng) */
    abandon: () => { if (!state.battle) return; stopBattleTimer(); state.battle = null; state.leaveTarget = null; syncBodyBattleClass(); },
    _setEnabled: on => { featureEnabled = !!on; refreshFab(); },
    _setClock: fn => { clockFn = typeof fn === 'function' ? fn : () => new Date(); refreshFab(); },
    _setStepDelay: ms => { stepDelayMs = Math.max(0, Number(ms) || 0); },
    _state: () => state
  };
})(typeof window !== 'undefined' ? window : globalThis);
