/**
 * Đếm thời gian học thực (bản 2.0) — logic thuần, không DOM. UMD: window.N3StudyTime / require().
 * Chỉ cộng giờ khi: tab đang hiện + đang ở trang học (làm bài / flashcard / game / tự viết) + có thao tác trong 60 giây gần nhất.
 * Cách dùng: st = create(); input(st, now) mỗi lần người dùng thao tác; tick(st, now, { visible, studying }) định kỳ (vd 5 giây)
 * → trả số GIÂY nguyên vừa học được (phần lẻ giữ lại cho lần sau).
 */
(function (root) {
  'use strict';

  const IDLE_MS = 60000;      // không thao tác quá 60 giây → ngừng đếm
  const MAX_GAP_MS = 15000;   // khoảng giữa 2 lần tick tối đa được tính (máy ngủ / tab bị treo không cộng dồn)

  const create = () => ({ lastInput: 0, lastTick: 0, carry: 0, resume: 0 });

  /** Người dùng vừa thao tác. Nếu trước đó đã ngừng (quá 60 giây) thì chỉ tính lại từ lúc này. */
  function input(st, now) {
    if (!st.lastInput || now > st.lastInput + IDLE_MS) st.resume = now;
    st.lastInput = Math.max(st.lastInput, now);
  }

  function tick(st, now, ctx) {
    const gap = st.lastTick ? Math.max(0, Math.min(now - st.lastTick, MAX_GAP_MS)) : 0;
    st.lastTick = now;
    const c = ctx || {};
    // đoạn [now - gap, now] chỉ tính phần nằm trong [lúc bắt đầu thao tác lại, 60 giây sau lần thao tác cuối]
    const activeUntil = st.lastInput ? st.lastInput + IDLE_MS : 0;
    const from = Math.max(now - gap, st.resume), to = Math.min(now, activeUntil);
    if (!c.visible || !c.studying || to <= from) { st.carry = 0; return 0; }
    st.carry += to - from;
    const sec = Math.floor(st.carry / 1000);
    st.carry -= sec * 1000;
    return sec;
  }

  /** Phút đã học (làm tròn xuống) và % mục tiêu */
  function progress(sec, dailyMin) {
    const min = Math.floor((sec || 0) / 60);
    const goal = dailyMin > 0 ? dailyMin : 15;
    return { min, goal, pct: Math.min(100, Math.round(100 * min / goal)), done: min >= goal };
  }

  const api = { IDLE_MS, MAX_GAP_MS, create, input, tick, progress };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.N3StudyTime = api;
})(typeof window !== 'undefined' ? window : globalThis);
