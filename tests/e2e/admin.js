// E2E test cho Super Saiyan Admin Sandbox (Ctrl+Shift+Alt+A -> pass minhdeptrai -> 5 Tab -> Boss mọi lúc -> X-Ray / Auto-Win -> Showcase)
// Chạy: node tests/e2e/admin.js http://localhost:3123/
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9345;
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const PROFILE = path.join(OUT, 'n3-e2e-admin-' + Date.now());
const BASE = process.argv[2] || 'http://localhost:3123/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const failures = [];
const check = (ok, label) => { console.log((ok ? 'OK   ' : 'FAIL ') + label); if (!ok) failures.push(label); };

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1280,840', 'about:blank'], { stdio: 'ignore' });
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
  const ready = async () => { for (let i = 0; i < 60; i++) { if (await evalJs('!!(window.N3App && N3App.db && window.N3AdminUI)')) return true; await sleep(250); } return false; };
  const click = sel => evalJs(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);

  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: BASE });
  check(await ready(), 'Tải xong app + N3AdminUI');

  // 0A) Người dùng thường: Đấu Boss & BXH bị khóa disabled "🔒 Sắp ra mắt", không vào được trực tiếp
  await evalJs('N3Cloud.simulate({ uid: "u-pub", displayName: "Google Name" });');
  await sleep(150);
  // Bước 1/5 Intro Tutorial: "Mình nên gọi bạn là gì?", ô trống (không gợi ý tên Google), kiểm duyệt ngôn ngữ
  check(await evalJs('document.getElementById("gateDialog").open === true && document.getElementById("wizNameInput").value === ""'), 'Bước 1/5 Intro mở ô tên trống (không điền sẵn tên Google)');
  await evalJs('(() => { const i = document.getElementById("wizNameInput"); i.value = "địt mẹ"; i.dispatchEvent(new Event("input", { bubbles: true })); })()');
  await click('[data-gate="next"]');
  await sleep(80);
  check(await evalJs('document.getElementById("wizNameErr").textContent.length > 0 && N3Onboard._state.step === 0'), 'Kiểm duyệt ngôn ngữ chặn từ thô tục ở Bước 1/5');
  await evalJs('(() => { const i = document.getElementById("wizNameInput"); i.value = "Minh N3"; i.dispatchEvent(new Event("input", { bubbles: true })); })()');
  await click('[data-gate="next"]');
  await sleep(80);
  check(await evalJs('N3Onboard._state.step === 1'), 'Tên hợp lệ "Minh N3" qua được Bước 1/5 → Bước 2/5');
  for (let s = 0; s < 3; s++) { await click('[data-gate="next"]'); await sleep(60); }
  await click('[data-gate="finish"]');
  await sleep(120);
  check(await evalJs('N3Progress.profileName(N3Store.bundle) === "Minh N3"'), 'Lưu tên "Minh N3" vào bundle.profile.name sau khi xong 5 bước');

  // Kiểm tra tên hiện trong pop-up #hudMenu và đổi tên trong Cài đặt
  await click('#hudPill');
  await sleep(80);
  check(await evalJs('document.getElementById("hudMenu").innerText.includes("Minh N3")'), 'Pop-up #hudMenu hiển thị tên "Minh N3"');
  await evalJs('N3App.navigate("settings")');
  await sleep(100);
  await evalJs('document.getElementById("settingsNameInput").value = "admin"');
  await click('[data-action="save-profile-name"]');
  await sleep(60);
  check(await evalJs('document.getElementById("settingsNameErr").textContent.length > 0 && N3Progress.profileName(N3Store.bundle) === "Minh N3"'), 'Cài đặt chặn tên mạo danh "admin"');
  await evalJs('document.getElementById("settingsNameInput").value = "Phúc Long"');
  await click('[data-action="save-profile-name"]');
  await sleep(60);
  check(await evalJs('N3Progress.profileName(N3Store.bundle) === "Phúc Long"'), 'Cài đặt chấp nhận tên Việt "Phúc Long" (không bắt nhầm)');

  // Kiểm tra khóa bậc thang cho user thường Lv.1 (Đấu Boss & BXH đã mở công khai, không còn "Sắp ra mắt")
  check(await evalJs('(() => { const b = document.querySelector("#moreMenu [data-page=boss]"); const r = document.querySelector("#moreMenu [data-page=rank]"); return !b.disabled && !r.disabled && !b.textContent.includes("Sắp ra mắt") && !r.textContent.includes("Sắp ra mắt") && b.textContent.includes("Lv.5") && r.textContent.includes("Lv.3"); })()'), 'User thường Lv.1: Đấu Boss (Lv.5) & BXH (Lv.3) hiện khóa bậc thang, không còn Sắp ra mắt');
  await evalJs('N3App.navigate("boss"); N3App.navigate("rank");');
  await sleep(80);
  check(await evalJs('N3App.page !== "boss" && N3App.page !== "rank"'), 'User thường Lv.1 chưa đủ cấp không vào được #boss hoặc #rank');
  await evalJs('const g = document.getElementById("gateDialog"); if (g && g.open) g.close();');

  // 1) Nhấn Ctrl+Shift+Alt+A -> mở pop-up nhập password Super Saiyan
  await evalJs('document.dispatchEvent(new KeyboardEvent("keydown", { key: "A", code: "KeyA", ctrlKey: true, shiftKey: true, altKey: true, bubbles: true, cancelable: true }))');
  await sleep(120);
  check(await evalJs('!!(document.getElementById("ssjDialog") && document.getElementById("ssjDialog").open)'), 'Phím tắt Ctrl+Shift+Alt+A mở pop-up Super Saiyan');

  // Nhập sai mật khẩu -> hiện lỗi, không bật Admin
  await evalJs('(() => { const i = document.getElementById("ssjPassInput"); i.value = "sai-pass"; document.getElementById("ssjForm").dispatchEvent(new Event("submit", { cancelable: true })); })()');
  await sleep(80);
  check(await evalJs('document.getElementById("ssjErr").textContent.length > 0 && !N3Store.adminMode'), 'Nhập sai mật khẩu báo lỗi và giữ nguyên chế độ thường');

  // Nhập đúng mật khẩu minhdeptrai -> bật Admin Sandbox & reload
  await evalJs('(() => { const i = document.getElementById("ssjPassInput"); i.value = "minhdeptrai"; document.getElementById("ssjForm").dispatchEvent(new Event("submit", { cancelable: true })); })()');
  await sleep(1000);
  check(await ready(), 'Tải lại thành công sau khi biến thành Super Saiyan');
  check(await evalJs('N3Store.adminMode === true && !!document.getElementById("adminFab")'), 'Admin Sandbox bật thành công và hiện nút nổi ⚡ Admin');

  // 2) Tự nạp sẵn Preset "Đầy đủ để test" (Lv.10, Berry >= 20000, mở đủ Crew/BXH/Boss)
  check(await evalJs('N3App.level() === 10 && N3App.totals().berry >= 20000'), 'Kho rỗng lần đầu tự nạp Preset Lv.10 & >= 20.000 Berry');

  // 3) Mở bảng Admin 5 Tab & chuyển lần lượt qua các Tab
  await click('#adminFab');
  await sleep(120);
  check(await evalJs('document.getElementById("adminDialog").open === true && document.querySelectorAll(".admin-tab").length === 5'), 'Bảng Admin mở đúng với 5 Tab');
  for (const tab of ['flows', 'battle', 'garden', 'dev', 'stats']) {
    await click(`.admin-tab[data-tab="${tab}"]`);
    await sleep(60);
  }
  check(await evalJs('document.querySelector(".admin-tab[aria-selected=\\"true\\"]").dataset.tab === "stats"'), 'Chuyển qua lại mượt cả 5 Tab');

  // Chỉnh tự do Level -> 15, Streak -> 30
  await evalJs('document.getElementById("admLvIn").value = "15"');
  await click('[data-action="admin-set-lv"]');
  await sleep(80);
  check(await evalJs('N3App.level() === 15'), 'Chỉnh tự do Level -> Lv.15 thành công');

  await click('[data-action="admin-quick-streak"][data-n="30"]');
  await sleep(80);
  check(await evalJs('N3Util.streak(N3Progress.activeDays(N3Store.bundle), new Date()) === 30'), 'Bấm nhanh Streak 30 ngày (test lửa Ace bậc 5) thành công');

  // 4) Đấu Boss Daily mọi lúc (kể cả khi ép đồng hồ sang 03:00 sáng ngoài giờ vàng) + 1-Hit K.O. + X-Ray
  await click('.admin-tab[data-tab="battle"]');
  await sleep(80);
  await click('[data-action="admin-toggle-xray"]');
  await sleep(60);
  await click('[data-action="admin-toggle-onehit"]');
  await sleep(60);
  await evalJs('N3BossPage._setClock(() => new Date(Date.UTC(2026, 11, 17, 20, 0, 0))); N3BossPage._setStepDelay(20);'); // 03:00 sáng UTC+7
  await click('[data-action="admin-fight-boss"]');
  await sleep(180);
  check(await evalJs('N3App.page === "boss" && !!N3BossPage._state().battle'), 'Vào Đấu Boss Daily thành công lúc 03:00 sáng nhờ Boss Always Open');
  check(await evalJs('!!document.querySelector(".admin-mini-bar") && document.querySelectorAll(".boss-choice.admin-xray").length === 1'), 'Thanh Mini-Hack hiện trong trận Boss & X-Ray tô sáng đúng 1 đáp án');

  // Chọn đáp án đúng -> 1-Hit K.O. Boss (HP về 0 ngay!)
  await click('.boss-choice.admin-xray');
  await sleep(120);
  // Bước chuyển trong test chỉ 20ms nên trận đã kết thúc lúc này → xem kết quả trận, không xem trận đang đánh
  check(await evalJs('(r => !!r && r.defeated === true && r.correct === 1 && r.totalDamage === 99999)(N3BossPage._state().lastResult)'), '1-Hit K.O. hạ Boss ngay sau 1 câu đúng');
  await evalJs('N3BossPage._setClock(null)'); // trả đồng hồ về hôm nay: BXH giả lập tạo theo ngày thật

  // 5) Showcase: Chuẩn bị Tiến hóa Stage 2 & BXH giả lập 3 Tab
  await click('#adminFab');
  await sleep(100);
  await click('.admin-tab[data-tab="flows"]');
  await sleep(80);
  await click('[data-action="admin-prep-evo"]');
  await sleep(150);
  check(await evalJs('N3App.page === "crew" && N3Crew.canEvolve(N3Store.bundle, "luffy", N3App.totals().berry).ok === true'), 'Luồng Chuẩn bị Tiến hóa mở trang Băng với nhân vật đủ 100% điều kiện');

  await click('#adminFab');
  await sleep(100);
  await click('.admin-tab[data-tab="flows"]');
  await sleep(80);
  await click('[data-action="admin-open-mock-rank"]');
  await sleep(180);
  check(await evalJs('N3App.page === "rank" && document.querySelectorAll(".lb-row").length >= 5'), 'Luồng BXH giả lập mở trang #rank với >= 5 đối thủ mẫu');

  // 6) Làm bài thường: Thanh Mini-Hack + Auto-Win hoàn thành 100%
  await evalJs('N3App.navigate("island", "1")');
  await sleep(120);
  await click('.set-tile');
  await sleep(150);
  check(await evalJs('N3App.page === "quiz" && !!document.querySelector(".admin-mini-bar") && document.querySelectorAll(".answer.admin-xray").length === 1'), 'Màn Làm bài có Thanh Mini-Hack và X-Ray tô đúng 1 đáp án');
  await click('[data-action="admin-quiz-autowin"]');
  await sleep(150);
  check(await evalJs('N3App.session && N3App.session.finished === true && N3App.page === "results"'), 'Auto-Win hoàn thành bài 100% và chuyển sang trang Kết quả');

  // 7) Thoát Admin: đóng bảng làm bộ định tuyến lùi lịch sử, từng huỷ mất lệnh tải lại trang (24/12/2026)
  // Mở lại như web thật (địa chỉ không có ?admin=1) và bấm bằng chuột thật thì mới lặp lại được lỗi
  await send("Page.navigate", { url: BASE + "#/" });
  await sleep(1500);
  await ready();
  const tap = async sel => {
    const p = await evalJs(`(() => { const r = document.querySelector(${JSON.stringify(sel)}); r.scrollIntoView({ block: "center" }); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 });
    await sleep(300);
  };
  await tap("#adminFab");
  await tap(".admin-tab[data-tab=\"dev\"]");
  await tap("[data-action=\"admin-exit\"]");
  await sleep(1500);
  await ready();
  check(await evalJs('N3Store.adminMode === false && !document.getElementById("adminFab")'), 'Bấm Thoát Super Saiyan: trang tải lại, về tài khoản thật');

  check(logs.length === 0, 'Không có lỗi console/exception (' + logs.join('; ') + ')');

  ws.close();
  proc.kill();
  if (failures.length) {
    console.error('\nFAILED:', failures.length, 'mục');
    process.exit(1);
  }
  console.log('\nALL ADMIN E2E PASSED!');
})();
