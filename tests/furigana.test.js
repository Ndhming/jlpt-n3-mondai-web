'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../scripts/lib/furigana.js');
const R = require('../public/js/lib/ruby.js');

test('align: tách okurigana, chỉ phủ Hán tự', () => {
  assert.deepEqual(F.align('落ち着い', 'オチツイ'), [[0, 1, 'お'], [2, 1, 'つ']]);
  assert.deepEqual(F.align('汚く', 'きたなく'), [[0, 1, 'きたな']]);
  assert.deepEqual(F.align('観客', 'カンキャク'), [[0, 2, 'かんきゃく']]);
  assert.deepEqual(F.align('上品な', 'じょうひん'), [[0, 2, 'じょうひん']]);
  assert.deepEqual(F.align('ために', 'タメニ'), []);
  assert.deepEqual(F.align('今日', 'きょう'), [[0, 2, 'きょう']]);
});

test('fromTokens + applyKnown: đáp án đề thắng, chỉ ghi đè ở ranh giới từ', () => {
  const text = '昨夜は夜中に半島へ行った。';
  const tokens = [['昨夜', 'サクヤ'], ['は', 'ハ'], ['夜中', 'ヤチュウ'], ['に', 'ニ'], ['半島', 'ハントウ'], ['へ', 'ヘ'], ['行っ', 'イッ'], ['た', 'タ'], ['。', '。']]
    .map(([surface_form, reading]) => ({ surface_form, reading }));
  let segs = F.fromTokens(tokens);
  assert.equal(F.readingAt(text, segs, 3, 2), 'やちゅう');
  segs = F.applyKnown(text, segs, '夜中', 'よなか', null);
  assert.equal(F.readingAt(text, segs, 3, 2), 'よなか');
  // 島 (しま) không được gắn vào 島 trong 半島
  const kept = F.applyKnown(text, segs, '島', 'しま', F.tokenStarts(tokens));
  assert.deepEqual(kept, segs);
  assert.equal(F.readingAt(text, kept, 6, 2), 'はんとう');
});

test('ruby.html: thoát HTML, gạch chân, ẩn furigana vùng được hỏi', () => {
  const text = '<b>汚くなった';
  const segs = [[3, 1, 'きたな']];
  assert.equal(R.html(text, segs), '&lt;b&gt;<ruby>汚<rt>きたな</rt></ruby>くなった');
  assert.equal(R.html(text, segs, { underline: [3, 2] }), '&lt;b&gt;<u><ruby>汚<rt>きたな</rt></ruby>く</u>なった');
  assert.equal(R.html(text, segs, { underline: [3, 2], hide: [3, 2] }), '&lt;b&gt;<u>汚く</u>なった');
  assert.equal(R.html(text, segs, { hide: true }), '&lt;b&gt;汚くなった');
  assert.equal(R.html('かな', null), 'かな');
  assert.equal(R.html('漢字', [[0, 2, '<x>']]), '<ruby>漢字<rt>&lt;x&gt;</rt></ruby>');
});

test('dữ liệu furigana.json: mọi đoạn nằm trong câu và chỉ phủ chữ có Hán tự', () => {
  const map = require('../public/data/furigana.json').map;
  let n = 0;
  for (const [text, segs] of Object.entries(map)) {
    for (const [s, l, r] of segs) {
      assert.ok(s >= 0 && l > 0 && s + l <= text.length, text);
      assert.ok(F.KANJI.test(text.slice(s, s + l)), `${text} [${s},${l}]`);
      assert.ok(r && /^[぀-ゟー]+$/.test(r), `${text}: "${r}"`);
      n++;
    }
  }
  assert.ok(n > 8000, `chỉ có ${n} đoạn furigana`);
});
