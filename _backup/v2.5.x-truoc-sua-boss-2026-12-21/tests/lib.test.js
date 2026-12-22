'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../public/js/lib/util.js');
const R = require('../public/js/lib/romaji.js');
const SRS = require('../public/js/lib/srs.js');
const Q = require('../public/js/lib/quiz.js');

test('esc thoát ký tự HTML', () => {
  assert.equal(U.esc('<b>"a"&\'b\'</b>'), '&lt;b&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/b&gt;');
  assert.equal(U.esc(null), '');
});

test('fold bỏ dấu tiếng Việt để tìm kiếm', () => {
  assert.equal(U.fold('Vị trí, Đường'), 'vitriduong');
  assert.equal(U.fold('ＶＩ'), 'ｖｉ'.normalize('NFC').toLowerCase());
});

test('streak đếm ngày liên tiếp (hôm nay chưa học vẫn giữ chuỗi tới hôm qua)', () => {
  const now = new Date(2026, 10, 20, 10).getTime();
  const d = k => U.dayKey(U.addDays(now, -k));
  assert.equal(U.streak([d(0), d(1), d(2)], now), 3);
  assert.equal(U.streak([d(1), d(2)], now), 2);
  assert.equal(U.streak([d(2)], now), 0);
  assert.deepEqual(U.lastDays(3, now), [d(2), d(1), d(0)]);
});

test('debounce gom nhiều lần gọi, flush chạy ngay', async () => {
  let n = 0;
  const f = U.debounce(() => n++, 20);
  f(); f(); f();
  assert.equal(f.pending(), true);
  await new Promise(r => setTimeout(r, 40));
  assert.equal(n, 1);
  f(); f.flush();
  assert.equal(n, 2);
  assert.equal(f.pending(), false);
});

test('toRomaji (Hepburn)', () => {
  assert.equal(R.toRomaji('いち'), 'ichi');
  assert.equal(R.toRomaji('きたな(い)'), 'kitanai');
  assert.equal(R.toRomaji('しゅっちょう'), 'shutchou');
  assert.equal(R.toRomaji('きんえん'), "kin'en");
  assert.equal(R.toRomaji('スケジュール'), 'sukejuuru');
});

test('SRS: nhớ → 1, 3 ngày…; quên → 10 phút, ease giảm; huy hiệu theo khoảng cách', () => {
  const day0 = new Date(2026, 10, 20, 9).getTime();
  let c = SRS.review(SRS.newCard(), true, day0);
  assert.equal(c.i, 1);
  assert.equal(SRS.badge(c), 1);
  c = SRS.review(c, true, U.addDays(day0, 1));
  assert.equal(c.i, 3);
  assert.equal(SRS.badge(c), 2);
  const sameDay = SRS.review(c, true, U.addDays(day0, 1) + 1000);
  assert.equal(sameDay.i, 3, 'không tăng 2 lần trong một ngày');
  const lapse = SRS.review(c, false, U.addDays(day0, 4));
  assert.equal(lapse.i, 0);
  assert.equal(lapse.d, U.addDays(day0, 4) + SRS.RELEARN_MS);
  assert.ok(lapse.e < c.e);
  assert.equal(SRS.badge(SRS.newCard()), 0);
});

test('SRS.dueIds và mergeCards (đối xứng, idempotent)', () => {
  const now = 1000;
  const cards = { a: { d: 500, t: 1 }, b: { d: 2000, t: 1 }, c: { d: 100, t: 1 } };
  assert.deepEqual(SRS.dueIds(cards, now), ['c', 'a']);
  const x = { a: { d: 1, t: 5 }, b: { d: 2, t: 1 } }, y = { a: { d: 9, t: 3 }, c: { d: 3, t: 2 } };
  const xy = SRS.mergeCards(x, y), yx = SRS.mergeCards(y, x);
  assert.deepEqual(xy, yx);
  assert.deepEqual(SRS.mergeCards(xy, y), xy);
  assert.equal(xy.a.t, 5);
});

test('Quiz: chấm điểm, sao, điểm trung bình đảo', () => {
  const qs = [{ answer: 1 }, { answer: 2 }, { answer: 3 }, { answer: 4 }];
  assert.equal(Q.isCorrect(qs[1], 2), true);
  assert.equal(Q.isCorrect(qs[1], '3'), false);
  const s = Q.score(qs, [{ correct: true }, { correct: false }, { correct: true }, undefined]);
  assert.deepEqual(s, { total: 4, answered: 3, correct: 2, pct: 50 });
  assert.deepEqual([59, 60, 80, 99, 100].map(Q.starsFor), [0, 1, 2, 2, 3]);
  assert.equal(Q.averageBest(['a', 'b', 'c', 'd'], { a: 100, b: 80 }), 45);
  assert.equal(Q.averageBest([], {}), 0);
});

test('Quiz: đề thi thử đúng cấu trúc đề thật 8/6/11/5/5', () => {
  const pools = {};
  for (let m = 1; m <= 5; m++) pools[m] = Array.from({ length: 40 }, (_, i) => ({ id: `m${m}-${i}`, mondai: m }));
  const mock = Q.buildMock(pools);
  assert.equal(mock.length, 35);
  assert.deepEqual([1, 2, 3, 4, 5].map(m => mock.filter(q => q.mondai === m).length), [8, 6, 11, 5, 5]);
  assert.deepEqual(mock.map(q => q.mondai), [...mock.map(q => q.mondai)].sort());
  assert.equal(new Set(mock.map(q => q.id)).size, 35);
  assert.throws(() => Q.buildMock({ 1: [], 2: [], 3: [], 4: [], 5: [] }));
});

test('Quiz: tô từ khoá Mondai 5 kể cả khi đã chia', () => {
  assert.deepEqual(Q.splitHighlight('つくえを窓から離して置いて', '離す', true), ['つくえを窓から', '離', 'して置いて']);
  assert.deepEqual(Q.splitHighlight('知らない人に話しかけられた。', '話しかける', true), ['知らない人に', '話しかけ', 'られた。']);
  assert.deepEqual(Q.splitHighlight('その姉妹の声はそっくりです。', 'そっくり', true), ['その姉妹の声は', 'そっくり', 'です。']);
  assert.equal(Q.splitHighlight('まったく関係ない', 'あきらか', true), null);
  assert.deepEqual(Q.splitHighlight('彼の作業服は汚くなった', '汚く'), ['彼の作業服は', '汚く', 'なった']);
});

test('Quiz: từ nên hiện nét viết', () => {
  assert.equal(Q.strokeWord({ mondai: 1, target: '汚く', choices: ['a', 'b', 'c', 'd'], answer: 1 }, { kanji: '汚い' }), '汚い');
  assert.equal(Q.strokeWord({ mondai: 2, target: 'こまった', choices: ['因った', '困った', 'x', 'y'], answer: 2 }, null), '困った');
  assert.equal(Q.strokeWord({ mondai: 3, prompt: '…', choices: ['うそ', 'そっと', 'x', 'y'], answer: 2 }, null), '');
});

test('Voice: tự chọn giọng nữ tiếng Nhật, tôn trọng giọng người dùng chọn', () => {
  const V = require('../public/js/lib/voice.js');
  const voices = [
    { name: 'Microsoft Ichiro', lang: 'ja-JP', voiceURI: 'ichiro' },
    { name: 'Microsoft Ayumi', lang: 'ja-JP', voiceURI: 'ayumi' },
    { name: 'Microsoft Nanami Online (Natural)', lang: 'ja-JP', voiceURI: 'nanami' },
    { name: 'Google US English', lang: 'en-US', voiceURI: 'en' }
  ];
  assert.equal(V.auto(voices).voiceURI, 'nanami');
  assert.equal(V.pick(voices, 'ichiro').voiceURI, 'ichiro');
  assert.equal(V.pick(voices, 'khong-co').voiceURI, 'nanami');
  assert.equal(V.auto([{ name: 'Otoya', lang: 'ja-JP' }, { name: 'Kyoko', lang: 'ja_JP' }]).name, 'Kyoko');
  assert.equal(V.auto([{ name: 'Google US English', lang: 'en-US' }]), null);
});
