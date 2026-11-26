# Nhật ký phiên bản & bàn giao — JLPT N3 Mondai Web

> Phiên chat sau đọc file này trước tiên. Cuối mỗi phiên: cập nhật "Trạng thái hiện tại", thêm phiên bản mới lên **đầu**
> "Nhật ký phiên bản" (giữ bản cũ), cập nhật "Việc còn mở". Chi tiết: `CHANGELOG.md`, `git log`.

## Trạng thái hiện tại
- **Bản đang làm:** **2.4.1** Album ở Từ điển / Làm bài / Lộ trình / Luyện Kanji — xong, test đạt, **chưa deploy** (sw v16, schema 3 không đổi). Sao lưu trước khi làm: `_backup/v2.4-truoc-2.4.1-2026-11-26/`.
- **Bản trên web:** **2.4** Album flashcard — **đã deploy 26/11/2026** (sw v15, progress **schema 3**). Trang thật kiểm tra: albums.js, album.css, data/*.json 200; _backup, package.json, tai-nguyen, scripts, docs 404.
- **Kế hoạch nâng cấp 2.0:** `docs/nang-cap-2.0/00-FLOW.md` (thiết kế) + `01-PROMPTS.md` (P1→P6, mỗi prompt = 1 phiên bản). P1 = bản 1.5, P2 = bản 1.6, P3 = bản 1.7 (đã deploy), P4 = bản 2.0 (đã deploy 25/11/2026), P5 = bản 2.1 trang "✍️ Luyện Kanji" + 2.1.1 tinh chỉnh của Gemini (đã deploy 25/11/2026), P6 = bản 2.2 "🧭 Lộ trình học" (đã deploy 25/11/2026); 2.3 đổi thứ tự chặng: học từ → mini game tự chọn → câu hỏi (đã deploy 25/11/2026). Kế hoạch 2.0 đã làm hết P1→P6.
- **Firebase:** project `jlpt-n3-mondai` (Spark), tài khoản đăng nhập CLI của người dùng. Web app `1:652244583299:web:be55c200502beacec9acb6`.
  Cấu hình ở `public/js/firebase-config.js`. Rules đã deploy.
- **Git:** nhánh `main`, chưa có remote.
- **Test:** `npm test` 119/119; `npm run e2e` = smoke.js + viet.js + v2.js + kanji.js + path.js + album.js + album2.js; `npm run e2e` (cần `npm start` ở cửa sổ khác) đạt hết.
- **Dữ liệu:** `npm run data` → phiên bản dữ liệu `f50abee030` (có q.vi cho 1.272 câu); progress bundle **schema 2** từ bản 2.0 (`n3mondai-progress`).
- **P2 (bản 1.6) xong, đã deploy:** 25/11/2026 người dùng duyệt đủ 1.272/1.272 câu (sửa 119 câu) → `npm run dich:nhap` + `npm run data` (phiên bản dữ liệu `f50abee030`).

## Đang sửa dở (chat nào sửa phần nào)
| Chat | Ngày | File / phần | Trạng thái |
|---|---|---|---|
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
| Claude Opus 5.5 | 26/11/2026 | 2.4.1 Nối Album vào trang khác: `public/js/album-picker.js` (mới), `index.html` (hộp thoại `#albumDialog`), `app.js` (giải thích + kết quả), `pages/flash-dict.js` (Từ điển), `pages/path.js` (danh sách từ chặng), `kanji.js` (nguồn album), `css/album.css`, `sw.js` v16, `tests/e2e/album2.js`, `package.json` | xong, chưa deploy |

## Nhật ký phiên bản (mới nhất ở trên)

### 2.4.1 (chưa lên web) — 26/11/2026 · Album ở các trang khác (Claude Opus 5.5)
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
0. **Bản 2.0:** đã deploy (e2e smoke/viet/v2 đạt trên trang thật) → người dùng chạy checklist đăng nhập thật (`docs/nang-cap-2.0/CHECKLIST-2.0-dang-nhap.md`). Nếu iPhone/PWA lỗi → làm mục "Nếu C2 / C4 lỗi".
1. Đăng nhập Google + đồng bộ và PWA: người dùng đã thử, chạy tốt (20/11/2026).
2. Bước 5 đã làm ở bản 1.2. Có thể thêm sau: tải sẵn toàn bộ nét viết KanjiVG cho mọi chữ trong đề (khoảng vài MB) để học offline hoàn toàn.
3. Điểm đảo / thống kê từng câu của bản mẫu cũ không chuyển được (bản mẫu không có id câu) — đã báo người dùng.

## Lưu ý
- `tai-nguyen/` riêng tư (gitignore). Đính chính dữ liệu chỉ ghi vào `scripts/dinh-chinh.js` khi người dùng đồng ý.
- Khoá localStorage cũ `chiikawa-haitrinh-n3-v1`, `n3mondai-tam-v0`: chỉ đọc, không xoá.
- Node 24: `node --test` cần glob `"tests/*.test.js"` (không nhận thư mục).
