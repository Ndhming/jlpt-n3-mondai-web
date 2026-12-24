/**
 * Hệ thống kịch bản Web Push Notification kiểu Duolingo (Chiikawa × One Piece).
 * Nguồn chân lý đồng bộ với docs/kich-ban-thong-bao.xlsx:
 * - 5 kịch bản: NOTI_01 (Nhắc hằng ngày), NOTI_02 (Cứu Streak 21:30), NOTI_03 (Nhắc Boss 19:30),
 *   NOTI_04 (Nghỉ 3 ngày), NOTI_05 (Nghỉ 7 ngày → tự tạm ngưng).
 * - 9 thành viên Băng Mũ Rơm × 5 kịch bản = 45 câu thoại.
 * - Luật Smart Skip: chỉ tính "đã học hôm nay" khi hoàn thành 1 trong 4 mốc chuẩn:
 *   (1) 1 bài Lộ trình · (2) 1 bài test đầy đủ (không nộp non) · (3) 1 phiên Đấu Boss · (4) 1 phiên Pomodoro.
 *
 * LƯU Ý ĐỒNG BỘ: khi thêm/bớt/sửa Nhân vật Băng Mũ Rơm hoặc Đấu Boss, cập nhật đồng bộ file này + docs/kich-ban-thong-bao.xlsx.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.N3Notify = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const SCENARIOS = [
    { id: 'NOTI_01', name: 'Nhắc học hằng ngày', url: '#/path', tag: 'n3-daily' },
    { id: 'NOTI_02', name: 'Cứu Streak cuối ngày', url: '#/path', tag: 'n3-streak' },
    { id: 'NOTI_03', name: 'Nhắc Đấu Boss Daily', url: '#/boss', tag: 'n3-boss' },
    { id: 'NOTI_04', name: 'Nhớ bạn (Nghỉ 3 ngày)', url: '#/', tag: 'n3-idle-3' },
    { id: 'NOTI_05', name: 'Tạm biệt nhẹ (Nghỉ 7 ngày)', url: '#/', tag: 'n3-idle-7' }
  ];
  const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map(s => [s.id, s]));

  const DEFAULT_PREFS = Object.freeze({
    enabled: false,
    hour: 20,
    minute: 0,
    streakRescue: true,
    bossRemind: true,
    tzOffsetMin: 420 // UTC+7 mặc định
  });

  // Tên hiện ở tiêu đề thông báo (kiểu Duolingo: mỗi tin là 1 nhân vật nhắn cho bạn). Thứ tự này cũng là thứ tự xoay vòng.
  const CREW_TITLES = {
    luffy: 'Luffy 👒', zoro: 'Zoro ⚔️', nami: 'Nami 🍊', usopp: 'Usopp 🎯', sanji: 'Sanji 🍳',
    chopper: 'Chopper 🌸', robin: 'Robin 📖', franky: 'Franky 🤖', brook: 'Brook 🎻'
  };
  const CREW_ORDER = Object.keys(CREW_TITLES);

  // 45 câu thoại: 9 thành viên Băng Mũ Rơm × 5 kịch bản
  const CREW_LINES = {
    luffy: {
      NOTI_01: '⛵ Shishishi! Tàu Sunny nhổ neo rồi, làm 1 bài N3 rồi đi tiếp nào!',
      NOTI_02: '🔥 Ê, chuỗi {streak} ngày sắp tắt kìa! Vào làm 1 bài giữ lửa với mình đi!',
      NOTI_03: '⚔️ {bossName} đang chặn đường! Vào đấm bay nó với mình nào!',
      NOTI_04: '🍖 3 ngày không thấy bạn, mình ăn mất phần thịt của bạn rồi đó!',
      NOTI_05: '👋 Mình thôi réo nhé. Khi nào muốn ra khơi lại thì lên tàu, mình vẫn chờ!'
    },
    zoro: {
      NOTI_01: '🗡️ Đến giờ luyện rồi. 1 bài N3, không lạc đường đâu.',
      NOTI_02: '🔥 {streak} ngày rèn luyện mà bỏ tối nay à? Làm 1 bài rồi ngủ.',
      NOTI_03: '⚔️ {bossName} tới rồi. Rút kiếm đi, ta đánh cùng.',
      NOTI_04: '😴 3 ngày rồi. Ta ngủ trưa còn không lâu thế.',
      NOTI_05: '🌙 Ta không gọi nữa. Sẵn sàng thì tự quay lại luyện tiếp.'
    },
    nami: {
      NOTI_01: '🍊 Tới giờ gom Berry rồi~ Xong 1 bài N3 là có phần nha!',
      NOTI_02: '🔥 Bỏ chuỗi {streak} ngày là lỗ nặng đó! Làm 1 bài gỡ lại ngay~',
      NOTI_03: '💰 Hạ {bossName} là có thưởng đó! Vào đánh rồi chia Berry với mình~',
      NOTI_04: '🌊 3 ngày không có đồng Berry nào luôn… Về tàu làm 1 bài đi mà~',
      NOTI_05: '💌 Mình ngừng nhắc nha, miễn phí đó. Rảnh thì ghé tàu chơi~'
    },
    usopp: {
      NOTI_01: '🎯 Thuyền trưởng Usopp gọi! 8.000 thuyền viên đang chờ bạn làm 1 bài N3!',
      NOTI_02: '🚨 Báo động! Chuỗi {streak} ngày sắp bay màu, mau vào làm 1 bài!',
      NOTI_03: '⚔️ {bossName} kìa! Mình yểm trợ từ xa… thật xa. Bạn lên trước nha!',
      NOTI_04: '🤥 3 ngày vắng bạn mà mình không buồn chút nào đâu. Thật đó…',
      NOTI_05: '🏳️ Mình hạ cờ nhắc nhé. Quay lại thì nhớ báo thuyền trưởng Usopp!'
    },
    sanji: {
      NOTI_01: '🍵 Trà vừa pha xong. Làm 1 bài N3 rồi nhâm nhi nhé~',
      NOTI_02: '🔥 Bếp lửa {streak} ngày sắp nguội rồi. Vào làm 1 bài giữ ấm nào~',
      NOTI_03: '🍽️ {bossName} phá cửa bếp rồi! Hạ xong mình đãi cả bàn~',
      NOTI_04: '🍲 Phần của bạn mình hâm lại 3 ngày rồi đó. Về ăn rồi làm 1 bài nhé~',
      NOTI_05: '☕ Mình tạm cất chuông. Lúc nào bạn ghé, bếp vẫn sáng đèn~'
    },
    chopper: {
      NOTI_01: '🌸 Ư… tới giờ học rồi nè. Làm 1 bài N3 với mình nha~',
      NOTI_02: '🔥 Waa, chuỗi {streak} ngày sắp tắt mất! 1 bài thôi là cứu được liền!',
      NOTI_03: '⚔️ {bossName} tới rồi, mình run quá… Bạn vào đánh cùng mình nha!',
      NOTI_04: '🩺 3 ngày rồi, bạn có bị ốm không? Khỏe thì ghé làm 1 bài nha…',
      NOTI_05: '💤 Bác sĩ Chopper cho bạn nghỉ nè. Mình không nhắc nữa, khỏe rồi ghé nha~'
    },
    robin: {
      NOTI_01: '📖 Fufufu, trang hôm nay có vài từ thú vị. Đọc cùng mình 1 bài nhé.',
      NOTI_02: '🔥 {streak} ngày là một trang sử đẹp. Làm 1 bài để viết tiếp tối nay nhé.',
      NOTI_03: '⚔️ {bossName} đang đợi. Cứ bình tĩnh phân tích, chúng ta sẽ thắng.',
      NOTI_04: '🌙 3 ngày trôi qua rồi nhỉ. Có vài từ sắp quên mất rồi đấy.',
      NOTI_05: '🕯️ Mình để bạn yên tĩnh nhé. Sách vẫn mở ở trang bạn dừng lại.'
    },
    franky: {
      NOTI_01: '⭐ SUUUPER giờ học!! Nạp 1 bài N3 cho máy nóng lên nào!',
      NOTI_02: '🔥 Động cơ {streak} ngày sắp hết cola!! Nạp 1 bài gấp!!',
      NOTI_03: '🤖 {bossName} xuất kích!! Cho nó nếm đòn SUUUPER đi nào!',
      NOTI_04: '🔧 Máy nằm im 3 ngày rồi! Vào làm 1 bài cho nổ máy lại nào!',
      NOTI_05: '🛠️ Mình cho chuông đi bảo trì nhé. Quay lại là chạy SUUUPER liền!'
    },
    brook: {
      NOTI_01: '🎵 Yohohoho~ Đến giờ ôn N3 rồi, làm 1 bài theo nhịp mình nhé ♪',
      NOTI_02: '🔥 Chuỗi {streak} ngày sắp lỡ nhịp, tim mình thót lại! Mà mình làm gì có tim ♪ Vào làm 1 bài nhé!',
      NOTI_03: '🎻 Khúc chiến đấu với {bossName} bắt đầu rồi! Vào sân cùng mình nào ♪',
      NOTI_04: '💀 3 ngày chờ bạn, mình gầy trơ xương… À, vốn là xương mà ♪',
      NOTI_05: '🎼 Bản nhạc nhắc nhở xin tạm hạ màn. Hẹn gặp bạn ở khúc sau nhé ♪'
    }
  };

  function resolveCrew(id) {
    return CREW_LINES[id] ? id : 'luffy';
  }

  /** Nhân vật gửi tin: mỗi kịch bản trong ngày 1 người khác nhau, hôm sau lại đổi (9 ngày hết 1 vòng) */
  function pickCrew(scenarioId, dayKey) {
    const day = Math.round((parseDayKey(dayKey) || 0) / 86400000);
    const sc = Math.max(0, SCENARIOS.findIndex(s => s.id === scenarioId));
    return CREW_ORDER[(day * 4 + sc) % CREW_ORDER.length];
  }

  function formatTemplate(str, vars) {
    return String(str || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));
  }

  function buildNotification(scenarioId, ctx) {
    const sc = SCENARIO_MAP[scenarioId] || SCENARIOS[0];
    const crewId = resolveCrew(ctx && ctx.crewId);
    const vars = {
      streak: Math.max(1, Number(ctx && ctx.streak) || 1),
      bossName: (ctx && ctx.bossName) || 'Buggy'
    };
    return {
      scenario: sc.id,
      crewId,
      title: CREW_TITLES[crewId],
      body: formatTemplate(CREW_LINES[crewId][sc.id], vars),
      url: sc.url,
      tag: sc.tag,
      icon: 'img/crew/' + crewId + '.webp', // iPhone bỏ qua icon này, luôn hiện icon app → tên + emoji ở tiêu đề
      badge: 'icons/favicon-64.png'
    };
  }

  /**
   * 4 mốc học chuẩn được tính là "đã học hôm nay" (Smart Skip):
   * - path: hoàn thành 1 bài trong Lộ trình
   * - quiz: hoàn thành 1 bài test đầy đủ (không nộp non: !incomplete)
   * - boss: hoàn thành 1 phiên Đấu Boss
   * - pomo: hoàn thành 1 phiên tập trung Pomodoro
   */
  function isValidStudyCompletion(ev) {
    if (!ev || !ev.completed) return false;
    if (ev.kind === 'path') return !ev.incomplete;
    if (ev.kind === 'quiz') return !ev.incomplete;
    if (ev.kind === 'boss') return true;
    if (ev.kind === 'pomo') return true;
    return false;
  }

  function parseDayKey(dayKey) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || ''));
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function daysSince(fromDayKey, toDayKey) {
    const a = parseDayKey(fromDayKey), b = parseDayKey(toDayKey);
    if (a == null || b == null) return 0;
    return Math.round((b - a) / 86400000);
  }

  function clampSlot(hour, minute) {
    const h = Math.max(0, Math.min(23, Math.floor(Number(hour) || 0)));
    const mRaw = Math.max(0, Math.min(59, Math.floor(Number(minute) || 0)));
    const m = Math.floor(mRaw / 15) * 15;
    return { hour: h, minute: m };
  }

  function timeSlots() {
    const out = [];
    for (let h = 6; h <= 23; h++) {
      for (const m of [0, 15, 30, 45]) {
        const label = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
        out.push({ hour: h, minute: m, value: label, label });
      }
    }
    return out;
  }

  function toMin(h, m) { return h * 60 + m; }

  /**
   * Đánh giá 1 mốc cron 15 phút xem thiết bị này có nên bắn thông báo không.
   * Dùng chung cho Cloudflare Worker Cron lẫn Admin Sandbox "Giả lập Cron ngay".
   */
  function evaluateSchedule(state, nowCtx) {
    if (!state || !state.enabled) return { fire: false, reason: 'disabled' };
    if (state.paused) return { fire: false, reason: 'paused_after_7d' };

    const dayKey = nowCtx.dayKey;
    const nowSlot = clampSlot(nowCtx.hour, nowCtx.minute);
    const nowMin = toMin(nowSlot.hour, nowSlot.minute);
    const userSlot = clampSlot(state.hour != null ? state.hour : 20, state.minute != null ? state.minute : 0);
    const userMin = toMin(userSlot.hour, userSlot.minute);
    const sent = state.sent || {};
    const studiedToday = !!(state.lastStudiedDay && state.lastStudiedDay === dayKey);
    // Nghỉ lâu rồi mới bật nhắc học → đếm ngày nghỉ từ hôm bật
    const refDay = [state.lastStudiedDay || '', state.subscribedDay || ''].sort()[1];
    const idleDays = refDay ? daysSince(refDay, dayKey) : 0;
    const bossName = nowCtx.bossName || state.bossName || 'Buggy';
    const rawStreak = Math.max(0, Number(state.streak) || 0);
    // Nếu nghỉ >= 2 ngày không mở app thì chuỗi thực tế đã đứt về 0 → không bắn nhầm NOTI_02
    const sinceStudy = state.lastStudiedDay ? daysSince(state.lastStudiedDay, dayKey) : idleDays;
    const streak = (!studiedToday && sinceStudy >= 2) ? 0 : rawStreak;
    const notify = sc => buildNotification(sc, { crewId: pickCrew(sc, dayKey), streak, bossName });
    const streakRescueOn = state.streakRescue !== false;
    const bossRemindOn = state.bossRemind !== false;

    // 1. Tầng kéo quay lại (nghỉ >= 3 ngày kể từ lần học cuối hoặc ngày bật Noti): nhường hoàn toàn, không bắn NOTI_01/02/03
    if (!studiedToday && idleDays >= 7) {
      if (nowMin === userMin && sent.NOTI_05 !== refDay) {
        return {
          fire: true,
          scenario: 'NOTI_05',
          sentMark: refDay,
          nextPaused: true,
          notification: notify('NOTI_05')
        };
      }
      return { fire: false, reason: 'idle_7d_waiting_or_done' };
    }
    if (!studiedToday && idleDays >= 3) {
      if (idleDays === 3 && nowMin === userMin && sent.NOTI_04 !== refDay) {
        return {
          fire: true,
          scenario: 'NOTI_04',
          sentMark: refDay,
          notification: notify('NOTI_04')
        };
      }
      return { fire: false, reason: 'idle_3d_skip_daily' };
    }

    // 2. NOTI_03: Nhắc Đấu Boss Daily lúc 19:30 (mở Ca Tối 19:30–22:00)
    const bossEligibleToday = !!(bossRemindOn && state.bossFeatureOpen && state.bossUnlocked);
    const bossPlayedToday = !!(state.bossPlaysDay === dayKey && (Number(state.bossPlaysCount) || 0) > 0);
    if (nowMin === toMin(19, 30) && bossEligibleToday && !bossPlayedToday && sent.NOTI_03 !== dayKey) {
      return {
        fire: true,
        scenario: 'NOTI_03',
        sentMark: dayKey,
        notification: notify('NOTI_03')
      };
    }

    // 3. NOTI_02: Cứu Streak cuối ngày lúc 21:30
    if (nowMin === toMin(21, 30) && streakRescueOn && streak >= 1 && !studiedToday && sent.NOTI_02 !== dayKey) {
      return {
        fire: true,
        scenario: 'NOTI_02',
        sentMark: dayKey,
        notification: notify('NOTI_02')
      };
    }

    // 4. NOTI_01: Nhắc học hằng ngày theo khung giờ user chọn
    // Nếu user đặt 19:30 trùng giờ Boss và hôm nay có Boss → dời NOTI_01 sang 20:00
    const effectiveDailyMin = (userMin === toMin(19, 30) && (sent.NOTI_03 === dayKey || (bossEligibleToday && !bossPlayedToday)))
      ? toMin(20, 0)
      : userMin;

    if (nowMin !== effectiveDailyMin) return { fire: false, reason: 'not_scheduled_slot' };
    if (studiedToday) return { fire: false, reason: 'already_studied_today' };
    if (sent.NOTI_01 === dayKey) return { fire: false, reason: 'already_sent_today' };

    // Chống trùng với NOTI_02: nếu giờ học nằm trong khoảng 21:00–22:00 và có streak >= 1 → gộp vào NOTI_02
    if (streakRescueOn && streak >= 1 && effectiveDailyMin >= toMin(21, 0) && effectiveDailyMin <= toMin(22, 0)) {
      return { fire: false, reason: 'merged_into_streak_rescue' };
    }

    return {
      fire: true,
      scenario: 'NOTI_01',
      sentMark: dayKey,
      notification: notify('NOTI_01')
    };
  }

  return {
    SCENARIOS,
    SCENARIO_MAP,
    DEFAULT_PREFS,
    CREW_LINES,
    CREW_TITLES,
    pickCrew,
    resolveCrew,
    buildNotification,
    isValidStudyCompletion,
    daysSince,
    clampSlot,
    timeSlots,
    evaluateSchedule
  };
});
