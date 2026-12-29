// E2E test cho Trung tâm BXH 3 Tab, Daily Boss Challenge & Pop-up .boss-fab trên Edge headless (CDP)
// Chạy: node tests/e2e/boss.js http://localhost:3123/
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9341;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-boss-' + Date.now());
const BASE = process.argv[2] || 'http://localhost:3123/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const failures = [];
const check = (ok, label) => { console.log((ok ? 'OK   ' : 'FAIL ') + label); if (!ok) failures.push(label); };

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(250); } }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const logs = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text).split('\n').slice(0, 3).join(' | '));
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error')
      logs.push('ERROR: ' + msg.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async expr => {
    const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.result.exceptionDetails) return 'EVAL ERROR: ' + (res.result.exceptionDetails.exception?.description || res.result.exceptionDetails.text);
    return res.result.result.value;
  };
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db && window.N3BossPage)')) return true; await sleep(250); } return false; };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);

  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: BASE });
  check(await ready(), 'Tải xong app + N3BossPage');

  // Giả lập user thường Lv ≥ 5 + ≥ 3 đề (KHÔNG bật Admin) để chứng minh Đấu Boss & BXH đã mở công khai cho user
  await evalJs(`(() => {
    N3Cloud.simulate({ uid: 'me', displayName: 'Luffy Test' });
    const b = N3Store.bundle;
    N3Progress.setProfileName(b, 'Luffy Test');
    N3Progress.setOnboarded(b, true);
    N3Progress.addDaily(b, N3Store.dev, '2026-12-17', 'exp', 1500);
    b.sets['m1-de01'] = { best: 90, runs: [{ id: 'r1', t: 1, score: 9, total: 10, ms: 5000 }] };
    b.sets['m1-de02'] = { best: 80, runs: [{ id: 'r2', t: 2, score: 8, total: 10, ms: 5000 }] };
    b.sets['m1-de03'] = { best: 100, runs: [{ id: 'r3', t: 3, score: 10, total: 10, ms: 5000 }] };
    // Sở hữu sẵn Zoro & Law để kiểm tra chọn Zoro vẫn ra trận bằng sprite Luffy
    b.game.crew.owned = ['luffy', 'zoro'];
    b.game.crew.active = ['zoro', Date.now()];
    b.game.crew.npcs = ['law', 'jinbei', 'ace', 'boa', 'shirahoshi', 'shanks'];
    b.game.crew.npc = ['law', Date.now()];
    b.game.crew.npcClaimed = true;
    b.game.crew.unlockSeen = { crew: true, rank: true, boss: true };
    if (window.N3CrewPage) N3CrewPage.syncNavGates();
    N3Cloud._setMockLeaderboard({
      boss: { '2026-12-17': [
        { uid: 'u1', name: 'Zoro', crew: 'zoro', damage: 15200, correct: 15, defeated: true, streak: 12 },
        { uid: 'me', name: 'Luffy Test', crew: 'luffy', damage: 12000, correct: 13, defeated: true, streak: 5 }
      ] },
      expWeeks: { '2026-W51': [
        { uid: 'u1', name: 'Nami', crew: 'nami', exp: 1800, level: 9, streak: 8 },
        { uid: 'me', name: 'Luffy Test', crew: 'luffy', exp: 1500, level: 6, streak: 5 }
      ] },
      profiles: [
        { uid: 'u1', name: 'Robin', crew: 'robin', level: 12, totalExp: 4500, pathDone: 28, pathTotal: 40, pathUnits: 31, pathAvgBest: 94, pathRankScore: 31094, pathCompletedAt: 1000, islandId: 'fishman', streak: 14 },
        { uid: 'me', name: 'Luffy Test', crew: 'luffy', level: 6, totalExp: 1500, pathDone: 10, pathTotal: 40, pathUnits: 11, pathAvgBest: 88, pathRankScore: 11088, pathCompletedAt: 2000, islandId: 'skypiea', streak: 5 }
      ]
    });
    N3App.changed();
    // Giả lập ngoài khung giờ vàng (15:00 UTC+7)
    N3BossPage._setClock(() => new Date(Date.UTC(2026, 11, 17, 8, 0, 0)));
    N3App.render();
    return 'ok';
  })()`);
  await sleep(150);
  // Ngoài khung giờ vàng (15:00 UTC+7): .boss-fab ẩn hẳn
  check(await evalJs('document.getElementById("bossFab").hidden === true'), 'Ngoài giờ vàng: .boss-fab ẩn hẳn');

  // Chuyển sang khung giờ vàng 20:00 UTC+7 (13:00 UTC): .boss-fab bung kèm bộ đếm ngược
  await evalJs('N3BossPage._setClock(() => new Date(Date.UTC(2026, 11, 17, 13, 0, 0))); "ok"');
  await sleep(150);
  check(await evalJs('document.getElementById("bossFab").hidden === false && !!document.querySelector(".boss-fab-timer")'), 'Trong giờ vàng: .boss-fab hiện kèm bộ đếm ngược');

  // Kiểm tra có 3 mục riêng trong menu Thêm: Băng Hải Tặc, Đấu Boss và Bảng Xếp Hạng
  check(await evalJs('!!document.querySelector("#moreMenu [data-page=crew]") && !!document.querySelector("#moreMenu [data-page=boss]") && !!document.querySelector("#moreMenu [data-page=rank]")'), 'Menu có đủ 3 tính năng: Băng Hải Tặc, Đấu Boss & Bảng Xếp Hạng');

  // Bấm pop-up mở trang Đấu Boss (riêng) — user thường (không phải Admin)
  check(await click('[data-action="boss-fab-open"]') === 'ok', 'Bấm .boss-fab mở trang Đấu Boss');
  await sleep(250);
  check(await evalJs('!N3Store.adminMode && N3App.page === "boss" && document.getElementById("bossFab").hidden === true'), 'User thường vào trang Đấu Boss thành công và .boss-fab tự ẩn');
  check(await evalJs('document.body.textContent.includes("Luffy") && document.body.textContent.includes("Zoro")'), 'Sảnh Boss hiện ghi chú Đợt 1: Luffy xung phong, thưởng vẫn tính cho Zoro');

  // Chuyển sang trang Bảng Xếp Hạng riêng (rank) để kiểm tra 3 Tab
  await evalJs('N3App.navigate("rank"); "ok"');
  await sleep(250);
  check(await evalJs('N3App.page === "rank" && document.querySelectorAll(".boss-tab").length === 3'), 'Trang Bảng Xếp Hạng riêng có đủ 3 Tab');
  check(await evalJs('document.querySelector(".rival-banner")?.textContent.includes("Zoro")'), 'BXH Tab 1 hiện Rival Banner cách Zoro');
  check(await evalJs('document.querySelector(".streak-pill")?.textContent.includes("12")'), 'BXH Tab 1 hiện Huy hiệu Streak 🔥');

  // Chuyển Tab 2 Truy Nã (EXP Tuần ↔ Level All-time)
  check(await click('[data-action="rank-tab"][data-tab="wanted"]') === 'ok', 'Chuyển sang Tab 2 Truy Nã');
  await sleep(200);
  check(await evalJs('document.querySelector(".rival-banner")?.textContent.includes("Nami")'), 'Tab 2A (EXP Tuần) hiện Rival Banner cách Nami');
  check(await click('[data-action="rank-subtab"][data-sub="level"]') === 'ok', 'Chuyển lọc sang Level Cao All-time');
  await sleep(200);
  check(await evalJs('document.body.textContent.includes("Robin") && document.body.textContent.includes("Lv.12")'), 'Tab 2B (Level All-time) hiện Robin Lv.12');

  // Chuyển Tab 3 Đại Hải Trình
  check(await click('[data-action="rank-tab"][data-tab="voyage"]') === 'ok', 'Chuyển sang Tab 3 Đại Hải Trình');
  await sleep(200);
  check(await evalJs('document.body.textContent.includes("Đảo Người Cá") && document.querySelector(".rival-banner")?.textContent.includes("Robin")'), 'Tab 3 hiện Đảo Người Cá + Rival Banner');

  // Quay lại trang Đấu Boss, chọn Law để test Cameo ROOM! + 2 Box Pokémon + nhịp đệm 500ms
  await evalJs('N3App.navigate("boss"); "ok"');
  await sleep(200);
  check(await click('[data-action="boss-npc"][data-npc="law"]') === 'ok', 'Chọn NPC Law (ROOM 50/50)');
  check(await click('[data-action="boss-start"]') === 'ok', 'Bấm Vào Trận Boss');
  await sleep(200);
  check(await evalJs('!!document.querySelector(".boss-arena")'), 'Hiển thị sân đấu Boss');
  check(await evalJs('(() => { const img = document.querySelector("[data-hero-frame=idle]"); return !!(img && img.getAttribute("src").includes("luffy-s1-idle")); })()'), 'Đang chọn Zoro nhưng vào trận vẫn dùng bộ sprite động Luffy S1');
  check(await evalJs('N3Store.bundle.game.boss.lastDay === "2026-12-17"'), 'QA: vào trận là ghi lượt hôm nay ngay (F5 không đánh lại được)');
  check(await evalJs('N3BossPage._state().battle.boss.id === "buggy"'), 'QA: Thứ 5 chưa có ảnh Boss riêng → gặp Buggy');
  check(await evalJs('!!document.querySelector(".boss-stage .pk-box.player") && !!document.querySelector(".boss-stage .pk-box.boss") && !!document.querySelector(".boss-stage .rage-fill")'), '2 Box Pokémon + thanh Nộ nằm trong sân đấu .boss-stage');
  check(await evalJs('!!document.querySelector(".boss-stage .fighter.player") && !!document.querySelector(".boss-stage .fighter.boss")'), '2 nhân vật đứng đối mặt 2D trong sân đấu');
  check(await evalJs('(() => { const q = N3BossPage._state().battle.deck[0]; const el = document.querySelector(".boss-prompt"); if (!el) return false; if (q.mondai === 3) return !!el.querySelector(".blank"); if (q.mondai === 5) return !!el.querySelector(".keyword"); return !!el.querySelector("u"); })()'), 'Câu hỏi Boss có gạch chân từ được hỏi / chỗ trống đúng chuẩn Mondai');

  // Test Cameo NPC Law + vòng cầu ROOM! xuất hiện và tự ẩn sau ~1s
  check(await click('[data-action="boss-booster"]') === 'ok', 'Bấm Booster Law (ROOM 50/50)');
  await evalJs('N3BossPage._state().battle && document.querySelector("[data-action=boss-booster]")?.click(); "ok"');
  check(await evalJs('N3BossPage._state().battle.boosterLeft === 1 && document.querySelector("[data-action=boss-booster]").disabled'), 'QA: bấm Booster 2 lần trong 1 câu chỉ trừ 1 lượt, nút khoá lại');
  await sleep(150);
  check(await evalJs('!!document.querySelector(".boss-cameo.active") && document.querySelector(".booster-zoom-callout")?.textContent.includes("ROOM") && document.querySelectorAll(".boss-choice.eliminated").length === 2'), 'Cameo Law + vòng ROOM! hiện trên sân đấu & loại 2 đáp án sai');
  await sleep(1050);
  check(await evalJs('!document.querySelector(".boss-cameo.active")'), 'Cameo Law + ROOM! tự rút lui sau ~1 giây');

  // Test nhịp diễn animation (~1.25s) + thanh nghỉ ngắn 2.0s (có nút Tiếp ngay →)
  await evalJs(`(() => { const bt = N3BossPage._state().battle; const q = bt.deck[bt.index]; document.querySelector('[data-action="boss-answer"][data-choice="' + q.answer + '"]').click(); })()`);
  await sleep(180);
  check(await evalJs('N3BossPage._state().battle.resolving === true && N3BossPage._state().battle.index === 0 && !!document.querySelector(".boss-choice[disabled]") && !!document.querySelector(".dmg-pop")'), 'Nhịp diễn ~1.25s: khóa bấm, chưa chuyển câu ngay, hiện hiệu ứng sát thương');
  await sleep(1200);
  check(await evalJs('N3BossPage._state().battle.resting === true && !!document.querySelector("[data-action=boss-next]")'), 'Diễn xong hiện thanh nghỉ ngắn 2s + nút Tiếp ngay →');
  check(await click('[data-action="boss-next"]') === 'ok', 'Bấm Tiếp ngay → chuyển sang câu 2');
  await sleep(80);
  check(await evalJs('N3BossPage._state().battle.resting === false && N3BossPage._state().battle.index === 1'), 'Đã chuyển sang câu 2 sau khi bấm Tiếp ngay');

  // QA: bấm sang trang khác giữa trận → hỏi lại, đồng hồ dừng, không mất tim
  await evalJs('N3App.navigate("home"); "ok"');
  await sleep(100);
  check(await evalJs('N3App.page === "boss" && !!document.querySelector(".boss-leave-bar")'), 'QA: rời trang giữa trận → hiện thanh hỏi "Rời trận?"');
  const el1 = await evalJs('N3BossPage._state().battle.elapsedSec');
  await sleep(900);
  check(await evalJs(`Math.abs(N3BossPage._state().battle.elapsedSec - ${el1}) < 0.05 && N3BossPage._state().battle.hearts === 3`), 'QA: lúc đang hỏi, đồng hồ đứng yên, không mất tim');
  check(await click('[data-action="boss-leave-stay"]') === 'ok', 'QA: bấm Ở lại đánh tiếp');
  await sleep(80);
  check(await evalJs('!document.querySelector(".boss-leave-bar") && N3App.page === "boss"'), 'QA: thanh hỏi biến mất, vẫn ở sân đấu');

  // QA: Shanks Haki Bá Vương — cắt 1 đáp án sai + bật hakiActive (Auto Crit & Tuyệt chiêu Nộ)
  check(await evalJs(`(() => { const bt = N3BossPage._state().battle; bt.npc = N3Boss.NPC_BOOSTERS.find(n => n.id === 'shanks'); bt.boosterLeft = 2; N3App.render(); return 'ok'; })()`) === 'ok', 'Chuyển tạm Booster sang Shanks');
  check(await click('[data-action="boss-booster"]') === 'ok', 'Bấm Booster Shanks');
  check(await evalJs(`(() => { const bt = N3BossPage._state().battle; const q = bt.deck[bt.index]; return bt.hakiActive === true && bt.eliminated.length === 1 && bt.eliminated[0] !== q.answer && bt.hintText.includes('Haki Bá Vương'); })()`), 'QA: Shanks Haki Bá Vương cắt 1 đáp án sai & bật Auto Crit Nộ');
  await sleep(1100);

  // QA: chọn đáp án bằng phím số
  await evalJs(`(() => { const bt = N3BossPage._state().battle; const q = bt.deck[bt.index]; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: String(q.answer), bubbles: true })); })()`);
  await sleep(60);
  check(await evalJs('N3BossPage._state().battle.resolving === true && N3BossPage._state().battle.correct === 2'), 'QA: phím 1–4 chọn được đáp án');
  await sleep(1300);
  await click('[data-action="boss-next"]');
  await sleep(80);

  // QA: Boss đã K.O. (Overkill) trả lời sai → không đứng dậy ra đòn, chỉ trừ tim
  await evalJs(`(() => { const bt = N3BossPage._state().battle; bt.hp = 0; const q = bt.deck[bt.index]; const wrong = [1,2,3,4].find(c => c !== q.answer); document.querySelector('[data-action="boss-answer"][data-choice="' + wrong + '"]').click(); })()`);
  await sleep(350);
  check(await evalJs('N3BossPage._state().battle.bossAtkAnim === "" && N3BossPage._state().battle.hearts === 2'), 'QA: Boss đã K.O. không ra đòn khi mình trả lời sai');
  await sleep(1100);
  await click('[data-action="boss-next"]');
  await sleep(80);

  // Rút ngắn bước đệm chỉ để loop nốt 14 câu còn lại cho nhanh
  await evalJs('N3BossPage._setStepDelay(20); "ok"');
  for (let i = 0; i < 14; i++) {
    await evalJs(`(() => { const bt = N3BossPage._state().battle; if (!bt) return; const q = bt.deck[bt.index]; document.querySelector('[data-action="boss-answer"][data-choice="' + q.answer + '"]')?.click(); })()`);
    await sleep(45);
  }
  await sleep(250);
  check(await evalJs('N3BossPage._state().battle === null && !!N3BossPage._state().lastResult'), 'Hoàn thành trận Boss & hiện bảng thưởng');
  check(await evalJs('(() => { const r = N3BossPage._state().lastResult; const meRow = document.querySelector(".lb-row.me"); return !!(meRow && meRow.textContent.includes("Luffy Test") && meRow.textContent.includes(r.totalDamage.toLocaleString("vi-VN"))); })()'), 'Sau khi đánh xong Boss, thành tích mới của tôi hiện ngay lên BXH');

  // QA: rời trận giữa chừng → kết thúc trận, giữ Damage, sang đúng trang
  await evalJs('N3AdminUI.flags.bossAlwaysOpen = true; N3BossPage._setStepDelay(1250); N3BossPage.startBattle(); "ok"');
  await sleep(150);
  await evalJs('N3App.navigate("home"); "ok"');
  await sleep(80);
  check(await click('[data-action="boss-leave-go"]') === 'ok', 'QA: bấm Rời trận');
  await sleep(250);
  check(await evalJs('N3BossPage._state().battle === null && N3App.page === "home" && !!N3BossPage._state().lastResult'), 'QA: Rời trận → trận kết thúc, sang Trang chủ');
  await evalJs('N3AdminUI.flags.bossAlwaysOpen = false; N3App.navigate("boss"); "ok"');
  await sleep(250);

  // Kiểm tra không tràn ngang ở 390px, 360px và 1366px
  const over390 = await evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  check(over390 <= 0, `Không tràn ngang ở 390px (dư ${over390}px)`);
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: true });
  await sleep(120);
  const over360 = await evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  check(over360 <= 0, `Không tràn ngang ở 360px (dư ${over360}px)`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await sleep(150);
  const over1366 = await evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  check(over1366 <= 0, `Không tràn ngang ở 1366px (dư ${over1366}px)`);
  check(logs.length === 0, '0 lỗi console JS' + (logs.length ? ' -> ' + logs.join(' ; ') : ''));

  ws.close();
  proc.kill();
  if (failures.length) { console.error('\nFAIL:', failures.length); process.exit(1); }
  console.log('\nPASS ALL E2E BOSS');
})();
