/**
 * Đọc 6 file Excel trong tai-nguyen/mondai-xlsx/ → xuất JSON cho web vào public/data/
 *
 *   npm run data        (= node scripts/build-data.js)
 *
 * - mondai1.json … mondai5.json: từ vựng + câu hỏi theo bộ đề của từng Mondai
 * - tong-hop.json: 490 câu "đề dự đoán" 01–53
 * - index.json: danh sách file, số lượng, mã phiên bản dữ liệu
 * Id câu hỏi ổn định theo bộ đề + vị trí trong đề (vd "m3-de05-q2", "th-de22-q1") để lưu tiến trình theo id.
 * Đính chính (bỏ câu lỗi…) nằm ở scripts/dinh-chinh.js, file Excel gốc không bị sửa.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const XLSX = require('xlsx');
const kuromoji = require('kuromoji');
const F = require('./lib/furigana.js');
const P = require('./lib/mondai-parse.js');
const FIX = require('./dinh-chinh.js');
const DICH = require('./lib/dich.js');
const DICH_FILE = path.join(__dirname, 'dich-cau-de.json');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'tai-nguyen', 'mondai-xlsx');
const OUT = path.join(ROOT, 'public', 'data');
const SCHEMA = 1;

const MONDAI = [
  null,
  { ja: '漢字読み', vi: 'Cách đọc Kanji', task: 'Chọn cách đọc đúng của từ gạch chân.' },
  { ja: '表記', vi: 'Cách viết Kanji', task: 'Chọn cách viết Kanji đúng của từ gạch chân.' },
  { ja: '文脈規定', vi: 'Điền từ theo ngữ cảnh', task: 'Chọn từ thích hợp nhất cho chỗ trống （　）.' },
  { ja: '言い換え類義', vi: 'Từ gần nghĩa', task: 'Chọn từ / cụm từ gần nghĩa nhất với từ gạch chân.' },
  { ja: '用法', vi: 'Cách dùng từ', task: 'Chọn câu dùng từ đã cho đúng nhất.' }
];

const warnings = [];
const skipped = [];
const warn = msg => warnings.push(msg);

function readSheet(file, sheetName) {
  const wb = XLSX.readFile(file);
  const name = sheetName == null ? wb.SheetNames[0] : sheetName;
  if (!wb.Sheets[name]) throw new Error(`${path.basename(file)}: không có sheet "${name}"`);
  return XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
}

/** Vị trí cột theo tiêu đề (so khớp phần đầu, bỏ dấu ngoặc giải thích) */
function columnFinder(header, source) {
  const h = header.map(P.clean);
  return (prefix, required = true) => {
    const i = h.findIndex(x => x === prefix || x.startsWith(prefix));
    if (i < 0 && required) throw new Error(`${source}: thiếu cột "${prefix}" (header: ${h.join(' | ')})`);
    return i;
  };
}

// ---------------------------------------------------------------------------
// Từ vựng
// ---------------------------------------------------------------------------
function buildVocab(mondai, rows) {
  const col = columnFinder(rows[0], `Mondai ${mondai} / Từ vựng`);
  const c = {
    word: col('Hán tự', false) >= 0 ? col('Hán tự') : col('Từ vựng'),
    reading: col('Phiên âm'), hanViet: col('Âm Hán Việt'), meaning: col('Nghĩa tiếng Việt'),
    exJa: col('Ví dụ', false), exVi: col('Dịch ví dụ', false),
    syn: col('Từ đồng nghĩa', false), synVi: col('Nghĩa từ đồng nghĩa', false), note: col('Ghi chú')
  };
  const byId = new Map();
  let duplicates = 0;
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const get = k => (c[k] >= 0 ? P.clean(r[c[k]]) : '');
    if (!r.some(x => P.clean(x))) return;
    const word = get('word');
    const reading = get('reading');
    if (!word || !reading || !get('meaning')) { warn(`V${mondai}|${line}: thiếu từ / cách đọc / nghĩa → bỏ qua`); return; }
    const fix = FIX.fixVocab[`V${mondai}|${line}`] || {};
    const hv = fix.hanViet != null ? fix.hanViet : get('hanViet');
    const note = P.parseNote(get('note'));
    const entry = {
      id: P.vocabId(mondai, word, reading),
      kanji: word,
      reading,
      hanViet: hv === '-' ? '' : hv,
      meaning: fix.meaning != null ? fix.meaning : get('meaning'),
      years: note.years,
      periods: note.period ? [note.period] : [],
      tags: note.tags,
      examples: [],
      rows: [line]
    };
    const exJa = get('exJa');
    if (exJa) entry.examples.push({ ja: exJa, vi: fix.exampleVi != null ? fix.exampleVi : get('exVi') });
    const syn = get('syn');
    if (syn) entry.synonym = Object.assign(P.parseSynonym(syn), { meaning: get('synVi') });

    const prev = byId.get(entry.id);
    if (!prev) { byId.set(entry.id, entry); return; }
    // Từ trùng (xuất hiện ở nhiều năm): gộp làm một
    duplicates++;
    prev.meaning = P.mergeMeanings(prev.meaning, entry.meaning);
    prev.hanViet = prev.hanViet || entry.hanViet;
    prev.years = [...new Set([...prev.years, ...entry.years])].sort((a, b) => b - a);
    prev.periods = [...new Set([...prev.periods, ...entry.periods])];
    prev.tags = [...new Set([...prev.tags, ...entry.tags])];
    for (const ex of entry.examples) if (!prev.examples.some(e => e.ja === ex.ja)) prev.examples.push(ex);
    if (!prev.synonym && entry.synonym) prev.synonym = entry.synonym;
    prev.rows.push(line);
  });
  const list = [...byId.values()];
  for (const v of list) {
    if (!v.years.length) delete v.years;
    if (!v.periods.length) delete v.periods;
    if (!v.tags.length) delete v.tags;
    if (!v.examples.length) delete v.examples;
    delete v.rows;
  }
  return { list, duplicates };
}

// ---------------------------------------------------------------------------
// Câu hỏi
// ---------------------------------------------------------------------------
/**
 * raw: { key, setLabel, prompt, target, choices[4], answer, mondai }
 * Trả về câu hỏi đã chuẩn hoá, hoặc null (kèm cảnh báo) nếu lỗi.
 */
function normalizeQuestion(raw) {
  const fix = FIX.fixQuestions[raw.key] || {};
  const mondai = raw.mondai;
  const choices = (fix.choices || raw.choices).map(P.clean);
  const answer = Number(fix.answer != null ? fix.answer : raw.answer);
  let prompt = P.clean(fix.prompt != null ? fix.prompt : raw.prompt);
  let target = P.clean(raw.target);
  let years = [];

  const problems = [];
  if (!prompt) problems.push('thiếu câu hỏi');
  if (choices.length !== 4 || choices.some(x => !x)) problems.push('thiếu phương án');
  if (new Set(choices).size !== 4) problems.push(`phương án trùng nhau [${choices.join(' / ')}]`);
  if (![1, 2, 3, 4].includes(answer)) problems.push(`đáp án đúng ngoài 1–4 ("${raw.answer}")`);

  if (mondai === 4) ({ text: prompt, years } = P.splitYearSuffix(prompt));
  if (mondai === 5) {
    ({ text: prompt, years } = P.splitYearSuffix(P.stripUsageInstruction(prompt)));
    if (target && target !== prompt) problems.push(`từ khoá "${target}" khác câu hỏi "${prompt}"`);
    target = '';
  }
  if (mondai === 3) {
    prompt = P.normalizeBlank(prompt);
    if (!prompt.includes(P.BLANK)) problems.push('không có chỗ trống （　）');
    target = '';
  }
  if ((mondai === 1 || mondai === 2 || mondai === 4) && (!target || !prompt.includes(target)))
    problems.push(`từ được hỏi "${target}" không có trong câu`);

  if (problems.length) { warn(`${raw.key} (${raw.setLabel}): ${problems.join('; ')} → bỏ qua`); return null; }
  const q = { prompt };
  if (target) q.target = target;
  q.choices = choices;
  q.answer = answer;
  if (years.length) q.years = years;
  return q;
}

function linkTerm(mondai, q) {
  const correct = q.choices[q.answer - 1];
  if (mondai === 1) return [q.target, correct];
  if (mondai === 2) return [correct, q.target];
  if (mondai === 3) return [correct];
  if (mondai === 4) return [q.target];
  return [q.prompt];
}

/** Gom câu theo bộ đề, gán id; câu trong skipQuestions vẫn giữ chỗ (id các câu khác không đổi). */
function buildSets(prefix, mondaiOf, raws, link) {
  const sets = new Map();
  for (const raw of raws) {
    const { num, kind } = P.parseSetLabel(raw.setLabel);
    const id = `${prefix}-de${P.pad2(num)}`;
    if (!sets.has(id)) sets.set(id, { id, title: P.setTitle(kind, num), kind, mondai: mondaiOf(raw), questions: [], _n: 0 });
    const set = sets.get(id);
    set._n++;
    const qid = P.questionId(prefix, num, set._n);
    if (FIX.skipQuestions[raw.key]) { skipped.push(`${raw.key} → ${qid}: ${FIX.skipQuestions[raw.key]}`); continue; }
    const q = normalizeQuestion(raw);
    if (!q) continue;
    const vid = link(raw.mondai, ...linkTerm(raw.mondai, q));
    set.questions.push(Object.assign({ id: qid }, q, vid ? { vocab: vid } : {}));
  }
  return [...sets.values()].map(s => { delete s._n; return s; }).filter(s => s.questions.length)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Furigana: tách từ bằng kuromoji, ghi đè bằng cách đọc chắc chắn (đáp án đề, sheet từ vựng)
// ---------------------------------------------------------------------------
const furiganaReport = { texts: 0, m1Checked: 0, m1Mismatch: [] };

async function buildFurigana(outputs) {
  const dicPath = path.join(ROOT, 'node_modules', 'kuromoji', 'dict');
  const tokenizer = await new Promise((resolve, reject) => kuromoji.builder({ dicPath }).build((err, t) => (err ? reject(err) : resolve(t))));
  const map = {}, starts = {}, known = new Map();
  const add = text => {
    if (!text || !F.KANJI.test(text) || map[text]) return;
    const tokens = tokenizer.tokenize(text);
    map[text] = F.fromTokens(tokens);
    starts[text] = F.tokenStarts(tokens);
  };
  // Ghi đè: [từ, cách đọc, chỉ ở ranh giới từ?] — áp theo thứ tự thêm vào (cái sau thắng)
  const addKnown = (text, word, reading, atBoundary) => {
    if (!text || !word || !reading || !text.includes(word)) return;
    add(text);
    if (!known.has(text)) known.set(text, []);
    known.get(text).push([word, reading, atBoundary]);
  };
  const kana = r => P.stripParens(r).replace(/^[～〜~]/, '');
  const vocab = new Map();
  for (const name of Object.keys(outputs)) for (const v of outputs[name].vocab || []) vocab.set(v.id, v);

  // 1) Từ vựng: ví dụ + từ gần nghĩa
  for (const v of vocab.values()) {
    for (const ex of v.examples || []) { add(ex.ja); addKnown(ex.ja, v.kanji, kana(v.reading), true); }
    if (v.synonym) { add(v.synonym.word); if (v.synonym.reading) addKnown(v.synonym.word, v.synonym.word, v.synonym.reading, false); }
  }
  // 2) Câu hỏi: câu + 4 phương án; cách đọc của từ vựng đã nối; cuối cùng là đáp án của chính câu (chắc chắn nhất)
  for (const name of Object.keys(outputs)) {
    const data = outputs[name];
    for (const set of data.sets || []) for (const q of set.questions) {
      const m = data.mondai || set.mondai, correct = q.choices[q.answer - 1];
      const texts = [q.prompt, ...q.choices];
      texts.forEach(add);
      const v = q.vocab && vocab.get(q.vocab);
      if (v) texts.forEach(t => addKnown(t, v.kanji, kana(v.reading), true));
      if (m === 1 && q.target) {
        // Đối chiếu kuromoji với đáp án đề (chỉ để báo cáo chất lượng)
        const at = q.prompt.indexOf(q.target);
        furiganaReport.m1Checked++;
        const guess = F.readingAt(q.prompt, map[q.prompt] || [], at, q.target.length);
        if (guess !== F.hira(correct)) furiganaReport.m1Mismatch.push(q.id + ' ' + q.target + ': kuromoji ' + guess + ' ≠ đáp án ' + correct);
        addKnown(q.prompt, q.target, correct, false);
      }
      if (m === 2 && q.target) addKnown(correct, correct, q.target, false);
    }
  }
  for (const [text, list] of known) {
    for (const [word, reading, atBoundary] of list) map[text] = F.applyKnown(text, map[text] || [], word, reading, atBoundary ? starts[text] : null);
  }
  const out = {};
  Object.keys(map).sort().forEach(t => { if (map[t].length) out[t] = map[t]; });
  furiganaReport.texts = Object.keys(out).length;
  return { schema: SCHEMA, map: out };
}

async function main() {
  const files = fs.readdirSync(SRC).filter(f => f.endsWith('.xlsx') && !f.startsWith('~$'));
  const mondaiFile = n => {
    const f = files.find(x => new RegExp(`Mondai ${n}\\b`).test(x));
    if (!f) throw new Error(`Không tìm thấy file Excel Mondai ${n} trong ${SRC}`);
    return path.join(SRC, f);
  };
  const tongHopFile = files.find(f => /Tong_Hop/i.test(f));
  if (!tongHopFile) throw new Error('Không tìm thấy file Tổng hợp (…Tong_Hop….xlsx)');

  // 1) Từ vựng của cả 5 Mondai (để nối câu hỏi ↔ từ vựng, kể cả khác Mondai)
  const vocabs = {};
  const allVocab = [];
  const vocabStats = {};
  for (let m = 1; m <= 5; m++) {
    const { list, duplicates } = buildVocab(m, readSheet(mondaiFile(m), 'Từ vựng'));
    vocabs[m] = list;
    vocabStats[m] = { words: list.length, merged: duplicates };
    list.forEach(v => allVocab.push({ id: v.id, mondai: m, kanji: v.kanji, reading: v.reading }));
  }
  const link = P.makeLinker(allVocab);

  // 2) Câu hỏi từng Mondai
  const outputs = {};
  const index = { schema: SCHEMA, version: '', mondai: [], tongHop: null };
  for (let m = 1; m <= 5; m++) {
    const rows = readSheet(mondaiFile(m), 'Câu hỏi');
    const col = columnFinder(rows[0], `Mondai ${m} / Câu hỏi`);
    const c = { set: col('Bộ đề'), q: col('Câu hỏi'), t: col('Từ được hỏi'), a: [1, 2, 3, 4].map(k => col(`Đáp án ${k}`)), ok: col('Đáp án đúng') };
    const raws = rows.slice(1).map((r, i) => ({ r, line: i + 2 })).filter(({ r }) => r.some(x => P.clean(x))).map(({ r, line }) => ({
      key: `M${m}|${line}`, mondai: m, setLabel: r[c.set], prompt: r[c.q], target: r[c.t], choices: c.a.map(k => r[k]), answer: r[c.ok]
    }));
    const sets = buildSets(`m${m}`, () => m, raws, link);
    sets.forEach(s => delete s.mondai);
    const data = Object.assign({ schema: SCHEMA, mondai: m }, MONDAI[m], { vocab: vocabs[m], sets });
    outputs[`mondai${m}.json`] = data;
    const qCount = sets.reduce((n, s) => n + s.questions.length, 0);
    index.mondai.push(Object.assign({ mondai: m, file: `mondai${m}.json` }, MONDAI[m], {
      vocab: vocabs[m].length, questions: qCount, sets: sets.length
    }));
  }

  // 3) File Tổng hợp: 1 sheet dashboard + 5 sheet theo Mondai; header thật nằm ở dòng có ô đầu "STT"
  const wb = XLSX.readFile(path.join(SRC, tongHopFile));
  const thRaws = [];
  wb.SheetNames.forEach(sn => {
    const mm = /^Mondai\s*(\d)/i.exec(sn);
    if (!mm) return;
    const m = Number(mm[1]);
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '' });
    const h = rows.findIndex(r => P.clean(r[0]) === 'STT');
    if (h < 0) throw new Error(`Tổng hợp / ${sn}: không tìm thấy dòng tiêu đề STT`);
    const col = columnFinder(rows[h], `Tổng hợp / ${sn}`);
    const c = { set: col('Đề số'), q: col('Câu hỏi'), t: 4, a: ['1', '2', '3', '4'].map(k => col(k)), ok: col('Đáp án đúng') };
    rows.slice(h + 1).forEach((r, i) => {
      if (!P.clean(r[c.q])) return;
      thRaws.push({ key: `TH${m}|${h + i + 2}`, mondai: m, setLabel: r[c.set], prompt: r[c.q], target: r[c.t], choices: c.a.map(k => r[k]), answer: r[c.ok] });
    });
  });
  const thSets = buildSets('th', raw => raw.mondai, thRaws, link);
  outputs['tong-hop.json'] = { schema: SCHEMA, title: 'Đề dự đoán tổng hợp', sets: thSets };
  index.tongHop = { file: 'tong-hop.json', questions: thSets.reduce((n, s) => n + s.questions.length, 0), sets: thSets.length };

  // 4) Kiểm tra cuối: không còn chữ Hàn; id câu hỏi không trùng; câu nối từ vựng hợp lệ
  const allIds = new Set();
  const vocabIds = new Set(allVocab.map(v => v.id));
  let linked = 0, total = 0;
  for (const [name, data] of Object.entries(outputs)) {
    const text = JSON.stringify(data);
    if (P.hasHangul(text)) throw new Error(`${name} còn chữ Hàn — cần xử lý trước khi xuất`);
    for (const s of data.sets) for (const q of s.questions) {
      if (allIds.has(q.id)) throw new Error(`Trùng id câu hỏi ${q.id}`);
      allIds.add(q.id);
      total++;
      if (q.vocab) { linked++; if (!vocabIds.has(q.vocab)) throw new Error(`${q.id} nối tới từ không tồn tại ${q.vocab}`); }
    }
  }

  // 4a) Bản dịch câu đề: chỉ câu người dùng đã duyệt (scripts/dich-cau-de.json, duyet: true)
  const dichMap = fs.existsSync(DICH_FILE) ? JSON.parse(fs.readFileSync(DICH_FILE, 'utf8')) : {};
  let viCount = 0;
  for (const data of Object.values(outputs)) for (const s of data.sets) for (const q of s.questions) {
    const vi = DICH.approvedText(dichMap, q.id);
    if (vi) { q.vi = vi; viCount++; }
  }

  // 4b) Furigana cho mọi câu / phương án / ví dụ có Hán tự
  outputs['furigana.json'] = await buildFurigana(outputs);
  index.furigana = 'furigana.json';

  // 5) Ghi file (nội dung cố định → mã phiên bản = hash nội dung)
  fs.mkdirSync(OUT, { recursive: true });
  const hash = crypto.createHash('sha1');
  const texts = {};
  for (const [name, data] of Object.entries(outputs)) {
    texts[name] = JSON.stringify(data);
    hash.update(name).update(texts[name]);
  }
  index.version = hash.digest('hex').slice(0, 10);
  texts['index.json'] = JSON.stringify(index, null, 2);
  for (const [name, text] of Object.entries(texts)) fs.writeFileSync(path.join(OUT, name), text + '\n');

  // 6) Báo cáo
  console.log(`Dữ liệu phiên bản ${index.version} → public/data/`);
  for (const m of index.mondai) {
    console.log(`  Mondai ${m.mondai} ${m.ja} (${m.vi}): ${m.vocab} từ (gộp ${vocabStats[m.mondai].merged} từ trùng), ${m.questions} câu / ${m.sets} đề`);
  }
  console.log(`  Tổng hợp: ${index.tongHop.questions} câu / ${index.tongHop.sets} đề`);
  console.log(`  Câu hỏi nối được với từ vựng: ${linked}/${total}`);
  console.log(`  Dịch đã duyệt: ${viCount}/${total.toLocaleString('vi-VN')}`);
  if (skipped.length) { console.log(`Bỏ qua theo dinh-chinh.js (${skipped.length}):`); skipped.forEach(s => console.log('  - ' + s)); }
  const fr = furiganaReport;
  console.log(`  Furigana: ${fr.texts} câu/cụm có Hán tự · Mondai 1: kuromoji khớp đáp án ${fr.m1Checked - fr.m1Mismatch.length}/${fr.m1Checked} từ được hỏi (chỗ lệch đã ghi đè bằng đáp án)`);
  fr.m1Mismatch.slice(0, 8).forEach(x => console.log('    · ' + x));
  if (warnings.length) { console.log(`Cảnh báo (${warnings.length}):`); warnings.forEach(s => console.log('  ! ' + s)); }
}

main().catch(err => { console.error(err); process.exit(1); });
