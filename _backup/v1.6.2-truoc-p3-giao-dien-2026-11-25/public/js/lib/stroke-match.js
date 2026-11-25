/**
 * Chấm nét tự viết Kanji so với nét mẫu KanjiVG — logic thuần, không cần DOM. UMD: window.N3StrokeMatch / require().
 * Hệ toạ độ chung: khung KanjiVG 109×109 (giao diện tự đổi toạ độ canvas sang hệ này trước khi gọi matchStroke).
 */
(function (root) {
  'use strict';

  const BOX = 109;

  /** Ngưỡng chấm — để riêng cho dễ chỉnh. Đơn vị độ dài: phần của cạnh khung (109). */
  const NGUONG = {
    diem: 32,            // số điểm lấy mẫu mỗi nét
    dauCuoi: 0.18,       // điểm đầu / cuối lệch tối đa 18% khung
    goc: 45,             // hướng tổng (đầu → cuối) lệch tối đa, độ
    daiMin: 0.5,         // độ dài nét vẽ / nét mẫu
    daiMax: 1.8,
    tb: 0.11,            // khoảng cách trung bình giữa 2 nét sau khi lấy mẫu
    netNgan: 0.2,        // nét mẫu ngắn hơn 20% khung = nét chấm / ngắn → dùng ngưỡng nới bên dưới
    ngan: { dauCuoi: 0.24, goc: 75, daiMin: 0.3, daiMax: 3, tb: 0.15 },
    vectorNho: 0.06,     // nét mẫu có đầu–cuối gần nhau hơn 6% khung → bỏ qua kiểm tra góc
    lamMuot: 2,          // bán kính trung bình trượt khi đo độ dài nét vẽ (bớt run tay)
    thuTu: 0.6           // nét vẽ gần một nét chưa tới lượt hơn (< 60% khoảng cách tới nét đang cần) → sai thứ tự
  };

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function polyLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    return len;
  }

  /** Lấy mẫu lại đường gấp khúc thành n điểm cách đều theo độ dài */
  function resample(points, n) {
    const count = n || NGUONG.diem;
    const pts = (points || []).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)).map(p => ({ x: p.x, y: p.y }));
    if (!pts.length) return [];
    const total = polyLength(pts);
    if (pts.length === 1 || total === 0) return Array.from({ length: count }, () => ({ x: pts[0].x, y: pts[0].y }));
    const step = total / (count - 1);
    const out = [{ x: pts[0].x, y: pts[0].y }];
    let need = step;          // độ dài còn thiếu tới điểm mẫu kế tiếp
    for (let i = 1; i < pts.length && out.length < count - 1; i++) {
      let a = pts[i - 1];
      const b = pts[i];
      let seg = dist(a, b);
      while (seg >= need && out.length < count - 1) {
        const t = need / seg;
        const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        out.push(p);
        a = p;
        seg -= need;
        need = step;
      }
      need -= seg;
    }
    const last = pts[pts.length - 1];
    while (out.length < count) out.push({ x: last.x, y: last.y });
    return out;
  }

  /* ---------- Đọc đường SVG (M L H V C S Q T Z, chữ hoa và thường) ---------- */

  function tokenize(d) {
    const re = /([MmLlHhVvCcSsQqTtZz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
    const out = [];
    let m;
    while ((m = re.exec(d))) out.push(m[1] ? m[1] : parseFloat(m[2]));
    return out;
  }

  const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 };

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y
    };
  }

  /** Đường SVG → các điểm dày đặc (chưa cách đều) */
  function flatten(d, perCurve) {
    const STEPS = perCurve || 16;
    const tk = tokenize(String(d || ''));
    const pts = [];
    let i = 0;
    let cmd = null;
    let cur = { x: 0, y: 0 };
    let start = { x: 0, y: 0 };
    let lastCtrl = null;      // điểm điều khiển cuối (cho S / T)
    let lastType = '';
    const curveTo = (c1, c2, end) => {
      for (let s = 1; s <= STEPS; s++) pts.push(cubic(cur, c1, c2, end, s / STEPS));
    };
    while (i < tk.length) {
      if (typeof tk[i] === 'string') cmd = tk[i++];
      else if (!cmd) { i++; continue; }
      const up = cmd.toUpperCase();
      const rel = cmd !== up;
      const n = ARGS[up];
      if (n === undefined) { i++; continue; }
      if (up === 'Z') {
        pts.push({ x: start.x, y: start.y });
        cur = { x: start.x, y: start.y };
        lastType = 'Z';
        continue;
      }
      const a = tk.slice(i, i + n);
      if (a.length < n || a.some(v => typeof v !== 'number')) break;
      i += n;
      const ox = rel ? cur.x : 0;
      const oy = rel ? cur.y : 0;
      const P = (x, y) => ({ x: ox + x, y: oy + y });
      if (up === 'M') {
        cur = P(a[0], a[1]);
        start = { x: cur.x, y: cur.y };
        pts.push({ x: cur.x, y: cur.y });
        cmd = rel ? 'l' : 'L';   // số tiếp theo sau M là L ngầm
        lastType = 'M';
      } else if (up === 'L' || up === 'H' || up === 'V') {
        const end = up === 'L' ? P(a[0], a[1]) : up === 'H' ? { x: ox + a[0], y: cur.y } : { x: cur.x, y: oy + a[0] };
        pts.push(end);
        cur = end;
        lastType = 'L';
      } else if (up === 'C') {
        const c1 = P(a[0], a[1]), c2 = P(a[2], a[3]), end = P(a[4], a[5]);
        curveTo(c1, c2, end);
        lastCtrl = c2; cur = end; lastType = 'C';
      } else if (up === 'S') {
        const c1 = lastType === 'C' && lastCtrl ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y } : { x: cur.x, y: cur.y };
        const c2 = P(a[0], a[1]), end = P(a[2], a[3]);
        curveTo(c1, c2, end);
        lastCtrl = c2; cur = end; lastType = 'C';
      } else if (up === 'Q' || up === 'T') {
        const q = up === 'Q' ? P(a[0], a[1])
          : (lastType === 'Q' && lastCtrl ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y } : { x: cur.x, y: cur.y });
        const end = up === 'Q' ? P(a[2], a[3]) : P(a[0], a[1]);
        // bậc 2 → bậc 3
        const c1 = { x: cur.x + 2 / 3 * (q.x - cur.x), y: cur.y + 2 / 3 * (q.y - cur.y) };
        const c2 = { x: end.x + 2 / 3 * (q.x - end.x), y: end.y + 2 / 3 * (q.y - end.y) };
        curveTo(c1, c2, end);
        lastCtrl = q; cur = end; lastType = 'Q';
      }
    }
    return pts;
  }

  /** Đường KanjiVG (thuộc tính d) → n điểm cách đều trong hệ 109×109 */
  function pathToPoints(d, n) {
    return resample(flatten(d), n || NGUONG.diem);
  }

  /* ---------- Chấm nét ---------- */

  function smooth(pts, r) {
    if (!r || pts.length < 3) return pts;
    return pts.map((_, i) => {
      let sx = 0, sy = 0, c = 0;
      for (let j = Math.max(0, i - r); j <= Math.min(pts.length - 1, i + r); j++) { sx += pts[j].x; sy += pts[j].y; c++; }
      return { x: sx / c, y: sy / c };
    });
  }

  function angleBetween(a, b) {
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (!la || !lb) return 0;
    const cos = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (la * lb)));
    return Math.acos(cos) * 180 / Math.PI;
  }

  /**
   * So nét người viết với nét mẫu (cùng hệ 109×109).
   * @returns {{ok:boolean, score:number, reason:(null|'vi-tri'|'huong'|'hinh-dang'|'qua-ngan')}}
   */
  function matchStroke(userPts, refPts, opts) {
    const T = Object.assign({}, NGUONG, opts || {});
    const n = T.diem;
    const ref = refPts && refPts.length === n ? refPts : resample(refPts, n);
    const user = resample(userPts, n);
    const fail = reason => ({ ok: false, score: 0, reason });
    if (!ref.length) return fail('hinh-dang');
    if (!user.length) return fail('qua-ngan');

    const refLen = polyLength(ref);
    const short = refLen < T.netNgan * BOX;
    const L = short ? Object.assign({}, T, T.ngan) : T;
    const userLen = polyLength(smooth(user, T.lamMuot));
    const ratio = refLen ? userLen / refLen : 1;

    if (ratio < L.daiMin) return fail('qua-ngan');

    const rs = ref[0], re = ref[n - 1], us = user[0], ue = user[n - 1];
    const dS = dist(us, rs), dE = dist(ue, re);
    const lim = L.dauCuoi * BOX;
    // vẽ ngược: đầu người viết nằm ở cuối nét mẫu và ngược lại
    if ((dS > lim || dE > lim) && dist(us, re) <= lim && dist(ue, rs) <= lim) return fail('huong');
    if (dS > lim || dE > lim) return fail('vi-tri');

    const refVec = { x: re.x - rs.x, y: re.y - rs.y };
    const userVec = { x: ue.x - us.x, y: ue.y - us.y };
    if (Math.hypot(refVec.x, refVec.y) >= T.vectorNho * BOX && angleBetween(refVec, userVec) > L.goc) return fail('huong');

    if (ratio > L.daiMax) return fail('hinh-dang');

    let sum = 0;
    for (let i = 0; i < n; i++) sum += dist(user[i], ref[i]);
    const mean = sum / n;
    const tbLim = L.tb * BOX;
    if (mean > tbLim) return fail('hinh-dang');

    const pos = 1 - (dS + dE) / (2 * lim);
    const shape = 1 - mean / tbLim;
    const score = Math.round(Math.max(0, Math.min(1, 0.4 * pos + 0.6 * shape)) * 100) / 100;
    return { ok: true, score, reason: null };
  }

  function meanDist(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += dist(a[i], b[i]);
    return sum / a.length;
  }

  /**
   * Chấm nét thứ `index` của một chữ (refs = các nét mẫu đã lấy mẫu, đúng thứ tự).
   * Thêm kiểm tra thứ tự: nét vẽ giống hẳn một nét CHƯA tới lượt (vd 3 nét ngang của 言) hơn nét đang cần → sai 'vi-tri'.
   */
  function matchInKanji(userPts, refs, index, opts) {
    const T = Object.assign({}, NGUONG, opts || {});
    const ref = refs[index];
    const res = matchStroke(userPts, ref, opts);
    if (!res.ok) return res;
    const user = resample(userPts, T.diem);
    const own = meanDist(user, resample(ref, T.diem));
    for (let j = index + 1; j < refs.length; j++) {
      const other = resample(refs[j], T.diem);
      if (matchStroke(user, other, opts).ok && meanDist(user, other) < own * T.thuTu) {
        return { ok: false, score: 0, reason: 'vi-tri', giongNet: j };
      }
    }
    return res;
  }

  /** Số sao khi xong chữ: 0 lỗi 3★, ≤2 lỗi 2★, còn lại 1★ */
  function stars(mistakes) {
    return mistakes <= 0 ? 3 : mistakes <= 2 ? 2 : 1;
  }

  const api = { BOX, NGUONG, pathToPoints, resample, matchStroke, matchInKanji, stars, _flatten: flatten, _polyLength: polyLength };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.N3StrokeMatch = api;
})(typeof window !== 'undefined' ? window : globalThis);
