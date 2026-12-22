#!/usr/bin/env node
'use strict';
/**
 * Script nạp & kiểm tra bộ ảnh WebP mới (Stage 2, Item Level Up, Skill, NPC, Boss Hurt/KO, VFX, Arena, Banner Wano).
 * Cách dùng:
 *   1. Thả các file ảnh (.png / .webp) vào đúng thư mục con trong `tai-nguyen/ai-gen-onepiece/pack-v3/`
 *      (crew-s2/, items/, skills/, npc/, boss/, vfx/, arena/, skins/wano/)
 *   2. Chạy: `node scripts/import-assets.js`
 * Script sẽ tự nén PNG → WebP (nếu máy có `sharp`) hoặc copy `.webp` thẳng sang `public/img/...` và báo cáo ảnh còn thiếu.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'tai-nguyen', 'ai-gen-onepiece', 'pack-v3');
const DST = path.join(ROOT, 'public', 'img');

const CREW = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook'];
const NPCS = ['law', 'ace', 'shirahoshi', 'boa', 'shanks', 'jinbei'];
const BOSSES = ['buggy', 'crocodile', 'enel', 'caesar', 'doflamingo', 'bigmom', 'kaido'];

const EXPECTED = [
  ...CREW.map(id => `crew-s2/${id}.webp`),
  ...CREW.map(id => `items/${id}.webp`),
  ...CREW.map(id => `skills/${id}.webp`),
  ...CREW.map(id => `vfx/atk-${id}.webp`),
  ...CREW.map(id => `skins/wano/${id}.webp`),
  ...NPCS.map(id => `npc/${id}.webp`),
  ...BOSSES.flatMap(id => [`boss/${id}-idle.webp`, `boss/${id}-hurt.webp`, `boss/${id}-ko.webp`]),
  'arena/arena-sea-day.webp', 'arena/arena-onigashima.webp',
  'vfx/hit-spark.webp', 'vfx/crit-burst.webp', 'vfx/boss-claw.webp',
  'vfx/ko-smoke.webp', 'vfx/ko-stamp.webp', 'vfx/heart-full.webp', 'vfx/heart-broken.webp',
  'vfx/booster-law-room.webp', 'vfx/booster-ace-flame.webp', 'vfx/booster-shirahoshi-shield.webp',
  'vfx/booster-boa-freeze.webp', 'vfx/booster-shanks-haki.webp', 'vfx/booster-jinbei-wave.webp'
];

async function run() {
  let sharp = null;
  try { sharp = require('sharp'); } catch { /* fallback copy .webp */ }

  let copied = 0, converted = 0, existing = 0;
  const missing = [];

  for (const rel of EXPECTED) {
    const outPath = path.join(DST, rel);
    const srcWebp = path.join(SRC, rel);
    const srcPng = path.join(SRC, rel.replace(/\.webp$/, '.png'));

    if (fs.existsSync(srcWebp)) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.copyFileSync(srcWebp, outPath);
      copied++;
    } else if (fs.existsSync(srcPng)) {
      if (sharp) {
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        await sharp(srcPng).webp({ quality: 84 }).toFile(outPath);
        converted++;
      } else {
        missing.push(`${rel} (có file .png nhưng máy chưa cài sharp — hãy chạy npm i -D sharp hoặc đổi sang .webp)`);
      }
    } else if (fs.existsSync(outPath)) {
      existing++;
    } else {
      missing.push(rel);
    }
  }

  console.log(`=== Báo cáo nạp ảnh WebP (v3) ===`);
  console.log(`Đã copy WebP: ${copied} | Đã nén PNG→WebP: ${converted} | Đã có sẵn: ${existing} | Còn thiếu: ${missing.length}/${EXPECTED.length}`);
  if (missing.length) {
    console.log('\nDanh sách ảnh còn thiếu (đang dùng fallback sạch trên web):');
    missing.slice(0, 20).forEach(m => console.log('  - ' + m));
    if (missing.length > 20) console.log(`  ... và ${missing.length - 20} ảnh nữa.`);
  }
}

run().catch(err => { console.error(err); process.exit(1); });
