/**
 * Kiểm duyệt tên hiển thị (logic thuần, UMD: window.N3NameFilter, test Node: tests/name-filter.test.js).
 * - Độ dài 2–24 ký tự; cho phép chữ cái (Việt/Nhật/Anh), số, khoảng trắng, `-`, `_`, `.`.
 * - Lọc từ thô tục / chửi thề tiếng Việt (có dấu, không dấu, biến thể lách dấu/số) & tiếng Anh phổ biến,
 *   tránh bắt nhầm tên tiếng Việt phổ biến (Phúc, Đức, Long, Hùng, Dương...).
 * - Chặn từ mạo danh quản trị (admin, mod, system, staff, official, super saiyan).
 */
(function (root) {
  'use strict';

  const MIN_LEN = 2;
  const MAX_LEN = 24;
  // Cho phép chữ cái Unicode (Việt, Nhật Hiragana/Katakana/Kanji, Latin), chữ số, khoảng trắng, '-', '_', '.'
  const ALLOWED_RE = /^[\p{L}\p{M}\p{N} ._-]+$/u;

  // Từ đơn (so khớp theo ranh giới từ sau khi tách token, tránh bắt nhầm tên Việt như Phúc/Đức/Long)
  const BAD_TOKENS = new Set([
    // Tiếng Việt không dấu
    'dit', 'du', 'dm', 'dmm', 'dcm', 'dcmm', 'dkm', 'dkmm', 'vkl', 'vcl', 'vl', 'cc', 'cl', 'clm', 'clgt',
    'cac', 'cak', 'kac', 'lon', 'loz', 'l0n', 'buoi', 'cu', 'deo', 'đeo', 'de0', 'địt', 'đụ', 'đéo',
    'chode', 'sucvat', 'matday', 'khonnan', 'ngulon', 'nguvl', 'occho', 'daubuoi', 'ml', 'tml',
    'phò', 'pho', 'diem', 'cave', 'bitch', 'fuck', 'fck', 'fuk', 'shit', 'shjt', 'dick', 'cock', 'pussy',
    'cunt', 'asshole', 'bastard', 'slut', 'whore', 'nigger', 'nigga', 'porn', 'xxx', 'sex', 'hentai'
  ]);

  // Cụm từ có dấu tiếng Việt rõ nghĩa thô tục (không bắt nhầm tên bình thường như "Phở", "Cư", "Cũ")
  const BAD_VI_EXACT = new Set([
    'địt', 'đụ', 'đéo', 'cặc', 'lồn', 'buồi', 'đĩ', 'phò', 'điếm', 'chó đẻ', 'súc vật', 'óc chó', 'mất dạy', 'khốn nạn'
  ]);

  // Chuỗi con dài / dính liền (lách bằng dấu chấm/gạch/số kiểu f.u.c.k, d.i.t, d.m.m, c.a.c, s.h.i.t)
  const BAD_COMPACT = [
    'ditme', 'ditconme', 'duconme', 'duma', 'dume', 'dcm', 'dkm', 'dmm', 'vkl', 'vcl',
    'daubuoi', 'occho', 'sucvat', 'chode', 'matday', 'khonnan', 'ngulon', 'nguvl', 'conlon', 'cailon', 'concu', 'caicac',
    'fuck', 'motherfuck', 'bullshit', 'asshole', 'bitch', 'nigger', 'nigga', 'pornhub', 'blowjob', 'handjob', 'hentai'
  ];

  // Từ nhạy cảm nếu cố tình chèn ký tự phân tách từng chữ cái (vd "d.i.t", "c.a.c", "l.o.n", "s.h.i.t")
  const BAD_SPELLED = new Set(['dit', 'dm', 'dmm', 'dcm', 'cac', 'lon', 'deo', 'buoi', 'fuck', 'shit', 'cunt', 'dick', 'cock', 'porn']);

  // Từ mạo danh quản trị
  const RESERVED_TOKENS = new Set(['admin', 'administrator', 'moderator', 'mod', 'system', 'staff', 'official', 'gm', 'gamemaster']);
  const RESERVED_PHRASES = ['super saiyan', 'supersaiyan', 'quan tri', 'ban quan tri'];

  function stripDiacritics(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();
  }

  function unLeet(str) {
    return str
      .replace(/0/g, 'o')
      .replace(/1/g, 'i')
      .replace(/3/g, 'e')
      .replace(/4/g, 'a')
      .replace(/5/g, 's')
      .replace(/7/g, 't')
      .replace(/@/g, 'a')
      .replace(/\$/g, 's');
  }

  function cleanInput(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasSpelledOutBad(raw) {
    // Phát hiện kiểu gõ lách bằng dấu chấm/gạch/sao giữa các ký tự đơn lẻ: "d.i.t", "f.u.c.k", "c.a.c"
    const groups = String(raw || '').toLowerCase().split(/\s+/);
    for (const g of groups) {
      if (/[._*-]/.test(g)) {
        const parts = g.split(/[._*-]+/).filter(Boolean);
        if (parts.length >= 2 && parts.every(p => p.length <= 2)) {
          const joined = unLeet(stripDiacritics(parts.join('')));
          if (BAD_SPELLED.has(joined)) return true;
        }
      }
    }
    return false;
  }

  function validate(raw, opts = {}) {
    const clean = cleanInput(raw);
    if (!clean) return { ok: false, clean, reason: 'empty', error: 'Hãy nhập tên gọi của bạn nhé!' };
    if (clean.length < MIN_LEN) return { ok: false, clean, reason: 'short', error: `Tên gọi cần ít nhất ${MIN_LEN} ký tự.` };
    if (clean.length > MAX_LEN) return { ok: false, clean, reason: 'long', error: `Tên gọi tối đa ${MAX_LEN} ký tự thôi nhé.` };
    if (!ALLOWED_RE.test(clean)) {
      return { ok: false, clean, reason: 'chars', error: 'Tên chỉ nên dùng chữ cái, số, khoảng trắng hoặc dấu - _ .' };
    }

    const lower = clean.toLowerCase();
    for (const exact of BAD_VI_EXACT) {
      const re = new RegExp(`(^|[\\s._-])${exact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[\\s._-])`, 'i');
      if (re.test(lower)) {
        return { ok: false, clean, reason: 'profanity', error: 'Tên này chứa từ ngữ chưa phù hợp. Hãy chọn một biệt danh thân thiện hơn nhé!' };
      }
    }

    if (hasSpelledOutBad(clean)) {
      return { ok: false, clean, reason: 'profanity', error: 'Tên này chứa từ ngữ chưa phù hợp. Hãy chọn một biệt danh thân thiện hơn nhé!' };
    }

    const ascii = stripDiacritics(clean);
    const tokens = ascii.split(/[^a-z0-9]+/).filter(Boolean);
    const leetTokens = tokens.map(unLeet);

    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      const ltk = leetTokens[i];
      // Tránh bắt nhầm tên Việt phổ biến khi bỏ dấu ("cu" trong "Cư", "pho" trong "Phở", "lon" trong "Lơn" chỉ chặn khi có dấu hoặc viết lách số)
      if ((tk === 'cu' || tk === 'pho') && !BAD_VI_EXACT.has(lower.split(/[^a-zà-ỹ0-9]+/i)[i])) continue;
      if (BAD_TOKENS.has(tk) || BAD_TOKENS.has(ltk)) {
        return { ok: false, clean, reason: 'profanity', error: 'Tên này chứa từ ngữ chưa phù hợp. Hãy chọn một biệt danh thân thiện hơn nhé!' };
      }
    }

    const compact = unLeet(ascii.replace(/[^a-z0-9]/g, ''));
    for (const bad of BAD_COMPACT) {
      if (compact.includes(bad)) {
        return { ok: false, clean, reason: 'profanity', error: 'Tên này chứa từ ngữ chưa phù hợp. Hãy chọn một biệt danh thân thiện hơn nhé!' };
      }
    }

    if (!opts.allowReserved) {
      for (const tk of leetTokens) {
        if (RESERVED_TOKENS.has(tk)) {
          return { ok: false, clean, reason: 'reserved', error: 'Tên này trùng với chức danh hệ thống. Hãy chọn biệt danh khác nhé!' };
        }
      }
      const spaced = leetTokens.join(' ');
      for (const phrase of RESERVED_PHRASES) {
        if (spaced.includes(phrase) || compact.includes(phrase.replace(/\s+/g, ''))) {
          return { ok: false, clean, reason: 'reserved', error: 'Tên này trùng với chức danh hệ thống. Hãy chọn biệt danh khác nhé!' };
        }
      }
    }

    return { ok: true, clean, reason: '', error: '' };
  }

  const api = { MIN_LEN, MAX_LEN, cleanInput, validate };
  root.N3NameFilter = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
