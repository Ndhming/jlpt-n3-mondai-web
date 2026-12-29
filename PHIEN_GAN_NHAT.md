# Nhật ký phiên bản & bàn giao — JLPT N3 Mondai Web

> Phiên chat sau đọc file này trước tiên. Cuối mỗi phiên: cập nhật "Trạng thái hiện tại", thêm phiên bản mới lên **đầu**
> "Nhật ký phiên bản" (giữ bản cũ), cập nhật "Việc còn mở". Chi tiết: `CHANGELOG.md`, `git log`.

## Trạng thái hiện tại
- **Bản trước:** sw **v111**, deploy 25/12/2026: nền dữ liệu cho thẻ tự viết (`lib/cards.js`, schema 5, chưa có giao diện; không quay về bản cũ được). Plan đã chốt: https://claude.ai/artifact/Eq9sm2NRaPLKNDxrvB678T, tiếp theo là bước 2 (form + bộ "Thẻ của tôi", chỉ Admin). v110: chạm chỗ trống trên widget không nhảy lên app (nút bấm đã chạy trên iPhone thật). v109: sửa nút bấm widget (lưu trạng thái ở Documents, thanh dọc bấm được), nút ▶ tạo sẵn 3 script vuốt dọc; chờ thử trên iPhone thật. v108: hướng dẫn cài widget viết lại theo 2 kiểu, nút ▶ xem thử được kiểu vuốt dọc. v107: widget kiểu vuốt dọc, nền sóng, màu tối; chưa thử trên iPhone thật, lỗi chạm nút widget không ăn chưa rõ nguyên nhân. v106: sửa lỗi không thoát được Admin. Trước đó v105 (`npm test` 271/271, e2e 16 bộ đạt): Widget giao diện mới (tab chạm + trang manga, tự viết thẻ), chưa thử trên iPhone thật. Trước đó v104: Widget + Nhắc học chỉ hiện ở Admin, sửa widget, luật "đã học" 4 mốc, 9 nhân vật thay phiên nhắc. Chi tiết `CHANGELOG.md`. Nhắc học chưa chạy thật: chưa tạo Cloudflare Worker (KV id và `notify-config.js` còn trống). Đấu Boss / Xếp hạng vẫn khoá với người dùng thường.
- **Bản trước:** sw **v112**, deploy 25/12/2026: bước 2 của Viết thẻ (form trong màn thêm từ của album, bộ "Thẻ của tôi", mục "Từ mới thêm" ở Từ điển), bọc `Store.canPreview()`. Code ở `pages/flash-dict.js`, tra từ chung qua `N3App._.wordOf(id)`, test `tests/e2e/cards.js`. `npm test` 301/301, e2e 17 bộ đạt. Bước 3 đã đổi hướng: xem dòng dưới.
- **Bản trên web:** sw **v114**, deploy 29/12/2026: Mở công khai **Đấu Boss Hằng Ngày (Đợt 1: Luffy × Buggy)** & **Bảng Xếp Hạng 3 Tab** cho toàn bộ user thường (`COMING_SOON = { rank: false, boss: false }`, đưa cả 2 mục lên nhóm *Tính năng chính* trong `#moreMenu`, bật `.boss-fab` giờ vàng, giữ luật Lv.3 / Lv.5 + ≥ 3 đề + khung giờ vàng + 3 lượt/ngày); thành viên chưa có bộ sprite riêng tự fallback dùng sprite động 8 frame của Luffy S1 (thưởng Item & nội tại vẫn tính theo nhân vật đang chọn) + cập nhật `firestore.rules` cho phép `update` điểm Boss khi `damage` tăng. `npm test` 302/302, e2e `boss/admin/crew/smoke` đạt 100%.
- **Bản trước:** sw **v113**, deploy 25/12/2026: Giang bỏ tạo thẻ trên widget (25/12/2026), giữ chọn album; form viết thẻ trên web giữ nguyên. `npm test` 301/301, e2e 17 bộ đạt. Chờ Giang dán lại mã vào Scriptable.
- **Bản trên web cũ (2.5.4+, sw v25, schema 3):** bộ ảnh One Piece × Chiikawa, SFX/FX GPU-only, Avatar Mũ Rơm, 6 hòn đảo nổi tràn viền, Sunny trên nhãn vị trí, Gomu Gomu đậm cho Pomodoro, Mũ Rơm Lv≥3, tối ưu PC/Android/iOS/iPadOS.
- **Kho ảnh Google Drive (BẮT BUỘC scan trước khi hỏi/gen element — đã rà soát 22/12/2026, toàn bộ HTTP 200 OK):**
  - Kho tổng **`AI Gen (Onepiece APP)`** = `https://drive.google.com/drive/folders/1yQzkRsYruDQgQ8roZuICrC5-9TGYzxQd` (4 nhánh gốc):
    - `Nhân vật/` (`1vJ5vOKK0XJ5nU5uVLT6-Y-luOl7Qlkld`): `01. Mũ rơm Crew/` (`145tDuTY2acWM3irVFYynCpf1K-gZBH2t`: Avatar, Process tiến hoá, Skill, Item Level Up), `02. Boss/` (`1xS7Mmo3prDjGhp4Mbo_vnJNmWQmDhrnv`: Boss Idle, Boss Ảnh), `03. NPC Hỗ trợ/` (`1ZEeSUUHp8sJA_6JhyVez-6UsoRQAQ3Is`: 6 ảnh NPC, `NPC Booster/` `1f4eckgFgbM79D0x7mKRLiVrABE0qUsMV`, `Spirite Booster/` `1QqdZbrBjXOfii07_ggW55VdpKsOWq1DO` — 24 file gồm 18 frame cameo 6 NPC + `prompts_npc_cameo.csv` + 5 ảnh gốc).
    - `Nhà hàng Sanji/` (`1VC4pYD3XQ8-Sj-imy2XayrhBT4it4xNv`): 5 món (`Bia`, `Cơm`, `Hambergur`, `Thịt`, `Trà`).
    - `Item/` (`1MwG-fJFZ3uIXFFqfM8q__dIo-vtwABtk` — đã chia 7 nhánh con): `Các hòn đảo/` (`1xwy4rDUvsCDz29Ted97d_pyK3Odx-BrF`, 15 đảo), `Các nút/` (`1j8MauJHCiOAImwKInF4YcV892BP-KEHm`, 6 nút nav), `Process Cây/` (`1jE_LZ-_yf-FiKnkluAeIRZSpMMKMkxTW`, 4 loại cây + Bình nước + Đảo trồng cây), `Streak học/` (`19bT1zzYIXLI3tzZTHW8sdQiTbQYDctSP`, Chuỗi 1–6), `Thuyền + Nền/` (`1M1qf07aga1YNxkz5lCu__FINiJ_RD_H8`: Ảnh GIF & Ảnh tĩnh), `Trái ác quỷ/` (`1K2tZLyfdzF_lkIDbmY5jt11bLW5Wz3Xn`, 4 trái), `Lưu trữ/` (`1m4_uyiMsIDkBBrYpsLBbCxWfkYlKz5Ka`, 39 file).
    - `Battle/` (`1qn0Y8efmn41dPfRjhHrgSaX9PbTPlgYi` — 3 nhánh): `01. Animation/` (`1sn5I22cwvFl5lHHndtidhiuds6R3d6FK`: Buggy Boss, Luffy S1), `02. Battle Stage/` (`1sKI7JC8jt6oYRGQXRmhbtNw1YDgtK0wG`: Background, Pop-up Boss, UI, VFX), `Processed/` (`1UFW8unQF7l0ldgO-BWuUI15MjMk56V7L`: Background, Booster Icons, Buggy Boss, Luffy S1, UI, VFX).
  - Ngoài kho tổng: `Font chữ/` (`https://drive.google.com/drive/folders/1UqTPyoK4bYdVIu7XgSLTZJKxzxSEUkoo` — 5 file font `r0c0i - Linotte`).
- **Kế hoạch nâng cấp 2.0:** `docs/nang-cap-2.0/00-FLOW.md` (thiết kế) + `01-PROMPTS.md` (P1→P6, mỗi prompt = 1 phiên bản). P1 = bản 1.5, P2 = bản 1.6, P3 = bản 1.7 (đã deploy), P4 = bản 2.0 (đã deploy 25/11/2026), P5 = bản 2.1 trang "✍️ Luyện Kanji" + 2.1.1 tinh chỉnh của Gemini (đã deploy 25/11/2026), P6 = bản 2.2 "🧭 Lộ trình học" (đã deploy 25/11/2026); 2.3 đổi thứ tự chặng: học từ → mini game tự chọn → câu hỏi (đã deploy 25/11/2026). Kế hoạch 2.0 đã làm hết P1→P6.
- **Firebase:** project `jlpt-n3-mondai` (Spark), tài khoản đăng nhập CLI của người dùng. Web app `1:652244583299:web:be55c200502beacec9acb6`.
  Cấu hình ở `public/js/firebase-config.js`. Rules đã deploy.
- **Git:** nhánh `main`, remote `origin` = github.com/Ndhming/jlpt-n3-mondai-web (riêng tư, tạo 22/12/2026, chuyển từ tài khoản `minh173`). Đẩy bằng tài khoản gh `Ndhming`.
- **Test (22/12/2026, chạy trên Chrome):** `npm test` 214/214; e2e 13 bộ (thêm `back.js`, `lazy.js`): 10 bộ đạt hết; smoke / path đạt mọi mục nhưng báo lỗi vì `img/skills/luffy.webp` 404; admin trượt 2 mục "1-Hit K.O." và "BXH giả lập ≥ 5 đối thủ". Cả ba đều có từ trước.
- **Test sau khi dọn dự án (22/12/2026, Edge headless):** `npm test` 228/228; e2e 15 bộ: 12 bộ đạt hết; smoke / path đạt mọi mục nhưng báo lỗi vì `img/skills/luffy.webp` 404; admin trượt 2 mục như trên. Không có lỗi mới.
- **Lỗi có sẵn, chưa sửa (ghi 22/12/2026):**
  - `img/crew-s2/*` chưa có file (404). (`img/skills/*` không cần nữa: đã bỏ banner tuyệt chiêu khi làm bài 24/12/2026.)
  - Tải lại giữa bài làm Booster về lại 2 lượt.
  - e2e không tắt hẳn Edge headless khi xong (`proc.kill()` không đủ) → Edge sót lại ngốn CPU và giữ cổng debug.
  - `v2.js` mục "Ở trang chủ → không cộng giờ học" có lúc trượt khi máy bận (chạy lại thì đạt).
- **Lưu ý khi chạy e2e:** `serve` thấy cổng bận sẽ tự nhảy sang cổng khác. Đọc cổng nó in ra và so `/sw.js` với file trên đĩa trước khi tin kết quả.
- **Test (21/12/2026):** `npm test` 206/206; e2e 11 bộ — đạt hết trừ 2 lỗi có từ trước: `img/skills/luffy.webp` 404 (thư mục `img/skills/` chưa có → smoke/path báo lỗi console) và admin.js "BXH giả lập ≥ 5 đối thủ". (Ghi cũ: `npm test` 119/119; `npm run e2e` = smoke.js + viet.js + v2.js + kanji.js + path.js + album.js + album2.js; `npm run e2e` (cần `npm start` ở cửa sổ khác) đạt hết.
- **Dữ liệu:** `npm run data` → phiên bản dữ liệu `f50abee030` (có q.vi cho 1.272 câu); progress bundle **schema 3** từ bản 2.4 (`n3mondai-progress`).
- **P2 (bản 1.6) xong, đã deploy:** 25/11/2026 người dùng duyệt đủ 1.272/1.272 câu (sửa 119 câu) → `npm run dich:nhap` + `npm run data` (phiên bản dữ liệu `f50abee030`).

## Đang sửa dở (chat nào sửa phần nào)
| Chat | Ngày | File / phần | Trạng thái |
|---|---|---|---|
| Antigravity (Gemini Neon) | 29/12/2026 | Mở công khai Đấu Boss (Đợt 1: Luffy × Buggy) & BXH 3 Tab cho user thường + fallback sprite Luffy + `firestore.rules` cho phép update khi `damage` tăng (`sw.js` v114): `public/js/pages/crew.js`, `public/js/lib/boss.js`, `public/js/pages/boss.js`, `public/index.html`, `firestore.rules`, `public/sw.js`, `tests/{npc-sync,boss,pwa,notify}.test.js`, `tests/e2e/{boss,admin}.js`, `CHANGELOG.md`, `PHIEN_GAN_NHAT.md` | xong, đã commit, push & deploy 29/12/2026 |
| Claude Opus 5.6 | 24/12/2026 | Widget giao diện mới (v105): `lib/widget.js`, `core/widget-client.js`, `css/app.css` (khối `.wp-*`), `sw.js`, `tests/widget*.test.js`, `tests/e2e/widget.js`, `docs/demo-widget/` | xong, đã deploy 24/12/2026, đã commit |
| Claude Opus 5.6 | 24/12/2026 | Sửa Widget + Nhắc học theo góp ý (v104): `lib/widget.js`, `core/widget-client.js`, `lib/notify.js`, `core/notify.js`, `lib/progress.js` (`done`, `doneFrom`), `store.js` (`canPreview`), `worker/`, Excel kịch bản, skill | xong, đã deploy 24/12/2026, đã commit |
| Gemini 4 Neon | 25/11/2026 | `public/css/app.css` (giao diện điện thoại: header ≤490px, ô nhập 16px, hero, nút Pomodoro nổi, vùng bấm checkbox, ẩn `.kbd-hint` trên cảm ứng), `public/js/app.js` (bọc dòng phím tắt trong `.kbd-hint`) | xong (bản 1.6.2), Claude commit hộ, đã deploy |
| Claude Opus 5.5 | 25/11/2026 | P3 (bản 1.7): `public/js/lib/stroke-match.js`, `public/js/strokes.js` (viết lại), `public/css/app.css` (khối "Tự viết Kanji"), `public/index.html` (hộp thoại 2 tab), `public/js/app.js` (lối vào ✍️, nền hộp thoại), `public/js/store.js` (writeHint), `public/js/lib/progress.js` (daily.w), `public/sw.js` v7, `tests/`, `scripts/tai-kanjivg-fixture.js`, `package.json` (e2e) | xong, đã deploy 25/11/2026 |
| Claude Opus 5.5 | 25/11/2026 | 1.7.1: `public/css/app.css` (khối Tự viết), `public/js/strokes.js`, `public/sw.js` v8, `tests/e2e/viet.js` | xong, đã deploy 25/11/2026 |
| Claude Opus 5.5 | 25/11/2026 | 2.0 (P4): `public/js/lib/progress.js` (schema 2), `lib/plan.js`, `lib/studytime.js`, `public/js/onboard.js` (mới), `cloud.js`, `store.js`, `app.js`, `strokes.js`, `app.css`, `index.html`, `sw.js` v9, `tests/`, `docs/nang-cap-2.0/CHECKLIST-2.0-dang-nhap.md` | xong, đã deploy 25/11/2026 |
| Gemini 4 Neon | 25/11/2026 | `public/css/app.css`: header `z-index:6`, `.toast` trên điện thoại nằm trên thanh nav (≤900px) — đã xác nhận & gộp vào bản 2.1.1 | xong |
| Claude Opus 5.5 | 25/11/2026 | 2.1 Luyện Kanji: `public/js/kanji.js`, `public/js/lib/games.js`, `public/css/kanji.css` (mới), `app.js` (studying, nav), `index.html`, `sw.js`, `progress.js` (recordGame), `tests/games.test.js`, `tests/e2e/kanji.js`, `package.json` (e2e) — **không sửa `app.css`** | xong, đã deploy 25/11/2026 |
| Gemini 4 Neon | 25/11/2026 | 2.1.1 Tinh chỉnh & tổ chức lại: tách `public/js/pages/flash-dict.js`, `public/js/pages/stats-settings.js` từ `app.js`, gom responsive `app.css`, thêm `tests/e2e/lib/cdp.js`, `index.html`, `sw.js` v11 | xong, đã deploy 25/11/2026 (cùng lần 2.1), đã commit `2149b6d` (Claude commit hộ) |
| Claude Opus 5.5 | 25/11/2026 | 2.2 (P6) Lộ trình học: `public/js/lib/path.js`, `public/js/pages/path.js`, `public/css/path.css` (mới), `app.js` (finish/results/nav/trang chủ), `kanji.js` (game cho vòng tổng hợp), `progress.js` (recordPath/recordReview), `index.html` (menu "Thêm"), `sw.js` v12, `tests/path.test.js`, `tests/e2e/path.js`, `package.json`, `README.md`, `docs/nang-cap-2.0/00-FLOW.md` (mục 3.4) | xong, đã deploy 25/11/2026 |
| Gemini 4 Neon | 25/11/2026 | Ghép đôi 2 lượt × 5 cặp: `public/js/lib/games.js`, `public/js/kanji.js`, `tests/games.test.js`, `tests/e2e/kanji.js` | xong, đã deploy 25/11/2026 (cùng lần 2.2), Claude commit hộ |
| Claude Opus 5.5 | 25/11/2026 | 2.3 Lộ trình đổi thứ tự (từ mới → mini game tự chọn → câu hỏi): `public/js/pages/path.js`, `public/css/path.css`, `store.js` (giữ `kanjiSrc`, `pathSteps`), `sw.js` v13, `tests/e2e/path.js`, `docs/nang-cap-2.0/00-FLOW.md` (mục 3.5) | xong, đã deploy 25/11/2026 |
| Gemini 4 Neon | 25/11/2026 | Tinh chỉnh UI/UX 2.2 + làm rõ 1 luồng học chính Trang chủ: `public/js/app.js` (hạ nút Hero thành phụ khi có Lộ trình, tự đóng `#moreMenu` khi `navigate()`), `public/css/path.css` (đổi `pstage-pulse` sang nhịp viền đứng yên, xếp nút `.path-cta` gọn ≤390px), `public/css/app.css` (`.toast` mobile bo 14px, `.flash` `min-height: 210px` ≤600px) | xong, đã deploy 25/11/2026 (cùng 2.3), Claude commit hộ |
| Claude Opus 5.5 | 25/11/2026 | 2.3.1 Flashcard mặt trước Kanji / mặt sau hiragana: `public/js/app.js` (flashFront/flashBack), `pages/flash-dict.js`, `pages/path.js`, `css/app.css` (`.flash .big.kana`, `.flash-mean`), `sw.js` v14, `tests/e2e/path.js` | xong, đã deploy 25/11/2026 |
| Claude Opus 5.5 | 26/11/2026 | 2.4 Album Flashcard (kế hoạch `docs/nang-cap-2.4/ke-hoach-album-flashcard.md`): `public/js/lib/albums.js` (mới), `lib/progress.js` (schema 3), `store.js` (flashAlbum), `pages/flash-dict.js`, `css/album.css` (mới), `pages/stats-settings.js` (dòng thống kê), `index.html`, `sw.js` v15, `tests/albums.test.js`, `tests/progress.test.js`, `tests/e2e/album.js`, `tests/e2e/v2.js` (schema hiện tại), `package.json`, `app.js` (1 dòng gọi `_flashRender`) | xong, đã commit, đã deploy 26/11 |
| Claude Opus 5.5 | 26/11/2026 | 2.4.1 Nối Album vào trang khác: `public/js/album-picker.js` (mới), `index.html` (hộp thoại `#albumDialog`), `app.js` (giải thích + kết quả), `pages/flash-dict.js` (Từ điển), `pages/path.js` (danh sách từ chặng), `kanji.js` (nguồn album), `css/album.css`, `sw.js` v16, `tests/e2e/album2.js`, `package.json` | xong, đã commit, đã deploy 26/11 |
| Gemini 4 Neon | 26/11/2026 | Tinh chỉnh QA 2.4.1: `pages/flash-dict.js` (bỏ `primary` ở `Sửa bộ từ` khi album đã có từ, tự cuộn chip album đang chọn vào khung nhìn, thêm nút `✍️` trong Ôn gấp), `css/album.css` (giữ `flex:1` cho nút `Sửa bộ từ` mobile), `kanji.js` (tự dọn `kanjiSrc` về `'1'` khi album bị xoá) | xong, đã deploy 26/11 (chờ commit) |
| Gemini 4 Neon | 09/12/2026 | Bộ ảnh AI Gen One Piece × Chiikawa: tách nền & nén 11 ảnh WebP (`public/img/sunny-boat.webp`, `public/img/crew/*.webp` 10 thành viên) + cập nhật 5 icon PWA (`public/icons/*.png`), tích hợp `public/js/art.js`, `app.js`, `onboard.js`, `css/app.css`, `sw.js` v18 | xong, đã deploy 09/12 (chờ commit) |
| Gemini 4 Neon | 09/12/2026 | 2.5 SFX Web Audio & Hiệu ứng GPU-only: thêm `public/js/lib/fx.js`, CSS animation (`app.css`), gắn vào `app.js`, `flash-dict.js`, `path.js`, `kanji.js`, `strokes.js`, `pomo.js`, `index.html`, `sw.js` v19 | xong, đã deploy 09/12 (chờ commit) |
| Gemini 4 Neon | 09/12/2026 | 2.5.1 Cảnh biển Hero mới (`sun.webp`, `waves.webp` từ Drive `Item/`): `art.js`, `css/app.css`, `sw.js` v20 | xong, đã deploy 09/12 (chờ commit) |
| Gemini 4 Neon | 09/12/2026 | 2.5.2 Thay Avatar App (Mũ Rơm): `img/app-avatar.webp`, 5 file `icons/*.png`, `index.html`, `manifest.webmanifest`, `app.js`, `sw.js` v21 | xong, chờ commit & deploy |
| Gemini 4 Neon | 09/12/2026 | 2.5.3 Bộ 6 hòn đảo One Piece đúng cốt truyện (`alabasta` → `skypiea` → `water7` → `fishman` → `wholecake` → `wano`): `img/islands/*.webp`, `art.js`, `app.js`, `pages/path.js`, `css/app.css`, `sw.js` v22 | xong, chờ commit & deploy |
| Gemini 4 Neon | 09/12/2026 | 2.5.4 Thay biểu tượng 🍅 Pomodoro bằng Trái Gomu Gomu (`img/gomu.webp`): `pomo.js`, `index.html`, `stats-settings.js`, `css/app.css`, `sw.js` v23 | xong, chờ commit & deploy |
| Gemini 4 Neon | 14/12/2026 | Bố cục thẻ đảo Hải đồ & đầu trang Đảo (đẩy tên tiếng Nhật & ví dụ tiếng Nhật xuống dòng riêng, không gãy lẻ chữ trên mobile/desktop): `public/css/app.css`, `public/js/app.js`, `public/sw.js` v32, `tests/e2e/islands.js`, `package.json` | xong, đã deploy 14/12 (chờ commit) |
| Gemini 4 Neon | 14/12/2026 | Đổi toàn bộ font tiếng Nhật sang UD Digi Kyokasho NK nội bộ (`.woff2`, bỏ Google Font Klee One) & đồng bộ nhãn `Đảo Wano` (bỏ `Đảo Tứ Hoàng` ở Thi thử/Hải đồ/Hero): `public/fonts/UDDigiKyokashoNK-{R,B}.woff2`, `public/css/app.css`, `public/js/app.js`, `public/index.html`, `public/sw.js` v34, `tests/pwa.test.js`, `tests/e2e/islands.js` | xong, đã deploy 14/12 (chờ commit) |
| Gemini 4 Neon | 14/12/2026 | Cập nhật thêm 3 giống cây mới từ Drive (`orange` Cây Cam, `maple` Lá Phong Đỏ, `apple` Cây Táo — đủ 7 stage + `planted` tách nền WebP), cân bằng đường cong EXP (`100 + (lv-1)*60`, thưởng lên cấp), phân bậc mở khóa & nuôi 4 giống cây (`600/800/1000/1200` đ, giới hạn tưới 3 lần/ngày, đợt thu hoạch Stage 7 cho berry, Vườn 4 Mùa +200 berry), thêm animation bình nước rung rót nước xuống: `public/js/lib/economy.js`, `public/js/lib/progress.js`, `public/js/app.js`, `public/js/art.js`, `public/js/pomo.js`, `public/js/pages/flash-dict.js`, `public/css/app.css`, `public/index.html`, `public/sw.js` v37, `tests/economy.test.js`, `tests/pwa.test.js` | xong, đã deploy 14/12 (chờ commit) |
| Gemini 4 Neon | 16/12/2026 | Tổ chức lại `public/js/` thành 4 lớp (`lib/`, `core/`, `components/`, `pages/`), dọn biến `audio` thừa trong `app.js`, sửa assertion cũ trong `tests/e2e/smoke.js`, xoá file tạm `tests/e2e/shot-mobile.js` (sao lưu tại `_backup/v2.5.4-truoc-to-chuc-lai-2026-12-16/`, giữ nguyên `public/img/`): `public/js/{core,components,pages}/*`, `public/index.html`, `public/sw.js` v38, `tests/pwa.test.js`, `tests/e2e/smoke.js` | xong, đã deploy 16/12 (chờ commit) |
| Gemini 4 Neon | 16/12/2026 | Thêm `AGENTS.md` ở gốc dự án trỏ sang `CLAUDE.md`, `PHIEN_GAN_NHAT.md` và skill `n3-mondai-web-dev` để Antigravity luôn tự nạp quy tắc ngay từ câu đầu tiên | xong, chờ commit |
| Gemini 4 Neon | 17/12/2026 | Đổi toàn bộ font tiếng Việt sang **Linotte** Việt hóa nội bộ (`.woff2` 4 weights `Regular/SemiBold/Bold/Heavy`, bỏ Google Fonts `Be Vietnam Pro` — web 100% self-hosted font): `public/fonts/Linotte-{Regular,SemiBold,Bold,Heavy}.woff2`, `public/css/app.css`, `public/index.html`, `public/sw.js` v44, `tests/pwa.test.js` | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Bỏ Jinbei khỏi danh sách chọn bạn đồng hành `CREW` (còn 9 thành viên; giữ nguyên chủ đảo Mondai 4 & NPC Boss) và xóa nón rơm `chii-crown` trên đầu nhân vật: `public/js/core/art.js`, `public/css/app.css`, `public/sw.js` v47, `tests/pwa.test.js` | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Thay icon nút Luyện tập (tách nền WebP `128×128` khẩu đại bác Mũ Rơm × Chiikawa đồng bộ Thanh menu, Tiêu đề Luyện tập, `richLabel`; giữ nguyên emoji `⚔️` ở trang Đấu Boss): `public/img/nav/luyen-tap.webp`, `public/sw.js` v48 | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Thay toàn bộ ngọn lửa Streak & Combo (`t0..t5`) bằng bộ 6 ảnh WebP **Chiikawa đội mũ Ace** từ Drive (`160×160` tách nền, 9–15 KB/ảnh): `public/img/streak/flame-{0..5}.webp`, `public/js/core/art.js`, `public/css/app.css`, `public/sw.js` v49, `tests/pwa.test.js` | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Thay icon nút Lộ trình (tách nền WebP `128×128`, 7,6 KB, đồng bộ Thanh menu, Lộ trình, Wizard, Cài đặt, `richLabel`): `public/img/nav/lo-trinh.webp`, `public/sw.js` v50 | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Nâng cấp toàn bộ Theme & Background: Light Mode (Hải Trình Kem Ấm `#FAF6EE` × Cam San Hô `#EE6C4D`, viền mảnh bóng mềm, họa tiết dây thừng/sóng/sao 2 bên lề >1240px) & Dark Mode (Biển Tảo Phát Sáng `#091124` × Xanh Ngọc Cyan `#14B8A6`, cực quang dịu, sóng Hero & Pomodoro phát quang), đồng bộ `meta[name=theme-color]`: `public/css/app.css`, `public/css/path.css`, `public/css/boss.css`, `public/index.html`, `public/js/core/app.js`, `public/sw.js` v51, `tests/pwa.test.js` | xong, đã nâng tiếp lên v52 (chờ commit & deploy) |
| Gemini 4 Neon | 17/12/2026 | Nâng cấp giao diện & tối ưu đa hệ điều hành (Windows/macOS/Android/iOS/iPadOS): Nền đêm Kiểu 2 chuẩn ảnh mẫu + Parallax scroll GPU-only + sửa quầng sáng vòng Pomodoro/Hôm nay bo tròn + phóng to lửa Streak Chiikawa × Ace + chuẩn hóa `100dvh`/`safe-area-inset-*`/fix `backdrop-filter` kẹt bottom nav Dark Mode ≤900px: `public/css/app.css`, `public/css/boss.css`, `public/css/album.css`, `public/js/core/app.js`, `public/sw.js` v54, `tests/pwa.test.js` | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Nền Hải Trình Thống Nhất 2 Tầng Toàn Màn Hình (1920px+ → Mobile · Sáng & Tối): Tầng 1 (`body::before`) dải sóng biển ngang liền mạch `repeat` 2D + điểm xuyết thưa 1 sao biển Chiikawa (~70%) & 1 vỏ sò/bọt biển dịu cho cả Sáng (màu nước pastel vẽ tay) & Tối (thạch/neon mặt cười trắng), tự làm dịu vùng giữa (`mask-image` center-soft); Tầng 2 (`body::after`) sao biển Chiikawa thạch/neon (Dark) & dây thừng/sao vàng (Light) phủ rộng `320px` mỗi bên lề không hở khoảng trống ở 1920px+ và chuyển mờ mượt vào giữa; hiện dịu nhẹ trên cả Tablet/Mobile; thẻ `.panel` & `header` bán trong suốt (`--card-glass`); Parallax 2 lớp (`--bg-py-wave` `0.20×` / `--bg-py-detail` `0.32×`): `public/css/app.css`, `public/js/core/app.js`, `public/sw.js` v58, `tests/pwa.test.js` | xong, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Bỏ giọng đọc tiếng Nhật (`App.speak`) khi bấm thẻ ở trò Ghép đôi (áp dụng chung cho Luyện Kanji & Lộ trình; giữ nguyên hiệu ứng âm thanh SFX ngắn và giữ nguyên giọng đọc ở Flashcard / Từ điển / Làm bài): `public/js/pages/kanji.js`, `public/sw.js` v59, `tests/pwa.test.js` | xong, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Rà soát & vá bản cân bằng EXP/Skill: sửa assert Stage 2 (+10%) trong `tests/boss.test.js`; chặn nộp non ăn EXP (`calcSessionExp` yêu cầu hoàn thành đủ số câu `answered >= total`, nộp non → 0 EXP + hiện câu chia buồn); ẩn hoàn toàn `+0 EXP` / `+0 berry` lúc đang làm bài và ở trang Kết quả: `public/js/lib/crew.js`, `public/js/core/app.js`, `public/sw.js` v75, `tests/boss.test.js`, `tests/crew.test.js`, `tests/pwa.test.js` | xong, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Thiết kế lại menu sổ xuống "Thêm" (`#moreMenu`) sang dạng lưới 3 cột kiểu Google Apps Launcher (icon 40px + nhãn gọn 1 dòng bên dưới + huy hiệu trạng thái gọn; trên Mobile ≤900px căn giữa đối xứng 2 mép 12px, thu gọn icon 34px / ô 66px & nền đục chắc tay): chia 2 nhóm rõ ràng — Trên: 5 tính năng đang dùng (`Băng Hải Tặc`, `Pomodoro`, `Từ điển`, `Nhật ký`, `Cài đặt`) · Vạch ngăn · Dưới: 2 mục `Sắp ra mắt` (`Đấu Boss`, `Xếp hạng`): `public/index.html`, `public/css/path.css`, `public/css/crew.css`, `public/sw.js` v77, `tests/pwa.test.js` | xong, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 22/12/2026 | Sửa lỗi không mở được Admin Mode (Super Saiyan) trên iPhone/mobile: đổi dòng `Phiên bản dữ liệu` (`data-action="admin-tap"`) từ `<p>` sang `<button type="button">` kèm `user-select:none; touch-action:manipulation` (chặn bôi đen/zoom trên iOS Safari và khớp `closest('button')` trong `app.js`), tắt âm `tap` trên `admin-tap`: `public/js/pages/stats-settings.js`, `public/js/core/app.js`, `public/sw.js` v99, `tests/pwa.test.js` | xong, đã deploy 22/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Trung tâm BXH 3 Tab (Daily Boss PK · Truy Nã EXP Tuần/Level · Đại Hải Trình + Rival Banner & Streak 🔥), Sân đấu 7 Boss xoay tua Full Sprite + 6 NPC Boosters (gồm Jinbei Safe Skip) & Pop-up `.boss-fab` đếm ngược giờ vàng: `public/js/lib/boss.js`, `public/js/lib/leaderboard.js`, `public/js/lib/progress.js`, `public/js/lib/fx.js`, `firestore.rules`, `public/js/core/cloud.js`, `public/js/core/app.js`, `public/js/pages/boss.js`, `public/css/boss.css`, `public/index.html`, `public/sw.js` v39, `package.json`, `tests/boss.test.js`, `tests/leaderboard.test.js`, `tests/e2e/boss.js` | đang phát triển (CHƯA deploy — còn phải sửa nhiều). 21/12: `featureEnabled` đã là `true`, cổng chặn user thường là `COMING_SOON` ở `pages/crew.js` |
| Gemini 4 Neon | 17/12/2026 | Nâng cấp thanh header nổi bo góc (floating card header) + nút điều hướng viên thuốc (pill nav) + bottom nav phẳng mobile trong `public/css/app.css` và `public/sw.js` v40 (chỉ sửa CSS + cache version, không đổi HTML/JS) | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Nâng cấp sân đấu Daily Boss 2D đối mặt + 2 Box Pokémon (thanh Nộ + thanh HP có lag), nhịp đệm 500ms + VFX đánh/va chạm/K.O./vết cào, Cameo 6 NPC (Law + vòng `ROOM!` tự ẩn sau ~1s), tối ưu Mobile ≤ 600px: `public/js/lib/boss.js`, `public/js/pages/boss.js`, `public/css/boss.css`, `public/sw.js` v41, `tests/boss.test.js`, `tests/e2e/boss.js` | đang phát triển (CHƯA mở cho user thường — cổng `COMING_SOON.boss`; ghi chú cũ `featureEnabled=false` không còn đúng từ 21/12) |
| Gemini 4 Neon | 17/12/2026 | Gom cụm `#hud` thành Viên Pill User (`#hudPill`) + bảng sổ xuống tóm tắt Stat User (`#hudMenu`) + 2 nút tròn Cài đặt & Sáng/Tối, tinh chỉnh thẻ header nổi `.top` hết tràn viền ở mọi độ rộng (1366→360px): `public/js/core/app.js`, `public/css/app.css`, `public/sw.js` v42 | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 17/12/2026 | Đổi toàn bộ biểu tượng Streak & Combo từ `mera.webp` sang ngọn lửa SVG 6 bậc tiến hóa (`0` xám tắt · `1–2` cam nhỏ · `3–6` cam vừa · `7–13` cam-đỏ lớn · `14–29` xanh lam Ifrit · `30+` xanh lam-tím huyền thoại) có hiệu ứng bập bùng & phát sáng GPU-only đồng bộ toàn app: `public/js/core/art.js`, `public/js/core/app.js`, `public/js/pages/boss.js`, `public/css/app.css`, `public/css/boss.css`, `public/sw.js` v43→v45, `tests/flame.test.js` | xong, đã deploy 17/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Triển khai thống nhất 3 tính năng mới (**Băng Hải Tặc 2 Stage + Banner Wano**, **Đấu Boss nối thật**, **BXH 3 Tab Firestore thật**) kèm **Mở khóa bậc thang (`Lv.2 → Lv.3 → Lv.5`) + Spotlight Tutorial Trigger**, **dọn sạch màn Main**, **chế độ Admin Sandbox (`?admin=1` / 5-tap mã `admin-n3`)**, **3 lớp chống lạm phát Berry / rớt 9 Item Level Up** (đã tải & nén WebP đủ `9/9 img/items/*.webp`, `6/6 img/npc/*.webp`, `18/18 img/crew-pose/*.webp` từ Google Drive), đổi nhãn **Đồng minh (`仲間`)**, áp **Mẫu 3 Inventory Grid** cho Túi Item, **Animation Tiến hóa Cách 3** (sân khấu 6 mảnh Item bay xoáy + nút Bỏ qua + hào quang thở Stage 2), tối ưu **Mobile 3×2 / 3×3 Tap sáng + Hold/ⓘ sổ chi tiết + ổ khóa 🔒**, bỏ mục Bạn đồng hành ở Cài đặt & đổi Bước 4/4 Wizard thành khởi hành cùng Luffy: `public/img/{items,npc,crew-pose}/*.webp`, `public/js/lib/{progress,economy,crew,boss,leaderboard}.js`, `public/js/pages/{crew,boss,pomo,stats-settings}.js`, `public/css/crew.css`, `public/js/components/onboard.js`, `public/js/core/{app,store,cloud}.js`, `public/index.html`, `public/sw.js` v66, `scripts/import-assets.js`, `package.json`, `tests/{crew,economy,progress}.test.js`, `tests/e2e/{crew,boss}.js` | xong, đã pass unit + E2E, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Bộ script & tài liệu đồng bộ 2 laptop Windows (GitHub Private cho code + `.claude/memory-sync/` + skill junction `.agents/skills`, kết hợp Google Drive cho `tai-nguyen/`, `so-do-luong-n3/` và lịch sử chat Claude Code `.jsonl`): `scripts/sync-up.ps1`, `scripts/sync-down.ps1`, `docs/DONG_BO_2_MAY.md` | xong, đã kiểm thử syntax + chạy thử `sync-up.ps1` (chờ commit & tạo GitHub remote) |
| Antigravity | 18/12/2026 | Skill `boss-sprite-animator` (quy trình tạo sprite frame-by-frame: luôn `/grill-me`, nhấn mạnh biểu cảm & tính cách, Art-Style Chiikawa × One Piece + Gemini Shared Style, công thức prompt img2img, script tách nền 2-pass + soi nền xanh navy, khóa tỉ lệ `Boss = 1.1× Hero` `1px = 1px` & fit mọi OS): `.agents/skills/boss-sprite-animator/{SKILL.md,references/prompt-templates.md,scripts/process-sprites.ps1}` (kèm bản sao & Master Sheet 159 frame ở `Downloads`) | xong, đã kiểm chứng (chờ commit) |
| Antigravity | 21/12/2026 | Bổ sung quy tắc bắt buộc scan kho tài nguyên tổng Google Drive `AI Gen (Onepiece APP)` (`1yQzkRsYruDQgQ8roZuICrC5-9TGYzxQd` + `Battle/` + `Spirite Booster/`) trước khi hỏi/gen element: `AGENTS.md`, `.agents/skills/boss-sprite-animator/SKILL.md`, `PHIEN_GAN_NHAT.md` | xong (chờ commit) |
| Antigravity | 21/12/2026 | Đồng bộ Đấu Boss Giai đoạn 1 lên web thật (55 ảnh WebP tổng 2.6MB: Luffy S1 8f, Buggy 9f, đủ 6 NPC Cameo × 3f = 18f, 6 Icon Booster, 11 VFX/Banner, 2 nền sân đấu random mỗi trận), Bố cục 1 Booster 3D glow-up (còn lượt sáng / hết lượt nhạt), nhịp diễn ~1.25s + nghỉ 2.0s (`Tiếp ngay →`), logic Luffy mất máu (`Hurt 1` khi còn tim, `Hurt 2` khi hết 3 tim), giữ cổng "Sắp ra mắt" cho user thường (test qua Admin Sandbox): `public/img/boss/**`, `public/img/vfx/*.webp`, `public/js/lib/boss.js`, `public/js/pages/boss.js`, `public/css/boss.css`, `public/sw.js` v78, `tests/boss.test.js`, `tests/e2e/boss.js` | xong, `npm test` 197/197 + `e2e/boss.js` 34/34 đạt (chờ commit & deploy) |
| Claude Opus 5.5 | 21/12/2026 | **QA Đấu Boss + NPC** (bản Antigravity 21/12): ghi lượt ngày ngay lúc vào trận (F5 không đánh lại), đồng hồ dừng khi ẩn tab/rời trang + thanh hỏi "Rời trận?" (`guardLeave` trong `App.navigate`; nút Showcase Admin dùng `adminGo` bỏ trận ngầm), Booster 1 lần/câu, gợi ý Shanks/nghĩa tra đúng `db.vocab` (`N3Crew.shanksHint`), Law cắt ngẫu nhiên (`N3Crew.lawEliminate`, cả làm bài), Boss K.O. không ra đòn, phím 1–4/A–D + Enter, preload ảnh trận, NPC 1 nguồn (`NPC_BOOSTERS` dựng từ `N3Crew.NPC_ROSTER`; vfx Ace `booster-ace-fire`, Jinbei để trống), chỉ dùng NPC đã sở hữu, Boss chưa đủ ảnh → gặp Buggy (`isBossReady`, `scheduledBossForDay`), S2 dùng tạm frame S1, Item thừa (nhân vật S2) → +30 Berry, rules `boss_days` thêm `hasOnly` + `name ≤ 40`: `lib/{boss,crew}.js`, `pages/boss.js`, `core/app.js`, `components/admin.js`, `css/boss.css`, `firestore.rules` (**người dùng tự deploy rules**), `scripts/import-assets.js`, `sw.js` v79, `tests/npc-sync.test.js` (mới), `tests/boss.test.js`, `tests/e2e/boss.js`. Sao lưu `_backup/v2.5.x-truoc-sua-boss-2026-12-21/` | xong, chưa commit / deploy |
| Antigravity | 21/12/2026 | **Nâng cấp UX & Luật Đấu Boss V2** (giữ nguyên 100% bản QA của Claude): co giãn đồng tỉ lệ `16:6.7` cả khối `.boss-arena` theo chiều cao cửa sổ (`max-width: min(920px, 100%, max(520px, calc((100dvh - 360px) * 2.388)))`, không ép dẹt sân đấu) + ẩn tạm nút Pomodoro nổi lúc đang đánh (`body.in-boss-battle`), tăng thời gian mỗi câu lên `20s` (`QUESTION_TIME_SEC`), mở `3 lượt/ngày` (`DAILY_MAX_TRIES`, thưởng 1 lần tốt nhất chống lạm phát `calcDailyBestDelta`, BXH giữ Damage cao nhất), đổi thanh máu Boss thành `15/15` (điểm Damage PK tính riêng, K.O. khi xong câu 15/15), Banner chính giữa màn hình: Thắng → `victory-banner.webp` + chữ `THÀNH CÔNG!` uốn cong SVG, Thua (hết 3 tim) → `ko-stamp.webp` + chữ `THẤT BẠI!`, đồng nhất 6 NPC Booster zoom từ tâm màn hình out ra ngoài + viền lửa cháy mảnh sát 4 mép màn hình của Ace (băng Boa, khiên Shirahoshi — không ám mờ nội dung bên trong), đồng bộ 6 icon `icon-booster-*.webp` vào `N3Art.npcIcon` toàn app: `public/js/lib/{boss,progress}.js`, `public/js/core/art.js`, `public/js/pages/boss.js`, `public/css/boss.css`, `public/sw.js` v82, `tests/boss.test.js` | xong, `npm test` 207/207 + `e2e/boss.js` 48/48 + `e2e/crew.js` đạt 100% (chờ commit & deploy) |
| Antigravity | 21/12/2026 | **Sửa ảnh Luffy ở Tutorial Bước 5/5 + Thoát đánh Boss & Admin Test Thắng/Thua**: sửa `public/js/components/onboard.js` dùng trực tiếp `img/crew-pose/luffy-s1.webp` (bỏ `loading="lazy"` trong `<dialog>` + fallback `img/crew/luffy.webp`); thêm nút `🚪 Thoát` ngay dưới sân đấu cho cả user thường (mở thanh hỏi `"Rời trận?"` giữ nguyên cơ chế QA dừng đồng hồ) + thêm 3 nút 1-chạm vào thanh Admin SSJ trong trận Boss (`🏆 Test Thắng`, `💀 Test Thua`, `🚪 Thoát ngay` bỏ trận không tính lượt) và cập nhật `admin-boss-reset` xóa đủ `dayPlays = 0` (`3/3` lượt): `public/js/components/{onboard,admin}.js`, `public/js/pages/boss.js`, `public/css/boss.css`, `public/sw.js` v83 | xong, `npm test` 207/207 + `e2e/boss.js` 48/48 đạt, 0 lỗi console JS (chờ commit & deploy) |
| Antigravity | 21/12/2026 | **Căn chữ `THÀNH CÔNG!` & `THẤT BẠI!` fit 1px=1px lòng 2 banner + Admin Test 6 NPC Booster trong trận Boss**: bọc 2 banner `640×360` trong `.boss-finish-stage` + `<svg viewBox="0 0 640 360">` phủ khít 100% đặt cả `THÀNH CÔNG!` và `THẤT BẠI!` uốn cong chính giữa lòng ruy-băng; thêm hàng `🎬 Test NPC:` (6 chip icon+tên `Law · Ace · Shirahoshi · Boa · Shanks · Jinbei`) ngay trên thanh Admin SSJ trong trận Boss gọi `N3BossPage.previewNpc(id)` diễn thuần Cameo 3 frame + VFX zoom + viền aura (Ace/Boa/Shirahoshi) + SFX không trừ lượt / không đổi câu: `public/js/pages/boss.js`, `public/css/boss.css`, `public/js/components/admin.js`, `public/css/admin.css`, `public/sw.js` v84 | xong, đã chụp ảnh tự soi 2 banner + preview Ace, `npm test` 207/207 + `e2e/boss.js` 48/48 đạt (chờ commit & deploy) |
| Antigravity | 23/12/2026 | **Nâng cấp Skill `boss-sprite-animator` (Eye Consistency Lock + Character Personality Core + Boss Cuối Tuần Kaido 2-Phase)** & cập nhật kế hoạch lên **169 frame** (`41✅ / 6🟡 / 122⬜`), xuất bộ **122 prompt Giai đoạn 2** (2 tab: `Boss (58 frames)` gồm Kaido P1 Dạng Người 7f + 3f Transform ở 50% HP + P2 Rồng Xanh 8f + 5 Boss kia, và `Hero Mũ Rơm (64 frames)`) ra `Downloads/jlpt_n3_stage2_prompts_122.xlsx`: `.agents/skills/boss-sprite-animator/{SKILL.md,references/prompt-templates.md}` | xong (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | **Super Saiyan Admin Sandbox** (tách kho cục bộ `n3mondai-admin-sandbox`, chặn ghi Firestore thật): phím tắt `Ctrl+Shift+Alt+A` + 5-tap Cài đặt → pop-up mật khẩu SHA-256 (không lưu chữ trần), `?admin=1` chỉ mở nhanh trên `localhost`, tự nạp Preset Lv.10 lần đầu, bảng điều khiển 5 Tab (`Tài nguyên · Luồng & Xem · Trận & Boss · Vườn & Data · JSON & Dev`), Thanh Mini-Hack (`👁️ X-Ray`, `⚡ Auto-Win`, `💥 1-Hit Boss`, `♾️ Booster`), mặc định mở Đấu Boss Daily mọi lúc & chọn bất kỳ 1/7 Boss, Showcase mọi luồng (Tiến hóa S2, Mở khóa Lv.2/3/5, Xong 5 Đảo, Đánh xong Boss K.O., BXH 3 Tab mẫu, Onboarding, Vườn Stage 1–7, tua Pomodoro 3s): `public/js/lib/admin.js`, `public/js/components/admin.js`, `public/css/admin.css`, `public/js/core/{store,app}.js`, `public/js/pages/{boss,crew,pomo,stats-settings}.js`, `public/index.html`, `public/sw.js` v66, `package.json`, `tests/admin.test.js`, `tests/e2e/admin.js` | xong, đã pass unit + E2E, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | **Intro Tutorial 5 bước + Kiểm duyệt ngôn ngữ tên gọi + Khóa "Sắp ra mắt" Đấu Boss & BXH cho user thường (Admin vẫn mở bình thường)** + **Đổi nhãn 3 Tab Băng Hải Tặc (`Băng Mũ Rơm` · `Đồng minh` · `Hành lý`) & Pop-up nổi bắt buộc chọn 1/6 Đồng minh miễn phí (`#freeNpcDialog` Master-Detail PC / giữ gọn Mobile)**: `public/js/lib/{name-filter,progress}.js`, `public/js/components/onboard.js`, `public/js/core/app.js`, `public/js/pages/{crew,boss,stats-settings}.js`, `public/css/crew.css`, `public/index.html`, `public/sw.js` v69, `tests/name-filter.test.js`, `tests/e2e/{admin,boss}.js` | xong, đã pass unit + E2E, đã deploy 18/12 (chờ commit) |
| Gemini 4 Neon | 18/12/2026 | Thêm playbook hành động của Claude Code & so sánh chuyên sâu các cơ chế tương tự `/grill-me` (kèm bảng ánh xạ Antigravity ↔ Claude Code, kịch bản mẫu cho dự án và mẫu `.claude/commands/grill-me.md`): `docs/PLAYBOOK_CLAUDE_CODE_ACTIONS.md` | xong (chờ commit) |
| Gemini 4 Neon | 21/12/2026 | Chỉnh Banner Đấu Boss (chữ `THÀNH CÔNG!` uốn cong võng xuống ôm khít dải ruy-băng vàng; hạ thấp chữ `THẤT BẠI!` cân giữa dải băng hồng), sửa nút **Test NPC** trên thanh Admin (preload đủ 6 NPC, reset DOM animation khi bấm liên tiếp, hiển thị nhân vật Cameo nổi rõ ngay trước lớp VFX Zoom không bị che ~1.5s + đủ 6 màu aura), và **thiết kế lại năng lực Shanks → Haki Bá Vương** (Đấu Boss: cắt 1 đáp án sai + tự động Crit tốc độ 1.5× & Tuyệt chiêu Nộ 1.35× + aura đỏ; Làm bài: cắt 1 đáp án sai + hé lộ nghĩa tiếng Việt): `public/js/lib/{crew,boss}.js`, `public/js/pages/boss.js`, `public/js/core/app.js`, `public/css/boss.css`, `public/sw.js` v86, `tests/{boss,npc-sync}.test.js`, `tests/e2e/boss.js` | xong, đã pass 208/208 unit test + E2E Boss (chờ commit & deploy) |
| Gemini 4 Neon | 21/12/2026 | Thêm hàng **🧪 Test Booster** (5 NPC dùng được ở Làm bài: `Law`, `Ace`, `Shirahoshi`, `Shanks`, `Jinbei` + nút `↺ Reset`) trên Thanh Admin Mini-Hack màn Làm bài thường (không đụng Đấu Boss): kích hoạt thẳng hiệu ứng thật lên câu hiện tại, không trừ lượt, tự reset hiệu ứng cũ khi chuyển NPC test liên tiếp trên cùng câu: `public/js/components/admin.js`, `public/js/core/app.js`, `public/sw.js` v90, `tests/admin.test.js` | xong, đã pass unit + E2E (chờ commit & deploy) |
| Gemini 4 Neon | 21/12/2026 | Đồng bộ icon **Băng Hải Tặc** → Cờ Hải Tặc vẽ tay từ Drive (`img/ui/jolly-roger.webp`, bỏ hết emoji 🏴‍☠️), tạo mới & đồng bộ icon **Đấu Boss** → kiếm Shanks (Gryphon) × đao Râu Trắng (Murakumogiri) va chạm tóe lửa (`public/img/ui/boss-clash.webp` 192×192 nền trong suốt), và thiết kế lại 6 thẻ chọn **Đồng minh (`.npc-card`)** bo tròn `18px` + đẩy icon Booster to `64×64px` (`56×56px` mobile) sát trái (bỏ vòng đệm thừa, đổ bóng 3D, viền chọn `2px` + tên đổi màu NPC + icon dòng "Đang chọn" `28px`): `public/img/ui/boss-clash.webp`, `public/index.html`, `public/js/pages/{boss,crew}.js`, `public/js/components/{admin,onboard}.js`, `public/css/boss.css`, `public/sw.js` v93 | xong, đã pass 209/209 unit test & kiểm chứng ảnh chụp (chờ commit & deploy) |
| Claude Opus 5.5 | 18/12/2026 | Boa Hancock chỉ dùng trong Đấu Boss (làm bài thường khoá nút, không trừ lượt; nhãn "⚔️ Chỉ Đấu Boss" ở pop-up 1/6, tab Đồng minh, Slot 2, hộp chi tiết): `public/js/lib/crew.js` (`npcWorksIn`, `npcScopeText`), `public/js/core/app.js`, `public/js/pages/crew.js`, `public/css/crew.css`, `public/sw.js` v71, `tests/crew.test.js`, `tests/e2e/crew.js` (sửa phần chuẩn bị bị chập chờn) + thanh nhắc "Chưa có Đồng minh" khi làm bài (`core/app.js`, `css/crew.css`) + sửa e2e cũ theo đặc tả 18/12 (`tests/e2e/{smoke,viet,v2,kanji,path,album,album2}.js`) | xong, `npm run e2e` 11/11 bộ đạt, `npm test` 176/177 (chỉ còn `calcDamage` có từ trước) — chưa commit, chưa deploy |
| Claude Opus 5.5 | 18/12/2026 | Cân bằng EXP: Combo +2, Tuyệt chiêu Nộ +5 ở ×5/10/15, Luffy +1/+2 khi Combo ≥ 5, nội tại Zoro/Robin/Brook đúng mô tả, hệ số làm lại 100→70→40→25→15→10% theo số lần trả lời câu (không trần/ngày), nội tại Berry/Cây giảm theo, thẻ Lộ trình & mini game Kanji giảm dần: `lib/{economy,crew,progress}.js` (`REPLAY_DECAY`, `calcAnswerExp`, `attempts`, daily `kg`), `core/app.js`, `pages/{path,kanji,crew}.js`, `components/onboard.js`, `sw.js` v72, `tests/{economy,crew,progress}.test.js`, `tests/e2e/crew.js` | xong, `npm test` 182/183 (chỉ `calcDamage` có từ trước), e2e 11/11 — chưa commit, chưa deploy |
| Claude Opus 5.5 | 18/12/2026 | Icon vẽ tay từ Drive "Chung": 19 PNG mới vào `tai-nguyen/ai-gen-onepiece/Item/Chung/` (+`drive-manifest.json`), `scripts/make-ui-icons.js` (mới, Edge headless → WebP 192px nền trong suốt), 16 ảnh `public/img/ui/` + 2 tim `img/vfx/`; `core/art.js` (`RICH_ICONS` +11, `heartIcon`, `npcIcon`, `uiIcon(id, cls)`), thay emoji ở `core/app.js`, `pages/{path,kanji,crew,boss,pomo,stats-settings,flash-dict}.js`, `components/{onboard,admin}.js`; CSS `app/crew/kanji/path.css`; sw **v73**; `tests/icons.test.js` (mới) + e2e kanji/path/crew/islands. Ghi chú: `lib/boss.js` gọi `img/boss/arena/…` và `vfx/booster-ace-fire` lệch tên với `scripts/import-assets.js` (`arena/…`, `booster-ace-flame`): lệch có sẵn, chưa sửa (21/12: arena đã khớp; `ace-flame`/`jinbei-wave` đã sửa trong đợt QA) | xong, chưa commit / deploy |
| Claude Opus 5.5 | 18/12/2026 | Cân bằng EXP lần 2: 20 EXP / bài + mốc Combo 5/10/15 (+1/+2/+3), bỏ hệ số làm lại; mỗi nhân vật 1 tính năng (`lib/crew.js` `when`); Kanji 10 EXP × 5 ván/ngày, Flashcard lượt 10 EXP + 5 berry (×3/ngày, `daily.fr`), Học từ 10 EXP lần đầu, Pomodoro 20, tưới 5. Files: `lib/{crew,economy,progress}.js`, `core/app.js`, `pages/{path,kanji,flash-dict,pomo,boss,crew}.js`, `components/onboard.js`, `css/crew.css`, sw **v74**, tests + e2e crew/album | xong, chưa commit / deploy |
| Antigravity | 24/12/2026 | **Hệ thống Web Push Notification kiểu Duolingo (0 đồng · giữ Firebase Spark) + Vá 4 lỗi logic**: kịch bản 5 loại noti (`NOTI_01..05`) × 9 thành viên Băng Mũ Rơm (45 câu thoại), luật Smart Skip 4 mốc, Cloudflare Worker (`worker/`), vá `U.streak(P.activeDays(b))`, sửa route `#/path` / `#/boss` / `#/`, chặn bắn nhầm `NOTI_02` khi `idleDays >= 2`, thêm `subscribedDay` tự ngưng sau 7 ngày, đồng bộ `lastStudiedDay` qua `bundle`, sửa `openPanel()` trong `admin.js` & `N3Cloud.state().user`, tạm ẩn với user thường khi chưa gắn Worker (Admin vẫn test đủ): `docs/kich-ban-thong-bao.xlsx`, `CLAUDE.md`, `public/js/lib/notify.js`, `public/js/core/{notify-config,notify,store,app}.js`, `public/js/pages/{stats-settings,pomo,boss}.js`, `public/js/components/admin.js`, `public/css/app.css`, `public/index.html`, `public/sw.js` v103, `tests/notify.test.js`, `worker/**` | xong, đã commit & deploy 24/12/2026 |
| Claude Opus 5.6 | 22/12/2026 | Nút Back: `lib/route.js`, `core/router.js` (mới), `core/app.js`, `pages/{crew,boss,kanji,path,flash-dict}.js`, `components/onboard.js`, `core/store.js`, `index.html`. Tải ảnh khi mở màn: `sw.js` v95. Test: `route.test.js`, `pwa.test.js`, `e2e/back.js`, `e2e/lazy.js`, `e2e/path.js` | xong, đã push GitHub, đã deploy 22/12/2026 |
| Claude Opus 5.6 | 22/12/2026 | SFX nhóm 1 + 2: `lib/fx.js`, `lib/boss.js` (`countdownTick`), `pages/boss.js` (`landHit`, `HIT_RATIO`), `pages/pomo.js`, `core/app.js` (`playFeedback`), `css/boss.css` (`--hit-delay`), `sw.js` v96, `package.json` (e2e). Test: `fx.test.js`, `e2e/sfx.js` (mới) | xong, đã push GitHub, đã deploy 22/12/2026 |
| Claude Opus 5.6 | 22/12/2026 | Vá lỗ hổng thưởng: `lib/{economy,crew,boss,progress}.js`, `core/app.js` (`finish`, `results`), `pages/{boss,pomo}.js`, `sw.js` v97, `package.json` (e2e). Test: `rewards.test.js`, `e2e/rewards.js` (mới), `e2e/crew.js` (Brook sai hết: 22 → 11) | xong, đã push GitHub, đã deploy 22/12/2026 |
| Claude Opus 5.6 | 22/12/2026 | Dọn dự án: xoá `_backup/`; `tests/fixtures/ban-cu/`, `tham-khao/icon-cu/` (mới), `tests/progress.test.js` (đường dẫn); `css/{app,boss,crew}.css`, `lib/{economy,leaderboard,srs,stroke-match}.js`, `pages/crew.js`, `sw.js` v98; `README.md`, `AGENTS.md`, `SKILL.md`, `docs/DONG_BO_2_MAY.md` | xong, đã gộp deploy cùng v99 |
| Antigravity | 22/12/2026 | Rà soát trực tiếp toàn bộ link kho ảnh Google Drive `AI Gen (Onepiece APP)` + cập nhật đồng bộ cây thư mục & trạng thái `sw v99` trong docs: `PHIEN_GAN_NHAT.md`, `AGENTS.md`, `CLAUDE.md`, `.agents/skills/boss-sprite-animator/SKILL.md`, `.claude/skills/boss-sprite-animator/SKILL.md` | xong (chờ commit) |
| Antigravity | 24/12/2026 | **Widget iPhone (Scriptable 1.8+ · Option 1 có 3 Tab + Option 3 Smart Stack · Sáng/Tối tự động) + Popup mời mốc 30p/20 câu + Tutorial 4 bước + Xem thử sống**: `public/js/lib/widget.js`, `public/js/lib/progress.js`, `firestore.rules`, `public/js/core/{cloud,store,app,widget-client}.js`, `public/js/pages/{stats-settings,pomo,boss}.js`, `public/js/components/admin.js`, `public/css/app.css`, `public/index.html`, `public/sw.js` v103, `package.json`, `tests/widget.test.js`, `tests/e2e/widget.js` | xong (`npm test` 246/246 + `e2e/widget.js` 25/25 đạt, 0 lỗi JS; đã commit & deploy 24/12/2026) |

## Nhật ký phiên bản (mới nhất ở trên)

### Dọn dự án — 22/12/2026 (Claude Opus 5.6; sw v98, chưa lên web)
- Người dùng: "dọn dẹp lại folder, xóa các tài nguyên thừa (giữ lại ảnh), tối ưu code, xóa các backup không cần dùng". README viết lại trong cùng đợt.
- Đã xoá `_backup/` (các dòng cũ bên dưới còn nhắc tên thư mục). Lấy lại: `git show 67306f8:_backup/<đường-dẫn>` cho một file, `git checkout 67306f8 -- _backup` cho cả thư mục.
- **Đừng xoá `tests/fixtures/ban-cu/`**: test "App cũ gặp dữ liệu mới" nạp code thật của bản 1.7.1 và 2.3.1 từ đó.
- **Không xoá đệ quy `.agents/`**: `skills` trong đó là junction trỏ tới `.claude/skills`.
- Giữ lại: mọi ảnh, class `.crew-home-strip` (test nhắc tới), các export chỉ test dùng.

### Vá lỗ hổng thưởng Berry / EXP — 22/12/2026 (Claude Opus 5.6; đã lên web 22/12/2026, sw v97)
- Người dùng duyệt 22/12: bài ôn dưới 10 câu thưởng theo số câu; dưới 60% → 10 EXP; Boss cần ≥ 5 câu tự trả lời; **Pomodoro giữ nguyên, chưa cho Berry** (hàm `calcPomoBerry` chưa từng nối, đã xoá ở sw v98).
- **Jinbei giữ nguyên là tính năng** (người dùng chốt): câu bỏ qua khi làm bài tính là đúng, vẫn đạt được 3 sao. Đừng "sửa" lại; có test giữ hành vi này.
- Thêm nguồn rơi mảnh thì gọi `N3Crew.itemOrBerry(bundle, crewId)`. Thêm kiểu bài tự gom câu thì thêm vào `SCALED_KINDS` trong `economy.js`.
- Mô phỏng lại 180 ngày: người học bình thường gần như không đổi (Vừa 93 Berry / 151 EXP mỗi ngày trong tháng đầu, trước là 93 / 153).
- Còn mở: người cày hết chỗ tiêu Berry sau khoảng 75 ngày.
- Test trong bản sao trên cloud: 7 test mới và e2e rewards, sfx, boss, crew đạt; 12 test `npm test` cần ảnh / fixture không chạy được ở đó (giống trước khi sửa). Chạy lại `npm test` trên máy trước khi commit.

### SFX + nhịp đòn đánh Boss — 22/12/2026 (Claude Opus 5.6; đã lên web 22/12/2026, sw v97)
- Tiếng, khung giật mình, thanh máu / tim đổi trong `landHit()` lúc 19% nhịp (`HIT_RATIO`); hiệu ứng CSS chờ cùng lúc qua `--hit-delay`. Đổi nhịp thì chỉ sửa `HIT_RATIO`.
- Nhạc thắng / thua / chuông dùng chung `fanfareFree()` (0,9 giây). Thêm đoạn nhạc mới thì gọi hàm này để không chồng tiếng.
- Đồng minh mới: thêm tiếng ở `BOOSTER_SOUND` trong `fx.js`.
- Chạy test trong bản sao trên cloud (Chrome Linux, thiếu một phần ảnh): e2e boss, crew, sfx đạt; 12 test `npm test` cần ảnh / fixture chưa chạy được ở đó. Nên chạy lại `npm test` trên máy trước khi commit.
- Chưa làm: nhóm 3 (Vườn, Băng Hải Tặc, Hải đồ, mờ màn hình khi trả lời) và nhóm 4 (đổi tên mục Cài đặt + âm lượng, viền phát sáng).

### Nút Back + chỉ tải ảnh khi mở màn — 22/12/2026 (Claude Opus 5.6; đã lên web 22/12/2026, sw v95)
- `N3Router` suy địa chỉ từ `App.page/param` qua `App.routes[page].get/set`. Thêm màn mới có tham số thì khai báo thêm ở `App.routes`.
- `e2e/path.js` đổi 1 mục: tải lại giữa chặng mở thẳng bài (hành vi người dùng duyệt), không còn hỏi "Làm tiếp?".
- Không tách `js/css` của Boss / Băng Hải Tặc: menu, thanh trên cùng, cổng khoá và nút Boss nổi ở mọi trang đều dùng.
- Không tách `data/*.json`: Hải đồ, sao đảo và Lộ trình cùng cần đủ dữ liệu.
- Ảnh màn phụ không nằm trong `APP_SHELL`; đừng thêm lại (có test chặn trong `pwa.test.js`).

### 2.4.1 (đã lên web 26/11/2026) — 26/11/2026 · Album ở các trang khác (Claude Opus 5.5)
- Bảng chọn album dùng chung `public/js/album-picker.js` (`N3AlbumPicker.open(ids, { name, title, from })`, `wordButton(id)`, `listButton(label, ids, name)`)
  + `<dialog id="albumDialog">` trong `index.html`. Nút nào cũng dùng `data-action="album-open" data-ids="id1 id2…" data-name="tên gợi ý"`.
- Nối vào: Từ điển (📁 + số album), khung giải thích làm bài (📁), Kết quả ("Lưu N từ sai"), Lộ trình 📋 Danh sách ("Lưu thành album"),
  Luyện Kanji (nguồn `album:<id>` trong `Store.local.kanjiSrc`; album xoá → '1'; ghi lý do khi không đủ cặp; kết quả "Lưu N từ nhầm").
- Khác kế hoạch: Ghép đôi bật khi có ≥ 5 cặp (đúng như Rương hiện nay, không phải ≥ 10 như kế hoạch ghi) — ghép đôi chơi theo lượt 5 cặp.
- Hộp thoại chặn phím lọt xuống trang bằng `stopPropagation` ở chính `#albumDialog` (không phải sửa từng trình nghe phím của các trang).
- Test: `npm test` 119/119; `npm run e2e` 7 bộ đạt (thêm `album2.js` 30 mục); ảnh 390 sáng/tối + 1366 đã xem.

### 2.4 (đã lên web 26/11/2026) — 26/11/2026 · Album flashcard (Claude Opus 5.5)
- Người dùng đưa kế hoạch của Gemini → Claude góp ý → viết lại `docs/nang-cap-2.4/ke-hoach-album-flashcard.md` → người dùng duyệt cả 3 câu mục 6
  (reset xoá cả album · 20 từ mới / lượt · ôn gấp không ghi SRS kể cả "Chưa nhớ") → "làm luôn". Sao lưu `_backup/v2.3.1-truoc-album-2026-11-26/`.
- `lib/albums.js` (UMD `N3Albums`): `bundle.albums[id] = { c, del, ids: { vocabId: ±giây }, name: [tên, t] }`; gộp từng từ (|t| lớn thắng), del lấy max.
  `progress.js` schema 3 gọi `A.normalize` / `A.merge`. Thời gian trong album tính bằng **giây** (gọn dữ liệu).
- `pages/flash-dict.js`: thanh album, form tên (Enter / Esc), xác nhận xoá tại chỗ (không dùng `confirm()`), màn chọn từ vẽ phần động qua `App._flashRender`
  (app.js `render()` gọi, giống `_dictRender`), ôn gấp `ui.cram`. Bộ lọc từ dùng chung `matchWords` với Từ điển.
- Khác kế hoạch: CSS để ở `css/album.css` (không sửa `app.css`, tránh đụng chat khác); thêm giới hạn **3.000 từ tổng** mọi album và 4.000 khoá (đo dung lượng thật);
  "20 từ mới / lượt" đếm trong bộ nhớ (tải lại trang = lượt mới).
- 2.4.1 (nối album vào các trang khác) đã làm cùng ngày — xem mục 2.4.1.

### 2.3.1 (đã lên web 25/11/2026) — 25/11/2026 · Flashcard: Kanji → hiragana (Claude Opus 5.5)
- Người dùng: mặt trước Kanji, mặt sau hiragana; giữ mọi thông tin khác ở mặt sau, chỉ bỏ việc lặp lại Kanji (lần đầu mình chỉ để hiragana + nghĩa, người dùng sửa lại).
- Mặt sau dùng chung `App._.flashBack` / `flashFront` (app.js) cho trang Flashcard và màn học từ Lộ trình.

### 2.3 (đã lên web 25/11/2026) — 25/11/2026 · Lộ trình: học từ trước câu hỏi, mini game tự chọn (Claude Opus 5.5)
- Người dùng: "sửa lại phần lộ trình, đẩy phần flashcard lên trước phần câu hỏi, cho user đọc hết list từ rồi mới đúc lại bằng các câu hỏi và mini game,
  cho phép user chọn minigame để ôn tập". Sao lưu `_backup/v2.2-truoc-doi-thu-tu-lo-trinh-2026-11-25/`.
- `pages/path.js` viết lại phần chặng: param 'stage' (màn 3 bước), 'words' (lật thẻ / danh sách, `path-wmode`), mini game chặng qua `N3Kanji.start`
  (opts.noRecord, exit → màn chặng, next → câu hỏi). Thứ tự từ: từ của câu có `qStats.wrong > 0` lên trước. Bước đã xong: `Store.local.pathSteps` (tối đa 60 chặng).
- Phát hiện lỗi cũ: `store.js init()` chỉ giữ dev / pomo / signedIn / celebrated → `kanjiSrc` (2.1) mất khi tải lại. Đã sửa.
- Mini game KHÔNG bắt buộc để qua chặng (người dùng nói "cho phép chọn"); học từ cũng không chặn câu hỏi, chỉ đánh dấu bước tới lượt.

### 2.2 (đã lên web 25/11/2026) — 25/11/2026 · P6 "🧭 Lộ trình học" (Claude Opus 5.5)
- Người dùng: "tiếp tục P6". Sao lưu `_backup/v2.1.1-truoc-lo-trinh-2026-11-25/`.
- `lib/path.js`: buildPath / status / todayPlan / wordQueue / mondaiVocab / reviewQuestions. `pages/path.js` (`N3PathPage`): trang 'path'
  (param null = bản đồ, 'words', 'next', 'review'); app.js gọi `N3PathPage.owns(s) / onFinish / resultRow / homeCard` (phiên kind 'path', 'path-abcd';
  setId = id chặng hoặc 'review-m1'). Vòng game dùng `N3Kanji.start(kind, opts)` (opts: words, pairs, label, onDone, next, exit, noRecord).
- Khác thiết kế: ghi ở `00-FLOW.md` mục 3.4 (màn kết quả trước từ mới; M sau mở khi xong hết chặng M trước; menu 6 mục ở mọi cỡ màn).
- Thanh menu: thử để 8 mục ở màn rộng → header tràn 42–122px (khung header cố định) → luôn dùng "☰ Thêm".
- Deploy 25/11/2026 (kèm thay đổi Ghép đôi 2 lượt của Gemini): trang thật sw v12, smoke / viet / v2 / kanji / path đạt.
- Chưa làm: "Ôn câu hay sai" theo chặng; đồng bộ màn từ mới giữa các máy (chỉ trong bộ nhớ).

### Quy trình — 25/11/2026 (Claude Opus 5.5)
- Người dùng: "bạn sẽ tự commit tất cả, ghi điều đó vào trong quy trình" → skill `n3-mondai-web-dev`: **Claude commit hộ việc của mọi chat**
  (commit riêng, tiêu đề ghi tên chat, test trước khi commit; phần "đang làm" thì hỏi trước). Đã commit 2.1.1 của Gemini 4 Neon (`2149b6d`).
- Deploy 25/11/2026 gồm 2.1 (Claude) + 2.1.1 (Gemini): trang thật sw v11, smoke / viet / v2 / kanji đạt trên https://jlpt-n3-mondai.web.app.

### 2.1.1 (xong, chưa lên web) — 25/11/2026 · Tinh chỉnh, lọc code thừa & tổ chức lại mã nguồn (Gemini 4 Neon)
- Sao lưu: `_backup/v2.1-truoc-tinh-chinh-2026-11-25/` (kèm `README.md` cách khôi phục).
- Tách `public/js/app.js` (1.168 → ~800 dòng): đưa Flashcard + Từ điển ra `public/js/pages/flash-dict.js` và Nhật ký + Biểu đồ + Cài đặt + Sao lưu ra `public/js/pages/stats-settings.js` (đăng ký qua `N3App.pages` / `N3App.handlers` + cầu nối gọn `N3App._`, đồng nhất cách viết với `pomo.js` / `kanji.js`).
- Lọc code thừa sau 2.0 trong `app.js` (`data-local`, `setting="goal"`).
- Gom gọn toàn bộ `@media` trong `public/css/app.css` về một khối cuối file theo thứ tự từ lớn đến nhỏ (`1400 → 374`, `max-height`, `hover:none`, `prefers-reduced-motion`), hết lỗi `@media(max-width:1400px)` ghi đè `.hud{gap}` trên mobile; bao gồm cả bản sửa `.toast` mobile và `header z-index: 6`.
- Thêm `tests/e2e/lib/cdp.js` làm module khởi tạo Edge/CDP dùng chung cho thư mục `tests/e2e/`.
- Game **Ghép đôi** (`lib/games.js`, `kanji.js`): sửa thành chơi theo **2 lượt × 5 cặp** (cặp đúng biến mất, hết sạch 5 cặp lượt 1 mới hiện 5 cặp lượt 2) để tránh lộ đáp án; cập nhật `tests/games.test.js` và `tests/e2e/kanji.js`.
- Service worker **v11** (`public/sw.js`). Kiểm thử: `npm test` **101/101** đạt (gồm `tests/pwa.test.js`); Playwright xác nhận PC 1366×768 & iOS WebKit 390×844 đạt 0 lỗi console/HTTP.

### 2.1 (đã lên web 25/11/2026) — 25/11/2026 · P5 thành trang "✍️ Luyện Kanji" (Claude Opus 5.5)
- Người dùng: "hãy cho mini game và viết kanji vào thành 1 function (1 nhóm tính năng riêng) để training cho phần kanji ngoài câu hỏi (vẫn giữ viết kanji ở sau phần đáp án)".
- Sao lưu `_backup/v2.0-truoc-luyen-kanji-2026-11-25/`. Trang `kanji` (ctx.param: null = màn chọn, 'match', 'race'), đăng ký kiểu pomo.js (`App.pages.kanji`, `App.handlers`).
  Nguồn từ lưu theo máy `Store.local.kanjiSrc`. Kỷ lục chỉ ghi khi nguồn là Mondai (schema chỉ có khoá 1–5). Ván chơi chỉ ở bộ nhớ: rời trang khi ván đã xong → về màn chọn; đang dở → chơi tiếp.
- CSS để ở file riêng `css/kanji.css` vì `app.css` đang có thay đổi chưa commit của chat khác (header z-index, toast).
- Khác FLOW: Ghép đôi chơi riêng 10 cặp (FLOW: 15 cặp trong vòng tổng hợp — P6 truyền số cặp riêng); thưởng: Ghép đôi 10 + 5×sao EXP, Đua ghép 15 EXP, phá kỷ lục cũ +5 berry; cây +5.
- Chưa làm: nguồn "từ hay sai" riêng; đếm số ván game theo ngày (sẽ cần thêm trường daily + test).

### 2.0 (đã lên web 25/11/2026) — 25/11/2026 · P4: đăng nhập bắt buộc, thiết lập, schema 2, giờ học thực (Claude Opus 5.5)
- Người dùng: "tiếp tục với P4". Sao lưu `_backup/v1.7.1-truoc-2.0-2026-11-25/` (README có lưu ý: sau khi 2.0 đồng bộ lên mây thì bản 1.7.1 chỉ đọc).
- Làm 5 phần, mỗi phần 1 commit: (1) schema 2 `29a6a2d` (2) showVi/writeHint → settings `814efe9` (3) plan.js + studytime.js, thẻ Hôm nay `3a66c9f`
  (4) onboard.js + cloud.js + Cài đặt `fa3fc12` (5) checklist + tài liệu.
- Quyết định nhỏ (khác FLOW một chút): `writeHint` giữ giá trị `mau | net | khong` (FLOW ghi 'ghost'); `path.done` gộp lấy lần SỚM nhất (đúng nghĩa
  "lần đầu xong"), còn lại max; `games.match.bestErr = 0` hợp lệ. `settings.goal` (lượt) vẫn giữ trong dữ liệu, giao diện bỏ.
- Luồng: `App.start` → `N3Onboard.start(offerResume)` → (chưa từng đăng nhập) hộp thoại đăng nhập; `cloud.js` báo `onAuth / onSynced / onCloudError /
  onAuthError / onReady`. Máy đã từng đăng nhập (`n3mondai-local.signedIn`) không bị chặn khi chờ Firebase / mất mạng.
  Chrome chỉ cho chặn Esc khi trang đã có thao tác → hộp thoại tự mở lại nếu bị đóng ngoài ý muốn.
- Giờ học: cộng dồn trong bộ nhớ, ghi `daily.sec` mỗi ≥ 30 giây / khi rời trang / khi chuyển trang (đỡ đồng bộ lên mây liên tục).
  "Đã chúc mừng hôm nay" lưu ở `n3mondai-local.celebrated` (theo máy).
- E2E `tests/e2e/v2.js`: đăng nhập giả lập bằng `N3Cloud.simulate()` (không gọi Firebase, không đồng bộ); lỗi mạng giả lập bằng CDP Fetch
  chặn gstatic.com/firebasejs (+ `Network.setBypassServiceWorker`, vì service worker có thể đã lưu sẵn SDK). smoke.js / viet.js gọi `simulate()` sau khi tải trang.
  Ảnh: `n3-e2e-v2-<390|1366>-<sang|toi>-<dangnhap|b1..b4|caidat|header>.png`.
- **Chưa kiểm bằng tài khoản thật** → checklist `docs/nang-cap-2.0/CHECKLIST-2.0-dang-nhap.md` (máy tính, Android, iPhone, PWA, mất mạng).
  Rủi ro đã biết: iPhone/PWA đăng nhập kiểu redirect có thể lỗi vì `authDomain` (firebaseapp.com) khác tên miền web (web.app) — cách sửa ghi trong checklist
  (thêm redirect URI trong Google Cloud Console rồi đổi `authDomain`), **chưa làm** vì cần người dùng thao tác Console.

### 1.7.1 (đã deploy) — 25/11/2026 · Tự viết vừa màn hình iPhone Safari (Claude Opus 5.5)
- Người dùng dán báo lỗi kiểm thử iOS Safari 390×664: hàng 3 nút xuống 2 hàng, "Chữ tiếp →" khuất khi xong chữ. Tái hiện được ở 360×640
  (Edge headless vẽ chữ hẹp hơn Safari nên ở 390 chưa lộ lỗi → đo khoảng dư thay vì chỉ xem có xuống hàng không).
- Sửa CSS (khối "Tự viết Kanji" cuối app.css): ≤490px grid 3 cột + ellipsis, ≤374px ẩn `.wi` (biểu tượng); max-height 700px / 600px thu khung vẽ.
  `strokes.js`: biểu tượng nút bọc `<span class="wi" aria-hidden="true">`, hàng nút khối xong dùng `.write-actions`. sw v8.
- e2e viet.js thêm 390×664 + 360×640; npm test 80/80; smoke + viet đạt hết.

### 1.7 (đã deploy) — 25/11/2026 · P3 phần giao diện: khung tự viết Kanji (Claude Opus 5.5)
- Sao lưu: `_backup/v1.6.2-truoc-p3-giao-dien-2026-11-25/` (toàn bộ `public/` bản 1.6.2).
- `strokes.js` viết lại: 2 tab (role=tablist, phím ← →), tab Tự viết = SVG (lưới, mẫu mờ, nét đúng + số) chồng canvas (nét đang vẽ).
  API: `N3Strokes.open(word, { tab: 'write' })`, `busy()` (app.js không đóng hộp thoại khi pointerup rơi ra nền), `_state`, `_refPoints(i)` cho e2e.
- Mức gợi ý: `n3mondai-local.writeHint` = mau | net | khong (bản 2.0 chuyển vào settings.writeHint).
- **daily.w:** thêm vào DAILY_FIELDS. Lưu ý bản cũ: app ≤1.6.2 (sw v6) chưa biết `w` → nếu máy còn bản cũ đồng bộ lên đám mây thì
  `w` trên đám mây bị bỏ; máy mới vẫn giữ `w` của chính nó (gộp lấy max) và ghi lại ở lần đồng bộ sau. Các dữ liệu khác không ảnh hưởng.
- Màn hình máy tính 768px cao: lúc xong chữ ẩn hàng nút (khối kết quả có ↶ / 🗑 / Xong) để khỏi phải cuộn; `[hidden]` thắng `.row`/grid.
- Fixture KanjiVG có thêm `nums` (vị trí số thứ tự). `npm run e2e` chạy cả smoke.js lẫn viet.js.
- Ảnh e2e: `n3-e2e-viet-<390|1366>-<sang|toi>-<trong|2net|sai|xong>.png`.

### 1.7 (phần logic) — 25/11/2026 · P3 phần logic: chấm nét tự viết (Claude Opus 5.5)
- Người dùng đồng ý: commit skill mới → P3 logic trước; chưa deploy 1.6.1 vì Gemini 4 Neon đang sửa `app.css`/`app.js`.
- Thêm quy tắc vào skill: chat nào sửa phần nào ghi vào bảng "Đang sửa dở"; thay đổi lạ trong `public/` → hỏi, không tự bỏ / commit / deploy.
- `public/js/lib/stroke-match.js` (UMD `N3StrokeMatch`): `pathToPoints` (M L H V C S Q T Z, hoa/thường), `resample`, `matchStroke`
  (lý do vi-tri / huong / hinh-dang / qua-ngan; ngưỡng ở `NGUONG`, nét ngắn < 20% khung dùng ngưỡng nới), `matchInKanji`
  (thêm kiểm tra thứ tự: nét giống hẳn một nét chưa tới lượt → sai, trả `giongNet`), `stars`.
  Chưa nạp vào index.html / sw.js (làm cùng phần giao diện).
- Fixture: `node scripts/tai-kanjivg-fixture.js` tải 1 lần 20 chữ → `tests/fixtures/kanjivg/*.json` (chỉ thuộc tính d, CC BY-SA 3.0).
- Thử trên 160 nét: tự khớp 160/160, nhiễu ±3 800/800, ngược hướng & lệch chỗ từ chối hết, vẽ nét chưa tới lượt 0/723 lọt.
  `npm test` 79/79.

### 1.6.2 (đã deploy; Gemini 4 Neon) — 25/11/2026 · Kiểm thử QA đa nền tảng (PC / Android / iOS WebKit) & sửa lỗi giao diện
- Chạy kiểm thử tự động Playwright (`playwright-skill`) trên bản web thật cho 3 môi trường PC (1440×900), Android (Pixel 7 · 412×915) và iOS (iPhone 14 WebKit · 390×844), phát hiện và sửa 8 lỗi giao diện/UX:
  - Hết tràn ngang 8–11px ở header iOS 390px và màn hình hẹp 360px (không còn cắt nút Dark mode).
  - Ẩn `.pomo-fab` trên trang `home` (tránh đè thẻ Pomodoro), thu gọn FAB & chừa đệm đáy trên mobile.
  - Sửa tab `Pomodoro` ở thanh điều hướng đáy bị nhảy sang nằm ngang khi đồng hồ đang chạy.
  - Đặt `font-size: 16px` cho `input`/`select` trên mobile để chống iOS Safari tự zoom.
  - Chừa khoảng dưới trong Hero banner mobile để 2 nút không đè lên hình thuyền Chiikawa.
  - Ẩn gợi ý phím tắt PC trên thiết bị cảm ứng (`.kbd-hint`), sửa chữ `N3` rớt dòng ở `.brand small` trên PC, mở rộng vùng chạm checkbox Pomodoro lên `44px`.
- Service worker v6 (`public/sw.js`). Kiểm thử lại đạt `npm test` 65/65 và Playwright đạt 0 lỗi console / 0px tràn ngang trên cả 4 cấu hình (PC, Android 412px, Android 360px, iOS WebKit 390px).
- Người dùng đã deploy 1.6.1 + 1.6.2 (25/11/2026). `public/js/lib/stroke-match.js` (1.7, chưa dùng) lên web cùng — vô hại.

### 1.6.1 (đã deploy cùng 1.6.2) — 25/11/2026 · Dòng dịch câu nổi bật
- Người dùng: bỏ "VN", ghi "Dịch câu", nổi bật hơn (in đậm, mũi tên). → khung hồng nhạt + nhãn "Dịch câu →" + chữ đậm. sw v5, e2e đạt hết.
- Đánh số 1.6.1 (sửa nhỏ) để giữ 1.7 cho P3 (khung tự viết Kanji) như kế hoạch.

### 1.6 (đã deploy) — 25/11/2026 · P2 phần B: hiển thị bản dịch
- Người dùng: "tiếp tục P2". Làm phần B: dòng 🇻🇳 sau khi trả lời (không ở thi thử), trang Kết quả, Nhật ký "Câu hay sai", công tắc Cài đặt
  (`n3mondai-local.showVi`), `N3App.startSession` xuất ra cho e2e. sw v4. e2e đạt hết (dùng bản dịch giả gắn lúc chạy).
- Ảnh chụp e2e có tên `n3-e2e-vi-<390|1366>-<sang|toi>-<m3|m5|ketqua>.png`.
- Còn thấy: Windows không vẽ cờ 🇻🇳 (hiện chữ "VN"); điện thoại/macOS vẽ cờ bình thường.
- Còn thấy: sau khi trả lời trang tự cuộn xuống phần giải thích → dòng dịch ở trên câu hỏi có thể khuất trên điện thoại (nhất là M5).

### 1.6 (phần A) — 23/11/2026 · P2 phần A: dịch câu đề, chờ người dùng duyệt
- Người dùng yêu cầu tải skill `viet-nhu-nguoi` (đã đọc, chỉ là hướng dẫn + script Python cục bộ) → `.claude/skills/viet-nhu-nguoi/`.
- Claude đã dịch đủ 1.272 câu vào `scripts/dich-cau-de.json` (4 câu có ghiChu: th-de30-q7, th-de31-q3, th-de42-q2, th-de46-q5).
- Công cụ: `npm run dich -- khung|lo [n] [mondai]|ghi <file>|thongke`; `npm run dich:xuat` → `tai-nguyen/duyet-dich.xlsx`
  (không ghi đè nếu đã có file, trừ `-- --ghi-de`); `npm run dich:nhap` đọc lại. `build-data.js` chỉ gắn `q.vi` cho câu `duyet: true`.
- Việc tiếp: phần B (hiện "🇻🇳 …" sau khi trả lời, trang Kết quả / Câu sai / Đánh dấu, công tắc Cài đặt, e2e, ảnh chụp, sw VERSION).
  Người dùng duyệt xong Mondai nào → `npm run dich:nhap` → `npm run data` → deploy.

### 1.5 — 23/11/2026 · P1: furigana nằm trên chữ (đã deploy)
- Người dùng đưa 2 file kế hoạch nâng cấp 2.0 (đã chép vào `docs/nang-cap-2.0/`, FLOW bản mới 1.272 câu), đồng ý kế hoạch P1.
- `readingRuby` căn theo ngoặc của cách đọc; tiêu đề từ luôn có furigana. Câu M1 "Đáp án đúng": ưu tiên căn bằng đáp án
  (đúng chắc chắn), chỉ dùng furigana.json khi không căn được — ngược thứ tự trong prompt nhưng an toàn hơn.
- Còn thấy (có từ bản 1.3, chưa sửa): furigana dài trên từ ngắn làm giãn chữ (vd 東 京 trong ví dụ M3 trên điện thoại).
- Ảnh soát: chạy `node tests/e2e/shot-mobile.js <url> <thư mục> m1-de01,…,m5-de01 --size=390x844|1366x768 [--dark] --flash`.

### 1.4 — 20/11/2026 · Điện thoại: chữ to hơn, furigana sát Hán tự (đã deploy)
- Người dùng: furigana bay cao, muốn chữ to hơn, chỉ trên điện thoại → CSS @media(max-width:600px). Soát bằng tests/e2e/shot-mobile.js.

### 1.3 — 20/11/2026 · Furigana (đã deploy; curl + smoke test trang thật đạt, sw v2)
- Người dùng xác nhận đăng nhập Google + PWA đều chạy; yêu cầu thêm furigana trên kanji.
- Quyết định: tính furigana lúc build (kuromoji) thay vì trên web → nhẹ, chạy offline; ẩn ở từ được hỏi để không lộ đáp án M1/M2.
- `npm run data` giờ cần `npm install` (kuromoji). `npm test` 51/51, smoke test đạt hết (thêm 3 kiểm tra furigana).

### 1.2 — 20/11/2026 · Bước 5 (đã deploy, curl + smoke test trang thật đạt, service worker đăng ký được)
- Người dùng nói "tiếp tục" → làm cả 4 mục theo thứ tự đề xuất: ôn câu sai / đánh dấu → PWA → giọng nữ → biểu đồ.
- Biểu đồ: dùng skill dataviz; cặp xanh lá / hồng trượt kiểm tra CVD ở nền tối → dùng xanh biển / hồng.
- `npm test` 47/47, smoke test đạt hết (thêm kiểm tra 🔖, ôn câu sai, biểu đồ, service worker).

### 1.1 — 20/11/2026 · Font Klee One cho chữ Nhật (đã deploy)
- Người dùng yêu cầu đổi font tiếng Nhật sang Klee One. Thêm hướng dẫn lỗi auth/configuration-not-found (Authentication chưa bật).

### 1.0 — 20/11/2026 · Lưu tiến trình nhiều lớp + Firebase, lên web lần đầu
Sao lưu bản 0.2: `_backup/v0.2-truoc-buoc4-luu-tien-trinh-2026-11-20/`
- Bước 4 của kế hoạch: progress bundle, "Làm tiếp?", chuyển dữ liệu bản mẫu, xuất/nhập gộp, Firebase Google + Firestore.
- Claude Code (auto mode) **bị chặn tạo project Firebase** → người dùng tự chạy `! npx firebase-tools@13 projects:create …`,
  `apps:create`, `apps:sdkconfig`. `firestore:databases:create` lỗi 403 (API chưa bật) → tạo Firestore trên Console.

### 0.2 — 20/11/2026 · Web tĩnh từ file HTML mẫu (không deploy riêng)
### 0.1 — 20/11/2026 · Dữ liệu Excel → JSON + soát kiến thức, đính chính đã duyệt

## Việc còn mở
- **LƯU Ý KHI CHÍNH THỨC MỞ UPDATE ĐẤU BOSS & BXH CHO USER THƯỜNG (note 21/12/2026):** Hiện tại `Đấu Boss` & `Xếp hạng` mới mở trong **Admin Mode**, còn user thường vẫn đang khóa ở khu vực **SẮP RA MẮT**. Khi release chính thức cho user thường, **nhớ sửa lại menu `#moreMenu` ("☰ Thêm")**:
  1. Chuyển 2 nút **`Đấu Boss`** và **`Xếp hạng`** từ khu vực **`SẮP RA MẮT`** lên nhóm **`TÍNH NĂNG CHÍNH`** (`public/index.html`, `public/css/app.css`), gỡ/ẩn khu vực `SẮP RA MẮT` và đường kẻ ngăn cách.
  2. Bỏ cờ khóa `Sắp ra mắt` (`isComingSoon` trong `public/js/pages/crew.js`, `core/app.js`, `pages/boss.js`) để user thường đủ cấp mở khóa bậc thang (`Lv.3` BXH, `Lv.5 + ≥3 đề` Đấu Boss) vào được bình thường.
  3. Cập nhật lại các test đang kiểm tra trạng thái `Sắp ra mắt` (`tests/pwa.test.js`, `tests/e2e/admin.js`) và tăng `sw.js`.
- **LƯU Ý DEPLOY HÔM NAY (17/12/2026):** Chỉ đẩy update **font tiếng Việt** và **thanh header nổi / HUD Pill / ngọn lửa Streak**. Đã tạm ẩn 2 nút `Đấu Boss` & `Bảng Xếp Hạng` (`hidden` trong `index.html`) và tắt hoàn toàn pop-up `.boss-fab` + sync BXH (`featureEnabled = false` trong `pages/boss.js`, `sw v45`) để không lộ lên web thật trong khi tiếp tục chỉnh sửa.
0. **Bản 2.0:** đã deploy (e2e smoke/viet/v2 đạt trên trang thật) → người dùng chạy checklist đăng nhập thật (`docs/nang-cap-2.0/CHECKLIST-2.0-dang-nhap.md`). Nếu iPhone/PWA lỗi → làm mục "Nếu C2 / C4 lỗi".
1. Đăng nhập Google + đồng bộ và PWA: người dùng đã thử, chạy tốt (20/11/2026).
2. Bước 5 đã làm ở bản 1.2. Có thể thêm sau: tải sẵn toàn bộ nét viết KanjiVG cho mọi chữ trong đề (khoảng vài MB) để học offline hoàn toàn.
3. Điểm đảo / thống kê từng câu của bản mẫu cũ không chuyển được (bản mẫu không có id câu) — đã báo người dùng.

## Lưu ý
- `tai-nguyen/` riêng tư (gitignore). Đính chính dữ liệu chỉ ghi vào `scripts/dinh-chinh.js` khi người dùng đồng ý.
- Khoá localStorage cũ `chiikawa-haitrinh-n3-v1`, `n3mondai-tam-v0`: chỉ đọc, không xoá.
- Node 24: `node --test` cần glob `"tests/*.test.js"` (không nhận thư mục).
