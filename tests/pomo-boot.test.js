'use strict';
/** Đồng hồ Pomodoro chạy nền trước khi dữ liệu nạp xong (trang tải chậm) thì không được báo lỗi. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('nhịp đồng hồ Pomodoro chạy trước Store.init: không lỗi', () => {
  const ticks = [];
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : any), apply: () => any });
  const root = { N3Store: { local: null, bundle: null }, addEventListener() {} };
  const win = new Proxy(root, { get: (t, k) => (k in t ? t[k] : any), has: () => true });
  const src = fs.readFileSync(path.join(__dirname, '../public/js/pages/pomo.js'), 'utf8');
  new Function('window', 'document', 'setInterval', 'navigator', src)(win, any, fn => ticks.push(fn), any);
  assert.ok(ticks.length > 0);
  assert.doesNotThrow(() => ticks.forEach(fn => fn()));
});
