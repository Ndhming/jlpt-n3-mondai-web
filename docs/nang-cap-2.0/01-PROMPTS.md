# Nâng cấp 2.0 — Prompt cho Claude Code

Cách dùng:
1. Mở Claude Code trong `C:\jlpt-n3-mondai-web`. Hai file `00-FLOW.md` và `01-PROMPTS.md` nằm ở `docs/nang-cap-2.0/`.
2. Mỗi lần **một prompt**, theo thứ tự P1 → P6. Mỗi prompt mở một phiên chat mới (hoặc `/clear`) để ngữ cảnh gọn.
3. Claude sẽ trình bày kế hoạch trước (theo quy tắc dự án "chỉ sửa khi được đồng ý") → bạn trả lời "ok" → Claude làm, test, rồi nhờ bạn `! npm run deploy`.
4. Deploy xong và thử trên điện thoại thật rồi mới sang prompt tiếp theo.

Mỗi prompt đã kèm phần bối cảnh chung, chỉ cần copy nguyên khối.

---

## P1 — Sửa furigana nằm trên chữ (bản 1.5)

```text
Đọc CLAUDE.md, PHIEN_GAN_NHAT.md, skill n3-mondai-web-dev, rồi đọc docs/nang-cap-2.0/00-FLOW.md (mục 0, 1, 9).
Nhiệm vụ: bản 1.5 — sửa lỗi furigana hiện bên cạnh chữ thay vì nằm trên.

Lỗi người dùng báo (ảnh chụp điện thoại, Mondai 1, câu 先頭のランナーが転んでびりになった。):
- Phần giải thích sau khi trả lời hiện "転ぶ ころ(ぶ) · CHUYỂN": cách đọc nằm ngang hàng, còn dấu ngoặc.
  Nguyên nhân: explainHTML() trong public/js/app.js in jp(v.kanji,'head') + jp(v.reading).
- Dòng "Đáp án đúng: ③ ころんで" ở Mondai 1 chỉ hiện kana; muốn hiện "③ 転んで" với ころ nằm trên 転 (tức là từ được hỏi có furigana = đáp án).

Yêu cầu:
1. Viết hàm thuần readingRuby(kanji, reading) trong public/js/lib/ruby.js (UMD, có test trong tests/):
   dùng cấu trúc ngoặc của cách đọc để căn chữ: 転ぶ + ころ(ぶ) → <ruby>転<rt>ころ</rt></ruby>ぶ;
   受け付ける + う(け)つ(ける) → 受[う]け付[つ]ける; 汚い + きたな(い); từ toàn kana → không ruby;
   từ có ～/〜, cách đọc không có ngoặc (位置/いち → cả cụm một ruby), dữ liệu lệch không căn được → một ruby cho cả từ, bỏ ngoặc.
   Luôn thoát HTML. Test tối thiểu 12 trường hợp lấy từ dữ liệu thật (quét public/data/mondai*.json, in ra các từ không căn được để tôi xem).
2. Thay MỌI chỗ hiện Hán tự + cách đọc riêng rẽ bằng readingRuby: explainHTML, flashBack (mặt sau flashcard), Từ điển, danh sách câu sai,
   Nhật ký / cặp dễ nhầm nếu có, từ gần nghĩa (synonym.reading) Mondai 4. Dùng grep "reading" để không sót. Không còn dấu ngoặc hiện ra ở đâu.
3. "Đáp án đúng" Mondai 1: hiện q.target có furigana = phương án đúng (lấy đoạn furigana của câu hỏi trong furigana.json nếu có;
   nếu không thì căn bằng phần okurigana chung giữa target và đáp án, vd 転んで/ころんで → 転[ころ]んで). Mondai 2 giữ như hiện tại
   (phương án đúng đã có furigana sau khi trả lời).
4. CSS: ruby của tiêu đề từ (class head) cỡ furigana ~0.45em, sát chữ, không đẩy dòng giãn quá; giữ chỉnh riêng ≤600px của bản 1.4.
   Bật/tắt furigana (nút ふ, phím R, Cài đặt) phải áp dụng cả cho chỗ mới — riêng tiêu đề từ trong phần giải thích LUÔN có furigana.
5. Test kỹ cả máy tính và điện thoại:
   - npm test đạt hết; thêm kiểm tra e2e: sau khi trả lời câu m1-de01-q1, .feedback có <ruby> và không chứa "(" trong phần cách đọc.
   - Chụp bằng tests/e2e/shot-mobile.js (390×844 @2x) VÀ một ảnh máy tính 1366×768 (thêm tham số kích thước cho script nếu cần),
     mỗi cỡ cả theme sáng và tối, cho các đề m1-de01, m2-de01, m3-de01, m4-de01, m5-de01 sau khi trả lời câu 1, và mặt sau flashcard.
     Tự xem ảnh: furigana nằm trên, căn giữa, không chồng lên dòng trên, không bị cắt. Gửi tôi 4 ảnh tiêu biểu.
Cuối phiên: CHANGELOG, PHIEN_GAN_NHAT (bản 1.5), tăng VERSION sw.js nếu đổi file app shell, commit, nhắc tôi `! npm run deploy`.
```

---

## P2 — Dịch tiếng Việt câu đề (bản 1.6)

```text
Đọc CLAUDE.md, PHIEN_GAN_NHAT.md, skill n3-mondai-web-dev, rồi docs/nang-cap-2.0/00-FLOW.md (mục 1, 6, 9).
Nhiệm vụ: bản 1.6 — thêm bản dịch tiếng Việt cho câu đề. Tôi sẽ DUYỆT bản dịch trước khi lên web.

Phần A — công cụ dữ liệu (làm trước, cho tôi xem kế hoạch):
1. File nguồn scripts/dich-cau-de.json: { "<id câu>": { "vi": "", "duyet": false, "ghiChu": "" } } cho cả 1.272 câu
   (782 câu Mondai 1–5 + 490 câu tổng hợp; bỏ các câu đã loại trong dinh-chinh.js). Không sửa file trong tai-nguyen/.
2. Bạn (Claude) tự dịch hàng loạt, mỗi lượt 40–50 câu theo từng Mondai, ghi thẳng vào JSON, chạy được tiếp nếu bị ngắt:
   - Mondai 1, 2, 4: dịch cả câu. Mondai 3: dịch câu đã điền đáp án đúng vào （　）. Mondai 5: chỉ dịch câu đúng.
   - Từ được hỏi phải dịch khớp nghĩa `meaning` của từ vựng đã nối (nếu có). Tiếng Việt tự nhiên, ngắn gọn, không thêm giải thích.
   - Câu nào không chắc (thành ngữ, nghĩa kép, nghi đề sai) → ghi lý do vào ghiChu, KHÔNG tự sửa đề.
3. Script `npm run dich:xuat` → tai-nguyen/duyet-dich.xlsx (riêng tư; dùng xlsx@0.18.5, đọc/ghi bằng XLSX.CFB như quy tắc dự án):
   cột id | Mondai | Đề | Câu tiếng Nhật (đã điền đáp án với M3) | Đáp án đúng | Bản dịch | Ghi chú của Claude | Duyệt (x) | Sửa thành.
   Mỗi Mondai một sheet, bật lọc, cố định dòng tiêu đề, cột rộng vừa đọc.
   Script `npm run dich:nhap` đọc lại: "Sửa thành" có chữ → thay vi + duyet=true; "Duyệt" = x → duyet=true. In thống kê từng Mondai.
4. build-data.js: gắn q.vi CHỈ cho câu duyet=true; in "Dịch đã duyệt: x/1.272". Có test cho xuat/nhap (file tạm) và cho build.
5. Xong phần A: dừng lại, gửi tôi đường dẫn file Excel và thống kê, chờ tôi duyệt (có thể mất vài ngày, tôi có thể duyệt từng Mondai).

Phần B — hiển thị (làm được song song, dữ liệu duyệt đến đâu hiện đến đó):
6. Trang làm bài: SAU khi trả lời, dưới câu hỏi hiện dòng "🇻🇳 <bản dịch>" (chữ nhỏ, màu muted, có lang="vi").
   Trước khi trả lời tuyệt đối không hiện (kể cả trong aria / announce). Thi thử: chỉ hiện ở trang Kết quả.
7. Trang Kết quả, "Câu sai cần ôn", "Câu đã đánh dấu": hiện bản dịch dưới mỗi câu.
8. Cài đặt: "Hiện bản dịch câu đề" (mặc định bật). Giai đoạn này lưu localStorage riêng của máy (n3mondai-local) — bản 2.0 sẽ chuyển vào settings.
9. Test: npm test, e2e (trước khi trả lời không có dịch, sau khi trả lời có), chụp điện thoại 390×844 và máy tính 1366×768, sáng/tối,
   với câu dài nhất Mondai 3 và Mondai 5 để chắc không tràn.
Cuối phiên như quy trình (CHANGELOG, PHIEN_GAN_NHAT, sw VERSION, commit, nhắc deploy).
```

---

## P3 — Khung tự viết Kanji (bản 1.7)

```text
Đọc CLAUDE.md, PHIEN_GAN_NHAT.md, skill n3-mondai-web-dev, rồi docs/nang-cap-2.0/00-FLOW.md (mục 1, 5, 9).
Nhiệm vụ: bản 1.7 — thêm khung vẽ để người học tự viết Kanji theo đúng thứ tự nét (giống phần luyện viết của Mazii), dùng dữ liệu KanjiVG đang có trong js/strokes.js.

Yêu cầu:
1. Logic thuần public/js/lib/stroke-match.js (UMD, test Node):
   - pathToPoints(d, n=32): lấy mẫu đường SVG KanjiVG (M, C, c, S, s, L, l…) thành n điểm cách đều trong hệ 109×109 (không cần DOM).
   - resample(points, n), matchStroke(userPts, refPts) → { ok, score, reason: 'vi-tri' | 'huong' | 'hinh-dang' | 'qua-ngan' }.
     Tiêu chí: khoảng cách điểm đầu và điểm cuối ≤ ~18% khung, góc hướng tổng lệch ≤ 45°, độ dài 0.5–1.8 lần, khoảng cách trung bình sau
     lấy mẫu ≤ ngưỡng; nét chấm/ngắn có ngưỡng nới. Ngưỡng để thành hằng số dễ chỉnh.
   - Test: nét chuẩn khớp chính nó; nét vẽ ngược hướng bị từ chối; nét lệch vị trí bị từ chối; nét run tay (nhiễu ±3) vẫn đúng;
     chạy thử trên 20 chữ N3 phổ biến (tải SVG KanjiVG từ cache test cố định trong tests/fixtures, KHÔNG gọi mạng khi npm test).
2. Giao diện (public/js/strokes.js + CSS):
   - Hộp thoại Nét viết có 2 tab: "👀 Xem nét" (như cũ) và "✍️ Tự viết". Từ nhiều Kanji: "Chữ 1/2" + nút chuyển.
   - Khung vẽ: canvas vuông có lưới 田 mờ, theo devicePixelRatio, co theo màn hình (≤320px điện thoại, 360px máy tính),
     Pointer Events (chuột, cảm ứng, bút), touch-action:none + chặn cuộn khi đang vẽ, nét mượt (nối quadratic), độ dày theo cỡ khung.
   - Chấm từng nét khi nhấc tay: đúng → vẽ lại bằng đường KanjiVG màu mực + số thứ tự; sai → nét đỏ mờ dần + rung nhẹ (navigator.vibrate nếu bật),
     sai 3 lần cùng một nét → tự chớp hoạt ảnh nét đúng.
   - 3 mức gợi ý: Mẫu mờ / Gợi ý nét / Không gợi ý (nhớ lựa chọn trong n3mondai-local; bản 2.0 sẽ chuyển vào settings.writeHint).
   - Nút: ↶ Hoàn tác, 🗑 Viết lại, ▶ Xem mẫu (chuyển sang tab Xem nét). Xong chữ: số lỗi + sao (0 lỗi 3★, ≤2 lỗi 2★, còn lại 1★),
     "Viết lại" / "Chữ tiếp", announce cho trình đọc màn hình.
   - Lối vào thêm: nút ✍️ ở mặt sau flashcard và ở mỗi kết quả Từ điển có Kanji.
   - Mất mạng mà chữ chưa có trong cache → thông báo thân thiện như hiện tại.
3. Ghi nhận: đếm số chữ đã viết trong ngày vào daily (trường mới 'w' theo thiết bị; thêm vào DAILY_FIELDS — kiểm tra normalize/merge vẫn đúng và
   có test; nếu thêm trường làm bản cũ xoá dữ liệu thì báo tôi trước).
4. Test kỹ: npm test; e2e mô phỏng vẽ đúng nét 1 của chữ 一 và 人 bằng Input.dispatchMouseEvent và Input.dispatchTouchEvent (cả chuột lẫn cảm ứng),
   kiểm tra trang không cuộn khi vẽ trên điện thoại; chụp 390×844 và 1366×768, sáng/tối, ở trạng thái: chữ trống, vẽ đúng 2 nét, vừa vẽ sai, hoàn thành.
5. PWA: thêm file mới vào APP_SHELL, tăng VERSION.
Cuối phiên như quy trình.
```

---

## P4 — Đăng nhập bắt buộc, thiết lập mục tiêu, Cài đặt lên đầu (bản 2.0)

```text
Đọc CLAUDE.md, PHIEN_GAN_NHAT.md, skill n3-mondai-web-dev, rồi docs/nang-cap-2.0/00-FLOW.md (mục 1, 2, 7, 9).
Nhiệm vụ: bản 2.0 — lần đầu mở web bắt buộc đăng nhập Google, rồi wizard thiết lập chế độ học; đổi cấu trúc dữ liệu sang schema 2.
Đây là thay đổi lớn: sao lưu vào _backup/v1.x-truoc-2.0-<ngày>/ trước.

1. Dữ liệu (public/js/lib/progress.js): SCHEMA = 2, viết MIGRATIONS[1] theo mục 7 của 00-FLOW.md (settings mới, profile, path, review, games,
   writing, daily.sec, daily.path; chuyển 'w' nếu đã có ở bản 1.7; chuyển showVi/writeHint từ n3mondai-local sang settings).
   Gộp từng phần mới đúng nguyên tắc hiện có (đối xứng, idempotent, kết hợp) — mở rộng test 40 cặp ngẫu nhiên cho các trường mới.
   Test chuyển: bundle schema 1 thật (lấy mẫu từ test hiện có) → schema 2 không mất gì. Bản app cũ gặp schema 2 → chỉ đọc (đã có sẵn, viết test xác nhận).
   Kiểm tra cloud.js: giới hạn 900 KB/tài liệu vẫn đủ.
2. Popup đăng nhập (dialog chặn, không đóng được bằng Esc / bấm ra ngoài) khi chưa đăng nhập:
   - Chiikawa chào, giải thích ngắn lý do (lưu tiến độ, học trên nhiều máy), nút "Đăng nhập bằng Google".
   - Dùng cloud.js sẵn có; trên iPhone/Safari và PWA đã cài (display-mode: standalone) ưu tiên signInWithRedirect nếu popup lỗi; xử lý kết quả redirect khi trang mở lại.
   - Lỗi mạng / Firebase lỗi → thông báo tiếng Việt + "Thử lại". Chỉ khi FIREBASE_CONFIG = null mới bỏ qua bước đăng nhập.
   - Người dùng cũ đã có tiến độ trên máy: sau khi đăng nhập thì gộp lên đám mây như hiện tại (không mất dữ liệu), báo "Đã chuyển tiến độ".
   - Đăng xuất (trong Cài đặt) → quay lại popup đăng nhập; dữ liệu máy giữ nguyên.
3. Wizard thiết lập (sau khi đăng nhập, khi profile.onboarded chưa true; người dùng cũ cũng gặp 1 lần, điền sẵn giá trị hiện có):
   B1 Kỳ thi: tháng 7 / tháng 12 + năm (mặc định kỳ gần nhất còn ≥ 30 ngày) → "Còn N ngày".
   B2 Thời gian mỗi ngày: 10 / 15 / 20 / 30 / 45 phút (thẻ chọn lớn).
   B3 Nhịp lộ trình: 1 / 2 / 3 chặng mỗi ngày; tính tổng chặng (≈ 40 chặng: M1 10, M2 7, M3 13, M4 5, M5 5 — tính từ dữ liệu) và gợi ý nhịp để học xong trước kỳ thi ≥ 30 ngày.
   B4 Bạn đồng hành (dùng lại khối chọn crew).
   Có thanh tiến độ 1/4…, nút Quay lại, phím Enter để tiếp. Xong → profile.onboarded = true → Trang chủ.
4. Header: avatar Google (ảnh tròn, alt tên) + ⚙️ ở góc phải mọi trang; điện thoại không được chen mất nút theme / chip đồng bộ (gộp vào menu nếu chật).
   Trang Cài đặt: mục "🎯 Mục tiêu học" ở ĐẦU (sửa kỳ thi, phút/ngày, chặng/ngày, xem "còn N ngày"), rồi "Tài khoản & đồng bộ", rồi các mục cũ.
   Chuyển công tắc "Hiện bản dịch câu đề" và mức gợi ý viết vào settings.
5. Đếm thời gian học thực (daily.sec): chỉ khi tab đang hiện, ở trang làm bài / flashcard / game / tự viết, và có thao tác trong 60 giây gần nhất.
   Trang chủ: thẻ "Hôm nay" có vòng tròn phút đã học / dailyMin (đổi từ mục tiêu "lượt"), Nhật ký dùng phút. Đạt mục tiêu → chúc mừng 1 lần/ngày.
6. Test kỹ: npm test (schema, migration, gộp, bộ đếm giờ dạng hàm thuần); e2e: giả lập chưa đăng nhập → popup hiện và chặn; giả lập đã đăng nhập
   (stub N3Cloud) → wizard 4 bước → trang chủ; người dùng cũ có bundle schema 1 → không mất dữ liệu. Chụp 390×844 và 1366×768, sáng/tối: popup, từng bước wizard, Cài đặt, header.
   Đăng nhập thật thì nhờ tôi thử trên máy tính và điện thoại (Chrome Android / Safari iPhone / PWA đã cài) — viết sẵn checklist cho tôi.
Cuối phiên như quy trình (số chính 2.0 vì đổi cấu trúc dữ liệu).
```

---

## P5 — Hai mini game: Ghép đôi & Đua ghép thẻ (bản 2.1)

```text
Đọc CLAUDE.md, PHIEN_GAN_NHAT.md, skill n3-mondai-web-dev, rồi docs/nang-cap-2.0/00-FLOW.md (mục 4, 7, 9).
Nhiệm vụ: bản 2.1 — thêm 2 mini game ôn từ, chơi được riêng (trang mới "🎮 Trò chơi" hoặc trong Luyện tập) và sẽ được Lộ trình (bản 2.2) gọi lại.

1. Logic thuần public/js/lib/games.js (test Node):
   - pairsFor(words, mondai, n, rnd): tạo cặp theo bảng loại cặp ở mục 4 (M1 Hán tự↔cách đọc bỏ ngoặc, M2 ngược lại, M3/M5 Hán tự↔nghĩa rút gọn,
     M4 từ↔từ gần nghĩa), loại cặp mơ hồ (hai thẻ cùng chữ hiển thị), rút gọn nghĩa ≤ 24 ký tự ở dấu phẩy gần nhất.
   - Trạng thái Ghép đôi: 5 hàng, thay cặp đúng vào đúng chỗ trống, tim, lỗi; trạng thái Đua ghép: 12 thẻ, giờ, phạt +1s.
   - Kỷ lục: games.race[mondai].bestMs (min), games.match[mondai].bestErr (min) trong bundle schema 2; test gộp.
2. Game 1 — Ghép đôi (kiểu Duolingo): đúng như mục 4 của 00-FLOW.md. Hiệu ứng: đúng → xanh + mờ, cặp mới trượt vào; sai → đỏ + rung 0,4s.
   Phát âm từ Nhật khi chạm thẻ tiếng Nhật (nếu bật âm thanh). Kết thúc: số lỗi, từ hay sai, nút "Ôn bằng flashcard" (đưa từ sai vào SRS), "Chơi lại".
3. Game 2 — Đua ghép thẻ (kiểu Quizlet Match): lưới 12 thẻ, đồng hồ 0,1s, phạt +1s, kỷ lục cá nhân theo Mondai, "Kỷ lục mới!" + berry/EXP thưởng
   (nhỏ, cùng cách cộng hiện có). Điện thoại 3×4, máy tính 4×3; chữ dài tự co; thẻ ≥ 64px cao.
4. Chọn nguồn từ: theo Mondai (1–5) hoặc "Từ trong rương flashcard". Màn chọn có mô tả 1 dòng cho mỗi game.
5. Hợp phong cách Chiikawa hiện có (bạn đồng hành cổ vũ, màu theme biến CSS, sáng/tối), Klee One cho chữ Nhật, tôn trọng prefers-reduced-motion,
   bàn phím: thẻ là <button aria-pressed>, Tab/Enter chơi được.
6. Đếm thời gian học (daily.sec) khi chơi. Ghi daily số game xong nếu cần (thêm trường + test).
7. Test kỹ: npm test; e2e chơi trọn mỗi game bằng cách đọc đáp án từ trạng thái (window.N3Games._state hoặc data-pair) và bấm, có 1 lần bấm sai;
   chụp 390×844 và 1366×768, sáng/tối: màn chọn, giữa game, màn kết thúc. Kiểm tra không cuộn ngang và không có chữ tràn với nghĩa dài nhất.
Cuối phiên như quy trình.
```

---

## P6 — Lộ trình học: chơi → từ mới → chơi tiếp → chơi tổng hợp (bản 2.2)

```text
Đọc CLAUDE.md, PHIEN_GAN_NHAT.md, skill n3-mondai-web-dev, rồi docs/nang-cap-2.0/00-FLOW.md (mục 2, 3, 7, 9).
Nhiệm vụ: bản 2.2 — thêm "🧭 Lộ trình học" làm lối học chính. GIỮ NGUYÊN chế độ làm đề theo đảo và thi thử hiện có.

1. Logic thuần public/js/lib/path.js (test Node):
   - buildPath(db): với Mondai 1→5, gộp câu của db.mondai[m].sets theo thứ tự đề, cắt chặng 20 câu (chặng cuối <10 câu gộp vào chặng trước),
     id ổn định p-m1-01…; mỗi chặng: { id, mondai, qids, vocabIds (bỏ trùng) }. In thống kê số chặng mỗi Mondai.
   - status(path, bundle): chặng nào đã qua / đang học / khoá; Mondai đã "chinh phục" khi đủ 3 vòng tổng hợp (review[m]).
   - todayPlan(bundle, settings, ngày): chặng hôm nay, số chặng đã xong hôm nay / pathPerDay, phút đã học / dailyMin.
   - Test: id ổn định khi build lại, không mất câu nào, mỗi câu thuộc đúng 1 chặng, khoá/mở đúng.
2. Vòng học mỗi chặng (mục 3.2):
   ① Chơi: phiên kind 'path' (dùng startSession/persistSession/restoreSession sẵn có), 20 câu xáo một lần, lưu qids để "Làm tiếp?" đúng thứ tự.
      Sau mỗi câu: giải thích + furigana + bản dịch như bản 1.5/1.6.
   ② Từ mới: màn flashcard các từ của chặng (từ trả lời sai lên trước, có nhãn "Bạn vừa sai"), lật thẻ, ♪, ✍️ Tự viết, "Đã nhớ" (vào SRS) / "Chưa nhớ"
      (xếp lại cuối hàng); "Bỏ qua, học sau" được phép.
   ③ Pass chặng khi trả lời hết 20 câu: ghi path[id] (best %, done, runs), daily.path +1, EXP/berry/cây như làm đề; mở chặng sau, hiệu ứng mở khoá.
   ④ Hết chặng của Mondai m → màn "Chơi tổng hợp Mondai m": Ghép đôi 15 cặp → ABCD 10 câu từ đề dự đoán (predict) của Mondai m → Đua ghép 6 cặp;
      mỗi vòng xong ghi review[m]; đủ 3 → "🏁 Đã chinh phục Mondai m", sang Mondai m+1. Hết Mondai 5 → gợi ý Thi thử.
3. Giao diện:
   - Trang chủ: nút lớn "▶ Học tiếp lộ trình" (ghi rõ "Mondai 2 · Chặng 3/8") ở trên cùng, thẻ "Hôm nay" (chặng x/y, phút, thẻ đến hạn).
   - Trang Lộ trình (thêm vào thanh điều hướng; điện thoại thanh dưới đang có 6 mục → gộp hợp lý, vd Từ điển vào menu, KHÔNG để 7 mục chật):
     5 khối Mondai, mỗi khối chuỗi nút chặng như bản đồ đảo nhỏ (đã qua ⭐ + %, đang học nhấp nháy nhẹ, khoá 🔒 có tooltip), nút 3 vòng tổng hợp.
   - Giữa các bước có màn chuyển tiếp ngắn của bạn đồng hành ("Học từ mới nào!", "Chơi tiếp chặng 4!").
4. Test kỹ: npm test; e2e đi trọn chặng 1 Mondai 1 (trả lời 20 câu, có sai), qua màn từ mới, kiểm tra chặng 2 mở; tải lại trang giữa chặng → "Làm tiếp?" đúng câu;
   giả lập xong mọi chặng M1 → chơi 3 vòng tổng hợp → M1 chinh phục. Chụp 390×844 và 1366×768, sáng/tối: trang chủ, Lộ trình, giữa chặng, màn từ mới, màn tổng hợp.
5. Cập nhật README (sơ đồ file) và 00-FLOW.md nếu thực tế làm khác thiết kế.
Cuối phiên như quy trình.
```

---

## Để sau (chưa làm đợt này)
- **Sổ tay riêng**: người học tự thêm từ lên flashcard. Khi làm: lưu `notebook` trong bundle (schema 3), đồng bộ Firestore,
  dùng lại flashcard + 2 mini game + khung tự viết.
- Tải sẵn toàn bộ nét viết KanjiVG để học offline hoàn toàn.
