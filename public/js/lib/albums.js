/**
 * Album flashcard (bản 2.4) — bộ từ riêng do người học tự tạo. UMD: window.N3Albums
 *
 * bundle.albums = {
 *   [albumId "a_…"]: {
 *     c:    lúc tạo (giây),
 *     del:  0 | lúc xoá (giây)  — album đã xoá giữ lại "vỏ" (tombstone) để thiết bị khác không làm nó sống lại,
 *     ids:  { [vocabId]: +t | -t }  — t = giây lúc đổi; số dương = có trong album, số âm = đã gỡ khỏi album,
 *     name: [tên, t]
 *   }
 * }
 *
 * Gộp nhiều thiết bị theo TỪNG TRƯỜNG, TỪNG TỪ (không theo cả album) → máy A thêm từ X, máy B thêm từ Y thì có cả hai:
 * - c: lấy lúc tạo sớm nhất · del: lấy lớn nhất (đã xoá là xoá luôn, không có "khôi phục")
 * - name: bản đổi gần nhất thắng · ids[từ]: |t| lớn hơn thắng (hoà: số dương thắng)
 * Gộp đối xứng và làm lại nhiều lần không đổi (idempotent).
 *
 * Album KHÔNG tạo thẻ SRS: thẻ chỉ sinh ra khi người học chấm từ đó lần đầu (pages/flash-dict.js).
 */
(function (root) {
  'use strict';

  /** albums: số album đang dùng · words: từ / album · total: tổng từ của mọi album · keys: tổng khoá ids (cả từ đã gỡ) ·
   *  tombs: số album đã xoá giữ lại · name: độ dài tên · fresh: số từ mới tối đa mỗi lượt ôn album */
  const LIMITS = { albums: 30, words: 500, total: 3000, keys: 4000, tombs: 100, name: 60, fresh: 20 };
  const ID_RE = /^a_[a-z0-9_]{1,40}$/;
  const NO_NAME = 'Album không tên';

  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const posInt = x => (Number.isFinite(+x) && +x > 0 ? Math.floor(+x) : 0);
  const sec = ms => Math.floor((ms == null ? Date.now() : ms) / 1000);
  const okWord = id => typeof id === 'string' && id.length >= 1 && id.length <= 80;
  const jsonMax = (a, b) => (JSON.stringify(a) >= JSON.stringify(b) ? a : b);

  /** Tên: bỏ ký tự điều khiển, gộp khoảng trắng, tối đa 60 ký tự (đếm theo ký tự thật, không cắt đôi emoji) */
  function cleanName(s) {
    const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(t).slice(0, LIMITS.name).join('').trim();
  }

  // ---------------------------------------------------------------------------
  // Chuẩn hoá
  // ---------------------------------------------------------------------------
  function normAlbum(a) {
    if (!isObj(a)) return null;
    const c = posInt(a.c), del = posInt(a.del);
    if (del) return { c, del, ids: {}, name: ['', 0] };
    const ids = {};
    if (isObj(a.ids)) Object.keys(a.ids).sort().forEach(k => {
      const v = Math.trunc(+a.ids[k]);
      if (okWord(k) && Number.isFinite(v) && v !== 0) ids[k] = v;
    });
    const name = Array.isArray(a.name) && a.name.length === 2 ? [cleanName(a.name[0]), posInt(a.name[1])] : ['', 0];
    return { c, del: 0, ids, name };
  }

  function normalize(x) {
    const out = {};
    Object.keys(isObj(x) ? x : {}).filter(id => ID_RE.test(id)).sort().forEach(id => {
      const a = normAlbum(x[id]);
      if (a) out[id] = a;
    });
    // Album đã xoá: giữ 100 cái xoá gần nhất
    const tombs = Object.keys(out).filter(id => out[id].del).sort((p, q) => out[q].del - out[p].del || (p < q ? -1 : 1));
    tombs.slice(LIMITS.tombs).forEach(id => { delete out[id]; });
    // Quá nhiều khoá ids: bỏ các từ "đã gỡ" cũ nhất (không bao giờ bỏ từ đang có trong album)
    let keys = 0;
    Object.values(out).forEach(a => { keys += Object.keys(a.ids).length; });
    if (keys > LIMITS.keys) {
      const removed = [];
      Object.keys(out).forEach(id => Object.keys(out[id].ids).forEach(w => { const v = out[id].ids[w]; if (v < 0) removed.push([-v, id, w]); }));
      removed.sort((p, q) => p[0] - q[0] || (p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : p[2] < q[2] ? -1 : 1));
      for (const [, id, w] of removed) { if (keys <= LIMITS.keys) break; delete out[id].ids[w]; keys--; }
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Gộp (đối xứng, idempotent)
  // ---------------------------------------------------------------------------
  function mergeAlbum(x, y) {
    if (!x) return y;
    if (!y) return x;
    const ids = {};
    new Set([...Object.keys(x.ids), ...Object.keys(y.ids)]).forEach(w => {
      const p = x.ids[w], q = y.ids[w];
      ids[w] = p === undefined ? q : q === undefined ? p : Math.abs(p) !== Math.abs(q) ? (Math.abs(p) > Math.abs(q) ? p : q) : Math.max(p, q);
    });
    return {
      c: x.c && y.c ? Math.min(x.c, y.c) : x.c || y.c,
      del: Math.max(x.del, y.del),
      ids,
      name: x.name[1] !== y.name[1] ? (x.name[1] > y.name[1] ? x.name : y.name) : jsonMax(x.name, y.name)
    };
  }

  function merge(a, b) {
    const A = normalize(a), B = normalize(b), out = {};
    new Set([...Object.keys(A), ...Object.keys(B)]).forEach(id => { out[id] = mergeAlbum(A[id], B[id]); });
    return normalize(out);
  }

  // ---------------------------------------------------------------------------
  // Đọc
  // ---------------------------------------------------------------------------
  const get = (albums, id) => (albums && Object.prototype.hasOwnProperty.call(albums, id) && albums[id] && !albums[id].del ? albums[id] : null);
  const has = (album, wordId) => !!album && album.ids[wordId] > 0;
  /** Từ đang có trong album, thêm trước đứng trước */
  const activeIds = album => (album ? Object.keys(album.ids).filter(w => album.ids[w] > 0).sort((p, q) => album.ids[p] - album.ids[q] || (p < q ? -1 : 1)) : []);
  const count = album => (album ? Object.values(album.ids).filter(v => v > 0).length : 0);
  const displayName = album => (album && album.name[0]) || NO_NAME;
  /** Album đang dùng, tạo trước đứng trước: [{ id, name, c, count }] */
  function list(albums) {
    return Object.keys(albums || {}).filter(id => get(albums, id))
      .map(id => ({ id, name: displayName(albums[id]), c: albums[id].c, count: count(albums[id]) }))
      .sort((p, q) => p.c - q.c || (p.id < q.id ? -1 : 1));
  }
  const totalWords = albums => list(albums).reduce((s, a) => s + a.count, 0);

  // ---------------------------------------------------------------------------
  // Ghi (sửa trực tiếp bundle.albums đã chuẩn hoá). now: ms.
  // ---------------------------------------------------------------------------
  const tick = (prev, now) => Math.max(sec(now), (prev || 0) + 1);

  /** Tạo album → id, hoặc null nếu đã đủ 30 album */
  function create(albums, name, now, rnd) {
    if (list(albums).length >= LIMITS.albums) return null;
    const s = sec(now);
    const random = rnd || (() => Math.random().toString(36).slice(2, 5).padEnd(3, '0'));
    let id;
    do { id = 'a_' + s.toString(36) + '_' + String(random()).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6); } while (albums[id] || !ID_RE.test(id));
    albums[id] = { c: s, del: 0, ids: {}, name: [cleanName(name), s] };
    return id;
  }

  function rename(albums, id, name, now) {
    const a = get(albums, id);
    if (!a) return false;
    const n = cleanName(name);
    if (n === a.name[0]) return false;
    a.name = [n, tick(a.name[1], now)];
    return true;
  }

  function remove(albums, id, now) {
    const a = get(albums, id);
    if (!a) return false;
    albums[id] = { c: a.c, del: Math.max(sec(now), 1), ids: {}, name: ['', 0] };
    return true;
  }

  /** Thêm / gỡ 1 từ. Trả về true (đã đổi), false (không cần đổi) hoặc 'full' (album / tổng đã đủ) */
  function setWord(albums, id, wordId, on, now) {
    const a = get(albums, id);
    if (!a || !okWord(wordId)) return false;
    const cur = a.ids[wordId];
    if (!!on === cur > 0) return false;
    if (on && (count(a) >= LIMITS.words || totalWords(albums) >= LIMITS.total)) return 'full';
    const t = tick(Math.abs(cur || 0), now);
    a.ids[wordId] = on ? t : -t;
    return true;
  }

  /** Thêm nhiều từ (bỏ qua từ đã có). → { added, full: số từ không thêm được vì đã đủ } */
  function addMany(albums, id, wordIds, now) {
    const a = get(albums, id);
    let added = 0, full = 0;
    if (!a) return { added, full };
    // Đếm 1 lần (setWord đếm lại mỗi lần → chậm khi thêm vài trăm từ trên điện thoại)
    let mine = count(a), all = totalWords(albums);
    for (const w of new Set(wordIds)) {
      if (!okWord(w) || a.ids[w] > 0) continue;
      if (mine >= LIMITS.words || all >= LIMITS.total) { full++; continue; }
      a.ids[w] = tick(Math.abs(a.ids[w] || 0), now);
      added++; mine++; all++;
    }
    return { added, full };
  }

  const api = { LIMITS, NO_NAME, cleanName, normalize, merge, get, has, activeIds, count, displayName, list, totalWords, create, rename, remove, setWord, addMany };
  root.N3Albums = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
