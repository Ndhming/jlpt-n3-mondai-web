'use strict';
// QA 21/12/2026: dữ liệu NPC chỉ có 1 nguồn (lib/crew.js), mọi ảnh Boss / NPC trỏ tới file có thật,
// Law cắt đáp án ngẫu nhiên, gợi ý Shanks lấy đúng trường từ vựng, Boss chưa đủ ảnh → rơi về Buggy, Item thừa → Berry.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Crew = require('../public/js/lib/crew.js');
const Boss = require('../public/js/lib/boss.js');

const PUB = path.join(__dirname, '..', 'public');
const exists = p => fs.existsSync(path.join(PUB, p));

test('NPC_BOOSTERS (Đấu Boss) lấy từ NPC_ROSTER (Băng Hải Tặc): cùng tên, mô tả, tiếng hô, màu, vfx, lượt', () => {
  assert.equal(Boss.NPC_BOOSTERS.length, Crew.NPC_ROSTER.length);
  for (const n of Crew.NPC_ROSTER) {
    const b = Boss.NPC_BOOSTERS.find(x => x.id === n.id);
    assert.ok(b, `Đấu Boss thiếu NPC ${n.id}`);
    assert.equal(b.name, n.name);
    assert.equal(b.skill, n.booster);
    assert.equal(b.short, n.short);
    assert.equal(b.desc, n.desc);
    assert.equal(b.callout, n.callout);
    assert.equal(b.accent, n.color);
    assert.equal(b.vfx, n.vfx);
    assert.equal(b.uses, n.uses);
  }
});

test('Mọi vfx của NPC là file có thật hoặc để trống', () => {
  for (const n of Crew.NPC_ROSTER) {
    if (n.vfx) assert.ok(exists(n.vfx), `Thiếu file vfx ${n.vfx} (${n.id})`);
  }
});

test('Mô tả NPC không hứa điều code không làm được (từ vựng không có "loại từ")', () => {
  for (const n of Crew.NPC_ROSTER) assert.ok(!/loại từ/i.test(n.desc + n.short), `${n.id}: mô tả còn "loại từ"`);
});

test('bossForDay: chỉ chọn Boss đủ ảnh thật, ngày còn lại gặp Buggy', () => {
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  for (const d of days) {
    const b = Boss.bossForDay(d);
    for (const k of ['idle', 'hurt', 'ko']) assert.ok(exists(b.sprites[k]), `${d}: ${b.id} thiếu ${b.sprites[k]}`);
    if (b.frames) for (const f of Object.values(b.frames)) assert.ok(exists(f), `${d}: ${b.id} thiếu frame ${f}`);
  }
  assert.equal(Boss.bossForDay('2026-12-15').id, 'buggy');
  // Lịch gốc vẫn giữ để Admin xem thử / khi có ảnh sẽ tự bật lại
  assert.equal(Boss.scheduledBossForDay('2026-12-20').id, 'kaido');
  assert.equal(Boss.isBossReady(Boss.BOSS_ROSTER.find(b => b.id === 'kaido')), false);
  assert.equal(Boss.isBossReady(Boss.BOSS_ROSTER.find(b => b.id === 'buggy')), true);
});

test('Ảnh tham chiếu của Boss đã sẵn sàng (arena, popupRing nếu có) đều có thật', () => {
  for (const b of Boss.BOSS_ROSTER.filter(Boss.isBossReady)) {
    assert.ok(exists(b.arena), `Thiếu arena ${b.arena}`);
    if (b.popupRing) assert.ok(exists(b.popupRing), `Thiếu popupRing ${b.popupRing}`);
  }
});

test('heroFrames: Stage 2 dùng tạm Stage 1; thành viên chưa có sprite riêng fallback sang Luffy S1', () => {
  const luffy1 = Boss.heroFrames('luffy', 1);
  assert.ok(luffy1 && luffy1.idle && luffy1.atk1 && luffy1.win);
  assert.deepEqual(Boss.heroFrames('luffy', 2), luffy1);
  assert.deepEqual(Boss.heroFrames('zoro', 1), luffy1);
  assert.deepEqual(Boss.heroFrames('zoro', 2), luffy1);
  assert.equal(Boss.hasOwnHeroFrames('luffy'), true);
  assert.equal(Boss.hasOwnHeroFrames('zoro'), false);
});

test('firestore.rules: boss_days cho phép update khi damage mới cao hơn damage cũ', () => {
  const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  const m = rules.match(/match \/boss_days\/\{dayKey\}\/scores\/\{uid\}\s*\{[\s\S]*?\n    \}/);
  assert.ok(m, 'Tìm thấy khối rule boss_days');
  assert.match(m[0], /allow update:/, 'boss_days phải có allow update');
  assert.match(m[0], /request\.resource\.data\.damage\s*>\s*resource\.data\.damage/, 'chỉ cho update khi damage tăng');
  assert.match(m[0], /allow delete:\s*if false/, 'vẫn cấm delete');
});

test('lawEliminate: cắt đúng 2 đáp án sai, ngẫu nhiên (không luôn là 2 số nhỏ nhất)', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const cut = Crew.lawEliminate(1, Math.random);
    assert.equal(cut.length, 2);
    assert.ok(!cut.includes(1));
    assert.equal(new Set(cut).size, 2);
    seen.add(cut.slice().sort().join(','));
  }
  assert.ok(seen.size >= 2, 'Law luôn cắt cùng 1 cặp đáp án');
  assert.deepEqual(Crew.lawEliminate(2, () => 0).sort(), Crew.lawEliminate(2, () => 0).sort());
});

test('shanksHint: ưu tiên nghĩa tiếng Việt (kèm Hán Việt nếu có) cho Làm bài thường', () => {
  assert.equal(Crew.shanksHint({ hanViet: 'VỊ TRÍ', meaning: 'vị trí' }, { mondai: 1 }), 'Nghĩa: vị trí · Hán Việt: VỊ TRÍ');
  assert.equal(Crew.shanksHint(null, { mondai: 3 }), 'Mondai 3 — chú ý ngữ cảnh câu');
  assert.equal(Crew.shanksHint({ meaning: 'vị trí' }, { mondai: 2 }), 'Nghĩa: vị trí');
});

test('calcBossRewards: nhân vật đã tối đa thì Item rơi đổi thành Berry', () => {
  const r = Boss.calcBossRewards({ defeated: true, isFirstKill: true, dayType: 'normal', crewMaxed: true, rng: () => 0.99 });
  assert.equal(r.items, 0);
  assert.equal(r.itemBerry, Boss.ITEM_OVERFLOW_BERRY);
  assert.equal(r.berry, 50 + Boss.ITEM_OVERFLOW_BERRY);
  const n = Boss.calcBossRewards({ defeated: true, isFirstKill: true, dayType: 'normal', rng: () => 0.99 });
  assert.equal(n.items, 1);
  assert.equal(n.itemBerry, 0);
});
