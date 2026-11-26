/**
 * Mục tiêu học (bản 2.0): kỳ thi JLPT, số chặng lộ trình, gợi ý nhịp học. Logic thuần — UMD: window.N3Plan / require().
 * Kỳ thi JLPT trong nước: Chủ nhật đầu tiên của tháng 7 và tháng 12.
 */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const EXAM_MONTHS = [7, 12];
  const DAILY_MIN_OPTIONS = [10, 15, 20, 30, 45];
  const PACE_OPTIONS = [1, 2, 3];
  const STAGE_SIZE = 20;
  const REVIEW_BUFFER_DAYS = 30;   // học xong lộ trình trước kỳ thi ít nhất 30 ngày để ôn / thi thử

  /** Ngày thi: Chủ nhật đầu tiên của tháng (giờ máy, 0h) */
  function examDate(month, year) {
    const d = new Date(year, month - 1, 1);
    d.setDate(1 + ((7 - d.getDay()) % 7));
    return d.getTime();
  }

  function startOfDay(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  /** Số ngày còn lại tới kỳ thi (hôm thi = 0; đã qua → số âm) */
  function daysLeft(month, year, now) {
    if (!EXAM_MONTHS.includes(month) || !year) return null;
    return Math.round((examDate(month, year) - startOfDay(now == null ? Date.now() : now)) / DAY);
  }

  /** Các kỳ thi sắp tới (chưa qua), theo thứ tự thời gian */
  function upcomingExams(now, count) {
    const t = now == null ? Date.now() : now;
    const y = new Date(t).getFullYear();
    const out = [];
    for (let year = y; out.length < (count || 4); year++) {
      for (const month of EXAM_MONTHS) {
        const left = daysLeft(month, year, t);
        if (left >= 0 && out.length < (count || 4)) out.push({ month, year, left });
      }
    }
    return out;
  }

  /** Kỳ thi mặc định: kỳ gần nhất còn ≥ 30 ngày */
  function defaultExam(now) {
    return upcomingExams(now, 4).find(e => e.left >= REVIEW_BUFFER_DAYS);
  }

  /** Số chặng của một Mondai: 20 câu / chặng, chặng cuối < 10 câu thì gộp vào chặng trước */
  function stageCount(nQuestions, size) {
    const s = size || STAGE_SIZE;
    if (!(nQuestions > 0)) return 0;
    return Math.max(1, Math.floor(nQuestions / s) + (nQuestions % s >= s / 2 ? 1 : 0));
  }

  /**
   * Gợi ý số chặng mỗi ngày để học xong lộ trình trước kỳ thi ≥ 30 ngày.
   * @returns {{ pace, finishDays: {1: ngày, 2: …, 3: …}, spare: ngày dư trước hạn với nhịp gợi ý, tight: không kịp kể cả 3 chặng/ngày }}
   */
  function suggestPace(remainingStages, left) {
    const finishDays = {};
    PACE_OPTIONS.forEach(p => { finishDays[p] = Math.ceil(Math.max(0, remainingStages) / p); });
    if (left == null) return { pace: 1, finishDays, spare: null, tight: false };
    const avail = left - REVIEW_BUFFER_DAYS;
    const pace = PACE_OPTIONS.find(p => finishDays[p] <= avail) || 3;
    return { pace, finishDays, spare: avail - finishDays[pace], tight: finishDays[3] > avail };
  }

  const MONTH_LABEL = { 7: 'Tháng 7', 12: 'Tháng 12' };
  const examLabel = (month, year) => (MONTH_LABEL[month] ? `${MONTH_LABEL[month]}/${year}` : 'Chưa chọn');

  const api = { DAY, EXAM_MONTHS, DAILY_MIN_OPTIONS, PACE_OPTIONS, STAGE_SIZE, REVIEW_BUFFER_DAYS,
    examDate, daysLeft, upcomingExams, defaultExam, stageCount, suggestPace, examLabel };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.N3Plan = api;
})(typeof window !== 'undefined' ? window : globalThis);
