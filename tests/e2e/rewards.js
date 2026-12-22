// Lỗ hổng thưởng: chạy bài thật trong app rồi so EXP / Berry trước và sau
// Chạy: node tests/e2e/rewards.js http://localhost:3123/
'use strict';
const { openEdge, sleep } = require('./lib/cdp');
const BASE = process.argv[2] || 'http://localhost:3123/';
const failures = [];
const check = (ok, label, detail) => {
  console.log((ok ? 'OK   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 400)));
  if (!ok) failures.push(label);
};

(async () => {
  const ed = await openEdge({ port: 9364, profilePrefix: 'n3-rewards-' });
  const { evalJs } = ed;
  try {
    await ed.send('Page.navigate', { url: BASE });
    check(await ed.ready('window.N3BossPage'), 'Tải xong app');
    await evalJs(`(() => {
      N3Cloud.simulate({ uid: 'me', displayName: 'Thử' });
      const b = N3Store.bundle, day = N3Util.dayKey();
      N3Progress.setProfileName(b, 'Thử'); N3Progress.setOnboarded(b, true);
      N3Progress.addDaily(b, N3Store.dev, day, 'exp', 6050);
      for (const k of ['m1-de01', 'm1-de02', 'm1-de03']) b.sets[k] = { best: 90, runs: [{ id: k, t: 1, score: 9, total: 10, ms: 5000 }] };
      N3Store.adminMode = true; N3CrewPage.checkFeatureUnlocks(true); N3App.changed(); N3App.render();
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      Math.random = () => 0.999;
      window.__day = () => N3Progress.dayTotals(N3Store.bundle, N3Util.dayKey());
      window.__sum = () => { const t = N3App.totals(); return { exp: t.exp, berry: t.berryEarned }; };
      // right(i): 1 = đúng, 0 = sai, 's' = Jinbei bỏ qua
      window.__play = (opts, right) => {
        const a = __sum(); N3App.startSession(Object.assign({ host: 'luffy', label: 'Thử', mondai: null }, opts));
        const s = N3App.session;
        s.questions.forEach((q, i) => { s.index = i; const r = right(i);
          if (r === 's') { s.answers[i] = { choice: 0, correct: true, skipped: true, gain: 0, say: '' }; }
          else N3App.recordAnswer(r ? q.answer : q.answer % 4 + 1); });
        N3App.finish(); const z = __sum();
        return { exp: z.exp - a.exp, berry: z.berry - a.berry, base: s.expBreak.base, loot: s.loot, item: s.itemDrop, itemBerry: s.itemBerry, stars: N3Quiz.starsFor(N3Quiz.score(s.questions, s.answers).pct), text: document.querySelector('#app').textContent.replace(/\\s+/g, ' ') };
      };
      return 'ok';
    })()`);
    const Q1 = 'N3App.db.mondai[1].sets[1].questions';

    let r = await evalJs(`__play({ kind: 'review', questions: ${Q1}.slice(0, 1) }, () => 1)`);
    check(r.base === 2 && r.loot === 1, 'Ôn 1 câu: 2 EXP + 1 Berry', r);
    check(/Bài ngắn/.test(r.text), 'Kết quả giải thích vì sao ít thưởng', r.text.slice(0, 400));
    r = await evalJs(`__play({ kind: 'review', questions: ${Q1}.slice(0, 10) }, () => 1)`);
    check(r.base === 20 && r.loot === 15, 'Ôn đủ 10 câu: 20 EXP + 15 Berry', r);
    r = await evalJs(`__play({ kind: 'random', mondai: 1, questions: ${Q1} }, () => 0)`);
    check(r.base === 10 && r.loot === 0 && /Dưới 60%/.test(r.text), 'Sai hết 10 câu: 10 EXP, có lời giải thích', r);
    r = await evalJs(`(() => { const x = N3App.db.mondai[5].sets[0]; return __play({ kind: 'set', mondai: 5, setId: x.id, questions: x.questions }, () => 1); })()`);
    check(r.base === 20, 'Đề Mondai 5 (5 câu): vẫn đủ 20 EXP', r);

    // Jinbei
    r = await evalJs(`(() => { const x = N3App.db.mondai[1].sets[4]; return __play({ kind: 'set', mondai: 1, setId: x.id, questions: x.questions }, i => i < 8 ? 1 : 's'); })()`);
    check(r.stars === 3 && r.loot === 60 && r.base === 20 && /10\/10 câu đúng/.test(r.text), 'Jinbei bỏ qua 2 câu: tính là đúng, 10/10, 3 sao', r);

    // Wano không bị lượt làm lại đề chiếm chỗ
    r = await evalJs(`(() => { const b = N3Store.bundle, x = N3App.db.mondai[1].sets[1]; b.game.firstClear.sets[x.id] = 3; b.game.firstClear.wano = 3;
      const set = __play({ kind: 'set', mondai: 1, setId: x.id, questions: x.questions }, () => 1).loot, qs = N3App.db.mondai[1].sets[2].questions;
      const mock = () => __play({ kind: 'mock', questions: qs }, () => 1).loot;
      return { set, w1: mock(), w2: mock(), rc: __day().rc, rw: __day().rw }; })()`);
    check(r.set === 5 && r.w1 === 15 && r.w2 === 0 && r.rc === 1 && r.rw === 1, 'Làm lại đề rồi thi lại Wano: vẫn được 15 Berry, đúng 1 lần/ngày', r);

    // Mảnh thừa
    r = await evalJs(`(() => { const b = N3Store.bundle, x = N3App.db.mondai[1].sets[6], y = N3App.db.mondai[1].sets[7]; b.game.crew.stages.luffy = 2;
      const left = () => N3Progress.crewItemsLeft(b, 'luffy'), i0 = left(), rnd = Math.random; Math.random = () => 0;
      const maxed = __play({ kind: 'set', mondai: 1, setId: x.id, questions: x.questions }, () => 1), i1 = left();
      b.game.crew.stages.luffy = 1; const normal = __play({ kind: 'set', mondai: 1, setId: y.id, questions: y.questions }, () => 1), i2 = left(); Math.random = rnd;
      return { maxed, normal, got: [i1 - i0, i2 - i1] }; })()`);
    check(r.got[0] === 0 && r.maxed.itemBerry === 30 && r.maxed.berry === r.maxed.loot + 30, 'Nhân vật tối đa: mảnh đổi thành 30 Berry', r);
    check(/đổi thành/.test(r.maxed.text), 'Kết quả ghi rõ mảnh đã đổi thành Berry', r.maxed.text.slice(0, 400));
    check(r.got[1] === 1 && !r.normal.itemBerry, 'Nhân vật chưa tối đa: vẫn nhận mảnh', r);
    r = await evalJs(`(() => { const b = N3Store.bundle, rnd = Math.random; b.game.crew.stages.luffy = 2; const i0 = N3Progress.crewItemsLeft(b, 'luffy');
      N3Progress.addDaily(b, N3Store.dev, N3Util.dayKey(), 'tree', 3000); N3App.navigate('home'); const a = __sum().berry; Math.random = () => 0;
      const btn = document.querySelector('[data-action="harvest"]'); if (!btn) return 'không có nút'; btn.click(); Math.random = rnd;
      return { berry: __sum().berry - a, items: N3Progress.crewItemsLeft(b, 'luffy') - i0, type: b.game.trees[b.game.trees.length - 1].type }; })()`);
    check(r.items === 0 && r.berry >= 60, 'Thu hoạch cây: mảnh thừa cũng đổi thành Berry', r);

    // Boss
    const boss = n => evalJs(`(async () => {
      const a = __sum(); N3BossPage.startBattle(); const bt = N3BossPage._state().battle; bt.answered = ${n};
      document.querySelector('[data-action="boss-exit"]').click(); await new Promise(r => setTimeout(r, 200));
      const go = document.querySelector('[data-action="boss-leave-go"]'); if (go) go.click(); await new Promise(r => setTimeout(r, 400));
      const z = __sum(); return { exp: z.exp - a.exp, berry: z.berry - a.berry, part: !!N3Store.bundle.game.boss.dayRewardedPart, text: document.querySelector('#app').textContent.replace(/\\s+/g, ' ').slice(0, 400) }; })()`);
    await evalJs(`N3AdminUI.flags.bossAlwaysOpen = true; N3BossPage._setClock(() => new Date(Date.UTC(2026, 11, 17, 13, 0, 0))); N3App.navigate('boss'); 'ok'`);
    r = await boss(0);
    check(r.exp === 0 && r.berry === 0 && !r.part && /ít nhất 5 câu/.test(r.text), 'Vào Boss rồi thoát ngay: không thưởng, có giải thích, lượt sau vẫn nhận được', r);
    // Trả lời thật 1 câu → bộ đếm tăng; hết giờ thì không
    r = await evalJs(`(async () => { N3BossPage.startBattle(); const bt = N3BossPage._state().battle, q = bt.deck[0]; document.querySelector('[data-action="boss-answer"][data-choice="' + q.answer + '"]').click(); return bt.answered; })()`);
    check(r === 1, 'Tự chọn đáp án: đếm 1 câu', r);
    r = await boss(5);
    check(r.exp === 30 && r.berry === 15 && r.part, 'Trả lời đủ 5 câu rồi thoát: có thưởng tham gia', r);
    check(!ed.logs.some(l => l.startsWith('EXCEPTION')), 'Không lỗi JS', ed.logs.filter(l => l.startsWith('EXCEPTION')));
  } finally { await Promise.race([ed.send('Browser.close'), sleep(1500)]); ed.close(); }
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTất cả đạt');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
