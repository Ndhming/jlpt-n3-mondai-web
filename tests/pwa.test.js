'use strict';
/** PWA: danh sách tải sẵn trong sw.js phải khớp file / CDN đang dùng (quy tắc của project). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const PUB = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8');
const cloud = fs.readFileSync(path.join(PUB, 'js', 'core', 'cloud.js'), 'utf8');
const shell = JSON.parse('[' + /const APP_SHELL = \[([\s\S]*?)\];/.exec(sw)[1].replace(/'/g, '"').replace(/,\s*$/, '') + ']');

test('mọi <script>/<link> nội bộ trong index.html đều có trong APP_SHELL', () => {
  const local = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^https?:/.test(u));
  for (const u of local) assert.ok(shell.includes(u), `${u} thiếu trong APP_SHELL của sw.js`);
});

test('mọi file trong APP_SHELL đều tồn tại', () => {
  for (const u of shell) if (u !== './') assert.ok(fs.existsSync(path.join(PUB, u)), u);
  const index = JSON.parse(fs.readFileSync(path.join(PUB, 'data', 'index.json'), 'utf8'));
  for (const f of [...index.mondai.map(m => m.file), index.tongHop.file]) assert.ok(shell.includes('data/' + f), 'data/' + f);
});

test('phiên bản Firebase SDK khớp giữa cloud.js và sw.js, không còn phụ thuộc Google Fonts', () => {
  assert.ok(!html.includes('fonts.googleapis.com'), 'index.html vẫn còn gọi Google Fonts');
  assert.ok(!sw.includes('fonts.googleapis.com'), 'sw.js vẫn còn cache Google Fonts');
  const fbVer = /FIREBASE_VERSION = '([\d.]+)'/.exec(cloud)[1];
  assert.ok(sw.includes(`firebasejs/${fbVer}/`), 'phiên bản Firebase SDK trong sw.js khác cloud.js');
});

test('manifest hợp lệ và có icon', () => {
  const m = JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  for (const icon of m.icons) assert.ok(fs.existsSync(path.join(PUB, icon.src)), icon.src);
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
});

test('font tiếng Nhật dùng UD Digi Kyokasho NK nội bộ (woff2), không còn Klee One', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  assert.ok(css.includes('UDDigiKyokashoNK-R.woff2'), 'app.css thiếu @font-face Regular');
  assert.ok(css.includes('UDDigiKyokashoNK-B.woff2'), 'app.css thiếu @font-face Bold');
  assert.match(css, /--jp:\s*"UD Digi Kyokasho NK"/, '--jp chưa dùng UD Digi Kyokasho NK');
  assert.ok(!css.includes('Klee One'), 'app.css vẫn còn Klee One');
  assert.ok(!html.includes('Klee+One'), 'index.html vẫn còn tải Klee One');
  assert.ok(shell.includes('fonts/UDDigiKyokashoNK-R.woff2'), 'sw.js thiếu fonts/UDDigiKyokashoNK-R.woff2');
  assert.ok(shell.includes('fonts/UDDigiKyokashoNK-B.woff2'), 'sw.js thiếu fonts/UDDigiKyokashoNK-B.woff2');
});

test('font tiếng Việt dùng Linotte nội bộ (woff2), không còn Be Vietnam Pro', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  for (const w of ['Regular', 'SemiBold', 'Bold', 'Heavy']) {
    assert.ok(css.includes(`Linotte-${w}.woff2`), `app.css thiếu @font-face Linotte-${w}`);
    assert.ok(shell.includes(`fonts/Linotte-${w}.woff2`), `sw.js thiếu fonts/Linotte-${w}.woff2`);
  }
  assert.ok(!css.includes('Be Vietnam Pro'), 'app.css vẫn còn Be Vietnam Pro');
});

test('4 giống cây (sakura, orange, maple, apple) đủ 7 stage + planted (ảnh có thật, chỉ tải khi mở vườn)', () => {
  const art = fs.readFileSync(path.join(PUB, 'js', 'core', 'art.js'), 'utf8');
  for (const id of ['sakura', 'orange', 'maple', 'apple']) {
    assert.match(art, new RegExp(`\\b${id}:\\s*\\{`), `art.js thiếu giống cây ${id}`);
    assert.ok(fs.existsSync(path.join(PUB, `img/garden/${id}-planted.webp`)), `thiếu ${id}-planted.webp`);
    for (let s = 1; s <= 7; s++) {
      assert.ok(fs.existsSync(path.join(PUB, `img/garden/${id}-${s}.webp`)), `thiếu ${id}-${s}.webp`);
    }
  }
});

test('CREW gồm 9 thành viên (bỏ jinbei, giữ chủ đảo M4) và không còn nón chii-crown', () => {
  const art = fs.readFileSync(path.join(PUB, 'js', 'core', 'art.js'), 'utf8');
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  const crewBlock = /const CREW = \{([\s\S]*?)\n  \};/.exec(art)[1];
  assert.ok(!/\bjinbei:/.test(crewBlock), 'CREW vẫn còn jinbei');
  assert.match(art, /name:\s*'Đảo Người Cá',\s*host:\s*'jinbei'/, 'Mondai 4 phải giữ chủ đảo jinbei');
  assert.ok(!art.includes('chii-crown'), 'art.js vẫn còn chii-crown');
  assert.ok(!css.includes('chii-crown'), 'app.css vẫn còn chii-crown');
});

test('ngọn lửa streak/combo dùng 6 ảnh WebP flame-0..5 trong art.js và sw.js', () => {
  const art = fs.readFileSync(path.join(PUB, 'js', 'core', 'art.js'), 'utf8');
  assert.ok(art.includes('img/streak/flame-${tier}.webp'), 'art.js chưa dùng img/streak/flame-${tier}.webp');
  for (let i = 0; i <= 5; i++) {
    assert.ok(shell.includes(`img/streak/flame-${i}.webp`), `sw.js thiếu img/streak/flame-${i}.webp`);
  }
});

test('theme Sáng (Kem ấm × Cam san hô) & Tối (Biển tảo phát sáng × Cyan) đồng bộ CSS, index.html, app.js', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  const app = fs.readFileSync(path.join(PUB, 'js', 'core', 'app.js'), 'utf8');
  assert.ok(css.includes('--bg:#FAF6EE'), 'Thiếu --bg Light Mode #FAF6EE');
  assert.ok(css.includes('--pink:#EE6C4D'), 'Thiếu --pink Light Mode #EE6C4D');
  assert.ok(!css.includes('radial-gradient(var(--line) 1px'), 'Vẫn còn nền chấm bi cũ trên body');
  assert.ok(css.includes('--bg:#091124'), 'Thiếu --bg Dark Mode #091124');
  assert.ok(css.includes('--pink:#14B8A6'), 'Thiếu --pink Dark Mode #14B8A6');
  assert.ok(css.includes('--pink-text:#5EEAD4'), 'Thiếu --pink-text Dark Mode #5EEAD4');
  assert.ok(html.includes('content="#FAF6EE"'), 'index.html theme-color chưa đổi sang #FAF6EE');
  assert.ok(app.includes("'#091124'") && app.includes("'#FAF6EE'"), 'app.js setTheme() chưa đồng bộ theme-color mới');
});

test('nền 2 tầng thống nhất toàn màn hình (sóng ngang repeat + sao biển/dây thừng rìa), thẻ bán trong suốt và Parallax 2 lớp', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  const app = fs.readFileSync(path.join(PUB, 'js', 'core', 'app.js'), 'utf8');
  assert.ok(css.includes('left:0;right:0') && css.includes('background-repeat:repeat'), 'Tầng 1 (body::before) chưa trải toàn màn hình lặp 2D repeat');
  assert.ok(css.includes('mask-image:linear-gradient(90deg'), 'thiếu mask-image làm dịu vùng giữa cho nền toàn màn hình');
  assert.ok(!css.includes('@media(max-width:1240px){body::before,body::after{display:none}}'), 'không ẩn hoàn toàn nền trên mobile/tablet ≤1240px');
  assert.ok(css.includes('--card-glass:'), 'thiếu biến nền bán trong suốt --card-glass cho thẻ .panel');
  assert.ok(css.includes('FDA4AF') && css.includes('FDE68A') && css.includes('5EEAD4'), 'nền đêm thiếu 3 tông pastel sao biển Chiikawa');
  assert.ok(css.includes('feGaussianBlur'), 'nền đêm thiếu sóng phát quang mềm feGaussianBlur');
  assert.ok(css.includes("fill-opacity='.3'") && css.includes("fill='%23FFF'"), 'sao biển nền đêm phải giữ kiểu thạch trong mờ + mặt cười trắng');
  assert.ok(css.includes('F9B4A4') && css.includes('F5D5A8'), 'nền giữa Ban ngày thiếu sao biển pastel & vỏ sò vẽ tay');
  assert.ok(css.includes('M-11 4C-12-4-6-10 0-10'), 'nền giữa thiếu chi tiết vỏ sò siêu dịu cho cả Sáng & Tối');
  assert.ok(css.includes('translate3d(0,var(--bg-py-wave'), 'app.css thiếu Parallax Tầng 1 --bg-py-wave');
  assert.ok(css.includes('translate3d(0,var(--bg-py-detail'), 'app.css thiếu Parallax Tầng 2 --bg-py-detail');
  assert.ok(app.includes('--bg-py-wave') && app.includes('--bg-py-detail'), 'app.js thiếu cập nhật Parallax 2 lớp --bg-py-wave/detail');
  assert.match(app, /addEventListener\(['"]scroll['"][\s\S]*passive:\s*true/, 'app.js thiếu scroll listener passive: true');
});

test('quầng sáng vòng tròn Pomodoro & Hôm nay bo tròn (overflow:visible, không cắt vuông trên .ring-fg)', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  assert.ok(!/\[data-theme=dark\]\s*\.ring-fg\s*\{[^}]*drop-shadow/.test(css), 'không đặt drop-shadow trực tiếp lên .ring-fg gây cắt vuông');
  assert.ok(css.includes('.pomo-dial svg,.today-ring svg{overflow:visible}'), 'thiếu overflow:visible cho .pomo-dial svg và .today-ring svg');
  assert.match(css, /\[data-theme=dark\]\s*\.pomo-dial svg,\s*\[data-theme=dark\]\s*\.today-ring svg\{[^}]*drop-shadow/, 'thiếu quầng sáng tròn trên SVG vòng Pomodoro & Hôm nay');
});

test('ngọn lửa Streak (.flame-ic) phóng to & nổi bật ở cả Light/Dark và trong #hudPill', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  assert.match(css, /\.flame-ic\{[^}]*width:2\.1[0-9]?em/, '.flame-ic chưa phóng to lên ~2.1em-2.2em');
  assert.match(css, /\.hud-streak \.flame-ic\{[^}]*width:28px;height:28px/, '.hud-streak .flame-ic chưa đặt 28px × 28px');
  assert.ok(css.includes('[data-theme=dark] .flame-ic.t0'), 'thiếu tinh chỉnh độ nổi bậc t0 cho Dark Mode');
});

test('tối ưu đa hệ điều hành: 100dvh, safe-area-inset, overflow-x:clip, -webkit-backdrop-filter, dialog cuộn mượt', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  const bossCss = fs.readFileSync(path.join(PUB, 'css', 'boss.css'), 'utf8');
  assert.ok(css.includes('100dvh'), 'app.css thiếu đơn vị 100dvh');
  assert.ok(css.includes('safe-area-inset-top') && css.includes('safe-area-inset-bottom'), 'app.css thiếu safe-area-inset-top/bottom');
  assert.ok(css.includes('overflow-x:clip'), 'app.css thiếu overflow-x:clip');
  assert.ok(css.includes('-webkit-overflow-scrolling:touch') && css.includes('overscroll-behavior:contain'), 'dialog thiếu cuộn mượt iOS Safari');
  assert.ok(bossCss.includes('safe-area-inset-bottom'), 'boss.css thiếu safe-area-inset-bottom cho .boss-fab');
});

test('tính năng ghép thẻ (kanji.js) không còn gọi giọng đọc tiếng Nhật App.speak', () => {
  const kanjiJs = fs.readFileSync(path.join(PUB, 'js', 'pages', 'kanji.js'), 'utf8');
  assert.ok(!kanjiJs.includes('App.speak('), 'kanji.js vẫn còn gọi App.speak() khi ghép thẻ');
});

test('làm bài & kết quả (app.js) không hiện +0 EXP và truyền đủ total để chặn nộp non', () => {
  const appJs = fs.readFileSync(path.join(PUB, 'js', 'core', 'app.js'), 'utf8');
  assert.ok(!appJs.includes('`<span class="small muted">+${s.exp} EXP</span>`'), 'thanh đang làm bài vẫn hiện +0 EXP');
  assert.ok(appJs.includes('s.exp > 0 ? `<span class="chip lv">+${s.exp} EXP</span>`'), 'trang kết quả vẫn hiện chip +0 EXP khi s.exp === 0');
  assert.ok(appJs.includes('total: s.questions.length'), 'finish() chưa truyền total: s.questions.length vào calcSessionExp');
  assert.ok(appJs.includes('s.expBreak && s.expBreak.incomplete'), 'results() thiếu câu chia buồn khi nộp non');
});

test('menu Thêm (#moreMenu) dùng lưới 3 cột kiểu App Launcher, tách 5 mục chính ở trên và 2 mục Sắp ra mắt ở dưới', () => {
  const pathCss = fs.readFileSync(path.join(PUB, 'css', 'path.css'), 'utf8');
  assert.ok(html.includes('class="more-grid"') && html.includes('class="more-sep"'), 'index.html chưa chia lưới .more-grid & vạch ngăn .more-sep');
  assert.ok(html.includes('class="more-ic"') && html.includes('class="more-lbl"'), 'index.html thiếu .more-ic và .more-lbl cho từng ô');
  const sepIdx = html.indexOf('class="more-sep"');
  for (const p of ['crew', 'garden', 'dict', 'stats', 'settings']) {
    const i = html.indexOf(`data-page="${p}"`, html.indexOf('id="moreMenu"'));
    assert.ok(i > 0 && i < sepIdx, `mục ${p} phải nằm phía trên vạch ngăn`);
  }
  for (const p of ['boss', 'rank']) {
    const i = html.indexOf(`data-page="${p}"`, html.indexOf('id="moreMenu"'));
    assert.ok(i > sepIdx, `mục Sắp ra mắt ${p} phải nằm phía dưới vạch ngăn`);
  }
  assert.ok(pathCss.includes('grid-template-columns:repeat(3,minmax(0,1fr))'), 'path.css thiếu lưới 3 cột cho .more-grid');
});

test('mở Admin Mode trên iPhone/mobile: nút chạm 5 lần dùng <button> và chặn bôi đen/zoom', () => {
  const ss = fs.readFileSync(path.join(PUB, 'js', 'pages', 'stats-settings.js'), 'utf8');
  assert.match(ss, /<button[^>]*data-action="admin-tap"/, 'admin-tap phải là thẻ <button> để app.js closest("button") và iOS Safari nhận sự kiện');
  assert.ok(ss.includes('user-select:none') && ss.includes('touch-action:manipulation'), 'admin-tap cần user-select:none và touch-action:manipulation để iPhone chạm nhanh 5 lần không bị bôi đen/zoom');
});

test('ảnh của màn phụ (Đấu Boss, Băng Hải Tặc, vườn) không tải sẵn lúc mở web lần đầu', () => {
  const late = shell.filter(u => /^img\/(boss|npc|crew-pose|items|garden|food)\//.test(u) || /^img\/vfx\/(?!heart-)/.test(u));
  assert.deepEqual(late, []);
  // Ảnh dùng ở trang chủ, làm bài, menu vẫn phải có sẵn khi mất mạng
  for (const u of ['img/crew/luffy.webp', 'img/islands/alabasta.webp', 'img/nav/hai-do.webp', 'img/ui/boss-clash.webp', 'img/vfx/heart-full.webp']) assert.ok(shell.includes(u), u);
});
