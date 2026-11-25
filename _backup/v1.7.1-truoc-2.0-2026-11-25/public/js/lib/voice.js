/**
 * Chọn giọng đọc tiếng Nhật (Web Speech API): ưu tiên giọng NỮ tự nhiên — cách làm của app Luyện Kanji (bản 2.7).
 * iPhone / Mac: Kyoko, O-Ren…; Windows / Edge: Nanami, Haruka, Ayumi…; Android / Chrome: Google 日本語 (giọng nữ).
 * UMD: window.N3Voice
 */
(function (root) {
  'use strict';

  const FEMALE = /nanami|七海|kyoko|o-?ren|haruka|ayumi|sayaka|mizuki|shiori|mayu|aoi|google|flo|sandy|shelley|grandma/i;
  const MALE = /otoya|hattori|ichiro|keita|圭太|daichi|naoki|takumi|kenji|eddy|grandpa|reed|rocko/i;
  const NOVELTY = /eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i; // giọng vui của Apple, đọc kém tự nhiên

  const isJapanese = v => /^ja/i.test(String(v && v.lang || '').replace('_', '-'));

  function score(v) {
    const name = String(v && v.name || '');
    let s = 0;
    if (FEMALE.test(name)) s += 4;
    if (MALE.test(name)) s -= 8;
    if (NOVELTY.test(name)) s -= 3;
    if (/natural|online|premium|enhanced|nâng cao/i.test(name)) s += 2;
    return s;
  }

  /** Giọng tự động: giọng nữ tự nhiên nhất (hoà điểm thì giữ thứ tự của máy) */
  function auto(voices) {
    return (voices || []).filter(isJapanese).map((v, i) => [v, score(v), i])
      .sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0])[0] || null;
  }

  /** Giọng người dùng đã chọn (voiceURI) nếu máy này có, không thì giọng tự động */
  function pick(voices, preferredURI) {
    const ja = (voices || []).filter(isJapanese);
    return (preferredURI && ja.find(v => v.voiceURI === preferredURI)) || auto(ja);
  }

  const api = { score, auto, pick, isJapanese };
  root.N3Voice = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
