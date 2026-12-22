/**
 * Hình minh họa: thủy thủ đoàn One Piece × Chiikawa, tàu Thousand Sunny, cây trồng, cảnh biển.
 */
(function (root) {
  'use strict';

  const LEGACY_MAP = {
    chiikawa: 'luffy',
    hachiware: 'chopper',
    usagi: 'usopp',
    momonga: 'nami',
    kurimanju: 'sanji',
    rakko: 'zoro'
  };

  // Thủy thủ đoàn Băng Mũ Rơm (phiên bản Chiikawa)
  const CREW = {
    luffy: { name: 'Luffy', jp: 'ルフィ', hi: 'Ra khơi thôi! Mình nhất định sẽ chinh phục JLPT N3~ ♪', ok: ['Tuyệt vời! Chính xác rồi~ ✨', 'Shishishi! Giỏi quá đi!', 'Tiến thẳng tới N3 nào!'], ng: ['Không sao đâu, làm lại là thắng ngay!', 'Hì hì, xem lại giải thích rồi đi tiếp nhé!'] },
    zoro: { name: 'Zoro', jp: 'ゾロ', hi: 'Tập trung. Kiếm sĩ giỏi không bao giờ chùn bước trước chữ Hán.', ok: ['Chém gọn. Tiếp tục.', 'Chuẩn xác.'], ng: ['Bình tĩnh. Nhìn kỹ lại nét chữ.', 'Ghi nhớ lỗi này, lần sau không sai nữa.'] },
    nami: { name: 'Nami', jp: 'ナミ', hi: 'Học chắc từng đảo để gom thật nhiều berry nhé~', ok: ['Chuẩn luôn! Thêm berry rồi~ ✨', 'Thông minh lắm!'], ng: ['Khoan đã, câu này dễ bẫy lắm đó!', 'Xem kỹ lại nghĩa rồi làm lại nha~'] },
    usopp: { name: 'Usopp', jp: 'ウソップ', hi: 'Thuyền trưởng Usopp dẫn đường! 1.272 câu N3 chỉ là chuyện nhỏ~', ok: ['Bách phát bách trúng!!', 'Chuẩn không cần chỉnh~'], ng: ['Á á câu này hơi hiểm! Xem lại tí nào~', 'Bình tĩnh, nhắm lại cho kỹ!'] },
    sanji: { name: 'Sanji', jp: 'サンジ', hi: 'Học xong một chặng rồi nghỉ uống trà thưởng thức thành quả nhé~', ok: ['Hoàn hảo như món ăn thượng hạng!', 'Tuyệt cú mèo~'], ng: ['Từ từ thôi, đọc kỹ ngữ cảnh câu nhé.', 'Không sao, nếm lại cho nhớ vị!'] },
    chopper: { name: 'Chopper', jp: 'チョッパー', hi: 'Ư… cố lên nhé! Mình cùng ôn từ vựng N3 mỗi ngày nào~ ♪', ok: ['Waa… đúng rồi! Giỏi quá~ ✨', 'Hehe, nhớ rồi nè ♪'], ng: ['Ư… không sao đâu, mình cùng xem lại nhé!', 'Đừng lo, sai một lần sẽ nhớ rất lâu!'] },
    robin: { name: 'Robin', jp: 'ロビン', hi: 'Mỗi chữ Hán đều mang một câu chuyện thú vị. Cùng đọc kỹ nhé.', ok: ['Rất tinh tế. Chính xác rồi.', 'Fufufu, tuyệt lắm.'], ng: ['Thú vị đấy, hãy xem kỹ sắc thái từ này nhé.', 'Không sao, đọc thêm ví dụ sẽ rõ ngay.'] },
    franky: { name: 'Franky', jp: 'フランキー', hi: 'SUUUPER!! Nạp đầy năng lượng rồi phá đảo 3 sao nào~', ok: ['SUUUPER chính xác!! ★', 'Đỉnh của chóp!!'], ng: ['Hơi lệch nhịp chút! Chỉnh lại rồi làm tiếp!', 'Không thành vấn đề, thử lại nào!'] },
    brook: { name: 'Brook', jp: 'ブルック', hi: 'Yohohoho~ Vừa ngân nga phát âm vừa nhớ từ mới nhé ♪', ok: ['Yohohoho! Tuyệt vời quá~ ♪', 'Chuẩn từng nốt nhạc!'], ng: ['Yohoho… câu này làm mình giật mình đấy!', 'Nghe lại phát âm rồi thử lại nhé~'] }
  };

  function resolveCrewId(type) {
    if (CREW[type]) return type;
    if (LEGACY_MAP[type]) return LEGACY_MAP[type];
    return 'luffy';
  }

  function getCompanionSVG(type) {
    const id = type === 'jinbei' ? 'jinbei' : resolveCrewId(type);
    return `<span class="chii-wrap"><img src="img/crew/${id}.webp" alt="" class="chii chii-img" loading="lazy" decoding="async"></span>`;
  }

  function getTreeStageSVG(treeType, stage, planted) {
    const id = TREES[treeType] ? treeType : 'sakura';
    if (planted) {
      return `<img src="img/garden/${id}-planted.webp" alt="" class="tree-img" loading="lazy" decoding="async">`;
    }
    const s = Math.max(1, Math.min(7, Math.round(stage) || 1));
    return `<img src="img/garden/${id}-${s}.webp" alt="" class="tree-img" loading="lazy" decoding="async">`;
  }

  // 5 hòn đảo Mondai + Đảo Trùm theo đúng thứ tự cốt truyện One Piece
  const ISLANDS = [
    null,
    { name: 'Đảo Alabasta', host: 'chopper', img: 'img/islands/alabasta.webp', flag: '🏜️', icon: '読', example: '位置 → いち' },
    { name: 'Đảo Trên Trời', host: 'robin', img: 'img/islands/skypiea.webp', flag: '☁️', icon: '✎', example: 'しっぱい → 失敗' },
    { name: 'Đảo Water 7', host: 'franky', img: 'img/islands/water7.webp', flag: '⛲', icon: '◌', example: '台風の（　）で' },
    { name: 'Đảo Người Cá', host: 'jinbei', img: 'img/islands/fishman.webp', flag: '🧜', icon: '⇄', example: '突然 ≈ 急に' },
    { name: 'Đảo Bánh', host: 'sanji', img: 'img/islands/wholecake.webp', flag: '🎂', icon: '✓', example: '問題を解決する' }
  ];
  const BOSS = { name: 'Đảo Wano', host: 'luffy', img: 'img/islands/wano.webp', flag: '⛩️' };
  const islandArt = isle => (isle && isle.img ? `<img src="${isle.img}" alt="" class="isle-img" loading="lazy" decoding="async">` : '');
  const navIcon = id => `<img src="img/nav/${id}.webp" alt="" class="gomu-ic" decoding="async" aria-hidden="true">`;
  const uiIcon = (id, cls) => `<img src="img/ui/${id}.webp" alt="" class="gomu-ic${cls ? ' ' + cls : ''}" decoding="async" aria-hidden="true">`;
  // Tim (Ghép đôi, Đấu Boss): đầy = trái tim đỏ, mất = tim ma xám mờ
  const heartIcon = full => `<img src="img/vfx/heart-${full ? 'full' : 'broken'}.webp" alt="" class="gomu-ic heart-ic${full ? '' : ' is-off'}" decoding="async" aria-hidden="true">`;
  // Icon kỹ năng Đồng minh: đồng bộ trọn bộ 6 ảnh WebP NPC Booster toàn app
  const NPC_ICONS = {
    law: 'img/boss/booster/icon-booster-law.webp',
    ace: 'img/boss/booster/icon-booster-ace.webp',
    shirahoshi: 'img/boss/booster/icon-booster-shirahoshi.webp',
    boa: 'img/boss/booster/icon-booster-boa.webp',
    shanks: 'img/boss/booster/icon-booster-shanks.webp',
    jinbei: 'img/boss/booster/icon-booster-jinbei.webp'
  };
  const npcIcon = n => (n && NPC_ICONS[n.id]
    ? `<img src="${NPC_ICONS[n.id]}" alt="" class="gomu-ic npc-booster-ic" decoding="async" aria-hidden="true">`
    : (n && n.icon) || '');
  const RICH_ICONS = [
    ['🏴‍☠️', 'img/ui/jolly-roger.webp'],
    ['🧭', 'img/nav/lo-trinh.webp'],
    ['🗺️', 'img/nav/hai-do.webp'],
    ['⚔️', 'img/nav/luyen-tap.webp'],
    ['🃏', 'img/ui/chest.webp'],
    // Bộ ảnh Drive "Chung" (18/12/2026)
    ['🔒', 'img/ui/lock.webp'],
    ['🏆', 'img/ui/trophy.webp'],
    ['🔖', 'img/ui/bookmark.webp'],
    ['📖', 'img/ui/book-open.webp'],
    ['📝', 'img/ui/quill.webp'],
    ['🎮', 'img/ui/dice.webp'],
    ['👾', 'img/ui/seaking.webp'],
    ['🤝', 'img/ui/alliance.webp'],
    ['📅', 'img/ui/calendar.webp'],
    ['📚', 'img/ui/books.webp'],
    ['📁', 'img/ui/album.webp'],
    ['⏱️', 'img/ui/timer.webp'],
    ['⛵', 'img/sunny-boat.webp'],
    ['🏜️', 'img/islands/alabasta.webp'],
    ['☁️', 'img/islands/skypiea.webp'],
    ['⛲', 'img/islands/water7.webp'],
    ['🧜', 'img/islands/fishman.webp'],
    ['🎂', 'img/islands/wholecake.webp'],
    ['⛩️', 'img/ui/torii.webp']
  ];
  function richLabel(text) {
    let s = (root.N3Util ? root.N3Util.esc(text) : String(text || ''));
    for (const [emo, src] of RICH_ICONS) {
      if (s.includes(emo)) s = s.split(emo).join(`<img src="${src}" alt="" class="gomu-ic" decoding="async" aria-hidden="true">`);
    }
    return s;
  }
  const TREES = {
    sakura: { name: 'Hoa Anh Đào', icon: '🌸', desc: 'Nở hoa hồng rực rỡ', stage7: 'Hoa anh đào nở rộ' },
    orange: { name: 'Cây Cam', icon: '🍊', desc: 'Trĩu quả cam vàng của Nami', stage7: 'Trĩu quả cam chín mọng' },
    maple: { name: 'Lá Phong Đỏ', icon: '🍁', desc: 'Rực rỡ sắc thu Nhật Bản', stage7: 'Lá phong đỏ rực rỡ' },
    apple: { name: 'Cây Táo', icon: '🍎', desc: 'Táo đỏ chín mọng thơm ngọt', stage7: 'Trĩu quả táo đỏ mọng' }
  };

  // Cảnh biển Hero: mặt trời (sáng) / mặt trăng (tối), thuyền Thousand Sunny + bạn đồng hành bồng bềnh trên sóng biển màu nước
  const SCENE = `<img src="img/sun.webp" alt="" class="scene-sun" decoding="async" aria-hidden="true">
  <img src="img/moon.webp" alt="" class="scene-moon" decoding="async" aria-hidden="true">
  <div class="scene-ship ship" aria-hidden="true">
    <img src="img/sunny-boat.webp" alt="" class="sunny-img" decoding="async">
    <span class="scene-buddy">BUDDY</span>
  </div>
  <img src="img/waves.webp" alt="" class="scene-waves-img" decoding="async" aria-hidden="true">`;

  const FLAME_LABELS = ['Chưa thắp lửa', 'Đốm lửa nhỏ', 'Lửa đang cháy', 'Lửa rực cháy', 'Lửa xanh lam', 'Lửa huyền thoại'];

  function flameTier(n, mode) {
    const v = Math.max(0, Math.floor(Number(n) || 0));
    if (mode === 'combo') {
      if (v >= 12) return 5;
      if (v >= 9) return 4;
      if (v >= 6) return 3;
      if (v >= 4) return 2;
      if (v >= 2) return 1;
      return 0;
    }
    if (v >= 30) return 5;
    if (v >= 14) return 4;
    if (v >= 7) return 3;
    if (v >= 3) return 2;
    if (v >= 1) return 1;
    return 0;
  }

  function flameLabel(tier) {
    return FLAME_LABELS[Math.max(0, Math.min(5, Number(tier) || 0))];
  }

  /** Ngọn lửa Chiikawa đội mũ Ace (6 bậc t0..t5) */
  function flame(n, opts) {
    const mode = opts && opts.mode;
    const tier = flameTier(n, mode);
    return `<span class="flame-ic t${tier}" aria-hidden="true" title="${FLAME_LABELS[tier]}"><img src="img/streak/flame-${tier}.webp" alt="" class="flame-img" decoding="async"></span>`;
  }

  root.N3Art = { face: getCompanionSVG, tree: getTreeStageSVG, islandArt, navIcon, uiIcon, heartIcon, npcIcon, richLabel, flame, flameTier, flameLabel, CREW, ISLANDS, BOSS, TREES, SCENE, resolveCrewId };
})(typeof window !== 'undefined' ? window : globalThis);
