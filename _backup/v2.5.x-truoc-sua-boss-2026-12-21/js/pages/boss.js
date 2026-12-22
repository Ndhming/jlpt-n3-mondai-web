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
  let restDelayMs = 2000;    // Nghỉ ngắn 2.0s sau khi diễn xong (có nút Tiếp ngay)
  let cameoTimers = [];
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
    lastResult: null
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
  const bossState = () => (B().game && B().game.boss) || { lastDay: '', bestDmg: 0, wins: 0, npc: 'law', defeatedIds: [], claimedRanks: {} };
  const activeNpc = () => {
    const crewNpc = root.N3CrewPage ? root.N3CrewPage.activeNpcId() : '';
    const pick = crewNpc || bossState().npc || 'law';
    return Boss.NPC_BOOSTERS.find(n => n.id === pick) || Boss.NPC_BOOSTERS[0];
  };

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
    const playedToday = bossState().lastDay === todayKey;
    const inQuiz = App.page === 'quiz' || App.page === 'boss' || !!state.battle;
    const show = Boss.shouldShowBossPopup({
      date: d,
      level: App.level(),
      completedSets: completedSetsCount(),
      playedToday,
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
    const check = Boss.canEnterBoss({ level: App.level(), completedSets: completedSetsCount(), playedToday: bypass ? false : bossState().lastDay === dk });
    if (!bypass && !check.ok) { App.toast(check.message); return; }
    if (!bypass && !Boss.isWindowOpen(d)) { App.toast('Chưa đến khung giờ vàng (12:00–13:30 hoặc 19:30–22:00)!'); return; }

    const boss = selectedBoss(dk);
    const deck = Boss.buildBossDeck(App.db, B(), 15);
    if (!deck.length) { App.toast('Chưa có đủ câu hỏi để tạo trận Boss!'); return; }

    const npc = activeNpc();
    const crewId = root.N3CrewPage ? root.N3CrewPage.activeCrewId() : (App.companion ? App.companion() : 'luffy');
    const crewStage = root.N3CrewPage ? root.N3CrewPage.activeCrewStage(crewId) : 1;
    const crewSkin = root.N3CrewPage ? root.N3CrewPage.activeSkin(crewId) : '';
    const crewInfo = (root.N3Crew && root.N3Crew.crewById(crewId)) || (App.crew ? App.crew() : { name: 'Luffy' });
    state.lastResult = null;
    clearBattleTimers();
    const arenaBg = Boss.pickRandomArena();
    const heroFrames = Boss.heroFrames(crewId, crewStage);
    const bossFrames = boss.frames || null;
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
      hp: boss.hp,
      lagHp: boss.hp,
      maxHp: boss.hp,
      hearts: 3,
      combo: 0,
      correct: 0,
      totalDamage: 0,
      boosterLeft: npc.uses,
      boosterUsedOnQ: false,
      doubleActive: false,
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
      resolving: false,
      resting: false,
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
    startQuestionTimer();
    App.render();
  }

  function startQuestionTimer() {
    if (state.battleTimer) clearInterval(state.battleTimer);
    state.battleTimer = setInterval(() => {
      const bt = state.battle;
      if (!bt) { clearInterval(state.battleTimer); state.battleTimer = null; return; }
      const nowMs = Date.now();
      if (bt.resolving || bt.resting || nowMs < bt.frozenUntil || nowMs < bt.cameoFreezeUntil) {
        bt.qStartMs = nowMs - bt.elapsedSec * 1000;
        return;
      }
      bt.elapsedSec = Math.min(15, (nowMs - bt.qStartMs) / 1000);
      const bar = document.getElementById('bossTimerFill');
      if (bar) bar.style.width = `${Math.max(0, 100 * (15 - bt.elapsedSec) / 15)}%`;
      const txt = document.getElementById('bossTimerTxt');
      if (txt) txt.textContent = `${Math.max(0, Math.ceil(15 - bt.elapsedSec))}s`;
      if (bt.elapsedSec >= 15) handleBossAnswer(0);
    }, 150);
  }

  function swapCameoPhase(phase) {
    const bt = state.battle;
    if (!bt || !bt.cameo) return;
    bt.cameo.phase = phase;
    const wrap = document.querySelector('.boss-cameo');
    if (wrap) {
      wrap.classList.remove('phase-enter', 'phase-cast', 'phase-exit');
      wrap.classList.add('phase-' + phase);
      const img = wrap.querySelector('.cameo-sprite');
      const frames = bt.cameo.npc && bt.cameo.npc.cameoFrames;
      if (img && frames && frames[phase]) img.src = frames[phase];
    }
  }

  function triggerCameo(npc) {
    const bt = state.battle;
    if (!bt || !npc) return;
    cameoTimers.forEach(clearTimeout); cameoTimers = [];
    bt.cameo = { npc, active: true, phase: 'enter' };
    bt.cameoFreezeUntil = Date.now() + 1060;
    cameoTimers.push(setTimeout(() => swapCameoPhase('cast'), 220));
    cameoTimers.push(setTimeout(() => swapCameoPhase('exit'), 840));
    cameoTimers.push(setTimeout(() => {
      if (state.battle && state.battle.cameo) {
        state.battle.cameo = null;
        state.battle.slashing = false;
        const el = document.querySelector('.boss-cameo');
        if (el) el.classList.remove('active');
        const ov = document.querySelector('.room-screen-overlay');
        if (ov) ov.classList.remove('cast');
      }
    }, 1060));
  }

  function activateBooster() {
    const bt = state.battle;
    const af = adminFlags();
    const inf = !!(af && af.infBooster);
    if (!bt || bt.resolving || bt.resting || (!inf && bt.boosterLeft <= 0)) return;
    const q = bt.deck[bt.index];
    if (!q) return;
    if (root.N3FX) root.N3FX.booster();

    if (bt.npc.id === 'jinbei') {
      const res = Boss.applySafeSkip(bt);
      if (!res.ok && !inf) return;
      if (!inf) bt.boosterLeft = res.state.boosterLeft;
      bt.resolving = true;
      triggerCameo(bt.npc);
      App.toast('🌊 Hải Lưu Đổi Hướng! Qua câu an toàn (0 Damage · giữ Tim & Combo)');
      App.render();
      resolveTimer = setTimeout(() => {
        if (!state.battle) return;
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
      const wrongs = [1, 2, 3, 4].filter(c => c !== q.answer);
      bt.eliminated = wrongs.slice(0, 2);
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
      bt.retryActive = true;
      const v = q.vocab && App.db.vocabById && App.db.vocabById[q.vocab];
      bt.hintText = v ? `👑 Haki Quan Sát: ${v.hanViet || ''} ${v.pos ? '· ' + v.pos : ''}`.trim() : '👑 Haki Quan Sát: Bạn có thêm 1 lần chọn lại nếu sai!';
      App.toast('👑 Đã bật Haki Quan Sát!');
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
    bt.selectedChoice = choice;
    bt.answerChoice = q.answer;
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
    bt.bossAtkAnim = '';

    const vocabInfo = q.vocab && App.db.vocabById && App.db.vocabById[q.vocab];
    const meaning = (q.vi || (vocabInfo && vocabInfo.vi) || '').trim();
    let restSummary = '';

    if (ok) {
      bt.combo++;
      bt.correct++;
      const dmg = Boss.calcDamage({ correct: true, elapsedSec: bt.elapsedSec, combo: bt.combo, stage: bt.crewStage || 1, doubleActive: bt.doubleActive });
      const af = adminFlags();
      if (af && af.oneHitBoss) { dmg.damage = 99999; dmg.critSpeed = true; dmg.skillBurst = true; }
      const wasAlive = bt.hp > 0;
      const isCrit = dmg.critSpeed || dmg.skillBurst;
      bt.totalDamage += dmg.damage;
      bt.hp = Math.max(0, bt.hp - dmg.damage);
      bt.playerFx = 'attacking';
      bt.heroAnim = 'atk1';
      bt.bossAnim = bt.hp === 0 ? 'ko' : 'hurt1';
      bt.atkVfx = bt.heroFrames ? '' : `img/vfx/atk-${bt.crewId}.webp`;
      bt.impactVfx = isCrit ? 'img/vfx/crit-burst.webp' : 'img/vfx/hit-spark.webp';
      bt.dmgPop = { text: `-${dmg.damage.toLocaleString('vi-VN')}${dmg.skillBurst ? ' ULT!' : dmg.critSpeed ? ' CRIT!' : ''}`, crit: isCrit };
      bt.spriteState = bt.hp === 0 ? 'ko' : 'hurt';
      bt.arenaFx = isCrit ? 'shake' : '';
      bt.ultBanner = dmg.skillBurst ? `⚡ TUYỆT CHIÊU NỘ! +${dmg.damage.toLocaleString('vi-VN')} CRIT!` : '';
      restSummary = `${isCrit ? '⚡ CRIT!' : '✅ Chính xác!'}${meaning ? ' ' + meaning : ''}`;
      if (root.N3FX) {
        if (wasAlive && bt.hp === 0) { root.N3FX.bossKO(); root.N3FX.confetti(34); }
        else if (dmg.skillBurst) root.N3FX.bossUlt();
        else root.N3FX.bossHit(dmg.critSpeed);
      }
      // Chuỗi diễn 2 chiều rõ ràng ~1.25s: Atk1 -> Atk2+Hurt1 -> Atk3+Hurt2 -> Recover/Rage/KO+Win
      scheduleAnim(b => { b.heroAnim = 'atk2'; b.bossAnim = 'hurt1'; }, 0.19);
      scheduleAnim(b => { b.heroAnim = 'atk3'; if (b.hp > 0) b.bossAnim = 'hurt2'; }, 0.53);
      scheduleAnim(b => {
        if (b.hp === 0) { b.bossAnim = 'ko'; b.heroAnim = 'win'; }
        else { b.heroAnim = 'idle'; b.bossAnim = (isCrit || b.hp <= b.maxHp * 0.5) ? 'rage' : 'recover'; }
      }, 0.75);
    } else if (bt.shieldActive) {
      bt.shieldActive = false;
      bt.shieldVfx = true;
      restSummary = `🐚 Khiên đỡ đòn!${meaning ? ' ' + meaning : ''}`;
      if (root.N3FX) root.N3FX.shieldBlock();
      App.toast('🐚 Hải Vương Khiên đã đỡ đòn! Giữ nguyên Tim & Combo');
    } else {
      bt.hearts = Math.max(0, bt.hearts - 1);
      bt.combo = 0;
      const hurtPose = Boss.heroHurtFrame(bt.hearts); // còn tim -> hurt1, hết 3 tim -> hurt2
      bt.playerFx = 'hit';
      bt.clawVfx = true;
      bt.dustVfx = true;
      bt.arenaFx = 'player-hit';
      bt.bossAtkAnim = bt.bossFrames ? 'atk1' : '';
      bt.heroAnim = 'idle';
      restSummary = `${choice === 0 ? '⏰ Hết 15s!' : '❌ Sai rồi!'}${meaning ? ' ' + meaning : ''}`;
      if (root.N3FX) root.N3FX.playerHurt();
      // Buggy phản đòn Bara Bara -> Luffy mất máu (Hurt 1 -> Recover; hết 3 tim -> giữ Hurt 2 thua trận!)
      scheduleAnim(b => { b.bossAtkAnim = b.bossFrames ? 'atk2' : ''; b.heroAnim = 'hurt1'; }, 0.19);
      scheduleAnim(b => {
        b.bossAtkAnim = b.bossFrames ? 'atk3' : '';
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
      enterRestOrNext(ok || b.shieldVfx, restSummary);
    }, stepDelayMs);
  }

  function advanceAfterQuestion() {
    const bt = state.battle;
    if (!bt) return;
    bt.doubleActive = false;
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
    App.render();
  }

  async function finishBattle() {
    stopBattleTimer();
    const bt = state.battle;
    if (!bt) return;
    const defeated = bt.hp === 0;
    const b = B();
    const isFirstKill = defeated && !b.game.boss.defeatedIds.includes(bt.boss.id);
    const rw = Boss.calcBossRewards({ defeated, isFirstKill, dayType: bt.boss.dayType });
    // Nội tại Franky: +Berry thưởng Đấu Boss (1 trận / ngày nên không theo trần Berry lặp lại)
    if (root.N3Crew && rw.berry > 0) {
      const withF = root.N3Crew.applyPassive(bt.crewId, bt.crewStage || 1, 'berry', rw.berry, { feature: 'boss' });
      rw.crewBerry = withF - rw.berry; rw.berry = withF;
    }

    b.game.boss.lastDay = bt.dayKey;
    b.game.boss.bestDmg = Math.max(b.game.boss.bestDmg || 0, bt.totalDamage);
    if (defeated) {
      b.game.boss.wins = (b.game.boss.wins || 0) + 1;
      if (isFirstKill) b.game.boss.defeatedIds.push(bt.boss.id);
    }
    App.addDaily('berry', rw.berry);
    App.gainExp(rw.exp);
    if (rw.items > 0 && P.addCrewItem) P.addCrewItem(b, Store.dev, bt.crewId, rw.items);
    App.changed();

    const ms = Date.now() - bt.startedAt;
    const snap = LB.buildProfileSnapshot(b, App.db, { name: myName() }, Date.now());
    const bossEntry = {
      name: snap.name, crew: snap.crew, stage: snap.stage, npc: bt.npc.id,
      damage: bt.totalDamage, correct: bt.correct, defeated, streak: snap.streak, ms, t: Date.now()
    };

    // Cập nhật lạc quan (optimistic) ngay lập tức để thành tích mới hiện lên BXH liền kể cả offline/local
    state.localBossEntry = { dayKey: bt.dayKey, entry: Object.assign({ uid: myUid() }, bossEntry) };
    state.rows.boss = mergeLocalBoss(state.rows.boss, bt.dayKey);
    state.lastResult = { boss: bt.boss, crewId: bt.crewId, defeated, isFirstKill, totalDamage: bt.totalDamage, correct: bt.correct, rewards: rw };
    state.battle = null;
    refreshFab();
    App.render();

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

  // ── Render chính trang #boss ──
  function renderBattle() {
    const bt = state.battle;
    const q = bt.deck[bt.index];
    const hpPct = Math.max(0, Math.round((bt.hp * 100) / bt.maxHp));
    const lagPct = Math.max(hpPct, Math.round(((bt.lagHp != null ? bt.lagHp : bt.hp) * 100) / bt.maxHp));
    const ragePct = Boss.ragePercent(bt.combo);
    const spriteSrc = bt.boss.sprites[bt.spriteState] || bt.boss.sprites.idle;
    const crewImg = root.N3Crew ? root.N3Crew.crewImage(bt.crewId, bt.crewStage || 1, bt.crewSkin || '') : `img/crew/${bt.crewId}.webp`;
    const heartsHTML = [0, 1, 2].map(i => heartIconHTML(i < bt.hearts)).join('');
    const dayTag = bt.boss.dayOfWeek === 0 ? 'Tứ Hoàng CN' : `Boss T${bt.boss.dayOfWeek + 1}`;
    const overkill = bt.hp === 0 ? `<span class="boss-overkill-pill">🔥 OVERKILL!</span>` : '';
    const ult = bt.ultBanner ? `<div class="boss-ult-overlay">${esc(bt.ultBanner)}</div>` : '';
    const isLawRoomCast = !!(bt.cameo && bt.cameo.active && bt.cameo.npc.id === 'law');
    const roomOverlay = isLawRoomCast ? `
      <div class="room-screen-overlay cast" aria-hidden="true">
        <div class="room-tint"></div>
        <img class="room-dome-img" src="${esc(bt.cameo.npc.vfx)}" alt="" onerror="this.style.display='none'" decoding="async">
      </div>` : '';
    const cameoSpriteSrc = bt.cameo && bt.cameo.npc.cameoFrames
      ? (bt.cameo.npc.cameoFrames[bt.cameo.phase || 'enter'] || bt.cameo.npc.sprite)
      : (bt.cameo ? bt.cameo.npc.sprite : '');
    const cameoVfxHTML = bt.cameo && bt.cameo.npc.vfx && bt.cameo.npc.id !== 'law' ? `
      <div class="cameo-vfx">
        <img src="${esc(bt.cameo.npc.vfx)}" alt="" onerror="this.style.display='none'" decoding="async">
      </div>` : '';
    const cameo = bt.cameo && bt.cameo.active ? `
      <div class="boss-cameo active phase-${esc(bt.cameo.phase || 'enter')}" style="--cameo-accent:${esc(bt.cameo.npc.accent)}">
        ${cameoVfxHTML}
        <div class="cameo-npc">
          ${spriteWithFallback(cameoSpriteSrc, bt.cameo.npc.sprite, 'cameo-sprite', bt.cameo.npc.name)}
        </div>
        <span class="cameo-label">${esc(bt.cameo.npc.callout)}</span>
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
    const koFxHTML = bt.hp === 0 ? `
      <div class="ko-fx">
        <img src="img/vfx/ko-stamp.webp" alt="" class="ko-stamp" onerror="this.style.display='none'" decoding="async">
      </div>` : '';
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
    const boosterDisabled = bt.resolving || bt.resting || (!inf && bt.boosterLeft <= 0);
    const restBarHTML = bt.resting ? `
      <div class="boss-rest-bar ${bt.restOk ? 'ok' : 'bad'}">
        <span>${esc(bt.restText || (bt.restOk ? '✅ Chính xác!' : '❌ Sai rồi!'))}</span>
        <button class="btn primary boss-next-btn" data-action="boss-next">Tiếp ngay →</button>
      </div>` : '';

    return `
      <div class="boss-arena ${bt.boss.tier === 'yonko' ? 'yonko' : ''} ${bt.arenaFx}">
        ${roomOverlay}
        <div class="boss-stage ${bt.heroFrames ? 'anim-2d' : ''} ${bt.boss.tier === 'yonko' ? 'yonko' : ''} ${bt.arenaFx}">
          <img src="${esc(bt.arenaBg || bt.boss.arena)}" alt="" class="arena-bg" onerror="this.style.display='none'" decoding="async">
          <div class="pk-hud-row">
            <div class="pk-box player">
              ${spriteWithFallback(crewImg, 'img/crew/luffy.webp', 'pk-avatar', bt.crewName)}
              <div class="pk-info">
                <div class="pk-top"><strong>${esc(bt.crewName)} · Lv.${App.level()}</strong><span class="pk-hearts">${heartsHTML}</span></div>
                <div class="pk-sub">Câu ${bt.index + 1}/${bt.deck.length} · Combo ×${bt.combo}</div>
                <div class="rage-bar" title="Thanh Nộ (đầy ở Combo ×3, ×6, ×9, ×12, ×15)"><span class="rage-fill${ragePct === 100 ? ' full' : ''}" style="width:${ragePct}%"></span></div>
              </div>
            </div>
            <div class="pk-box boss">
              ${spriteWithFallback(bt.boss.sprites.idle, 'img/ui/jolly-roger.webp', 'pk-avatar', bt.boss.name)}
              <div class="pk-info">
                <div class="pk-top"><strong>${esc(bt.boss.name)}</strong><span class="pk-badge${bt.boss.tier === 'yonko' ? ' yonko' : ''}">${esc(dayTag)}</span></div>
                <div class="boss-hp-bar"><span class="boss-hp-lag" style="width:${lagPct}%"></span><span class="boss-hp-fill" style="width:${hpPct}%"></span></div>
                <div class="pk-sub">${bt.hp.toLocaleString('vi-VN')} / ${bt.maxHp.toLocaleString('vi-VN')} HP</div>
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
        <div class="boss-timer-bar"><span id="bossTimerFill" style="width:${Math.max(0, 100 * (15 - bt.elapsedSec) / 15)}%"></span></div>
        <div class="boss-controls layout-1">
          <div class="boss-metrics">
            <span class="boss-metric">💥 <b>${bt.totalDamage.toLocaleString('vi-VN')}</b> DMG</span>
            <span class="boss-metric">⏱ <b id="bossTimerTxt">${Math.max(0, Math.ceil(15 - bt.elapsedSec))}s</b></span>
          </div>
          <button class="boss-booster-btn ${chargeCls}" style="--npc-accent:${esc(bt.npc.accent)}" data-action="boss-booster" ${boosterDisabled ? 'disabled' : ''} title="${esc(bt.npc.desc)}">
            ${spriteWithFallback(bt.npc.boosterIcon || bt.npc.sprite, bt.npc.sprite, 'booster-btn-icon', bt.npc.skill)}
            <span class="booster-btn-meta">
              <span class="booster-btn-top">
                <span class="booster-btn-name">${esc(bt.npc.skill)}</span>
                <span class="booster-dots">${dotsHTML}</span>
              </span>
              <span class="booster-btn-sub">${esc(bt.npc.short)}</span>
            </span>
          </button>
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
      </div>`;
  }

  function renderBossTab() {
    const d = now();
    const dk = LB.dayKeyUTC7(d);
    const af = adminFlags();
    const bypass = !!(af && af.bossAlwaysOpen);
    const boss = selectedBoss(dk);
    const ws = Boss.windowStatus(d);
    const check = Boss.canEnterBoss({ level: App.level(), completedSets: completedSetsCount(), playedToday: bypass ? false : bossState().lastDay === dk });
    const canFight = bypass || (ws.open && check.ok);
    const npc = activeNpc();

    const dropCrew = state.lastResult && root.N3Crew ? root.N3Crew.crewById(state.lastResult.crewId || 'luffy') : null;
    const resultHTML = state.lastResult ? `
      <div class="panel" style="margin-bottom:14px;border-color:#22c55e">
        <h3>${state.lastResult.defeated ? '🎉 Đã hạ gục ' + esc(state.lastResult.boss.name) + '!' : '⚔️ Hoàn thành khiêu chiến!'}</h3>
        <p>Tổng Damage PK: <b>${state.lastResult.totalDamage.toLocaleString('vi-VN')}</b> (${state.lastResult.correct}/15 câu) · Thưởng: <b>+${state.lastResult.rewards.berry} Berry</b> · <b>+${state.lastResult.rewards.exp} EXP</b>${state.lastResult.rewards.items ? ` · <img src="${esc(root.N3Crew ? root.N3Crew.itemImage(state.lastResult.crewId || 'luffy') : 'img/items/luffy.webp')}" alt="" class="gomu-ic" decoding="async"> <b>+${state.lastResult.rewards.items} ${esc(dropCrew ? dropCrew.itemName : 'Item Level Up')}</b>${state.lastResult.isFirstKill ? ' (First-Kill!)' : ''}` : ''}</p>
      </div>` : '';

    return `
      ${resultHTML}
      <div class="boss-hero ${boss.tier === 'yonko' ? 'yonko' : ''}">
        ${spriteWithFallback(boss.sprites.idle, 'img/ui/jolly-roger.webp', 'boss-portrait', boss.name)}
        <div>
          <span class="pill">${esc(boss.title)} · ${boss.hp.toLocaleString('vi-VN')} HP</span>
          <h2 style="margin:6px 0 4px">${esc(boss.name)}</h2>
          <p class="small muted" style="margin:0 0 8px">“${esc(boss.quote)}”</p>
          <p class="small" style="margin:0 0 10px">${bypass
            ? `⚡ <b>Admin Super Saiyan: Đang mở Đấu Boss Daily mọi lúc!</b>`
            : ws.open
              ? `🟢 <b>Đang mở ${esc(ws.window.label)}</b> — còn <b>${Boss.formatCountdown(ws.remainingMs)}</b>`
              : `${root.N3Art.uiIcon('lock')} Ngoài khung giờ vàng (12:00–13:30 & 19:30–22:00) — ca kế sau <b>${Boss.formatCountdown(ws.nextInMs)}</b>`}</p>
          ${!bypass && !check.ok ? `<p class="small muted" style="margin:0 0 8px">⚠️ ${esc(check.message)}</p>` : ''}
          <button class="btn primary" data-action="boss-start" ${canFight ? '' : 'disabled'}>⚔️ Vào Trận${bypass ? ' (Không giới hạn)' : ' (1 lượt/ngày)'}</button>
        </div>
      </div>
      <div class="panel" style="margin-bottom:14px">
        <div class="row" style="margin-bottom:4px"><h3 style="margin:0">Đồng minh (<span class="jp" lang="ja">仲間</span>) · 2 lượt/trận</h3><button class="btn ghost" data-page="crew">🏴‍☠️ Băng Hải Tặc →</button></div>
        <p class="small muted" style="margin:0">Đang chọn: <b>${root.N3Art.npcIcon(npc)} ${esc(npc.name)} — ${esc(npc.skill)}</b> (${esc(npc.desc)})</p>
        <div class="npc-grid">
          ${Boss.NPC_BOOSTERS.map(n => {
            const ownedNpcs = (B().game && B().game.crew && B().game.crew.npcs) || [];
            const hasCrewSystem = ownedNpcs.length > 0;
            const locked = hasCrewSystem && !ownedNpcs.includes(n.id);
            return `<button class="npc-card" data-action="boss-npc" data-npc="${n.id}" aria-pressed="${n.id === npc.id}" ${locked ? 'disabled title="Chiêu mộ trong trang Băng Hải Tặc"' : ''}>
              <strong>${root.N3Art.npcIcon(n)} ${esc(n.name)}${locked ? ' ' + root.N3Art.uiIcon('lock') : ''}</strong><span>${esc(n.skill)} (${esc(n.short)})</span>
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
        <button class="btn primary" data-page="boss">⚔️ Sang Đấu Boss</button>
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
      ${App.title('⚔️ Đấu Boss Hằng Ngày', 'Khung giờ vàng 12:00–13:30 & 19:30–22:00 · 7 Boss xoay tua T2→CN')}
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
      <button class="boss-tab" role="tab" data-action="rank-tab" data-tab="boss" aria-selected="${state.rankTab === 'boss'}">⚔️ PK Boss</button>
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
      if (Boss.NPC_BOOSTERS.some(n => n.id === id)) {
        B().game.boss.npc = id;
        if (B().game.crew && B().game.crew.npcs && B().game.crew.npcs.includes(id)) {
          B().game.crew.npc = [id, Date.now()];
        }
        App.changed();
        App.render();
      }
    },
    'rank-signin': () => { if (root.N3Cloud && root.N3Cloud.signIn) root.N3Cloud.signIn(); else App.toast('Chưa cấu hình đăng nhập đám mây.'); },
    'boss-start': () => startBattle(),
    'boss-booster': () => activateBooster(),
    'boss-answer': el => handleBossAnswer(Number(el.dataset.choice)),
    'boss-next': () => skipRestNow(),
    'boss-fab-open': () => { App.navigate('boss'); loadTabData('boss'); },
    'boss-fab-dismiss': () => { state.dismissedFab = true; refreshFab(); }
  });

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
    _setEnabled: on => { featureEnabled = !!on; refreshFab(); },
    _setClock: fn => { clockFn = typeof fn === 'function' ? fn : () => new Date(); refreshFab(); },
    _setStepDelay: ms => { stepDelayMs = Math.max(0, Number(ms) || 0); },
    _state: () => state
  };
})(typeof window !== 'undefined' ? window : globalThis);
