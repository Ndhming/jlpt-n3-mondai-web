'use strict';
// Furigana cho từ vựng (bản 1.5): cách đọc nằm TRÊN Hán tự, không còn dấu ngoặc của dữ liệu.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const R = require('../public/js/lib/ruby.js');

const DATA = path.join(__dirname, '..', 'public', 'data');
const load = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

test('readingRuby: các trường hợp lấy từ dữ liệu thật', () => {
  const cases = [
    ['転ぶ', 'ころ(ぶ)', '<ruby>転<rt>ころ</rt></ruby>ぶ'],
    ['受け付ける', 'う(け)つ(ける)', '<ruby>受<rt>う</rt></ruby>け<ruby>付<rt>つ</rt></ruby>ける'],
    ['汚い', 'きたな(い)', '<ruby>汚<rt>きたな</rt></ruby>い'],
    ['位置', 'いち', '<ruby>位置<rt>いち</rt></ruby>'],
    ['過去', 'かこ', '<ruby>過去<rt>かこ</rt></ruby>'],
    ['おしまい', 'おしまい', 'おしまい'],
    ['スケジュール', 'スケジュール', 'スケジュール'],
    ['～限り', '～かぎ(り)', '～<ruby>限<rt>かぎ</rt></ruby>り'],
    ['～際', '～さい', '～<ruby>際<rt>さい</rt></ruby>'],
    ['全～', 'ぜん～', '<ruby>全<rt>ぜん</rt></ruby>～'],
    ['～向き', '～む(き)', '～<ruby>向<rt>む</rt></ruby>き'],
    ['協力する', 'きょうりょく(する)', '<ruby>協力<rt>きょうりょく</rt></ruby>する'],
    ['信じている', 'しん(じている)', '<ruby>信<rt>しん</rt></ruby>じている'],
    ['一般(に)', 'いっぱん(に)', '<ruby>一般<rt>いっぱん</rt></ruby>(に)'],
    ['続々(と)', 'ぞくぞく(と)', '<ruby>続々<rt>ぞくぞく</rt></ruby>(と)'],
    ['終わり', 'おわり', '<ruby>終<rt>お</rt></ruby>わり'],
    ['本当だと思う', 'ほんとうだとおもう', '<ruby>本当<rt>ほんとう</rt></ruby>だと<ruby>思<rt>おも</rt></ruby>う'],
  ];
  for (const [w, r, want] of cases) assert.equal(R.readingRuby(w, r), want, `${w} + ${r}`);
});

test('readingRuby: thoát HTML, dữ liệu lệch → một khối furigana cho cả từ, không còn ngoặc', () => {
  assert.equal(R.readingRuby('<b>汚い', 'きたな(い)'), '&lt;b&gt;<ruby>汚<rt>きたな</rt></ruby>い');
  assert.equal(R.readingRuby('漢字', '<x>'), '<ruby>漢字<rt>&lt;x&gt;</rt></ruby>');
  const odd = R.alignWord('受け付ける', 'もら(う)');   // dữ liệu lệch
  assert.equal(odd.ok, false);
  assert.equal(R.readingRuby('受け付ける', 'もら(う)'), '<ruby>受け付ける<rt>もらう</rt></ruby>');
  // cách đọc thiếu đuôi kana vẫn căn được
  assert.equal(R.readingRuby('今日は', 'きょう'), '<ruby>今日<rt>きょう</rt></ruby>は');
  assert.equal(R.readingRuby('', ''), '');
  assert.equal(R.readingRuby(null, null), '');
});

test('targetRuby: từ được hỏi Mondai 1 có furigana = phương án đúng', () => {
  assert.equal(R.targetRuby('転んで', 'ころんで'), '<ruby>転<rt>ころ</rt></ruby>んで');
  assert.equal(R.targetRuby('上品な', 'じょうひん'), '<ruby>上品<rt>じょうひん</rt></ruby>な');
  // không căn được bằng đáp án → dùng đoạn furigana của câu hỏi
  assert.equal(R.targetRuby('明日', 'あす', null), '<ruby>明日<rt>あす</rt></ruby>');
  assert.equal(R.targetRuby('お茶', 'ちゃ', [[1, 1, 'ちゃ']]), 'お<ruby>茶<rt>ちゃ</rt></ruby>');
  assert.equal(R.targetRuby('お茶', 'ちゃ', null), '<ruby>お茶<rt>ちゃ</rt></ruby>');
});

test('quét dữ liệu thật: mọi từ vựng / từ gần nghĩa căn được, không còn ngoặc trong furigana', () => {
  const bad = [];
  let n = 0;
  for (let m = 1; m <= 5; m++) {
    for (const v of load(`mondai${m}.json`).vocab) {
      const pairs = [[v.kanji, v.reading]];
      if (v.synonym && v.synonym.reading) pairs.push([v.synonym.word, v.synonym.reading]);
      for (const [w, r] of pairs) {
        n++;
        const html = R.readingRuby(w, r);
        if (!R.alignWord(w, r).ok) bad.push(`M${m} ${w} | ${r}`);
        assert.ok(!/<rt>[^<]*[()（）～〜]/.test(html), `${w}: furigana còn ngoặc / ～ → ${html}`);
      }
    }
  }
  if (bad.length) console.log(`Từ không căn được (${bad.length}/${n}):\n` + bad.join('\n'));
  assert.ok(n > 954 && bad.length <= 10, `${bad.length} từ không căn được`);
});

test('quét câu Mondai 1: từ được hỏi căn được với phương án đúng', () => {
  const qs = load('mondai1.json').sets.flatMap(s => s.questions);
  const bad = qs.filter(q => q.target && !R.alignWord(q.target, q.choices[q.answer - 1]).ok);
  if (bad.length) console.log('Câu M1 không căn được:\n' + bad.map(q => `${q.id} ${q.target} | ${q.choices[q.answer - 1]}`).join('\n'));
  assert.ok(qs.length > 100 && bad.length <= 5);
});
