/**
 * Hàm thuần dùng khi build dữ liệu từ Excel (không đọc file, không phụ thuộc xlsx) — có test trong tests/.
 */
'use strict';

const HANGUL = /[ᄀ-ᇿ㄰-㆏ꥠ-꥿가-힯ힰ-퟿]/;
const KANJI = /[\p{Script=Han}々〆ヶ]/u;
const BLANK = '（　）';

/** Chuẩn hoá ô Excel: chuỗi NFC, bỏ khoảng trắng đầu/cuối. */
function clean(value) {
  return String(value == null ? '' : value).normalize('NFC').replace(/ /g, ' ').trim();
}

/** Bỏ dấu ngoặc okurigana: "お(ち)つ(く)" → "おちつく" */
function stripParens(reading) {
  return clean(reading).replace(/[()（）]/g, '');
}

const hasHangul = s => HANGUL.test(String(s));
const hasKanji = s => KANJI.test(String(s));

/** Năm 2 chữ số trong đề cũ: 17 → 2017, 95 → 1995 */
function fullYear(yy) {
  const n = Number(yy);
  return n <= 50 ? 2000 + n : 1900 + n;
}

/**
 * Tách đuôi năm trong câu hỏi Mondai 4/5: "あの人は短気だ。(10)" → { text: "あの人は短気だ。", years: [2010] }
 * Hỗ trợ "(17・11)", "(07・00)".
 */
function splitYearSuffix(text) {
  const s = clean(text);
  const m = /\s*[（(]\s*(\d{2}(?:\s*[・,、]\s*\d{2})*)\s*[)）]\s*$/.exec(s);
  if (!m) return { text: s, years: [] };
  const years = m[1].split(/[・,、]/).map(x => fullYear(x.trim()));
  return { text: s.slice(0, m.index).trim(), years };
}

/** Chỗ trống "( )", "(　)", "（ ）" → "（　）" */
function normalizeBlank(text) {
  return clean(text).replace(/[（(][\s　]*[)）]/g, BLANK);
}

/** "次のことばの使い方として最もよいものをえらびなさい：【 スケジュール 】" → "スケジュール" */
function stripUsageInstruction(text) {
  const s = clean(text);
  const m = /【\s*([^】]+?)\s*】\s*$/.exec(s);
  return m ? m[1].trim() : s;
}

/** Tên bộ đề → { num, kind } — "Đề 05" | "콕콕 기출 문제 05" | "콕콕 예상 문제 22" */
function parseSetLabel(label) {
  const s = clean(label);
  const m = /(\d{1,3})\s*$/.exec(s);
  if (!m) throw new Error(`Không đọc được số đề: "${s}"`);
  const num = Number(m[1]);
  const kind = /기출/.test(s) ? 'de-thi-cu' : /예상/.test(s) ? 'du-doan' : 'bai-tap';
  return { num, kind };
}

const pad2 = n => String(n).padStart(2, '0');

/** Nhãn tiếng Việt cho bộ đề (không còn chữ Hàn). */
function setTitle(kind, num) {
  if (kind === 'de-thi-cu') return `Đề thi cũ ${pad2(num)}`;
  if (kind === 'du-doan') return `Đề dự đoán ${pad2(num)}`;
  return `Đề ${pad2(num)}`;
}

/**
 * Cột "Ghi chú (Năm/Từ loại)": "2017" | 2017 | "2009~1990 (Danh từ)" | "2009~2000 (Tính từ -な)"
 * → { years: [2017], period: "", tags: [] } | { years: [], period: "1990–2009", tags: ["Danh từ"] }
 */
function parseNote(note) {
  const s = clean(note);
  const tags = [];
  const tagMatch = /[（(]([^)）]+)[)）]\s*$/.exec(s);
  if (tagMatch) tagMatch[1].split('/').map(t => t.trim()).filter(Boolean).forEach(t => tags.push(t));
  const head = (tagMatch ? s.slice(0, tagMatch.index) : s).trim();
  const range = /^(\d{4})\s*[~〜～-]\s*(\d{4})$/.exec(head);
  if (range) {
    const [a, b] = [Number(range[1]), Number(range[2])].sort((x, y) => x - y);
    return { years: [], period: `${a}–${b}`, tags };
  }
  const years = (head.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
  return { years, period: '', tags };
}

/** "すべての (すべての)" / "終わり (おわり)" / "アイデア・アイディア (アイデア・アイディア)" → { word, reading } */
function parseSynonym(text) {
  const s = clean(text);
  const m = /^(.*?)\s*[（(]([^)）]*)[)）]\s*$/.exec(s);
  if (!m) return { word: s, reading: '' };
  const word = m[1].trim();
  const reading = m[2].trim();
  return { word, reading: reading === word ? '' : reading };
}

/** Gộp nghĩa: "hô hấp, hít thở" + "hô hấp" → "hô hấp, hít thở" (giữ thứ tự, bỏ trùng) */
function mergeMeanings(...meanings) {
  const parts = [];
  const seen = new Set();
  for (const m of meanings) {
    for (const p of clean(m).split(/\s*[,，、;；]\s*/)) {
      const key = p.toLowerCase();
      if (p && !seen.has(key)) { seen.add(key); parts.push(p); }
    }
  }
  return parts.join(', ');
}

/**
 * Gốc để so khớp một từ vựng với từ xuất hiện trong câu hỏi (có thể đã chia):
 *  汚い / きたな(い) → kanji "汚" + đọc "きたな";  落ち着く / お(ち)つ(く) → "落ち着" + "おちつ"
 *  たたかう (kana) → "たたか"
 */
function stems(word, readingRaw) {
  const kanjiForm = clean(word).replace(/^[～〜~]/, '').replace(/[（(][^)）]*[)）]/g, '');
  const kana = stripParens(readingRaw).replace(/^[～〜~]/, '');
  const chars = Array.from(kanjiForm);
  let last = -1;
  chars.forEach((c, i) => { if (hasKanji(c)) last = i; });
  const okurigana = last >= 0 ? chars.slice(last + 1).join('') : '';
  const kanjiStem = last >= 0 ? chars.slice(0, last + 1).join('') : '';
  // Phần đuôi có thể chia: okurigana (từ có kanji) hoặc cả từ (từ thuần kana)
  let base = '';
  let tail = '';
  if (kanjiStem) {
    if (okurigana && kana.endsWith(okurigana)) { base = kana.slice(0, kana.length - okurigana.length); tail = okurigana; }
    else base = kana;
  } else tail = kana;
  const c = classify(base, tail);
  return { kanjiStem, kanaStem: base + c.fixed, fixed: c.fixed, kind: c.kind, kanji: kanjiForm, kana };
}

const ROW = { う: 'わいうえおっ', く: 'かきくけこい', ぐ: 'がぎぐげごい', す: 'さしすせそ', つ: 'たちつてとっ', ぬ: 'なにぬねのん', ぶ: 'ばびぶべぼん', む: 'まみむめもん', る: 'らりるれろっ' };
const E_I_ROW = 'いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ';

/**
 * Loại từ theo đuôi → { kind, fixed } — fixed: phần kana không đổi khi chia.
 * kind: 'noun' (khớp nguyên từ) | 'godan:<う段>' | 'ichidan' | 'adj' | 'na' | 'suru'
 */
function classify(base, tail) {
  if (!tail) return { kind: 'noun', fixed: '' };
  if (/する$/.test(tail)) return { kind: 'suru', fixed: tail.slice(0, -2) };
  if (/だ$/.test(tail)) return { kind: 'na', fixed: tail.slice(0, -1) };
  if (/い$/.test(tail)) return { kind: 'adj', fixed: tail.slice(0, -1) };
  if (/る$/.test(tail)) {
    const fixed = tail.slice(0, -1);
    const prev = (base + fixed).slice(-1);
    return { kind: E_I_ROW.includes(prev) ? 'ichidan' : 'godan:る', fixed };
  }
  const last = tail.slice(-1);
  if (ROW[last]) return { kind: 'godan:' + last, fixed: tail.slice(0, -1) };
  return { kind: 'noun', fixed: tail };   // 実り, 流れ, うっかり… : khớp nguyên từ
}

/** Phần chia phía sau gốc có hợp với loại từ không */
function restFits(rest, kind, allowSuru) {
  if (kind === 'noun') return allowSuru ? /^(な|に|と|だ|の|[しすさせ].*)?$/.test(rest) : /^(な|に|と|だ|の)?$/.test(rest);
  if (kind === 'suru') return rest === '' || /^[しすさせ]/.test(rest);
  if (kind === 'na') return /^(だ.*|な|に|で.*|じゃ.*|さ)?$/.test(rest);
  if (kind === 'adj') return /^(い|く|か|け|さ|そ|す|み)/.test(rest);
  if (kind === 'ichidan') return rest === '' || /^[るたてなまらよされろずそにばっ]/.test(rest);
  const row = ROW[kind.slice(6)];
  return !!rest && row.includes(rest[0]);
}

/** Từ kana trong câu hỏi (đã chia) có phải dạng của từ vựng này không */
function kanaMatches(term, e) {
  if (term === e.kana) return true;
  if (e.kanaStem.length < 2 || !term.startsWith(e.kanaStem)) return false;
  return restFits(term.slice(e.kanaStem.length), e.kind, false);
}

/** Id ổn định cho từ vựng — cùng dạng với bản mẫu HTML ("m1:位置:いち") để chuyển thẻ SRS cũ. */
function vocabId(mondai, word, readingRaw) {
  return `m${mondai}:${clean(word)}:${stripParens(readingRaw)}`;
}

function questionId(prefix, setNum, index) {
  return `${prefix}-de${pad2(setNum)}-q${index}`;
}

/**
 * Tạo hàm nối câu hỏi với từ vựng (để web hiện nghĩa / cách đọc / ví dụ sau khi trả lời).
 * vocab: [{ id, mondai, kanji, reading }] (reading = dạng có ngoặc okurigana)
 * link(mondai, term, readingHint) → id | null
 *   term: từ trong câu hỏi (có thể đã chia: 汚く, かがやいていた) hoặc đáp án đúng
 *   readingHint: cách đọc đã biết của term (Mondai 1: đáp án đúng; Mondai 2: từ được hỏi) — dùng để loại từ cùng chữ khác âm
 */
function makeLinker(vocab) {
  const entries = vocab.map(v => Object.assign({ v }, stems(v.kanji, v.reading)));
  return function link(mondai, term, readingHint) {
    const t = clean(term).replace(/[（(][^)）]*[)）]/g, '');
    if (!t) return null;
    const hint = readingHint ? clean(readingHint) : '';
    let best = null;
    for (const e of entries) {
      let score = 0;
      if (t === e.kanji || t === e.kana) score = 1000;
      else if (e.kanjiStem && t.startsWith(e.kanjiStem + e.fixed)) {
        // Phần sau gốc phải là đuôi chia của chính từ đó (汚く ← 汚い; 移った ✗ 移す)
        if (restFits(t.slice(e.kanjiStem.length + e.fixed.length), e.kind, true)) score = 100 + e.kanjiStem.length * 10;
      } else if (!hasKanji(t) && kanaMatches(t, e)) score = 90 + e.kanaStem.length * 10;
      if (!score) continue;
      if (hint && e.kanjiStem && t.startsWith(e.kanjiStem) && !hint.startsWith(e.kanaStem)) continue;
      // Phải khớp gần hết từ: tránh "苦心" khớp "苦しい"
      if (score < 1000 && e.kanjiStem && Array.from(t).filter(hasKanji).length > Array.from(e.kanjiStem).filter(hasKanji).length) continue;
      if (e.v.mondai === mondai) score += 5;
      if (!best || score > best.score || (score === best.score && e.v.id < best.v.id)) best = { score, v: e.v };
    }
    return best ? best.v.id : null;
  };
}

module.exports = {
  BLANK, clean, stripParens, hasHangul, hasKanji, fullYear, splitYearSuffix, normalizeBlank,
  stripUsageInstruction, parseSetLabel, setTitle, parseNote, parseSynonym, mergeMeanings, stems,
  vocabId, questionId, pad2, makeLinker, kanaMatches, classify, restFits
};
