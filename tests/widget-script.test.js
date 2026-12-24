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
  const ph = { net: {}, tick: ms => { clock += ms; } };
  let texts, actions, plain;
  const node = kind => {
    const own = { kind };
    return new Proxy(own, {
      get(t, k) {
        if (k === 'addText') return s => { texts.push(String(s)); return node('text'); };
        if (k === 'addStack') return () => node('stack');
        if (k === 'addImage') return () => node('image');
        if (k === 'setAction') return (label, o) => { actions.push(o.id); };
        if (k === 'addButton') return (label, o) => { plain.push(o.id); };
        if (k === 'then') return undefined;
        if (k in t) return t[k];
        return () => undefined;
      },
      set(t, k, v) { t[k] = v; return true; }
    });
  };
  const Color = function () {}; Color.dynamic = () => ({}); Color.clear = () => ({});
  const Font = new Proxy({}, { get: () => () => ({}) });
  const FM = {
    cacheDirectory: () => 'c', joinPath: (a, b) => a + '/' + b, fileExists: p => p in files, createDirectory: p => { files[p] = 1; },
    readString: p => files[p], writeString: (p, s) => { files[p] = s; }, readImage: () => null, write() {}
  };
  class Req {
    constructor(u) { this.u = u; }
    async loadJSON() { const k = Object.keys(ph.net).find(x => this.u.includes(x)); if (!k) throw new Error('mất mạng'); return ph.net[k]; }
    async load() { return null; }
  }
  ph.run = async (code, action, param) => {
    texts = []; actions = []; plain = [];
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('script không chạy xong')), 2000);
      new Function('config', 'args', 'Script', 'FileManager', 'Color', 'Font', 'Size', 'ListWidget', 'LinearGradient', 'Request', 'Image', 'Alert', 'Date', code)(
        { runsInWidget: true }, { widgetParameter: param || '', widgetAction: action ? { id: action } : null },
        { setWidget() {}, complete() { clearTimeout(timer); resolve(); } }, { local: () => FM }, Color, Font, function () {},
        function () { return node('widget'); }, function () { return node('grad'); }, Req, { fromData: () => null }, function () {}, FakeDate);
    });
    return { texts, actions, plain };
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

test('"Từ hôm nay" đổi theo ngày, kể cả sau khi bấm Từ khác', async () => {
  const ph = phone(); ph.net = online(base);
  const d1 = wordOf(await ph.run(code)); assert.equal(wordOf(await ph.run(code)), d1);
  const other = wordOf(await ph.run(code, 'word_next')); assert.notEqual(other, d1);
  ph.tick(DAY); const d2 = wordOf(await ph.run(code)); assert.notEqual(d2, d1);
  ph.tick(DAY); assert.notEqual(wordOf(await ph.run(code)), d2);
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
  const deck = r => r.texts.find(t => t.includes('📚'));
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
