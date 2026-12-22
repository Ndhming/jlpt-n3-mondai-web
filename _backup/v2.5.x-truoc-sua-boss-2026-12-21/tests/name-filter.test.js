'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const NameFilter = require('../public/js/lib/name-filter.js');
const P = require('../public/js/lib/progress.js');

test('chấp nhận tên tiếng Việt, Nhật, Anh hợp lệ và không bắt nhầm tên Việt phổ biến', () => {
  const valid = [
    'Minh', 'Phúc', 'Phước', 'Đức', 'Long', 'Hùng', 'Cường', 'Dương',
    'Phương Anh', 'Khánh Linh', 'Tùng Lâm', 'Bảo Ngọc', 'Hải Yến',
    'Chiikawa', 'Luffy_N3', 'Nami-chan', 'ルフィ', 'さくら', 'An.99'
  ];
  for (const name of valid) {
    const res = NameFilter.validate(name);
    assert.equal(res.ok, true, `Tên hợp lệ "${name}" không được bị chặn (lý do: ${res.reason})`);
  }
});

test('chuẩn hóa khoảng trắng thừa và kiểm tra độ dài 2–24 ký tự', () => {
  const res = NameFilter.validate('   Minh   N3   ');
  assert.equal(res.ok, true);
  assert.equal(res.clean, 'Minh N3');

  assert.equal(NameFilter.validate('').ok, false);
  assert.equal(NameFilter.validate('   ').ok, false);
  assert.equal(NameFilter.validate('A').ok, false);
  assert.equal(NameFilter.validate('a'.repeat(25)).ok, false);
  assert.equal(NameFilter.validate('<script>alert(1)</script>').ok, false);
});

test('chặn từ thô tục tiếng Việt (có dấu, không dấu, biến thể lách dấu/số) và tiếng Anh', () => {
  const bad = [
    'địt mẹ', 'dit me', 'd.i.t', 'đm mày', 'dm may', 'dmm', 'vkl', 'vcl', 'vl quá',
    'cặc to', 'c.a.c', 'lồn', 'l0n', 'buồi', 'đéo biết', 'deo biet', 'chó đẻ', 'súc vật',
    'fuck you', 'f.u.c.k', 'sh1t', 'bitch', 'asshole', 'nigger', 'porn'
  ];
  for (const name of bad) {
    const res = NameFilter.validate(name);
    assert.equal(res.ok, false, `Từ nhạy cảm "${name}" phải bị chặn`);
    assert.ok(res.error && res.error.length > 0);
  }
});

test('chặn từ mạo danh quản trị (admin, mod, system, staff, official, super saiyan)', () => {
  const reserved = ['Admin', 'ADMIN 123', 'moderator', 'System', 'Super Saiyan', 'Official Bot', 'Staff N3'];
  for (const name of reserved) {
    const res = NameFilter.validate(name);
    assert.equal(res.ok, false, `Tên mạo danh "${name}" phải bị chặn`);
  }
});

test('progress.js lưu, chuẩn hóa và gộp LWW CRDT cho profile.name', () => {
  const a = P.empty();
  const b = P.empty();
  assert.equal(P.profileName(a), '');

  P.setProfileName(a, 'Minh', 1000);
  P.setProfileName(b, 'Hải Tặc N3', 2000);
  assert.equal(P.profileName(a), 'Minh');
  assert.equal(P.profileName(b), 'Hải Tặc N3');

  const merged1 = P.merge(a, b);
  const merged2 = P.merge(b, a);
  assert.equal(P.profileName(merged1), 'Hải Tặc N3');
  assert.equal(P.profileName(merged2), 'Hải Tặc N3');
  assert.deepEqual(merged1, merged2);
});
