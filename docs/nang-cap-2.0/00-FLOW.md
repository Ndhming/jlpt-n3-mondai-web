# Nâng cấp 2.0 — Flow người dùng & quyết định thiết kế

> Tài liệu nền cho 6 prompt trong `01-PROMPTS.md`. Claude Code đọc file này trước khi làm bất kỳ prompt nào.
> Viết ngày 23/11/2026, dựa trên code bản 1.4 (web đang chạy) tại `C:\jlpt-n3-mondai-web`.

## 0. Tóm tắt quyết định đã chốt với người dùng

| # | Tính năng | Quyết định |
|---|---|---|
| A | Công cụ | Claude Code trong `C:\jlpt-n3-mondai-web`, làm lần lượt từng prompt, mỗi prompt = 1 phiên bản |
| B1 | Furigana | Mọi chỗ hiện Hán tự + cách đọc phải dùng `<ruby>` (cách đọc nằm **trên** chữ), bỏ dấu ngoặc `ころ(ぶ)`. Test kỹ cả máy tính lẫn điện thoại |
| B2 | Dịch câu đề | AI dịch sẵn toàn bộ 1.272 câu (782 câu Mondai 1–5 + 490 câu tổng hợp), **người dùng duyệt** trước khi lên web. Chỉ hiện bản dịch **sau khi trả lời** |
| C | Khung vẽ Kanji | Kiểu **luyện viết**: vẽ đè lên chữ mẫu mờ, chấm từng nét (thứ tự, hướng, vị trí) dựa trên KanjiVG |
| D | Đăng nhập & cài đặt | Lần đầu mở web: **bắt buộc đăng nhập Google trước**, rồi mới tới các bước thiết lập mục tiêu |
| E | Logic học | "Lộ trình": chặng 20 câu (đề gộp, xáo trộn) → học từ bằng flashcard → chặng tiếp … → hết từ mới thì chơi tổng hợp |
| E8 | Thứ tự từ | Mondai 1 → 5, trong mỗi mondai theo thứ tự đề trong Excel. **Giữ nguyên** chế độ làm đề / thi thử hiện tại |
| F | Mini game | 2 game: **Ghép đôi** (kiểu Duolingo) và **Đua ghép thẻ** (kiểu Quizlet Match) |
| G | Sổ tay riêng | **Để sau**, chưa làm ở đợt này (nhưng thiết kế dữ liệu không chặn đường làm sau) |

## 1. Hiện trạng code liên quan (bản 1.4)

- `public/js/app.js` vẽ mọi trang bằng template string; `ctx.pages`, `navigate(page, param)`, `render()`.
- Furigana: tính sẵn lúc build bằng kuromoji → `public/data/furigana.json` (`{ "câu": [[vị trí, độ dài, cách đọc]] }`),
  hiện bằng `N3Ruby.html()` (`js/lib/ruby.js`). Hàm `ruby(text)` chỉ có furigana khi `text` là **khoá có trong furigana.json**
  (câu hỏi, phương án, ví dụ, từ gần nghĩa). Từ vựng đơn lẻ (`v.kanji`) **không có** trong đó.
- **Lỗi trong ảnh**: `explainHTML()` in `jp(v.kanji,'head') + jp(v.reading)` → ra `転ぶ ころ(ぶ)` nằm ngang hàng.
  Cùng lỗi ở `flashBack()` (flashcard mặt sau), trang Từ điển, danh sách câu sai… (tìm mọi chỗ dùng `v.reading` / `word.reading`).
- Cách đọc trong dữ liệu dùng ngoặc cho okurigana: `転ぶ`/`ころ(ぶ)`, `受け付ける`/`う(け)つ(ける)`, `汚い`/`きたな(い)`.
  ~320/954 từ có ngoặc.
- Câu hỏi: `{ id, prompt, target?, choices[4], answer 1–4, vocab? }` — **không có trường dịch**. Ví dụ có dịch chỉ ở từ vựng Mondai 3, 5.
- Nét viết: `js/strokes.js` tải SVG KanjiVG (jsDelivr, `r20250816`), hộp thoại `#strokeDialog`, hoạt ảnh từng nét. `sw.js` lưu cache CDN.
- Đăng nhập: `js/cloud.js` — Google `signInWithPopup` (bị chặn popup thì redirect), Firestore `users/{uid}`, gộp bằng transaction.
- Tiến trình: progress bundle **schema 1** (`js/lib/progress.js`). `normalize()` **xoá mọi khoá settings không có trong DEFAULT_SETTINGS**
  và mọi trường top-level lạ → thêm dữ liệu mới **phải tăng SCHEMA lên 2 + viết MIGRATIONS[1]** (bản app cũ gặp schema mới sẽ chỉ đọc, không ghi đè).
- Mục tiêu ngày hiện là `settings.goal` = số **lượt** (câu); daily lưu `a, c, v, pc, pm, …` theo thiết bị.
- Test: `npm test` (node --test, 51 test), `npm run e2e` (Edge headless, `tests/e2e/smoke.js`), `tests/e2e/shot-mobile.js` (390×844 @2x).
- Quy tắc dự án (skill `n3-mondai-web-dev`): sao lưu `_backup/` trước thay đổi lớn, không sửa `tai-nguyen/`, không tự deploy,
  cập nhật CHANGELOG + PHIEN_GAN_NHAT cuối phiên, commit không push.

## 2. Flow tổng thể sau nâng cấp

```
Mở web lần đầu
  └─ [Popup bắt buộc] Đăng nhập Google ──(lỗi mạng / Firebase lỗi)──> báo lỗi + "Thử lại"
        │                                   (chỉ khi FIREBASE_CONFIG = null mới cho học không tài khoản)
        ▼
  Thiết lập (wizard 4 bước, có thanh tiến độ, nút Quay lại)
    1. Kỳ thi: tháng 7 / tháng 12 + năm  → hiện "còn N ngày"
    2. Thời gian học mỗi ngày: 10 / 15 / 20 / 30 / 45 phút
    3. Nhịp lộ trình: 1 / 2 / 3 chặng mỗi ngày (gợi ý theo số ngày còn lại tới kỳ thi)
    4. Chọn bạn đồng hành
    → "Ra khơi!" → Trang chủ

Trang chủ (Hải đồ)
  ├─ Thẻ "Hôm nay": vòng tròn phút đã học / mục tiêu phút, chặng hôm nay, thẻ đến hạn ôn
  ├─ Nút lớn "▶ Học tiếp lộ trình"  ← lối vào chính mới
  └─ (giữ nguyên) đảo Mondai, thi thử, Pomodoro, vườn…

Header: avatar tài khoản + ⚙️ Cài đặt ở góc trên (mọi trang). Cài đặt có mục "🎯 Mục tiêu học" ở ĐẦU trang
        (sửa lại được mọi lựa chọn của wizard), sau đó mới tới tài khoản, bạn đồng hành, trải nghiệm…
```

## 3. Lộ trình học (tính năng E) — chi tiết

### 3.1 Chặng
- Nguồn câu: **chỉ đề bài tập của từng Mondai** (`db.mondai[m].sets`, giữ thứ tự đề như Excel). Đề dự đoán (`predict`, tổng hợp) dành cho phần chơi tổng hợp.
- Gộp các câu của Mondai m theo thứ tự đề, cắt thành chặng **20 câu** (M1: 190 câu → 10 chặng; chặng cuối < 10 câu thì gộp vào chặng trước).
- Trong mỗi chặng **xáo trộn thứ tự câu** (xáo một lần lúc bắt đầu chặng, lưu `qids` vào phiên để làm tiếp được).
- Id chặng ổn định: `p-m1-01`, `p-m1-02`… (tính từ dữ liệu, không lưu cấu trúc chặng vào bundle).
- "Từ của chặng" = tập `vocab` (id) của 20 câu đó (bỏ trùng; câu không nối từ vựng thì bỏ qua phần từ).

### 3.2 Vòng học: chơi → từ mới → chơi tiếp → từ mới → … → chơi tổng hợp
```
Chặng k
  ① CHƠI: trả lời lần lượt cả 20 câu (giao diện làm bài hiện tại, có giải thích + dịch câu sau mỗi câu)
  ② TỪ MỚI: flashcard các từ của chặng — từ trả lời SAI xếp trước, có nút "Đã nhớ / Chưa nhớ";
           bấm "Đã nhớ" đưa thẻ vào SRS (rương flashcard) như hiện tại; có thể "Bỏ qua, học sau"
  ③ PASS chặng khi đã trả lời hết 20 câu (không cần điểm tối thiểu) → ghi điểm, mở chặng k+1
  ④ Hết chặng của Mondai m → "CHƠI TỔNG HỢP Mondai m" (xem 3.3) → sang Mondai m+1
Hết Mondai 5 → gợi ý Thi thử (35 câu, 30 phút) như hiện tại
```
- Trang "🧭 Lộ trình": danh sách Mondai 1–5, mỗi mondai là chuỗi nút chặng (đã qua ⭐ điểm / đang học / khoá 🔒).
  Chặng đã qua được làm lại tự do; chặng khoá không bấm được (có tooltip "Hoàn thành chặng trước").
- Làm dở: dùng cơ chế phiên hiện có (`bundle.session`, hộp thoại "Làm tiếp?"), `kind: 'path'`.
- Mỗi ngày: thanh "Hôm nay: x/y chặng · z/T phút". Đủ mục tiêu → chúc mừng (Chiikawa) + thưởng như hiện tại (EXP, berry, cây).

### 3.3 Chơi tổng hợp (sau mỗi Mondai)
Ba vòng nối tiếp, dùng toàn bộ từ đã gặp của Mondai đó:
1. **Ghép đôi** (mini game 1) — 15 cặp.
2. **Trắc nghiệm ABCD** — 10 câu lấy ngẫu nhiên từ đề dự đoán (`predict`) của Mondai đó (nếu thiếu thì lấy thêm từ đề bài tập).
3. **Đua ghép thẻ** (mini game 2) — 6 cặp, tính giờ.
Hoàn thành cả 3 vòng → Mondai được đánh dấu "🏁 Đã chinh phục" trên lộ trình. Mỗi vòng cũng chơi riêng được từ trang Lộ trình.

### 3.5 Bản 2.3 — đổi thứ tự trong chặng (theo yêu cầu người dùng 25/11/2026)
Chặng = ① 📖 học hết từ (lật thẻ hoặc danh sách; từ của câu từng sai lên trước) → ② 🎮 mini game tự chọn (Ghép đôi 10 cặp / Đua ghép 6 cặp, không bắt buộc)
→ ③ 📝 20 câu (làm hết = qua chặng). Màn 3 bước ghi ✓; bước đã xong nhớ theo máy (`n3mondai-local.pathSteps`, không đồng bộ).
Mục 3.2 / 3.4 bên dưới mô tả bản 2.2 (câu hỏi trước, từ mới sau) — không còn đúng.

### 3.4 Thực tế đã làm (bản 2.2) — khác thiết kế ở trên
- Sau 20 câu vẫn có **màn kết quả** (điểm, câu sai) rồi mới tới "📖 Học từ của chặng" → màn chuyển tiếp "Chơi tiếp chặng k+1!".
- Khoá: chặng đầu Mondai m+1 mở khi **xong hết chặng** Mondai m (không bắt buộc chinh phục); nút "Học tiếp" vẫn đưa tới chơi tổng hợp trước.
- Vòng tổng hợp chơi ở trang Kanji (dùng lại game) nhưng **không ghi kỷ lục** game thường (số cặp khác). Chinh phục: +50 EXP, +50 berry.
- Thưởng chặng: berry = sao × 20 (+30 lần đầu xong); cây +10 lần đầu. "Đã nhớ" ở màn từ mới = ôn SRS đúng (+3 EXP).
- Thanh menu còn 6 mục ở **mọi cỡ màn**: Hải đồ · Lộ trình · Luyện tập · Flashcard · Kanji · ☰ Thêm (Từ điển, Pomodoro & Vườn, Nhật ký, Cài đặt) —
  8 mục không vừa header kể cả màn rộng.

## 4. Hai mini game (tính năng F)

Loại cặp theo Mondai (dùng chung cho cả 2 game):
| Mondai | Trái | Phải |
|---|---|---|
| 1 Cách đọc | Hán tự (`kanji`) | cách đọc (bỏ ngoặc) |
| 2 Cách viết | cách đọc | Hán tự |
| 3, 5 | Hán tự | nghĩa tiếng Việt (`meaning`, rút gọn tối đa ~24 ký tự) |
| 4 Gần nghĩa | từ | từ gần nghĩa (`synonym.word`); thiếu thì dùng nghĩa Việt |
Không xếp cùng lúc hai thẻ có nội dung giống nhau (vd hai từ cùng cách đọc ở M1/M2).

### Game 1 — Ghép đôi (kiểu Duolingo)
- 2 cột, mỗi cột 5 thẻ (xáo riêng). Chạm 1 thẻ trái rồi 1 thẻ phải (hoặc ngược lại).
- Đúng: hai thẻ sáng xanh rồi mờ đi, cặp mới trượt vào đúng chỗ trống cho tới hết số cặp. Sai: rung + đỏ 0,4s, mất 1 ❤️ (3 tim, hết tim vẫn chơi tiếp nhưng không nhận thưởng sao).
- Phát âm từ Nhật khi chạm (theo cài đặt âm thanh). Không giới hạn thời gian. Cuối game: số lỗi, từ hay sai → nút "Ôn bằng flashcard".
- Bàn phím: Tab/mũi tên + Enter chọn thẻ; thẻ là `<button>` có `aria-pressed`.

### Game 2 — Đua ghép thẻ (kiểu Quizlet Match)
- Lưới 12 thẻ (6 cặp) xáo lẫn, đồng hồ chạy từ 0,0s. Chạm 2 thẻ thuộc một cặp → biến mất. Sai → **+1 giây phạt**, rung đỏ.
- Hết thẻ → thời gian cuối, so với kỷ lục cá nhân của Mondai đó (lưu bundle), "Kỷ lục mới!" + berry thưởng. Nút "Chơi lại" (xáo từ mới).
- Điện thoại: lưới 3×4, thẻ cao ≥ 64px, chữ tự co nhỏ khi dài; máy tính: 4×3.

## 5. Khung vẽ Kanji (tính năng C)

- Lối vào: hộp thoại Nét viết có 2 tab **"👀 Xem nét"** (hiện có) và **"✍️ Tự viết"** (mới); thêm nút ✍️ ở mặt sau flashcard và ở kết quả Từ điển.
- Từ nhiều Kanji: luyện từng chữ, có "Chữ 1/2" và nút chuyển chữ.
- Màn Tự viết: ô vuông có lưới chữ 田 mờ; 3 mức gợi ý: **Mẫu mờ** (hiện cả chữ mờ) / **Gợi ý nét** (chỉ chớp nét tiếp theo khi sai) / **Không gợi ý**.
- Chấm từng nét ngay khi nhấc tay: so với nét KanjiVG tiếp theo theo vị trí điểm đầu, điểm cuối, hướng, độ dài và khoảng cách trung bình
  (lấy mẫu lại cả hai đường thành 32 điểm trong hệ toạ độ 109×109).
  - Đúng → nét của người dùng "hút" về nét chuẩn (vẽ lại bằng đường KanjiVG màu mực), số thứ tự nét hiện lên.
  - Sai → nét đỏ mờ dần, đếm lỗi; sai 3 lần liên tiếp cùng một nét → tự chớp nét đúng (hoạt ảnh).
- Nút: ↶ Hoàn tác nét, 🗑 Viết lại, ▶ Xem mẫu. Xong chữ: "Tuyệt! x lỗi" + sao (0 lỗi = 3★) + nút "Viết lại / Chữ tiếp".
- Kỹ thuật: Pointer Events (chuột, ngón tay, bút), `touch-action:none` trên khung vẽ để không cuộn trang, canvas theo `devicePixelRatio`,
  khung co theo màn hình (tối đa 320px điện thoại, 360px máy tính). Hàm so khớp nét là logic thuần trong `js/lib/stroke-match.js` có test.

## 6. Dịch câu đề (tính năng B2)

- Nguồn: Claude dịch hàng loạt vào file **`scripts/dich-cau-de.json`** (không sửa Excel trong `tai-nguyen/`):
  `{ "<id câu>": { "vi": "…", "duyet": false, "ghiChu": "" } }`.
- Nội dung dịch theo dạng:
  - Mondai 1, 2, 4: dịch cả câu `prompt` (M4: thêm "≒ …" nếu cần cho rõ).
  - Mondai 3: dịch câu **đã điền đáp án đúng** vào chỗ trống.
  - Mondai 5: dịch **câu đúng** (phương án đúng). Các câu sai không dịch.
  - Văn phong: tiếng Việt tự nhiên, ngắn gọn, đúng nghĩa từ được hỏi (dùng `meaning` của từ vựng đã nối làm chuẩn).
- Duyệt: script `npm run dich:xuat` tạo `tai-nguyen/duyet-dich.xlsx` (riêng tư) gồm: id, Mondai, câu Nhật, đáp án, bản dịch, cột "Duyệt (x)", cột "Sửa thành".
  Người dùng sửa trong Excel → `npm run dich:nhap` đọc lại vào `dich-cau-de.json`.
- Build: `build-data.js` chỉ gắn `q.vi` cho câu đã **duyệt** (`duyet: true`). In ra thống kê "đã duyệt x/1.272".
- Hiển thị: dưới câu hỏi, **chỉ sau khi trả lời**: dòng "🇻🇳 …" chữ nhỏ màu muted; ở trang Kết quả / Câu sai cần ôn hiện luôn.
  Nút ẩn/hiện bản dịch trong Cài đặt (mặc định hiện).

## 7. Dữ liệu tiến trình mới (schema 2)

Thêm vào bundle (qua `MIGRATIONS[1]`, giữ nguyên dữ liệu cũ; gộp được giữa thiết bị theo đúng nguyên tắc hiện tại):
```
settings += { examMonth: 0|7|12, examYear: 0, dailyMin: 15, pathPerDay: 1, showVi: true, writeHint: 'ghost' }
profile   = { onboarded: [true|false, t] }                 // bản mới nhất thắng
path      = { [chặngId]: { best: %, done: t lần đầu xong, runs: số lần } }   // gộp: max từng trường
review    = { [mondai]: { match: t xong, abcd: t xong, race: t xong } }       // gộp: max
games     = { race: { [mondai]: { bestMs } } , match: { [mondai]: { bestErr } } } // gộp: min
writing   = { [kanji]: { n: lần viết, best: sao } }        // gộp: max
daily[ngày][dev] += { sec: giây học thực (đang ở trang làm bài/flashcard/game/viết, có tương tác trong 60s), path: chặng xong }
```
- `goal` (lượt) giữ lại để tương thích nhưng giao diện chuyển sang **phút/ngày** (`dailyMin`).
- Thời gian học: đếm khi tab đang hiển thị và có thao tác trong 60 giây gần nhất, chỉ ở các trang học.

## 8. Thứ tự triển khai (mỗi bước = 1 phiên bản, deploy xong mới làm bước sau)

| Bản | Prompt | Nội dung | Ghi chú |
|---|---|---|---|
| 1.5 | P1 | Sửa furigana `<ruby>` mọi nơi + test máy tính/điện thoại | nhỏ, làm ngay |
| 1.6 | P2 | Dịch câu đề: dịch hàng loạt → người dùng duyệt → hiển thị | chờ người dùng duyệt xong mới deploy phần dữ liệu |
| 1.7 | P3 | Khung tự viết Kanji | độc lập |
| 2.0 | P4 | Đăng nhập bắt buộc + wizard + Cài đặt mục tiêu + schema 2 | đổi cấu trúc dữ liệu → số chính +1 |
| 2.1 | P5 | 2 mini game | |
| 2.2 | P6 | Lộ trình học + chơi tổng hợp | cần P4, P5 |

## 9. Tiêu chí kiểm thử chung (mọi prompt)

- `npm test` đạt hết (+ test mới cho mọi logic thuần).
- `npm run e2e` đạt hết, bổ sung kiểm tra cho tính năng mới.
- Chụp ảnh ở **2 cỡ**: điện thoại 390×844 @2x và máy tính 1366×768, **cả theme sáng và tối**; xem ảnh, không chữ tràn, không cuộn ngang,
  vùng chạm ≥ 44px, chữ Nhật dùng Klee One.
- Bàn phím dùng được, có `aria-label` tiếng Việt, tôn trọng `prefers-reduced-motion`.
- PWA: file mới thêm vào `APP_SHELL` trong `sw.js` và tăng `VERSION`; `tests/pwa.test.js` đạt.
- Không lỗi JS trong console; mất mạng vẫn dùng được các phần không cần mạng.
