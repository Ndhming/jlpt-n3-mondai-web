'use strict';
// Chấm nét tự viết Kanji (P3, bản 1.7). Dữ liệu KanjiVG lấy từ tests/fixtures/kanjivg — không gọi mạng.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const S = require('../public/js/lib/stroke-match.js');

const FIX = path.join(__dirname, 'fixtures', 'kanjivg');
const KANJI = fs.readdirSync(FIX).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8')));
const byChar = ch => KANJI.find(k => k.ch === ch);
const refsOf = ch => byChar(ch).paths.map(d => S.pathToPoints(d));

/** Số ngẫu nhiên cố định để test luôn ra cùng kết quả */
function prng(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}
const jitter = (pts, amp, rnd) => pts.map(p => ({ x: p.x + (rnd() * 2 - 1) * amp, y: p.y + (rnd() * 2 - 1) * amp }));
const near = (a, b, eps) => Math.abs(a - b) <= eps;

test('fixture: đủ 20 chữ, số nét đúng', () => {
  assert.equal(KANJI.length, 20);
  const expect = { 一: 1, 人: 2, 日: 4, 大: 3, 学: 8, 間: 12, 電: 13, 語: 14, 心: 4 };
  for (const [ch, n] of Object.entries(expect)) assert.equal(byChar(ch).paths.length, n, ch);
});

test('pathToPoints: n điểm cách đều, bắt đầu/kết thúc đúng chỗ', () => {
  const pts = S.pathToPoints('M10,20 L100,20');
  assert.equal(pts.length, 32);
  assert.deepEqual(pts[0], { x: 10, y: 20 });
  assert.ok(near(pts[31].x, 100, 1e-9) && near(pts[31].y, 20, 1e-9));
  for (let i = 1; i < 32; i++) assert.ok(near(pts[i].x - pts[i - 1].x, 90 / 31, 1e-9));
  assert.equal(S.pathToPoints('M0,0 L10,0', 8).length, 8);
});

test('pathToPoints: lệnh tương đối, H/V, số dính liền, số mũ, L ngầm sau M', () => {
  const end = d => { const p = S.pathToPoints(d); return p[p.length - 1]; };
  const close = (p, x, y) => near(p.x, x, 1e-6) && near(p.y, y, 1e-6);
  assert.ok(close(end('M10,10l5,5l5-5'), 20, 10));
  assert.ok(close(end('M10 10 20 10 20 30'), 20, 30), 'L ngầm sau M');
  assert.ok(close(end('m10,10 5,0'), 15, 10), 'l ngầm sau m');
  assert.ok(close(end('M0,0H50V40h-10v-10'), 40, 30));
  assert.ok(close(end('M.5.5L1e1,2E1'), 10, 20));
  assert.ok(close(end('M10,10c0,0,10,0,10,10s10,10,10,10'), 30, 30));
  assert.ok(close(end('M10,10Q20,0,30,10T50,10'), 50, 10));
  assert.ok(close(end('M10,10L20,10L20,20Z'), 10, 10));
});

test('pathToPoints: đường cong bậc 3 thật nằm đúng (đi qua trung điểm)', () => {
  // C đối xứng: điểm giữa đường cong tại t=0.5 là (50, 75)
  const pts = S.pathToPoints('M0,0C0,100,100,100,100,0', 65);
  const mid = pts[32];
  assert.ok(near(mid.x, 50, 0.5) && near(mid.y, 75, 0.5), JSON.stringify(mid));
});

test('resample: giữ nguyên độ dài, xử lý 1 điểm / rỗng / điểm lỗi', () => {
  const zig = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 10 }];
  const r = S.resample(zig, 50);
  assert.equal(r.length, 50);
  assert.ok(near(S._polyLength(r), 30, 0.5));
  assert.deepEqual(S.resample([{ x: 3, y: 4 }], 4), Array(4).fill({ x: 3, y: 4 }));
  assert.deepEqual(S.resample([], 4), []);
  assert.equal(S.resample([{ x: 0, y: 0 }, { x: NaN, y: 1 }, { x: 5, y: 0 }], 6).length, 6);
});

test('matchStroke: nét chuẩn khớp chính nó (mọi nét của 20 chữ), điểm ≥ 0.98', () => {
  for (const k of KANJI) {
    k.paths.forEach((d, i) => {
      const ref = S.pathToPoints(d);
      const r = S.matchStroke(ref, ref);
      assert.ok(r.ok, `${k.ch} nét ${i + 1}`);
      assert.ok(r.score >= 0.98, `${k.ch} nét ${i + 1}: ${r.score}`);
    });
  }
});

test('matchStroke: vẽ ngược hướng bị từ chối với lý do huong', () => {
  for (const k of KANJI) {
    k.paths.forEach((d, i) => {
      const ref = S.pathToPoints(d);
      const r = S.matchStroke([...S.resample(ref, 60)].reverse(), ref);
      assert.equal(r.ok, false, `${k.ch} nét ${i + 1}`);
      assert.equal(r.reason, 'huong', `${k.ch} nét ${i + 1}`);
    });
  }
});

test('matchStroke: lệch vị trí bị từ chối với lý do vi-tri', () => {
  for (const k of KANJI) {
    k.paths.forEach((d, i) => {
      const ref = S.pathToPoints(d);
      const moved = S.resample(ref, 60).map(p => ({ x: p.x + 25, y: p.y + 10 }));
      assert.deepEqual(S.matchStroke(moved, ref), { ok: false, score: 0, reason: 'vi-tri' }, `${k.ch} nét ${i + 1}`);
    });
  }
});

test('matchStroke: run tay (nhiễu ±3) vẫn đúng — mọi nét, 5 lần mỗi nét', () => {
  const rnd = prng(42);
  for (const k of KANJI) {
    k.paths.forEach((d, i) => {
      const ref = S.pathToPoints(d);
      for (let t = 0; t < 5; t++) {
        const r = S.matchStroke(jitter(S.resample(ref, 60), 3, rnd), ref);
        assert.ok(r.ok, `${k.ch} nét ${i + 1}: ${r.reason}`);
        assert.ok(r.score > 0 && r.score <= 1);
      }
    });
  }
});

test('matchStroke: quá ngắn, quá dài, sai hình dạng, sai góc', () => {
  const ref = refsOf('一')[0];           // ngang dài từ (11,54) tới (97,50)
  const tiny = [{ x: 11, y: 54 }, { x: 14, y: 54 }];
  assert.equal(S.matchStroke(tiny, ref).reason, 'qua-ngan');
  assert.equal(S.matchStroke([], ref).reason, 'qua-ngan');
  // đi đúng đầu – cuối nhưng vòng xuống dưới rất sâu → hình dạng sai
  const loop = S.resample([{ x: 11, y: 54 }, { x: 30, y: 100 }, { x: 80, y: 100 }, { x: 97, y: 50 }], 60);
  assert.equal(S.matchStroke(loop, ref).reason, 'hinh-dang');
  // nét dọc 丨 của 人? dùng nét dọc tự tạo: đầu sai chỗ hẳn
  const vertical = S.resample([{ x: 54, y: 10 }, { x: 54, y: 100 }], 40);
  assert.equal(S.matchStroke(vertical, ref).ok, false);
  // nét chéo dài vừa: đầu/cuối vẫn trong ngưỡng nhưng hướng lệch > 45°
  const diag = S.pathToPoints('M40,40L61,61');
  const flat = S.resample([{ x: 40, y: 55 }, { x: 61, y: 46 }], 30);
  assert.equal(S.matchStroke(flat, diag).reason, 'huong');
});

test('matchStroke: nét chấm / ngắn được nới ngưỡng', () => {
  const dot = refsOf('心')[2];           // chấm nhỏ ở giữa trên
  const rnd = prng(3);
  const shaky = jitter(S.resample(dot, 20), 2.5, rnd);
  assert.ok(S.matchStroke(shaky, dot).ok);
  const shorter = S.resample(dot, 20).slice(0, 12);   // chỉ vẽ ~60% chấm
  assert.ok(S.matchStroke(shorter, dot).ok, 'chấm vẽ ngắn hơn vẫn nhận');
});

test('matchInKanji: nét đúng lượt được nhận, vẽ nét chưa tới lượt bị từ chối (20 chữ)', () => {
  const rnd = prng(9);
  let crossTried = 0;
  for (const k of KANJI) {
    const refs = k.paths.map(d => S.pathToPoints(d));
    refs.forEach((ref, i) => {
      const r = S.matchInKanji(jitter(S.resample(ref, 60), 3, rnd), refs, i);
      assert.ok(r.ok, `${k.ch} nét ${i + 1}: ${r.reason}`);
      for (let j = i + 1; j < refs.length; j++) {
        crossTried++;
        assert.equal(S.matchInKanji(S.resample(refs[j], 60), refs, i).ok, false, `${k.ch}: vẽ nét ${j + 1} khi cần nét ${i + 1}`);
      }
    });
  }
  assert.ok(crossTried > 700);
});

test('matchInKanji: các nét ngang của 言 trong 語 không lẫn thứ tự', () => {
  const refs = refsOf('語');
  assert.ok(S.matchStroke(refs[3], refs[2]).ok, 'chấm riêng thì nét 4 giống nét 3');
  const r = S.matchInKanji(refs[3], refs, 2);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'vi-tri');
  assert.equal(r.giongNet, 3);
});

test('stars: 0 lỗi 3★, ≤2 lỗi 2★, còn lại 1★', () => {
  assert.equal(S.stars(0), 3);
  assert.equal(S.stars(1), 2);
  assert.equal(S.stars(2), 2);
  assert.equal(S.stars(3), 1);
  assert.equal(S.stars(10), 1);
});
