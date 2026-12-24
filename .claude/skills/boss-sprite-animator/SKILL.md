---
name: boss-sprite-animator
description: "Quy trình khép kín tạo bộ sprite animation frame-by-frame cho nhân vật & Boss (mặc định Chiikawa × One Piece tả thực cao): luôn phỏng vấn bằng /grill-me, chốt Art-Style + tính cách & biểu cảm nhân vật, viết prompt img2img từng frame, tách nền 2-pass defringe + soi nền xanh navy, chuẩn hóa canvas 1px=1px (Boss 1.1× Hero) và ráp animation fit mọi hệ điều hành."
---

# Boss Sprite Animator — Quy Trình Tạo Sprite & Animation Frame-by-Frame

Skill này gom toàn bộ quy trình đã kiểm chứng thực tế để sản xuất sprite animation 2D đồng nhất cho mọi Hero (Mũ Rơm), Boss (T2–CN) và NPC Cameo.

## Quy tắc cốt lõi (BẮT BUỘC TUÂN THỦ)

0. **LUÔN SCAN KHO TÀI NGUYÊN GOOGLE DRIVE TRƯỚC KHI HỎI HOẶC GEN ELEMENT:**
   - Kho tổng chứa toàn bộ tài nguyên ảnh của dự án: **`AI Gen (Onepiece APP)`** — `https://drive.google.com/drive/folders/1yQzkRsYruDQgQ8roZuICrC5-9TGYzxQd`
     - 4 nhánh gốc đã xác minh (22/12/2026):
       - `Nhân vật/` (`1vJ5vOKK0XJ5nU5uVLT6-Y-luOl7Qlkld`) — gồm `01. Mũ rơm Crew/`, `02. Boss/`, `03. NPC Hỗ trợ/` (chứa `NPC Booster/` & `Spirite Booster/` `1QqdZbrBjXOfii07_ggW55VdpKsOWq1DO`).
       - `Nhà hàng Sanji/` (`1VC4pYD3XQ8-Sj-imy2XayrhBT4it4xNv`).
       - `Item/` (`1MwG-fJFZ3uIXFFqfM8q__dIo-vtwABtk`) — 7 nhánh con: `Các hòn đảo/`, `Các nút/`, `Process Cây/`, `Streak học/`, `Thuyền + Nền/`, `Trái ác quỷ/`, `Lưu trữ/`.
       - `Battle/` (`1qn0Y8efmn41dPfRjhHrgSaX9PbTPlgYi`) — 3 nhánh: `01. Animation/`, `02. Battle Stage/`, `Processed/`.
     - Ngoài kho tổng: `Font chữ/` (`1UqTPyoK4bYdVIu7XgSLTZJKxzxSEUkoo`).
   - Trước mỗi yêu cầu liên quan tới element/sprite/UI/VFX, **bắt buộc quét lại kho Drive này** để kiểm tra file mới cập nhật hoặc thay đổi tổ chức thư mục, tránh gen trùng ảnh đã có sẵn.
1. **LUÔN LUÔN bắt đầu bằng `/grill-me` (hỏi từng câu một bằng `ask_question`, có gợi ý `(Recommended)`):**
   - **Tuyệt đối không tự ý viết prompt hay gen ảnh ngay** khi chưa hỏi rõ 3 trụ cột: **(1) Art-Style**, **(2) Tính cách & Biểu cảm đặc trưng của nhân vật**, và **(3) Phạm vi số frame & chiêu thức**.
   - Nếu có câu hỏi có thể tự kiểm tra từ file dự án (danh sách nhân vật, lore, ảnh sẵn có), hãy tự đọc trước rồi mới hỏi người dùng những quyết định thiết kế thật sự.
2. **ĐẶC BIỆT NHẤN MẠNH Bản chất Tính cách, Biểu cảm Cực đại & Khóa Đồng nhất Đôi mắt (Personality Core + Max Expression + Eye Consistency Lock):**
   - **Bản chất tính cách (Personality Core):** Mỗi frame (kể cả khi đang tung chiêu hay bị đánh) đều phải toát ra đúng **bản chất & khí chất gốc** của nhân vật trong One Piece — không bao giờ vẽ chung chung một kiểu mặt giống nhau cho các nhân vật khác nhau:
     - *Luffy S1:* ngây thơ máu lửa, gầm hô hết mình, cười toe toét `^ ^` mãn nguyện.
     - *Buggy / Caesar:* phô trương hèn nhát hài hước → ăn đòn là hoảng loạn khóc nhè, nước mắt nước mũi ròng ròng.
     - *Zoro / Crocodile / Doflamingo:* lạnh lùng kiêu ngạo / lì lợm → ăn đòn chỉ nghiến răng bực tức, cau mày nổi gân chứ **tuyệt đối không khóc nhè**.
     - *Enel:* kiêu ngạo thần thánh → `Hurt 1` bắt buộc là *Enel Face* kinh điển (mắt trợn lồi, hàm rớt, lưỡi thè phiên bản Chiikawa).
     - *Sanji:* lịch lãm hào hoa kiểu đầu bếp quý ông (lông mày xoắn đặc trưng), chiến đấu chỉ dùng chân.
     - *Chopper:* ngây thơ dễ hoảng hốt, ăn đòn rưng rưng cực đáng yêu nhưng hồi thế lại dũng cảm.
     - *Big Mom / Kaido:* uy áp Tứ Hoàng áp đảo, nổi điên cực gắt nhưng lúc K.O. vẫn giữ nét hài Chiikawa.
   - **Khóa đồng nhất đôi mắt (Eye Consistency Lock — BẮT BUỘC ghi rõ trong mọi prompt):**
     - Mọi frame của cùng 1 nhân vật **phải giữ 100% cùng một thiết kế đôi mắt từ ảnh gốc `Idle`**: hình dáng mắt, kích thước tròng đen, màu đồng tử/mống mắt, số lượng & vị trí điểm sáng (catchlight), độ dày hàng mi/lông mày.
     - Chỉ thay đổi **độ mở mí mắt, góc nghiêng lông mày và sắc thái cảm xúc** — không để AI tự đổi sang kiểu mắt khác giữa các frame.
     - **Quy tắc riêng cho nhân vật đặc biệt:**
       - *Đeo kính (vd: Doflamingo đeo kính mát hồng):* giữ nguyên kính ở mọi frame (`Hurt 1` chỉ bật lệch/nứt nhẹ chứ không tháo hẳn; chỉ lộ mắt xoáy ốc qua tròng kính nứt khi `K.O.`).
       - *Bộ xương không mắt thịt (vd: Brook):* luôn giữ hốc mắt xương đen rỗng đặc trưng, đẩy biểu cảm qua góc nghiêng xương mày, hàm răng & linh hồn xanh bay ra khi trúng đòn.
     - **Chỉ cho phép phá khóa mắt ở 2 ngoại lệ có chủ đích:** (a) Frame `K.O.` dùng mắt xoáy ốc (`swirling spiral dizzy eyes`), và (b) Gag mặt kinh điển của lore (như `Enel Face` ở `enel-hurt-1`).

---

## Quy trình 5 bước khép kín

### Bước 1: Phỏng vấn `/grill-me` — Chốt Art-Style, Tính cách & Phạm vi

Hỏi người dùng **từng câu một** bằng `ask_question`:

1. **Câu 1 — Chốt Art-Style:**
   - **Preset mặc định (Recommended):** **High-Detail Chiikawa × One Piece Anime Movie**
     - Link Gemini Shared Style chuẩn của dự án:
       `https://gemini.google.com/shared-style/11274715-9a9c-4f29-b0d4-a7ce40ce6799.j--bEDfSsRHTs_d8PUNOtw`
     - Đặc trưng thị giác: thân thú bông tròn mũm mĩm tỉ lệ `1.5-head`, tai tròn nhỏ (nếu phù hợp nhân vật), má hồng đào gạch chéo, mắt hổ phách/nâu đậm lấp lánh đa tầng, nét mực nâu đậm vẽ tay tinh tế, màu nước pastel kết hợp đổ bóng 3D mềm (`soft volumetric cel-shading`), viền sáng nắng ấm (`warm sunlit rim light`), chất liệu tả thực rõ nét (sợi rơm đan, nếp gấp vải, cúc đồng sáng, vân kim loại).
   - Hỏi người dùng: giữ Preset mặc định + Gemini Shared Style trên, hay muốn điều chỉnh/đổi sang Art-Style khác?
2. **Câu 2 — Chốt Tính cách, Giai đoạn Cốt truyện (Lore) & Bảng Biểu cảm:**
   - Nhân vật thuộc giai đoạn nào? *(Rất quan trọng để tránh sai lore — ví dụ Luffy Stage 1 trước Timeskip KHÔNG có Haki đỏ-đen, chỉ có tay cao su màu da tự nhiên).*
   - Chiêu thức đặc trưng + đạo cụ đi kèm là gì?
   - Đẩy biểu cảm từng trạng thái (`Idle`, `Atk 1..3`, `Hurt 1..2`, `Recover`, `Rage`, `K.O./Win`) mạnh tới mức nào?
3. **Câu 3 — Chốt phạm vi & nơi lưu sản phẩm:**
   - Xuất bộ prompt CSV, gen trực tiếp hay tách nền & ráp vào demo?
   - Lưu trong `C:\Users\tranv\Downloads\` (sandbox thử nghiệm) hay tích hợp vào `public/img/` của repo?

---

### Bước 2: Viết Prompt từng Frame (Quy tắc img2img đồng nhất 100%)

Đọc kho mẫu chi tiết tại `references/prompt-templates.md`. Luôn tuân thủ 5 nguyên tắc:

1. **Master Reference First:** Luôn gen **Frame 0 (`Idle`) trên nền trắng phẳng `#FFFFFF`, không bóng sàn, không chữ, không bối cảnh thừa** trước. Dùng chính ảnh `Idle` sạch này làm **ảnh tham chiếu duy nhất (`img2img`)** cho tất cả các frame còn lại của nhân vật đó.
2. **Hướng nhìn cố định:**
   - **Hero (Mũ Rơm) & NPC Cameo:** luôn quay mặt sang **PHẢI (`FACING RIGHT`)**.
   - **Boss (T2–CN):** luôn quay mặt sang **TRÁI (`FACING LEFT`)**.
3. **Tỉ lệ khung hình theo hành động:**
   - **`16:9` (ngang rộng):** dùng cho chuỗi tung chiêu có vươn xa / bắn đạn / kéo giãn (`Atk 1`, `Atk 2`, `Atk 3`) để tay/vũ khí vươn chạm tận Target mà không làm co nhỏ thân nhân vật.
   - **`1:1` (vuông):** dùng cho `Idle`, `Hurt 1`, `Hurt 2`, `Recover`, `Rage`, `K.O.`, `Win`, NPC Cameo.
4. **Bộ frame chuẩn đầy đủ (2 chiều):**
   - **Hero (8 frame):** `Idle`, `Atk 1` (lấy đà), `Atk 2` (tung chiêu 16:9 chạm Target), `Atk 3` (thu tay/hồi thế), `Hurt 1` (trúng đòn văng lùi), `Hurt 2` (loạng choạng choáng), `Recover` (gượng dậy bực tức chỉnh trang phục), `Win` (ăn mừng thắng).
   - **Boss 1-Phase (9 frame — T2→T7):** `Idle`, `Atk 1` (lấy đà phản đòn), `Atk 2` (tung chiêu 16:9 chạm Hero), `Atk 3` (thu tay cười khẩy), `Hurt 1` (trúng đòn văng nhấc chân), `Hurt 2` (ôm người/loạng choạng cực hài), `Recover` (tức tối chỉnh mũ/vũ khí), `Rage` (dưới 50% HP hoặc ăn CRIT — bốc khói nổi gân), `K.O.` (nằm bẹp mắt xoáy ốc u cục).
   - **Boss Cuối Tuần 2-Phase (19 frame — CN · Tứ Hoàng Kaido):**
     - *Phase 1 (`100% → >50% HP`, Dạng Người · 7 frame):* `p1-idle`, `p1-atk-1..3` (Raimei Hakke `16:9`), `p1-hurt-1..2`, `p1-recover` *(không cần Rage/K.O.)*.
     - *Chuyển Phase (`≤ 50% HP` · 3 frame Transform `1:1`, tổng `~660ms` kèm chớp sấm tím & banner `⚡ PHASE 2: RỒNG XANH THỨC TỈNH!`):* `transform-1` (gầm tụ sét & mây lửa) → `transform-2` (bùng sáng hóa vảy rồng giữa xoáy mây) → `transform-3` (Rồng Xanh gầm vang lộ diện).
     - *Phase 2 (`≤ 50% → 0% HP`, Dạng Rồng Xanh · 9 frame):* `p2-idle`, `p2-atk-1..3` (Bolo Breath `16:9`), `p2-hurt-1..2`, `p2-recover`, `p2-rage` (`≤ 25% HP` hoặc ăn CRIT), `p2-ko`.
   - **NPC Cameo (3 frame):** `Enter` (nhảy lướt vào), `Cast` (tung Booster phát sáng), `Exit` (chào kiểu cool rút lui).
5. **Khóa sạch nền trong suốt:** Mọi prompt phải chốt rõ `isolated on a completely transparent background (true PNG alpha transparency, zero background fill, no white box, no fake checkerboard pattern, no floor shadow, and no text)`. *(Bước 3 vẫn giữ kiểm tra trên nền xanh navy `#183458` & defringe nếu model xuất ảnh còn sót nền hoặc viền halo).*

---

### Bước 3: Tách nền thông minh & Soi lỗi trên nền xanh navy (`#183458`)

Dùng script chuẩn tại `scripts/process-sprites.ps1`. Không bao giờ bỏ qua bước soi nền tối:

1. **Exterior Flood-Fill:** Xóa nền trắng từ 4 biên ngoài (`whiteMin = 224`, độ lệch màu `max-min <= 26`; dùng `216` nếu ảnh K.O. có bóng xám nhạt dưới sàn).
2. **Seed thủ công các lỗ trắng kín (Enclosed White Holes):** Các khe giữa tóc–má, kẽ ngón tay–dao găm, gầm mũ rơi sẽ không thông với biên ngoài → truyền tọa độ `% (x, y)` chính xác vào tham số `seeds` để xóa sạch mà **tuyệt đối không ăn lẹm vào găng tay trắng, khăn cổ, sọ mũ, mắt sáng hay cục khói**.
3. **2-Pass Halo Defringe (2px):** Chạy 2 vòng làm sạch pixel bán trong suốt ở viền tiếp giáp nền để không bị viền răng cưa trắng khi đặt lên nền trời/biển/tối.
4. **Kiểm định bắt buộc trên nền xanh navy đậm (`#183458`):** Xuất contact sheet nền `#183458` và đọc trực quan bằng `read_file` — chỉ bàn giao khi **0% đốm trắng sót** và **0% chi tiết trắng bị ăn lẹm**.

---

### Bước 4: Chuẩn hóa Canvas & Khóa tỉ lệ `1px = 1px`

Áp dụng quy chuẩn cố định cho toàn bộ hệ thống để mọi nhân vật đứng cạnh nhau luôn cân đối tuyệt đối:

| Vai trò | Canvas (`W × H`) | Chiều cao thân chuẩn | Tỉ lệ vs Hero | Đường chân `groundY` | Quy tắc căn |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Hero (Mũ Rơm)** | `1248 × 512` | **`400 px`** | **`1.0×`** | `482 px` | `anchorX = 500px` (đo tâm 12% vùng bàn chân đáy để tay vươn dài không kéo lệch thân) |
| **Boss Thường (T2–T6)** | `540 × 512` *(1248×512 cho Atk)* | **`440 px`** | **`1.1×`** | `482 px` | Dùng **`fixedScale` cố định** qua mọi frame để mũ bay / khói bốc không làm teo thân Boss |
| **Boss Tứ Hoàng (T7–CN)** | `580 × 512` *(1248×512 cho Atk)* | **`460 px`** | **`1.15×`** | `482 px` | Tạo uy thế Tứ Hoàng nhưng vẫn thoáng dưới 2 box Pokémon |
| **NPC Cameo** | `512 × 512` | **`390 px`** | **`0.98×`** | `482 px` | Căn giữa theo trọng tâm thân |

> *Ghi chú:* Riêng frame `Hurt 1` (bị đấm văng nhấc chân khỏi đất) đặt `groundY = 458..462px` (nhấc bổng ~22px) để tạo cảm giác lực tác động thật.

---

### Bước 5: Ráp Animation & Fit Đồng Bộ Mọi Hệ Điều Hành

1. **Khóa `1px = 1px` bằng chiều cao chung trên CSS:**
   - Sân đấu `.arena` khóa `aspect-ratio: 16 / 6.7` (mobile hẹp `16 / 7.8`).
   - Cả `.luffy-stage` và `.boss-stage` đặt **chung `height: 66%; width: auto;`** + `aspect-ratio` đúng tỉ lệ canvas (`1248/512` và `540/512`) → tỉ lệ `Boss = 1.1× Hero` và điểm chạm của cú đấm **khớp 100% từ iPhone 390px đến màn hình 4K**.
   - Đặt bóng đổ oval mờ cố định trên sàn gỗ dưới chân 2 nhân vật, tâm Hero ở `~25%` trái và tâm Boss ở `~74%` trái.
2. **Timeline 2 chiều đồng bộ nhịp câu hỏi JLPT N3 (`~500ms` chuyển câu):**
   - `0ms → 140ms`: Người tấn công `Atk 1` (lấy đà) · Người thủ `Idle`
   - `140ms → 300ms`: Người tấn công `Atk 2` (chạm Target + Hit Spark + số DMG + rung sân) · Người thủ `Hurt 1`
   - `300ms → 440ms`: Người tấn công `Atk 3` (thu tay/hồi thế) · Người thủ `Hurt 2`
   - `440ms → 570ms`: Người thủ `Recover` (hoặc `Rage` nếu HP ≤ 50% / CRIT, hoặc `K.O.` nếu HP = 0) → về `Idle`
   - **`500ms`:** Tự động chuyển câu hỏi JLPT N3 tiếp theo ngay trong lúc 2 nhân vật kết thúc động tác hồi thế!
3. **Chuẩn Cross-OS (PC, macOS, Android, iOS/iPadOS):**
   - Preload tất cả frame xếp chồng (`opacity`/`visibility`) với `decoding="sync"` → **0ms nhấp nháy** trên Safari iOS & Chrome Android.
   - `min-height: 100dvh`, `env(safe-area-inset-*)`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, touch target nút đáp án `≥ 44px`, thêm `?v=N` khi cập nhật ảnh để tránh cache cũ.
