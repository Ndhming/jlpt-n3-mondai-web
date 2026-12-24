// Âm thanh & nhịp đòn đánh: ghi lại các lần gọi N3FX trong app thật (làm bài, vườn, Pomodoro, Đấu Boss)
// Chạy: node tests/e2e/sfx.js http://localhost:3123/
'use strict';
const { openEdge, sleep } = require('./lib/cdp');
const BASE = process.argv[2] || 'http://localhost:3123/';
const failures = [];
const check = (ok, label, detail) => {
  console.log((ok ? 'OK   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 400)));
  if (!ok) failures.push(label);
};

(async () => {
  const ed = await openEdge({ port: 9363, profilePrefix: 'n3-sfx-' });
  const { evalJs, click } = ed;
  const names = async () => (await evalJs('__fx.map(x => x[0]).filter(n => n !== "tap")'));
  const reset = () => evalJs('__fx.length = 0; __vib = 0; "ok"');
  const answer = right => evalJs(`(() => { const s = N3App.session, q = s.questions[s.index]; const c = ${right} ? q.answer : [1,2,3,4].find(n => n !== q.answer); document.querySelector('.answer[data-choice="' + c + '"]').click(); return 'ok'; })()`);
  try {
    await ed.send('Page.navigate', { url: BASE });
    check(await ed.ready('window.N3BossPage'), 'Tải xong app');
    await evalJs(`(() => {
      N3Cloud.simulate({ uid: 'me', displayName: 'Thử' });
      const b = N3Store.bundle;
      N3Progress.setProfileName(b, 'Thử'); N3Progress.setOnboarded(b, true);
      N3Progress.addDaily(b, N3Store.dev, '2026-12-17', 'exp', 1500);
      for (const k of ['m1-de01', 'm1-de02', 'm1-de03']) b.sets[k] = { best: 90, runs: [{ id: k, t: 1, score: 9, total: 10, ms: 5000 }] };
      N3Store.adminMode = true;
      N3CrewPage.checkFeatureUnlocks(true); N3App.changed(); N3App.render();
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      window.__fx = []; window.__vib = 0;
      for (const k of Object.keys(N3FX)) if (!['confetti', 'floatText', 'flipCard', 'answerSound'].includes(k)) {
        const f = N3FX[k]; N3FX[k] = (...a) => { __fx.push([k, performance.now(), a[0]]); return f(...a); };
      }
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => { __vib++; return true; } });
      return 'ok';
    })()`);

    // ── Làm bài ──
    await evalJs(`(() => { const m = N3App.db.mondai[1]; N3Progress.setSetting(N3Store.bundle, 'vibrate', true); N3App.startSession({ kind: 'set', mondai: 1, setId: m.sets[0].id, questions: m.sets[0].questions, host: 'luffy', label: 'Thử' }); return 'ok'; })()`);
    await sleep(200);
    const hasQuiz = await evalJs('N3App.page === "quiz" && !!N3App.session && N3App.session.questions.length >= 4');
    check(hasQuiz, 'Mở được bài làm', await evalJs('N3App.page'));
    await reset(); await evalJs('N3App.session.booster = { left: 2, active: "shirahoshi", eliminated: [], shield: true }; __vib = 0; "ok"');
    await answer(false);
    check(JSON.stringify(await names()) === '["shieldBlock"]', 'Khiên đỡ lỗi: chỉ có tiếng khiên', await names());
    check(await evalJs('__vib') === 0, 'Khiên đỡ lỗi: không rung');
    await click('#next'); await reset(); await answer(false);
    check(JSON.stringify(await names()) === '["bad"]' && await evalJs('__vib') === 1, 'Sai thật: tiếng sai + rung 1 lần', await names());
    await click('#next');
    const mile = await evalJs('[2,3,4,5,6,7,8,9,10].find(n => N3Crew.comboMilestone(n) > 0)');
    await evalJs(`N3App.session.run = ${mile} - 1; "ok"`); await reset(); await answer(true);
    check(JSON.stringify(await names()) === '["bossUlt"]', 'Mốc Combo: chỉ có tiếng thưởng', await names());
    check(await evalJs('!document.querySelector(".quiz-ult-banner") && !document.body.innerText.includes("TUYỆT CHIÊU") && document.body.innerText.includes("EXP khi nộp bài")'), 'Mốc Combo: không có banner tuyệt chiêu, vẫn báo thưởng EXP');

    // ── Pomodoro ──
    await evalJs('N3App.navigate("home"); "ok"'); await reset();
    const src = await evalJs('fetch("js/pages/pomo.js").then(r => r.text())');
    check(!/new AudioContext/.test(src) && /N3FX\.chime\(\)/.test(src), 'Pomodoro dùng chuông chung của N3FX (theo công tắc âm thanh)');

    // ── Đấu Boss ──
    await evalJs(`N3AdminUI.flags.bossAlwaysOpen = true; N3BossPage._setClock(() => new Date(Date.UTC(2026, 11, 17, 13, 0, 0))); N3App.navigate('boss'); N3BossPage.startBattle(); 'ok'`);
    await sleep(300);
    check(await evalJs('N3App.page === "boss" && !!document.querySelector(".boss-hp-fill")'), 'Vào được trận Boss', await evalJs('[N3App.page, document.querySelector("#app").textContent.slice(0, 200)]'));
    // Ghi lại thời điểm khung hình / máu đổi, đo trong trang để không lệch vì CDP
    const boss = right => evalJs(`(async () => {
      __fx.length = 0; const bt = N3BossPage._state().battle, q = bt.deck[bt.index], out = {}, t0 = performance.now();
      const hp0 = document.querySelector('.boss-hp-fill').style.width, hearts = () => document.querySelectorAll('.pk-hearts img[src*="heart-full"]').length, h0 = hearts();
      document.querySelector('[data-action="boss-answer"][data-choice="' + (${right} ? q.answer : [1,2,3,4].find(n => n !== q.answer)) + '"]').click();
      out.now = __fx.filter(x => x[0] !== 'tap').map(x => x[0]);
      out.hurtNow = !!document.querySelector('[data-boss-frame^=hurt].active, [data-hero-frame^=hurt].active');
      out.hpNow = document.querySelector('.boss-hp-fill').style.width === hp0 && hearts() === h0;
      out.delay = getComputedStyle(document.querySelector(${right} ? '.dmg-pop' : '.claw-vfx')).animationDelay;
      out.opacity = getComputedStyle(document.querySelector(${right} ? '.dmg-pop' : '.claw-vfx')).opacity;
      while (performance.now() - t0 < 900) {
        await new Promise(r => setTimeout(r, 8));
        const t = performance.now() - t0;
        if (out.strike == null && document.querySelector('[data-hero-frame=atk2].active, [data-boss-atk-frame=atk2].active')) out.strike = t;
        if (out.hurt == null && document.querySelector('[data-boss-frame^=hurt].active, [data-hero-frame^=hurt].active')) out.hurt = t;
        if (out.hp == null && (document.querySelector('.boss-hp-fill').style.width !== hp0 || hearts() !== h0)) out.hp = t;
      }
      out.fx = __fx.filter(x => x[0] !== 'tap').map(x => [x[0], x[1] - t0]);
      return out;
    })()`);
    for (const right of [true, false]) {
      const who = right ? 'Mình đánh' : 'Boss đánh';
      const r = await boss(right);
      check(r.now && !r.now.length && !r.hurtNow && r.hpNow && r.opacity === '0', who + ': lúc vừa chọn chưa có tiếng, chưa giật mình, máu/tim chưa trừ, hiệu ứng còn ẩn', r);
      check(r.fx && r.fx.length === 1 && r.strike > 100 && Math.abs(r.fx[0][1] - r.strike) < 60 && Math.abs(r.hurt - r.strike) < 60 && Math.abs(r.hp - r.strike) < 60, who + ': tiếng, giật mình và trừ máu đến cùng khung ra đòn', r);
      check(Math.abs(parseFloat(r.delay) * 1000 - r.strike) < 80, who + ': hiệu ứng CSS trễ đúng bằng nhịp ra đòn', r);
      await sleep(600); await click('[data-action="boss-next"]'); await sleep(120);
    }
    // Tích tắc 5 giây cuối
    await reset(); await evalJs('(() => { const bt = N3BossPage._state().battle; bt.qStartMs = Date.now() - 14500; return "ok"; })()');
    await sleep(2300);
    const ticks = await evalJs('__fx.filter(x => x[0] === "tick").map(x => x[2])');
    check(JSON.stringify(ticks) === '[5,4]', 'Tích tắc mỗi giây 1 lần từ giây thứ 5', ticks);
    // Tiếng riêng của Đồng minh
    await reset(); await evalJs(`(() => { const bt = N3BossPage._state().battle; bt.npc = N3Boss.NPC_BOOSTERS.find(n => n.id === 'ace'); bt.boosterLeft = 2; N3App.render(); return 'ok'; })()`);
    await click('[data-action="boss-booster"]');
    check(await evalJs('__fx.some(x => x[0] === "booster" && x[2] === "ace")'), 'Booster trong trận Boss phát đúng tiếng của Đồng minh', await evalJs('__fx'));
    await sleep(1200);
    // Kết trận
    const last = (hearts, npc) => `(() => { const bt = N3BossPage._state().battle; bt.index = bt.deck.length - 1; bt.hp = 1; bt.hearts = ${hearts}; bt.boosterUsedOnQ = false; bt.boosterLeft = 2; bt.npc = N3Boss.NPC_BOOSTERS.find(n => n.id === '${npc}'); bt.doubleActive = false; N3App.render(); __fx.length = 0; return 'ok'; })()`;
    const wrongLast = `(() => { const bt = N3BossPage._state().battle, q = bt.deck[bt.index]; document.querySelector('[data-action="boss-answer"][data-choice="' + [1,2,3,4].find(n => n !== q.answer) + '"]').click(); return 'ok'; })()`;
    const again = async () => { await evalJs('N3BossPage.startBattle(); "ok"'); await sleep(250); };
    await evalJs(last(3, 'law')); await evalJs(wrongLast); await sleep(3200);
    check((await names()).filter(n => n === 'bossKO').length === 1 && await evalJs('N3BossPage._state().lastResult.defeated'), 'Sai câu cuối nhưng còn tim: vẫn có nhạc thắng, đúng 1 lần', await names());
    await again(); await evalJs(last(3, 'jinbei')); await click('[data-action="boss-booster"]'); await sleep(3200);
    check((await names()).filter(n => n === 'bossKO').length === 1 && await evalJs('N3BossPage._state().battle === null && N3BossPage._state().lastResult.defeated'), 'Jinbei qua câu cuối: có màn & nhạc thắng', await names());
    await again(); await evalJs(last(1, 'law')); await evalJs(wrongLast); await sleep(3200);
    check((await names()).filter(n => n === 'bossLose').length === 1 && !(await names()).includes('bossKO'), 'Thua trận: có nhạc thua', await names());
    check(!ed.logs.some(l => l.startsWith('EXCEPTION')), 'Không lỗi JS', ed.logs.filter(l => l.startsWith('EXCEPTION')));
  } finally { await Promise.race([ed.send('Browser.close'), sleep(1500)]); ed.close(); }
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTất cả đạt');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
