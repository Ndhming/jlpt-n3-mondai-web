/** Romaji → Hiragana và so khớp câu trả lời gõ. */
(function (root) {
  'use strict';

  const TABLE = {
    kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', sha: 'しゃ', shu: 'しゅ', sho: 'しょ', she: 'しぇ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
    cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', che: 'ちぇ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
    nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ', mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
    rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
    bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
    shi: 'し', chi: 'ち', tsu: 'つ',
    ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
    ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ', sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
    ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と', na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
    ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ', ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
    ya: 'や', yu: 'ゆ', yo: 'よ', ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ', wa: 'わ', wo: 'を',
    ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご', za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
    da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど', ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
    pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
    a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', '-': 'ー'
  };
  const VOWEL_OR_Y = /[aiueoy]/;

  function clean(str) {
    return String(str || '').trim().toLowerCase().replace(/\s+/g, '');
  }

  /** Katakana → Hiragana (gõ bằng bộ gõ tiếng Nhật ra Katakana vẫn được chấm đúng) */
  function kataToHira(str) {
    return String(str || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  }

  /**
   * imeStyle = true: "nn" luôn là ん (giống bộ gõ: kinnen → きんえん).
   * imeStyle = false: "n" đứng trước "n + nguyên âm" là ん (annai → あんない).
   */
  function convert(str, imeStyle) {
    const s = clean(str);
    let out = '';
    let i = 0;
    while (i < s.length) {
      const ch = s[i], next = s[i + 1] || '', after = s[i + 2] || '';
      if (ch === 'n') {
        if (next === "'") { out += 'ん'; i += 2; continue; }
        if (next === 'n') {
          if (imeStyle || !VOWEL_OR_Y.test(after)) { out += 'ん'; i += 2; continue; }
          out += 'ん'; i += 1; continue;
        }
        if (!next || !VOWEL_OR_Y.test(next)) { out += 'ん'; i += 1; continue; }
      } else if (ch === next && /[bcdfghjklmpqrstvwxz]/.test(ch)) {
        out += 'っ'; i += 1; continue;
      } else if (ch === 't' && next === 'c' && after === 'h') {
        out += 'っ'; i += 1; continue; // matcha → まっちゃ
      }
      const hit = [3, 2, 1].map(n => s.slice(i, i + n)).find(k => TABLE[k]);
      if (hit) { out += TABLE[hit]; i += hit.length; }
      else { out += ch; i += 1; }
    }
    return kataToHira(out);
  }

  const toHiragana = str => convert(str, false);

  /** Các cách đọc chấp nhận: "あいだ / ま" hoặc "あいだ、ま" → ['あいだ / ま' (đã gọn), 'あいだ', 'ま'] */
  function readings(hiragana) {
    const full = kataToHira(clean(hiragana));
    const parts = String(hiragana || '').split(/[\/／,、;；・]|\s+hoặc\s+/).map(p => kataToHira(clean(p))).filter(Boolean);
    return [full, ...parts.filter(p => p !== full)];
  }

  function matches(typed, hiragana) {
    const raw = kataToHira(clean(typed));
    if (!raw) return false;
    const candidates = new Set([raw, convert(typed, false), convert(typed, true)]);
    return readings(hiragana).some(r => candidates.has(r));
  }

  const api = { clean, toHiragana, kataToHira, readings, matches };
  root.KanjiRomaji = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
