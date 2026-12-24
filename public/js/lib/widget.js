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
    const studiedAll = extractStudiedQuestions(b, db, MAX_QUIZ);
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
 * - Để trống → 1 widget cỡ Lớn có 3 tab. CHẠM vào tên tab để đổi (iOS không cho vuốt bên trong widget).
 * - Muốn VUỐT: đặt 3 widget cỡ Lớn chồng lên nhau (ngăn xếp), điền lần lượt "vocab", "quiz", "flash".
 *
 * BẮT BUỘC ĐỂ CHẠM ĐƯỢC NÚT (iOS 17+ / Scriptable 1.8+):
 * Nhấn giữ Widget → Sửa tiện ích → Khi tương tác (When Interacting) → chọn "Run Script".
 */

const CONFIG = {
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
  card: dyn('#FFFFFF', '#101F38'),
  cardSoft: dyn('#F4EBDD', '#152847'),
  tabBar: dyn('#F1E6D6', '#132542'),
  border: dyn('#E6D6C3', '#1E4D5C'),
  ink: dyn('#4E342E', '#F4F8FC'),
  muted: dyn('#8B7366', '#93AEC9'),
  accent: dyn('#EE6C4D', '#14B8A6'),
  accentText: dyn('#FFFFFF', '#04232E'),
  accentSoft: dyn('#FFEBE5', '#113745'),
  accentSoftText: dyn('#D45032', '#5EEAD4'),
  goldBg: dyn('#FFF7D6', '#2B2616'),
  goldText: dyn('#B45309', '#FCD34D'),
  okBg: dyn('#E8F5E9', '#103A33'),
  okBorder: dyn('#2E7D4F', '#34D399'),
  okText: dyn('#1F6A3F', '#6EE7B7'),
  badBg: dyn('#FFEBEE', '#3E1A24'),
  badBorder: dyn('#C62828', '#F87171'),
  badText: dyn('#B71C1C', '#FCA5A5')
};

const FM = FileManager.local();
const DIR = FM.joinPath(FM.cacheDirectory(), 'haitrinh-n3-widget');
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

async function fetchRemoteSnapshot(force) {
  const cache = readJSON('snapshot-cache.json', null);
  const ttlMs = (CONFIG.cacheMinutes || 15) * 60000;
  const sameToken = cache && cache.token === CONFIG.token;
  const mine = sameToken && !cache.pub; // dữ liệu của chính bạn (không phải dữ liệu mẫu)
  let removed = false;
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

// Nút = khung tự vẽ + setAction. Không dùng addButton: iOS vẽ nút xanh mặc định, chữ bị bẻ dọc khi hẹp.
function addPillButton(parent, label, actionObj, opts) {
  const o = opts || {};
  const box = parent.addStack();
  box.layoutHorizontally();
  box.centerAlignContent();
  box.backgroundColor = o.bg || THEME.cardSoft;
  box.cornerRadius = o.radius != null ? o.radius : 11;
  if (o.border) {
    box.borderWidth = o.borderWidth || 1.2;
    box.borderColor = o.border;
  }
  const py = o.height ? 0 : (o.py != null ? o.py : 6);
  const px = o.px != null ? o.px : 10;
  box.setPadding(py, px, py, px);
  if (o.width) {
    box.size = new Size(o.width, o.height || 0);
    if (o.align !== 'left') box.addSpacer();
  }
  const t = box.addText(label);
  t.font = o.bold ? Font.boldSystemFont(o.size || 12) : Font.semiboldSystemFont(o.size || 12);
  t.textColor = o.fg || THEME.ink;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  if (o.width) box.addSpacer();
  if (o.url) box.url = o.url;
  else if (actionObj && typeof box.setAction === 'function') box.setAction(label, actionObj);
  return box;
}

function addTopTabBar(w, activeTab) {
  const bar = w.addStack();
  bar.layoutHorizontally();
  bar.centerAlignContent();
  bar.backgroundColor = THEME.tabBar;
  bar.cornerRadius = 14;
  bar.setPadding(3, 4, 3, 4);

  // 3 ô rộng bằng nhau, đủ to để chạm bằng ngón tay (vừa cả iPhone 12 lẫn iPhone SE)
  const tabs = [
    ['vocab', 'Từ vựng'],
    ['quiz', 'Câu hỏi'],
    ['flash', 'Flashcard']
  ];
  tabs.forEach(([id, lbl], i) => {
    const on = id === activeTab;
    if (i) bar.addSpacer();
    addPillButton(bar, lbl, { id: 'tab_' + id }, {
      bg: on ? THEME.accent : THEME.tabBar,
      fg: on ? THEME.accentText : THEME.muted,
      width: 92, height: 32, px: 4, radius: 11, size: 13, bold: on
    });
  });
}

function renderTabVocab(w, snap, state, imgs, isStack) {
  const pool = (snap.wordPool && snap.wordPool.length) ? snap.wordPool : DEMO_FALLBACK.wordPool;
  const word = pool[state.wordIdx % pool.length];

  if (isStack) {
    const hdr = w.addStack();
    hdr.layoutHorizontally();
    hdr.centerAlignContent();
    const title = hdr.addText('Hải Trình N3 · Từ hôm nay');
    title.font = Font.boldSystemFont(12);
    title.textColor = THEME.muted;
    hdr.addSpacer();
    const sPill = hdr.addStack();
    sPill.layoutHorizontally();
    sPill.centerAlignContent();
    sPill.backgroundColor = THEME.goldBg;
    sPill.cornerRadius = 10;
    sPill.setPadding(3, 7, 3, 7);
    sPill.spacing = 4;
    if (imgs.flame) {
      const fi = sPill.addImage(imgs.flame);
      fi.imageSize = new Size(15, 15);
    }
    const stxt = sPill.addText(snap.streak + ' ngày');
    stxt.font = Font.boldSystemFont(11.5);
    stxt.textColor = THEME.goldText;
    w.addSpacer(6);
  }

  // Hero: Nhân vật Chiikawa × One Piece + Lửa Streak / Lời cổ vũ
  const hero = w.addStack();
  hero.layoutHorizontally();
  hero.centerAlignContent();
  hero.spacing = 10;

  const avWrap = hero.addStack();
  avWrap.size = new Size(isStack ? 64 : 56, isStack ? 64 : 56);
  avWrap.cornerRadius = isStack ? 32 : 28;
  avWrap.backgroundColor = THEME.card;
  avWrap.borderColor = THEME.border;
  avWrap.borderWidth = 1.5;
  avWrap.centerAlignContent();
  if (imgs.crew) {
    const ci = avWrap.addImage(imgs.crew);
    ci.imageSize = new Size(isStack ? 56 : 48, isStack ? 56 : 48);
  } else {
    const ce = avWrap.addText('🏴‍☠️');
    ce.font = Font.systemFont(26);
  }

  const bubble = hero.addStack();
  bubble.layoutVertically();
  bubble.backgroundColor = THEME.cardSoft;
  bubble.borderColor = THEME.border;
  bubble.borderWidth = 1;
  bubble.cornerRadius = 14;
  bubble.setPadding(7, 10, 7, 10);
  bubble.spacing = 3;

  if (!isStack) {
    const sr = bubble.addStack();
    sr.layoutHorizontally();
    sr.centerAlignContent();
    sr.spacing = 5;
    if (imgs.flame) {
      const fi = sr.addImage(imgs.flame);
      fi.imageSize = new Size(20, 20);
    }
    const st = sr.addText(snap.streak + ' ngày');
    st.font = Font.boldSystemFont(15);
    st.textColor = THEME.ink;
  }
  const ch = bubble.addText(snap.isDemo ? 'Dữ liệu mẫu. Mở web → Cài đặt → Widget → Đồng bộ ngay' : (snap.cheer || 'Cố lên nhé! ♪'));
  ch.font = Font.mediumSystemFont(isStack ? 12.5 : 11);
  ch.textColor = THEME.muted;
  ch.lineLimit = 2;
  hero.addSpacer();

  w.addSpacer(8);

  // Thẻ Từ vựng hôm nay
  const card = w.addStack();
  card.layoutVertically();
  card.backgroundColor = THEME.card;
  card.borderColor = THEME.border;
  card.borderWidth = 1.2;
  card.cornerRadius = 16;
  card.setPadding(11, 12, 11, 12);
  card.spacing = 5;

  const topLine = card.addStack();
  topLine.layoutHorizontally();
  topLine.centerAlignContent();
  topLine.spacing = 6;
  const kj = topLine.addText(word.k);
  kj.font = Font.boldSystemFont(isStack ? 26 : 23);
  kj.textColor = THEME.ink;
  kj.minimumScaleFactor = 0.7;
  kj.lineLimit = 1;

  if (word.r && word.r !== word.k) {
    const rd = topLine.addText(word.r);
    rd.font = Font.mediumSystemFont(12.5);
    rd.textColor = THEME.muted;
    rd.lineLimit = 1;
  }
  topLine.addSpacer();
  if (word.hv) {
    const hvBox = topLine.addStack();
    hvBox.backgroundColor = THEME.accent;
    hvBox.cornerRadius = 8;
    hvBox.setPadding(2, 6, 2, 6);
    const hvT = hvBox.addText(word.hv);
    hvT.font = Font.boldSystemFont(9.5);
    hvT.textColor = THEME.accentText;
    hvT.lineLimit = 1;
  }

  const mean = card.addText(word.m);
  mean.font = Font.semiboldSystemFont(13.5);
  mean.textColor = THEME.ink;
  mean.lineLimit = 2;

  if (word.ex) {
    const ex = card.addText(word.ex);
    ex.font = Font.systemFont(11);
    ex.textColor = THEME.muted;
    ex.lineLimit = 2;
  }
  if (word.exVi) {
    const exVi = card.addText(word.exVi);
    exVi.font = Font.italicSystemFont(10.5);
    exVi.textColor = THEME.muted;
    exVi.lineLimit = isStack ? 2 : 1;
  }

  w.addSpacer();

  // Hàng nút cuối
  const foot = w.addStack();
  foot.layoutHorizontally();
  foot.centerAlignContent();
  foot.spacing = 8;
  addPillButton(foot, '↻ Từ khác', { id: 'word_next' }, { bg: THEME.cardSoft, fg: THEME.ink, px: 12, py: 7, size: 12 });
  foot.addSpacer();
  addPillButton(foot, 'Mở app ↗', null, { url: CONFIG.appUrl + '/#/', bg: THEME.accentSoft, fg: THEME.accentSoftText, border: THEME.accent, borderWidth: 0.8, px: 12, py: 7, size: 12, bold: true });
}

function renderTabQuiz(w, snap, state, imgs, isStack) {
  const pool = (snap.quizPool && snap.quizPool.length) ? snap.quizPool : DEMO_FALLBACK.quizPool;
  const q = pool[state.quizIdx % pool.length];
  const pick = Number(state.quizPick) || 0;
  const letters = ['A', 'B', 'C', 'D'];

  const hdr = w.addStack();
  hdr.layoutHorizontally();
  hdr.centerAlignContent();
  const hTitle = hdr.addText((snap.quizIsSample ? 'Gợi ý N3' : 'Ôn câu đã học') + ' · Mondai ' + (q.md || 1));
  hTitle.font = Font.boldSystemFont(12);
  hTitle.textColor = THEME.ink;
  hdr.addSpacer();
  if (q.w > 0) {
    const wb = hdr.addStack();
    wb.backgroundColor = THEME.goldBg;
    wb.cornerRadius = 8;
    wb.setPadding(2, 7, 2, 7);
    const wt = wb.addText('Hay sai ×' + q.w);
    wt.font = Font.boldSystemFont(10.5);
    wt.textColor = THEME.goldText;
  } else if (imgs.crew) {
    const mini = hdr.addImage(imgs.crew);
    mini.imageSize = new Size(22, 22);
  }

  w.addSpacer(6);

  // Hộp đề bài
  const qCard = w.addStack();
  qCard.layoutVertically();
  qCard.backgroundColor = THEME.card;
  qCard.borderColor = THEME.border;
  qCard.borderWidth = 1.2;
  qCard.cornerRadius = 14;
  qCard.setPadding(10, 11, 10, 11);
  const qt = qCard.addText(highlightTarget(q.p, q.t));
  qt.font = Font.semiboldSystemFont(isStack ? 14 : 13);
  qt.textColor = THEME.ink;
  qt.lineLimit = 3;
  qt.minimumScaleFactor = 0.8;

  w.addSpacer(8);

  // Lưới 2×2 đáp án bấm trực tiếp tại chỗ
  const choices = q.ch || [];
  for (let row = 0; row < 2; row++) {
    const r = w.addStack();
    r.layoutHorizontally();
    r.spacing = 7;
    for (let col = 0; col < 2; col++) {
      const idx = row * 2 + col + 1;
      const txt = choices[idx - 1] || '';
      const isRight = idx === q.ans;
      const isPicked = idx === pick;
      let bg = THEME.card;
      let fg = THEME.ink;
      let border = THEME.border;
      let prefix = letters[idx - 1] + '. ';
      if (pick > 0) {
        if (isRight) {
          bg = THEME.okBg; fg = THEME.okText; border = THEME.okBorder;
          prefix = '✓ ' + prefix;
        } else if (isPicked) {
          bg = THEME.badBg; fg = THEME.badText; border = THEME.badBorder;
          prefix = '✕ ' + prefix;
        }
      }
      const cell = r.addStack();
      cell.layoutHorizontally();
      addPillButton(cell, prefix + txt, { id: 'quiz_ans_' + idx }, {
        align: 'left', bg, fg, border, borderWidth: (pick > 0 && (isRight || isPicked)) ? 1.5 : 1,
        width: 142, height: isStack ? 38 : 34,
        px: 9, py: isStack ? 9 : 7, radius: 11, size: 12, bold: pick > 0 && isRight
      });
      if (col === 0) r.addSpacer(2);
    }
    if (row === 0) w.addSpacer(6);
  }

  w.addSpacer();

  // Thanh phản hồi / nút Câu tiếp
  const foot = w.addStack();
  foot.layoutHorizontally();
  foot.centerAlignContent();
  foot.spacing = 6;
  if (pick > 0) {
    const ok = pick === q.ans;
    const explain = (ok ? 'Chuẩn rồi! ' : 'Đáp án: ' + letters[q.ans - 1] + '. ') +
      (q.m ? (q.t ? q.t + ' = ' : '') + q.m : (q.vi || ''));
    const fb = foot.addText(explain);
    fb.font = Font.semiboldSystemFont(10.5);
    fb.textColor = ok ? THEME.okText : THEME.badText;
    fb.lineLimit = 2;
    foot.addSpacer();
    addPillButton(foot, 'Câu tiếp ▶', { id: 'quiz_next' }, {
      bg: THEME.accent, fg: THEME.accentText, px: 10, py: 6, size: 11.5, bold: true
    });
  } else {
    const hint = foot.addText(snap.quizIsSample ? 'Bấm đáp án thử sức ngay' : 'Câu đã làm · Chạm đáp án');
    hint.font = Font.systemFont(10.5);
    hint.textColor = THEME.muted;
    hint.lineLimit = 1;
    foot.addSpacer();
    addPillButton(foot, 'Đổi câu ↻', { id: 'quiz_next' }, { bg: THEME.cardSoft, fg: THEME.ink, px: 9, py: 5, size: 11 });
  }
}

function renderTabFlash(w, snap, state, imgs, isStack) {
  const decks = (snap.decks && snap.decks.length) ? snap.decks : DEMO_FALLBACK.decks;
  const deck = decks[state.deckIdx % decks.length];
  const cards = (deck && deck.cards && deck.cards.length) ? deck.cards : DEMO_FALLBACK.decks[0].cards;
  const idx = state.cardIdx % cards.length;
  const card = cards[idx];

  // Dòng chọn Album + nút + Tạo thẻ
  const hdr = w.addStack();
  hdr.layoutHorizontally();
  hdr.centerAlignContent();
  hdr.spacing = 6;
  addPillButton(hdr, '📚 ' + deck.name + ' · ' + (idx + 1) + '/' + cards.length, { id: 'fc_deck' }, {
    bg: THEME.cardSoft, fg: THEME.ink, px: 8, py: 5, radius: 10, size: 11
  });
  hdr.addSpacer();
  addPillButton(hdr, '+ Tạo thẻ', null, {
    url: CONFIG.appUrl + '/#/flash',
    bg: THEME.accentSoft, fg: THEME.accentSoftText, border: THEME.accent, borderWidth: 0.8,
    px: 8, py: 5, radius: 10, size: 11, bold: true
  });

  w.addSpacer(8);

  // Thẻ Flashcard lớn (Mặt trước / Mặt sau)
  const fc = w.addStack();
  fc.layoutVertically();
  fc.backgroundColor = THEME.card;
  fc.borderColor = state.flipped ? THEME.accent : THEME.border;
  fc.borderWidth = 1.5;
  fc.cornerRadius = 18;
  fc.setPadding(isStack ? 14 : 11, 14, isStack ? 14 : 11, 14);
  fc.spacing = 5;

  const fcTop = fc.addStack();
  fcTop.layoutHorizontally();
  fcTop.centerAlignContent();
  const faceLbl = fcTop.addText(state.flipped ? 'Mặt sau · Đã lật' : 'Mặt trước');
  faceLbl.font = Font.semiboldSystemFont(10.5);
  faceLbl.textColor = state.flipped ? THEME.accentSoftText : THEME.muted;
  fcTop.addSpacer();
  if (imgs.crew) {
    const mi = fcTop.addImage(imgs.crew);
    mi.imageSize = new Size(20, 20);
  }

  fc.addSpacer(4);
  const kRow = fc.addStack();
  kRow.layoutHorizontally();
  kRow.addSpacer();
  const kt = kRow.addText(card.k);
  kt.font = Font.boldSystemFont(state.flipped ? 28 : 34);
  kt.textColor = THEME.ink;
  kt.lineLimit = 1;
  kt.minimumScaleFactor = 0.65;
  kRow.addSpacer();

  if (state.flipped) {
    const rRow = fc.addStack();
    rRow.layoutHorizontally();
    rRow.centerAlignContent();
    rRow.spacing = 6;
    rRow.addSpacer();
    if (card.r) {
      const rt = rRow.addText(card.r);
      rt.font = Font.semiboldSystemFont(13);
      rt.textColor = THEME.muted;
    }
    if (card.hv) {
      const hb = rRow.addStack();
      hb.backgroundColor = THEME.accent;
      hb.cornerRadius = 7;
      hb.setPadding(2, 6, 2, 6);
      const ht = hb.addText(card.hv);
      ht.font = Font.boldSystemFont(9.5);
      ht.textColor = THEME.accentText;
    }
    rRow.addSpacer();

    const mRow = fc.addStack();
    mRow.layoutHorizontally();
    mRow.addSpacer();
    const mt = mRow.addText(card.m);
    mt.font = Font.boldSystemFont(14);
    mt.textColor = THEME.ink;
    mt.lineLimit = 2;
    mt.centerAlignText();
    mRow.addSpacer();

    if (card.ex) {
      const eRow = fc.addStack();
      eRow.layoutHorizontally();
      eRow.addSpacer();
      const et = eRow.addText(card.ex);
      et.font = Font.systemFont(10.5);
      et.textColor = THEME.muted;
      et.lineLimit = 1;
      eRow.addSpacer();
    }
  } else {
    fc.addSpacer(4);
    const pRow = fc.addStack();
    pRow.layoutHorizontally();
    pRow.addSpacer();
    const pt = pRow.addText('Bạn còn nhớ cách đọc & nghĩa?');
    pt.font = Font.systemFont(11.5);
    pt.textColor = THEME.muted;
    pRow.addSpacer();
  }
  fc.addSpacer(4);

  w.addSpacer();

  // Nút Lật thẻ & Thẻ tiếp
  const foot = w.addStack();
  foot.layoutHorizontally();
  foot.centerAlignContent();
  foot.spacing = 8;
  addPillButton(foot, state.flipped ? '↻ Lật lại' : '↻ Lật thẻ', { id: 'fc_flip' }, {
    bg: state.flipped ? THEME.cardSoft : THEME.accent,
    fg: state.flipped ? THEME.ink : THEME.accentText,
    px: 14, py: 8, size: 12.5, bold: true
  });
  foot.addSpacer();
  addPillButton(foot, 'Thẻ tiếp ▶', { id: 'fc_next' }, {
    bg: state.flipped ? THEME.accent : THEME.cardSoft,
    fg: state.flipped ? THEME.accentText : THEME.ink,
    px: 14, py: 8, size: 12.5, bold: state.flipped
  });
}

async function runWidget(previewOverride) {
  const lockedTab = previewOverride && previewOverride.lockedTab !== undefined
    ? previewOverride.lockedTab
    : resolveLockedTab(args.widgetParameter);
  const stateKey = 'state-' + (lockedTab || 'tabs') + '.json';
  const action = (args.widgetAction && args.widgetAction.id) || '';

  const loaded = await fetchRemoteSnapshot(false);
  const streak = liveStreak(loaded);
  const snap = Object.assign({}, loaded, { streak, flameTier: streak ? loaded.flameTier : 0 });
  const decks = (snap.decks && snap.decks.length) ? snap.decks : DEMO_FALLBACK.decks;
  const defDeckIdx = Math.max(0, decks.findIndex(d => d.id === (snap.isDemo ? CONFIG.defaultAlbum : snap.defaultAlbum)));

  const state = Object.assign({
    tab: lockedTab || 'vocab',
    wordIdx: dayOfYear(),
    quizIdx: dayOfYear(),
    quizPick: 0,
    deckIdx: defDeckIdx,
    cardIdx: 0,
    flipped: false
  }, readJSON(stateKey, {}));

  // Sang ngày mới → từ mới, câu mới, chưa chọn đáp án
  const day = todayKey();
  if (state.day !== day) Object.assign(state, { day, wordIdx: dayOfYear(), quizIdx: dayOfYear(), quizPick: 0, wordId: '', quizId: '' });
  // Đổi bộ thẻ mặc định trên web → chuyển sang bộ đó
  if (state.defAlbum !== decks[defDeckIdx].id) Object.assign(state, { defAlbum: decks[defDeckIdx].id, deckIdx: defDeckIdx, cardIdx: 0, flipped: false });
  // Danh sách vừa đồng bộ lại có thể đổi thứ tự → bám theo mã từ / mã câu đang xem
  const words = (snap.wordPool && snap.wordPool.length) ? snap.wordPool : DEMO_FALLBACK.wordPool;
  const quizzes = (snap.quizPool && snap.quizPool.length) ? snap.quizPool : DEMO_FALLBACK.quizPool;
  const wAt = words.findIndex(x => x.id === state.wordId);
  if (wAt >= 0) state.wordIdx = wAt;
  const qAt = quizzes.findIndex(x => x.id === state.quizId);
  if (qAt >= 0) state.quizIdx = qAt; else state.quizPick = 0;

  if (lockedTab) state.tab = lockedTab;
  if (previewOverride && previewOverride.tab) state.tab = previewOverride.tab;
  if (previewOverride && previewOverride.flipped != null) state.flipped = previewOverride.flipped;
  if (previewOverride && previewOverride.quizPick != null) state.quizPick = previewOverride.quizPick;

  if (action === 'tab_vocab') state.tab = 'vocab';
  else if (action === 'tab_quiz') state.tab = 'quiz';
  else if (action === 'tab_flash') state.tab = 'flash';
  else if (action === 'word_next') state.wordIdx = (state.wordIdx + 1) % words.length;
  else if (/^quiz_ans_[1-4]$/.test(action)) state.quizPick = Number(action.slice(-1));
  else if (action === 'quiz_next') { state.quizIdx = (state.quizIdx + 1) % quizzes.length; state.quizPick = 0; }
  else if (action === 'fc_flip') state.flipped = !state.flipped;
  else if (action === 'fc_next') { state.cardIdx = state.cardIdx + 1; state.flipped = false; }
  else if (action === 'fc_deck') { state.deckIdx = (state.deckIdx + 1) % Math.max(1, decks.length); state.cardIdx = 0; state.flipped = false; }

  state.wordId = words[state.wordIdx % words.length].id;
  state.quizId = quizzes[state.quizIdx % quizzes.length].id;
  writeJSON(stateKey, state);

  const crewId = snap.crew || 'luffy';
  const tier = Math.max(0, Math.min(5, Number(snap.flameTier) || 0));
  const [crewImg, flameImg] = await Promise.all([
    loadCachedImage('crew-' + crewId, 'img/crew/' + crewId + '.webp'),
    loadCachedImage('flame-' + tier, 'img/streak/flame-' + tier + '.webp')
  ]);

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.colors = [THEME.bgTop, THEME.bgBot];
  grad.locations = [0, 1];
  w.backgroundGradient = grad;
  w.setPadding(12, 13, 12, 13);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60000);

  const isStack = !!lockedTab;
  if (!isStack) {
    addTopTabBar(w, state.tab);
    w.addSpacer(9);
  }
  const canTap = typeof new ListWidget().addStack().setAction === 'function';

  if (!canTap) {
    const old = w.addText('Cập nhật Scriptable lên bản 1.8 để bấm được nút');
    old.font = Font.semiboldSystemFont(10.5);
    old.textColor = THEME.badText;
    w.addSpacer(4);
  }

  const imgs = { crew: crewImg, flame: flameImg };
  if (state.tab === 'quiz') renderTabQuiz(w, snap, state, imgs, isStack);
  else if (state.tab === 'flash') renderTabFlash(w, snap, state, imgs, isStack);
  else renderTabVocab(w, snap, state, imgs, isStack);

  return w;
}

(async () => {
  if (config.runsInWidget) {
    const widget = await runWidget();
    Script.setWidget(widget);
    Script.complete();
  } else {
    // Khi bấm ▶ chạy thử trong app Scriptable: chọn nhanh mặt muốn xem trước
    const a = new Alert();
    a.title = 'Hải Trình N3 — Xem trước Widget';
    a.message = CONFIG.token ? 'Đã gắn mã đồng bộ cá nhân ✓' : 'Chưa gắn mã → đang dùng dữ liệu mẫu / công khai';
    a.addAction('Widget 3 tab: Từ vựng');
    a.addAction('Widget 3 tab: Câu hỏi');
    a.addAction('Widget 3 tab: Flashcard');
    a.addAction('Ngăn xếp để vuốt (không có tab)');
    a.addCancelAction('Đóng');
    const pick = await a.presentSheet();
    if (pick === 0) (await runWidget({ lockedTab: '', tab: 'vocab' })).presentLarge();
    else if (pick === 1) (await runWidget({ lockedTab: '', tab: 'quiz', quizPick: 0 })).presentLarge();
    else if (pick === 2) (await runWidget({ lockedTab: '', tab: 'flash', flipped: false })).presentLarge();
    else if (pick === 3) (await runWidget({ lockedTab: 'vocab', tab: 'vocab' })).presentLarge();
    Script.complete();
  }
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
