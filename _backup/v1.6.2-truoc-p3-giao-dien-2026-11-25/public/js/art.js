/**
 * Hình vẽ SVG: bạn đồng hành, cây, cảnh biển — tách nguyên từ bản mẫu (không chứa dữ liệu người dùng).
 */
(function (root) {
  'use strict';
function getCompanionSVG(type, level = 1) {
  const crown = level >= 3 ? `<polygon points="32,2 35,8 41,8 36,12 38,18 32,14 26,18 28,12 23,8 29,8" fill="#FFD166" stroke="#5D4037" stroke-width="1.5"/>` : '';
  if (type === 'hachiware') {
    return `<svg viewBox="0 0 64 64" class="chii" aria-hidden="true">
      ${crown}
      <!-- Cat Ears -->
      <polygon points="15,24 19,10 28,19" fill="#64B5F6" stroke="#5D4037" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="49,24 45,10 36,19" fill="#64B5F6" stroke="#5D4037" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Head -->
      <rect x="13" y="17" width="38" height="34" rx="17" fill="#FFFFFF" stroke="#5D4037" stroke-width="2.4"/>
      <!-- Hachiware Blue Split Hair -->
      <path d="M15 28 Q24 18 32 25 Q40 18 49 28 L47 19 Q32 14 17 19 Z" fill="#64B5F6"/>
      <circle cx="24" cy="33" r="2.5" fill="#5D4037"/>
      <circle cx="40" cy="33" r="2.5" fill="#5D4037"/>
      <ellipse cx="19" cy="38" rx="3.5" ry="2" fill="#FF8FAB" opacity="0.7"/>
      <ellipse cx="45" cy="38" rx="3.5" ry="2" fill="#FF8FAB" opacity="0.7"/>
      <path d="M28 38 Q30 41 32 38 Q34 41 36 38" fill="none" stroke="#5D4037" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === 'usagi') {
    return `<svg viewBox="0 0 64 64" class="chii" aria-hidden="true">
      ${crown}
      <!-- Long Rabbit Ears -->
      <rect x="20" y="4" width="7" height="20" rx="3.5" fill="#FFF3B0" stroke="#5D4037" stroke-width="2.3"/>
      <rect x="37" y="4" width="7" height="20" rx="3.5" fill="#FFF3B0" stroke="#5D4037" stroke-width="2.3"/>
      <rect x="22" y="7" width="3" height="12" rx="1.5" fill="#FFB3C6"/>
      <rect x="39" y="7" width="3" height="12" rx="1.5" fill="#FFB3C6"/>
      <!-- Head -->
      <rect x="13" y="19" width="38" height="33" rx="16.5" fill="#FFF3B0" stroke="#5D4037" stroke-width="2.4"/>
      <circle cx="24" cy="33" r="2.6" fill="#5D4037"/>
      <circle cx="40" cy="33" r="2.6" fill="#5D4037"/>
      <ellipse cx="19" cy="38" rx="3.8" ry="2.2" fill="#FF8FAB" opacity="0.8"/>
      <ellipse cx="45" cy="38" rx="3.8" ry="2.2" fill="#FF8FAB" opacity="0.8"/>
      <path d="M27 38 Q32 44 37 38" fill="none" stroke="#5D4037" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === 'momonga') {
    return `<svg viewBox="0 0 64 64" class="chii" aria-hidden="true">
      ${crown}
      <!-- Big Fluffy Squirrel Ears -->
      <circle cx="15" cy="20" r="8" fill="#E1BEE7" stroke="#5D4037" stroke-width="2.3"/>
      <circle cx="49" cy="20" r="8" fill="#E1BEE7" stroke="#5D4037" stroke-width="2.3"/>
      <circle cx="15" cy="20" r="4" fill="#F8BBD0"/>
      <circle cx="49" cy="20" r="4" fill="#F8BBD0"/>
      <!-- Head -->
      <rect x="14" y="18" width="36" height="33" rx="16.5" fill="#FFFFFF" stroke="#5D4037" stroke-width="2.4"/>
      <!-- Forehead tuft -->
      <path d="M27 18 Q32 25 37 18" fill="#E1BEE7" stroke="#5D4037" stroke-width="1.8"/>
      <circle cx="24" cy="33" r="3" fill="#5D4037"/>
      <circle cx="40" cy="33" r="3" fill="#5D4037"/>
      <circle cx="23" cy="32" r="1" fill="#FFFFFF"/>
      <circle cx="39" cy="32" r="1" fill="#FFFFFF"/>
      <ellipse cx="19" cy="38" rx="3.8" ry="2.2" fill="#FF8FAB" opacity="0.8"/>
      <ellipse cx="45" cy="38" rx="3.8" ry="2.2" fill="#FF8FAB" opacity="0.8"/>
      <path d="M29 38 Q32 42 35 38" fill="none" stroke="#5D4037" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === 'kurimanju') {
    return `<svg viewBox="0 0 64 64" class="chii" aria-hidden="true">
      ${crown}
      <circle cx="19" cy="18" r="5.5" fill="#A1887F" stroke="#5D4037" stroke-width="2.2"/>
      <circle cx="45" cy="18" r="5.5" fill="#A1887F" stroke="#5D4037" stroke-width="2.2"/>
      <!-- Chestnut Head -->
      <path d="M13 35 C13 20 24 14 32 14 C40 14 51 20 51 35 C51 46 43 51 32 51 C21 51 13 46 13 35 Z" fill="#FFF8E1" stroke="#5D4037" stroke-width="2.4"/>
      <path d="M14 30 C16 19 25 14 32 14 C39 14 48 19 50 30 Q32 25 14 30 Z" fill="#8D6E63"/>
      <circle cx="24" cy="35" r="2.5" fill="#5D4037"/>
      <circle cx="40" cy="35" r="2.5" fill="#5D4037"/>
      <ellipse cx="19" cy="39" rx="3.5" ry="2" fill="#FF8FAB" opacity="0.7"/>
      <ellipse cx="45" cy="39" rx="3.5" ry="2" fill="#FF8FAB" opacity="0.7"/>
      <path d="M28 40 Q32 43 36 40" fill="none" stroke="#5D4037" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === 'rakko') {
    return `<svg viewBox="0 0 64 64" class="chii" aria-hidden="true">
      ${crown}
      <circle cx="18" cy="19" r="5.5" fill="#D7CCC8" stroke="#5D4037" stroke-width="2.2"/>
      <circle cx="46" cy="19" r="5.5" fill="#D7CCC8" stroke="#5D4037" stroke-width="2.2"/>
      <rect x="13" y="18" width="38" height="33" rx="16.5" fill="#EFEBE9" stroke="#5D4037" stroke-width="2.4"/>
      <!-- Hero Scar on forehead -->
      <path d="M29 22 L35 25 M35 22 L29 25" stroke="#FB6F92" stroke-width="2" stroke-linecap="round"/>
      <circle cx="24" cy="33" r="2.6" fill="#5D4037"/>
      <circle cx="40" cy="33" r="2.6" fill="#5D4037"/>
      <ellipse cx="32" cy="37" rx="3.2" ry="2.2" fill="#5D4037"/>
      <path d="M27 41 Q32 43 37 41" fill="none" stroke="#5D4037" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  // Default: Chiikawa
  return `<svg viewBox="0 0 64 64" class="chii" aria-hidden="true">
    ${crown}
    <circle cx="20" cy="17" r="6.5" fill="#FFFFFF" stroke="#5D4037" stroke-width="2.4"/>
    <circle cx="44" cy="17" r="6.5" fill="#FFFFFF" stroke="#5D4037" stroke-width="2.4"/>
    <circle cx="20" cy="17" r="3" fill="#FFB3C6"/>
    <circle cx="44" cy="17" r="3" fill="#FFB3C6"/>
    <rect x="13" y="17" width="38" height="34" rx="17" fill="#FFFFFF" stroke="#5D4037" stroke-width="2.4"/>
    <circle cx="24" cy="32" r="2.6" fill="#5D4037"/>
    <circle cx="40" cy="32" r="2.6" fill="#5D4037"/>
    <circle cx="23.2" cy="31" r="0.9" fill="#FFFFFF"/>
    <circle cx="39.2" cy="31" r="0.9" fill="#FFFFFF"/>
    <ellipse cx="19" cy="37" rx="3.8" ry="2.2" fill="#FF8FAB" opacity="0.75"/>
    <ellipse cx="45" cy="37" rx="3.8" ry="2.2" fill="#FF8FAB" opacity="0.75"/>
    <path d="M28 37 Q30 40 32 37 Q34 40 36 37" fill="none" stroke="#5D4037" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
function getTreeStageSVG(treeType, stage) {
  const canopyColors = {
    sakura: ['#FFB3C6', '#FFC2D1', '#FF8FAB', '#FFFFFF'],
    apple: ['#66BB6A', '#81C784', '#4CAF50', '#FF5252'],
    clover: ['#81C784', '#A5D6A7', '#66BB6A', '#FFD166'],
    sunflower: ['#FFD54F', '#FFE082', '#FFB300', '#5D4037'],
    yuzu: ['#66BB6A', '#A5D6A7', '#43A047', '#FDD835'],
    pine: ['#2E7D32', '#43A047', '#66BB6A', '#FF5252']
  };
  const c = canopyColors[treeType] || canopyColors.sakura;

  if (stage === 1) {
    return `<svg viewBox="0 0 100 100" class="tree" aria-hidden="true">
      <ellipse cx="50" cy="68" rx="22" ry="6" fill="#8D6E63"/>
      <path d="M50 50 C43 50 40 59 44 65 C47 68 53 68 56 65 C60 59 57 50 50 50 Z" fill="#FFE082" stroke="#5D4037" stroke-width="2.4"/>
      <polygon points="28,68 72,68 67,90 33,90" fill="#FFB3C6" stroke="#5D4037" stroke-width="2.4"/>
      <rect x="25" y="63" width="50" height="7" rx="3.5" fill="#FF8FAB" stroke="#5D4037" stroke-width="2.4"/>
    </svg>`;
  }
  if (stage === 2) {
    return `<svg viewBox="0 0 100 100" class="tree" aria-hidden="true">
      <ellipse cx="50" cy="68" rx="22" ry="6" fill="#8D6E63"/>
      <path d="M50 67 L50 44" stroke="#66BB6A" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M50 48 Q34 36 32 47 Q38 55 50 50 Z" fill="#81C784" stroke="#5D4037" stroke-width="2"/>
      <path d="M50 46 Q66 34 68 45 Q62 53 50 48 Z" fill="#A5D6A7" stroke="#5D4037" stroke-width="2"/>
      <polygon points="28,68 72,68 67,90 33,90" fill="#FFB3C6" stroke="#5D4037" stroke-width="2.4"/>
      <rect x="25" y="63" width="50" height="7" rx="3.5" fill="#FF8FAB" stroke="#5D4037" stroke-width="2.4"/>
    </svg>`;
  }
  if (stage === 3) {
    return `<svg viewBox="0 0 100 100" class="tree" aria-hidden="true">
      <ellipse cx="50" cy="70" rx="22" ry="6" fill="#8D6E63"/>
      <path d="M50 69 L50 36" stroke="#5D4037" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="34" r="16" fill="${c[0]}" stroke="#5D4037" stroke-width="2.2"/>
      <circle cx="37" cy="41" r="12" fill="${c[1]}" stroke="#5D4037" stroke-width="2.2"/>
      <circle cx="63" cy="41" r="12" fill="${c[2]}" stroke="#5D4037" stroke-width="2.2"/>
      <polygon points="28,70 72,70 67,91 33,91" fill="#FFE082" stroke="#5D4037" stroke-width="2.4"/>
      <rect x="25" y="65" width="50" height="7" rx="3.5" fill="#FFD166" stroke="#5D4037" stroke-width="2.4"/>
    </svg>`;
  }
  const crownStar = stage === 5 ? `<polygon points="50,2 52.5,8 59,8.5 54,12.5 55.5,18.5 50,15 44.5,18.5 46,12.5 41,8.5 47.5,8" fill="#FFD166" stroke="#5D4037" stroke-width="1.5"/>` : '';
  return `<svg viewBox="0 0 100 100" class="tree" aria-hidden="true">
    ${crownStar}
    <ellipse cx="50" cy="72" rx="23" ry="6" fill="#8D6E63"/>
    <path d="M50 71 L50 32" stroke="#5D4037" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="50" cy="28" r="19" fill="${c[0]}" stroke="#5D4037" stroke-width="2.2"/>
    <circle cx="33" cy="38" r="14" fill="${c[1]}" stroke="#5D4037" stroke-width="2.2"/>
    <circle cx="67" cy="38" r="14" fill="${c[2]}" stroke="#5D4037" stroke-width="2.2"/>
    <circle cx="42" cy="29" r="3.8" fill="${c[3]}" stroke="#5D4037" stroke-width="1.2"/>
    <circle cx="59" cy="33" r="3.8" fill="${c[3]}" stroke="#5D4037" stroke-width="1.2"/>
    <circle cx="35" cy="41" r="3.5" fill="${c[3]}" stroke="#5D4037" stroke-width="1.2"/>
    <circle cx="64" cy="42" r="3.5" fill="${c[3]}" stroke="#5D4037" stroke-width="1.2"/>
    <polygon points="28,72 72,72 67,92 33,92" fill="#FF8FAB" stroke="#5D4037" stroke-width="2.4"/>
    <rect x="25" y="67" width="50" height="7" rx="3.5" fill="#FFD166" stroke="#5D4037" stroke-width="2.4"/>
  </svg>`;
}

  // Thủy thủ đoàn Chiikawa (lời thoại giữ nguyên bản mẫu)
  const CREW = {
    chiikawa: { name: 'Chiikawa', jp: 'ちいかわ', hi: 'Ư… cố lên nhé! Mình cùng ra khơi học N3 nào~ ♪', ok: ['Đúng rồi! Giỏi quá~ ✨', 'Waa… chính xác!', 'Hehe, nhớ rồi nè ♪'], ng: ['Ư… không sao, lần sau sẽ nhớ!', 'Hức… mình cùng xem lại nhé'] },
    hachiware: { name: 'Hachiware', jp: 'ハチワレ', hi: 'Không sao đâu! Cứ nhìn kỹ từng chữ Hán là nhớ ngay~', ok: ['Đỉnh thật! Cứ thế mà tiến!', 'Chuẩn luôn!'], ng: ['Không sao đâu! Đọc giải thích rồi làm lại nha~', 'Ổn mà, sai mới nhớ lâu!'] },
    usagi: { name: 'Usagi', jp: 'ウサギ', hi: 'Yaha!! Ura!! Phá đảo 3 sao thật nhanh nào~', ok: ['Ura!!', 'Yaha~!!', 'Puru puru!!'], ng: ['Haa?!', 'Fuu… lại nào!'] },
    momonga: { name: 'Momonga', jp: 'モモンガ', hi: 'Khen ta đi! Từ vựng N3 dễ ợt mà~', ok: ['Thấy chưa, khen ta đi!', 'Ta biết mà~'], ng: ['Hứ… câu này khó thôi!', 'Không tính, làm lại!'] },
    kurimanju: { name: 'Kurimanju', jp: 'くりまんじゅう', hi: 'Haa~ Học xong một đảo rồi làm ngụm trà đá nhé.', ok: ['Haa~ sảng khoái!', 'Ngon lành~'], ng: ['Từ từ thôi, uống ngụm trà rồi làm tiếp', 'Haa… không sao'] },
    rakko: { name: 'Rakko', jp: 'ラッコ', hi: 'Tập trung. Thợ săn giỏi không bao giờ lùi bước.', ok: ['Tốt. Tiếp tục.', 'Chuẩn xác.'], ng: ['Bình tĩnh. Phân tích lại.', 'Ghi nhớ lỗi này.'] }
  };
  // Mỗi đảo là một mondai, có một cư dân Chiikawa làm "chủ đảo"
  const ISLANDS = [
    null,
    { name: 'Đảo Anh Đào', host: 'chiikawa', flag: '🌸', icon: '読', example: '位置 → いち' },
    { name: 'Đảo Bút Lông', host: 'hachiware', flag: '✒️', icon: '✎', example: 'しっぱい → 失敗' },
    { name: 'Đảo Rừng Ngữ Cảnh', host: 'kurimanju', flag: '🌴', icon: '◌', example: '台風の（　）で' },
    { name: 'Đảo Song Sinh', host: 'momonga', flag: '🪞', icon: '⇄', example: '突然 ≈ 急に' },
    { name: 'Đảo Hải Đăng', host: 'rakko', flag: '🗼', icon: '✓', example: '問題を解決する' }
  ];
  const BOSS = { name: 'Đảo Tứ Hoàng', host: 'usagi', flag: '🏴‍☠️' };
  const TREES = {
    sakura: { name: 'Hoa Anh Đào', icon: '🌸', desc: 'Nở hoa hồng rực rỡ' },
    apple: { name: 'Táo Đỏ', icon: '🍎', desc: 'Kết trái ngọt ngào' },
    clover: { name: 'Cỏ Bốn Lá', icon: '🍀', desc: 'May mắn thi đỗ N3' },
    sunflower: { name: 'Hướng Dương', icon: '🌻', desc: 'Rực rỡ ánh nắng' },
    yuzu: { name: 'Cam Yuzu', icon: '🍋', desc: 'Trĩu quả vàng thơm' },
    pine: { name: 'Thông Noel', icon: '🎄', desc: 'Xanh tươi quanh năm' }
  };
  const SCENE = `<svg viewBox="0 0 400 240" aria-hidden="true">
  <circle cx="320" cy="58" r="30" fill="#FFD166" opacity=".9"/>
  <g class="ship">
    <path d="M200 40 L200 150" stroke="#5D4037" stroke-width="5" stroke-linecap="round"/>
    <path d="M204 46 Q262 82 204 134 Z" fill="#FFFDF9" stroke="#5D4037" stroke-width="3"/>
    <path d="M196 56 Q156 92 196 128 Z" fill="#FFE5EC" stroke="#5D4037" stroke-width="3"/>
    <rect x="200" y="30" width="34" height="20" rx="3" fill="#5D4037"/><text x="217" y="45" font-size="13" text-anchor="middle" fill="#fff">☠</text>
    <path d="M120 150 L290 150 L268 192 Q205 204 142 192 Z" fill="#C98B5E" stroke="#5D4037" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M132 166 L280 166" stroke="#5D4037" stroke-width="2" opacity=".5"/>
    <g transform="translate(144 104) scale(.78)">BUDDY</g>
  </g>
  <g class="waves"><path d="M-20 200 Q10 185 40 200 T100 200 T160 200 T220 200 T280 200 T340 200 T400 200 T460 200 V240 H-20Z" fill="#64B5F6" opacity=".55"/>
  <path d="M-20 214 Q10 200 40 214 T100 214 T160 214 T220 214 T280 214 T340 214 T400 214 T460 214 V240 H-20Z" fill="#38A3DC" opacity=".7"/></g>
</svg>`;

  root.N3Art = { face: getCompanionSVG, tree: getTreeStageSVG, CREW, ISLANDS, BOSS, TREES, SCENE };
})(typeof window !== 'undefined' ? window : globalThis);
