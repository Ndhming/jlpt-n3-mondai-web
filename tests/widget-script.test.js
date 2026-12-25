'use strict';
/** Chạy thật script Scriptable sinh ra trong môi trường giả lập (nút, đổi ngày, đổi album, mất mạng). */
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../public/js/lib/util.js');
const P = require('../public/js/lib/progress.js');
const W = require('../public/js/lib/widget.js');

const DAY = 86400000;
function phone() {
  let clock = new Date(2026, 11, 24, 9).getTime();
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  const files = {};
  const ph = { net: {}, files, asked: [], tick: ms => { clock += ms; } };
  let texts, actions, plain, urls, drawn, colors, nodes;
  const node = (kind, parent) => {
    const own = { kind, parent };
    nodes.push(own);
    return new Proxy(own, {
      get(t, k) {
        if (k === 'addText') return s => { texts.push(String(s)); const n = node('text', own); nodes[nodes.length - 1].label = String(s); return n; };
        if (k === 'addStack') return () => node('stack', own);
        if (k === 'addImage') return () => node('image', own);
        if (k === 'addSpacer') return n => { nodes.push({ kind: 'spacer', parent: own, label: 'khoảng trống ' + (n || 'co giãn') }); };
        if (k === 'setAction') return (label, o) => { actions.push(o.id); own.act = o.id; };
        if (k === 'addButton') return (label, o) => { plain.push(o.id); };
        if (k === 'then') return undefined;
        if (k in t) return t[k];
        return () => undefined;
      },
      set(t, k, v) { t[k] = v; if (k === 'url') { urls.push(v); own.act = v; } if (/olor$/.test(k)) colors.push([k, v]); return true; }
    });
  };
  const Color = function (hex, alpha) { this.hex = hex; this.alpha = alpha; }; Color.dynamic = (light, dark) => ({ light, dark }); Color.clear = () => ({});
  const Font = new Proxy({}, { get: () => () => ({}) });
  const FM = {
    cacheDirectory: () => ph.proc || 'c', documentsDirectory: () => 'docs', joinPath: (a, b) => a + '/' + b, fileExists: p => p in files, createDirectory: p => { files[p] = 1; },
    readString: p => files[p], writeString: (p, s) => { files[p] = s; }, readImage: () => null, write() {}, isFileStoredIniCloud: () => true
  };
  class Req {
    constructor(u) { this.u = u; }
    async loadJSON() { const k = Object.keys(ph.net).find(x => this.u.includes(x)); if (!k) throw new Error('mất mạng'); return ph.net[k]; }
    async load() { return null; }
  }
  class Draw {
    constructor() { drawn++; }
    setFillColor() {} fillRect() {} addPath() {} fillPath() {} setStrokeColor() {} setLineWidth() {} strokePath() {}
    set opaque(v) { Draw.opaque = v; } getImage() { return {}; }
  }
  class FakePath { move() {} addLine() {} addCurve() {} closeSubpath() {} }
  // Alert giả: `answers` là danh sách { pick, fields } trả lời lần lượt từng hộp thoại
  const alertClass = answers => class {
    constructor() { this.actions = []; this.defaults = []; }
    addAction(t) { this.actions.push(t); } addDestructiveAction(t) { this.actions.push(t); } addCancelAction() {}
    addTextField(p, t) { this.defaults.push(t || ''); }
    async presentAlert() { ph.asked.push(this); this.a = answers.shift() || { pick: -1 }; return typeof this.a.pick === 'string' ? this.actions.findIndex(x => x.includes(this.a.pick)) : this.a.pick; }
    presentSheet() { return this.presentAlert(); }
    textFieldValue(i) { return (this.a.fields || this.defaults)[i] || ''; }
  };
  ph.run = async (code, action, param, app) => {
    texts = []; actions = []; plain = []; urls = []; nodes = []; drawn = 0; colors = []; ph.asked = [];
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('script không chạy xong')), 2000);
      new Function('config', 'args', 'Script', 'FileManager', 'Color', 'Font', 'Size', 'ListWidget', 'LinearGradient', 'Request', 'Image', 'Alert', 'Date', 'DrawContext', 'Path', 'Point', 'Rect', 'URLScheme', 'Device', 'module', code)(
        { runsInWidget: !app && ph.proc !== 'c-nut' }, { widgetParameter: param || '', widgetAction: action ? { id: action } : null, queryParameters: (app && app.query) || {} },
        { setWidget() {}, complete() { clearTimeout(timer); resolve(); } }, { local: () => FM, iCloud: () => { if (!ph.icloud) throw new Error('iCloud tắt'); return FM; } }, Color, Font, function () {},
        function () { return node('widget'); }, function () { return node('grad'); }, Req, { fromData: () => null }, alertClass((app && app.answers) || []), FakeDate,
        Draw, FakePath, function () {}, function () {}, { forRunningScript: () => 'scriptable:///run/HaiTrinh' }, { screenSize: () => ({ width: 390, height: 844 }) }, { filename: 'docs/Hải Trình N3.js' });
    });
    return { nodes, texts, actions, plain, urls, drawn, colors, opaque: Draw.opaque };
  };
  return ph;
}

const words = [...'一二三四五六七'].map((k, i) => ({ id: 'w' + i, k, r: 'r' + i, hv: '', m: 'nghĩa' + i, ex: '', exVi: '' }));
const q = i => ({ id: 'q' + i, md: 1, p: 'câu' + i, t: '', ch: ['a', 'b', 'c', 'd'], ans: 1, w: 0, m: 'm' });
const base = { v: 1, crew: 'zoro', cheer: 'x', streak: 12, flameTier: 3, lastDay: '2026-12-24', wordPool: words, quizPool: [q(0), q(1), q(2)], defaultAlbum: 'a_1', decks: [{ id: 'a_1', name: 'Album A', cards: words }, { id: 'a_2', name: 'Album B', cards: words }] };
const doc = s => ({ fields: { payload: { stringValue: JSON.stringify(s) } } });
const pub = { 'mondai1.json': { sets: [{ questions: [{ id: 'x', prompt: '公開', choices: ['a', 'b', 'c', 'd'], answer: 1 }] }] }, 'mondai3.json': { vocab: [{ id: 'p', kanji: '公開語', reading: 'r', meaning: 'công khai' }] } };
const token = 'w_' + 'a'.repeat(32);
const code = W.generateScriptableCode({ token, defaultAlbum: 'a_1' });
const wordOf = r => r.texts.find(t => /^[一二三四五六七]$/.test(t));
const online = s => ({ widget_snapshots: doc(s), ...pub });

test('nút dùng setAction trên khung tự vẽ, không dùng nút mặc định của iOS (ảnh iPhone 12: chữ tab bị bẻ dọc)', async () => {
  const ph = phone(); ph.net = online(base);
  for (const tab of ['vocab', 'quiz', 'flash']) {
    const r = await ph.run(code, 'tab_' + tab);
    assert.deepEqual(r.plain, []);
    for (const id of ['tab_vocab', 'tab_quiz', 'tab_flash']) assert.ok(r.actions.includes(id), tab + ' thiếu ' + id);
    for (const t of ['Từ vựng', 'Câu hỏi', 'Flashcard']) assert.ok(r.texts.includes(t));
  }
});

// Trên iPhone, lượt chạy do bấm nút và lượt vẽ lại widget có thể ở hai tiến trình khác nhau.
// Tài liệu Scriptable: cacheDirectory() không dùng chung giữa app và phần mở rộng.
test('bấm nút ở tiến trình khác: lượt vẽ lại sau đó vẫn thấy kết quả (đáp án, lật thẻ, đổi từ)', async () => {
  const ph = phone(); ph.net = online(base);
  const press = async (id, param) => {
    ph.proc = 'c-nut'; await ph.run(code, id, param);
    assert.equal(ph.asked.length, 0, id + ': không được mở hộp thoại');
    ph.proc = 'c'; return ph.run(code, null, param);
  };
  await ph.run(code, null, 'quiz');
  assert.ok((await press('quiz_ans_2', 'quiz')).texts.some(t => t.startsWith('Đáp án')));
  assert.ok((await press('fc_flip', 'flash')).texts.includes('Mặt sau'));
  assert.ok((await press('word_next', 'vocab')).texts.includes('Từ khác'));
  assert.ok((await press('tab_quiz', '')).actions.includes('quiz_ans_1'));
});

// Video iPhone 25/12: chạm vào chỗ không có nút thì iOS mở app Scriptable
test('mọi chỗ trong widget đều nhận chạm, không chỗ nào rơi ra ngoài làm mở app', async () => {
  const withEx = words.map(w => ({ ...w, ex: 'れい', exVi: 'ví dụ' }));
  const acted = n => { const up = []; for (let p = n; p; p = p.parent) if (p.act) up.push(p.act); return up; };
  for (const pool of [words, withEx]) for (const param of ['', 'vocab']) {
    const ph = phone(); ph.net = online({ ...base, wordPool: pool });
    for (const id of [null, 'tab_quiz', 'quiz_ans_2', 'quiz_ans_3', 'tab_flash', 'fc_flip']) {
      const r = await ph.run(code, id, param), at = (param || 'tab ngang') + ' ' + id;
      const leaf = r.nodes.filter(n => n.kind !== 'stack' && n.parent);
      assert.deepEqual(leaf.filter(n => !acted(n).length).map(n => n.label || n.kind), [], at + ': chỗ chưa nhận chạm');
      assert.ok(leaf.every(n => acted(n).length < 2), at + ': nút lồng trong nút');
      assert.deepEqual(r.urls, [], at + ': không nút nào mở app');
    }
  }
});

test('chạm vào chỗ trống: widget giữ nguyên trang, từ và đáp án', async () => {
  const ph = phone(); ph.net = online(base);
  const w = wordOf(await ph.run(code, 'word_next', 'vocab'));
  assert.equal(wordOf(await ph.run(code, 'stay', 'vocab')), w);
  await ph.run(code, 'tab_quiz', 'vocab');
  const a = await ph.run(code, 'quiz_ans_2', 'vocab');
  assert.deepEqual((await ph.run(code, 'stay', 'vocab')).texts, a.texts);
});

test('bấm nút khi dữ liệu đã cũ: dùng ngay bản đã lưu, không chờ mạng', async () => {
  const ph = phone(); ph.net = online(base); await ph.run(code, null, 'flash');
  ph.net = online({ ...base, decks: [{ id: 'a_1', name: 'Album mới', cards: words }] }); ph.tick(3600e3);
  const r = await ph.run(code, 'fc_flip', 'flash');
  assert.ok(r.texts.includes('Mặt sau')); assert.ok(!r.texts.some(t => t.includes('Album mới')));
  assert.ok((await ph.run(code, null, 'flash')).texts.some(t => t.includes('Album mới')));
});

test('▶ cho biết widget đã nhận lần bấm nào chưa', async () => {
  const ph = phone(); ph.net = online(base); await ph.run(code);
  const msg = async () => { await ph.run(code, null, '', { answers: [{ pick: -1 }] }); return ph.asked[0].message; };
  assert.match(await msg(), /chưa nhận lần bấm nút nào/);
  await ph.run(code, 'fc_flip', 'flash');
  assert.match(await msg(), /Lần bấm nút gần nhất: 0?9:00/);
});

test('"Từ hôm nay" đổi theo ngày, kể cả sau khi bấm Từ khác', async () => {
  const ph = phone(); ph.net = online(base);
  const d1 = wordOf(await ph.run(code)); assert.equal(wordOf(await ph.run(code)), d1);
  const other = wordOf(await ph.run(code, 'word_next')); assert.notEqual(other, d1);
  ph.tick(DAY); const d2 = wordOf(await ph.run(code)); assert.notEqual(d2, d1);
  ph.tick(DAY); assert.notEqual(wordOf(await ph.run(code)), d2);
});

test('đổi từ dữ liệu mẫu sang dữ liệu thật trong ngày: chọn lại "Từ hôm nay", không ghi nhầm "Từ khác"', async () => {
  const ph = phone(); ph.net = pub;
  assert.ok((await ph.run(code)).texts.some(t => /Dữ liệu mẫu/.test(t)));
  ph.net = online(base);
  const r = await ph.run(code);
  assert.ok(wordOf(r)); assert.ok(r.texts.includes('Từ hôm nay'), r.texts.join('|'));
  assert.ok((await ph.run(code, 'word_next')).texts.includes('Từ khác'));
});

test('sang ngày mới: câu hỏi hôm trước không còn hiện sẵn đáp án', async () => {
  const ph = phone(); ph.net = online(base);
  await ph.run(code, 'tab_quiz');
  assert.ok((await ph.run(code, 'quiz_ans_2')).texts.some(t => t.startsWith('Đáp án')));
  ph.tick(DAY);
  assert.ok(!(await ph.run(code)).texts.some(t => /^Đáp án|^Chuẩn/.test(t)));
});

test('đổi album mặc định trên web có tác dụng với script cũ; bấm đổi album trên widget vẫn giữ', async () => {
  const ph = phone(); ph.net = online(base);
  const deck = r => r.texts.find(t => /^(Album|Bộ|Thẻ của tôi).* \d+\/\d+$/.test(t));
  assert.match(deck(await ph.run(code, 'tab_flash')), /Album A/);
  assert.match(deck(await ph.run(code, 'fc_deck')), /Album B/);
  assert.match(deck(await ph.run(code)), /Album B/);
  await ph.run(code, 'fc_deck');
  ph.net = online({ ...base, defaultAlbum: 'a_2' }); ph.tick(3600e3);
  assert.match(deck(await ph.run(code)), /Album B/);
});

test('bỏ học từ 2 ngày: chuỗi trên widget về 0', async () => {
  const ph = phone(); ph.net = online(base);
  assert.ok((await ph.run(code)).texts.includes('12 ngày'));
  ph.tick(DAY); assert.ok((await ph.run(code)).texts.includes('12 ngày'));
  ph.tick(DAY); assert.ok((await ph.run(code)).texts.includes('0 ngày'));
});

test('Firestore lỗi: giữ dữ liệu cá nhân đã lưu; chưa từng đồng bộ thì báo rõ là dữ liệu mẫu', async () => {
  const ph = phone(); ph.net = online(base); await ph.run(code);
  ph.net = pub; ph.tick(3600e3);
  const r = await ph.run(code); assert.ok(r.texts.includes('12 ngày')); assert.ok(wordOf(r));
  const fresh = phone(); fresh.net = pub;
  assert.ok((await fresh.run(code)).texts.some(t => /Dữ liệu mẫu/.test(t)));
  fresh.net = online(base); // vừa đồng bộ xong: không phải chờ hết 15 phút
  assert.ok((await fresh.run(code)).texts.includes('12 ngày'));
});

test('buildSnapshot có ngày học cuối để widget tự tính chuỗi', () => {
  const b = P.empty(); const now = new Date(2026, 11, 24, 10).getTime();
  P.addDaily(b, 'd', U.dayKey(now - DAY), 'a', 3);
  assert.equal(W.buildSnapshot(b, null, { now }).lastDay, '2026-12-23');
});

// --- Bản ghép 24/12/2026: tab của phương án A, trang đầu manga của phương án C ---
const flashDeck = r => r.texts.find(t => / \d+\/\d+$/.test(t));

test('trang từ vựng: có nền sóng, có đủ từ, cách đọc, nghĩa và ví dụ; bấm được từ trước / từ sau', async () => {
  const w3 = words.map(w => ({ ...w, hv: 'HV' + w.id, ex: 'ex' + w.id, exVi: 'vi' + w.id }));
  const ph = phone(); ph.net = online({ ...base, wordPool: w3 });
  const r = await ph.run(code);
  const w = w3.find(x => x.k === wordOf(r));
  assert.ok(r.drawn >= 1, 'chưa vẽ nền sóng');
  for (const t of [w.r, w.hv, w.m, w.ex, w.exVi, 'Từ hôm nay']) assert.ok(r.texts.includes(t), 'thiếu ' + t);
  const next = await ph.run(code, 'word_next');
  assert.notEqual(wordOf(next), w.k); assert.ok(!next.texts.includes('Từ hôm nay'));
  const back = await ph.run(code, 'word_prev');
  assert.equal(wordOf(back), w.k); assert.ok(back.texts.includes('Từ hôm nay'));
  for (let i = 0; i < 8; i++) assert.ok(wordOf(await ph.run(code, 'word_prev')), 'lùi quá đầu danh sách vẫn phải có từ');
});

test('câu hỏi: đổi câu là ngẫu nhiên, không lặp ngay câu vừa xem, và gặp đủ cả câu sai lẫn câu đúng', async () => {
  const pool = Array.from({ length: 12 }, (_, i) => ({ ...q(i), ok: i > 3, g: i < 4 ? 'w' : i < 8 ? 'o' : 'r' }));
  const ph = phone(); ph.net = online({ ...base, quizPool: pool });
  const qOf = r => r.texts.find(t => /^câu\d/.test(t));
  let last = qOf(await ph.run(code, 'tab_quiz')); const seen = [last]; let inOrder = 0;
  for (let i = 0; i < 80; i++) {
    const now = qOf(await ph.run(code, 'quiz_next'));
    assert.notEqual(now, last);
    if (Number(now.slice(3)) === (Number(last.slice(3)) + 1) % 12) inOrder++;
    seen.push(now); last = now;
  }
  assert.ok(inOrder < 40, 'câu đang đi theo thứ tự');
  const n = seen.map(s => Number(s.slice(3)));
  assert.ok(n.some(x => x < 4) && n.some(x => x > 3 && x < 8) && n.some(x => x > 7));
  assert.ok(n.filter(x => x < 4).length > 20, 'câu vừa sai phải gặp nhiều hơn');
});

test('câu hỏi: chọn rồi thì không đổi đáp án được nữa; hiện bản dịch', async () => {
  const ph = phone(); ph.net = online({ ...base, quizPool: [{ ...q(0), vi: 'bản dịch' }] });
  assert.ok(!(await ph.run(code, 'tab_quiz')).texts.includes('bản dịch'));
  const r = await ph.run(code, 'quiz_ans_2');
  assert.ok(r.texts.some(t => t.startsWith('Đáp án'))); assert.ok(r.texts.includes('bản dịch'));
  assert.ok((await ph.run(code, 'quiz_ans_1')).texts.some(t => t.startsWith('Đáp án')));
  assert.equal((await ph.run(code, 'quiz_next')).texts.some(t => t.startsWith('Đáp án')), false, 'chỉ có 1 câu vẫn phải làm lại được');
});

test('flashcard: chạm cả thẻ để lật, hai mặt có nền sóng, thẻ tiếp quay về mặt trước', async () => {
  const ph = phone(); ph.net = online(base);
  const front = await ph.run(code, 'tab_flash');
  assert.ok(front.actions.includes('fc_flip') && front.texts.includes('Chạm để lật')); assert.ok(front.drawn >= 1);
  const back = await ph.run(code, 'fc_flip');
  assert.ok(back.texts.includes('nghĩa0') && back.drawn >= 1);
  assert.ok((await ph.run(code, 'fc_next')).texts.includes('Chạm để lật'));
});

test('kiểu vuốt dọc (Parameter vocab / quiz / flash): chạm thanh dọc đổi trang tại chỗ, để lâu thì về trang của mình', async () => {
  const ph = phone(); ph.net = online(base);
  const need = { vocab: ['word_prev', 'word_next'], quiz: ['quiz_ans_1', 'quiz_ans_4', 'quiz_next'], flash: ['fc_flip', 'fc_next', 'fc_deck'] };
  for (const [tab, ids] of Object.entries(need)) {
    const r = await ph.run(code, null, tab);
    assert.deepEqual(r.actions.filter(a => a.startsWith('tab_')), ['tab_vocab', 'tab_quiz', 'tab_flash'], tab + ': thanh dọc phải bấm được');
    for (const t of ['Từ vựng', 'Câu hỏi', 'Thẻ']) assert.ok(r.texts.includes(t), tab + ' thiếu mục ' + t);
    for (const id of ids) assert.ok(r.actions.includes(id), tab + ' thiếu nút ' + id);
  }
  const isQuiz = r => r.actions.includes('quiz_ans_1') || r.texts.some(t => /^Đáp án|^Chuẩn/.test(t));
  assert.ok(isQuiz(await ph.run(code, 'tab_quiz', 'vocab')));
  ph.tick(6 * 60e3); assert.ok(isQuiz(await ph.run(code, 'quiz_ans_2', 'vocab')));
  ph.tick(6 * 60e3); assert.ok(isQuiz(await ph.run(code, null, 'vocab')), 'đang dùng thì giữ trang');
  ph.tick(11 * 60e3); assert.ok(wordOf(await ph.run(code, null, 'vocab')), 'để lâu phải về trang Từ vựng');
  // 3 widget trong ngăn xếp độc lập: lật thẻ ở widget này không đổi widget kia
  assert.ok((await ph.run(code, 'fc_flip', 'flash')).texts.includes('Mặt sau'));
  assert.ok(wordOf(await ph.run(code, null, 'vocab')));
  // kiểu tab ngang vẫn còn
  assert.ok((await ph.run(code)).actions.includes('tab_quiz'));
});

test('▶ → Tạo 3 widget vuốt dọc: sinh 3 script riêng, mỗi script tự biết trang, không cần gõ Parameter', async () => {
  for (const icloud of [true, false]) {
    const ph = phone(); ph.net = online(base); ph.icloud = icloud; ph.files['docs/Hải Trình N3.js'] = code;
    await ph.run(code, null, '', { answers: [{ pick: 'Tạo 3 widget' }] });
    const made = Object.keys(ph.files).filter(k => /^docs\/Hải Trình \d .*\.js$/.test(k)).sort();
    assert.deepEqual(made, ['docs/Hải Trình 1 Từ vựng.js', 'docs/Hải Trình 2 Câu hỏi.js', 'docs/Hải Trình 3 Thẻ.js']);
    const want = ['word_next', 'quiz_ans_1', 'fc_flip'];
    for (let i = 0; i < 3; i++) {
      const src = ph.files[made[i]]; assert.ok(src.includes(token));
      const r = await ph.run(src);
      assert.ok(r.actions.includes(want[i]), made[i]); assert.ok(r.texts.includes('Thẻ'), made[i] + ' phải là kiểu dọc');
    }
    assert.ok((await ph.run(ph.files['docs/Hải Trình N3.js'])).actions.includes('tab_quiz'), 'script gốc giữ nguyên');
    // chạy lại từ một script con vẫn tạo đúng cả 3
    await ph.run(ph.files[made[1]], null, '', { answers: [{ pick: 'Tạo 3 widget' }] });
    assert.ok((await ph.run(ph.files[made[0]])).actions.includes('word_next'));
  }
});

test('▶ → Tạo 3 widget: không đọc được file thì báo cách làm tay, không im lặng', async () => {
  const ph = phone(); ph.net = online(base);
  await ph.run(code, null, '', { answers: [{ pick: 'Tạo 3 widget' }] });
  assert.match(ph.asked[ph.asked.length - 1].message, /vocab/);
});

test('bấm ▶ trong Scriptable: xem thử được cả kiểu vuốt dọc lẫn kiểu chạm tab', async () => {
  const ph = phone(); ph.net = online(base);
  for (const [pick, want] of [['Vuốt dọc: Từ vựng', 'word_next'], ['Vuốt dọc: Câu hỏi', 'quiz_ans_1'], ['Vuốt dọc: Thẻ', 'fc_flip']]) {
    const r = await ph.run(code, null, '', { answers: [{ pick }] });
    assert.ok(r.actions.includes(want), pick); assert.ok(r.texts.includes('Thẻ'), pick + ' phải có thanh dọc');
  }
  assert.ok((await ph.run(code, null, '', { answers: [{ pick: 'Chạm tab' }] })).actions.includes('tab_quiz'));
});

test('danh sách từ đổi sau khi đồng bộ: từ đang xem không còn thì về "Từ hôm nay"', async () => {
  const ph = phone(); ph.net = online(base);
  await ph.run(code);
  const seen = wordOf(await ph.run(code, 'word_next'));
  const left = words.filter(w => w.k !== seen);
  ph.net = online({ ...base, wordPool: left }); ph.tick(3600e3);
  assert.ok((await ph.run(code)).texts.includes('Từ hôm nay'));
  // cả từ hôm nay lẫn từ đang xem đều do danh sách cũ để lại
  const p2 = phone(); p2.net = online(base);
  const home = wordOf(await p2.run(code)); await p2.run(code, 'word_next');
  p2.net = online({ ...base, wordPool: words.filter(w => w.k !== home) }); p2.tick(3600e3);
  assert.ok((await p2.run(code)).texts.includes('Từ hôm nay'));
});

test('màu tự đổi theo máy sáng / tối: khung nào cũng có màu tối riêng, nền sóng trong suốt', async () => {
  const ph = phone(); ph.net = online(base);
  for (const p of ['', 'vocab', 'quiz', 'flash']) {
    const r = await ph.run(code, null, p);
    const bad = r.colors.filter(([, v]) => v && v.hex && !v.dark);
    assert.deepEqual(bad.map(([k, v]) => k + ' ' + v.hex), [], 'màu cố định ở ' + (p || 'tab ngang'));
    if (r.drawn) assert.equal(r.opaque, false, 'ảnh sóng phải trong suốt để lộ màu nền sáng / tối');
  }
});

// Giang bỏ tính năng tạo thẻ trên widget 25/12/2026, giữ chọn album
const oldCards = { 'docs/haitrinh-n3-the-cua-toi.json': JSON.stringify([{ id: 'my1', k: '例えば', r: 'たとえば', hv: '', m: 'ví dụ', ex: '', exVi: '' }]) };
test('trang thẻ: không còn nút Tạo thẻ hay link mở app, nút chọn album chiếm cả hàng và vẫn đổi được bộ', async () => {
  for (const param of ['', 'flash']) {
    const ph = phone(); ph.net = online(base);
    const r = await ph.run(code, 'tab_flash', param);
    assert.ok(!r.texts.some(t => /Tạo thẻ/.test(t))); assert.deepEqual(r.urls, []);
    const pill = r.nodes.find(n => n.act === 'fc_deck');
    assert.equal(r.nodes.filter(n => n.parent === pill.parent).length, 1, 'hàng trên cùng chỉ còn nút chọn album');
    assert.match(flashDeck(r), /Album A 1\/7/);
    assert.match(flashDeck(await ph.run(code, 'fc_deck', param)), /Album B 1\/7/);
    assert.match(flashDeck(await ph.run(code, 'fc_deck', param)), /Album A 1\/7/);
  }
});

test('menu ▶ không còn tạo thẻ; chưa từng viết thẻ thì không có mục xoá; link new=1 cũ không mở bảng gõ thẻ', async () => {
  const ph = phone(); ph.net = online(base);
  await ph.run(code, null, '', { query: { new: '1' }, answers: [{ pick: -1 }] });
  assert.equal(ph.asked[0].title, 'Hải Trình N3'); assert.equal(ph.asked[0].defaults.length, 0);
  assert.ok(!ph.asked[0].actions.some(t => /Tạo thẻ|Xoá thẻ/.test(t)), String(ph.asked[0].actions));
});

test('thẻ đã viết từ bản trước không bị mất: vẫn là một bộ, xoá được ở menu ▶, hết thẻ thì bộ biến mất', async () => {
  const ph = phone(); Object.assign(ph.files, oldCards); ph.net = online(base);
  await ph.run(code, 'tab_flash'); await ph.run(code, 'fc_deck');
  const r = await ph.run(code, 'fc_deck');
  assert.match(flashDeck(r), /Thẻ của tôi 1\/1/); assert.ok(r.texts.includes('例えば'));
  await ph.run(code, null, '', { answers: [{ pick: 'Xoá thẻ' }, { pick: '例えば' }, { pick: 0 }] });
  assert.doesNotMatch(flashDeck(await ph.run(code)), /Thẻ của tôi/);
});
