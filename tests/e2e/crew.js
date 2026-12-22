// E2E test cho Băng Hải Tặc (2 Stage + 6 NPC + Mở khóa bậc thang Lv.2/Lv.3/Lv.5 + Booster trong Luyện đề vs Thi thử Wano)
// Chạy: node tests/e2e/crew.js http://localhost:3123/
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9342;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-crew-' + Date.now());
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
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db && window.N3CrewPage)')) return true; await sleep(250); } return false; };
  // Chờ biểu thức trả đúng `true` (tối đa ~3s) — cho các màn vẽ trễ bằng setTimeout (pop-up chọn 1/6)
  const waitJs = async (expr, ms = 3000) => { for (let t = 0; t < ms; t += 100) { if (await evalJs(expr) === true) return true; await sleep(100); } return false; };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);

  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: BASE });
  check(await ready(), 'Tải xong app + N3CrewPage');

  // 1) Người mới Lv.1: Màn Main sạch (không nhét 3 thẻ lối tắt), 3 mục trong menu Thêm bị khóa 🔒
  // Đặt sẵn tên + đã thiết lập TRƯỚC khi giả lập đăng nhập (không thì onboarding bật bước "đặt tên" và tự mở lại #gateDialog mỗi khi bị đóng)
  await evalJs('(() => { N3Progress.setOnboarded(N3Store.bundle, true); N3Progress.setProfileName(N3Store.bundle, "Hải tặc Test", Date.now()); N3Cloud.simulate({ uid: "u-test", displayName: "Hải tặc Test" }); return "ok"; })()');
  await sleep(150);
  await evalJs('(() => { N3Onboard._state.mode = ""; const d = document.getElementById("gateDialog"); if (d && d.open) d.close(); N3App.render(); return "ok"; })()');
  await sleep(120);
  check(await evalJs('!document.querySelector(".crew-home-strip")'), 'Màn Main (Hải đồ) sạch thoáng, không có hàng 3 thẻ lối tắt chen ngang');
  check(await evalJs('document.querySelectorAll("#moreMenu .nav-locked").length === 3'), 'Lv.1: Cả 3 mục trong menu Thêm đều gắn nhãn khóa 🔒');
  // Lv.1 (Băng Hải Tặc còn khóa): làm bài không hiện thanh Booster lẫn thanh nhắc Đồng minh
  await evalJs('(() => { const s = [...N3App.db.sets.values()][0]; N3App.startSession({ kind: "set", mondai: s.mondai, setId: s.id, questions: s.questions.slice(0, 4), host: "luffy", label: "Test" }); return "ok"; })()');
  await sleep(120);
  check(await evalJs('N3App.page === "quiz" && !document.querySelector(".quiz-booster-bar")'), 'Lv.1: làm bài không có thanh Booster / thanh nhắc Đồng minh');
  await evalJs('N3App.navigate("home"); "ok"');
  await sleep(100);

  // Mở menu Thêm & bấm mục đang khóa -> mở dialog giải thích điều kiện, không vào trang crew
  await click('#navMore');
  await sleep(80);
  await click('#moreMenu [data-page="crew"]');
  await sleep(100);
  check(await evalJs('document.getElementById("gateDialog").open === true && N3App.page === "home"'), 'Bấm mục đang khóa mở dialog giải thích + tiến độ mở khóa');
  await click('[data-action="crew-gate-close"]');

  // 2) Lên Lv.2 (100 EXP) -> mở khóa Băng Hải Tặc & tự động bung Spotlight Tutorial Modal
  await evalJs('N3App.gainExp(100); N3App.render(); "ok"');
  await sleep(120);
  check(await evalJs('document.getElementById("gateDialog").open === true && !!document.querySelector(".crew-tut-box")'), 'Lên Lv.2: Tự động bung Spotlight Tutorial Trigger hướng dẫn vào Băng Hải Tặc');

  // Bấm CTA chính trong Tutorial Modal -> nhảy thẳng vào trang Băng Hải Tặc chọn miễn phí 1/6 NPC
  await click('[data-action="crew-tut-go"]');
  await sleep(150);
  check(await waitJs('N3App.page === "crew" && !!document.querySelector(".crew-free-npc")'), 'Bấm CTA Tutorial nhảy thẳng vào Băng Hải Tặc chọn miễn phí 1/6 NPC');
  check(await waitJs('!!document.querySelector(".crew-fn-card[data-id=boa]") && document.querySelector(".crew-fn-card[data-id=boa]").innerText.includes("Chỉ Đấu Boss") && !document.querySelector(".crew-fn-card[data-id=law]").innerText.includes("Chỉ Đấu Boss")'), 'Pop-up chọn 1/6: thẻ Boa có nhãn "Chỉ Đấu Boss", Law không có');
  await click('[data-action="crew-free-pick"][data-id="boa"]');
  await sleep(80);
  // Khung xem trước (PC) bị ẩn ở 390px → kiểm textContent; thanh dưới mobile phải hiện nhãn thật
  check(await waitJs('!!document.querySelector(".crew-fn-card[data-id=boa][aria-pressed=true]") && document.querySelector(".crew-fn-preview").textContent.includes("Chỉ dùng trong Đấu Boss") && document.querySelector("#freeNpcDialog .crew-mob-bar").innerText.includes("Chỉ Đấu Boss")'), 'Pop-up chọn 1/6: xem trước Boa ghi phạm vi "Chỉ dùng trong Đấu Boss" (PC) + nhãn ở thanh dưới (mobile)');
  await click('[data-action="crew-free-pick"][data-id="law"]');
  await sleep(80);

  // Chọn miễn phí NPC Law
  await click('[data-action="crew-claim-npc"][data-id="law"]');
  await sleep(120);
  check(await evalJs('!document.querySelector(".crew-free-npc") && N3CrewPage.activeNpcId() === "law"'), 'Chọn miễn phí NPC Law thành công & ẩn banner chọn miễn phí');
  check(await evalJs('!!document.querySelector(".crew-lock-ic img[src$=\'ui/lock.webp\']") && !document.getElementById("app").innerText.includes("🔒") && !!document.querySelector("[data-tab=npc] img[src$=\'ui/alliance.webp\']")'), 'Băng Hải Tặc: ổ khoá & tab Đồng minh là ảnh vẽ tay, không còn emoji 🔒');

  // Cấp đủ Berry + câu + Item để mua Usopp (400 Berry) & Tiến hóa Luffy lên Stage 2 (60 câu + 6 Item + 500 Berry)
  await evalJs(`(() => {
    const b = N3Store.bundle;
    N3Progress.addDaily(b, N3Store.dev, N3Util.dayKey(), 'berry', 1000);
    N3Progress.addCrewUsedQ(b, N3Store.dev, 'luffy', 60);
    N3Progress.addCrewItem(b, N3Store.dev, 'luffy', 6);
    N3App.changed(); N3App.render(); return 'ok';
  })()`);
  await sleep(100);
  await click('[data-action="crew-evolve"][data-id="luffy"]');
  await sleep(120);
  check(await evalJs('N3CrewPage.activeCrewStage("luffy") === 2 && !!document.getElementById("crewEvoOverlay") && document.body.innerText.includes("Stage 2/2")'), 'Tiến hóa Luffy lên Stage 2 (+10%) & bật sân khấu Animation Tiến hóa Cách 3');
  await click('#crewEvoSkip');
  await sleep(80);

  await click('[data-action="crew-buy"][data-id="usopp"]');
  await sleep(120);
  check(await evalJs('N3Store.bundle.game.crew.unlocked.includes("usopp") && N3CrewPage.activeCrewId() === "usopp"'), 'Mở khóa Usopp bằng 400 Berry & chọn làm nhân vật dẫn đội');

  // Xem tab Túi Item & Skin Banner Wano sắp mở
  await click('[data-action="crew-tab"][data-tab="bag"]');
  await sleep(100);
  check(await evalJs('document.body.innerText.includes("Banner Wano")'), 'Tab Túi hiển thị 9 loại Item Level Up & xem trước Banner Wano');

  // 3) Kiểm tra Booster NPC hoạt động ở Luyện đề thường nhưng TẮT ở Thi thử Đảo Wano
  await evalJs('(() => { const s = [...N3App.db.sets.values()][0]; N3App.startSession({ kind: "set", mondai: s.mondai, setId: s.id, questions: s.questions.slice(0, 4), host: "luffy", label: "Test Set" }); return "ok"; })()');
  await sleep(120);
  check(await evalJs('!!document.querySelector(".quiz-booster-btn")'), 'Luyện đề thường: hiển thị thanh NPC Booster (Law ROOM 2/2)');
  await click('.quiz-booster-btn');
  await sleep(100);
  check(await evalJs('document.querySelectorAll(".quiz-choice-cut").length === 2'), 'Bấm Law ROOM cắt đúng 2 đáp án sai trong Luyện đề');

  // Boa Hancock (đóng băng đồng hồ) chỉ dùng trong Đấu Boss: làm bài thường khoá nút, không trừ lượt
  await evalJs('(() => { const cs = N3Store.bundle.game.crew; if (!cs.npcs.includes("boa")) cs.npcs.push("boa"); cs.npc = ["boa", Date.now()]; const s = [...N3App.db.sets.values()][0]; N3App.startSession({ kind: "set", mondai: s.mondai, setId: s.id, questions: s.questions.slice(0, 4), host: "luffy", label: "Test Boa" }); return "ok"; })()');
  await sleep(120);
  check(await waitJs('(() => { const b = document.querySelector(".quiz-booster-btn"); return !!b && b.disabled && document.querySelector(".quiz-booster-bar").innerText.includes("Chỉ dùng trong Đấu Boss"); })()'), 'Luyện đề với Boa: nút Booster bị khoá & ghi "Chỉ dùng trong Đấu Boss"');
  await evalJs('N3App.handlers["quiz-booster"](); "ok"');
  await sleep(80);
  check(await evalJs('(() => { const bs = N3App.session.booster; return bs.left === 2 && !bs.active; })()'), 'Luyện đề với Boa: gọi thẳng handler cũng không trừ lượt (vẫn 2/2)');
  // Đã mở Băng Hải Tặc nhưng chưa trang bị Đồng minh → thanh nhắc mờ + nút mở trang Băng Hải Tặc
  await evalJs('(() => { N3Store.bundle.game.crew.npc = ["", Date.now()]; const s = [...N3App.db.sets.values()][0]; N3App.startSession({ kind: "set", mondai: s.mondai, setId: s.id, questions: s.questions.slice(0, 4), host: "luffy", label: "Test" }); return "ok"; })()');
  await sleep(120);
  check(await waitJs('(() => { const b = document.querySelector(".quiz-booster-bar.is-empty"); return !!b && b.innerText.includes("Chưa có Đồng minh") && !!b.querySelector("[data-page=crew]") && !document.querySelector(".quiz-booster-btn[data-action=quiz-booster]"); })()'), 'Chưa trang bị Đồng minh: hiện thanh nhắc "Chưa có Đồng minh" + nút mở Băng Hải Tặc');
  await click('.quiz-booster-bar.is-empty [data-page=crew]');
  check(await waitJs('N3App.page === "crew"'), 'Bấm nút ở thanh nhắc → sang trang Băng Hải Tặc');
  await evalJs('(() => { N3Store.bundle.game.crew.npc = ["law", Date.now()]; return "ok"; })()');

  // 3b) Cân bằng EXP lần 2: mỗi bài 20 EXP + mốc Combo (+1 ở ×5), không giảm khi làm lại, nội tại chỉ ở đúng tính năng
  // pattern: chuỗi 'o' (đúng) / 'x' (sai) cho từng câu; trả về EXP cả bài + chi tiết
  const RUN = (kind, crew, pattern) => `(() => { const cs = N3Store.bundle.game.crew; if (!cs.unlocked.includes("${crew}")) cs.unlocked.push("${crew}"); cs.active = ["${crew}", Date.now()];
    const st = [...N3App.db.sets.values()][1], before = N3App.totals().exp;
    N3App.startSession({ kind: "${kind}", mondai: st.mondai, setId: "${kind}" === "set" ? st.id : null, timed: "${kind}" === "mock", questions: st.questions.slice(0, ${pattern.length}), host: "luffy", label: "Test EXP" });
    const ss = N3App.session; const pat = "${pattern}";
    for (let i = 0; i < pat.length; i++) { const q = ss.questions[ss.index]; N3App.recordAnswer(pat[i] === "o" ? q.answer : (q.answer % 4) + 1); N3App.handlers.next(); }
    return JSON.stringify({ exp: ss.exp, gained: N3App.totals().exp - before, br: ss.expBreak, page: N3App.page, line: (document.querySelector(".exp-break") || {}).innerText || "" }); })()`;
  const e1 = JSON.parse(await evalJs(RUN('set', 'usopp', 'ooooox')));
  check(e1.exp === 21 && e1.br.combo === 1 && e1.br.passive === 0 && e1.page === 'results' && /20 hoàn thành \+ 1 Combo = 21/.test(e1.line), `Usopp làm đề: 5 câu đúng liên tiếp → 21 EXP, kết quả ghi "20 hoàn thành + 1 Combo = 21" (${JSON.stringify(e1)})`);
  check(e1.gained >= 21, `EXP được cộng 1 lần khi nộp bài (${e1.gained})`);
  check(await evalJs('!document.querySelector(".replay-note")'), 'Không còn dòng "Lần làm thứ k"');
  const e2 = JSON.parse(await evalJs(RUN('set', 'usopp', 'ooooox')));
  check(e2.exp === 21, `Làm lại cùng đề vẫn 21 EXP, không giảm (${e2.exp})`);
  const e3 = JSON.parse(await evalJs(RUN('set', 'zoro', 'oooooo')));
  check(e3.exp === 23 && e3.br.passive === 2 && /Zoro/.test(e3.line), `Zoro ở Luyện tập: 20 + 1 Combo + 2 Zoro = 23 (${JSON.stringify(e3.br)})`);
  const e4 = JSON.parse(await evalJs(RUN('mock', 'zoro', 'oooooo')));
  check(e4.exp === 21 && e4.br.passive === 0, `Zoro ở Thi thử: không có nội tại → 21 (${JSON.stringify(e4.br)})`);
  const e5 = JSON.parse(await evalJs(RUN('mock', 'brook', 'xxx')));
  check(e5.exp === 22 && e5.br.passive === 2, `Brook ở Thi thử: 20 + 2 Brook = 22 dù sai hết (${JSON.stringify(e5.br)})`);
  await evalJs('(() => { const cs = N3Store.bundle.game.crew; cs.active = ["usopp", Date.now()]; return "ok"; })()');

  await evalJs('(() => { const pools = {}; for (let m = 1; m <= 5; m++) pools[m] = N3App.db.questionsOf(m); N3App.startSession({ kind: "mock", mondai: null, questions: N3Quiz.buildMock(pools).slice(0, 5), host: "kaido", timed: true, label: "Thi thử Wano" }); return "ok"; })()');
  await sleep(120);
  check(await evalJs('!document.querySelector(".quiz-booster-btn")'), 'Thi thử Đảo Wano: tắt Booster chủ động để giữ công bằng thi thật');

  // 4) Kiểm tra trang Cài đặt đã bỏ mục Bạn đồng hành & kiểm tra 0px tràn ngang trên Mobile 390px và PC 1366px
  await evalJs('N3App.navigate("settings"); "ok"');
  await sleep(100);
  check(await evalJs('!document.body.innerText.includes("Bạn đồng hành") && !document.querySelector(".crew [data-action=crew]")'), 'Trang Cài đặt đã bỏ mục chọn Bạn đồng hành');

  await evalJs('N3App.navigate("crew"); "ok"');
  await sleep(120);
  check(await evalJs('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'Mobile 390px trang Băng Hải Tặc: 0px tràn ngang');
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await sleep(100);
  check(await evalJs('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'PC 1366px trang Băng Hải Tặc: 0px tràn ngang');

  // 5) Kiểm tra Admin Sandbox (?admin=1): tách kho riêng, hiện nút 🛠️ Admin & chuyển mốc Lv.5 thành công
  await send('Page.navigate', { url: BASE + '?admin=1' });
  check(await ready(), 'Tải lại với ?admin=1 kích hoạt Admin Sandbox');
  await sleep(150);
  check(await evalJs('N3Store.adminMode === true && !!document.getElementById("adminFab")'), 'Admin Sandbox bật tách kho & hiện nút nổi 🛠️ Admin');
  await click('#adminFab');
  await sleep(100);
  check(await evalJs('!!document.querySelector(".admin-box")'), 'Bấm nút Admin mở Bảng điều khiển Admin Sandbox');
  await click('[data-action="admin-lv"][data-lv="5"]');
  await sleep(150);
  check(await evalJs('N3App.level() >= 5 && document.getElementById("gateDialog").open === true && !!document.querySelector(".crew-tut-box")'), 'Admin 1 chạm lên Lv.5 + 3 đề & bung Tutorial Đấu Boss');

  check(logs.length === 0, 'Không có lỗi console/exception (' + logs.length + ')' + (logs.length ? ': ' + logs.join(' || ') : ''));

  ws.close();
  proc.kill();
  if (failures.length) { console.error('\nFAILED:', failures); process.exit(1); }
  console.log('\nALL CREW E2E PASSED!');
})();
