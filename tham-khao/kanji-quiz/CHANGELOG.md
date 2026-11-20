# Nhật ký thay đổi

## 2.11 — 04/11/2026 — Sửa Hán Việt 資源

- Bộ Kanji N2–N3: 資源 "TƯ NGUỒN" → "TƯ NGUYÊN" (sửa trong file Excel nguồn; bản trước khi sửa:
  `Vocab/_ban-cu/Tổng hợp 808 Từ vựng Kanji N3 - N2 (truoc-sua-tu-nguon-2026-11-04).xlsx`, riêng tư).
- Kiểm tra: file Excel sau khi sửa chỉ khác đúng ô đó; `npm test` 15/15.

## 2.10 — 04/11/2026 — Bộ N2–N3 đổi sang file 825 từ

Sao lưu bản trước (2.9): `_backup/v12-truoc-doi-bo-n2n3-825-tu-2026-11-04/` (kèm `build-decks.js` cũ).

### Bộ từ
- **Kanji N2–N3: 720 → 825 từ.** Nguồn đổi sang `Vocab/Tổng hợp 808 Từ vựng Kanji N3 - N2 (Đã lọc trùng & Bố trí theo Bài).xlsx`
  (file cũ `Từ vựng Kanji N3 - N2.xlsx` giữ nguyên, không sửa).
- 602 từ đầu giữ nguyên vị trí và nội dung (đề 1–30 không đổi). Từ STT 603 trở đi: bỏ 116 từ đã thêm ở bản 2.9,
  thêm 223 từ mới theo bài (幅, 福祉, 港…). Thẻ ôn SRS của từ bị bỏ vẫn nằm trong dữ liệu, chỉ không còn hiện trong bộ này.

### Kiểm tra
- `npm test` 15/15, smoke test không lỗi JS, `decks.json` báo n2n3 825 từ.

## 2.9 — 30/10/2026 — Polish giao diện, thêm 118 từ vào bộ N2–N3

Sao lưu bản trước (2.8): `_backup/v11-truoc-polish-giao-dien-gop-n2n3-2026-10-30/`.
File Excel N2–N3 trước khi gộp: `Vocab/_ban-cu/Từ vựng Kanji N3 - N2 (truoc-gop-gemini-2026-10-30).xlsx` (riêng tư).

### Bộ từ
- **Kanji N2–N3: 602 → 720 từ.** Gộp danh sách người dùng gửi (141 từ): bỏ 23 từ đã có (trùng Kanji và cách đọc),
  thêm 118 từ mới vào **cuối** bộ (STT 603–720) nên các đề cũ giữ nguyên. Sửa chữ Hán Việt viết thường "NHẫM" → "NHẪM".

### Giao diện (lượt "polish" theo skill impeccable: giữ phong cách và 4 theme, chỉ sửa chỗ lỗi)
- **Điện thoại:** sau khi trả lời, nếu đáp án đúng (C / D) bị khung đúng/sai che thì tự cuộn để nó nằm ngay trên khung.
- Câu hướng dẫn trong thẻ câu hỏi và tiêu đề "Chính xác! / Chưa đúng…" bỏ viết HOA toàn bộ (dễ đọc hơn với chữ có dấu).
- Theme Washi: chữ màu cam (số liên tiếp, chuỗi ngày) đậm hơn (4,1:1 → ~5:1); nhãn "Enter ↵" trên nút "Câu tiếp theo"
  đổi nền trong mờ (2,75:1 → đạt chuẩn) trên mọi theme.
- Emoji 🔥 cạnh số liên tiếp và trong lộ trình Hôm nay đổi sang icon lửa của Font Awesome; bỏ 🎉 ở bước cuối.
- Điện thoại: thông báo nhỏ chuyển lên đầu màn hình khi đang mở cửa sổ hoặc khung đúng/sai (không che nút).
- Lộ trình Hôm nay: số đề đã đạt chuyển xuống dòng mô tả ("Đã đạt 0/1 · …"), tiêu đề không còn bị tách dòng ở cột bên
  máy tính; icon lửa không rơi xuống dòng riêng.

### Kiểm tra
- `npm test` 15/15, smoke test không lỗi JS.
- Đo độ tương phản mọi chữ đang hiện (390px và 1280px, 4 theme, cả khi trả lời sai): không còn chỗ dưới chuẩn WCAG AA.
- Điện thoại 390×844, đáp án đúng ở C / D: sau khi chọn sai, đáp án đúng nằm trọn trên khung đúng/sai.
- Đã deploy, kiểm tra trang thật: `data/n2n3.json` 720 từ; file riêng tư 404; smoke test và test tự cuộn trên URL thật đạt.

### Việc còn lại
- Còn emoji trong vài câu chúc mừng / nhãn lượt ôn (🏆 🎯 🔁 💡 👏): là giọng điệu, chưa đổi.

## 2.8 — 30/10/2026 — PWA: cài lên màn hình chính, học khi mất mạng

Sao lưu bản trước (2.7): `_backup/v10-truoc-pwa-2026-10-30/`.

### Tính năng mới
- **Cài app lên màn hình chính** (iPhone: Safari → Chia sẻ → Thêm vào Màn hình chính; Android / máy tính: nút Cài đặt).
  Thêm `manifest.webmanifest`, biểu tượng 漢 (`icons/`: 192, 512, maskable 512, apple-touch-icon 180), thẻ meta cho iOS.
- **Học khi mất mạng**: `sw.js` tải sẵn file của app, cả 3 bộ từ và thư viện CDN (Tailwind, Font Awesome, Google Fonts CSS,
  Firebase SDK). File của app lấy từ mạng trước (quá 4 giây hoặc mất mạng thì dùng bản đã lưu) nên bản mới vẫn hiện ngay
  sau mỗi lần deploy. Thư viện CDN dùng bản đã lưu, tải lại ngầm. Không đụng tới đăng nhập / Firestore.
- Mất mạng thì không hiện màn chờ đám mây (học luôn).

### Sửa lỗi
- Trang chủ `/` được Firebase trả về với `Cache-Control: max-age=3600` (luật no-cache chỉ khớp `*.html`), nên trình duyệt
  có thể giữ trang cũ tới 1 giờ sau khi deploy. Thêm luật no-cache cho `/` và `*.webmanifest` trong `firebase.json`.

### Kiểm tra
- `npm test` 15/15, smoke test không lỗi JS.
- Test PWA (Edge headless): manifest không lỗi, trình duyệt báo cài được, service worker hoạt động và điều khiển trang;
  đóng trình duyệt, mở lại với mọi tên miền bị chặn: app chạy đủ giao diện, icon, Firebase SDK, đổi được bộ từ,
  không hiện màn chờ đám mây. Chỉ font Google (Noto) chưa có ở lần đầu nên dùng font hệ thống; lần mở sau có mạng sẽ lưu.
- Đã deploy, kiểm tra trang thật: trang chủ `Cache-Control: no-cache`; `sw.js`, `manifest.webmanifest`, `icons/*.png`,
  `data/*.json` 200; `Vocab/`, `_backup/`, `package.json`, `scripts/` 404. Test PWA mất mạng và smoke test trên URL thật đạt.

### Việc còn lại
- Thử trên iPhone thật: cài lên màn hình chính, đăng nhập Google trong app đã cài, học khi bật chế độ máy bay.

## 2.7 — 30/10/2026 — Giọng đọc: ưu tiên giọng nữ, tự chọn giọng

Sao lưu bản trước (2.6): `_backup/v9-truoc-chon-giong-doc-2026-10-30/`.

### Sửa lỗi
- **iPhone đọc bằng giọng nam** trong khi máy tính là giọng nữ. App chỉ ưu tiên tên giọng có "Google / Natural / Online",
  không có thì lấy giọng tiếng Nhật đầu tiên của máy; trên iPhone giọng đầu tiên có thể là Hattori / Otoya (nam).
  Nay chấm điểm theo tên: ưu tiên giọng nữ (Nanami / 七海, Kyoko, O-ren, Haruka, Ayumi, Sayaka, Google 日本語…), giọng
  tự nhiên (Online, Natural, Enhanced) được cộng thêm; tránh giọng nam (Otoya, Hattori, Ichiro, Keita / 圭太…) và giọng vui
  của Apple (Eddy, Grandpa…).

### Tính năng mới
- **Menu ⋯ → Giọng đọc**: liệt kê các giọng tiếng Nhật có trên máy, nút ▶ nghe thử, chọn "Tự động (ưu tiên giọng nữ)" hoặc
  một giọng cụ thể. Lưu riêng từng máy (`kanji_prefs_v1.voice`, không đồng bộ). Có hướng dẫn cài giọng hay hơn cho
  iPhone (Kyoko Nâng cao) và đổi giọng hệ thống trên Android.

### Kiểm tra
- `npm test` 15/15, smoke test không lỗi JS.
- Edge (máy này): tự động chọn "Microsoft 七海 Online (Natural)" (không chọn Ayumi / 圭太).
- Giả lập danh sách giọng iPhone (giọng nam đứng trước): chọn Kyoko; chỉ có Hattori / Otoya / O-ren → O-ren;
  có Kyoko (Enhanced) → Kyoko Nâng cao; chỉ có giọng nam → Otoya. Chọn tay được lưu, nghe thử không đổi lựa chọn.
- Đã deploy, kiểm tra trang thật: trang chủ và `data/*.json` 200; `Vocab/`, `_backup/`, `package.json`, `scripts/` 404;
  test giọng đọc trên URL thật cho cùng kết quả, không lỗi JS.

## 2.6 — 30/10/2026 — Tự mở đúng bộ từ + chế độ vừa học trên thiết bị khác (đã đưa lên web)

Sao lưu bản trước (2.5): `_backup/v8-truoc-theo-bo-tu-gan-nhat-2026-10-30/`.

### Thay đổi
- Trước đây máy chỉ theo thiết bị khác khi đang mở **cùng bộ từ và cùng chế độ**. Nay app tìm phiên được làm **gần nhất**
  trong mọi bộ / chế độ (`latestSession()`, theo `savedAt`). Nếu phiên đó mới hơn lần cuối máy này làm gì
  (làm bài, hoặc tự chọn bộ / chế độ: `prefs.pickedAt`) thì tự chuyển sang đúng bộ, chế độ, đề và câu đó.
- Tiêu chí là **học gần nhất**, không phải "đề xa nhất": tiến trình từng bộ (từ đã thuộc, đề đã đạt, đề hiện tại lấy số
  lớn nhất) vốn đã gộp đủ từ mọi máy, nên chuyển bộ không mất gì; chỉ cần biết bạn đang học dở ở đâu.
- Tự chọn bộ / chế độ trên máy này thì lựa chọn đó thắng các phiên cũ hơn của máy khác.
- Bộ Excel tự nạp chỉ có trên máy khác thì không chuyển. Màn chờ đám mây chờ chuyển bộ xong mới tắt.

### Kiểm tra
- `npm test` 15/15, smoke test không lỗi JS.
- Edge headless: phiên mới hơn ở n2n3 / Gõ → chuyển sang Kanji N2–N3 • Gõ • Đề #2 câu 8; tự chọn N3 rồi nhận phiên cũ hơn
  → giữ N3; nhận phiên mới hơn ở N2 giáo trình Phần 3 / Nghe → chuyển; phiên ở bộ tự nạp không có trên máy → giữ nguyên.

## 2.5 — 30/10/2026 — Màn chờ tải tiến trình đám mây, gửi nhanh hơn (đã đưa lên web)

Sao lưu bản trước (2.4): `_backup/v7-truoc-cho-tai-dam-may-2026-10-30/`.

### Thay đổi
- **Màn chờ "Đang tải tiến trình từ đám mây…"**: nếu lần trước đã đăng nhập, khung câu hỏi được che lại cho tới khi tải xong
  tiến trình từ đám mây, rồi mở thẳng đúng đề / câu đang học trên thiết bị khác (không còn hiện đề cũ rồi mới nhảy).
  Tối đa 8 giây (mạng chậm thì học tiếp trên máy này, đám mây tự gộp khi tải xong); có nút "Học luôn trên máy này".
  Trong lúc chờ không trả lời được (bấm, phím tắt, gõ). Chưa đăng nhập / đăng xuất / lỗi tải Firebase thì không chờ.
  Máy nhớ việc đã đăng nhập bằng khoá localStorage `kanji_cloud_signed_in`.
- **Gửi lên đám mây sau 1 giây** thay vì 2 giây kể từ thay đổi cuối, để thiết bị khác nhận nhanh hơn.

### Kiểm tra
- `npm test` đạt 15/15. Smoke test không lỗi JS.
- Edge headless: có khoá đã đăng nhập → màn chờ hiện lúc ~0,7 giây, tắt khi biết chưa đăng nhập (~1,3 giây) và xoá khoá.

## 2.4 — 30/10/2026 — Sửa lỗi đồng bộ: 3 thiết bị giữ 3 tiến trình riêng (đã đưa lên web)

Sao lưu bản trước: `_backup/v6-truoc-sua-dong-bo-2026-10-30/`.

### Sửa lỗi
- **Đám mây chỉ giữ tiến trình của máy lưu sau cùng.** Trước đây mỗi máy ghi đè thẳng tài liệu `users/{uid}`
  bằng dữ liệu của mình; máy nào lưu rồi đóng ngay (điện thoại vuốt tắt app) trước khi nhận được bản của máy khác thì
  làm mất phần của máy kia trên đám mây. Nay `pushNow()` dùng **transaction**: đọc bản trên server, gộp với máy này
  (`P.merge`) rồi mới ghi; server có gì máy này chưa có thì áp luôn vào máy. Ngoại tuyến thì không ghi (dữ liệu vẫn ở
  localStorage, có mạng / mở lại app sẽ gộp và gửi). Không còn hàng đợi ghi đè cũ của Firestore đè lên bản mới.
- **Mỗi máy vẫn ở đề / câu của riêng mình.** `onBundleReplaced` so phiên trên đám mây với `captureSession()` (luôn có
  `savedAt` = bây giờ) nên phiên của máy khác không bao giờ thắng, và chỉ xét lúc mới mở trang. Nay app nhớ
  `App.localSavedAt` (lần cuối máy này làm bài hoặc khôi phục); phiên trong kho mới hơn mốc đó → chuyển sang đúng đề /
  câu của thiết bị khác, cả khi đang mở (toast "Tiếp tục từ thiết bị khác: …"). Bộ bị "Đặt lại" ở máy khác cũng áp ngay.
- `flushSession()` không ghi mốc thời gian mới nếu phiên không đổi (ẩn trang / đóng tab mà chưa làm gì), để phiên cũ
  trên một máy không đè lên tiến trình mới hơn của máy khác.

### Kiểm tra
- Thêm `tests/cloud-sync.test.js`: chạy `store.js` + `cloud-sync.js` thật trong 3 vm (3 thiết bị) với Firestore giả
  (transaction có xung đột, snapshot có trễ). 3 máy học xen kẽ → mọi máy và đám mây có đủ; máy mở sau không đè mất;
  mỗi máy chỉ gửi một lần rồi đóng → đám mây vẫn đủ (bản cũ chỉ còn tiến trình của máy cuối: `['R']` thay vì `['P','Q','R']`).
- `npm test` đạt 15/15. Smoke test không lỗi JS. Thử trên Edge headless: nhận phiên mới hơn từ "máy khác" → chuyển sang
  Đề #3 câu 6; nhận phiên cũ hơn sau khi máy này vừa làm → giữ nguyên.

### Lưu ý
- Mỗi lần gửi tốn 1 lượt đọc + 1 lượt ghi Firestore (gói Spark miễn phí 50k đọc / 20k ghi mỗi ngày, gửi cách nhau ≥ 2 giây: dư).
- Thứ tự phiên dựa trên đồng hồ từng máy; máy lệch giờ nhiều thì phiên của máy chậm giờ có thể bị coi là cũ hơn.

## 2.3 — 29/10/2026 (tối) — Bản 5: Ôn tất cả bộ, Hán Việt từng chữ, cặp hay nhầm (đã đưa lên web)

Sao lưu bản trước: `_backup/v5-truoc-on-tat-ca-han-viet-cap-nham-2026-10-29/`.

### Tính năng mới
- **Ôn tất cả bộ trong một lượt**: app tải ngầm danh sách từ của mọi bộ sau khi mở. Nút Ôn tập (và số đỏ) tính từ đến hạn
  của mọi bộ, ôn chung một lượt (từ bộ đang học trước). Bước ① trong Hôm nay không còn bắt chuyển bộ.
- **Hán Việt từng chữ**: khung đáp án và Từ điển tách từ thành chip 開 KHAI · 始 THỦY (々 lấy âm chữ trước).
  Bấm chip mở cửa sổ chữ: âm Hán Việt và mọi từ có chữ đó (bộ đang học, rồi các bộ khác), có nút nghe và nét viết.
  Tách được 412/412 từ N3, 919/919 N2 giáo trình, 599/602 N2–N3 (3 từ còn lại hiện âm Hán Việt nguyên cụm).
- **Cặp hay nhầm**: chọn nhầm đáp án của một từ khác (hoặc gõ ra cách đọc của từ khác) thì ghi lại cặp đó, kèm dòng
  "Bạn chọn đáp án của: …". Từ hay bị nhầm được ưu tiên làm đáp án gây nhiễu (tối đa 2). Có tab **Cặp hay nhầm**
  trong cửa sổ Từ hay sai và đề ôn mới "Cặp Hay Nhầm ⚖️".

### Dữ liệu
- Mỗi bộ có thêm `confusions` (`'kanjiA|kanjiB'` → số lần), đồng bộ bằng cách lấy số lớn nhất, giữ tối đa 200 cặp.
  "Xoá thống kê sai" xoá cả cặp hay nhầm. Bản cũ bỏ qua trường này.
- Mục tiêu ngày bỏ qua thẻ SRS của từ không còn trong bộ nào (ví dụ từ của bộ N2–N3 cũ 445 từ), để không bị kẹt "còn ôn".
  Chỉ áp dụng khi tải đủ mọi bộ (mất mạng thì vẫn tính như cũ).

### Kiểm tra
- `npm test` đạt 12/12 (thêm 2 test cặp hay nhầm: đối xứng, idempotent, giới hạn 200, "Xoá thống kê sai" thắng).
- Smoke test thêm: ghi cặp nhầm, chip Hán Việt và cửa sổ chữ, tab Cặp hay nhầm và đề ôn (từ kia có trong đáp án),
  Ôn tập gồm từ của bộ khác, thẻ của từ không còn trong bộ nào không tính vào mục tiêu. Không lỗi JS.

## 2.2 — 29/10/2026 (chiều) — Bản 4: hành trình "Hôm nay", giao diện điện thoại, tổng kết từ sai (đã đưa lên web)

Sao lưu bản trước: `_backup/v4-truoc-hanh-trinh-hom-nay-2026-10-29/`.

### Tính năng mới
- **Lộ trình Hôm nay**: ① ôn từ đến hạn → ② học đề → ✓ xong mục tiêu, mỗi bước có nút bắt đầu.
  Trên điện thoại, cửa sổ này tự mở ở lần đầu mở app mỗi ngày nếu chưa đạt mục tiêu. Mở lại bằng ô 🎯 Hôm nay hoặc thanh đáy.
- **Tổng kết từ sai**: khi Lần chưa đạt hoặc khi đạt cả đề, bảng kết quả liệt kê các từ đã sai (có nút nghe và nét viết).
  Có nút học riêng các từ đó (lượt mới "Học Lại Từ Sai ✍️"), xong thì quay về đề.
- **Cột bên trên máy tính** (từ 1024px): Hôm nay, từ vừa sai trong Lần đang làm, nét viết của từ đang hỏi.
  Ở câu hỏi dạng Nghĩa/Nghe, nét viết chỉ hiện sau khi đã trả lời.
- **Tự phát âm sau khi trả lời** (tắt sẵn) và **Rung khi trả lời** (bật sẵn, chỉ máy cảm ứng có hỗ trợ). Bật/tắt trong menu ⋯, lưu riêng từng máy.
- **favicon.ico** (48px), hết lỗi 404.

### Giao diện
- **Điện thoại**: thanh điều hướng dưới đáy (Hôm nay, Ôn tập, Thống kê, Từ điển). Đồng bộ và Giao diện chuyển vào menu ⋯.
  Khung báo đúng/sai trượt lên từ đáy, nút Câu tiếp theo to hơn.
- **Thanh trạng thái** gọn lại: vòng tiến độ bộ (%) và mục tiêu Hôm nay. "Đề #N" chuyển vào khung câu hỏi; "Lần thử N" chỉ hiện khi từ lần 2.
- **20 vạch tiến độ** thay thanh mỏng: xanh = đúng, đỏ = sai.
- Ẩn gợi ý phím tắt trên màn hình cảm ứng. Thống kê có thêm phần tiến độ bộ đang học.

### Sửa lỗi
- Đạt đề rồi bấm "Ôn tập SRS" / "Đề Ôn 100 Từ", xong bấm "Về đề đang học" thì đề cũ bị chấm đạt **lần nữa**
  (số đề đạt trong ngày bị cộng 2). Nay quay về sẽ sang đề tiếp theo.
- Chữ trong menu ⋯ (ví dụ "Tắt âm thanh") bị ẩn trên màn hình dưới 1024px.

### Kiểm tra
- `npm test` đạt 10/10. Smoke test (đã thêm bước Hôm nay, khung đáy, tổng kết, học lại từ sai, cột bên) không lỗi JS.
- Thử riêng luồng: sai 1 câu → chưa đạt → làm lại → đạt cả đề → học lại từ đã sai → về đề: sang Đề #2, đếm đúng 1 đề đạt.

## 2.1 — 29/10/2026 — Đổi nguồn bộ Kanji N2–N3, mục tiêu ngày mới (đã đưa lên web)

### Thay đổi
- **Bộ Kanji N2–N3** (`n2n3`) đổi nguồn sang `Vocab/Từ vựng Kanji N3 - N2.xlsx`: từ 445 lên **602 từ**.
  SRS tính theo chữ Kanji nên từ đã ôn vẫn giữ lịch; vị trí đề đang làm của bộ này có thể lệch vì danh sách từ đã khác.
- **Mục tiêu hôm nay** đổi từ số câu trả lời sang **số đề đạt 20/20 + ôn hết từ SRS đến hạn**
  (sao lưu bản trước ở `_backup/v3-truoc-muc-tieu-de-on-2026-10-28/`).
  Thêm trường `s`, `v`, `g` vào `daily` và `sets` vào `settings`.

### Kiểm tra
- `npm test` đạt 10/10; smoke test trình duyệt không lỗi JS (chỉ 404 `favicon.ico`).

## 2.0 — 28/10/2026 — Bản 3: tái cấu trúc, SRS, chọn bộ từ (đã đưa lên web)

**Web:** https://kanji-quiz-6b8f4.web.app (link cũ `/typing` vẫn chạy, mở chế độ Gõ)

### Tính năng mới
- **Chọn bộ từ / chủ đề:** Kanji N3 (412 từ), Kanji N2–N3 (445), N2 giáo trình (919 từ, chia Phần 1–13),
  và bộ Excel tự nạp. Mỗi bộ và mỗi phần có tiến trình riêng.
- **4 chế độ học:** 3 Lần (Hiragana, rồi Nghĩa, rồi Gõ) • Gõ • Nghĩa → Kanji • Nghe → Kanji.
- **Ôn tập ngắt quãng (SRS):** lịch ôn 1 ngày, 3 ngày, rồi giãn dần; sai thì ôn lại sau 10 phút.
  Nút **Ôn tập** có số từ đến hạn. Ôn xong, quay lại đúng câu của đề đang học.
- **Mục tiêu ngày, chuỗi ngày, cửa sổ Thống kê:** lịch hoạt động 18 tuần, số câu và tỉ lệ đúng theo tuần, tình trạng SRS.
- **Nét viết Kanji** có hoạt ảnh (dữ liệu KanjiVG).
- **Đáp án gây nhiễu thông minh:** chọn từ chung chữ Kanji hoặc cách đọc gần giống.
- **Gõ Romaji tốt hơn:** xử lý ん và っ, chấp nhận Katakana và từ có nhiều cách đọc.
- **Từ điển:** tìm được bằng Romaji, hiện trạng thái ôn của từng từ.
- **Favicon** 漢.

### Sửa lỗi
- Cột Hán Việt bị đọc nhầm thành cột Kanji (bộ N3 hiện "[安定]" thay vì "[AN ĐỊNH]").
- Gõ `de` bị đổi thành "đ" thay vì で.
- Không gõ được ん trước chữ n bằng Romaji (ví dụ `annai`).
- Nạp file Excel từng xoá toàn bộ tiến trình, nay không xoá nữa.
- Bỏ 2 từ trùng trong bộ N3.

### Lưu trữ & đồng bộ
- Tiến trình theo định dạng mới (schema 2). Lần đầu mở, tiến trình bản cũ tự chuyển sang bộ Kanji N3.
  Dữ liệu cũ trong trình duyệt không bị xoá.
- Đồng bộ Firebase gộp theo từng bộ. Dữ liệu tự thu gọn khi gần chạm giới hạn 1 MB của Firestore.
- Gỡ đồng bộ Google Sheets (cách cũ).

### Dọn dẹp
- Hai trang `index.html` và `typing.html` được gộp thành một bộ code chung trong `public/`.
- Thêm `scripts/build-decks.js`, `tests/` và `README.md`. Bỏ `build-deploy.js` và `dist/`.
- Khởi tạo Git. `Vocab/` riêng tư, không vào Git và không lên web.
- File cài Anki đã chuyển ra thư mục Downloads.

### Đã kiểm tra
- `npm test`: 9/9 test đạt.
- Chạy thử trên trình duyệt thật: không có lỗi JavaScript.
- Trên web: file riêng tư (Vocab, _backup, scripts…) trả về 404.

### Còn lại
- [ ] Đăng nhập Google trên web và điện thoại để xác nhận đồng bộ (chấm xanh ☁️).
- [ ] Tải lại (F5) các tab và điện thoại đang mở bản cũ.

### Quay lại bản trước
`_backup/v2-truoc-tai-cau-truc-2026-10-28/` (xem README trong đó), hoặc dùng `git log`.

---

## 1.1 — 28/10/2026 — Bản 2: tự lưu & đồng bộ Firebase
- Tự lưu sau mỗi câu, tiếp tục đúng câu khi mở lại.
- Đăng nhập Google để đồng bộ giữa các thiết bị. Xuất / nhập file sao lưu `.json`.
- Đưa lên Firebase Hosting (gói Spark, miễn phí).
- Bản trước đó: `_backup/v1-truoc-firebase-2026-10-28/`.

---

## 1.0 — trước 28/10/2026 — Bản đầu
- Hai trang `index.html` (trắc nghiệm) và `typing.html` (gõ), bộ Kanji N3. Giao diện 4 theme (Washi, Yozakura, Matcha, Aizome).
- Lưu tiến trình bằng localStorage + webhook Google Sheets.

---

## Lệnh hay dùng
| Lệnh | Việc |
|---|---|
| `npm start` | Chạy thử ở http://localhost:3000 |
| `npm test` | Chạy test |
| `npm run decks` | Tạo lại dữ liệu bộ từ từ `Vocab/` (thêm bớt bộ trong `scripts/build-decks.js`) |
| `! npm run deploy` | Đưa lên web (bạn tự gõ trong ô chat) |
