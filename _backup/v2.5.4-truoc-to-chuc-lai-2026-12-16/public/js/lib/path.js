/**
 * Lộ trình học (bản 2.2) — logic thuần, test Node: tests/path.test.js. Giao diện ở js/pages/path.js.
 *
 * Chặng: với Mondai 1→5, gộp câu của db.mondai[m].sets (đề bài tập, giữ thứ tự) rồi cắt 20 câu / chặng;
 * phần dư < 10 câu gộp vào chặng trước (khớp N3Plan.stageCount). Id ổn định: p-m1-01, p-m1-02…
 * Cấu trúc chặng tính lại từ dữ liệu mỗi lần, KHÔNG lưu vào bundle; bundle chỉ lưu path[id] (best, done, runs) và review[m].
 *
 * Khoá / mở: chặng k mở khi chặng k−1 đã xong; chặng đầu Mondai m mở khi m = 1 hoặc đã xong hết chặng của Mondai m−1.
 * Chinh phục Mondai m = đủ 3 vòng tổng hợp (review[m].match / abcd / race).
 */
(function (root) {
  'use strict';

  const STAGE_SIZE = 20;
  const REVIEW = { matchPairs: 15, abcd: 10, racePairs: 6 };
  const ROUNDS = ['match', 'abcd', 'race'];
  const pad2 = n => String(n).padStart(2, '0');

  /** Chia mảng câu thành các đoạn 20; đoạn cuối < 10 câu gộp vào đoạn trước */
  function chunk(list, size) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    if (out.length > 1 && out[out.length - 1].length < size / 2) out[out.length - 2] = out[out.length - 2].concat(out.pop());
    return out;
  }

  /** db (giống N3Data): db.mondai[m].sets[].questions[] có { id, vocab? } → { 1: [chặng…], …, 5: […] } */
  function buildPath(db, size) {
    const s = size || STAGE_SIZE, path = {};
    for (let m = 1; m <= 5; m++) {
      const entry = db.mondai[m];
      const qs = entry ? entry.sets.flatMap(set => set.questions) : [];
      path[m] = chunk(qs, s).map((part, i) => ({
        id: `p-m${m}-${pad2(i + 1)}`, mondai: m, index: i,
        qids: part.map(q => q.id),
        vocabIds: [...new Set(part.map(q => q.vocab).filter(Boolean))]
      }));
    }
    return path;
  }
  const allStages = path => [1, 2, 3, 4, 5].flatMap(m => path[m] || []);
  const findStage = (path, id) => allStages(path).find(st => st.id === id) || null;

  /**
   * Trạng thái lộ trình theo bundle (cần b.path, b.review).
   * @returns {{ mondai: {[m]: { stages: [{ id, index, n, state: 'done'|'current'|'locked', best }], done, total, allDone, unlocked,
   *            review: { match, abcd, race }, rounds, conquered }}, next: { type: 'stage', mondai, id, index } | { type: 'review', mondai } | { type: 'finished' } }}
   */
  function status(path, b) {
    const rec = (b && b.path) || {}, rev = (b && b.review) || {};
    const out = { mondai: {}, next: null };
    let prevAllDone = true;
    for (let m = 1; m <= 5; m++) {
      const list = path[m] || [];
      const unlocked = m === 1 || prevAllDone;
      let prevDone = unlocked, done = 0;
      const stages = list.map(st => {
        const r = rec[st.id], isDone = !!(r && r.done);
        const state = isDone ? 'done' : prevDone ? 'current' : 'locked';
        if (isDone) done++;
        prevDone = isDone;
        return { id: st.id, index: st.index, n: st.qids.length, state, best: r ? r.best || 0 : 0 };
      });
      const r = rev[m] || {}, review = { match: r.match || 0, abcd: r.abcd || 0, race: r.race || 0 };
      const rounds = ROUNDS.filter(k => review[k]).length;
      const allDone = list.length > 0 && done === list.length;
      out.mondai[m] = { stages, done, total: list.length, allDone, unlocked, review, rounds, conquered: rounds === ROUNDS.length };
      prevAllDone = allDone;
    }
    // Việc tiếp theo: Mondai nhỏ nhất chưa chinh phục — còn chặng thì học chặng, hết chặng thì chơi tổng hợp
    for (let m = 1; m <= 5 && !out.next; m++) {
      const x = out.mondai[m];
      if (!x.total || x.conquered) continue;
      if (!x.allDone) {
        const cur = x.stages.find(s => s.state === 'current');
        if (cur) out.next = { type: 'stage', mondai: m, id: cur.id, index: cur.index };
      } else out.next = { type: 'review', mondai: m };
    }
    if (!out.next) out.next = { type: 'finished' };
    return out;
  }
  /** Chặng mở được (đã xong hoặc đang học) */
  const isOpen = (st, id) => {
    for (const m of Object.keys(st.mondai)) { const s = st.mondai[m].stages.find(x => x.id === id); if (s) return s.state !== 'locked'; }
    return false;
  };

  /** Hôm nay: chặng đã xong / mục tiêu, giây đã học / mục tiêu phút (dayTotals = P.dayTotals(b, ngày)) */
  function todayPlan(dayTotals, settings, extraSec) {
    const d = dayTotals || {}, s = settings || {};
    const stagesGoal = Math.max(1, s.pathPerDay || 1), minGoal = Math.max(1, s.dailyMin || 15);
    const stages = d.path || 0, min = Math.floor(((d.sec || 0) + (extraSec || 0)) / 60);
    return { stages, stagesGoal, min, minGoal, stagesDone: stages >= stagesGoal, minDone: min >= minGoal };
  }

  /** Từ mới của chặng: từ của câu trả lời sai lên trước (giữ thứ tự xuất hiện) */
  function wordQueue(stage, wrongVocab) {
    const wrong = new Set(wrongVocab || []);
    const ids = stage.vocabIds;
    return [...ids.filter(id => wrong.has(id)), ...ids.filter(id => !wrong.has(id))].map(id => ({ id, wrong: wrong.has(id) }));
  }
  /** Từ của cả Mondai m (mọi chặng) — dùng cho vòng tổng hợp */
  const mondaiVocab = (path, m) => [...new Set((path[m] || []).flatMap(st => st.vocabIds))];

  // Xáo trộn với hàm ngẫu nhiên truyền vào
  function shuffle(list, rnd = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  /** Vòng ABCD tổng hợp: n câu ngẫu nhiên từ đề dự đoán của Mondai m; thiếu thì lấy thêm từ đề bài tập */
  function reviewQuestions(db, m, n, rnd = Math.random) {
    const e = db.mondai[m], k = n || REVIEW.abcd;
    const pre = shuffle(e.predict.flatMap(s => s.questions), rnd).slice(0, k);
    if (pre.length >= k) return pre;
    const have = new Set(pre.map(q => q.id));
    return pre.concat(shuffle(e.sets.flatMap(s => s.questions).filter(q => !have.has(q.id)), rnd).slice(0, k - pre.length));
  }

  const api = { STAGE_SIZE, REVIEW, ROUNDS, chunk, buildPath, allStages, findStage, status, isOpen, todayPlan, wordQueue, mondaiVocab, shuffle, reviewQuestions };
  root.N3Path = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
