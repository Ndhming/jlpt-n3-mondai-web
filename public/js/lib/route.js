/**
 * Địa chỉ của từng màn hình (web vẫn là một trang duy nhất): '#/practice', '#/island/2', '#/path/stage/<id>'…
 * Chỉ đổi qua lại giữa chuỗi hash và { page, parts }. Lịch sử Back / Forward ở core/router.js.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.N3Route = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const PAGES = ['home', 'practice', 'island', 'quiz', 'results', 'path', 'flash', 'kanji', 'dict', 'garden', 'stats', 'settings', 'crew', 'boss', 'rank'];

  function format(page, parts) {
    if (page === 'home') return '#/';
    return '#/' + [page].concat(parts || []).map(p => encodeURIComponent(String(p))).join('/');
  }

  /** → { page, parts: string[] } hoặc null khi địa chỉ sai */
  function parse(hash) {
    const h = String(hash || '');
    if (h === '' || h === '#' || h === '#/') return { page: 'home', parts: [] };
    if (!h.startsWith('#/')) return null;
    let seg;
    try { seg = h.slice(2).replace(/\/$/, '').split('/').map(decodeURIComponent); } catch { return null; }
    if (!PAGES.includes(seg[0]) || seg.some(s => !s)) return null;
    return { page: seg[0], parts: seg.slice(1) };
  }

  /** Màn phụ tạm thời: rời đi thì không để lại trong lịch sử (Back không quay lại ván / lượt đã xong) */
  const TRANSIENT = [/^#\/path\/(words\/|next$)/, /^#\/kanji\/./, /^#\/flash\/./];
  const isTransient = hash => TRANSIENT.some(re => re.test(hash));

  /** Làm bài ↔ Kết quả dùng chung một bước lịch sử (Back từ Kết quả không quay lại bài đã nộp) */
  const RUN = ['#/quiz', '#/results'];
  const isSwap = (from, to) => from !== to && RUN.includes(from) && RUN.includes(to);

  return { PAGES, format, parse, isTransient, isSwap };
});
