# CHANGELOG — JLPT N3 文字・語彙 Mondai Web

Mục mới ở trên. Số chính +1 khi đổi cấu trúc / định dạng dữ liệu; số phụ +1 mỗi lần lên web.

## Mở công khai Đấu Boss (Đợt 1: Luffy × Buggy) & Bảng Xếp Hạng 3 Tab — 29/12/2026 (sw v114, đã lên web 29/12/2026)
- Mở công khai **Đấu Boss Hằng Ngày** (Lv.5 & xong ≥ 3 đề/chặng) và **Bảng Xếp Hạng 3 Tab** (Lv.3) cho toàn bộ user thường: gỡ cổng `COMING_SOON`, đưa cả 2 mục lên nhóm *Tính năng chính* trong menu "Thêm" (bỏ nhóm *Sắp ra mắt*), bật lại pop-up `.boss-fab` giờ vàng (12:00–13:30 & 19:30–22:00 UTC+7, 3 lượt/ngày) và gỡ nhãn "(sắp ra mắt)" ở Boa Hancock.
- **Đợt 1 ra trận với Luffy & Buggy:** mọi user (kể cả đang chọn Zoro/Nami/Sanji...) đều dùng bộ sprite động 8 frame của **Luffy** khi đánh **Buggy** kèm ghi chú gọn ở sảnh Boss; thưởng Item Level Up và nội tại vẫn tính đúng cho nhân vật user đang chọn.
- Cập nhật `firestore.rules`: cho phép `update` điểm `boss_days/{dayKey}/scores/{uid}` khi `damage` mới cao hơn `damage` cũ để BXH lưu đúng thành tích tốt nhất trong 3 lượt/ngày.

## Bỏ tạo thẻ trên widget — 25/12/2026 (sw v113, đã lên web 25/12/2026, chỉ Admin)
- Gỡ nút **Tạo thẻ**, bảng gõ thẻ trong Scriptable và mục tạo thẻ ở menu ▶. Nút chọn album chiếm cả hàng trên cùng của trang Thẻ. Trong widget không còn nút nào mở app.
- Thẻ đã viết từ bản cũ vẫn là bộ "Thẻ của tôi"; menu ▶ chỉ hiện mục xoá khi còn thẻ.
- Bản xem thử và hướng dẫn cài sửa theo. Phải dán lại mã; kiểu vuốt dọc thì tạo lại 3 script. Form viết thẻ trên web (v112) giữ nguyên.

## Viết thẻ và bộ "Thẻ của tôi" — 25/12/2026 (sw v112, đã lên web 25/12/2026, chỉ Admin)
- Màn thêm từ của album có form viết thẻ: từ, cách đọc, nghĩa, ví dụ (thêm Hán Việt, dịch ví dụ nếu muốn), có thẻ xem trước lật được. Vẫn chọn được từ kho N3. Thẻ viết ở album nào thì vào luôn album đó.
- Gõ từ đã có trong kho thì báo ngay (so chữ và cách đọc), cho dùng từ có sẵn hoặc vẫn viết riêng. Trùng thẻ đã viết thì mở thẻ cũ.
- Bộ cố định "Thẻ của tôi": viết, sửa, xoá, ôn theo lịch như từ thường. Chữ đang gõ dở được nhớ trên máy. Link `#/flash/viet` mở thẳng form (dành cho widget ở bước 3).
- Từ điển có mục "Từ mới thêm"; tra không ra thì có nút viết thẻ.
- Thẻ tự viết chưa vào game Luyện Kanji và widget.

## Nền dữ liệu cho thẻ tự viết — 25/12/2026 (sw v111, đã lên web 25/12/2026)
- Tiến trình có thêm nhánh `cards` (`lib/cards.js`): thẻ người học tự gõ, tối đa 300 thẻ và 200 KB, gộp nhiều máy theo từng thẻ, xoá thẻ thì mất luôn lịch ôn. Chưa có gì mới trên giao diện.
- Schema 4 → 5. Máy còn chạy bản cũ sẽ báo tải lại trang và không ghi đè dữ liệu. Lên web rồi thì không quay về bản cũ được.

## Chạm vào chỗ trống trên widget không nhảy lên app nữa — 25/12/2026 (sw v110, đã lên web 25/12/2026)
- Khung từ, nghĩa, câu hỏi, đáp án đã chấm, dòng chữ và khe hở đều nhận chạm và đứng yên. Bỏ link mở web ở nhân vật. Chỉ còn nút **Tạo thẻ** và viền ngoài cùng (iOS bắt buộc) mở app. Nút bấm đã chạy trên iPhone thật (video 25/12).

## Chọn trang widget bằng ô Script, không cần gõ Parameter — 24/12/2026 (sw v109, đã lên web 24/12/2026)
- Nút ▶ trong Scriptable có thêm **Tạo 3 widget vuốt dọc**: tự sinh 3 script Từ vựng / Câu hỏi / Thẻ, mỗi widget chỉ cần chọn script. Cách gõ Parameter cũ vẫn chạy. Hướng dẫn cài sửa theo.
- Sửa nút bấm trên widget: trạng thái chuyển sang thư mục Documents (thư mục đệm tách riêng giữa app và widget nên lần bấm có thể bị mất), lượt bấm nút không chờ mạng và không rơi vào hộp thoại. Thanh dọc bấm được. Nút ▶ cho biết lần bấm gần nhất. Chưa thử trên iPhone thật.

## Viết lại hướng dẫn cài widget — 24/12/2026 (sw v108, đã lên web 24/12/2026)
- Hướng dẫn cho chọn kiểu ngay ở đầu: vuốt lên xuống (8 bước, mở sẵn) hoặc chạm tab (7 bước). Bỏ các câu còn nói theo kiểu cũ. Thêm cách nâng cấp từ bản cũ và 2 lỗi hay gặp của kiểu vuốt. Bản xem thử mở sẵn kiểu vuốt.
- Nút ▶ trong Scriptable xem thử được cả kiểu vuốt dọc (trước chỉ có kiểu tab ngang). Từ đang xem không còn trong danh sách mới thì về "Từ hôm nay", không ghi "Từ khác".

## Widget kiểu vuốt dọc và nền mới — 24/12/2026 (sw v107, đã lên web 24/12/2026)
- Thêm kiểu vuốt lên xuống: 3 widget cỡ Lớn chồng thành ngăn xếp, Parameter `vocab` / `quiz` / `flash`. Thanh Từ vựng – Câu hỏi – Thẻ nằm dọc bên trái, chỉ để xem. Đáp án xếp một cột, nghĩa và ví dụ mỗi phần một hàng. Kiểu tab ngang vẫn giữ.
- Bỏ nền tia sáng manga, thay bằng nền giống web: màu phẳng, sóng biển mờ, viền mềm. Máy tối thì các khung cũng tối theo (trước đây luôn màu kem).
- Bản xem thử và hướng dẫn cài trên web cập nhật theo.
- Sửa nhãn "Từ khác":
- Đổi từ dữ liệu mẫu sang dữ liệu thật trong cùng ngày thì widget ghi "Từ khác" dù chưa bấm mũi tên. Giờ chọn lại "Từ hôm nay" từ danh sách mới. Ai đã cài cần copy lại mã.

## Sửa lỗi không thoát được Admin — 24/12/2026 (sw v106, đã lên web 24/12/2026)
- Bấm Thoát Super Saiyan không có tác dụng: đóng bảng Admin làm `router.js` lùi 1 bước lịch sử, huỷ mất lệnh tải lại trang. Lỗi có từ khi thêm nút Back (22/12). Giờ tải lại trang luôn, không đóng bảng trước. Thêm test trong `tests/e2e/admin.js`.

## Widget giao diện mới: tab chạm + trang đầu manga — 24/12/2026 (sw v105, đã lên web 24/12/2026)
- **Vẫn chỉ hiện ở Admin. Phải copy lại mã vào Scriptable.**
- **Giao diện (Giang chọn, demo ở `docs/demo-widget/`):** thanh 3 tab của phương án A; tab Từ vựng là trang manga của phương án C, nền tia sáng vẽ bằng `DrawContext`, nhân vật toàn thân (`img/crew-pose`), nút ← →. Bố cục tính theo cỡ widget Lớn của từng đời iPhone.
- **Câu hỏi ngẫu nhiên:** `pickQuizPool` lấy 30 câu vừa sai, 18 câu quá 7 ngày chưa gặp, 12 câu còn lại; widget bốc theo tỉ lệ 50/30/20, không lặp ngay câu vừa xem. Chọn đáp án rồi thì khoá, hiện bản dịch. Vẫn đọc từ `bundle.q`, chưa đổi schema; câu Đấu Boss chưa tính.
- **Flashcard:** chạm cả thẻ để lật, mặt sau có tia sáng và sao đứng yên (Scriptable không có lệnh chuyển động).
- **Tạo thẻ:** gõ trong Scriptable, lưu ở Documents của Scriptable (bộ "Thẻ của tôi", tối đa 200), xoá được trong menu ▶. Chưa đồng bộ lên web.
- **Web app:** Xem thử Widget vẽ giống mã thật; hướng dẫn cài 7 bước, thêm phần chạy thử, tạo thẻ, cập nhật, sửa lỗi.
- **Test:** đổi 2 kiểm tra cũ theo thiết kế mới (nút Tạo thẻ mở Scriptable thay vì `#/flash`; màu nhấn `#D9502F`). Chưa thử trên iPhone thật.

## Sửa Widget + Nhắc học theo góp ý, luật "đã học" mới — 24/12/2026 (sw v104, chưa lên web)
- **Chỉ hiện ở Admin:** Widget iPhone và Nhắc học ẩn với user thường (`Store.canPreview()`). Máy đã từng mở Admin vẫn thấy ở chế độ thường để test bằng dữ liệu thật; `?admin=0` để tắt.
- **Luật "đã học":** chuỗi ngày, nhắc học, BXH, widget chỉ tính ngày có xong 1 bài Lộ trình / 1 test đủ câu / 1 phiên Boss / 1 Pomodoro (`daily.done`, `game.doneFrom`). Ngày cũ giữ luật cũ nên không ai mất chuỗi; người đang học đổi luật từ hôm sau ngày cập nhật.
- **Widget (phải copy lại mã vào Scriptable):** nút tự vẽ bằng `setAction` thay nút xanh mặc định của iOS, 3 tab rộng bằng nhau; từ và câu hỏi đổi mỗi ngày; đổi album trên web có tác dụng ngay; bỏ học 2 ngày thì chuỗi về 0; mất mạng giữ dữ liệu cá nhân; ghi rõ khi là dữ liệu mẫu. Tắt / đổi mã báo đúng khi chưa xoá được dữ liệu trên máy chủ. Hướng dẫn cài viết lại 5 bước + cách dùng + cách sửa lỗi.
- **Nhắc học:** 9 nhân vật thay phiên theo kịch bản và theo ngày, tiêu đề là tên nhân vật, icon là mặt nhân vật (iPhone luôn hiện icon app). Viết lại 45 câu thoại, đồng bộ `docs/kich-ban-thong-bao.xlsx` (có test so khớp). Tối đa 3 tin/ngày. Nghỉ lâu rồi bật lại không còn bị "tạm biệt" ngay; Worker lấy đúng tên Boss từ `lib/boss.js`; đăng ký lỗi thì báo lỗi.
- **Pomodoro:** hết lỗi JS khi trang tải chậm (đồng hồ chạy trước khi nạp dữ liệu).
- **Bỏ banner "Tuyệt chiêu nộ" khi làm bài** (người dùng quyết định 24/12): mốc Combo ×5/×10/×15 chỉ còn thông báo thưởng EXP + tiếng. Bỏ luôn `skillImage`, CSS và ảnh `img/skills/*` (hết lỗi 404); chữ ở Băng Hải Tặc, màn chào mừng sửa theo. Đấu Boss giữ nguyên.
- **Sửa test `e2e/admin.js`:** 2 mục trượt từ 22/12 là do test (đọc trận đã kết thúc; đồng hồ giả 18/12 lệch ngày BXH giả lập), app chạy đúng.
- **Test mới:** `tests/study-rule.test.js`, `tests/widget-script.test.js` (chạy thật script Scriptable trong môi trường giả lập).

## Widget iPhone (Scriptable 1.8+) + Hệ thống Web Push Noti — 24/12/2026 (Antigravity; sw v103)
- **Widget iPhone (Scriptable 1.8+ · Option 1 có 3 Tab + Option 3 Smart Stack · Sáng/Tối tự động):**
  - Thêm `public/js/lib/widget.js`, `public/js/core/widget-client.js`, đồng bộ `bundle.game.widget` (`token`, `album`) qua `progress.js` & `cloud.js` (kèm tự cập nhật sau `startUserSync` / `onSnapshot`), lưu snapshot siêu nhẹ (< 180 KB, không PII) trên Firestore Spark miễn phí `widget_snapshots/{token}` (chỉ `get` bằng mã bí mật 32 hex, cấm `list`, ghi/xóa bởi chính chủ trong `firestore.rules`).
  - Sinh sẵn file `HaiTrinhN3-Widget.js` chạy được cả Option 1 (3 Tab bấm tại chỗ: Từ vựng hôm nay + Nhân vật, Câu hỏi từ lịch sử đã làm ưu tiên câu hay sai, Flashcard lật mặt + đổi Album) lẫn Option 3 Smart Stack (`Parameter`: `vocab`/`quiz`/`flash`), tự đổi Theme Sáng/Tối bằng `Color.dynamic`.
  - Thêm **Popup mời khám phá Widget** (9 lời thoại theo Băng Mũ Rơm, trigger 1 lần khi đạt ≥ 30 phút học thực hoặc ≥ 20 câu đã làm), **Popup Tutorial 4 bước** (cảnh báo nổi bật `When Interacting → Run Script`), và **👁️ Xem thử Widget sống** ngay trong trình duyệt.
  - Bổ sung khung Preview JSON + 3 Preset test (`new` / `active` / `legend`) + nút test Popup mời / Tutorial / Xem thử trong **Admin Sandbox** (chặn tuyệt đối ghi Firestore thật).
- **Hệ thống Web Push Notification & Vá 4 lỗi logic (`lib/notify.js`, `core/notify.js`, `sw.js`, `worker/`):**
  - 5 kịch bản (`NOTI_01..05`) × 9 thành viên Băng Mũ Rơm (45 câu thoại), luật Smart Skip 4 mốc hoàn thành + gói Cloudflare Worker (`worker/`).
  - Vá 4 lỗi logic thực tế: tính đúng `streak` thật từ `U.streak(P.activeDays(b))` (thay `P.streak` không tồn tại), sửa route hash sang `#/path` / `#/boss` / `#/`, chặn bắn nhầm `NOTI_02` khi chuỗi đã đứt (`idleDays >= 2`), thêm mốc `subscribedDay` để user mới chưa học vẫn tự ngưng sau 7 ngày, suy `lastStudiedDay` từ `bundle` (học PC thì iPhone tự Smart Skip), sửa lỗi gọi `renderPanel()` trong `admin.js` & `N3Cloud.state().user`.
  - Tạm ẩn mục Nhắc học & Soft Prompt với User thường khi Cloudflare Worker chưa cấu hình URL/VAPID (Admin Sandbox vẫn mở đầy đủ để test).
- **Kiểm thử:** `npm test` đạt **246/246** (thêm `tests/notify.test.js`, `tests/widget.test.js`), `tests/e2e/widget.js` đạt **25/25** (0 lỗi JS).

## Dọn dự án — 22/12/2026 (Claude Opus 5.6; sw v98, chưa lên web)
- Không đổi tính năng nào.
- **Xoá `_backup/`** (11 bản, 412 file, 9,1 MB). Lấy lại từ git: `git show 67306f8:_backup/<đường-dẫn>`. Từ nay bản cũ lấy từ lịch sử git, không tạo `_backup` nữa.
  - 6 file `progress.js`, `util.js`, `srs.js` của bản 1.7.1 và 2.3.1 chuyển sang `tests/fixtures/ban-cu/` vì `progress.test.js` cần.
  - 5 icon app bản cũ giữ ở `tham-khao/icon-cu/`.
- **Code thừa:** bỏ `openAdminPanel` (pages/crew), `calcPomoBerry`, `prevDayKeyUTC7`, `prevWeekKeyUTC7`, `MATURE_IVL`, export `_flatten`.
- **CSS thừa:** bỏ 24 class không màn nào dùng và 4 `@keyframes` đi kèm.
- **README** viết lại để giới thiệu dự án.

## Vá lỗ hổng thưởng Berry / EXP — 22/12/2026 (Claude Opus 5.6; đã lên web 22/12/2026, sw v97)
- **Bài ngắn:** ôn câu sai / đánh dấu, làm lại câu sai và bài ngẫu nhiên dưới 10 câu thưởng theo số câu (1 câu = 2 EXP + tối đa 1 Berry). Đề, chặng và thi thử luôn đủ thưởng, kể cả đề Mondai 5 chỉ có 5 câu.
- **Dưới 60%:** EXP hoàn thành còn 10 thay vì 20. Màn kết quả ghi rõ lý do khi thưởng ít hơn.
- **Đấu Boss:** thua hoặc thoát phải tự trả lời ít nhất 5 câu mới có thưởng tham gia (hết giờ và Jinbei không tính). Chưa đủ thì lượt sau trong ngày vẫn nhận được. Thắng thì luôn có thưởng.
- **Thi thử Wano:** đếm lượt làm lại riêng (`daily.rw`), không còn mất thưởng vì đã làm lại đề khác.
- **Mảnh tiến hóa** cho nhân vật đã tối đa đổi thành 30 Berry, cả khi làm bài lẫn thu hoạch cây.

## Âm thanh gọn hơn + nhịp đòn đánh Boss — 22/12/2026 (Claude Opus 5.6; đã lên web 22/12/2026, sw v97)
- **Sửa lỗi âm thanh:**
  - Chuông Pomodoro im khi đã tắt âm trong Cài đặt.
  - Mỗi câu trả lời chỉ 1 tiếng: khiên đỡ thì không kêu tiếng sai và không rung; mốc Combo thì không kèm tiếng đúng.
  - Lên cấp trùng lúc nhận thưởng: nhạc thắng chỉ phát 1 lần.
  - Đấu Boss: thua có nhạc kết riêng; thắng luôn có nhạc, kể cả khi sai câu cuối hoặc dùng Jinbei qua câu cuối (trước đây Jinbei ở câu cuối còn bỏ luôn màn THÀNH CÔNG).
- **Đấu Boss:** tiếng đánh, giật mình, số sát thương, rung màn hình, máu và tim đổi đúng khung ra đòn (~0,24 giây sau khi chọn).
- Tích tắc nhẹ ở 5 giây cuối mỗi câu Boss.
- 6 Đồng minh có 6 tiếng riêng, dùng ở cả làm bài lẫn Đấu Boss. Vẫn tạo bằng Web Audio, không thêm file tải.

## Nút Back + chỉ tải ảnh khi mở màn — 22/12/2026 (Claude Opus 5.6; đã lên web 22/12/2026, sw v95)
- **Nút Back:** mỗi màn hình có địa chỉ riêng (`#/practice`, `#/island/2`…), vẫn là một trang. Back / Forward về đúng màn, tải lại giữ nguyên màn đang xem.
  - Đang mở popup hoặc menu: Back đóng popup. Cổng đăng nhập / thiết lập không lách qua được bằng Back.
  - Đang làm bài hoặc đánh Boss: Back hỏi lại trước khi thoát. Nút "← Về đảo" và menu vẫn rời ngay như cũ (bài tự lưu).
  - **Đổi hành vi:** tải lại giữa bài mở thẳng bài đang làm, không hỏi "Làm tiếp?" nữa. Mở web từ đầu thì vẫn hỏi.
  - Địa chỉ sai hoặc trang còn khoá → Hải đồ.
- **Lần mở đầu nhẹ hơn:** 4.689 → 2.602 KB (chưa nén, không tính font).
  - Ảnh Đấu Boss, NPC, Băng Hải Tặc, vật phẩm, vườn chỉ tải khi mở màn đó; xem rồi thì được lưu lại.
  - Mỗi file dữ liệu đề chỉ tải 1 lần (trước đây service worker tải thêm lần nữa vì khác `?v=`).
  - **Đánh đổi:** màn chưa mở lần nào sẽ thiếu ảnh khi mất mạng.
  - Font giữ nguyên.

## QA Đấu Boss + NPC — 21/12/2026 (Claude Opus 5.5; chưa lên web, sw v79)
Soát bản Antigravity "Đấu Boss giai đoạn 1" (21/12) và sửa:
- **1 lượt/ngày thật sự:** ghi `lastDay` ngay khi vào trận (trước đây chỉ ghi lúc xong → F5 giữa trận là đánh lại được).
- **Không mất tim oan:** đồng hồ dừng khi ẩn tab / chuyển app / rời trang; bấm sang trang khác giữa trận hiện thanh "Rời trận?" (Ở lại / Rời trận = kết thúc, giữ Damage).
- **Booster 1 lần / câu** (trước bấm 2 lần mất 2 lượt). Law cắt **ngẫu nhiên** 2 đáp án sai (cả làm bài thường).
- **Shanks:** gợi ý Hán Việt thật (trước tra `db.vocabById` không tồn tại → luôn câu chung chung); bỏ chữ "loại từ" (dữ liệu không có).
- **NPC 1 nguồn:** `NPC_BOOSTERS` dựng từ `N3Crew.NPC_ROSTER`; vfx Ace `booster-ace-fire`, Jinbei chưa có ảnh. Chỉ chọn / dùng NPC đã sở hữu; NPC dùng chung làm bài & Boss (ghi chú ngay ở trang Boss); Boa ở làm bài ghi "Chỉ dùng trong Đấu Boss — đổi Đồng minh ở Băng Hải Tặc".
- **6 Boss chưa có ảnh:** ngày nào cũng gặp Buggy tới khi Boss của ngày đủ ảnh (`isBossReady`); Admin vẫn ép chọn được.
- Boss đã K.O. (Overkill) không đứng dậy ra đòn; Luffy S2 dùng tạm frame S1; phím 1–4 / A–D / Enter; tải trước ảnh trận.
- Item rơi cho nhân vật đã S2 → đổi **+30 Berry** (ghi trên màn kết quả).
- `firestore.rules` `boss_days`: `keys().hasOnly`, `name ≤ 40` (client cắt tên 40 ký tự) — cần `firebase deploy --only firestore:rules`.
- Test: `tests/npc-sync.test.js` (9 mục, đỏ trước rồi xanh), test lịch Boss đổi sang `scheduledBossForDay`, e2e boss +12 mục QA. `npm test` 206/206.
- Còn mở: `img/skills/*.webp` chưa có (404 ở trang Làm bài, có từ trước); admin e2e "BXH giả lập ≥ 5" lỗi từ trước; HP Kaido 13.500 cân nhắc giảm.

## Cân bằng EXP lần 2 — 18/12/2026 · 20 EXP mỗi bài, mốc Combo, mỗi nhân vật 1 tính năng (Claude Opus 5.5; chưa lên web)
- Thay cách tính của mục "Cân bằng EXP — 18/12" bên dưới (theo yêu cầu người dùng). Mốc EXP lên cấp giữ nguyên.
- **Bài trắc nghiệm** (Lộ trình, Luyện tập, Thi thử, Ôn câu sai): nộp bài = **20 EXP cố định**, không cộng theo câu, **không giảm khi làm lại**.
  Mốc Combo trong bài: chạm ×5 → +1, ×10 → +2, ×15 → +3, cộng khi nộp. Ví dụ đúng 5 câu liên tiếp = 21; đúng hết 20 câu = 26.
  Màn kết quả ghi "EXP: 20 hoàn thành + 1 Combo + 2 Zoro = 23". Bỏ dòng "🔁 Lần làm thứ k".
- **Ace (Hỏa Quyền) khi làm bài:** "×2 EXP câu này" → "+2 EXP nếu trả lời đúng" (Đấu Boss vẫn ×2 DMG).
- **Nguồn khác:**
  - Mini game Kanji: 10 EXP / ván, chỉ 5 ván đầu mỗi ngày.
  - Flashcard: không cộng từng thẻ. Ôn hết lượt (≥ 10 thẻ) = 10 EXP + 5 berry, tối đa 3 lượt / ngày (bộ đếm ngày mới `fr`).
  - "Học từ" ở Lộ trình: không cộng từng thẻ. Xong bước lần đầu của chặng = 10 EXP.
  - Pomodoro: 40 → 20 EXP. Tưới cây: 15 → 5 EXP.
- **Nội tại mỗi nhân vật chỉ ở 1 tính năng**, Stage 1 / 2:
  - EXP +10% / +18%: Luffy Lộ trình · Zoro Luyện tập · Brook Thi thử Wano · Robin Luyện Kanji.
  - Berry +10% / +18%: Usopp Ôn câu sai · Nami Flashcard · Franky Đấu Boss.
  - Điểm cây +15% / +30%: Chopper Tưới cây · Sanji Pomodoro.
  - Có thưởng gốc thì tối thiểu +1.
  - Berry nội tại (trừ Boss) tính vào trần Berry lặp lại 250 / ngày.
  - Thẻ nhân vật có nhãn tính năng.
- Code: `lib/crew.js` (`featureOf`, `comboMilestone`, `calcSessionExp`, `passiveText`, `FEATURE_LABEL`; bỏ `calcAnswerExp`), `lib/economy.js` (hằng mới, `kanjiGameExp`, `clampBerryBonus`), `lib/progress.js` (`fr`),
  `core/app.js`, `pages/{path,kanji,flash-dict,pomo,boss,crew}.js`, `components/onboard.js`, `css/crew.css`. sw **v74**.
- Test: `crew.test.js` (thay test 18/12 bằng 5 test mới), `economy.test.js` (+2), `progress.test.js` (+1); e2e `crew.js` (21 / làm lại vẫn 21 / Zoro 23 ở Luyện tập, 21 ở Thi thử / Brook 22), `album.js` (lượt 20 thẻ = +10 EXP).

## Icon vẽ tay — 18/12/2026 · Thay emoji bằng ảnh từ thư mục Drive "Chung" (Claude Opus 5.5; chưa lên web)
- 19 ảnh mới trên Drive (IMG_2976–2993, IMG_3153) chép vào `tai-nguyen/ai-gen-onepiece/Item/Chung/`. Script mới `scripts/make-ui-icons.js` chuyển sang WebP 192px nền trong suốt
  bằng Edge headless (máy không có sharp). Mỗi file 7–15 KB.
- Ảnh → chỗ dùng: ổ khoá 🔒 (Băng Hải Tặc, nút chặng khoá, giống cây, Đấu Boss ngoài giờ, nhãn khoá menu) · cúp 🏆 (kỷ lục Kanji, BXH) · mảnh ghép 🧩 (Ghép đôi) ·
  thẻ đánh dấu 🔖/📑 (bản mờ khi chưa đánh dấu) · sách mở 📖 / xúc xắc 🎮🎲 / bút lông 📝 (3 bước chặng, Sửa bộ từ album) · Hải Vương con 👾 (câu sai) ·
  tim đỏ / tim ma ❤️🤍 (Ghép đôi; Đấu Boss đã chờ sẵn 2 ảnh này) · ngọn lửa Ace 🔥 (kỹ năng Ace ở mọi chỗ, tab EXP Tuần) · cờ Chopper 🤝 (Đồng minh, Booster) ·
  lịch gỗ 📅🗓️ · chồng sách 📚 · cây non 🌱 · cổng torii ⛩️ (thay ảnh cả đảo Wano ở nhãn Thi thử) · biểu đồ 📊 / ốc sên kỹ sư 🛠️ (Admin).
- `core/art.js`: `RICH_ICONS` thêm 11 emoji (nhãn phiên làm bài tự đổi), `heartIcon(full)`, `npcIcon(n)`, `uiIcon(id, cls)`; CSS `.gomu-ic.is-off`.
- Giữ emoji: toast, title / aria, huy hiệu SRS 🌰🌱🌿🌸🌳👑, 🧩 nghĩa "nguyên liệu tiến hoá", các nút thử trong Admin. Để dành: IMG_2977 (3 thẻ có nơ), IMG_2992 (mũi tên chéo).
- sw **v73** (thêm 18 ảnh vào APP_SHELL). Test: `tests/icons.test.js` (mới, 5 mục); e2e kanji (tim là ảnh), path (+2), crew (+1), islands (Thi thử = torii).

## Cân bằng EXP — 18/12/2026 · Nerf Luffy, Tuyệt chiêu Nộ, nội tại đúng mô tả, giảm dần khi làm lại (Claude Opus 5.5; chưa lên web)
- Lý do: 1 chặng 20 câu đúng hết (Luffy Stage 2) cho ~431 EXP, làm lại vẫn đủ → spam Lộ trình lên cấp rất nhanh (lên cấp còn kèm Berry).
- **EXP mỗi câu đúng** = (10 + Combo **+2** từ chuỗi 3 (trước +5) + Tuyệt chiêu Nộ **+5 ở ×5/×10/×15** (trước +15 ở ×3…×15) + nội tại) × Ace ×2 × **hệ số làm lại**.
  Câu sai 2 EXP × hệ số. Luôn tối thiểu 1 EXP. Đấu Boss không đổi.
- **Hệ số làm lại** (`N3Economy.REPLAY_DECAY`, không trần/ngày): lần làm thứ k của chính câu đó (đếm mọi thiết bị) → 100% · 70% · 40% · 25% · 15% · sàn 10%.
  Khung giải thích ghi "🔁 Lần làm thứ k · EXP ×…%". Chặng hoàn hảo: lần 1 = 283 EXP, rồi giảm dần.
- **Nội tại đúng mô tả** (`lib/crew.js` `when`): Luffy +1/+2 EXP mỗi câu khi Combo ≥ 5 (trước +10%/+18% mọi câu) · Zoro chỉ mini game Kanji · Robin chỉ câu Mondai 3–5 ·
  Brook chỉ phiên ôn (Ôn câu sai / đánh dấu / làm lại câu sai). Berry (Usopp/Nami/Franky) và Cây (Chopper/Sanji): phần cộng thêm giảm theo hệ số làm lại.
- Thẻ "Đã nhớ" ở Lộ trình (+3): giảm theo số lần ôn của thẻ. Mini game Kanji: giảm theo số ván đã chơi trong ngày (bộ đếm ngày mới `kg`).
- Chữ trên các màn đồng bộ: Băng Hải Tặc (Slot 1, thẻ, hộp chi tiết, sân khấu tiến hóa), thiết lập bước Khởi hành, banner Tuyệt chiêu. sw **v72**.
- Test: `economy.test.js` (+2), `crew.test.js` (sửa nội tại Luffy theo đặc tả mới, +3), `progress.test.js` (+1); e2e `crew.js` +4 mục (làm lại 32 → 22 → 13 EXP).

## Sửa nhỏ — 18/12/2026 · Boa chỉ dùng trong Đấu Boss + thanh nhắc "Chưa có Đồng minh" + e2e cũ xanh lại (Claude Opus 5.5; chưa lên web)
- Lỗi: làm bài thường không có đồng hồ, nên bấm Booster Boa ("Hóa Đá Mero Mero", đóng băng đồng hồ 15 giây) chỉ hiện thông báo mà vẫn trừ 1 lượt.
- Người dùng chọn: **Boa chỉ dùng trong Đấu Boss**. Khi làm bài thường (Luyện đề, Lộ trình, Ôn câu), nút Boa bị khoá, ghi "⚔️ Chỉ dùng trong Đấu Boss" và không trừ lượt. Đấu Boss giữ nguyên.
- `lib/crew.js`: Boa có `modes: ['boss']`, thêm `npcWorksIn(id, mode)` và `npcScopeText(id, bossSoon)` (chữ phạm vi dùng chung).
  Nhãn "⚔️ Chỉ Đấu Boss" hiện ở pop-up chọn 1/6 miễn phí, tab 🤝 Đồng minh, Slot 2; hộp ⓘ chi tiết dùng `npcScopeText`.
- `tests/crew.test.js` +2 test; `tests/e2e/crew.js` +4 mục kiểm tra. Sửa phần chuẩn bị của e2e crew: đặt sẵn tên để onboarding không bật bước "đặt tên" rồi tự mở lại `#gateDialog` (nguyên nhân test chập chờn). sw **v71**.
- **Thanh nhắc khi chưa có Đồng minh:** đã mở Băng Hải Tặc mà chưa trang bị NPC → khi làm bài (Luyện đề, Lộ trình, Ôn câu; không ở Thi thử) hiện thanh mờ
  "🤝 Booster (–/2) · Chưa có Đồng minh — trang bị để dùng Booster" + nút "Chọn Đồng minh →" (sang Băng Hải Tặc). Trước đây thanh Booster biến mất hẳn, dễ tưởng lỗi
  (người dùng báo ở Admin mode / Lộ trình). Lv.1 (Băng Hải Tặc còn khoá) không hiện gì.
- **E2E cũ xanh lại (11/11 bộ):** cập nhật theo đặc tả mới của bản 18/12 — onboarding 5 bước (Tên gọi · Kỳ thi · Thời gian · Nhịp · Khởi hành cùng Luffy, bỏ chọn 6 bạn
  đồng hành), dữ liệu mẫu có tên gọi, schema so với `N3Progress.SCHEMA` (= 4), đồng hồ Đua ghép không còn ⏱️ trong `#ktClock`, nhãn 📁 thành ảnh `img/ui/album.webp`.
  v2.js thêm kiểm tra: bỏ trống tên → báo lỗi; nhập tên → sang Kỳ thi; tên được lưu.
- Còn đỏ (có từ trước, chưa sửa): unit test `calcDamage` (`tests/boss.test.js:82`, Stage chênh 12%).

## 2.5.4 — 09/12/2026 · Biểu tượng Trái Gomu Gomu cho Pomodoro (chưa lên web)
- Tách nền trắng & nén `Trái Gomu Gomu.PNG` sang `public/img/gomu.webp` (`7 KB`), thay toàn bộ biểu tượng trái cà chua 🍅 ở thẻ Pomodoro Trang chủ, Phòng tập trung, nút nổi FAB, menu `☰ Thêm`, Khu vườn thành tựu và Nhật ký 28 ngày (`pomo.js`, `index.html`, `stats-settings.js`, `app.css`, `sw.js` **v23**).

## 2.5.3 — 09/12/2026 · 6 Hòn đảo One Piece theo đúng thứ tự cốt truyện (chưa lên web)
- Tải, tách nền trắng & nén 6 ảnh đảo từ Drive `Các hòn đảo` sang WebP (`public/img/islands/*.webp`, 22–29 KB/đảo) sắp xếp theo đúng hành trình One Piece:
  1. **Mondai 1:** Đảo Alabasta (`alabasta.webp`, chủ đảo Chopper)
  2. **Mondai 2:** Đảo Trên Trời (`skypiea.webp`, chủ đảo Robin)
  3. **Mondai 3:** Đảo Water 7 (`water7.webp`, chủ đảo Franky)
  4. **Mondai 4:** Đảo Người Cá (`fishman.webp`, chủ đảo Jinbei)
  5. **Mondai 5:** Đảo Bánh (`wholecake.webp`, chủ đảo Sanji)
  6. **Trận Trùm (Thi thử 30 phút):** Đảo Wano (`wano.webp`, chủ đảo Luffy)
- Gắn đồng bộ trên Hải đồ N3 (`app.js`), trang Luyện tập, đầu trang từng đảo và Lộ trình học (`path.js`); nâng `sw.js` **v22**.

## 2.5.3 — 09/12/2026 · 6 Hòn đảo One Piece theo đúng thứ tự cốt truyện (chưa lên web)
- Tải, tách nền trắng & nén 6 ảnh đảo từ Drive `Các hòn đảo` sang WebP (`public/img/islands/*.webp`, 22–29 KB/đảo) sắp xếp theo đúng hành trình One Piece:
  1. **Mondai 1:** Đảo Alabasta (`alabasta.webp`, chủ đảo Chopper)
  2. **Mondai 2:** Đảo Trên Trời (`skypiea.webp`, chủ đảo Robin)
  3. **Mondai 3:** Đảo Water 7 (`water7.webp`, chủ đảo Franky)
  4. **Mondai 4:** Đảo Người Cá (`fishman.webp`, chủ đảo Jinbei)
  5. **Mondai 5:** Đảo Bánh (`wholecake.webp`, chủ đảo Sanji)
  6. **Trận Trùm (Thi thử 30 phút):** Đảo Wano (`wano.webp`, chủ đảo Luffy)
- Gắn đồng bộ trên Hải đồ N3 (`app.js`), trang Luyện tập, đầu trang từng đảo và Lộ trình học (`path.js`); nâng `sw.js` **v22**.

## 2.5.2 — 09/12/2026 · Thay Avatar App (Mũ Rơm) (chưa lên web)
- Tách nền trắng & nén hình Mũ Rơm (`Avatar của App`) thành logo Header cố định (`img/app-avatar.webp`, 4 KB) và trọn bộ 5 icon PWA / Favicon (`icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-64.png`) trên nền kem `#FFF6EA`.
- Cập nhật `index.html`, `manifest.webmanifest`, `app.js` (giữ cố định logo Mũ Rơm trên Header), `sw.js` **v21**.

## 2.5.1 — 09/12/2026 · Cảnh biển Hero mới: Mặt trời & Sóng biển màu nước (đã lên web)
- Tải đủ 6 tệp mới từ thư mục Drive `Item/` (`Ảnh tĩnh` & `Ảnh GIF`) vào `tai-nguyen/ai-gen-onepiece/Item/`.
- Tách nền trắng và nén 2 element mới chưa có trên web sang WebP siêu nhẹ (`img/sun.webp` 12 KB, `img/waves.webp` 30 KB), thay toàn bộ mặt trời & sóng SVG ở Hero Banner (`art.js`, `app.css`) kèm chuyển động GPU-only nhẹ (`sun-float`, `wave-drift`). Service worker **v20**.

## 2.5 — 09/12/2026 · Hệ thống SFX Web Audio & Hiệu ứng mượt mắt GPU-only (đã lên web)
- **Bộ SFX tổng hợp không cần file MP3 (`public/js/lib/fx.js`, ~4 KB):** dùng 1 `AudioContext` duy nhất, tôn trọng `settings.sound`, chạy offline 100% với 7 nhóm âm thanh: bấm nút (`tap`), lật thẻ giấy (`flip`), đúng tăng dần cao độ theo Combo (`ok`), sai trầm nhẹ (`bad`), vẽ đúng từng nét Kanji (`stroke`), hoàn thành chữ (`charDone`) và fanfare chiến thắng (`win`).
- **5 hiệu ứng thị giác GPU-only (`app.css`, `fx.js`, tôn trọng `prefers-reduced-motion`):** độ nảy nút bấm (tactile press), lật thẻ Flashcard 3D (`fx-flip`), phản hồi đáp án đúng nảy / sai rung (`fx-pop` / `fx-shake`), chữ bay thưởng `+EXP` tự hủy (`fx-float`), và pháo giấy Confetti vẽ trên 1 `<canvas>` tạm tự hủy sau 1.25s khi qua chặng / 3★ / phá kỷ lục / lên cấp / thu hoạch cây.
- Tích hợp xuyên suốt `app.js`, `pages/flash-dict.js`, `pages/path.js`, `kanji.js`, `strokes.js`, `pomo.js`; cập nhật `index.html` & `sw.js` **v19**.

## 2.4.2 — 09/12/2026 · Bộ ảnh AI Gen One Piece × Chiikawa (đã lên web)
- **Tối ưu & tách nền bộ ảnh gốc (`tai-nguyen/ai-gen-onepiece/`):** nén từ ~45,9 MB PNG xuống **11 tệp WebP nền trong suốt (~164 KB tổng)** gồm thuyền **Thousand Sunny** (`img/sunny-boat.webp`, 44 KB) và **10 thành viên băng Mũ Rơm Chiikawa** (`img/crew/*.webp`, 11–13 KB/ảnh); cập nhật đủ 5 icon PWA (`icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon`, `favicon-64`) từ `App Icon (2).png`.
- **Tích hợp giao diện (`art.js`, `app.js`, `onboard.js`, `app.css`):** thay thuyền SVG ở Hero bằng Thousand Sunny + bạn đồng hành trên boong tàu; mở rộng danh sách Bạn đồng hành lên đủ 10 thành viên (lưới 5×2 trên PC, 3 cột trên điện thoại, tương thích ngược hoàn toàn với dữ liệu cũ `chiikawa`..`rakko`); gắn 5 chủ đảo Mondai (`Chopper`, `Robin`, `Nami`, `Usopp`, `Zoro`) & Đảo Tứ Hoàng (`Luffy`).
- Service worker **v18** (`sw.js`, thêm 11 ảnh WebP vào `APP_SHELL` để dùng offline). Test: `npm test` 120/120 PASS.

## 2.4.1 — 26/11/2026 · Album ở các trang khác (đã lên web)
- **Bảng chọn album dùng chung** (`js/album-picker.js` + hộp thoại `#albumDialog`): danh sách album có dấu tích + ô "+ Album mới" (thêm luôn các từ).
  1 từ → bấm album để thêm / gỡ; nhiều từ → bấm album để thêm các từ còn thiếu (không gỡ hàng loạt). Thêm vào album vẫn **không** tạo thẻ SRS.
  Phím bấm trong hộp thoại không lọt xuống trang (1–4 không trả lời câu, phím cách không lật thẻ).
- **🔎 Từ điển**: nút 📁 cạnh "+ Vào rương", có số album đang chứa từ đó.
- **Làm bài**: nút 📁 trong khung giải thích; **Kết quả**: "📁 Lưu N từ sai vào album" (tên gợi ý "Từ sai · <tên bài>").
- **🧭 Lộ trình** (📋 Danh sách từ của chặng): "📁 Lưu thành album" (tên gợi ý "Mondai M · Chặng N").
- **✍️ Luyện Kanji**: nguồn từ nhận album (`album:<id>`, chip 📁 tên (số từ)); album bị xoá → về Mondai 1; không lưu kỷ lục với album.
  Nguồn ít từ: tắt nút và ghi lý do ("Cần 5 cặp ghép được — nguồn này mới có N"). Kết quả mini game: "📁 Lưu N từ nhầm".
- sw **v16**. Test: e2e mới `tests/e2e/album2.js` (30 mục), nối vào `npm run e2e`.
- **Tinh chỉnh QA 2.4.1 (Gemini 4 Neon):** bỏ `primary` trên nút `📝 Sửa bộ từ` khi album đã có từ để giữ 1 nút chính `Nhớ rồi →`; tự cuộn chip album đang chọn vào khung nhìn trên điện thoại; thêm nút `✍️ Tự viết` vào chế độ Ôn gấp; tự dọn `Store.local.kanjiSrc` về `'1'` khi album bị xoá.

## 2.4 — 26/11/2026 · Album flashcard (đã lên web)
- Kế hoạch: `docs/nang-cap-2.4/ke-hoach-album-flashcard.md` (viết lại từ bản nháp của Gemini, người dùng duyệt). Bản này làm phần **2.4**; phần nối album vào các trang khác để **2.4.1**.
- **Rương Flashcard có album**: hàng chip "🃏 Tất cả" + từng album (số cần ôn / tổng từ) + "+ Tạo album"; chọn album → ✏️ đổi tên, 📝 sửa bộ từ, 🗑️ xoá
  (hỏi lại, nhắc tiến độ ôn vẫn giữ). Album đang xem nhớ theo máy (`n3mondai-local.flashAlbum`).
- **Màn chọn từ**: tìm theo Kanji / hiragana / romaji / Hán Việt / nghĩa + lọc Mondai, bấm để thêm / gỡ; "+ Thêm cả N từ đang lọc" (hỏi lại khi > 50);
  "+ Từ hay làm sai" (từ của các câu từng làm sai); danh sách trong album kèm huy hiệu SRS hoặc "chưa học", nút ✕ gỡ.
- **Thêm từ vào album không tạo thẻ SRS** → badge "thẻ đến hạn" không nhảy vọt. Ôn trong album: thẻ đến hạn trước, rồi **tối đa 20 từ mới mỗi lượt**
  (chấm lần đầu mới tạo thẻ); hết thì "+ Học tiếp 20 từ mới".
- **🔁 Ôn gấp cả album**: lật hết album không chờ hạn, **không ghi SRS, không cộng EXP**; tổng kết nhớ / chưa nhớ, "Ôn lại từ chưa nhớ".
- Dữ liệu **schema 3** (`lib/albums.js`, `MIGRATIONS[2]`): gộp nhiều thiết bị theo **từng từ** (máy A thêm X, máy B thêm Y → có cả hai), xoá album là xoá hẳn
  (giữ "vỏ" để máy khác không làm sống lại). Giới hạn: 30 album, 500 từ / album, 3.000 từ tổng, tên 60 ký tự. Bundle lớn + album đầy ≈ 524 KB (dưới 900 KB).
  Reset tiến trình xoá cả album. App cũ (2.3.1) gặp dữ liệu schema 3 → chỉ đọc, không ghi đè.
- Cài đặt: dòng thống kê thêm "· X album". CSS riêng `css/album.css`. Service worker v15.
- `npm test` 119/119 (`tests/albums.test.js` mới, `progress.test.js` thêm schema 3); e2e `album.js` mới (39 mục) + smoke / viet / v2 / kanji / path đạt hết.

## 2.3.1 — 25/11/2026 · Flashcard: mặt trước Kanji, mặt sau hiragana
- Người dùng: "flashcard sẽ phải là dạng mặt trước là kanji mặt sau là hiragana", mặt sau giữ "tất cả các yếu tố trừ việc lặp lại kanji một lần nữa".
- Mặt sau (trang Flashcard + màn học từ của Lộ trình) dùng chung `flashBack` ở `app.js`: **hiragana cỡ lớn** (thay cho Kanji có furigana)
  + Hán Việt · nghĩa tiếng Việt + từ gần nghĩa + câu ví dụ & dịch. Mặt trước: chỉ Kanji, không furigana (`flashFront`).
- Service worker v14. e2e `path.js` kiểm tra 2 mặt thẻ ở cả 2 nơi (mặt sau không có chữ Hán / furigana ở dòng chính, đúng Hán Việt · nghĩa, có ví dụ).

## 2.3 — 25/11/2026 · Lộ trình: học từ trước, rồi ôn bằng mini game tự chọn và câu hỏi
- Người dùng muốn **đẩy flashcard lên trước câu hỏi**: đọc hết từ của chặng rồi mới "đúc" lại bằng câu hỏi và mini game, được **tự chọn mini game**.
- Mỗi chặng có **màn 3 bước** (đánh dấu ✓, bước đang tới lượt viền hồng, Chiikawa nhắc việc tiếp):
  ① **📖 Học từ** — lật thẻ (Đã nhớ → rương flashcard, Chưa nhớ → cuối hàng) hoặc **📋 xem cả danh sách**; từ của câu bạn **từng trả lời sai** lên trước (nhãn "Từng sai").
  ② **🎮 Ôn bằng mini game** (tuỳ chọn) — chọn **Ghép đôi** (10 cặp) hoặc **Đua ghép thẻ** (6 cặp) với từ của chặng; xong game có nút "📝 Làm 20 câu hỏi →".
  ③ **📝 Làm 20 câu** — làm hết là qua chặng (như 2.2), rồi "Tiếp tục →" → "Sang chặng 2: học từ mới trước".
- "▶ Học tiếp lộ trình" và nút chặng trên bản đồ mở màn 3 bước (không vào thẳng câu hỏi). Bước đã xong nhớ theo máy (`n3mondai-local.pathSteps`).
- Sửa lỗi từ 2.1: `store.js` bỏ mất các khoá lạ của `n3mondai-local` khi tải trang → **nguồn từ đã chọn ở trang Kanji bị quên sau khi tải lại**; nay giữ `kanjiSrc` + `pathSteps`.
- Service worker v13. `npm test` 105/105; e2e `path.js` viết lại theo thứ tự mới + smoke / viet / v2 / kanji đạt hết.

## 2.2 — 25/11/2026 · "🧭 Lộ trình học" (P6)
- **Lối học chính mới** `js/pages/path.js` + logic thuần `js/lib/path.js` (test `tests/path.test.js`): 40 chặng 20 câu từ đề bài tập
  (M1 10 · M2 7 · M3 13 · M4 5 · M5 5; id ổn định `p-m1-01`…, không lưu cấu trúc chặng vào dữ liệu).
- Vòng học: **làm 20 câu** (xáo 1 lần, "Làm tiếp?" đúng câu khi tải lại) → kết quả → **📖 học từ của chặng** (từ trả lời sai lên trước, nhãn
  "Bạn vừa sai"; lật thẻ, ♪, ✍️; "Đã nhớ" vào rương flashcard, "Chưa nhớ" xuống cuối hàng, "Bỏ qua, học sau") → màn chuyển tiếp của bạn đồng hành → chặng sau.
  Xong chặng lần đầu: `path[id]`, `daily.path` +1, berry, cây; chặng sau mở (hiệu ứng mở khoá).
- **Chơi tổng hợp** sau khi xong hết chặng một Mondai: Ghép đôi 15 cặp → Trắc nghiệm 10 câu đề dự đoán → Đua ghép 6 cặp; đủ 3 vòng → **🏁 Đã chinh phục**
  (+50 EXP, +50 berry), sang Mondai sau. Hết 5 Mondai → gợi ý Thi thử. Mỗi vòng chơi lại được.
- Trang **Lộ trình**: "Tiếp theo" + nút "▶ Học tiếp lộ trình", thẻ hôm nay (chặng / phút), 5 khối Mondai với chuỗi nút chặng (⭐ % / ▶ đang học / 🔒 khoá).
- **Trang chủ**: thẻ "🧭 Lộ trình học" lên đầu (Mondai x · Chặng y/z, hôm nay chặng / phút / thẻ đến hạn); thẻ "⏱️ Hôm nay" có số chặng.
- **Thanh menu 6 mục** (mọi cỡ màn): Hải đồ · Lộ trình · Luyện tập · Flashcard · Kanji · **☰ Thêm** (Từ điển, Pomodoro & Vườn, Nhật ký, Cài đặt).
- Chế độ làm đề theo đảo và thi thử **giữ nguyên**. Không đổi cấu trúc dữ liệu (path / review đã có từ schema 2); thêm `progress.recordPath`, `recordReview`.
- **Tinh chỉnh UI/UX 2.2 (Gemini 4 Neon):**
  - Tự đóng menu `☰ Thêm` (`#moreMenu`) khi chuyển trang bằng `navigate()`.
  - Làm rõ 1 luồng học chính trên Trang chủ: giữ `▶ Học tiếp lộ trình` là nút chính (`primary`) duy nhất; nút `⛵ Ra khơi: Mondai …` ở Hero chuyển về kiểu nút phụ.
  - Sửa hiệu ứng `.pstage.current` sang tỏa sáng `box-shadow` (đứng yên, dễ chạm hơn); thu gọn `.flash` (`min-height: 210px`) và `.toast` (`border-radius: 14px`) trên mobile; xếp gọn nút `.path-cta` ở màn hình hẹp `≤390px`.
- Service worker v12. `npm test` 105/105; e2e mới `tests/e2e/path.js` + smoke + viet + v2 + kanji đạt hết.

## 2.1.1 — 25/11/2026 · Tinh chỉnh, lọc code thừa và tổ chức lại mã nguồn (Gemini 4 Neon; Claude commit hộ)
- **Tách `public/js/app.js` (1.168 → ~800 dòng):** tách trang **Flashcard & Từ điển** sang `public/js/pages/flash-dict.js` và trang **Nhật ký & Cài đặt** sang `public/js/pages/stats-settings.js` (đăng ký vào `N3App.pages` / `N3App.handlers` đồng nhất với `pomo.js` và `kanji.js`).
- **Lọc code thừa trong `app.js`:** bỏ nhánh xử lý `data-local` (không còn công tắc nào dùng sau bản 2.0) và `setting="goal"` (đã bỏ khỏi giao diện Cài đặt từ 2.0).
- **Gom gọn `public/css/app.css`:** gộp toàn bộ 15+ khối `@media` rải rác về một khu Responsive duy nhất theo thứ tự breakpoint từ lớn xuống nhỏ (`1400 → 1280 → 1180 → 1000 → 900 → 860 → 600 → 490 → 374`, chiều cao `700/600`, `hover: none`, `prefers-reduced-motion`); sửa lỗi `@media(max-width:1400px)` ghi đè `.hud { gap }` trên mobile; gộp bản sửa `header z-index: 6` và `.toast` nằm trên thanh đáy mobile.
- **Hạ tầng E2E:** thêm helper dùng chung `tests/e2e/lib/cdp.js` cho các bài kiểm thử Edge/CDP.
- **Game Ghép đôi (`lib/games.js`, `kanji.js`):** đổi từ lấp cặp mới ngay (dễ lộ đáp án) sang **2 lượt × 5 cặp** — mỗi cặp ghép đúng sẽ biến mất, chỉ khi hết sạch 5 cặp đầu mới hiện 5 cặp còn lại (xáo trộn độc lập 2 cột), xong hết 10 cặp thì hoàn thành.
- Cập nhật `public/index.html` và `public/sw.js` (Service Worker **v11**). `npm test` **101/101** đạt; Playwright kiểm tra lại PC 1366×768 và iOS WebKit 390×844 đạt 0 lỗi console/HTTP.

## 2.1 — 25/11/2026 · Trang "✍️ Luyện Kanji": Tự viết + 2 mini game (P5)
- Người dùng muốn gom mini game và viết Kanji thành **một nhóm tính năng riêng** để luyện chữ ngoài câu hỏi; nút ✍️ Nét viết sau phần đáp án **giữ nguyên**.
- Mục mới **"✍️ Kanji"** trên thanh menu (`js/kanji.js`, CSS riêng `css/kanji.css`). Màn chọn: nguồn từ Mondai 1–5 hoặc 🃏 Rương flashcard, 3 cách luyện:
  - **✍️ Tự viết:** "Viết 5 chữ" (ưu tiên chữ chưa viết / ít sao) + **Bảng chữ** của nguồn (ô màu theo sao 1★/2★/3★, bấm 1 chữ để viết riêng),
    "Đã viết x/y chữ · z chữ 3★". Dùng lại hộp thoại Tự viết của bản 1.7.
  - **🧩 Ghép đôi** (kiểu Duolingo): 10 cặp, 2 cột × 5, 3 tim, cặp mới lấp đúng chỗ trống; sai rung đỏ; chạm thẻ tiếng Nhật thì phát âm (khi bật âm báo).
  - **⏱️ Đua ghép thẻ** (kiểu Quizlet Match): 12 thẻ, đồng hồ 0,1 giây, sai +1 giây; điện thoại 3×4, máy tính 4×3.
  - Loại cặp theo Mondai: M1 Hán tự↔cách đọc, M2 cách đọc↔Hán tự, M3/M5 Hán tự↔nghĩa (rút gọn ≤ 24 ký tự), M4 từ↔từ gần nghĩa. Không có 2 thẻ trùng chữ.
  - Kết thúc: lỗi / sao / thời gian, kỷ lục theo Mondai (`games.match` / `games.race` — đã có sẵn trong schema 2, không đổi cấu trúc dữ liệu),
    EXP (+ berry khi phá kỷ lục Đua ghép), "Từ bị nhầm" → "🃏 Ôn bằng flashcard" (thêm vào rương), "🔁 Chơi lại".
  - Đang chơi game được tính giờ học thực.
- Header 901–1100px: thanh menu 7 mục → chỉ giữ logo (bỏ chữ "Hải Trình N3") để không tràn ngang.
- `lib/games.js` (logic thuần, test `tests/games.test.js`), `progress.recordGame`. Service worker v10. `npm test` 101/101;
  e2e mới `tests/e2e/kanji.js` (chơi trọn 2 game có 1 lần sai, ảnh 390/360/1366 sáng/tối) + smoke + viet + v2 đạt hết.

## 2.0 — 25/11/2026 · Đăng nhập bắt buộc, thiết lập mục tiêu, giờ học thực (P4)
- **Đổi cấu trúc dữ liệu → schema 2** (`progress.js`, `MIGRATIONS[1]`): thêm `profile.onboarded`, `path`, `review`, `games`, `writing`,
  `daily.sec` / `daily.path`, settings mới (`examMonth`, `examYear`, `dailyMin`, `pathPerDay`, `showVi`, `writeHint`). Dữ liệu cũ giữ nguyên;
  `showVi` / `writeHint` của bản 1.6–1.7 (ở `n3mondai-local`) được chép sang settings nên giờ **đồng bộ giữa các máy**.
  Gộp từng phần mới đúng nguyên tắc (đối xứng, idempotent, kết hợp — test 40 cặp ngẫu nhiên). App cũ (1.7.1) gặp schema 2 → chỉ đọc, không ghi đè (có test).
- **Đăng nhập Google bắt buộc** khi mở web lần đầu: hộp thoại chặn (không đóng bằng Esc / bấm ra ngoài), Chiikawa giải thích lý do.
  Lỗi mạng / Firebase lỗi → báo tiếng Việt + "↻ Thử lại". iPhone / app đã cài: popup lỗi thì chuyển sang đăng nhập kiểu chuyển trang (redirect).
  Máy đã có tiến độ → đăng nhập xong báo "Đã chuyển tiến độ". Đăng xuất → quay lại hộp thoại; dữ liệu máy giữ nguyên.
  Máy đã từng đăng nhập mà mất mạng → không bị chặn, vẫn học được. Chỉ bỏ qua bước này khi `FIREBASE_CONFIG = null`.
- **Thiết lập 4 bước** (sau khi đăng nhập, 1 lần; người dùng cũ cũng gặp, điền sẵn giá trị đang có): kỳ thi tháng 7 / 12 + năm ("Còn N ngày"),
  phút mỗi ngày (10 / 15 / 20 / 30 / 45), số chặng lộ trình mỗi ngày (1 / 2 / 3, gợi ý để học xong trước kỳ thi ≥ 30 ngày; lộ trình 40 chặng),
  bạn đồng hành. Có thanh tiến độ, nút Quay lại, phím Enter, phím mũi tên trong nhóm lựa chọn.
- **Cài đặt:** mục "🎯 Mục tiêu học" lên đầu (sửa kỳ thi, phút/ngày, chặng/ngày, xem còn N ngày, nút chạy lại thiết lập), rồi "Tài khoản & đồng bộ".
  Bỏ ô "Mục tiêu mỗi ngày (lượt)". Avatar Google trên header có alt là tên tài khoản.
- **Giờ học thực** (`lib/studytime.js`): chỉ đếm khi tab đang hiện, ở trang làm bài / flashcard / tự viết, và có thao tác trong 60 giây gần nhất.
  Trang chủ: thẻ "⏱️ Hôm nay" có vòng tròn phút / mục tiêu. Nhật ký: ô hoạt động 28 ngày tính theo phút. Đủ mục tiêu → chúc mừng 1 lần/ngày.
  Chuỗi ngày học tính cả ngày chỉ học ≥ 1 phút hoặc chỉ tự viết.
- `lib/plan.js`: ngày thi (Chủ nhật đầu tháng 7 / 12), số chặng, gợi ý nhịp. Tự viết xong chữ → ghi `writing[chữ] = { n, best }`.
- Service worker v9 (thêm `js/lib/plan.js`, `js/lib/studytime.js`, `js/onboard.js`). `npm test` 93/93; e2e mới `tests/e2e/v2.js` + smoke + viet đạt hết.
- Đăng nhập thật cần người dùng thử: `docs/nang-cap-2.0/CHECKLIST-2.0-dang-nhap.md`.

## 1.7.1 — 25/11/2026 · Tự viết: vừa màn hình iPhone Safari / điện thoại nhỏ (đã lên web)
- **Lỗi (báo từ kiểm thử iOS Safari 390×664, có thanh địa chỉ):** 3 nút hàng dưới xuống 2 hàng; lúc đang viết nút "▶ Xem mẫu" bị cắt một nửa; lúc viết xong nút "Chữ tiếp →" khuất hẳn, phải cuộn trong hộp thoại mới thấy.
- **Sửa:** màn hình ≤490px thì 3 nút chia đều 3 cột, không bao giờ xuống hàng (≤374px ẩn biểu tượng, chỉ giữ chữ); màn hình thấp ≤700px thì khung vẽ co theo chiều cao (`100svh`), tab và gợi ý gọn hơn; ≤600px khung tối thiểu 176px.
- Khối "viết xong" dùng chung kiểu hàng nút. Service worker v8.
- E2E thêm 390×664 và 360×640: 1 hàng nút, không cuộn, "Chữ tiếp →" nằm trong vùng nhìn thấy. Đo thêm 375×600 và 320×568: không nút nào bị cắt chữ, không cuộn.

## 1.7 — 25/11/2026 · Khung tự viết Kanji (P3) (đã lên web)
- **Hộp thoại Nét viết có 2 tab:** "👀 Xem nét" (hoạt ảnh như cũ) và "✍️ Tự viết". Từ có nhiều Kanji thì hiện "Chữ 1/2" và nút ‹ › để chuyển chữ.
- **Khung vẽ:** canvas vuông có lưới 田 mờ, nét vẽ rõ theo devicePixelRatio, rộng tối đa 320px trên điện thoại và 360px trên máy tính (màn hình thấp thì tự thu nhỏ).
  Vẽ được bằng chuột, cảm ứng và bút (Pointer Events); trang không cuộn khi đang vẽ; nét mượt (nối quadratic).
- **Chấm từng nét khi nhấc tay** (`js/lib/stroke-match.js`): đúng thì nét được vẽ lại bằng nét chuẩn KanjiVG kèm số thứ tự; sai thì nét đỏ mờ dần, khung rung nhẹ
  (thiết bị cũng rung nếu bật "Rung khi trả lời sai") và có báo lý do (sai vị trí / thứ tự, sai hướng, sai hình dạng, quá ngắn). Sai 3 lần cùng một nét thì tự chớp hoạt ảnh nét đúng.
- **3 mức gợi ý:** Mẫu mờ / Gợi ý nét / Không gợi ý. Lựa chọn được nhớ riêng trên máy này (`n3mondai-local.writeHint`).
- **Nút:** ↶ Hoàn tác (Ctrl+Z), 🗑 Viết lại, ▶ Xem mẫu. Xong chữ thì hiện số lỗi và sao (0 lỗi 3★, ≤2 lỗi 2★, còn lại 1★), có thông báo cho trình đọc màn hình.
- **Lối vào:** nút ✍️ ở flashcard mở thẳng tab Tự viết; mỗi kết quả Từ điển có Kanji có thêm nút "✍️ Tự viết". Khi mất mạng mà chưa có dữ liệu nét thì báo lỗi dễ hiểu.
- **Ghi nhận:** trường mới `w` trong thống kê ngày (số chữ viết xong, tính riêng từng thiết bị); test chuẩn hoá và gộp dữ liệu.
- Service worker v7 (thêm `js/lib/stroke-match.js`). `npm test` 80/80; e2e mới `tests/e2e/viet.js` (chuột và cảm ứng, 390×844 và 1366×768, sáng/tối) đạt hết; smoke cũ đạt hết.

## 1.6.2 — 25/11/2026 · Sửa lỗi giao diện PC, Android & iOS qua kiểm thử Playwright (đã lên web)
- **Header mobile (iOS 390px & Android 360px):** thu gọn khoảng cách, cỡ chữ logo và nút HUD ở `≤490px` → hết tràn ngang 8–11px (không còn cắt viền nút Dark mode).
- **Nút nổi Pomodoro (`.pomo-fab`):** ẩn trên trang `home` (đã có thẻ Pomodoro lớn) để không đè lên nút Tạm dừng / Mở phòng tập trung; thu gọn FAB và tăng `padding-bottom` vùng nội dung trên mobile khi đang chạy.
- **Tab `Pomodoro` ở thanh điều hướng đáy:** giữ `display: block` cho `.nav-icon` khi `body.pomo-on` để không bị lệch sang nằm ngang so với 5 tab còn lại.
- **Chống tự zoom trên iOS Safari:** đặt `font-size: 16px` cho ô tìm kiếm Từ điển và các `<select>` Pomodoro trên mobile (`≤900px`).
- **Hero banner trên mobile:** tăng `padding-bottom` và giữ chiều cao vùng `.scene` để nút bấm không đè che hình thuyền Chiikawa.
- **Tinh chỉnh nhỏ:** ẩn gợi ý phím tắt bàn phím PC (`.kbd-hint`) trên thiết bị cảm ứng (`hover: none` / `pointer: coarse`); thêm `white-space: nowrap` cho `.brand small` trên PC để không rớt lẻ chữ `N3`; tăng vùng chạm `label.inline` (checkbox Pomodoro) lên `44px`.
- Service worker v6. Kiểm thử lại đạt 0 lỗi JS/overflow trên PC 1440×900, Android 412px/360px và iOS WebKit 390px; `npm test` 65/65.

## 1.6.1 — 25/11/2026 · Dòng dịch câu nổi bật hơn (chưa lên web)
- Người dùng: bỏ "VN" (Windows không vẽ cờ 🇻🇳), ghi "Dịch câu", làm nổi bật hơn.
- Dòng dịch thành khung nền hồng nhạt, vạch hồng bên trái; nhãn **"Dịch câu →"** màu hồng đậm, chữ dịch in đậm, 15px, màu chữ chính.
  Áp dụng ở trang làm bài, trang Kết quả, Nhật ký "Câu hay sai". Service worker v5.

## 1.6 — 25/11/2026 · Bản dịch tiếng Việt cho câu đề (chưa lên web)
- **Phần A (dữ liệu):** `scripts/dich-cau-de.json` có bản dịch cho đủ 1.272 câu (M3 dịch câu đã điền đáp án, M5 dịch câu đúng).
  Duyệt qua Excel: `npm run dich:xuat` → `tai-nguyen/duyet-dich.xlsx`, `npm run dich:nhap` đọc lại. `npm run data` chỉ gắn `q.vi` cho câu đã duyệt.
- **Phần B (hiển thị):** sau khi trả lời, dưới câu hỏi hiện dòng "🇻🇳 …" (chữ nhỏ, màu muted, `lang="vi"`); Mondai 5 ghi "Câu ④: …".
  Trước khi trả lời không hiện ở đâu cả (kể cả vùng announce). Thi thử: chỉ hiện ở trang Kết quả.
  Cũng hiện ở danh sách "Câu cần ôn" của trang Kết quả và "Câu hay sai" ở Nhật ký. Ôn câu sai / câu đánh dấu dùng trang làm bài nên tự có.
- Cài đặt: "Hiện bản dịch câu đề" (mặc định bật, kèm số câu đã duyệt), lưu riêng máy này (`n3mondai-local.showVi`).
- E2E: gắn bản dịch giả cho câu dài nhất M3/M5, kiểm tra trước/sau khi trả lời, thi thử, công tắc; chụp 390×844 và 1366×768, sáng/tối.
- Người dùng duyệt đủ 1.272/1.272 câu (sửa 119 câu) → dữ liệu `f50abee030`.
- Service worker v4.

## 1.5 — 23/11/2026 · Furigana nằm trên chữ ở mọi chỗ hiện cách đọc
- Lỗi người dùng báo: phần giải thích hiện "転ぶ ころ(ぶ)": cách đọc nằm ngang hàng, còn dấu ngoặc.
- `js/lib/ruby.js`: thêm `alignWord` / `readingRuby` (căn cách đọc theo cấu trúc ngoặc: 転[ころ]ぶ, 受[う]け付[つ]ける, ～限[かぎ]り,
  一般[いっぱん](に); không căn được → một khối furigana cho cả từ, bỏ ngoặc) và `targetRuby` (Mondai 1: từ được hỏi có furigana = phương án đúng).
  Quét dữ liệu thật: 954 từ + từ gần nghĩa và mọi câu Mondai 1 đều căn được.
- Thay ở: giải thích sau khi trả lời (tiêu đề từ, từ gần nghĩa Mondai 4), mặt sau flashcard, Từ điển, "Đáp án đúng" Mondai 1
  (hiện 転んで có ころ trên 転 thay vì chỉ kana), Nhật ký (câu hay sai, cặp dễ nhầm Mondai 1).
- CSS: tiêu đề từ (`.head`) luôn có furigana (kể cả khi tắt ふ) màu hồng, ~0.45em sát chữ; furigana tối thiểu 10px (trước đây ~7px ở dòng "Đáp án đúng" trên máy tính).
- Test: `tests/ruby.test.js` (5 test, 25+ trường hợp), smoke e2e thêm 2 kiểm tra; `shot-mobile.js` nhận `--size=WxH --dark --flash`.
- Service worker v3.

## 1.4 — 20/11/2026 · Điện thoại: chữ Nhật to hơn, furigana sát chữ
- Chỉ màn hình ≤600px: câu hỏi 24→28px, phương án 20→23px, câu Mondai 5 17→19px, ví dụ 18–19px; furigana .42→.5em và kéo xuống sát Hán tự
  (Klee One có khoảng trống phía trên lớn). Máy tính không đổi.
- `tests/e2e/shot-mobile.js`: chụp phóng to phần làm bài trên điện thoại để soát furigana / cỡ chữ.

## 1.3 — 20/11/2026 · Furigana trên Hán tự
- `npm run data` tính sẵn furigana cho mọi câu hỏi / phương án / ví dụ / từ gần nghĩa bằng **kuromoji** (devDependency, chạy khi build)
  → `public/data/furigana.json` (3.624 câu/cụm, ~300 KB). Ghi đè bằng cách đọc chắc chắn: đáp án đề (Mondai 1: từ được hỏi;
  Mondai 2: phương án đúng), cách đọc trong sheet từ vựng (chỉ ở đúng ranh giới từ). Mondai 1: kuromoji khớp đáp án 307/310.
- Web (`js/lib/ruby.js`): furigana dạng <ruby>; **không lộ đáp án**: Mondai 1 ẩn furigana của từ gạch chân, Mondai 2 ẩn furigana
  các phương án — hiện sau khi trả lời. Nút **ふ** (phím R) và Cài đặt để bật / tắt; mặc định bật.
- Service worker v2 (thêm ruby.js, furigana.json).

## 1.2 — 20/11/2026 · Bước 5: ôn câu sai / đánh dấu, PWA, giọng nữ, biểu đồ
- **Ôn tập** (trang Luyện tập): "👾 Câu sai cần ôn" (lần làm gần nhất còn sai, làm đúng lại thì tự ra khỏi danh sách) và
  "🔖 Câu đã đánh dấu" (tối đa 20 câu mỗi lượt). Nút 🔖 khi làm bài (phím F) và trong danh sách câu sai ở trang Kết quả.
- **PWA**: `manifest.webmanifest`, biểu tượng Chiikawa (`favicon.svg`, `icons/*.png`), `sw.js` (file web: mạng trước, mất mạng dùng bản lưu;
  font / Firebase SDK / nét viết KanjiVG: dùng bản lưu, tải ngầm — chữ nào đã mở thì xem lại được khi mất mạng). Test `tests/pwa.test.js`
  bảo đảm danh sách tải sẵn khớp index.html.
- **Giọng đọc**: tự ưu tiên giọng nữ tiếng Nhật tự nhiên (Nanami, Kyoko, O-Ren, Google 日本語…), `js/lib/voice.js` có test; vẫn chọn tay được.
- **Nhật ký**: biểu đồ "Tiến bộ 30 ngày" (cột chồng đúng / sai, chú thích, tooltip, bảng số liệu; màu kiểm tra CVD cả sáng & tối),
  lọc "Câu hay sai" theo Mondai.

## 1.1 — 20/11/2026 · Font Klee One, thông báo lỗi đăng nhập
- Chữ tiếng Nhật dùng font **Klee One** (Google Fonts, 400/600) theo yêu cầu người dùng; BIZ UDMincho chỉ còn là font dự phòng hệ thống.
- Lỗi `auth/configuration-not-found` (chưa bật Firebase Authentication) có hướng dẫn tiếng Việt.

## 1.0 — 20/11/2026 · Lưu tiến trình nhiều lớp + Firebase, lên web lần đầu
Web: https://jlpt-n3-mondai.web.app (Firebase project `jlpt-n3-mondai`, gói Spark)
Sao lưu bản trước (0.2): `_backup/v0.2-truoc-buoc4-luu-tien-trinh-2026-11-20/`
- **Progress bundle `schema: 1`** (`public/js/lib/progress.js`): từng câu (lần làm / đúng / phương án chọn sai / lần cuối / đánh dấu),
  SRS từng từ, điểm cao nhất + lịch sử 30 lần của từng đề và thi thử, phiên đang làm dở (kèm đồng hồ), thống kê ngày
  (câu, đúng, thẻ ôn, pomodoro, EXP, berry, cây, phân bón), cài đặt (theme, giọng đọc, âm thanh…).
- Gộp đối xứng + idempotent + kết hợp (bộ đếm tách theo thiết bị, gộp bằng max; giá trị đơn: bản mới nhất thắng); có test 40 cặp ngẫu nhiên.
  Đổi schema sau này: tăng `SCHEMA` + thêm hàm `MIGRATIONS`; dữ liệu schema mới hơn app → báo lỗi, không ghi đè.
- Tự lưu localStorage (`n3mondai-progress`, debounce 0,4 s, lưu ngay khi ẩn / đóng trang). Mở lại → hộp thoại **"Làm tiếp?"**.
- Chuyển dữ liệu từ bản mẫu (`chiikawa-haitrinh-n3-v1`) và bản tạm Bước 3 (`n3mondai-tam-v0`): chỉ đọc, không sửa / xoá khoá cũ.
- Xuất / nhập `.json`: nhập = gộp (cả file "Xuất tiến độ" của bản mẫu).
- Đồng bộ Firebase: đăng nhập Google, Firestore `users/{uid}` (transaction đọc → gộp → ghi), nhận thay đổi thiết bị khác,
  mất mạng vẫn học, có mạng tự gửi. `firestore.rules`: mỗi người chỉ đọc/ghi tài liệu của mình.
- Giao diện: chip ☁️ trạng thái đồng bộ, mục "Tài khoản & đồng bộ" trong Cài đặt, chọn giọng đọc, lịch sử thi thử / số lần làm mỗi đề.
- `npm run deploy` (hosting + firestore rules), `npm run e2e` (smoke test Edge headless).

## 0.2 — 20/11/2026 · Tách file HTML mẫu thành web tĩnh (chưa lên web)
- `public/index.html` + `css/app.css` (giữ nguyên CSS bản mẫu) + `js/` (JS thuần, không build); logic thuần `js/lib/` (util, romaji, srs, quiz) có test.
- Đảo = Mondai, mỗi đảo có danh sách đề (Bài tập / Đề thi cũ + Đề dự đoán), trộn 10 câu ngẫu nhiên; sao đảo = trung bình điểm cao nhất các đề.
- Đảo Tứ Hoàng = thi thử như đề thật: 35 câu (8/6/11/5/5), 30 phút.
- Giải thích sau khi trả lời từ từ vựng đã nối (đọc, Hán Việt, nghĩa, ≒, ví dụ); **✍️ Nét viết Kanji** (KanjiVG) như app Luyện Kanji.
- Bỏ "Nhập file Excel" của bản mẫu (người dùng duyệt). Điện thoại: nút Pomodoro nổi chỉ hiện khi đang chạy; tự cuộn tới phần giải thích.

## 0.1 — 20/11/2026 · Dữ liệu Excel → JSON
- `scripts/build-data.js` (`npm run data`) → `public/data/` (mondai1–5.json, tong-hop.json, index.json). Id câu ổn định `m3-de05-q2`, `th-de22-q1`.
- Bỏ chữ Hàn (tên đề → "Đề thi cũ NN" / "Đề dự đoán NN"), chuẩn hoá chỗ trống, tách năm, gộp từ trùng, nối câu ↔ từ vựng (1021/1272 câu).
- Đính chính qua `scripts/dinh-chinh.js` (không sửa Excel): bỏ 3 câu Mondai 2 có 2 đáp án trùng; sửa câu th-de42-q8 (何でも→何も);
  sửa Hán Việt / nghĩa: 生産, 成長, 販売 ×2, 原料, 気が長い, 食器, câu dịch そろそろ.
