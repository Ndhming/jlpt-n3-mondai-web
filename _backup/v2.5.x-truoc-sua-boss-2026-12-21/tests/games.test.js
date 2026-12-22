// Test logic mini game + chọn chữ tự viết (public/js/lib/games.js) và kỷ lục game (progress.recordGame)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const G = require('../public/js/lib/games.js');
const P = require('../public/js/lib/progress.js');

const DATA = path.join(__dirname, '..', 'public', 'data');
const VOCAB = [1, 2, 3, 4, 5].flatMap(m => require(path.join(DATA, `mondai${m}.json`)).vocab.map(v => Object.assign({ mondai: m }, v)));

// Ngẫu nhiên cố định (mulberry32)
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('plainReading bỏ ngoặc, shortMeaning cắt ở dấu phẩy ≤ 24 ký tự', () => {
  assert.equal(G.plainReading('う(け)つ(ける)'), 'うけつける');
  assert.equal(G.plainReading('あず（ける）'), 'あずける');
  assert.equal(G.shortMeaning('vị trí'), 'vị trí');
  assert.equal(G.shortMeaning('tiếp thu, trang bị (kiến thức, kỹ năng), mang trên người'), 'tiếp thu');
  assert.equal(G.shortMeaning('ứng tuyển, đăng ký dự thi'), 'ứng tuyển');
  const long = G.shortMeaning('mộtcụmtừrấtdàikhôngcódấuphẩynàocả');
  assert.ok(long.length <= 24 && long.endsWith('…'));
  for (const v of VOCAB) assert.ok(G.shortMeaning(v.meaning).length <= G.MEANING_MAX, v.meaning);
});

test('pairOf theo loại Mondai', () => {
  const m1 = G.pairOf({ id: 'a', mondai: 1, kanji: '位置', reading: 'いち', meaning: 'vị trí' });
  assert.deepEqual([m1.a.text, m1.b.text, m1.b.ja], ['位置', 'いち', true]);
  const m2 = G.pairOf({ id: 'b', mondai: 2, kanji: '預ける', reading: 'あず(ける)', meaning: 'gửi' });
  assert.deepEqual([m2.a.text, m2.b.text, m2.say], ['あずける', '預ける', 'あずける']);
  const m3 = G.pairOf({ id: 'c', mondai: 3, kanji: '応募', reading: 'おうぼ', meaning: 'ứng tuyển, đăng ký dự thi' });
  assert.deepEqual([m3.a.text, m3.b.text, m3.b.ja], ['応募', 'ứng tuyển', false]);
  const m4 = G.pairOf({ id: 'd', mondai: 4, kanji: 'あらゆる', reading: 'あらゆる', meaning: 'mọi', synonym: { word: 'すべての' } });
  assert.deepEqual([m4.a.text, m4.b.text], ['あらゆる', 'すべての']);
  const m4b = G.pairOf({ id: 'e', mondai: 4, kanji: 'ほぼ', reading: 'ほぼ', meaning: 'gần như' });
  assert.deepEqual([m4b.b.text, m4b.b.ja], ['gần như', false]);
  // Hai mặt trùng nhau (từ toàn kana ở M1) → bỏ
  assert.equal(G.pairOf({ id: 'f', mondai: 1, kanji: 'すっかり', reading: 'すっかり' }), null);
  assert.equal(G.pairOf({ id: 'g', mondai: 3, kanji: '', meaning: 'x' }), null);
});

test('pairsFor: đủ n cặp, không thẻ nào trùng chữ, với dữ liệu thật mọi Mondai', () => {
  for (let m = 1; m <= 5; m++) {
    const words = VOCAB.filter(v => v.mondai === m);
    for (let seed = 1; seed <= 30; seed++) {
      const pairs = G.pairsFor(words, 10, seeded(seed * m));
      assert.equal(pairs.length, 10, `Mondai ${m}`);
      const texts = pairs.flatMap(p => [p.a.text, p.b.text]);
      assert.equal(new Set(texts).size, texts.length, `Mondai ${m} seed ${seed}: thẻ trùng`);
      assert.equal(new Set(pairs.map(p => p.id)).size, pairs.length);
    }
  }
  // Nguồn hỗn hợp (rương flashcard)
  const mixed = G.pairsFor(VOCAB, 6, seeded(7));
  assert.equal(mixed.length, 6);
  // Ưu tiên từ hay sai
  const pref = new Set(VOCAB.filter(v => v.mondai === 3).slice(0, 3).map(v => v.id));
  const picked = G.pairsFor(VOCAB.filter(v => v.mondai === 3), 10, seeded(3), pref);
  assert.deepEqual(new Set(picked.slice(0, 3).map(p => p.id)), pref);
  // Ít từ hơn n → trả hết những gì có
  assert.equal(G.pairsFor(VOCAB.slice(0, 2), 10, seeded(1)).length, 2);
});

function solveMatch(st, mistakesAt) {
  let steps = 0;
  while (!st.done && steps++ < 500) {
    const a = st.left.findIndex(p => p != null);
    if (mistakesAt.has(steps)) {
      const wrongB = st.right.findIndex(p => p != null && p !== st.left[a]);
      if (wrongB >= 0) {
        assert.equal(G.matchPick(st, 'a', a).kind, 'select');
        assert.equal(G.matchPick(st, 'b', wrongB).kind, 'wrong');
        continue;
      }
    }
    const b = st.right.indexOf(st.left[a]);
    assert.ok(b >= 0, 'thẻ phải của cặp phải còn trên bàn');
    // Chọn phải trước, trái sau (thứ tự nào cũng được)
    assert.equal(G.matchPick(st, 'b', b).kind, 'select');
    assert.equal(G.matchPick(st, 'a', a).kind, 'correct');
  }
}

test('Ghép đôi: chơi trọn 10 cặp theo 2 lượt 5 cặp (hết 5 cặp đầu mới ra 5 cặp sau), tim / lỗi / sao', () => {
  const pairs = G.pairsFor(VOCAB.filter(v => v.mondai === 1), 10, seeded(11));
  const st = G.matchCreate(pairs, seeded(12));
  assert.equal(st.left.filter(p => p != null).length, 5);
  assert.deepEqual([...st.left].sort(), [...st.right].sort());
  // Chọn / bỏ chọn / đổi chọn cùng cột
  assert.equal(G.matchPick(st, 'a', 0).kind, 'select');
  assert.equal(G.matchPick(st, 'a', 0).kind, 'unselect');
  G.matchPick(st, 'a', 0);
  assert.equal(G.matchPick(st, 'a', 1).kind, 'select');
  assert.deepEqual(st.sel, { side: 'a', slot: 1 });
  st.sel = null;
  // Ghép đúng từng cặp trong 4 cặp đầu: thẻ biến mất, KHÔNG lấp cặp mới ngay
  for (let expectLeft = 4; expectLeft >= 1; expectLeft--) {
    const a = st.left.findIndex(p => p != null);
    const b = st.right.indexOf(st.left[a]);
    assert.equal(G.matchPick(st, 'a', a).kind, 'select');
    const r = G.matchPick(st, 'b', b);
    assert.equal(r.kind, 'correct');
    assert.equal(r.wave, false);
    assert.equal(st.left.filter(p => p != null).length, expectLeft);
    assert.equal(st.right.filter(p => p != null).length, expectLeft);
  }
  // Ghép cặp thứ 5 (cặp cuối lượt 1): tự hiện lượt 2 gồm 5 cặp còn lại (chỉ số 5..9)
  const lastA = st.left.findIndex(p => p != null);
  assert.equal(G.matchPick(st, 'a', lastA).kind, 'select');
  const rWave = G.matchPick(st, 'b', st.right.indexOf(st.left[lastA]));
  assert.equal(rWave.kind, 'correct');
  assert.equal(rWave.wave, true);
  assert.equal(st.left.filter(p => p != null).length, 5);
  assert.deepEqual([...st.left].sort((x, y) => x - y), [5, 6, 7, 8, 9]);
  assert.deepEqual([...st.right].sort((x, y) => x - y), [5, 6, 7, 8, 9]);
  // Hoàn thành nốt 5 cặp lượt 2 (có 1 lần sai)
  solveMatch(st, new Set([2]));
  assert.ok(st.done);
  assert.equal(st.solved, 10);
  assert.equal(st.errors, 1);
  assert.equal(st.hearts, 2);
  assert.equal(G.matchStars(st), 2);
  assert.equal(Object.values(st.wrong).reduce((a, n) => a + n, 0), 2);
  assert.equal(G.matchPick(st, 'a', 0).kind, 'none');
});

test('Ghép đôi: hết tim vẫn chơi tiếp, 0 sao; 0 lỗi 3 sao', () => {
  const pairs = G.pairsFor(VOCAB.filter(v => v.mondai === 3), 10, seeded(21));
  const st = G.matchCreate(pairs, seeded(22));
  solveMatch(st, new Set([1, 2, 3, 4, 5]));
  assert.ok(st.done);
  assert.equal(st.hearts, 0);
  assert.equal(st.errors, 5);
  assert.equal(G.matchStars(st), 0);
  const ok = G.matchCreate(G.pairsFor(VOCAB.filter(v => v.mondai === 2), 7, seeded(5)), seeded(6));
  solveMatch(ok, new Set());
  assert.ok(ok.done);
  assert.equal(G.matchStars(ok), 3);
  assert.ok(G.matchCreate([], seeded(1)).done);
});

test('Đua ghép thẻ: 12 thẻ, đúng biến mất, sai phạt +1 giây, thời gian cuối', () => {
  const pairs = G.pairsFor(VOCAB.filter(v => v.mondai === 4), 6, seeded(31));
  const st = G.raceCreate(pairs, 1000, seeded(32));
  assert.equal(st.cards.length, 12);
  // Sai 1 lần
  const i0 = 0, wrong = st.cards.findIndex(c => c.pair !== st.cards[0].pair);
  assert.equal(G.racePick(st, i0, 1100).kind, 'select');
  assert.equal(G.racePick(st, wrong, 1200).kind, 'wrong');
  assert.equal(st.penalty, 1000);
  // Hai thẻ cùng một cặp nhưng cùng 1 thẻ → bỏ chọn
  G.racePick(st, 3, 1300);
  assert.equal(G.racePick(st, 3, 1300).kind, 'unselect');
  for (let p = 0; p < 6; p++) {
    const [x, y] = st.cards.map((c, i) => (c.pair === p ? i : -1)).filter(i => i >= 0);
    G.racePick(st, x, 2000);
    assert.equal(G.racePick(st, y, 2000 + p * 500).kind, 'correct');
  }
  assert.ok(st.done);
  assert.equal(st.end, 4500);
  assert.equal(G.raceTime(st, 99999), 3500 + 1000);
  assert.equal(G.fmtSec(4560), '4,5');
  assert.equal(G.racePick(st, 0, 5000).kind, 'none');
});

test('Tự viết: bảng chữ không trùng, chọn chữ chưa viết / ít sao trước', () => {
  const words = [{ kanji: '時間' }, { kanji: '間に合う' }, { kanji: 'あらゆる' }, { kanji: '合図' }];
  const table = G.kanjiTable(words);
  assert.deepEqual(table.map(t => t.ch), ['時', '間', '合', '図']);
  assert.equal(table.find(t => t.ch === '間').words.length, 2);
  const writing = { 時: { n: 3, best: 3 }, 間: { n: 1, best: 1 }, 合: { n: 5, best: 1 } };
  const pick = G.pickToWrite(table.map(t => t.ch), writing, 3, seeded(1));
  assert.deepEqual(pick, ['図', '間', '合']);
  assert.deepEqual(G.writingSummary(table.map(t => t.ch), writing), { total: 4, written: 3, mastered: 1 });
  // Dữ liệu thật: Mondai 1 có nhiều chữ, không lẫn kana
  const real = G.kanjiTable(VOCAB.filter(v => v.mondai === 1));
  assert.ok(real.length > 150);
  assert.ok(real.every(t => G.isKanji(t.ch)));
});

test('progress.recordGame: kỷ lục nhỏ hơn mới ghi, bestErr 0 hợp lệ, gộp lấy min', () => {
  const b = P.normalize(P.empty());
  assert.equal(P.recordGame(b, 'race', 1, 15300), true);
  assert.equal(P.recordGame(b, 'race', 1, 16000), false);
  assert.equal(P.recordGame(b, 'race', 1, 12000), true);
  assert.equal(b.games.race['1'].bestMs, 12000);
  assert.equal(P.recordGame(b, 'match', 3, 2), true);
  assert.equal(P.recordGame(b, 'match', 3, 0), true);
  assert.equal(P.recordGame(b, 'match', 3, 0), false);
  assert.equal(b.games.match['3'].bestErr, 0);
  assert.equal(P.recordGame(b, 'race', 'srs', 5000), false);
  assert.equal(P.recordGame(b, 'race', 6, 5000), false);
  assert.equal(P.recordGame(b, 'other', 1, 5), false);
  assert.equal(P.recordGame(b, 'race', 2, 0), false);
  const other = P.normalize(P.empty());
  P.recordGame(other, 'race', 1, 9000);
  P.recordGame(other, 'match', 3, 4);
  const m = P.merge(b, other);
  assert.equal(m.games.race['1'].bestMs, 9000);
  assert.equal(m.games.match['3'].bestErr, 0);
  assert.deepEqual(P.normalize(m).games, m.games);
});
