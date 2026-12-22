// Nút Back / Forward / tải lại: mỗi màn hình có địa chỉ riêng, popup đóng bằng Back, đang làm bài / đánh Boss thì hỏi lại.
// Chạy: node tests/e2e/back.js http://localhost:3123/
'use strict';
const { openEdge, sleep } = require('./lib/cdp');

const BASE = process.argv[2] || 'http://localhost:3123/';
const failures = [];
const check = (ok, label, detail) => {
  console.log((ok ? 'OK   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' — ' + JSON.stringify(detail)));
  if (!ok) failures.push(label);
};

(async () => {
  const ed = await openEdge({ port: 9361, size: '390,844', profilePrefix: 'n3-back-' });
  const J = expr => ed.evalJs(expr);
  const at = () => J(`({ hash: location.hash, page: window.N3App && N3App.page, param: window.N3App && N3App.param, url: location.href })`);
  /** Chờ tới khi đúng địa chỉ + đúng trang (tối đa 3 giây) */
  const isAt = async (hash, page, label) => {
    let s;
    for (let i = 0; i < 30; i++) { s = await at(); if (s && s.hash === hash && s.page === page) break; await sleep(100); }
    await sleep(150); s = await at();
    check(s && s.hash === hash && s.page === page, label, s);
  };
  const go = async n => { await J(`history.go(${n})`); await sleep(350); };
  const nav = async (page, param) => { await J(`N3App.navigate(${JSON.stringify(page)}${param === undefined ? '' : ', ' + JSON.stringify(param)})`); await sleep(120); };
  const setup = () => J(`(() => { N3Progress.setOnboarded(N3Store.bundle, true); N3Progress.setProfileName(N3Store.bundle, 'Thử Back'); N3Store.changed();
    N3Store.local.signedIn = true; N3Store.saveLocal(); N3Cloud.simulate({ uid: 'back', displayName: 'Thử Back' }); N3Store.flush(); })()`);
  const load = async url => { await ed.send('Page.navigate', { url: 'about:blank' }); await ed.send('Page.navigate', { url }); await sleep(300); await ed.ready(); await setup(); await sleep(350); };
  const reload = async () => { await ed.send('Page.reload'); await sleep(500); await ed.ready(); await J(`N3Cloud.simulate({ uid: 'back', displayName: 'Thử Back' })`); await sleep(400); };
  const dlgOpen = id => J(`!!(document.getElementById('${id}') && document.getElementById('${id}').open)`);

  try {
    await load(BASE);

    // 1) Back / Forward qua các màn hình
    await isAt('#/', 'home', 'Trang chủ có địa chỉ #/');
    for (const p of ['practice', 'flash', 'kanji', 'garden', 'dict', 'stats', 'settings', 'path']) { await nav(p); await isAt('#/' + p, p, `Màn ${p} có địa chỉ #/${p}`); }
    await go(-1); await isAt('#/settings', 'settings', 'Back về đúng màn trước');
    await go(-2); await isAt('#/dict', 'dict', 'Lùi 2 bước về Từ điển');
    await go(1); await isAt('#/stats', 'stats', 'Forward tới đúng màn sau');
    await nav('practice'); await ed.click('[data-action=island][data-mode="2"]'); await isAt('#/island/2', 'island', 'Đảo Mondai 2 có địa chỉ #/island/2');
    await go(-1); await isAt('#/practice', 'practice', 'Back từ đảo về Luyện tập');
    await go(1); await isAt('#/island/2', 'island', 'Forward vào lại đảo');
    check(await J(`document.querySelector('.island-head.m2') !== null`), 'Forward hiện đúng nội dung Mondai 2');
    await nav('island', 2); const n0 = await J('history.length'); await nav('island', 2);
    check(await J('history.length') === n0, 'Bấm lại đúng màn đang xem không tạo thêm bước Back');

    // 2) Tải lại, địa chỉ mở thẳng, địa chỉ sai, trang khoá
    await reload(); await isAt('#/island/2', 'island', 'Tải lại vẫn ở đảo đang xem');
    await go(-1); await isAt('#/practice', 'practice', 'Sau khi tải lại, Back vẫn về màn trước');
    await load(BASE + '#/dict'); await isAt('#/dict', 'dict', 'Mở thẳng #/dict vào Từ điển');
    await go(-1); await isAt('#/', 'home', 'Mở thẳng rồi Back thì về Hải đồ, không thoát web');
    for (const bad of ['#/khong-co', '#/island/9', '#/boss', '#/rank', '#/crew', '#/path/stage/khong-co']) {
      await load(BASE + bad);
      const want = bad.startsWith('#/path') ? ['#/path', 'path'] : ['#/', 'home'];
      await isAt(want[0], want[1], `Địa chỉ sai / bị khoá ${bad} → ${want[0]}`);
      check(!(await dlgOpen('gateDialog')), `${bad}: không bật hộp thoại chặn`);
    }
    await J(`location.hash = '#/stats'`); await isAt('#/stats', 'stats', 'Tự sửa địa chỉ trên thanh trình duyệt cũng chuyển màn');
    await go(-1); await isAt('#/path', 'path', 'Back sau khi tự sửa địa chỉ');

    // 3) Popup: Back đóng popup, không rời màn
    await nav('practice');
    const popups = [
      ['menu Thêm', `document.getElementById('navMore').click()`, `!document.getElementById('moreMenu').hidden`],
      ['menu người dùng', `document.getElementById('hudPill').click()`, `!document.getElementById('hudMenu').hidden`],
      ['hộp Nét viết', `N3Strokes.open('学校')`, `document.getElementById('strokeDialog').open`],
      ['hộp Album', `N3AlbumPicker.open([[...N3App.db.vocab.keys()][0]])`, `document.getElementById('albumDialog').open`],
      ['hộp "Chưa mở khóa"', `N3CrewPage.guardPage('crew')`, `document.getElementById('gateDialog').open`]
    ];
    for (const [name, open, isOpen] of popups) {
      await J(open); await sleep(250);
      const was = await J(isOpen);
      await go(-1);
      const s = await at();
      check(was && !(await J(isOpen)) && s.page === 'practice' && s.hash === '#/practice', `Back đóng ${name}, vẫn ở Luyện tập`, { was, s });
    }
    await J(`document.getElementById('navMore').click()`); await sleep(250);
    await J(`document.querySelector('#moreMenu [data-page=dict]').click()`); await isAt('#/dict', 'dict', 'Chọn mục trong menu Thêm');
    await go(-1); await isAt('#/practice', 'practice', 'Back một lần là về màn trước menu');
    check(await J(`document.getElementById('moreMenu').hidden`), 'Menu không tự mở lại');
    await J(`N3Strokes.open('学校')`); await sleep(250); await J(`N3Strokes.close()`); await sleep(350);
    await nav('stats'); await go(-1); await isAt('#/practice', 'practice', 'Đóng popup bằng nút ✕ không để lại bước Back thừa');

    // 4) Đang làm bài
    await nav('island', 1);
    await J(`document.querySelector('[data-action=set]').click()`); await isAt('#/quiz', 'quiz', 'Làm bài có địa chỉ #/quiz');
    await J(`N3App.recordAnswer(1)`); await sleep(200);
    const sid = await J('N3App.session.id');
    await go(-1);
    check(await dlgOpen('leaveDialog'), 'Back khi đang làm bài → hỏi lại');
    await isAt('#/quiz', 'quiz', 'Trong lúc hỏi vẫn ở bài và đúng địa chỉ');
    await J(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
    check(await J('N3App.session.index') === 0, 'Phím tắt không lọt xuống bài khi đang hỏi');
    await ed.shot('leave-quiz', 'n3-back-');
    await ed.click('[data-action=leave-stay]'); await sleep(250);
    check(!(await dlgOpen('leaveDialog')) && await J('N3App.session.id') === sid && await J('N3App.session.answers.filter(Boolean).length') === 1, 'Ở lại: bài giữ nguyên');
    await go(-1); await go(-1);
    check(!(await dlgOpen('leaveDialog')) && (await at()).page === 'quiz', 'Bấm Back lần nữa khi đang hỏi = ở lại');
    await J(`N3Strokes.open('学校')`); await sleep(250); await go(-1);
    check(!(await dlgOpen('strokeDialog')) && !(await dlgOpen('leaveDialog')) && (await at()).page === 'quiz', 'Đang làm bài mà mở popup: Back chỉ đóng popup');
    await reload(); await isAt('#/quiz', 'quiz', 'Tải lại giữa bài vẫn ở bài đang làm');
    check(await J('N3App.session && N3App.session.id') === sid && !(await dlgOpen('resumeDialog')), 'Tải lại khôi phục đúng bài, không hỏi "Làm tiếp?"');
    await go(-1); await ed.click('[data-action=leave-go]'); await isAt('#/island/1', 'island', 'Thoát: về đúng màn trước bài');
    check(await J(`!!N3Store.bundle.session && !N3Store.bundle.session.done`), 'Thoát bài vẫn lưu để làm tiếp');
    await go(1); await isAt('#/quiz', 'quiz', 'Forward vào lại bài đang làm dở');
    await J(`N3App._.autoWinQuiz()`); await isAt('#/results', 'results', 'Xong bài: màn Kết quả');
    // Vừa đủ cấp thì bật popup "Mở khóa tính năng mới": Back đóng popup trước
    if (await dlgOpen('gateDialog')) { await go(-1); check(!(await dlgOpen('gateDialog')) && (await at()).page === 'results', 'Back đóng popup mở khoá, vẫn ở Kết quả', await at()); }
    await go(-1); await isAt('#/island/1', 'island', 'Back từ Kết quả về đảo, không quay lại bài đã nộp');
    await go(1); await reload(); await isAt('#/practice', 'practice', 'Tải lại ở Kết quả → về Luyện tập');

    // 5) Màn phụ của Lộ trình, Kanji, Flashcard
    await nav('path', null); await J(`N3PathPage.openStage(N3PathPage._path()[1][0].id)`); await sleep(150);
    const stage = await J(`'#/path/stage/' + N3PathPage._path()[1][0].id`);
    await isAt(stage, 'path', 'Chặng có địa chỉ riêng');
    await ed.click('[data-action=path-words]'); await sleep(200);
    check((await at()).hash.startsWith('#/path/words/'), 'Học từ có địa chỉ riêng', await at());
    await reload(); check((await at()).hash.startsWith('#/path/words/') && await J(`!!document.querySelector('.path-words')`), 'Tải lại vẫn ở màn Học từ', await at());
    await J(`N3App.handlers['path-wdone']()`); await isAt(stage, 'path', 'Học xong về màn chặng');
    await go(-1); await isAt('#/path', 'path', 'Back từ chặng về Lộ trình (không lặp lại màn Học từ)');
    check(await J(`!document.querySelector('.path-stage')`), 'Hiện đúng bản đồ Lộ trình');
    await go(1); await isAt(stage, 'path', 'Forward vào lại chặng');
    await nav('kanji', null); await ed.click('[data-action=kt-play][data-kind=match]'); await isAt('#/kanji/match', 'kanji', 'Mini game Ghép đôi có địa chỉ riêng');
    await go(-1); await isAt('#/kanji', 'kanji', 'Back từ mini game về Luyện Kanji');
    await nav('flash');
    await J(`(() => { const id = N3Albums.create(N3Store.bundle.albums, 'Thử'); N3Albums.setWord(N3Store.bundle.albums, id, [...N3App.db.vocab.keys()][0], true); N3Store.changed(); N3App.render(); window.__al = id; })()`);
    await J(`document.querySelector('[data-action=album-pick][data-id="' + __al + '"]').click()`); await sleep(100);
    await ed.click('[data-action=album-setup]'); await sleep(200);
    check((await at()).hash.startsWith('#/flash/setup'), 'Màn chọn từ của album có địa chỉ riêng', await at());
    await go(-1); await isAt('#/flash', 'flash', 'Back từ màn chọn từ về Flashcard');
    check(await J(`!document.getElementById('albumQuery')`), 'Màn chọn từ đã đóng');

    // 6) Cổng bắt buộc không lách được bằng Back
    await nav('practice'); await nav('stats');
    await J(`N3Onboard.showWizard()`); await sleep(250); await go(-1);
    check(await dlgOpen('gateDialog') && (await at()).page === 'stats' && (await at()).hash === '#/stats', 'Cổng thiết lập: Back không đóng và không đổi màn', await at());

    // 7) Đấu Boss (Admin Sandbox, ?admin=1)
    await ed.send('Page.navigate', { url: BASE + '?admin=1' }); await sleep(600); await ed.ready('N3Store.adminMode'); await sleep(700);
    await J(`document.querySelectorAll('dialog[open]').forEach(d => d.close())`); await sleep(300);
    await J(`N3AdminUI.flags.bossAlwaysOpen = true`);
    await nav('practice'); await nav('boss'); await isAt('#/boss', 'boss', 'Đấu Boss có địa chỉ #/boss');
    check((await at()).url.includes('?admin=1#/boss'), 'Giữ nguyên tham số ?admin=1', await at());
    await J(`N3BossPage.startBattle()`); await sleep(400); await go(-1);
    check(await J(`!!document.querySelector('[data-action=boss-leave-stay]') && !!N3BossPage._state().battle`), 'Back khi đang đánh Boss → hỏi "Rời trận?"');
    await isAt('#/boss', 'boss', 'Trong lúc hỏi vẫn ở trận và đúng địa chỉ');
    await ed.click('[data-action=boss-leave-stay]'); await sleep(150);
    check(await J(`!!N3BossPage._state().battle && !N3BossPage._state().leaveTarget`), 'Ở lại: trận tiếp tục');
    await go(-1); await ed.click('[data-action=boss-leave-go]');
    for (let i = 0; i < 60 && (await at()).page !== 'practice'; i++) await sleep(150);
    await isAt('#/practice', 'practice', 'Rời trận: về đúng màn trước');
    await nav('settings');
    await J(`window.__cu = 1; N3Store.setAdminMode(false)`); await sleep(900); await ed.ready();
    check(await J(`window.__cu === undefined && !N3Store.adminMode`), 'Tắt Admin vẫn tải lại trang như trước', await at());
    // Web thật không có ?admin trên địa chỉ: bật / tắt Admin phải tải lại dù địa chỉ chỉ khác phần #
    await setup(); await nav('stats');
    await J(`localStorage.setItem('n3mondai-admin-on', '1'); window.__cu = 1; N3Store.setAdminMode(false)`); await sleep(900); await ed.ready();
    check(await J(`window.__cu === undefined`), 'Địa chỉ không có ?admin: tắt Admin vẫn tải lại trang');

    const errs = ed.logs.filter(l => !/img\/(skills|crew-s2)\//.test(l));
    check(!errs.length, 'Không có lỗi console / exception', errs.slice(0, 4));
  } finally { await Promise.race([ed.send('Browser.close'), sleep(1500)]); ed.close(); }   // proc.kill() không tắt hẳn Edge
  console.log(failures.length ? `\n${failures.length} mục FAIL` : '\nTất cả đạt');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
