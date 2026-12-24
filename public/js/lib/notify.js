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

  // 45 câu thoại chuẩn: 9 thành viên Băng Mũ Rơm × 5 kịch bản ([title, body])
  const CREW_LINES = {
    luffy: {
      NOTI_01: ['⛵ Ra khơi ôn N3 thôi!', 'Shishishi! Tàu Sunny sẵn sàng rồi, làm nhanh 1 bài N3 hôm nay cùng mình nào~'],
      NOTI_02: ['🔥 Chuỗi {streak} ngày sắp tắt!', 'Ôi không, lửa chuỗi {streak} ngày sắp tắt rồi! Vào làm vèo 1 bài giữ lửa với mình đi!'],
      NOTI_03: ['⚔️ Boss {bossName} tới kìa!', '{bossName} đang khiêu chiến ngoài biển! Vào sân tung đòn Gomu Gomu hạ gục nó nào!'],
      NOTI_04: ['🌊 Tàu Sunny nhớ bạn quá!', '3 ngày rồi chưa thấy bạn lên tàu! Mình để dành sẵn 1 bài siêu gọn cho bạn nè~'],
      NOTI_05: ['⛵ Tạm cất chuông nhắc nhé!', 'Mình tạm không réo chuông nữa đâu. Khi nào rảnh lên tàu ra khơi tiếp, mình luôn đợi nhé!']
    },
    zoro: {
      NOTI_01: ['⚔️ Đến giờ rèn luyện rồi.', 'Kiếm sĩ giỏi luyện mỗi ngày. Dành 5 phút chém gọn 1 bài N3 hôm nay đi.'],
      NOTI_02: ['🔥 Giữ vững chuỗi {streak} ngày!', 'Đừng để công sức {streak} ngày đứt đoạn. Xong nhanh 1 bài rồi nghỉ.'],
      NOTI_03: ['⚔️ {bossName} đã lộ diện!', 'Giờ vàng Đấu Boss mở rồi. Rút kiếm vào trận thử sức với {bossName} đi.'],
      NOTI_04: ['🌊 Đã 3 ngày chưa vung kiếm…', 'Nghỉ hơi lâu là tay dễ cứng đấy. Quay lại làm 1 bài ngắn cho nóng người nào.'],
      NOTI_05: ['⛵ Tạm dừng nhắc nhở.', 'Ta tạm tắt chuông để ngươi nghỉ ngơi. Lúc nào sẵn sàng rèn tiếp, cứ quay lại tàu.']
    },
    nami: {
      NOTI_01: ['🍊 Giờ gom Berry N3 tới rồi~', 'Này này, vào làm 1 bài N3 nhẹ nhàng lấy EXP với Berry hôm nay đi nha~'],
      NOTI_02: ['🔥 Tiếc chuỗi {streak} ngày lắm đó!', 'Còn chút xíu nữa là hết ngày rồi! Vào làm 1 bài giữ chuỗi {streak} ngày kẻo phí~'],
      NOTI_03: ['⚔️ Săn thưởng Boss {bossName} nào!', 'Ca tối Đấu Boss mở cửa rồi! Hạ {bossName} gom Berry thôi nào~'],
      NOTI_04: ['🌊 3 ngày chưa thu hoạch rồi nè…', 'Hòn đảo N3 đang chờ bạn quay lại đó! Làm 1 bài ngắn lấy lại nhịp nha~'],
      NOTI_05: ['⛵ Mình tạm cất chuông nhé~', 'Sợ làm phiền bạn nên mình tạm dừng nhắc nha. Rảnh lúc nào ghé tàu gom Berry tiếp!']
    },
    usopp: {
      NOTI_01: ['🎯 Thuyền trưởng Usopp triệu tập!', 'Báo cáo! Đã đến giờ chinh phục N3, vào bắn hạ 1 bài ngay nào~'],
      NOTI_02: ['🔥 Báo động đỏ chuỗi {streak} ngày!', 'Nguy to rồi! Chuỗi {streak} ngày sắp bay màu, mau vào làm 1 bài cứu nguy!'],
      NOTI_03: ['⚔️ Phát hiện Boss {bossName}!', '{bossName} xuất hiện ở ca tối rồi! Đứng sau mình… à nhầm, cùng mình xông lên nào!'],
      NOTI_04: ['🌊 3 ngày rồi không thấy đồng đội…', 'Huhu thiếu bạn trên tàu buồn lắm! Ghé làm 1 bài ngắn cho vui nhà vui cửa đi~'],
      NOTI_05: ['⛵ Tạm hạ cờ nhắc nhở nhé!', 'Mình tạm dừng bắn tin để bạn nghỉ ngơi. Khi nào quay lại đại hải trình, báo mình một tiếng nhé!']
    },
    sanji: {
      NOTI_01: ['🍵 Trà nóng pha sẵn rồi đây~', 'Nghỉ tay một chút, nhâm nhi ly trà rồi làm nhẹ 1 bài N3 hôm nay nhé~'],
      NOTI_02: ['🔥 Đừng để tắt lửa chuỗi {streak} ngày!', 'Bếp lửa chuỗi {streak} ngày vẫn đang ấm, vào làm nhanh 1 bài giữ trọn vị hôm nay nhé!'],
      NOTI_03: ['⚔️ Giờ vàng tiếp chiêu {bossName}!', 'Ca tối Đấu Boss mở rồi! Xong trận với {bossName} mình đãi món ngon liền~'],
      NOTI_04: ['🌊 3 ngày chưa thấy ghé nhà bếp…', 'Mình vẫn để phần trà ấm cho bạn nè. Vào làm 1 bài ngắn khởi động lại nhé~'],
      NOTI_05: ['⛵ Tạm tắt chuông để bạn nghỉ nhé.', 'Mình tạm cất chuông nhắc ở đây. Bất cứ lúc nào bạn rảnh, tàu Sunny luôn sẵn trà nóng đón bạn~']
    },
    chopper: {
      NOTI_01: ['🌸 Ư… đến giờ học N3 rồi nè~', 'Mình chuẩn bị sẵn bài tập rồi! Vào ôn chút xíu cùng mình nha~ ♪'],
      NOTI_02: ['🔥 Ư… chuỗi {streak} ngày sắp tắt kìa!', 'Đừng để ngọn lửa {streak} ngày tắt mất nhé! Làm 1 bài nhỏ xíu thôi là giữ được liền~'],
      NOTI_03: ['⚔️ Waa! Boss {bossName} tới rồi!', 'Mình hơi run nhưng có bạn là không sợ đâu! Vào Đấu Boss ca tối cùng mình nha!'],
      NOTI_04: ['🌊 Ư… 3 ngày rồi mình nhớ bạn lắm…', 'Bạn có mệt không? Rảnh 5 phút thì ghé làm 1 bài nhẹ nhàng cùng mình nha~'],
      NOTI_05: ['⛵ Mình tạm cất chuông đây…', 'Mình không làm phiền bạn nữa đâu nha. Khi nào khỏe và rảnh thì ghé chơi với mình nhé~ ♪']
    },
    robin: {
      NOTI_01: ['📖 Giờ đọc chữ Hán hôm nay tới rồi.', 'Fufufu, hôm nay có vài từ vựng N3 khá thú vị đấy. Cùng mở sách 5 phút nhé.'],
      NOTI_02: ['🔥 Chuỗi {streak} ngày thật đáng quý.', 'Chỉ còn một chút thời gian trong ngày thôi, làm 1 bài ngắn để giữ chuỗi {streak} ngày nhé.'],
      NOTI_03: ['⚔️ {bossName} đang chờ ở Đảo Quỷ.', 'Ca tối Đấu Boss đã mở. Cùng phân tích thật bình tĩnh và hạ {bossName} nào.'],
      NOTI_04: ['🌊 Đã 3 ngày trôi qua rồi nhỉ…', 'Kiến thức sẽ nhớ lâu hơn khi ôn đều. Ghé qua làm nhẹ 1 bài cùng mình nhé.'],
      NOTI_05: ['⛵ Mình tạm dừng chuông nhắc nhé.', 'Fufufu, mình sẽ để bạn yên tĩnh nghỉ ngơi. Tàu Sunny luôn mở cửa mỗi khi bạn quay lại.']
    },
    franky: {
      NOTI_01: ['⭐ SUUUPER giờ học tới rồi!!', 'Nạp năng lượng vào nào! Làm 1 bài N3 thật bốc cho hôm nay đi!!'],
      NOTI_02: ['🔥 Cứu chuỗi {streak} ngày ngay!!', 'Ngọn lửa {streak} ngày sắp hết nhiên liệu rồi! Vào làm 1 bài nạp ga SUUUPER lẹ!'],
      NOTI_03: ['⚔️ Boss {bossName} xuất kích!!', 'Ca tối Đấu Boss mở cửa rồi! Vào cho {bossName} ăn một trận SUUUPER đã đời nào!'],
      NOTI_04: ['🌊 3 ngày chưa nổ máy rồi đó!', 'Động cơ Sunny nhớ thuyền trưởng lắm! Vào làm 1 bài ngắn khởi động lại máy đi~'],
      NOTI_05: ['⛵ Tạm tắt còi báo động nhé!', 'Mình tạm cho chuông nghỉ phép. Lúc nào bạn sẵn sàng bùng nổ lại, tàu Sunny luôn sẵn sàng!']
    },
    brook: {
      NOTI_01: ['🎵 Yohohoho~ Đến giờ ôn N3 rồi ♪', 'Cùng ngân nga vài từ vựng N3 và làm 1 bài nhẹ nhàng hôm nay nhé~'],
      NOTI_02: ['🔥 Giữ nhịp chuỗi {streak} ngày nào!', 'Yohohoho… chuỗi {streak} ngày sắp lỡ nhịp rồi! Vào làm nhanh 1 bài kẻo tiếc nhé ♪'],
      NOTI_03: ['⚔️ Khúc nhạc Đấu Boss {bossName}!', 'Ca tối Đấu Boss bắt đầu rồi! Vào so tài cùng {bossName} cho rộn ràng nào~ ♪'],
      NOTI_04: ['🌊 3 ngày rồi vắng tiếng nhạc…', 'Yohohoho, tàu Sunny hơi vắng vẻ khi thiếu bạn đó! Ghé làm 1 bài ngắn nhé~'],
      NOTI_05: ['⛵ Tạm hạ màn chuông nhắc nhé ♪', 'Mình xin phép tạm dừng nhắc để bạn nghỉ ngơi. Hẹn gặp lại bạn trên tàu Sunny sớm nhé~']
    }
  };

  function resolveCrew(id) {
    return CREW_LINES[id] ? id : 'luffy';
  }

  function formatTemplate(str, vars) {
    return String(str || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));
  }

  function buildNotification(scenarioId, ctx) {
    const sc = SCENARIO_MAP[scenarioId] || SCENARIOS[0];
    const crewId = resolveCrew(ctx && ctx.crewId);
    const pair = CREW_LINES[crewId][sc.id] || CREW_LINES.luffy.NOTI_01;
    const vars = {
      streak: Math.max(1, Number(ctx && ctx.streak) || 1),
      bossName: (ctx && ctx.bossName) || 'Buggy'
    };
    return {
      scenario: sc.id,
      title: formatTemplate(pair[0], vars),
      body: formatTemplate(pair[1], vars),
      url: sc.url,
      tag: sc.tag,
      icon: 'icons/icon-192.png',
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
    const refDay = state.lastStudiedDay || state.subscribedDay || '';
    const idleDays = refDay ? daysSince(refDay, dayKey) : 0;
    const bossName = nowCtx.bossName || state.bossName || 'Buggy';
    const rawStreak = Math.max(0, Number(state.streak) || 0);
    // Nếu nghỉ >= 2 ngày không mở app thì chuỗi thực tế đã đứt về 0 → không bắn nhầm NOTI_02
    const streak = (!studiedToday && idleDays >= 2) ? 0 : rawStreak;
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
          notification: buildNotification('NOTI_05', { crewId: state.crewId, streak, bossName })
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
          notification: buildNotification('NOTI_04', { crewId: state.crewId, streak, bossName })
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
        notification: buildNotification('NOTI_03', { crewId: state.crewId, streak, bossName })
      };
    }

    // 3. NOTI_02: Cứu Streak cuối ngày lúc 21:30
    if (nowMin === toMin(21, 30) && streakRescueOn && streak >= 1 && !studiedToday && sent.NOTI_02 !== dayKey) {
      return {
        fire: true,
        scenario: 'NOTI_02',
        sentMark: dayKey,
        notification: buildNotification('NOTI_02', { crewId: state.crewId, streak, bossName })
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
      notification: buildNotification('NOTI_01', { crewId: state.crewId, streak, bossName })
    };
  }

  return {
    SCENARIOS,
    SCENARIO_MAP,
    DEFAULT_PREFS,
    CREW_LINES,
    resolveCrew,
    buildNotification,
    isValidStudyCompletion,
    daysSince,
    clampSlot,
    timeSlots,
    evaluateSchedule
  };
});
