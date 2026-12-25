// E2E test cho tính năng 📱 Widget iPhone (Scriptable):
// 1) User Settings: bật kết nối, sinh mã bí mật w_..., chọn Album mặc định, kiểm tra script, đổi mã mới, tắt kết nối
// 2) Admin Sandbox (?admin=1): Preview JSON snapshot, test 3 Preset (new / active / legend), xác nhận chặn ghi Firestore thật
// Chạy: node tests/e2e/widget.js http://localhost:3123/
'use strict';
const { execSync } = require('child_process');
const { openEdge, sleep } = require('./lib/cdp.js');

const BASE = process.argv[2] || 'http://localhost:3123/';
const failures = [];
const check = (ok, label) => { const pass = ok === true; console.log((pass ? 'OK   ' : 'FAIL ') + label + (pass || ok === false ? '' : ' [' + ok + ']')); if (!pass) failures.push(label); };

(async () => {
  const edge = await openEdge({ port: 9358, size: '1200,860', profilePrefix: 'n3-e2e-widget-' });
  const { send, evalJs, click, ready, logs } = edge;

  try {
    // --- PHẦN 1: Góc độ User (Cài đặt -> Widget iPhone) ---
    await send('Page.navigate', { url: BASE });
    check(await ready('!!(window.N3Widget && window.N3WidgetClient)'), 'Tải xong app + N3Widget + N3WidgetClient');

    await evalJs('N3Progress.setOnboarded(N3Store.bundle, true); N3Progress.setProfileName(N3Store.bundle, "Minh"); N3Cloud.simulate({ uid: "u-widget", displayName: "Minh" }); const g = document.getElementById("gateDialog"); if (g && g.open) g.close(); N3App.render();');
    await sleep(120);
    await evalJs('N3App.navigate("settings")');
    await sleep(140);

    check(await evalJs('!document.getElementById("widgetSection") && !document.getElementById("notifySection")'), 'User thường: không thấy Widget và Nhắc học (đang thử ở Admin)');
    await evalJs('N3Progress.addDaily(N3Store.bundle, N3Store.dev, N3Util.dayKey(), "sec", 1900); N3Store.local.widgetPromptSeen = false;');
    check(await evalJs('N3WidgetClient.checkMilestonePrompt() === false'), 'User thường: đạt mốc 30 phút cũng không hiện lời mời Widget');
    await evalJs('N3Store.local.tester = true; N3App.render()'); // máy đã từng mở Admin
    await sleep(120);
    check(await evalJs('!!document.getElementById("widgetSection") && document.getElementById("widgetSection").innerText.includes("Widget iPhone")'), 'Trang Cài đặt hiển thị mục 📱 Widget iPhone');
    check(await evalJs('!!document.getElementById("notifySection")'), 'Máy thử: thấy mục Nhắc học');
    check(await evalJs('document.getElementById("widgetSection").innerText.includes("Chưa kết nối")'), 'Trạng thái ban đầu là Chưa kết nối');

    // Test Tutorial 4 bước + Xem thử Widget sống (từ trang Cài đặt)
    await click('[data-action="widget-tut-open"]');
    await sleep(120);
    check(await evalJs('document.getElementById("widgetTutDialog").open === true && document.getElementById("widgetTutDialog").innerText.includes("Run Script")'), 'Hướng dẫn cài mở đúng kèm cảnh báo Run Script');
    const tut = await evalJs(`(() => {
      const d = document.getElementById("widgetTutDialog"), out = {};
      for (const m of ["stack", "tabs"]) {
        if (m === "tabs") d.querySelector('[data-action="widget-tut-mode"][data-tmode="tabs"]').click();
        const steps = [...d.querySelectorAll(".wt-step")];
        out[m] = { n: steps.length, warn: d.querySelectorAll(".wt-step.is-warn").length, steps: steps.map(s => s.innerText).join("\\n"), all: d.innerText.replace(d.querySelector(".wt-seg").innerText, ""), fit: d.scrollWidth <= d.clientWidth, on: d.querySelector('[data-action="widget-tut-mode"].on').dataset.tmode };
      }
      return out;
    })()`);
    const every = (t, list) => list.every(x => t.includes(x));
    check(tut.stack.on === 'stack' && tut.stack.n === 8 && tut.stack.warn === 1 && tut.stack.fit && every(tut.stack.steps, ['Tạo 3 widget vuốt dọc', 'Hải Trình 1 Từ vựng', 'Hải Trình 2 Câu hỏi', 'Hải Trình 3 Thẻ', 'Run Script', 'Chồng']) && !tut.stack.steps.includes('vocab'), 'Hướng dẫn mở sẵn kiểu vuốt dọc: 8 bước, chọn trang bằng ô Script, không cần gõ Parameter');
    check(!/chạm tab|đổi tab|tab 3|khung truyện/i.test(tut.stack.all), 'Hướng dẫn kiểu vuốt không còn lời chỉ dẫn của kiểu tab cũ');
    check(tut.tabs.on === 'tabs' && tut.tabs.n === 7 && tut.tabs.warn === 1 && tut.tabs.fit && every(tut.tabs.steps, ['để trống', 'Run Script']) && !tut.tabs.steps.includes('vocab'), 'Đổi sang kiểu chạm tab: 7 bước, Parameter để trống');
    check([tut.stack.all, tut.tabs.all].every(t => every(t, ['Chạy thử', 'Cập nhật', 'đổi bộ']) && !/Tạo thẻ/.test(t)) && tut.stack.steps.includes('Vuốt dọc: Từ vựng') && tut.tabs.steps.includes('chọn Chạm tab'), 'Cả hai kiểu đều có chạy thử, đổi bộ thẻ, cập nhật mã, không còn nhắc tạo thẻ');
    await click('[data-action="widget-preview-open"]');
    await sleep(120);
    check(await evalJs('document.getElementById("widgetPreviewDialog").open === true && !!document.querySelector(".wp-shell")'), 'Popup Xem thử Widget sống mở thành công');
    check(await evalJs('(() => { const m = document.querySelector(".wp-manga"), i = m && m.querySelector("img"); return !!i && /crew-pose/.test(i.src) && !!document.querySelector(".wp-two") && !document.querySelector(".wp-arrow"); })()'), 'Xem thử: tab của A + trang đầu manga có nhân vật');
    const w0 = await evalJs('document.querySelector(".wp-kanji").textContent');
    await click('[data-action="wp-word-next"]'); await sleep(60);
    check(await evalJs('document.querySelector(".wp-kanji").textContent') !== w0, 'Xem thử: bấm → sang từ khác');
    await click('[data-action="wp-word-prev"]'); await sleep(60);
    check(await evalJs('document.querySelector(".wp-kanji").textContent') === w0, 'Xem thử: bấm ← về từ cũ');
    await click('[data-action="wp-tab"][data-wtab="quiz"]');
    await sleep(80);
    await click('[data-action="wp-quiz-ans"][data-ans="1"]');
    await sleep(80);
    check(await evalJs('document.querySelector(".wp-fb") !== null'), 'Xem thử Widget Tab 2 bấm chấm đáp án ngay tại chỗ');
    await click('[data-action="wp-tab"][data-wtab="flash"]');
    await sleep(80);
    check(await evalJs('document.querySelector(".wp-fc").matches("button") && document.querySelector(".wp-fc").innerText.includes("Chạm để lật")'), 'Xem thử: cả tấm thẻ là nút lật');
    check(await evalJs('!document.querySelector(\'[data-action="wp-new-card"]\') && !!document.querySelector(\'[data-action="wp-fc-deck"]\')'), 'Xem thử: không còn nút Tạo thẻ, vẫn đổi được bộ thẻ');
    await click('[data-action="wp-fc-flip"]');
    await sleep(80);
    check(await evalJs('document.querySelector(".wp-fc.is-back") !== null'), 'Xem thử Widget Tab 3 bấm lật Flashcard tại chỗ');
    await click('[data-action="wp-mode"][data-wmode="stack"]');
    await sleep(80);
    check(await evalJs('(() => { const r = document.querySelector(".wp-rail"); return !document.querySelector(".wp-tabbar") && !!r && r.querySelectorAll("button").length === 3 && r.querySelector(".on").innerText.includes("Thẻ"); })()'), 'Xem thử kiểu vuốt dọc: thanh dọc 3 mục bấm được, tô đúng mục');
    await click('[data-action="wp-tab"][data-wtab="quiz"]'); await sleep(80);
    check(await evalJs('(() => { const x = [...document.querySelectorAll(".wp-choice")].map(b => Math.round(b.getBoundingClientRect().left)); return x.length === 4 && new Set(x).size === 1; })()'), 'Xem thử kiểu vuốt dọc: 4 đáp án xếp một cột');
    check(await evalJs('(() => { const s = document.querySelector(".wp-shell"); return s.scrollHeight <= s.clientHeight + 1 && s.scrollWidth <= s.clientWidth + 1; })()'), 'Xem thử kiểu vuốt dọc: không tràn khung');
    await click('[data-action="widget-preview-close"]');
    await sleep(80);

    // Test Trigger Popup mời khám phá khi đạt mốc 30 phút học
    await evalJs('N3Progress.addDaily(N3Store.bundle, N3Store.dev, N3Util.dayKey(), "sec", 1900); N3Store.local.widgetPromptSeen = false; N3WidgetClient.openInvitePopup(false);');
    await sleep(120);
    check(await evalJs('document.getElementById("widgetInviteDialog").open === true && document.getElementById("widgetInviteDialog").innerText.includes("Bạn biết app có Widget iPhone chưa")'), 'Popup mời khám phá tự mở khi đạt mốc ≥30 phút');
    await click('[data-action="widget-invite-later"]');
    await sleep(80);
    check(await evalJs('N3Store.local.widgetPromptSeen === true && N3WidgetClient.openInvitePopup(false) === false'), 'Sau khi bấm Để sau nhé thì chỉ hiện đúng 1 lần duy nhất');

    await click('[data-action="widget-enable"]');
    await sleep(120);
    const tok1 = await evalJs('(document.getElementById("widgetTokenCode") || {}).textContent || ""');
    check(/^w_[a-f0-9]{32}$/.test(tok1), 'Bấm Bật kết nối sinh mã bí mật w_<32 hex>: ' + tok1);

    // Tạo 1 Album mẫu và chọn làm bộ mặc định cho Tab 3 Widget
    const albId = await evalJs(`(() => {
      const vs = [...N3App.db.vocab.keys()].slice(0, 5);
      const id = N3Albums.create(N3Store.bundle.albums, "Album Widget E2E", Date.now());
      N3Albums.addMany(N3Store.bundle.albums, id, vs, Date.now());
      N3WidgetClient.paint();
      return id;
    })()`);
    await sleep(80);
    await evalJs(`(() => {
      const sel = document.getElementById("widgetAlbumSelect");
      sel.value = ${JSON.stringify(albId)};
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await sleep(80);
    check(await evalJs(`N3WidgetClient.buildCurrentSnapshot().defaultAlbum === ${JSON.stringify(albId)}`), 'Chọn Album mặc định cập nhật đúng vào Snapshot Tab 3');

    // Kiểm tra mã Scriptable sinh ra chứa token + hỗ trợ cả Option 1 & Option 3 + Sáng/Tối
    const scriptCheck = await evalJs(`(() => {
      const code = N3WidgetClient.scriptText();
      let syntaxOk = false;
      try { new Function(code); syntaxOk = true; } catch {}
      return {
        syntaxOk,
        hasToken: code.includes(${JSON.stringify(tok1)}),
        hasDynamic: code.includes("Color.dynamic"),
        hasParam: code.includes("widgetParameter"),
        hasBtn: code.includes("box.setAction(") && !code.includes("box.addButton(")
      };
    })()`);
    check(scriptCheck.syntaxOk && scriptCheck.hasToken && scriptCheck.hasDynamic && scriptCheck.hasParam && scriptCheck.hasBtn, 'File Scriptable sinh ra đúng cú pháp, có token, Sáng/Tối, 3 tab & ngăn xếp');

    // Đổi mã mới -> token thay đổi
    await click('[data-action="widget-regen"]');
    await sleep(100);
    const tok2 = await evalJs('(document.getElementById("widgetTokenCode") || {}).textContent || ""');
    check(/^w_[a-f0-9]{32}$/.test(tok2) && tok2 !== tok1, 'Đổi mã mới tạo token khác hợp lệ');

    // Tắt kết nối -> xóa token
    await click('[data-action="widget-disable"]');
    await sleep(100);
    check(await evalJs('N3Progress.widgetPrefs(N3Store.bundle).token === "" && document.getElementById("widgetSection").innerText.includes("Chưa kết nối")'), 'Tắt kết nối xóa mã và trở về Chưa kết nối');

    // --- PHẦN 2: Góc độ Admin Sandbox (?admin=1) ---
    await send('Page.navigate', { url: BASE + '?admin=1' });
    await sleep(400);
    check(await ready('!!(window.N3AdminUI && N3Store.adminMode)'), 'Mở Admin Sandbox (?admin=1) thành công');

    await click('#adminFab');
    await sleep(120);
    await click('.admin-tab[data-tab="flows"]');
    await sleep(120);
    check(await evalJs('!!document.getElementById("admWidgetSec") && document.getElementById("admWidgetSec").innerText.includes("Chặn ghi Firestore thật")'), 'Admin Tab Luồng & Xem hiển thị khung Preview & Test Widget iPhone');

    // Preset 1: User mới
    await click('[data-action="admin-widget-preset"][data-wpreset="new"]');
    await sleep(150);
    const pNew = await evalJs('JSON.parse(document.getElementById("admWidgetJson").value)');
    check(pNew.streak === 0 && pNew.flameTier === 0 && pNew.quizIsSample === true, 'Admin Preset "User mới": streak 0, lửa bậc 0, Tab 2 dùng câu mẫu');

    // Preset 2: Đang học (12 ngày + câu hay sai + 2 Album)
    await click('[data-action="admin-widget-preset"][data-wpreset="active"]');
    await sleep(150);
    const pAct = await evalJs('JSON.parse(document.getElementById("admWidgetJson").value)');
    check(pAct.streak === 12 && pAct.flameTier === 3 && pAct.quizIsSample === false && pAct.decks.length >= 3, 'Admin Preset "Đang học": streak 12, lửa bậc 3, câu từ lịch sử, ≥3 bộ thẻ');

    // Preset 3: Lửa xanh (30 ngày + Zoro)
    await click('[data-action="admin-widget-preset"][data-wpreset="legend"]');
    await sleep(150);
    const pLeg = await evalJs('JSON.parse(document.getElementById("admWidgetJson").value)');
    check(pLeg.streak === 30 && pLeg.flameTier === 5 && pLeg.crew === 'zoro' && pLeg.quizIsSample === false, 'Admin Preset "Lửa xanh": streak 30, lửa bậc 5, nhân vật Zoro');

    // Test nút Admin Giả lập Safari iOS không còn crash renderPanel()
    await click('[data-action="admin-noti-ios"]');
    await sleep(120);
    check(await evalJs('N3NotifyClient.simulateIOS === true && document.getElementById("adminDialog").open === true'), 'Admin nút Giả lập Safari iOS hoạt động mượt, không còn lỗi renderPanel');

    // Test nút Admin mở Popup mời Widget
    await click('[data-action="admin-widget-invite"]');
    await sleep(120);
    check(await evalJs('document.getElementById("widgetInviteDialog").open === true'), 'Admin bấm Test Popup mời mở thành công');
    await click('[data-action="widget-invite-later"]');
    await sleep(80);

    // Xác nhận chặn ghi Firestore thật khi ở Admin Sandbox
    const blocked = await evalJs('N3Cloud.syncWidgetSnapshot(N3Widget.generateToken(), { v: 1 })');
    check(blocked && blocked.ok === false && blocked.skipped === true, 'Admin Sandbox chặn tuyệt đối ghi Firestore widget_snapshots thật');

    const badLogs = logs;
    check(badLogs.length === 0, 'Không có lỗi JS console (' + badLogs.length + ')');
    if (badLogs.length) console.log(badLogs.join('\n'));
  } finally {
    try { await send('Browser.close'); } catch {}
    edge.close();
    if (process.platform === 'win32' && edge.proc && edge.proc.pid) {
      try { execSync(`taskkill /F /T /PID ${edge.proc.pid}`, { stdio: 'ignore' }); } catch {}
    }
  }

  console.log('\n' + (failures.length ? `FAIL ${failures.length} mục: ${failures.join(' | ')}` : 'TẤT CẢ E2E WIDGET ĐẠT!'));
  process.exit(failures.length ? 1 : 0);
})();
