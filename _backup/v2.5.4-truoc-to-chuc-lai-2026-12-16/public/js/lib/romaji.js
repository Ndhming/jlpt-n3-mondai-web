/** Kana → Romaji (Hepburn, giống bản mẫu) để tra từ điển bằng romaji. UMD: window.N3Romaji */
(function (root) {
  'use strict';

  const HEPBURN = ('あ:a い:i う:u え:e お:o か:ka き:ki く:ku け:ke こ:ko さ:sa し:shi す:su せ:se そ:so た:ta ち:chi つ:tsu て:te と:to ' +
    'な:na に:ni ぬ:nu ね:ne の:no は:ha ひ:hi ふ:fu へ:he ほ:ho ま:ma み:mi む:mu め:me も:mo や:ya ゆ:yu よ:yo ら:ra り:ri る:ru れ:re ろ:ro ' +
    'わ:wa を:o ん:n が:ga ぎ:gi ぐ:gu げ:ge ご:go ざ:za じ:ji ず:zu ぜ:ze ぞ:zo だ:da ぢ:ji づ:zu で:de ど:do ば:ba び:bi ぶ:bu べ:be ぼ:bo ' +
    'ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po しゃ:sha しゅ:shu しょ:sho ちゃ:cha ちゅ:chu ちょ:cho じゃ:ja じゅ:ju じょ:jo ぁ:a ぃ:i ぅ:u ぇ:e ぉ:o ゔ:vu')
    .split(' ').reduce((map, pair) => { const [a, b] = pair.split(':'); map[a] = b; return map; }, {});

  function kataToHira(str) {
    return String(str || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  }

  function toRomaji(reading) {
    const letters = [...kataToHira(String(reading || '').replace(/[()（）～〜~・\s]/g, ''))];
    let result = '';
    let geminate = false;
    for (let i = 0; i < letters.length; i++) {
      const c = letters[i], next = letters[i + 1];
      if (c === 'っ') { geminate = true; continue; }
      if (c === 'ー') { result += (result.match(/[aeiou]$/) || [''])[0]; continue; }
      let part = HEPBURN[c + next];
      if (part) i++;
      else if ('ゃゅょ'.includes(next || ' ') && HEPBURN[c] && HEPBURN[c].endsWith('i')) {
        part = HEPBURN[c].slice(0, -1) + 'y' + ({ ゃ: 'a', ゅ: 'u', ょ: 'o' }[next]);
        i++;
      } else part = HEPBURN[c] || c;
      if (c === 'ん' && next && 'あいうえおやゆよ'.includes(next)) part = "n'";
      if (geminate) result += part.startsWith('ch') ? 't' : part[0];
      result += part;
      geminate = false;
    }
    return result;
  }

  const api = { toRomaji, kataToHira };
  root.N3Romaji = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
