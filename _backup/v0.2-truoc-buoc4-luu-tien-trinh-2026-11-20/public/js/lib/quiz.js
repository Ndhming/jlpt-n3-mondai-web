/**
 * Logic làm bài (không phụ thuộc DOM): chấm điểm, sao, đề thi thử, tô từ khoá. UMD: window.N3Quiz
 * Câu hỏi: { id, prompt, target?, choices[4], answer (1–4), vocab?, mondai }
 * Thứ tự phương án giữ nguyên như đề (giống đề thi thật) → phím 1–4 ứng đúng ①②③④.
 */
(function (root) {
  'use strict';

  const U = root.N3Util || (typeof require === 'function' ? require('./util.js') : null);

  /** Đề thi thật N3 文字・語彙: 35 câu, 30 phút — Mondai 1: 8, 2: 6, 3: 11, 4: 5, 5: 5 */
  const MOCK_PLAN = [[1, 8], [2, 6], [3, 11], [4, 5], [5, 5]];
  const MOCK_MINUTES = 30;
  const RANDOM_SIZE = 10;

  const starsFor = pct => (pct >= 100 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0);

  function isCorrect(q, choice) {
    return Number(choice) === q.answer;
  }

  /** Điểm của một lượt: answers[i] = { choice, correct } hoặc undefined (chưa làm) */
  function score(questions, answers) {
    const total = questions.length;
    const answered = answers.filter(Boolean).length;
    const correct = answers.filter(a => a && a.correct).length;
    return { total, answered, correct, pct: total ? Math.round(100 * correct / total) : 0 };
  }

  /** Lấy ngẫu nhiên n câu */
  function pickRandom(list, n, rnd) {
    return U.shuffle(list, rnd).slice(0, n);
  }

  /** Đề thi thử theo cấu trúc đề thật; pools: { 1: [câu…], …, 5: [câu…] } */
  function buildMock(pools, rnd) {
    const out = [];
    for (const [m, n] of MOCK_PLAN) {
      const pool = pools[m] || [];
      if (pool.length < n) throw new Error(`Mondai ${m} chỉ có ${pool.length} câu, cần ${n}`);
      out.push(...pickRandom(pool, n, rnd));
    }
    return out;
  }

  /** Trung bình điểm cao nhất của các đề (đề chưa làm = 0) */
  function averageBest(setIds, bestBySet) {
    if (!setIds.length) return 0;
    const sum = setIds.reduce((s, id) => s + ((bestBySet && bestBySet[id]) || 0), 0);
    return Math.round(sum / setIds.length);
  }

  const KANA = /[぀-ヿ]/;

  /**
   * Vị trí từ khoá trong câu (Mondai 5: từ có thể đã chia — 離す → 離して, 話しかける → 話しかけられた)
   * → { start, length } | null
   */
  function findKeyword(sentence, keyword) {
    const s = String(sentence || '');
    let k = String(keyword || '').replace(/^[～〜~]|[～〜~].*$/g, '');
    if (!k) return null;
    const kanaOnly = !/[\p{Script=Han}]/u.test(k);
    while (k) {
      const at = s.indexOf(k);
      if (at >= 0) return { start: at, length: k.length };
      if (!KANA.test(k.slice(-1))) break;
      k = k.slice(0, -1);
      if (kanaOnly ? k.length < 2 : !k.length) break;
    }
    return null;
  }

  /** Tách câu thành [trước, từ được tô, sau]; không tìm thấy → null */
  function splitHighlight(text, target, fuzzy) {
    const s = String(text || '');
    if (!target) return null;
    const hit = fuzzy ? findKeyword(s, target) : (s.indexOf(target) >= 0 ? { start: s.indexOf(target), length: target.length } : null);
    if (!hit) return null;
    return [s.slice(0, hit.start), s.slice(hit.start, hit.start + hit.length), s.slice(hit.start + hit.length)];
  }

  /** Từ nên hiện nét viết cho câu này (ưu tiên từ vựng đã nối) */
  function strokeWord(q, vocab) {
    const hasKanji = s => /[\p{Script=Han}]/u.test(s || '');
    const correct = q.choices[q.answer - 1];
    const candidates = [vocab && vocab.kanji, q.mondai === 2 ? correct : q.target, q.mondai === 3 ? correct : null, q.mondai === 5 ? q.prompt : null];
    return candidates.find(hasKanji) || '';
  }

  const api = { MOCK_PLAN, MOCK_MINUTES, RANDOM_SIZE, starsFor, isCorrect, score, pickRandom, buildMock, averageBest, findKeyword, splitHighlight, strokeWord };
  root.N3Quiz = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
