// Âm thanh: 1 lúc chỉ 1 tiếng chính, tôn trọng công tắc âm thanh, mỗi Đồng minh 1 tiếng riêng, tích tắc 5 giây cuối
'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

// AudioContext giả: ghi lại từng nguồn âm được phát (loại, cao độ, lúc bắt đầu)
let played = [];
class Param { constructor() { this.value = 0; this.v0 = null; }
  setValueAtTime(v) { if (this.v0 === null) this.v0 = v; this.value = v; } linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
class Node_ { connect(n) { return n; } }
class FakeAC {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = new Node_(); }
  resume() { return Promise.resolve(); }
  createGain() { return Object.assign(new Node_(), { gain: new Param() }); }
  createBiquadFilter() { return Object.assign(new Node_(), { frequency: new Param(), Q: new Param() }); }
  createBuffer(c, len) { return { getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { const n = Object.assign(new Node_(), { stop() {}, start: () => played.push('noise') }); return n; }
  createOscillator() { const n = Object.assign(new Node_(), { frequency: new Param(), stop() {}, start(t) { played.push(`${n.type}:${Math.round(n.frequency.v0 ?? n.frequency.value)}@${(t || 0).toFixed(2)}`); } }); return n; }
}
globalThis.AudioContext = FakeAC;
const settings = { sound: true };
globalThis.N3Store = { bundle: { settings } };
const FX = require('../public/js/lib/fx.js');
const Boss = require('../public/js/lib/boss.js');

let clock = 1e6;
Date.now = () => clock;
beforeEach(() => { played = []; settings.sound = true; clock += 60000; });
const sig = fn => { played = []; fn(); return played.join(' '); };

test('answerSound: mỗi câu trả lời chỉ 1 tiếng chính', () => {
  assert.equal(FX.answerSound({ correct: true }), 'ok');
  assert.equal(FX.answerSound({ correct: false }), 'bad');
  assert.equal(FX.answerSound({ correct: false, shielded: true }), 'shield', 'khiên đỡ thì không kêu tiếng sai');
  assert.equal(FX.answerSound({ correct: true, milestone: true }), 'ult', 'mốc Combo thì không kèm tiếng đúng');
});

test('Nhạc thắng gọi 2 lần sát nhau (lên cấp + thu hoạch) chỉ phát 1 lần; cách xa thì phát lại', () => {
  const one = sig(() => FX.win());
  assert.ok(one);
  assert.equal(sig(() => FX.win()), '', 'gọi ngay lần 2 không phát chồng');
  clock += 2000;
  assert.equal(sig(() => FX.win()), one);
});

test('Chuông Pomodoro: tắt âm thì im, bật âm thì luôn kêu và nhạc lên cấp không đè lên', () => {
  settings.sound = false;
  assert.equal(sig(() => FX.chime()), '');
  settings.sound = true;
  FX.win();
  assert.ok(sig(() => FX.chime()), 'chuông luôn kêu dù vừa có nhạc thắng');
  assert.equal(sig(() => FX.win()), '');
});

test('Thua Boss có nhạc kết riêng, khác nhạc thắng', () => {
  const lose = sig(() => FX.bossLose());
  clock += 60000;
  const win = sig(() => FX.bossKO());
  assert.ok(lose && win);
  assert.notEqual(lose, win);
});

test('6 Đồng minh có 6 tiếng khác nhau; id lạ vẫn có tiếng chung', () => {
  const ids = Boss.NPC_BOOSTERS.map(n => n.id);
  assert.equal(ids.length, 6);
  const all = ids.map(id => sig(() => FX.booster(id)));
  assert.ok(all.every(Boolean));
  const generic = sig(() => FX.booster());
  assert.ok(generic);
  assert.equal(new Set([...all, generic]).size, 7);
});

test('countdownTick: mỗi giây 1 tiếng ở 5 giây cuối, không lặp trong cùng 1 giây', () => {
  assert.equal(Boss.countdownTick(10, 20, 0), 0, 'còn 10 giây: im');
  assert.equal(Boss.countdownTick(14.9, 20, 0), 0, 'còn 5,1 giây: im');
  assert.equal(Boss.countdownTick(15, 20, 0), 5);
  assert.equal(Boss.countdownTick(15.4, 20, 5), 0, 'vẫn trong giây đó');
  assert.equal(Boss.countdownTick(16, 20, 5), 4);
  assert.equal(Boss.countdownTick(19.5, 20, 2), 1);
  assert.equal(Boss.countdownTick(20, 20, 1), 0, 'hết giờ: để tiếng trúng đòn lo');
  let last = 0, n = 0;
  for (let t = 0; t <= 20; t += 0.15) { const k = Boss.countdownTick(t, 20, last); if (k) { last = k; n++; } }
  assert.equal(n, 5);
});

test('Tắt âm thì mọi tiếng mới đều im', () => {
  settings.sound = false;
  assert.equal(sig(() => { FX.tick(1); FX.bossLose(); FX.booster('ace'); FX.booster('jinbei'); }), '');
});
