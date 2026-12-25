/**
 * iOS Widget (Scriptable 1.8+ · Option 1 có 3 Tab + Option 3 Smart Stack) — logic thuần UMD.
 * - Tạo & kiểm tra mã token bí mật `w_<32 hex>` cho collection Firestore `widget_snapshots/{token}`.
 * - Trích xuất dữ liệu học nhẹ & không chứa PII: nhân vật, lửa Streak, Từ vựng hôm nay,
 *   lịch sử câu user đã từng làm (ưu tiên câu hay sai từ bundle.q), và các Album Flashcard + bộ mặc định N3.
 * - Sinh sẵn mã nguồn Scriptable `HaiTrinhN3-Widget.js` tự đổi Sáng/Tối theo iOS.
 */
(function (root) {
  'use strict';

  const req = name => (typeof require === 'function' ? require(name) : null);
  const U = root.N3Util || req('./util.js');
  const P = root.N3Progress || req('./progress.js');
  const A = root.N3Albums || req('./albums.js');

  const TOKEN_RE = /^w_[a-f0-9]{24,48}$/;
  const MAX_SNAPSHOT_BYTES = 180000;
  const MAX_WORDS = 30;
  const MAX_QUIZ = 60;
  const MAX_ALBUMS = 10;
  const MAX_CARDS_PER_DECK = 36;
  const WIDGET_MIN_SEC = 1800; // 30 phút học thực
  const WIDGET_MIN_Q = 20;     // hoặc 20 câu đã làm

  const INVITE_LINES = {
    luffy: 'Học chăm quá trời luôn! Đặt mình ra màn hình chính iPhone đi — mở máy là thấy ngay Từ hôm nay, Câu đã học và Flashcard lật cái vèo luôn nè~ ♪',
    zoro: 'Rèn luyện đều đặn lắm. Đặt Widget lên màn hình chính iPhone để mỗi lúc mở máy là chém gọn vài từ N3 và câu cũ ngay lập tức.',
    nami: 'Ôi chăm ghê luôn đó~ Gắn Widget ra màn hình chính iPhone đi, mở máy cái là gom từ vựng hôm nay, câu đã làm với Flashcard siêu tiện nha~',
    usopp: 'Thuyền trưởng Usopp báo tin vui! Đặt mình ra màn hình chính iPhone đi — chấm đáp án câu cũ với lật Flashcard ngay ngoài màn hình cực ngầu~',
    sanji: 'Học hăng say vậy xứng đáng một đặc quyền nhỏ~ Đặt Widget lên màn hình chính iPhone để rảnh tay là nhâm nhi vài từ N3 và lật thẻ nha~',
    chopper: 'Waa… bạn học chăm quá đi~ ♪ Đặt mình ra màn hình chính iPhone nhé, mở máy là mình hiện ra cùng từ hôm nay với Flashcard liền nè!',
    robin: 'Fufufu, nhịp học của bạn thật ấn tượng. Thêm Widget lên màn hình chính iPhone sẽ giúp bạn lướt qua từ mới, câu từng làm và Flashcard thật nhẹ nhàng.',
    franky: 'SUUUPER chăm chỉ luôn!! Gắn ngay Widget ra màn hình chính iPhone đi — 3 Tab tương tác chấm câu & lật thẻ ngay tại chỗ cực đã!! ★',
    brook: 'Yohohoho~ Học đều quá đi mất ♪ Đặt Widget ra màn hình chính iPhone để mỗi lần mở máy là ngân nga vài từ N3 và lật thẻ cùng mình nhé~'
  };

  const CREW_IDS = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook'];
  const LEGACY_CREW = {
    chiikawa: 'luffy',
    hachiware: 'chopper',
    usagi: 'usopp',
    momonga: 'nami',
    kurimanju: 'sanji',
    rakko: 'zoro'
  };
  const CREW_CHEERS = {
    luffy: 'Cố lên nhé! ♪',
    zoro: 'Tập trung nào.',
    nami: 'Gom thêm berry~',
    usopp: 'Chuyện nhỏ thôi~',
    sanji: 'Ôn xong uống trà~',
    chopper: 'Cùng ôn mỗi ngày♪',
    robin: 'Thú vị lắm đấy.',
    franky: 'SUUUPER!! ★',
    brook: 'Yohohoho~ ♪'
  };

  function isValidToken(token) {
    return typeof token === 'string' && TOKEN_RE.test(token);
  }

  function generateToken(customBytes) {
    let bytes;
    if (customBytes && customBytes.length >= 16) {
      bytes = customBytes.slice(0, 16);
    } else if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
      bytes = new Uint8Array(16);
      root.crypto.getRandomValues(bytes);
    } else if (typeof require === 'function') {
      bytes = require('crypto').randomBytes(16);
    } else {
      bytes = new Uint8Array(16);
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let hex = '';
    for (let i = 0; i < 16; i++) hex += Number(bytes[i]).toString(16).padStart(2, '0');
    return 'w_' + hex;
  }

  function flameTier(streak) {
    const v = Math.max(0, Math.floor(Number(streak) || 0));
    if (v >= 30) return 5;
    if (v >= 14) return 4;
    if (v >= 7) return 3;
    if (v >= 3) return 2;
    if (v >= 1) return 1;
    return 0;
  }

  function resolveCrew(id) {
    const k = String(id || '').toLowerCase();
    if (CREW_IDS.includes(k)) return k;
    if (LEGACY_CREW[k]) return LEGACY_CREW[k];
    return 'luffy';
  }

  function activeCrewOf(bundle) {
    const c = bundle && bundle.game && bundle.game.crew && bundle.game.crew.active && bundle.game.crew.active[0];
    if (c && CREW_IDS.includes(c)) return c;
    const comp = bundle && bundle.game && bundle.game.companion && bundle.game.companion[0];
    return resolveCrew(comp);
  }

  function cleanReading(s) {
    return String(s || '').replace(/[()（）]/g, '').trim();
  }

  function packWord(v) {
    if (!v) return null;
    const ex0 = Array.isArray(v.examples) && v.examples[0] ? v.examples[0] : null;
    return {
      id: String(v.id || ''),
      k: String(v.kanji || ''),
      r: cleanReading(v.reading || ''),
      hv: String(v.hanViet || ''),
      m: String(v.meaning || ''),
      ex: ex0 && ex0.ja ? String(ex0.ja).slice(0, 72) : '',
      exVi: ex0 && ex0.vi ? String(ex0.vi).slice(0, 88) : '',
      md: Number(v.mondai) || 0
    };
  }

  function pickDefaultWords(db, max) {
    const limit = Math.max(1, Number(max) || MAX_WORDS);
    if (!db || !db.vocab || !db.vocab.size) return [];
    const all = [...db.vocab.values()];
    // Ưu tiên từ có ví dụ + âm Hán Việt, trải đều các Mondai
    const scored = all.map((v, idx) => ({
      v,
      idx,
      score: (v.examples && v.examples.length ? 4 : 0) + (v.hanViet ? 2 : 0) + (v.years && v.years.length ? 1 : 0)
    }));
    scored.sort((a, b) => b.score - a.score || (a.v.mondai - b.v.mondai) || (a.idx - b.idx));
    const byM = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const item of scored) {
      const m = item.v.mondai;
      if (byM[m]) byM[m].push(item.v);
    }
    const out = [];
    const seen = new Set();
    let round = 0;
    while (out.length < limit) {
      let added = false;
      for (const m of [3, 1, 2, 4, 5]) {
        const arr = byM[m];
        if (arr && arr[round]) {
          const w = arr[round];
          if (!seen.has(w.id)) {
            seen.add(w.id);
            out.push(packWord(w));
            added = true;
            if (out.length >= limit) break;
          }
        }
      }
      if (!added) break;
      round++;
    }
    return out;
  }

  function pickWordPool(bundle, db, max) {
    const limit = Math.max(1, Number(max) || MAX_WORDS);
    if (!db || !db.vocab || !db.vocab.size) return [];
    const out = [];
    const seen = new Set();
    // Ưu tiên từ đang nằm trong SRS hoặc từ liên kết với các câu đã học (có ví dụ càng tốt)
    const srsIds = Object.keys((bundle && bundle.srs) || {}).filter(id => db.vocab.has(id));
    srsIds.sort((a, b) => ((bundle.srs[a].d || 0) - (bundle.srs[b].d || 0)) || (a < b ? -1 : 1));
    for (const id of srsIds) {
      if (out.length >= Math.floor(limit / 2)) break;
      const v = db.vocab.get(id);
      if (v && !seen.has(v.id)) {
        seen.add(v.id);
        out.push(packWord(v));
      }
    }
    for (const w of pickDefaultWords(db, limit * 2)) {
      if (out.length >= limit) break;
      if (!seen.has(w.id)) {
        seen.add(w.id);
        out.push(w);
      }
    }
    return out;
  }

  function packQuestion(q, stats, db) {
    const v = q.vocab && db && db.vocab ? db.vocab.get(q.vocab) : null;
    return {
      id: String(q.id),
      md: Number(q.mondai) || 1,
      p: String(q.prompt || '').slice(0, 140),
      t: String(q.target || ''),
      ch: (Array.isArray(q.choices) ? q.choices.slice(0, 4) : []).map(c => String(c || '')),
      ans: Math.max(1, Math.min(4, Number(q.answer) || 1)),
      w: stats ? stats.wrong : 0,
      n: stats ? stats.n : 0,
      ok: stats ? !!stats.ok : false,
      vi: String(q.vi || '').slice(0, 110),
      hv: v && v.hanViet ? String(v.hanViet) : '',
      m: v && v.meaning ? String(v.meaning).slice(0, 64) : ''
    };
  }

  /**
   * Trích các câu user ĐÃ TỪNG LÀM từ bundle.q, sắp xếp theo độ ưu tiên ôn lại:
   * 1. Lần gần nhất sai (!ok) hoặc từng sai nhiều (wrong > 0)
   * 2. Tỷ lệ sai cao hơn (wrong / n)
   * 3. Lâu chưa ôn hơn (last nhỏ hơn)
   */
  function extractStudiedQuestions(bundle, db, max) {
    const limit = Math.max(1, Number(max) || MAX_QUIZ);
    if (!bundle || !bundle.q || !db || !db.questions) return [];
    const rows = [];
    for (const qid of Object.keys(bundle.q)) {
      const q = db.questions.get(qid);
      if (!q || !Array.isArray(q.choices) || q.choices.length < 4) continue;
      const st = P.qStats(bundle, qid);
      if (!st || st.n <= 0) continue;
      rows.push({ q, st });
    }
    rows.sort((a, b) => {
      const aBadNow = a.st.ok ? 0 : 1;
      const bBadNow = b.st.ok ? 0 : 1;
      if (bBadNow !== aBadNow) return bBadNow - aBadNow;
      if (b.st.wrong !== a.st.wrong) return b.st.wrong - a.st.wrong;
      const aRatio = a.st.wrong / Math.max(1, a.st.n);
      const bRatio = b.st.wrong / Math.max(1, b.st.n);
      if (bRatio !== aRatio) return bRatio - aRatio;
      if (a.st.last !== b.st.last) return a.st.last - b.st.last;
      return a.q.id < b.q.id ? -1 : 1;
    });
    return rows.slice(0, limit).map(r => packQuestion(r.q, r.st, db));
  }

  /**
   * Rổ câu cho tab Câu hỏi: 30 câu vừa sai (g 'w'), 18 câu quá 7 ngày chưa gặp ('o'), 12 câu còn lại ('r').
   * Nhóm nào thiếu thì các nhóm kia bù cho đủ. Widget bốc ngẫu nhiên trong rổ này nên không cần mạng khi đổi câu.
   */
  function pickQuizPool(bundle, db, now) {
    const groups = { w: [], o: [], r: [] };
    for (const q of extractStudiedQuestions(bundle, db, Infinity)) {
      const g = !q.ok ? 'w' : now - P.qStats(bundle, q.id).last > 7 * U.DAY ? 'o' : 'r';
      groups[g].push(Object.assign(q, { g }));
    }
    const out = [];
    for (const [g, n] of [['w', 30], ['o', 18], ['r', 12]]) out.push(...groups[g].splice(0, n));
    out.push(...groups.w, ...groups.o, ...groups.r);
    return out.slice(0, MAX_QUIZ);
  }

  function pickStarterQuestions(db, max) {
    const limit = Math.max(1, Number(max) || 15);
    if (!db || !db.questions || !db.questions.size) return [];
    const out = [];
    for (const q of db.questions.values()) {
      if (!Array.isArray(q.choices) || q.choices.length < 4) continue;
      out.push(packQuestion(q, null, db));
      if (out.length >= limit) break;
    }
    return out;
  }

  function buildDecks(bundle, db) {
    const decks = [];
    if (bundle && bundle.albums && A && typeof A.list === 'function' && db && db.vocab) {
      const albums = A.list(bundle.albums).slice(0, MAX_ALBUMS);
      for (const alb of albums) {
        const rawAlb = A.get(bundle.albums, alb.id);
        const ids = A.activeIds(rawAlb);
        const cards = [];
        for (const wid of ids) {
          const v = db.vocab.get(wid);
          if (v) {
            cards.push(packWord(v));
            if (cards.length >= MAX_CARDS_PER_DECK) break;
          }
        }
        if (cards.length) {
          decks.push({ id: alb.id, name: alb.name, isDefault: false, cards });
        }
      }
    }
    const defCards = pickDefaultWords(db, 30);
    decks.push({ id: 'default', name: 'Bộ N3 cốt lõi', isDefault: true, cards: defCards });
    return decks;
  }

  function buildSnapshot(bundle, db, opts) {
    const o = opts || {};
    const now = o.now != null ? o.now : Date.now();
    const b = P.normalize(bundle || P.empty());
    const today = U.dayKey(now);
    const day = P.dayTotals(b, today);
    const active = P.activeDays(b);
    const streak = U.streak(active, new Date(now));
    const crew = activeCrewOf(b);
    const studiedAll = pickQuizPool(b, db, now);
    const studiedCount = Object.keys(b.q || {}).filter(id => {
      const st = P.qStats(b, id);
      return st && st.n > 0 && (!db || !db.questions || db.questions.has(id));
    }).length;
    const quizIsSample = studiedAll.length === 0;
    const quizPool = quizIsSample ? pickStarterQuestions(db, 15) : studiedAll;
    const wordPool = pickWordPool(b, db, MAX_WORDS);
    const decks = buildDecks(b, db);
    const prefAlbum = P.widgetPrefs ? P.widgetPrefs(b).album : '';
    const hasPref = prefAlbum && decks.some(d => d.id === prefAlbum);
    const defaultAlbum = hasPref ? prefAlbum : (decks[0] ? decks[0].id : 'default');

    const snap = {
      v: 1,
      updatedAt: Math.round(now),
      name: (P.profileName && P.profileName(b)) || 'Thuyền trưởng',
      crew,
      cheer: CREW_CHEERS[crew] || CREW_CHEERS.luffy,
      streak,
      flameTier: flameTier(streak),
      lastDay: [...active].filter(d => d <= today).sort().pop() || '', // widget tự đưa chuỗi về 0 khi bỏ học
      todayDone: day.a || 0,
      todayGoal: (b.settings && b.settings.goal) || 20,
      studiedCount,
      quizIsSample,
      wordPool,
      quizPool,
      defaultAlbum,
      decks
    };

    // Đảm bảo kích thước luôn nhỏ gọn dưới MAX_SNAPSHOT_BYTES
    while (JSON.stringify(snap).length > MAX_SNAPSHOT_BYTES && snap.quizPool.length > 20) {
      snap.quizPool.pop();
    }
    while (JSON.stringify(snap).length > MAX_SNAPSHOT_BYTES && snap.decks.length > 2) {
      const idx = snap.decks.findIndex(d => !d.isDefault && d.id !== snap.defaultAlbum);
      if (idx < 0) break;
      snap.decks.splice(idx, 1);
    }
    return snap;
  }

  /**
   * 3 Preset test Widget trong Admin Sandbox:
   * - 'new'    : User mới chưa làm câu nào (Streak 0, lửa tắt, Tab 2 dùng câu mẫu, Tab 3 bộ mặc định)
   * - 'active' : Đang học (Streak 12, lửa bậc 3, 12 câu đã làm gồm câu hay sai, 2 Album mẫu)
   * - 'legend' : Streak 30 ngày lửa xanh huyền thoại bậc 5, Zoro, nhiều câu đã học + Album
   */
  function buildAdminPresetBundle(presetName, dev, db, now) {
    const base = now != null ? now : Date.now();
    const d = dev || 'adm';
    const b = P.empty();
    P.setOnboarded(b, true, base);

    if (presetName === 'new') {
      P.setProfileName(b, 'Tân thủ N3', base);
      return P.normalize(b);
    }

    const isLegend = presetName === 'legend';
    const streakDays = isLegend ? 30 : 12;
    P.setProfileName(b, isLegend ? 'Hải Tặc Vương N3' : 'Thuyền viên chăm chỉ', base);
    b.game.crew.active = [isLegend ? 'zoro' : 'luffy', base];

    for (let i = 0; i < streakDays; i++) {
      const dk = U.dayKey(base - i * U.DAY);
      P.addDaily(b, d, dk, 'a', 12);
      P.addDaily(b, d, dk, 'c', 10);
      P.addDaily(b, d, dk, 'sec', 900);
    }

    if (db && db.questions && db.questions.size) {
      const qs = [...db.questions.values()].slice(0, isLegend ? 20 : 12);
      qs.forEach((q, idx) => {
        const wrongChoice = q.answer === 1 ? 2 : 1;
        if (idx < 4) {
          P.recordAnswer(b, d, q.id, wrongChoice, false, base - (idx + 1) * 60000);
          P.recordAnswer(b, d, q.id, wrongChoice, false, base - idx * 30000);
        } else {
          P.recordAnswer(b, d, q.id, q.answer, true, base - (idx + 1) * 45000);
        }
      });
    }

    if (db && db.vocab && db.vocab.size && A && typeof A.create === 'function') {
      const vs = [...db.vocab.keys()];
      const a1 = A.create(b.albums, 'Từ hay sai N3', base);
      if (a1) A.addMany(b.albums, a1, vs.slice(0, 12), base);
      const a2 = A.create(b.albums, 'Kanji ưu tiên thi', base + 1000);
      if (a2) A.addMany(b.albums, a2, vs.slice(12, 24), base + 1000);
      if (a1) P.setWidgetPref(b, 'album', a1, base + 2000);
    }

    return P.normalize(b);
  }

  /**
   * Kiểm tra ngưỡng kích hoạt Popup mời khám phá Widget (chỉ hiện 1 lần duy nhất):
   * - Đủ >= 30 phút học thực (1800 giây) HOẶC >= 20 câu đã từng làm.
   * - Bỏ qua nếu đã xem rồi (widgetPromptSeen) hoặc đã bật mã Widget.
   */
  function shouldTriggerWidgetPrompt(bundle, localState) {
    if (localState && localState.widgetPromptSeen) return { show: false, reason: 'seen', minutes: 0, count: 0 };
    const b = P.normalize(bundle || P.empty());
    const wp = P.widgetPrefs ? P.widgetPrefs(b) : { token: '' };
    if (isValidToken(wp.token)) return { show: false, reason: 'enabled', minutes: 0, count: 0 };
    const totals = P.totals ? P.totals(b) : { sec: 0 };
    const sec = Number(totals.sec) || 0;
    const minutes = Math.floor(sec / 60);
    const count = Object.keys(b.q || {}).filter(id => {
      const st = P.qStats(b, id);
      return st && st.n > 0;
    }).length;
    if (sec >= WIDGET_MIN_SEC) return { show: true, reason: 'time', minutes, count };
    if (count >= WIDGET_MIN_Q) return { show: true, reason: 'questions', minutes, count };
    return { show: false, reason: 'below_threshold', minutes, count };
  }

  function widgetInviteCopy(crewId, triggerInfo) {
    const cid = resolveCrew(crewId);
    const info = triggerInfo || {};
    const badge = info.reason === 'questions'
      ? `🎉 Đã vượt mốc ${Math.max(WIDGET_MIN_Q, Number(info.count) || WIDGET_MIN_Q)} câu N3!`
      : `🎉 Mốc ${Math.max(30, Number(info.minutes) || 30)} phút ra khơi!`;
    return {
      crewId: cid,
      badge,
      title: 'Bạn biết app có Widget iPhone chưa?',
      body: INVITE_LINES[cid] || INVITE_LINES.luffy
    };
  }

  // ---------------------------------------------------------------------------
  // Bộ sinh mã nguồn Scriptable iOS (HaiTrinhN3-Widget.js)
  // Hỗ trợ CẢ Option 1 (1 Widget 3 Tab bấm tại chỗ) LẪN Option 3 (Smart Stack)
  // + Tự đổi Theme Sáng (kem ấm) / Tối (Biển Tảo Phát Sáng) theo iPhone
  // ---------------------------------------------------------------------------
  function generateScriptableCode(opts) {
    const o = opts || {};
    const appUrl = String(o.appUrl || 'https://jlpt-n3-mondai.web.app').replace(/\/+$/, '');
    const projectId = String(o.projectId || 'jlpt-n3-mondai');
    const token = isValidToken(o.token) ? o.token : '';
    const defaultAlbum = String(o.defaultAlbum || '');

    return `// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-orange; icon-glyph: compass;
/**
 * Chiikawa Hải Trình N3 — iOS Interactive Widget (Scriptable 1.8+ · iOS 17+)
 *
 * HAI CÁCH DÙNG (ô Parameter khi giữ widget -> Sửa tiện ích):
 * - Để trống → 1 widget cỡ Lớn có 3 tab: Từ vựng, Câu hỏi, Flashcard. CHẠM vào tên tab để đổi (iOS không cho vuốt bên trong widget).
 * - Bấm ▶ trong Scriptable: xem thử cả hai kiểu, tạo thẻ mới, xoá thẻ đã tạo.
 * - Muốn VUỐT: bấm ▶ → "Tạo 3 widget vuốt dọc", đặt 3 widget cỡ Lớn, mỗi widget chọn một script vừa tạo, rồi chồng lên nhau.
 *
 * BẮT BUỘC ĐỂ CHẠM ĐƯỢC NÚT (iOS 17+ / Scriptable 1.8+):
 * Nhấn giữ Widget → Sửa tiện ích → Khi tương tác (When Interacting) → chọn "Run Script".
 */

const CONFIG = {
  page: '', // trang cố định của kiểu vuốt dọc: 'vocab' | 'quiz' | 'flash' (▶ → Tạo 3 widget tự điền)
  appUrl: ${JSON.stringify(appUrl)},
  projectId: ${JSON.stringify(projectId)},
  token: ${JSON.stringify(token)},
  defaultAlbum: ${JSON.stringify(defaultAlbum)},
  cacheMinutes: 15
};

const DEMO_FALLBACK = {
  v: 1,
  isDemo: true,
  name: 'Thuyền trưởng',
  crew: 'luffy',
  cheer: 'Cố lên nhé! ♪',
  streak: 0,
  flameTier: 0,
  todayDone: 0,
  todayGoal: 20,
  studiedCount: 0,
  quizIsSample: true,
  defaultAlbum: 'default',
  wordPool: [
    { id: 'd1', k: '解決', r: 'かいけつ', hv: 'GIẢI QUYẾT', m: 'giải quyết, tháo gỡ', ex: '警察はその事件を解決した。', exVi: 'Cảnh sát đã giải quyết vụ án đó.', md: 3 },
    { id: 'd2', k: '想像', r: 'そうぞう', hv: 'TƯỞNG TƯỢNG', m: 'tưởng tượng', ex: '試験は想像よりやさしかった。', exVi: 'Kỳ thi dễ hơn tôi tưởng tượng.', md: 3 },
    { id: 'd3', k: '応募', r: 'おうぼ', hv: 'ỨNG MỘ', m: 'ứng tuyển, đăng ký dự thi', ex: 'コンクールに応募した。', exVi: 'Tôi đã đăng ký dự thi.', md: 3 },
    { id: 'd4', k: '努力', r: 'どりょく', hv: 'NỖ LỰC', m: 'nỗ lực, cố gắng', ex: '毎日少しずつ努力する。', exVi: 'Mỗi ngày nỗ lực thêm một chút.', md: 1 },
    { id: 'd5', k: '横断', r: 'おうだん', hv: 'HOÀNH ĐOẠN', m: 'băng qua, đi ngang qua', ex: '道路を横断するとき気をつけて。', exVi: 'Hãy cẩn thận khi băng qua đường.', md: 1 }
  ],
  quizPool: [
    { id: 'dq1', md: 1, p: '道路を横断するときは気をつけてください。', t: '横断', ch: ['おうだん', 'おうたん', 'よこだん', 'よこたん'], ans: 1, w: 0, n: 0, ok: false, vi: 'Hãy cẩn thận khi băng qua đường.', hv: 'HOÀNH ĐOẠN', m: 'băng qua' },
    { id: 'dq2', md: 1, p: '試験前にこの単語を全部覚えなければいけない。', t: '単語', ch: ['げいご', 'けいご', 'だんご', 'たんご'], ans: 4, w: 0, n: 0, ok: false, vi: 'Trước kỳ thi phải thuộc hết từ vựng này.', hv: 'ĐƠN NGỮ', m: 'từ vựng' },
    { id: 'dq3', md: 1, p: 'この劇場は500人の観客を収容できます。', t: '観客', ch: ['かんきゃく', 'かんがく', 'けんきゃく', 'けんがく'], ans: 1, w: 0, n: 0, ok: false, vi: 'Nhà hát này chứa được 500 khán giả.', hv: 'QUAN KHÁCH', m: 'khán giả' }
  ],
  decks: [
    {
      id: 'default',
      name: 'Bộ N3 cốt lõi',
      isDefault: true,
      cards: [
        { id: 'd2', k: '想像', r: 'そうぞう', hv: 'TƯỞNG TƯỢNG', m: 'tưởng tượng', ex: '試験は想像よりやさしかった。', exVi: 'Kỳ thi dễ hơn tôi tưởng tượng.', md: 3 },
        { id: 'd1', k: '解決', r: 'かいけつ', hv: 'GIẢI QUYẾT', m: 'giải quyết, tháo gỡ', ex: '警察はその事件を解決した。', exVi: 'Cảnh sát đã giải quyết vụ án đó.', md: 3 },
        { id: 'd3', k: '応募', r: 'おうぼ', hv: 'ỨNG MỘ', m: 'ứng tuyển, đăng ký dự thi', ex: 'コンクールに応募した。', exVi: 'Tôi đã đăng ký dự thi.', md: 3 }
      ]
    }
  ]
};

// Bảng màu Sáng (Hải Trình Kem Ấm) ↔ Tối (Biển Tảo Phát Sáng) tự đổi theo iPhone
const dyn = (lightHex, darkHex) => Color.dynamic(new Color(lightHex), new Color(darkHex));
const THEME = {
  bgTop: dyn('#FFFDF8', '#091124'),
  bgBot: dyn('#FAF6EE', '#0D1930'),
  button: dyn('#FBF1DD', '#152847'),
  line: dyn('#E6D6C3', '#24525F'),
  ink: dyn('#4E342E', '#F4F8FC'),
  accent: dyn('#D9502F', '#14B8A6'),
  accentText: dyn('#FFFFFF', '#04232E'),
  okBg: dyn('#DFF3E3', '#14432F'),
  okBorder: dyn('#2E7D4F', '#34A06A'),
  okText: dyn('#1F6A3F', '#B9F5D3'),
  okInk: dyn('#1F6A3F', '#6EE7B7'),
  badBg: dyn('#FFE5E5', '#4A1F27'),
  badBorder: dyn('#C62828', '#D9626A'),
  badText: dyn('#A11B1B', '#FFC9C9'),
  badInk: dyn('#A11B1B', '#FCA5A5')
};

const FM = FileManager.local();
// Không dùng cacheDirectory(): thư mục đó tách riêng giữa app và phần mở rộng, lượt bấm nút ghi mà lượt vẽ lại không thấy.
const DIR = FM.joinPath(FM.documentsDirectory(), 'haitrinh-n3-widget');
if (!FM.fileExists(DIR)) FM.createDirectory(DIR, true);

function readJSON(name, fallback) {
  const p = FM.joinPath(DIR, name);
  if (!FM.fileExists(p)) return fallback;
  try { return JSON.parse(FM.readString(p)); } catch { return fallback; }
}
function writeJSON(name, obj) {
  try { FM.writeString(FM.joinPath(DIR, name), JSON.stringify(obj)); } catch {}
}

function resolveLockedTab(param) {
  const p = String(param || '').trim().toLowerCase();
  if (p === 'vocab' || p === '1' || p === 'tu') return 'vocab';
  if (p === 'quiz' || p === '2' || p === 'cau') return 'quiz';
  if (p === 'flash' || p === '3' || p === 'the') return 'flash';
  return '';
}

const pad2 = n => String(n).padStart(2, '0');
function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
// Bỏ học từ 2 ngày trở lên → chuỗi về 0 dù app chưa mở lại để đồng bộ
function liveStreak(snap) {
  if (!snap.lastDay) return snap.streak || 0;
  const gap = Math.round((new Date(todayKey() + 'T00:00:00Z') - new Date(snap.lastDay + 'T00:00:00Z')) / 86400000);
  return gap >= 2 ? 0 : snap.streak || 0;
}

function dayOfYear() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.floor((now - start) / 86400000);
}

async function fetchRemoteSnapshot(force, cacheOnly) {
  const cache = readJSON('snapshot-cache.json', null);
  const ttlMs = (CONFIG.cacheMinutes || 15) * 60000;
  const sameToken = cache && cache.token === CONFIG.token;
  const mine = sameToken && !cache.pub; // dữ liệu của chính bạn (không phải dữ liệu mẫu)
  let removed = false;
  if (cacheOnly && sameToken && cache.data) return cache.data; // vừa bấm nút: trả lời ngay, lượt sau mới tải
  if (!force && (mine || (sameToken && !CONFIG.token)) && cache.data && (Date.now() - (cache.fetchedAt || 0) < ttlMs)) {
    return cache.data;
  }

  // 1) Ưu tiên đọc snapshot cá nhân từ Firestore REST API (gói Spark miễn phí)
  if (CONFIG.token && /^w_[a-f0-9]{24,48}$/.test(CONFIG.token)) {
    try {
      const url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(CONFIG.projectId) +
        '/databases/(default)/documents/widget_snapshots/' + encodeURIComponent(CONFIG.token);
      const req = new Request(url);
      req.timeoutInterval = 5;
      const doc = await req.loadJSON();
      const raw = doc && doc.fields && doc.fields.payload && doc.fields.payload.stringValue;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.v) {
          writeJSON('snapshot-cache.json', { token: CONFIG.token, fetchedAt: Date.now(), data: parsed });
          return parsed;
        }
      }
      removed = !!(doc && doc.error && doc.error.code === 404); // đã tắt kết nối / đổi mã trên web
    } catch {}
    // Mất mạng hoặc máy chủ lỗi → giữ dữ liệu cá nhân đã lưu, không thay bằng dữ liệu mẫu
    if (mine && cache.data && !removed) return cache.data;
  }
  if (sameToken && cache.pub && cache.data && (Date.now() - (cache.fetchedAt || 0) < ttlMs)) return cache.data;

  // 2) Fallback đọc dữ liệu công khai từ web app (hữu ích khi test nội bộ chưa nối token)
  if (CONFIG.appUrl) {
    try {
      const r1 = new Request(CONFIG.appUrl + '/data/mondai1.json');
      const r3 = new Request(CONFIG.appUrl + '/data/mondai3.json');
      r1.timeoutInterval = 5;
      r3.timeoutInterval = 5;
      const [m1, m3] = await Promise.all([r1.loadJSON(), r3.loadJSON()]);
      const words = (m3.vocab || []).slice(0, 24).map(v => ({
        id: v.id, k: v.kanji, r: String(v.reading || '').replace(/[()]/g, ''),
        hv: v.hanViet || '', m: v.meaning || '',
        ex: (v.examples && v.examples[0] && v.examples[0].ja) || '',
        exVi: (v.examples && v.examples[0] && v.examples[0].vi) || '',
        md: 3
      }));
      const qs = (m1.sets || []).slice(0, 2).flatMap(s => s.questions || []).slice(0, 15).map(q => ({
        id: q.id, md: 1, p: q.prompt, t: q.target || '', ch: q.choices || [],
        ans: q.answer || 1, w: 0, n: 0, ok: false, vi: q.vi || '', hv: '', m: ''
      }));
      if (words.length && qs.length) {
        const pubSnap = Object.assign({}, DEMO_FALLBACK, {
          isDemo: true,
          wordPool: words,
          quizPool: qs,
          decks: [{ id: 'default', name: 'Bộ N3 cốt lõi', isDefault: true, cards: words.slice(0, 20) }]
        });
        writeJSON('snapshot-cache.json', { token: CONFIG.token, pub: true, fetchedAt: Date.now(), data: pubSnap });
        return pubSnap;
      }
    } catch {}
  }

  return (sameToken && cache.data && !removed) ? cache.data : DEMO_FALLBACK;
}

async function loadCachedImage(key, relPath) {
  const file = FM.joinPath(DIR, 'img-' + key + '.webp');
  if (FM.fileExists(file)) {
    try {
      const img = FM.readImage(file);
      if (img) return img;
    } catch {}
  }
  if (!CONFIG.appUrl) return null;
  try {
    const req = new Request(CONFIG.appUrl + '/' + relPath);
    req.timeoutInterval = 4;
    const data = await req.load();
    if (data) {
      FM.write(file, data);
      return Image.fromData(data);
    }
  } catch {}
  return null;
}

function highlightTarget(prompt, target) {
  const p = String(prompt || '');
  const t = String(target || '');
  if (!t || !p.includes(t)) return p;
  return p.replace(t, '【' + t + '】');
}

// ---------- Kích thước: tính theo đúng cỡ widget Lớn của từng đời iPhone ----------
const LARGE_BY_SCREEN = {
  '320x568': [292, 311], '375x667': [321, 324], '375x812': [329, 345], '390x844': [338, 354], '393x852': [338, 354],
  '414x736': [348, 357], '414x896': [360, 379], '428x926': [364, 382], '430x932': [364, 382]
};
function widgetBox() {
  try {
    const s = Device.screenSize();
    const hit = LARGE_BY_SCREEN[Math.min(s.width, s.height) + 'x' + Math.max(s.width, s.height)];
    if (hit) return hit;
  } catch {}
  return [329, 345]; // máy lạ: lấy cỡ nhỏ hơn một chút để không bị cắt mép
}
const PAD = 11;
const GAP = 7;
const TAB_H = 36;
const FOOT_H = 34;
const [BOX_W, BOX_H] = widgetBox();
const CW = BOX_W - PAD * 2;
const RAIL_W = 60; // thanh dọc của kiểu vuốt (ngăn xếp)

// Khung thẻ: màu nền của web app, tự đổi theo máy sáng / tối
const PAPER = dyn('#FFFDF8', '#101F38');
const INK = THEME.ink;
const SOFT_INK = dyn('#80675A', '#A9BDD2');
const MEAN_BG = dyn('#FFE9E0', '#16304A');
const RED = dyn('#D9502F', '#C2452A');
const WHITE = dyn('#FFFFFF', '#FFFFFF');

/**
 * Sóng biển mờ ở đáy khung, giống nền web. Ảnh trong suốt và dùng một màu hợp cả hai chế độ,
 * vì script chạy trong widget không biết máy đang sáng hay tối (chỉ Color.dynamic tự đổi được).
 */
function waveImage(width, height) {
  const ctx = new DrawContext();
  ctx.size = new Size(width, height);
  ctx.respectScreenScale = true;
  ctx.opaque = false;
  const band = Math.min(110, height * 0.44);
  [[0.2, 0.12], [0.47, 0.14], [0.71, 0.18]].forEach(([at, alpha], i) => {
    const y = height - band * (1 - at), d = band * (i % 2 ? -0.16 : 0.16), half = width / 2;
    const p = new Path();
    p.move(new Point(0, y));
    p.addCurve(new Point(half, y), new Point(half / 3, y - d), new Point(half * 2 / 3, y - d));
    p.addCurve(new Point(width, y), new Point(half * 4 / 3, y + d), new Point(half * 5 / 3, y + d));
    p.addLine(new Point(width, height));
    p.addLine(new Point(0, height));
    p.closeSubpath();
    ctx.addPath(p);
    ctx.setFillColor(new Color('#2BB8D6', alpha));
    ctx.fillPath();
  });
  return ctx.getImage();
}

/** Khung thẻ viền mềm, kích thước cố định, nội dung canh giữa theo chiều dọc */
// Chỗ không có nút: iOS mặc định mở app Scriptable. Gắn hành động "đứng yên" để chạm vào không bị nhảy đi.
function hold(box) {
  if (typeof box.setAction === 'function') box.setAction('Hải Trình N3', { id: 'stay' });
  return box;
}
// Khe hở giữa các khung. Nền gần như trong suốt vì iOS bỏ qua cú chạm vào vùng không có gì.
function addGap(parent, width, height) {
  const g = parent.addStack();
  g.size = new Size(width, height);
  g.backgroundColor = Color.dynamic(new Color('#FFFDF8', 0.02), new Color('#091124', 0.02));
  g.addSpacer();
  hold(g);
}
// Phần giữa của hàng đầu / hàng cuối, giãn hết chỗ còn lại giữa các nút
function addHoldRow(foot) {
  const mid = foot.addStack();
  mid.layoutHorizontally();
  mid.centerAlignContent();
  mid.size = new Size(0, FOOT_H);
  mid.backgroundColor = Color.dynamic(new Color('#FFFDF8', 0.02), new Color('#091124', 0.02));
  return hold(mid);
}
function addPanel(parent, width, height, opts) {
  const o = opts || {};
  const p = parent.addStack();
  p.layoutVertically();
  p.size = new Size(width, height);
  p.backgroundColor = o.bg || PAPER;
  p.cornerRadius = o.radius != null ? o.radius : 14;
  p.borderWidth = 1.3;
  p.borderColor = THEME.line;
  const px = o.px != null ? o.px : 10, py = o.py != null ? o.py : 6;
  if (!o.wave) {
    p.setPadding(py, px, py, px);
    return p;
  }
  // Ảnh sóng nằm ở khung con để màu nền sáng / tối của khung ngoài vẫn lộ ra
  p.setPadding(0, 0, 0, 0);
  const inner = p.addStack();
  inner.layoutVertically();
  inner.size = new Size(width, height);
  inner.cornerRadius = p.cornerRadius; // không có thì góc dưới của ảnh sóng bị vuông
  inner.backgroundImage = waveImage(width, height);
  inner.setPadding(py, px, py, px);
  return inner;
}

/** Một dòng chữ. align: 'left' | 'center' | 'right' (stack có cỡ cố định phải tự chèn khoảng trống mới canh được) */
function addLine(parent, text, font, color, opts) {
  const o = opts || {};
  const row = parent.addStack();
  row.layoutHorizontally();
  if (o.align === 'center' || o.align === 'right') row.addSpacer();
  const t = row.addText(String(text));
  t.font = font;
  t.textColor = color;
  t.lineLimit = o.lines || 1;
  t.minimumScaleFactor = o.scale || 0.7;
  if (o.align === 'center') t.centerAlignText();
  if (o.align !== 'right') row.addSpacer();
  return t;
}

function addTag(parent, text, align) {
  const row = parent.addStack();
  row.layoutHorizontally();
  if (align === 'center') row.addSpacer();
  const box = row.addStack();
  box.backgroundColor = RED;
  box.cornerRadius = 8;
  box.setPadding(2, 7, 2, 7);
  const t = box.addText(text);
  t.font = Font.boldSystemFont(10.5);
  t.textColor = WHITE;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  row.addSpacer();
}

// Nút = khung tự vẽ + setAction. Không dùng addButton: iOS vẽ nút xanh mặc định, chữ bị bẻ dọc khi hẹp.
function addPillButton(parent, label, actionId, opts) {
  const o = opts || {};
  const box = parent.addStack();
  box.layoutHorizontally();
  box.centerAlignContent();
  box.backgroundColor = o.bg || THEME.button;
  box.cornerRadius = o.radius != null ? o.radius : 13;
  if (o.border !== null) {
    box.borderWidth = o.borderWidth || 1.3;
    box.borderColor = o.border || THEME.line;
  }
  box.setPadding(0, o.px != null ? o.px : 12, 0, o.px != null ? o.px : 12);
  box.size = new Size(o.width || 0, o.height || FOOT_H);
  if (o.width && o.align !== 'left') box.addSpacer();
  const t = box.addText(label);
  t.font = o.bold ? Font.boldSystemFont(o.size || 13) : Font.semiboldSystemFont(o.size || 13);
  t.textColor = o.fg || THEME.ink;
  t.lineLimit = o.lines || 1;
  t.minimumScaleFactor = 0.7;
  if (o.width) box.addSpacer();
  if (o.url) box.url = o.url;
  else if (actionId && typeof box.setAction === 'function') box.setAction(o.name || label, { id: actionId });
  return box;
}

function addFoot(w, cw) {
  const foot = w.addStack();
  foot.layoutHorizontally();
  foot.centerAlignContent();
  foot.size = new Size(cw, FOOT_H);
  return foot;
}

function footText(foot, text, color) {
  const t = foot.addText(text);
  t.font = Font.semiboldSystemFont(12.5);
  t.textColor = color || THEME.ink;
  t.lineLimit = 2;
  t.minimumScaleFactor = 0.75;
  return t;
}

// ---------- Thanh 3 tab (phương án A) ----------
function addTopTabBar(w, activeTab) {
  const bar = w.addStack();
  bar.layoutHorizontally();
  bar.centerAlignContent();
  bar.size = new Size(CW, TAB_H);
  bar.backgroundColor = THEME.button;
  bar.cornerRadius = 16;
  bar.borderWidth = 1.3;
  bar.borderColor = THEME.line;
  bar.setPadding(3, 3, 3, 3);
  [['vocab', 'Từ vựng'], ['quiz', 'Câu hỏi'], ['flash', 'Flashcard']].forEach(([id, label]) => {
    const on = id === activeTab;
    addPillButton(bar, label, 'tab_' + id, {
      bg: on ? THEME.accent : THEME.button, fg: on ? THEME.accentText : THEME.ink, border: null,
      width: (CW - 6) / 3, height: TAB_H - 6, px: 4, radius: 13, bold: on
    });
  });
}

// ---------- Thanh dọc của kiểu vuốt: chạm để đổi trang ngay trong widget ----------
// iOS không cho nút lật ngăn xếp, nên nút chỉ thay nội dung của chính widget đang xem.
function addSideRail(row, activeTab, icons, height) {
  const rail = row.addStack();
  rail.layoutVertically();
  rail.size = new Size(RAIL_W, height);
  rail.backgroundColor = THEME.button;
  rail.cornerRadius = 18;
  rail.borderWidth = 1.3;
  rail.borderColor = THEME.line;
  rail.setPadding(3, 3, 3, 3);
  const cw = RAIL_W - 6, ch = (height - 6) / 3;
  RAIL_TABS.forEach(([id, label], i) => {
    const on = id === activeTab;
    const cell = rail.addStack();
    cell.layoutVertically();
    cell.size = new Size(cw, ch);
    cell.cornerRadius = 15;
    if (on) cell.backgroundColor = THEME.accent;
    if (typeof cell.setAction === 'function') cell.setAction(label, { id: 'tab_' + id });
    cell.addSpacer();
    if (icons[i]) {
      const r = cell.addStack();
      r.layoutHorizontally();
      r.size = new Size(cw, 30);
      r.addSpacer();
      r.addImage(icons[i]).imageSize = new Size(30, 30);
      r.addSpacer();
      cell.addSpacer(3);
    }
    addLine(cell, label, Font.boldSystemFont(11), on ? THEME.accentText : THEME.ink, { align: 'center' });
    cell.addSpacer();
  });
}
const RAIL_TABS = [['vocab', 'Từ vựng', 'book-open'], ['quiz', 'Câu hỏi', 'puzzle'], ['flash', 'Thẻ', 'album']];

// ---------- Trang 1: từ vựng ----------
function renderTabVocab(w, snap, state, imgs, words, room, cw) {
  const word = words[state.wordIdx];
  const side = cw < CW; // có thanh dọc: khung hẹp và cao hơn
  const hasEx = !!(word.ex || word.exVi);
  const panels = room - FOOT_H - GAP * 2;
  const topH = Math.round(side ? (panels - GAP) * 0.56 : panels * 0.55);
  const botH = panels - topH;

  const top = hold(addPanel(w, cw, topH, { wave: true, py: 4, px: 0 }));
  top.layoutHorizontally();
  top.centerAlignContent();
  const art = Math.min(topH - 8, Math.round(cw * 0.44));
  top.addSpacer(11);
  const left = top.addStack();
  left.layoutVertically();
  left.size = new Size(cw - 17 - art, topH - 8);
  left.addSpacer();
  if (word.r && word.r !== word.k) addLine(left, word.r, Font.mediumSystemFont(14), INK);
  addLine(left, word.k, Font.boldSystemFont(side ? 44 : 38), INK, { scale: side ? 0.35 : 0.4 });
  if (word.hv) {
    left.addSpacer(4);
    addTag(left, word.hv);
  }
  left.addSpacer();
  if (imgs.pose) {
    const im = top.addImage(imgs.pose);
    im.imageSize = new Size(art, art);
  }

  // Kiểu tab ngang: nghĩa và ví dụ nằm cạnh nhau. Kiểu vuốt: mỗi phần một hàng.
  addGap(w, cw, GAP);
  const two = side ? w : w.addStack();
  if (!side) {
    two.layoutHorizontally();
    two.size = new Size(cw, botH);
  }
  const meanW = side || !hasEx ? cw : Math.round((cw - GAP) * 0.4);
  const meanH = side && hasEx ? 40 : botH;
  const mean = hold(addPanel(two, meanW, meanH, { bg: MEAN_BG, px: 8, py: 4 }));
  mean.addSpacer();
  addLine(mean, word.m, Font.boldSystemFont(15), INK, { align: 'center', lines: side && hasEx ? 2 : 4, scale: 0.65 });
  mean.addSpacer();
  if (hasEx) {
    addGap(two, side ? cw : GAP, side ? GAP : botH);
    const ex = hold(addPanel(two, side ? cw : cw - GAP - meanW, side ? botH - GAP - meanH : botH, { px: 10, py: 4 }));
    ex.addSpacer();
    if (word.ex) addLine(ex, word.ex, Font.mediumSystemFont(13), INK, { lines: side ? 2 : 3, scale: 0.7 });
    if (word.exVi) {
      ex.addSpacer(3);
      addLine(ex, word.exVi, Font.italicSystemFont(11), SOFT_INK, { lines: side ? 2 : 3, scale: 0.75 });
    }
    ex.addSpacer();
  }

  addGap(w, cw, GAP);
  const foot = addFoot(w, cw);
  addPillButton(foot, '←', 'word_prev', { width: 38, px: 0, radius: 17, size: 15, bold: true, name: 'Từ trước' });
  const mid = addHoldRow(foot);
  mid.addSpacer();
  if (snap.isDemo) footText(mid, 'Dữ liệu mẫu, chưa đồng bộ');
  else {
    footText(mid, state.wordIdx === state.homeIdx ? 'Từ hôm nay' : 'Từ khác');
    mid.addSpacer(8);
    if (imgs.flame) mid.addImage(imgs.flame).imageSize = new Size(18, 18);
    mid.addSpacer(3);
    footText(mid, snap.streak + ' ngày');
  }
  mid.addSpacer();
  addPillButton(foot, '→', 'word_next', { width: 38, px: 0, radius: 17, size: 15, bold: true, name: 'Từ tiếp' });
}

// ---------- Tab 2: câu hỏi ngẫu nhiên trong các câu đã làm ----------
function renderTabQuiz(w, snap, state, imgs, quizzes, room, cw) {
  const q = quizzes[state.quizIdx];
  const pick = Number(state.quizPick) || 0;
  const ok = pick === q.ans;
  const choices = (q.ch || []).slice(0, 4);
  const long = choices.some(c => c.length > 18); // câu dạng dùng từ (Mondai 5): đáp án là cả câu
  const headH = 18;
  const side = cw < CW;
  const one = long || side; // mỗi đáp án một hàng
  const cellH = side ? Math.min(36, Math.floor((room - 184) / 4)) : long ? Math.min(34, Math.floor((room - 137) / 4)) : 40;
  const rows = one ? 4 : 2;
  const rowGap = one ? 4 : GAP;
  const boxH = room - headH - FOOT_H - GAP * 3 - cellH * rows - rowGap * (rows - 1);

  const head = w.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  head.size = new Size(cw, headH);
  hold(head);
  const hl = head.addText(snap.quizIsSample ? 'Câu gợi ý' : 'Câu bạn đã làm');
  hl.font = Font.boldSystemFont(13);
  hl.textColor = THEME.ink;
  head.addSpacer();
  const hr = head.addText((q.w > 0 ? 'Đã sai ' + q.w + ' lần · ' : '') + 'Mondai ' + (q.md || 1));
  hr.font = Font.mediumSystemFont(12.5);
  hr.textColor = q.w > 0 ? THEME.badInk : THEME.ink;

  addGap(w, cw, GAP);
  const box = hold(addPanel(w, cw, boxH, { py: 7, px: 11 }));
  if (pick || one) box.addSpacer();
  addLine(box, highlightTarget(q.p, q.t), Font.semiboldSystemFont(side ? 14.5 : 15.5), INK, { lines: long && !side ? 1 : 3, scale: 0.7 });
  if (pick) {
    const note = [q.t && q.m ? q.t + ': ' + q.m : q.m, q.vi].filter(Boolean);
    if (note.length) box.addSpacer(3);
    note.slice(long ? -1 : 0).forEach((t, i, all) => addLine(box, t, Font.italicSystemFont(11.5), SOFT_INK, { lines: (long && !side) || (side && i < all.length - 1) ? 1 : 2 }));
    box.addSpacer();
  } else if (one) box.addSpacer();
  else {
    box.addSpacer();
    if (imgs.pose && boxH >= 96) {
      const r = box.addStack();
      r.layoutHorizontally();
      r.addSpacer();
      const side = Math.min(54, boxH - 56);
      r.addImage(imgs.pose).imageSize = new Size(side, side);
    }
  }

  addGap(w, cw, GAP);
  const cols = one ? 1 : 2;
  for (let i = 0; i < choices.length; i += cols) {
    if (i) addGap(w, cw, rowGap);
    const r = w.addStack();
    r.layoutHorizontally();
    r.size = new Size(cw, cellH);
    for (let c = 0; c < cols && i + c < choices.length; c++) {
      const n = i + c + 1;
      if (c) addGap(r, GAP, cellH);
      const right = pick && n === q.ans, wrong = pick === n && !ok;
      addPillButton(r, (right ? '✓ ' : wrong ? '✕ ' : '') + choices[n - 1], pick ? 'stay' : 'quiz_ans_' + n, {
        align: 'left', width: one ? cw : (cw - GAP) / 2, height: cellH, px: 11, lines: 2, size: long ? 11.5 : 14,
        bg: right ? THEME.okBg : wrong ? THEME.badBg : THEME.button, fg: right ? THEME.okText : wrong ? THEME.badText : INK,
        border: right ? THEME.okBorder : wrong ? THEME.badBorder : THEME.line
      });
    }
  }

  addGap(w, cw, GAP);
  const foot = addFoot(w, cw);
  const mid = addHoldRow(foot);
  footText(mid, !pick ? 'Chạm một đáp án' : ok ? 'Chuẩn rồi!' : 'Đáp án: ' + (long ? 'câu có dấu ✓' : choices[q.ans - 1] || ''), !pick ? THEME.ink : ok ? THEME.okInk : THEME.badInk);
  mid.addSpacer();
  addPillButton(foot, pick ? 'Câu tiếp' : 'Đổi câu', 'quiz_next');
}

// ---------- Tab 3: flashcard ----------
function renderTabFlash(w, state, imgs, decks, room, cw) {
  const deck = decks[state.deckIdx];
  const c = deck.cards[state.cardIdx];
  const head = addFoot(w, cw);
  addPillButton(head, deck.name + ' ' + (state.cardIdx + 1) + '/' + deck.cards.length, 'fc_deck', { name: 'Đổi bộ thẻ', width: cw < CW ? cw - 88 : 0 });
  addHoldRow(head).addSpacer();
  addPillButton(head, 'Tạo thẻ', '', { url: newCardUrl() });

  addGap(w, cw, GAP);
  const cardH = room - FOOT_H * 2 - GAP * 2;
  const card = addPanel(w, cw, cardH, { radius: 18, wave: true });
  if (state.flipped) {
    card.addSpacer();
    if (c.r && c.r !== c.k) addLine(card, c.r, Font.mediumSystemFont(14), INK, { align: 'center' });
    addLine(card, c.k, Font.boldSystemFont(30), INK, { align: 'center', scale: 0.4 });
    if (c.hv) {
      card.addSpacer(3);
      addTag(card, c.hv, 'center');
    }
    card.addSpacer(4);
    addLine(card, c.m || '', Font.boldSystemFont(16), INK, { align: 'center', lines: 2 });
    if (c.ex) {
      card.addSpacer(3);
      addLine(card, c.ex, Font.systemFont(12.5), INK, { align: 'center', lines: 2 });
    }
    card.addSpacer();
  } else if (cw < CW) {
    card.addSpacer();
    addLine(card, c.k, Font.boldSystemFont(52), INK, { align: 'center', scale: 0.35 });
    if (imgs.pose) {
      const r = card.addStack();
      r.layoutHorizontally();
      r.addSpacer();
      r.addImage(imgs.pose).imageSize = new Size(100, 100);
      r.addSpacer();
    }
    card.addSpacer(3);
    addLine(card, 'Chạm để lật', Font.systemFont(13), SOFT_INK, { align: 'center' });
    card.addSpacer();
  } else {
    card.addSpacer();
    addLine(card, c.k, Font.boldSystemFont(48), INK, { align: 'center', scale: 0.35 });
    addLine(card, 'Chạm để lật', Font.systemFont(13), SOFT_INK, { align: 'center' });
    card.addSpacer();
    if (imgs.pose) {
      const r = card.addStack();
      r.layoutHorizontally();
      r.addSpacer();
      r.addImage(imgs.pose).imageSize = new Size(52, 52);
    }
  }
  if (typeof card.setAction === 'function') card.setAction(state.flipped ? 'Lật về mặt trước' : 'Lật thẻ', { id: 'fc_flip' });

  addGap(w, cw, GAP);
  const foot = addFoot(w, cw);
  const mid = addHoldRow(foot);
  footText(mid, state.flipped ? 'Mặt sau' : 'Mặt trước');
  mid.addSpacer();
  addPillButton(foot, 'Thẻ tiếp', 'fc_next');
}

// ---------- Thẻ tự viết: lưu trong Documents của Scriptable (iOS không tự dọn như bộ nhớ đệm) ----------
const MY_CARDS = FM.joinPath(FM.documentsDirectory(), 'haitrinh-n3-the-cua-toi.json');
const MAX_MY_CARDS = 200;
function readMyCards() {
  try {
    const list = FM.fileExists(MY_CARDS) ? JSON.parse(FM.readString(MY_CARDS)) : [];
    return Array.isArray(list) ? list.filter(c => c && c.k && c.m) : [];
  } catch { return []; }
}
function newCardUrl() {
  const u = URLScheme.forRunningScript();
  return u + (u.includes('?') ? '&' : '?') + 'new=1';
}
// ---------- Kiểu vuốt dọc: 3 script con, mỗi script một trang (chỉ cần chọn ở ô Script của widget) ----------
const PAGE_SCRIPTS = [['vocab', 'Hải Trình 1 Từ vựng'], ['quiz', 'Hải Trình 2 Câu hỏi'], ['flash', 'Hải Trình 3 Thẻ']];
async function createPageScripts() {
  try {
    const self = module.filename;
    let fm = FM;
    try {
      const cloud = FileManager.iCloud();
      if (cloud.isFileStoredIniCloud(self)) fm = cloud;
    } catch {} // không bật iCloud
    const src = fm.readString(self);
    const dir = self.slice(0, self.lastIndexOf('/'));
    const made = PAGE_SCRIPTS.map(([id, name]) => [name, src.replace(/page: '[a-z]*'/, "page: '" + id + "'"), "page: '" + id + "'"]);
    if (made.some(([, text, mark]) => !text.includes(mark))) throw new Error('không đọc được mã');
    made.forEach(([name, text]) => fm.writeString(fm.joinPath(dir, name + '.js'), text));
  } catch (e) {
    await say('Chưa tạo được', 'Lỗi: ' + (e && e.message ? e.message : e) + '. Làm tay: Sửa tiện ích, ô Parameter gõ vocab, quiz hoặc flash cho từng widget.');
    return;
  }
  await say('Đã tạo 3 script', PAGE_SCRIPTS.map(p => p[1]).join(', ') + '. Ra màn hình chính, thêm 3 widget cỡ Lớn, mỗi widget chọn một script này ở ô Script.');
}
async function say(title, message, button) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction(button || 'Xong');
  return a.presentAlert();
}
async function createCard() {
  let v = ['', '', ''];
  let note = 'Cách đọc có thể bỏ trống.';
  for (;;) {
    const a = new Alert();
    a.title = 'Tạo thẻ mới';
    a.message = note;
    a.addTextField('Từ (vd: 例えば)', v[0]);
    a.addTextField('Cách đọc (vd: たとえば)', v[1]);
    a.addTextField('Nghĩa (vd: ví dụ)', v[2]);
    a.addAction('Lưu thẻ');
    a.addCancelAction('Huỷ');
    if ((await a.presentAlert()) !== 0) return;
    v = [0, 1, 2].map(i => String(a.textFieldValue(i) || '').trim().slice(0, 80));
    if (v[0] && v[2]) break;
    note = 'Còn thiếu ' + (v[0] ? 'nghĩa' : 'từ') + '. Điền thêm rồi bấm Lưu nhé.';
  }
  const list = readMyCards();
  if (list.length >= MAX_MY_CARDS) return say('Đã đủ ' + MAX_MY_CARDS + ' thẻ', 'Xoá bớt thẻ cũ rồi tạo thẻ mới nhé.');
  list.push({ id: 'my' + Date.now(), k: v[0], r: v[1], hv: '', m: v[2], ex: '', exVi: '' });
  FM.writeString(MY_CARDS, JSON.stringify(list));
  // Lần vẽ sau, widget mở đúng thẻ vừa viết
  for (const name of ['state-tabs.json', 'state-flash.json']) {
    writeJSON(name, Object.assign(readJSON(name, {}), { tab: 'flash', deckId: 'mine', cardIdx: list.length - 1, flipped: false }));
  }
  await say('Đã lưu thẻ', 'Về màn hình chính, chạm tab Flashcard để thấy thẻ mới trong bộ "Thẻ của tôi".');
}
async function removeCard() {
  const list = readMyCards();
  if (!list.length) return say('Chưa có thẻ nào', 'Bấm Tạo thẻ để viết thẻ đầu tiên.');
  const a = new Alert();
  a.title = 'Chọn thẻ muốn xoá';
  list.forEach(c => a.addAction(c.k + ' · ' + c.m));
  a.addCancelAction('Huỷ');
  const at = await a.presentSheet();
  if (at < 0) return;
  const ask = new Alert();
  ask.title = 'Xoá thẻ ' + list[at].k + '?';
  ask.message = 'Thẻ đã xoá không lấy lại được.';
  ask.addDestructiveAction('Xoá');
  ask.addCancelAction('Giữ lại');
  if ((await ask.presentAlert()) !== 0) return;
  list.splice(at, 1);
  FM.writeString(MY_CARDS, JSON.stringify(list));
}

/** Bốc ngẫu nhiên: 50% câu vừa sai, 30% câu lâu chưa gặp, 20% còn lại. Không lặp ngay câu đang xem. */
function randomQuiz(quizzes, skipId) {
  const rest = quizzes.map((q, i) => i).filter(i => quizzes[i].id !== skipId);
  if (!rest.length) return 0;
  const group = q => q.g || (q.ok === false && q.n > 0 ? 'w' : 'r');
  const x = Math.random();
  const want = x < 0.5 ? 'w' : x < 0.8 ? 'o' : 'r';
  const same = rest.filter(i => group(quizzes[i]) === want);
  const from = same.length ? same : rest;
  return from[Math.floor(Math.random() * from.length)];
}

async function runWidget(preview) {
  const pv = preview || {};
  const lockedTab = pv.lockedTab !== undefined ? pv.lockedTab : (resolveLockedTab(args.widgetParameter) || resolveLockedTab(CONFIG.page));
  const stateKey = 'state-' + (lockedTab || 'tabs') + '.json';
  const action = (args.widgetAction && args.widgetAction.id) || '';
  if (action) writeJSON('last-tap.json', { id: action, at: Date.now() });

  const loaded = await fetchRemoteSnapshot(false, !!action);
  const streak = liveStreak(loaded);
  const snap = Object.assign({}, loaded, { streak, flameTier: streak ? loaded.flameTier : 0 });
  const words = (snap.wordPool && snap.wordPool.length) ? snap.wordPool : DEMO_FALLBACK.wordPool;
  const quizzes = (snap.quizPool && snap.quizPool.length) ? snap.quizPool : DEMO_FALLBACK.quizPool;
  let decks = (snap.decks || []).filter(d => d && d.cards && d.cards.length);
  if (!decks.length) decks = DEMO_FALLBACK.decks;
  const wantDeck = snap.isDemo ? CONFIG.defaultAlbum : snap.defaultAlbum;
  const defDeck = (decks.find(d => d.id === wantDeck) || decks[0]).id;
  const mine = readMyCards();
  if (mine.length) decks = decks.concat([{ id: 'mine', name: 'Thẻ của tôi', cards: mine }]);

  const state = Object.assign({ tab: lockedTab || 'vocab', quizPick: 0, deckId: defDeck, cardIdx: 0, flipped: false }, readJSON(stateKey, {}));

  // Sang ngày mới → từ mới, câu mới, chưa chọn đáp án
  const day = todayKey();
  if (state.day !== day || !state.homeId) {
    const home = words[dayOfYear() % words.length].id;
    Object.assign(state, { day, homeId: home, wordId: home, quizId: quizzes[randomQuiz(quizzes, state.quizId)].id, quizPick: 0 });
  }
  // Đổi bộ thẻ mặc định trên web → chuyển sang bộ đó
  if (state.defAlbum !== defDeck) {
    if (state.defAlbum || !state.deckId) Object.assign(state, { deckId: defDeck, cardIdx: 0, flipped: false });
    state.defAlbum = defDeck;
  }
  // Danh sách vừa đồng bộ lại có thể đổi thứ tự → bám theo mã từ / mã câu / mã bộ thẻ đang xem
  const at = (list, id) => list.findIndex(x => x.id === id);
  state.homeIdx = at(words, state.homeId);
  if (state.homeIdx < 0) { // từ hôm nay không còn trong danh sách (vd vừa đổi từ dữ liệu mẫu sang dữ liệu thật)
    state.homeIdx = dayOfYear() % words.length;
    state.homeId = words[state.homeIdx].id;
    state.wordId = state.homeId;
  }
  if (at(words, state.wordId) < 0) state.wordId = state.homeId;
  state.wordIdx = Math.max(0, at(words, state.wordId));
  state.quizIdx = at(quizzes, state.quizId);
  if (state.quizIdx < 0) Object.assign(state, { quizIdx: randomQuiz(quizzes, ''), quizPick: 0 });
  state.deckIdx = at(decks, state.deckId);
  if (state.deckIdx < 0) Object.assign(state, { deckIdx: at(decks, defDeck), cardIdx: 0, flipped: false });

  if (pv.tab) state.tab = pv.tab;
  if (action.startsWith('tab_')) state.tab = action.slice(4);
  else if (action === 'word_next') state.wordIdx = (state.wordIdx + 1) % words.length;
  else if (action === 'word_prev') state.wordIdx = (state.wordIdx + words.length - 1) % words.length;
  else if (/^quiz_ans_[1-4]$/.test(action)) { if (!state.quizPick) state.quizPick = Number(action.slice(-1)); }
  else if (action === 'quiz_next') Object.assign(state, { quizIdx: randomQuiz(quizzes, quizzes[state.quizIdx].id), quizPick: 0 });
  else if (action === 'fc_flip') state.flipped = !state.flipped;
  else if (action === 'fc_next') Object.assign(state, { cardIdx: state.cardIdx + 1, flipped: false });
  else if (action === 'fc_deck') Object.assign(state, { deckIdx: (state.deckIdx + 1) % decks.length, cardIdx: 0, flipped: false });
  if (lockedTab) {
    // Chạm thanh dọc: xem trang khác ngay tại chỗ; để yên 10 phút thì về trang của widget này
    if (action) state.tabAt = Date.now();
    if (!state.tabAt || Date.now() - state.tabAt > 10 * 60000) state.tab = lockedTab;
  }

  state.cardIdx = state.cardIdx % decks[state.deckIdx].cards.length;
  state.wordId = words[state.wordIdx].id;
  state.quizId = quizzes[state.quizIdx].id;
  state.deckId = decks[state.deckIdx].id;
  if (!preview) writeJSON(stateKey, state);

  const crewId = snap.crew || 'luffy';
  const tier = Math.max(0, Math.min(5, Number(snap.flameTier) || 0));
  const [pose, flame, ...icons] = await Promise.all([
    loadCachedImage('pose-' + crewId, 'img/crew-pose/' + crewId + '-s1.webp')
      .then(im => im || loadCachedImage('crew-' + crewId, 'img/crew/' + crewId + '.webp')),
    loadCachedImage('flame-' + tier, 'img/streak/flame-' + tier + '.webp'),
    ...(lockedTab ? RAIL_TABS.map(([, , ic]) => loadCachedImage('ui-' + ic, 'img/ui/' + ic + '.webp')) : [])
  ]);
  const imgs = { pose, flame };

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.colors = [THEME.bgTop, THEME.bgBot];
  grad.locations = [0, 1];
  w.backgroundGradient = grad;
  w.setPadding(PAD, PAD, PAD, PAD);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60000);

  if (config.widgetFamily && config.widgetFamily !== 'large' && config.widgetFamily !== 'extraLarge') {
    const t = w.addText('Xoá widget này rồi thêm lại ở cỡ Lớn nhé.');
    t.font = Font.semiboldSystemFont(13);
    t.textColor = THEME.ink;
    return w;
  }
  let room = BOX_H - PAD * 2;
  if (typeof w.addStack().setAction !== 'function') {
    const old = w.addText('Cập nhật Scriptable lên bản 1.8 để bấm được nút');
    old.font = Font.semiboldSystemFont(10.5);
    old.textColor = THEME.badInk;
    old.lineLimit = 1;
    room -= 16;
  }
  let page = w, cw = CW;
  if (lockedTab) {
    // Kiểu vuốt: thanh dọc bên trái, nội dung bên phải
    const row = w.addStack();
    row.layoutHorizontally();
    row.size = new Size(CW, room);
    addSideRail(row, state.tab, icons, room);
    addGap(row, GAP, room);
    cw = CW - RAIL_W - GAP;
    page = row.addStack();
    page.layoutVertically();
    page.size = new Size(cw, room);
  } else {
    addTopTabBar(w, state.tab);
    addGap(w, CW, GAP);
    room -= TAB_H + GAP;
  }
  if (state.tab === 'quiz') renderTabQuiz(page, snap, state, imgs, quizzes, room, cw);
  else if (state.tab === 'flash') renderTabFlash(page, state, imgs, decks, room, cw);
  else renderTabVocab(page, snap, state, imgs, words, room, cw);
  return w;
}

(async () => {
  if (config.runsInWidget || args.widgetAction) { // lượt bấm nút không được rơi xuống hộp thoại bên dưới
    let widget;
    try { widget = await runWidget(); } catch (e) {
      widget = new ListWidget();
      widget.addText('Widget gặp lỗi: ' + (e && e.message ? e.message : e));
    }
    Script.setWidget(widget);
  } else if (args.queryParameters && args.queryParameters.new) {
    await createCard();
  } else {
    // Bấm ▶ trong app Scriptable: xem thử từng tab, thêm hoặc xoá thẻ
    const a = new Alert();
    a.title = 'Hải Trình N3';
    a.message = CONFIG.token ? 'Đã gắn mã kết nối của bạn.' : 'Chưa gắn mã kết nối nên đang dùng dữ liệu mẫu.';
    const tap = readJSON('last-tap.json', null);
    const two = n => String(n).padStart(2, '0');
    const when = tap && new Date(tap.at);
    a.message += when ? ' Lần bấm nút gần nhất: ' + two(when.getHours()) + ':' + two(when.getMinutes()) + ' (' + tap.id + ').' : ' Widget chưa nhận lần bấm nút nào.';
    a.addAction('Tạo 3 widget vuốt dọc');
    a.addAction('Vuốt dọc: Từ vựng');
    a.addAction('Vuốt dọc: Câu hỏi');
    a.addAction('Vuốt dọc: Thẻ');
    a.addAction('Chạm tab (1 widget)');
    a.addAction('Tạo thẻ mới');
    a.addAction('Xoá thẻ đã tạo');
    a.addCancelAction('Đóng');
    const pick = await a.presentSheet();
    if (pick === 0) await createPageScripts();
    else if (pick > 0 && pick < 5) await (await runWidget({ lockedTab: ['vocab', 'quiz', 'flash', ''][pick - 1] })).presentLarge();
    else if (pick === 5) await createCard();
    else if (pick === 6) await removeCard();
  }
  Script.complete();
})();
`;
  }

  const api = {
    TOKEN_RE,
    MAX_SNAPSHOT_BYTES,
    WIDGET_MIN_SEC,
    WIDGET_MIN_Q,
    INVITE_LINES,
    isValidToken,
    generateToken,
    flameTier,
    resolveCrew,
    activeCrewOf,
    pickDefaultWords,
    extractStudiedQuestions,
    pickQuizPool,
    buildDecks,
    buildSnapshot,
    buildAdminPresetBundle,
    shouldTriggerWidgetPrompt,
    widgetInviteCopy,
    generateScriptableCode
  };

  root.N3Widget = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
