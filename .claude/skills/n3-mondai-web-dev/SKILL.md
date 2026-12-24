---
name: n3-mondai-web-dev
description: Quy trình làm web luyện JLPT N3 文字語彙 Mondai 1–5 (C:\jlpt-n3-mondai-web). Dùng khi bắt đầu/kết thúc phiên, sửa giao diện, thêm tính năng, chuyển dữ liệu Excel sang web, kiểm tra hoặc deploy.
---

# Làm việc trên web JLPT N3 Mondai

Kế thừa quy trình đã chạy tốt ở app Luyện Kanji (xem `tham-khao/kanji-quiz/skill-kanji-quiz-dev/SKILL.md`).
Người dùng nói tiếng Việt và muốn câu trả lời bằng tiếng Việt.

## Đầu phiên
1. Đọc `CLAUDE.md`, rồi `PHIEN_GAN_NHAT.md` (nếu có) để biết phiên bản, việc còn mở.
2. `git status`, `git log --oneline -5`.
3. Cần chi tiết kỹ thuật cũ (Firebase, PWA, SRS, test e2e) → xem `tham-khao/kanji-quiz/`.

## Quy tắc bắt buộc (mang từ project cũ)
- **Đồng bộ hàng loạt khi sửa đổi (người dùng quyết định 10/12/2026):** Khi thay đổi icon, nhãn, thành phần giao diện hoặc quy ước dùng chung, **bắt buộc quét toàn bộ dự án** (`public/index.html`, `public/js/**/*.js`, `public/css/*.css`, `public/sw.js`) và cập nhật đồng bộ ở **tất cả các màn hình liên quan** (Trang chủ, Làm bài, Kết quả, Hộp thoại làm tiếp, Lộ trình, Luyện tập, Kanji, Flashcard, Pomodoro, Nhật ký, Cài đặt), tránh sửa sót.
- **Chỉ sửa file khi người dùng đồng ý.** Thấy lỗi nghi ngờ thì mô tả trước, chờ đồng ý rồi mới sửa.
- **Nhiều chat / AI cùng làm (Claude, Gemini…)**: mỗi chat sửa phần nào thì ghi lại trong `PHIEN_GAN_NHAT.md`
  (mục phiên bản đang làm hoặc "Đang sửa dở"): tên chat (vd "Claude Opus 5.5", "Gemini 4 Neon"), ngày, file / phần đã sửa, trạng thái
  (đang làm / xong / đã commit). Đầu phiên thấy `git status` có thay đổi lạ trong `public/` → **không tự bỏ**; xem bảng "Đang sửa dở".
- **Claude commit hộ tất cả** (người dùng quyết định 25/11/2026): việc của chat khác (Gemini…) do **Claude commit**, kể cả khi đã lên web.
  - Phần chat khác đã báo **xong** trong `PHIEN_GAN_NHAT.md` → Claude chạy `npm test` (+ e2e nếu đụng `public/`), rồi commit **riêng**,
    tiêu đề ghi rõ tên chat, vd `2.1.1 (Gemini 4 Neon): …`, thân commit liệt kê file; đổi trạng thái dòng đó thành "đã commit (Claude commit hộ)".
  - Phần đang **đang làm** / không có dòng nào trong bảng → hỏi người dùng trước khi commit.
  - Việc của Claude vẫn commit riêng (`git add <file>` cụ thể, không `git add -A`), để mỗi commit chỉ chứa việc của một chat.
  - Test lỗi sau khi gộp → báo người dùng, không tự sửa việc của chat khác.
- **Sao lưu trước thay đổi lớn**: commit bản đang chạy tốt trước khi sửa; bản cũ lấy từ lịch sử git, không tạo thư mục `_backup` nữa.
- **`tai-nguyen/` riêng tư**: không vào Git (đã gitignore), không lên web. Chỉ dữ liệu đã chọn được build sang `public/data/`.
- **Mọi thứ trong `public/` đều công khai.** Không để ghi chú riêng / file nháp ở đây.
- Hosting miễn phí (Firebase Spark nếu dùng Firebase) — **không nâng gói trả phí**.
- **Claude không tự deploy**: nhờ người dùng gõ `! npm run deploy`, sau đó kiểm tra trang thật.
- **Deploy web thì push GitHub luôn (người dùng quyết định 22/12/2026):** khi người dùng bảo deploy / đẩy web thì trong cùng lần đó
  commit phần của bản đang deploy và push `main` lên GitHub (`origin`, Ndhming/jlpt-n3-mondai-web), gồm cả commit nhật ký deploy; không hỏi lại.
  Vẫn không force push; vẫn không tự deploy, commit hay push khi người dùng chưa bảo deploy hoặc push.
- Firebase CLI login chạy trong cửa sổ PowerShell riêng:
  `Start-Process powershell -ArgumentList '-NoExit','-Command','npx firebase-tools@13 login'`.
- Sửa file .xlsx: không dùng `ZipFile` của .NET (thư viện xlsx đọc lỗi "Bad compressed size"); dùng `XLSX.CFB`.

## Test trước, code sau (bắt buộc — người dùng quyết định 09/12/2026)
Mọi tính năng mới và mọi lần sửa lỗi đều làm theo thứ tự:
1. **Viết test trước**, mô tả hành vi mong muốn:
   - Logic thuần (`public/js/lib/*.js`, `scripts/`) → `tests/<tên>.test.js` (chạy bằng `node --test`).
   - Giao diện / luồng bấm → `tests/e2e/<tên>.js` (Edge headless, mẫu: các file e2e sẵn có) và thêm vào script `e2e` trong `package.json`.
   - Sửa lỗi → viết test tái hiện đúng lỗi đó trước.
2. **Chạy test, thấy nó đỏ** (fail) và fail **đúng lý do** — không phải do lỗi cú pháp, sai đường dẫn, thiếu dữ liệu.
   Test xanh ngay từ đầu nghĩa là test chưa kiểm được gì → viết lại.
3. **Viết code** vừa đủ để test qua.
4. **Chạy lại test đó → xanh**, rồi chạy toàn bộ `npm test` (+ `npm run e2e` nếu đụng `public/`) để chắc không vỡ chỗ khác.
5. Test vẫn đỏ → **sửa code, không sửa test cho khớp**. Chỉ sửa test khi chính test hiểu sai yêu cầu, và phải nói rõ lý do với người dùng.
- Ngoại lệ duy nhất: thay đổi không có hành vi kiểm được bằng code (chỉ đổi chữ, màu, khoảng cách CSS) → ghi rõ
  "không có test vì …" và kiểm bằng ảnh chụp / trạng thái DOM.
- Khi báo xong: liệt kê test đã thêm, kết quả **đỏ** lúc đầu và **xanh** lúc sau.

## Quy ước code (khuyến nghị, giống app cũ)
- Web tĩnh HTML + JS thuần, không cần build; logic thuần để ở `public/js/lib/*.js` dạng UMD, có test Node (`node --test`).
- Dữ liệu Excel → JSON bằng script `scripts/` (mẫu: `tham-khao/kanji-quiz/code-mau/build-decks.js`, đọc bằng gói `xlsx@0.18.5`).
- Dữ liệu từ Excel phải `escapeHtml` trước khi chèn vào HTML. Nút trong danh sách dùng `data-*` thay vì onclick nội suy chuỗi.
- Màu dùng biến theme CSS (mẫu: `code-mau/app.css`, `code-mau/tailwind-config.js`); kiểm tra cả theme sáng lẫn tối.
- PWA (nếu làm): danh sách tải sẵn trong `sw.js` phải khớp file / CDN đang dùng (mẫu: `code-mau/sw.js`).
- Giao diện: dùng skill `impeccable` / `ui-ux-pro-max`; tham chiếu phong cách từ `tai-nguyen/mau-html/chiikawa-hai-trinh-n3-v3.html`.

## Chủ đề & Định hướng thẩm mỹ bắt buộc: Chiikawa × One Piece
Mọi lần **viết prompt gen ảnh (nhân vật, Boss, NPC, VFX, bối cảnh), thiết kế giao diện hoặc làm theme** cho dự án này **bắt buộc kết hợp đủ 2 yếu tố**:
1. **Chất Chiikawa (phong cách truyện tranh Nagano):**
   - Nhân vật là **thú bông nhỏ tròn mũm mĩm** (tỷ lệ ~1.5 đầu kiểu mascot, có **đôi tai tròn nhỏ Chiikawa**, tay chân ngắn mũm mĩm, **mắt tròn đen nhánh lấp lánh**, **miệng kiểu `ω` / `:3`**, **má hồng gạch chéo màu đào**) đang hóa trang/cosplay thành nhân vật One Piece — tránh gen ra chibi người bình thường.
   - Chất liệu vẽ tay: **nét viền mực nâu đậm mềm mại**, **tô màu nước / chì màu pastel ấm**, điểm nhấn ngôi sao nhỏ lấp lánh kiểu sách tranh Nhật.
2. **Bản sắc One Piece:**
   - Giữ đúng trang phục, đạo cụ, biểu tượng, hải trình các đảo, tàu Sunny, Berry, trái ác quỷ và đúng mốc cốt truyện (ví dụ: Luffy Stage 1 trước Timeskip dùng *Gomu Gomu no Pistol* bình thường, chưa có Haki).
3. **Theme & Thiết kế UI:**
   - Giữ tinh thần ấm áp, dễ thương, gần gũi (nền giấy kem chấm bi, viền nâu ấm, thẻ bo tròn nổi nhẹ) đồng bộ giữa **Theme Sáng và Theme Tối**.

## Chủ đề & Định hướng thẩm mỹ bắt buộc: Chiikawa × One Piece
Mọi lần **viết prompt gen ảnh (nhân vật, Boss, NPC, VFX, bối cảnh), thiết kế giao diện hoặc làm theme** cho dự án này **bắt buộc kết hợp đủ 2 yếu tố**:
1. **Chất Chiikawa (phong cách truyện tranh Nagano):**
   - Nhân vật là **thú bông nhỏ tròn mũm mĩm** (tỷ lệ ~1.5 đầu kiểu mascot, có **đôi tai tròn nhỏ Chiikawa**, tay chân ngắn mũm mĩm, **mắt tròn đen nhánh lấp lánh**, **miệng kiểu `ω` / `:3`**, **má hồng gạch chéo màu đào**) đang hóa trang/cosplay thành nhân vật One Piece — tránh gen ra chibi người bình thường.
   - Chất liệu vẽ tay: **nét viền mực nâu đậm mềm mại**, **tô màu nước / chì màu pastel ấm**, điểm nhấn ngôi sao nhỏ lấp lánh kiểu sách tranh Nhật.
2. **Bản sắc One Piece:**
   - Giữ đúng trang phục, đạo cụ, biểu tượng, hải trình các đảo, tàu Sunny, Berry, trái ác quỷ và đúng mốc cốt truyện (ví dụ: Luffy Stage 1 trước Timeskip dùng *Gomu Gomu no Pistol* bình thường, chưa có Haki).
3. **Theme & Thiết kế UI:**
   - Giữ tinh thần ấm áp, dễ thương, gần gũi (nền giấy kem chấm bi, viền nâu ấm, thẻ bo tròn nổi nhẹ) đồng bộ giữa **Theme Sáng và Theme Tối**.

## Kiểm tra trước khi báo xong
0. Đã làm đúng thứ tự "Test trước, code sau" ở trên (có test mới, đã thấy đỏ rồi mới xanh).
1. `npm test` đạt hết.
2. Nếu có thêm/sửa tính năng người dùng: đã cập nhật đồng bộ công cụ test trong **Admin Sandbox** (xem mục bên dưới).
3. Chạy server nền (`npx serve public -l 3123`), chạy smoke test trên Edge headless (mẫu: `code-mau/e2e/smoke.js`):
   không lỗi JS; xem vài ảnh chụp. Ảnh headless có thể chụp lúc hiệu ứng chưa xong → kiểm tra bằng trạng thái DOM.
4. Sau deploy: `curl` trang và `public/data/*.json` (200); file riêng tư (`tai-nguyen/…`, `package.json`, `scripts/…`) phải 404.
5. Tắt server nền: `Get-NetTCPConnection -LocalPort 3123 -State Listen` rồi `Stop-Process`.

## Quy tắc song hành User & Admin Sandbox (bắt buộc — người dùng quyết định 18/12/2026)
**Ra mắt ở Admin trước (bắt buộc — người dùng quyết định 24/12/2026):** tất cả tính năng mới đẩy lên phải chỉ hiện ở Admin để test trước.
- User thường không thấy gì: không mục, nút, popup mời hay thông báo. Bọc mọi lối vào bằng `Store.canPreview()` (đúng khi đang ở Admin Sandbox, hoặc máy đã từng mở Admin bằng mật khẩu → test được với dữ liệu thật ở chế độ thường; mở `?admin=0` để xem lại như user thường).
- Gắn nhãn "🧪 Đang thử · chỉ Admin thấy". Có e2e chứng minh user thường không thấy.
- Chỉ mở cho mọi người khi người dùng nói rõ. Đang ở giai đoạn này: Widget iPhone, Nhắc học (Web Push).
- Sửa lỗi hoặc chỉnh tính năng đã mở cho mọi người thì không cần bọc.

**Luật "đã học" (24/12/2026):** một ngày chỉ tính là đã học khi xong 1 bài Lộ trình, 1 bài test đủ câu, 1 phiên Boss hoặc 1 Pomodoro. Màn mới có mốc hoàn thành thì gọi `App.markStudyDone()`; chuỗi ngày, nhắc học, BXH và widget đều đọc từ `P.activeDays`. Trả lời / lật thẻ trên widget không tính.

Mọi tính năng mới hoặc nâng cấp tính năng hiện có đều phải thiết kế và triển khai **song song cho cả User lẫn Admin Sandbox**:
1. **Khi hỏi / làm rõ yêu cầu (`/grill-me`, lên kế hoạch, thiết kế):**
   - Bắt buộc hỏi rõ cả 2 góc nhìn:
     - **User trải nghiệm như thế nào?** (luồng học thật, điều kiện mở khóa, giới hạn ngày/giờ, chống lạm phát).
     - **Admin trải nghiệm & test như thế nào?** (cần nút bấm xem nhanh luồng nào, bỏ qua giới hạn nào, cần fill dữ liệu ảo hay preset gì để kiểm tra đủ mọi trạng thái).
2. **Khi code tính năng:**
   - Bắt buộc cập nhật thêm phần điều khiển tương ứng trong **Admin Sandbox** (`public/js/lib/admin.js`, `public/js/components/admin.js`, và thanh Mini-Hack nếu nằm trong màn làm bài/đấu Boss) để test full mọi trạng thái & luồng của tính năng đó (khóa / vừa mở / đang chơi / hoàn thành / thắng / thưởng / tiến hóa…).
   - Cập nhật **Preset** (nhất là Preset mặc định *"Đầy đủ để test"* và *"Hải Tặc Vương Max"*) và bộ **Fill data ảo** nếu tính năng có bảng biểu, lịch sử hoặc danh sách cần dữ liệu.
   - Luôn giữ nguyên tắc an toàn: Admin Sandbox chạy tách biệt trên `n3mondai-admin-sandbox` và **chặn ghi Firestore thật**.
3. **Lối vào Admin Sandbox (Super Saiyan):**
   - PC / Web thật: `Ctrl+Shift+Alt+A` → pop-up *"Nhập password để biến thành Super Saiyan"* (pass lưu dạng mã băm trong `lib/admin.js`, không để chữ trần trong code).
   - Mobile: bấm 5 lần vào *"Phiên bản dữ liệu"* trong Cài đặt.
   - Localhost: hỗ trợ mở nhanh bằng `?admin=1`.

## Cuối phiên
1. Ghi `CHANGELOG.md` (mục mới lên đầu, có số phiên bản và ngày).
2. Cập nhật `PHIEN_GAN_NHAT.md` (không xoá bản cũ): phiên bản mới lên đầu, trạng thái, việc còn mở, lưu ý.
   Số phụ +1 mỗi lần lên web; số chính +1 khi đổi cấu trúc / định dạng dữ liệu.
3. Commit (kèm dòng Co-Authored-By). Không push khi người dùng chưa bảo push hoặc deploy (deploy thì push luôn, xem "Quy tắc bắt buộc").
4. Có thay đổi trong `public/` → nhắc người dùng `! npm run deploy`.
