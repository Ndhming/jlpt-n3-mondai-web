# Nhật ký phiên bản & bàn giao — Luyện Kanji

> File này để **phiên chat sau đọc trước tiên**. Cuối mỗi phiên: cập nhật "Trạng thái hiện tại", thêm phiên bản mới
> lên **đầu** "Nhật ký phiên bản" (giữ nguyên các bản cũ), cập nhật "Việc còn mở".
> Chi tiết đầy đủ từng bản nằm ở `CHANGELOG.md` và `git log`.

## Trạng thái hiện tại
- **Phiên bản đang chạy trên web:** **2.10** (04/11/2026) — https://kanji-quiz-6b8f4.web.app, đã deploy và kiểm tra trang thật.
  Sau deploy kiểm tra thêm: trang chủ có `Cache-Control: no-cache`; `sw.js`, `manifest.webmanifest`, `icons/*.png` trả về 200.
- **Git:** nhánh `main`. Chưa có remote GitHub ("push" với người dùng = commit + deploy Firebase).
- **Test:** `npm test` đạt 15/15 (`tests/cloud-sync.test.js` chạy ~10 giây). Smoke test không lỗi JS.
- **Dữ liệu:** schema 2 (`kanji_progress_v2`, Firestore `users/{uid}`.`data`).

## Cách đặt số phiên bản
- **Số chính** (1.x → 2.x): thay đổi lớn về cấu trúc code hoặc định dạng dữ liệu (schema).
- **Số phụ** (2.3 → 2.4): mỗi lần đưa lên web có tính năng mới hoặc sửa lỗi.
- Mỗi bản ghi kèm commit và thư mục sao lưu của bản **trước** nó (để quay lại).

## Nhật ký phiên bản (mới nhất ở trên)

### 2.11 — 04/11/2026 · Sửa Hán Việt 資源 (chưa deploy)
Sao lưu: bản 2.10 là commit `3d378fe`; file Excel trước khi sửa ở `Vocab/_ban-cu/…(truoc-sua-tu-nguon-2026-11-04).xlsx`
- Người dùng đồng ý sửa 資源 "TƯ NGUỒN" → "TƯ NGUYÊN" trong file 825 từ.
- Lưu ý khi sửa file .xlsx: `ZipFile` của .NET (PowerShell) ghi zip mà thư viện xlsx không đọc được ("Bad compressed size").
  Dùng `XLSX.CFB` (đọc → sửa `xl/sharedStrings.xml` → ghi zip) và xoá mục `Sh33tJ5` mà CFB tự thêm.

### 2.10 — 04/11/2026 · Bộ N2–N3 đổi sang file 825 từ
Commit `ade8526` · Sao lưu bản 2.9: `_backup/v12-truoc-doi-bo-n2n3-825-tu-2026-11-04/`
- Người dùng nhờ sửa bộ N2–N3 bằng file `Vocab/Tổng hợp 808 Từ vựng Kanji N3 - N2 (Đã lọc trùng & Bố trí theo Bài).xlsx`
  (tên ghi 808 nhưng thực tế 825 từ, không trùng). Chỉ đổi `source` trong `scripts/build-decks.js` rồi `npm run decks`.
- 602 từ đầu giống hệt; 116 từ của bản 2.9 bị thay bằng 223 từ mới. File mới ghi 資源 là "TƯ NGUỒN" (bản cũ "TƯ NGUYÊN") — đã báo người dùng.

### 2.9 — 30/10/2026 · Polish giao diện, bộ N2–N3 thêm 118 từ
Commit `fe83bf8` · Sao lưu bản 2.8: `_backup/v11-truoc-polish-giao-dien-gop-n2n3-2026-10-30/`
- Người dùng cài skill **impeccable** (`.claude/skills/impeccable/`, bên thứ ba, chưa commit) và nhờ tối ưu giao diện.
  Không chạy file `impeccable.exe` mà skill tự tải; chỉ đọc hướng dẫn (polish, operate, craft-floor) và tự kiểm tra.
  Người dùng duyệt cả 6 mục: tự cuộn đáp án đúng trên điện thoại, bỏ chữ HOA, tương phản Washi, icon lửa, vị trí thông báo,
  dòng tiêu đề Hôm nay.
- Gộp file `gemini-code-….txt` vào `Vocab/Từ vựng Kanji N3 - N2.xlsx`: +118 từ ở cuối (602 → 720), bỏ 23 từ trùng.

### 2.8 — 30/10/2026 · PWA: cài lên màn hình chính, học khi mất mạng
Commit `8188bf9` · Sao lưu bản 2.7: `_backup/v10-truoc-pwa-2026-10-30/`
- Người dùng hỏi làm app di động (Android hay iOS khó hơn). Đã giải thích iOS khó hơn (cần Mac, 99 USD/năm, duyệt khắt khe);
  người dùng đồng ý làm PWA trước.
- `manifest.webmanifest`, `icons/`, thẻ meta iOS; `sw.js`: app lấy mạng trước (4 giây), CDN dùng bản lưu; tải sẵn 3 bộ từ.
- `firebase.json`: no-cache cho `/` (trước đây trang chủ bị giữ 1 giờ).

### 2.7 — 30/10/2026 · Giọng đọc nữ trên iPhone, tự chọn giọng
Commit `4dec771` · Sao lưu bản 2.6: `_backup/v9-truoc-chon-giong-doc-2026-10-30/`
- Người dùng báo: iPhone đọc giọng nam, web (máy tính) giọng nữ. Nguyên nhân: `ui.js` lấy giọng tiếng Nhật đầu tiên của máy.
- Chọn giọng tự động bằng điểm theo tên (`voiceScore`): ưu tiên nữ + tự nhiên, tránh nam và giọng vui của Apple.
- Menu ⋯ → **Giọng đọc** (`#voiceModal`): danh sách giọng của máy, nghe thử, chọn tay; lưu `prefs.voice` riêng từng máy.

### 2.6 — 30/10/2026 · Theo bộ từ + chế độ vừa học trên thiết bị khác
Sao lưu bản 2.5: `_backup/v8-truoc-theo-bo-tu-gan-nhat-2026-10-30/`
- Mở app / nhận dữ liệu mới → tìm phiên làm **gần nhất** trong mọi bộ / chế độ (`latestSession()`); mới hơn hoạt động cuối
  của máy này (`App.localSavedAt`, `prefs.pickedAt` khi tự chọn bộ / chế độ) thì chuyển sang đúng bộ, chế độ, đề, câu.
- Tiêu chí "gần nhất" chứ không "xa nhất": tiến trình mọi bộ đã gộp đủ, chỉ cần biết đang học dở ở đâu.
- Bộ Excel tự nạp không có trên máy thì bỏ qua. Màn chờ đám mây chờ chuyển bộ xong.

### 2.5 — 30/10/2026 · Màn chờ tải tiến trình đám mây
Sao lưu bản 2.4: `_backup/v7-truoc-cho-tai-dam-may-2026-10-30/`
- Người dùng hỏi: máy tính mất một lúc mới hiện đúng đề đang ôn trên điện thoại (hiện đề cũ trước rồi mới nhảy).
- Đã đăng nhập (khoá `kanji_cloud_signed_in`) → che khung câu hỏi bằng `#cloudWait` tới khi tải xong đám mây (tối đa 8 giây,
  có nút "Học luôn trên máy này"); trong lúc chờ không trả lời được.
- Gửi lên đám mây sau 1 giây (trước là 2 giây).

### 2.4 — 30/10/2026 · Sửa đồng bộ nhiều thiết bị
Commit `88c9d31` · Sao lưu bản 2.3: `_backup/v6-truoc-sua-dong-bo-2026-10-30/`
- Lỗi: đăng nhập trên 3 thiết bị nhưng mỗi máy giữ tiến trình riêng.
- Đẩy lên đám mây bằng **transaction** (đọc server → gộp → ghi), không còn ghi đè mất tiến trình của máy khác.
  Ngoại tuyến thì không ghi; có mạng / mở lại app thì gộp và gửi.
- Máy đang mở tự chuyển sang đề / câu mới hơn của thiết bị khác (`App.localSavedAt`, toast "Tiếp tục từ thiết bị khác").
  Ẩn trang mà chưa làm gì thì không ghi mốc thời gian mới.
- Thêm `tests/cloud-sync.test.js`: 3 thiết bị giả lập dùng chung một Firestore giả.

### 2.3 — 29/10/2026 · Ôn tất cả bộ, Hán Việt từng chữ, cặp hay nhầm
Commit `d18eef9` · Sao lưu bản 2.2: `_backup/v5-truoc-on-tat-ca-han-viet-cap-nham-2026-10-29/`
- **Ôn tất cả bộ** trong một lượt (tải ngầm mọi bộ; mục tiêu ngày bỏ thẻ của từ không còn trong bộ nào).
- **Hán Việt từng chữ**: chip 開 KHAI · 始 THỦY, cửa sổ chữ liệt kê mọi từ có chữ đó.
- **Cặp hay nhầm**: ghi cặp từ chọn nhầm (`deck.confusions`), ưu tiên làm đáp án gây nhiễu, có tab và đề ôn riêng.

### 2.2 — 29/10/2026 · Lộ trình Hôm nay, giao diện điện thoại
Commit `ae5ecda` · Sao lưu bản 2.1: `_backup/v4-truoc-hanh-trinh-hom-nay-2026-10-29/`
- Lộ trình **Hôm nay** (ôn đến hạn → học đề → xong mục tiêu); tự mở lần đầu mỗi ngày trên điện thoại.
- **Tổng kết từ sai** sau mỗi Lần + lượt "Học Lại Từ Sai". Cột bên trên máy tính. 20 vạch tiến độ.
- Điện thoại: thanh điều hướng đáy, khung đúng/sai trượt từ đáy. Tự phát âm, rung. favicon.ico.
- Sửa: quay về đề sau khi ôn thì đề cũ bị chấm đạt hai lần.

### 2.1 — 29/10/2026 · Bộ N2–N3 mới, mục tiêu ngày theo đề
Commit `5b06d25` · Sao lưu bản 2.0: `_backup/v3-truoc-muc-tieu-de-on-2026-10-28/`
- Bộ Kanji N2–N3 đổi nguồn sang `Từ vựng Kanji N3 - N2.xlsx` (445 → 602 từ).
- Mục tiêu hôm nay = số đề đạt 20/20 + ôn hết từ SRS đến hạn (thêm `s`, `v`, `g` vào `daily`, `sets` vào `settings`).

### 2.0 — 28/10/2026 · Tái cấu trúc, SRS, chọn bộ từ
Commit `5a64d6a` · Sao lưu bản 1.1: `_backup/v2-truoc-tai-cau-truc-2026-10-28/`
- Gộp `index.html` + `typing.html` thành một bộ code chung trong `public/`; khởi tạo Git, test Node, `scripts/build-decks.js`.
- Chọn bộ từ (N3, N2–N3, N2 giáo trình chia phần, Excel tự nạp), 4 chế độ học, **SRS**, mục tiêu ngày, chuỗi ngày, Thống kê,
  nét viết Kanji, đáp án gây nhiễu thông minh, gõ Romaji tốt hơn, Từ điển.
- Dữ liệu **schema 2** (tiến trình theo từng bộ), tự chuyển từ bản cũ; gỡ đồng bộ Google Sheets.

### 1.1 — 28/10/2026 · Tự lưu & đồng bộ Firebase
Sao lưu bản 1.0: `_backup/v1-truoc-firebase-2026-10-28/`
- Tự lưu sau mỗi câu, mở lại tiếp tục đúng câu. Đăng nhập Google để đồng bộ (Firestore). Xuất / nhập file `.json`.
- Đưa lên Firebase Hosting (gói Spark, miễn phí).

### 1.0 — trước 28/10/2026 · Bản đầu
- Hai trang `index.html` (trắc nghiệm) và `typing.html` (gõ), bộ Kanji N3. Giao diện 4 theme (Washi, Yozakura, Matcha, Aizome).
- Lưu tiến trình bằng localStorage + webhook Google Sheets.

## Việc còn mở
- [ ] **Người dùng thử PWA trên iPhone** (bản 2.8): Safari → Chia sẻ → Thêm vào Màn hình chính; đăng nhập Google trong app
      đã cài (bộ nhớ tách khỏi Safari, cửa sổ đăng nhập bật lên có thể khác Safari); bật chế độ máy bay rồi mở app.
- [ ] **Người dùng nghe thử giọng trên iPhone** (bản 2.7): menu ⋯ → Giọng đọc. Nếu tên giọng iPhone không có trong danh sách
      `FEMALE_VOICE` / `MALE_VOICE` (`ui.js`) thì bổ sung.
- [ ] **Người dùng thử đồng bộ thật trên 3 thiết bị** (bản 2.6; từ lần mở thứ hai trên mỗi máy sẽ có màn chờ): học vài câu ở máy A, mở máy B → phải hiện
      "Tiếp tục từ thiết bị khác" và số từ đã thuộc giống nhau.
- [ ] Chưa thử trên điện thoại thật: khung đáy khi bàn phím ảo mở, rung Android, cửa sổ chữ / cặp hay nhầm trên màn nhỏ.
- [ ] Lần tải đầu trên trình duyệt trống chậm ở headless (Tailwind CDN, font).

## Ý tưởng còn lại (đã đề xuất, chưa duyệt)
- Mẹo nhớ riêng cho từng từ (đồng bộ). Câu ví dụ (Tatoeba CC BY).
- Dự báo lịch ôn 7 ngày. Đóng băng chuỗi. Xuất từ yếu ra CSV / Anki.
- Nhắc học (thông báo; iPhone cần app đã cài, iOS 16.4+). Bỏ Tailwind CDN (build CSS sẵn). Tải font nhẹ hơn. GitHub repo riêng tư.
- Gói PWA thành app Android (Capacitor / TWA) nếu muốn lên Google Play.
- Sai câu nào câu đó quay lại cuối Lần (thay vì làm lại cả 20 câu).

## Lưu ý quan trọng cho phiên sau
- **Claude không tự deploy được**: nhờ người dùng gõ `! npm run deploy` (dấu `!` phải là ký tự đầu tiên), rồi kiểm tra trang thật.
- **Không bao giờ sửa** các thư mục trong `_backup/`.
- **Quy tắc của người dùng:** chỉ sửa file khi được đồng ý; mô tả lỗi nghi ngờ trước khi sửa.
- **Vocab/ là riêng tư.** Chỉ các bộ trong `DECKS` của `scripts/build-decks.js` được lên web; thêm bộ mới phải hỏi.
- **`public/` được phục vụ nguyên trạng**, kể cả `public/docs/*.md`.
- Đồng bộ: thứ tự phiên dựa trên đồng hồ từng máy (`savedAt`). Mỗi lần gửi = 1 đọc + 1 ghi Firestore (gói Spark đủ dùng).
- Trong `tests/e2e/smoke.js`, cửa sổ Hôm nay tự mở ở lần tải đầu (khung 390px). Test đóng nó trước khi làm bài.
- Người dùng nói tiếng Việt và muốn câu trả lời bằng tiếng Việt.

Quy trình làm việc chi tiết nằm trong skill dự án: `.claude/skills/kanji-quiz-dev/SKILL.md`.
