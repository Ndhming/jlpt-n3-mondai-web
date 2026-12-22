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
    brook: { name: 'Brook', jp: 'ブルック', hi: 'Yohohoho~ Vừa ngân nga phát âm vừa nhớ từ mới nhé ♪', ok: ['Yohohoho! Tuyệt vời quá~ ♪', 'Chuẩn từng nốt nhạc!'], ng: ['Yohoho… câu này làm mình giật mình đấy!', 'Nghe lại phát âm rồi thử lại nhé~'] },
    jinbei: { name: 'Jinbei', jp: 'ジンベエ', hi: 'Vững tay lái nào. Kiên trì mỗi ngày ắt sẽ cập bến N3.', ok: ['Rất vững vàng. Chính xác!', 'Làm tốt lắm!'], ng: ['Chậm lại một nhịp để nắm chắc nghĩa từ.', 'Thất bại nhỏ giúp tay lái thêm vững.'] }
  };

  function resolveCrewId(type) {
    if (CREW[type]) return type;
    if (LEGACY_MAP[type]) return LEGACY_MAP[type];
    return 'luffy';
  }

  function getCompanionSVG(type, level = 1) {
    const id = resolveCrewId(type);
    const crown = level >= 3 && id !== 'luffy'
      ? '<img src="img/app-avatar.webp" alt="" class="chii-crown" decoding="async" aria-hidden="true">'
      : '';
    return `<span class="chii-wrap"><img src="img/crew/${id}.webp" alt="" class="chii chii-img" loading="lazy" decoding="async">${crown}</span>`;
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
  const uiIcon = id => `<img src="img/ui/${id}.webp" alt="" class="gomu-ic" decoding="async" aria-hidden="true">`;
  const RICH_ICONS = [
    ['🏴‍☠️', 'img/ui/jolly-roger.webp'],
    ['🧭', 'img/nav/lo-trinh.webp'],
    ['🗺️', 'img/nav/hai-do.webp'],
    ['⚔️', 'img/nav/luyen-tap.webp'],
    ['🃏', 'img/ui/chest.webp'],
    ['📁', 'img/ui/album.webp'],
    ['⏱️', 'img/ui/timer.webp'],
    ['⛵', 'img/sunny-boat.webp'],
    ['🏜️', 'img/islands/alabasta.webp'],
    ['☁️', 'img/islands/skypiea.webp'],
    ['⛲', 'img/islands/water7.webp'],
    ['🧜', 'img/islands/fishman.webp'],
    ['🎂', 'img/islands/wholecake.webp'],
    ['⛩️', 'img/islands/wano.webp']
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

  root.N3Art = { face: getCompanionSVG, tree: getTreeStageSVG, islandArt, navIcon, uiIcon, richLabel, CREW, ISLANDS, BOSS, TREES, SCENE, resolveCrewId };
})(typeof window !== 'undefined' ? window : globalThis);
