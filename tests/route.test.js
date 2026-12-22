'use strict';
/** Địa chỉ từng màn hình (#/practice, #/island/2…): lib/route.js đổi qua lại giữa hash và { page, parts }. */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../public/js/lib/route.js');

test('mỗi màn hình có một địa chỉ hash riêng', () => {
  assert.equal(R.format('home'), '#/');
  assert.equal(R.format('practice'), '#/practice');
  assert.equal(R.format('island', [2]), '#/island/2');
  assert.equal(R.format('path', ['stage', 'm1-c01']), '#/path/stage/m1-c01');
  const all = R.PAGES.map(p => R.format(p));
  assert.equal(new Set(all).size, R.PAGES.length);
});

test('parse đọc lại đúng những gì format tạo ra', () => {
  for (const [page, parts] of [['home', []], ['quiz', []], ['island', ['5']], ['path', ['review', '3']], ['flash', ['setup', 'a b/ç']]]) {
    assert.deepEqual(R.parse(R.format(page, parts)), { page, parts });
  }
  assert.deepEqual(R.parse(''), { page: 'home', parts: [] });
  assert.deepEqual(R.parse('#'), { page: 'home', parts: [] });
  assert.deepEqual(R.parse('#/practice/'), { page: 'practice', parts: [] });
});

test('địa chỉ sai → null (nơi gọi đưa về trang chủ), không ném lỗi', () => {
  for (const h of ['#/khong-co', '#practice', '#/constructor', '#/island/%E0%A4%A', '#/__proto__', '#//']) assert.equal(R.parse(h), null, h);
});

test('màn phụ tạm thời (học từ, mini game, chọn từ, ôn gấp) và cặp làm bài / kết quả', () => {
  for (const h of ['#/path/words/x', '#/path/next', '#/kanji/match', '#/kanji/race', '#/flash/setup/a', '#/flash/cram']) assert.ok(R.isTransient(h), h);
  for (const h of ['#/', '#/path', '#/path/stage/x', '#/kanji', '#/flash', '#/quiz', '#/results']) assert.ok(!R.isTransient(h), h);
  assert.ok(R.isSwap('#/quiz', '#/results') && R.isSwap('#/results', '#/quiz'));
  assert.ok(!R.isSwap('#/island/1', '#/quiz') && !R.isSwap('#/results', '#/practice'));
});
