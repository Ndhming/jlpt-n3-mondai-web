# HƯỚNG DẪN SỬ DỤNG — APP LUYỆN KANJI 漢

App học từ vựng Kanji trên trình duyệt: trắc nghiệm, luyện gõ, Nghĩa → Kanji, nghe phát âm,
**ôn tập ngắt quãng (SRS)**, mục tiêu ngày, thống kê và nét viết.
Tiến trình **tự lưu sau mỗi câu** và **tự đồng bộ bằng tài khoản Google** giữa các thiết bị.

---

## 1. Mở app

### Trang web (máy tính & điện thoại)
**https://kanji-quiz-6b8f4.web.app**

### Cài lên màn hình chính (như một app)
- **iPhone / iPad:** mở link bằng **Safari** → nút **Chia sẻ** (ô vuông có mũi tên) → **Thêm vào Màn hình chính** → **Thêm**.
- **Android:** mở bằng **Chrome** → menu ⋮ → **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**).
- **Máy tính (Chrome / Edge):** bấm biểu tượng cài đặt ở cuối thanh địa chỉ.

App mở toàn màn hình, có biểu tượng 漢 riêng, và **học được khi mất mạng** (sau lần mở đầu tiên có mạng).
Khi mất mạng, tiến trình vẫn được lưu trên máy và tự gửi lên đám mây khi có mạng lại.

Lưu ý trên iPhone: app cài trên màn hình chính có bộ nhớ **riêng**, tách khỏi Safari.
Mở app lần đầu, hãy **đăng nhập Google** để tải tiến trình từ đám mây về.
Link cũ `…/typing` vẫn dùng được. Link này mở thẳng chế độ **Gõ**.

### Chạy trên máy (khi đang sửa app)
```
npm start
```
Lệnh này chạy `npx serve public -l 3000`. Sau đó mở **http://localhost:3000**.
Không mở trực tiếp file `index.html` (`file://`): trình duyệt chặn tải bộ từ và đăng nhập Google.

---

## 2. Hôm nay học gì?

Bấm **🎯 Hôm nay** trên thanh trạng thái (điện thoại: nút **Hôm nay** ở thanh dưới đáy) để xem lộ trình:

1. **Ôn từ đến hạn**: bấm **Ôn ngay**. Nếu từ đến hạn nằm ở bộ khác, bấm **Chọn bộ**.
2. **Học đề**: bấm **Học Đề #N**, hoặc **Tiếp tục** nếu đang làm dở.
3. **Xong mục tiêu**: chuỗi ngày 🔥 tăng thêm 1.

Trên điện thoại, cửa sổ này tự mở ở lần đầu mở app mỗi ngày (khi chưa đạt mục tiêu).
Trên máy tính (màn hình rộng từ 1024px), lộ trình luôn hiện ở **cột bên phải**, kèm **từ vừa làm sai** và **nét viết** của từ đang hỏi.

---

## 3. Chọn bộ từ / chủ đề

Bấm tên bộ từ dưới chữ **Luyện Kanji** ở góc trái (ví dụ "Kanji N3 ▾").

| Bộ | Số từ | Ghi chú |
|---|---|---|
| **Kanji N3** | 412 | Bộ mặc định |
| **Kanji N2–N3** | 720 | |
| **Từ vựng N2 giáo trình** | 919 | Chọn cả bộ, hoặc từng **Phần 1 → 13** (khoảng 70 từ mỗi phần) |
| **Bộ tự nạp** | tuỳ file | Từ file Excel của bạn, chỉ có trên máy đã nạp |

- **Mỗi bộ và mỗi phần có tiến trình riêng**: từ đã thuộc, đề đang làm, lịch sử, từ hay sai.
  Đổi qua lại thoải mái, không mất gì.
- **Lịch ôn SRS và thống kê dùng chung**, vì cùng một từ thì trí nhớ là một.
- **Nạp file Excel của bạn**: nút nằm ở cuối cửa sổ chọn bộ. File cần dòng tiêu đề với các cột
  **Kanji • Hiragana • (Hán Việt) • Nghĩa** (có hoặc không có cột STT). App chỉ đọc sheet đầu tiên.
  Nạp lại cùng tên file thì học tiếp được, tiến trình **không** bị đặt lại.

---

## 4. Bốn chế độ học

Thanh chọn chế độ nằm ngay dưới thanh trên cùng: **3 Lần • Gõ • Ngược • Nghe**.

| Chế độ | Cách làm |
|---|---|
| **3 Lần** | Lần 1 chọn Hiragana, rồi Lần 2 chọn nghĩa, rồi Lần 3 tự gõ |
| **Gõ** | Chỉ luyện gõ Hiragana / Romaji |
| **Ngược** (Nghĩa → Kanji) | Đọc nghĩa tiếng Việt, chọn đúng Kanji |
| **Nghe** (Nghe → Kanji) | Nghe phát âm, chọn đúng từ. Bấm nút loa để nghe lại |

Quy tắc chung:
- Mỗi đề gồm **20 từ**. Mỗi Lần phải đúng **20/20** mới qua.
- Chưa đạt thì **chỉ làm lại Lần đó**. Các Lần đã qua được giữ nguyên.
- Qua hết các Lần là đề đạt: 20 từ được tính **đã thuộc** và mở đề tiếp theo.
- Mỗi chế độ nhớ riêng câu đang làm dở. Từ đã thuộc và số đề đã đạt thì dùng chung cho mọi chế độ.
- Dải **20 vạch** dưới số câu cho biết tiến độ: xanh = đúng, đỏ = sai.
- Kết thúc mỗi Lần chưa đạt (và khi đạt cả đề), bảng kết quả liệt kê **các từ đã sai**, có nút nghe và nét viết.
  Bấm **Học riêng các từ sai trước** (hoặc **Học lại các từ đã sai**) để làm một lượt ngắn chỉ gồm những từ đó.
  Xong lượt, bấm **Về Đề Đang Học** để quay lại.

### Đáp án gây nhiễu thông minh
Ba đáp án sai được chọn từ các từ **giống** đáp án đúng: chung chữ Kanji, cách đọc gần giống,
độ dài tương tự. Nhờ vậy bạn phải phân biệt thật sự, không đoán mò được.

### Gõ Romaji
- Romaji tự đổi sang Hiragana. Gõ đúng là tự chấm, không cần Enter.
- `annai` → あんない, `kin'en` hoặc `kinnen` → きんえん, `gakkou` → がっこう.
- Gõ bằng bộ gõ tiếng Nhật (kể cả Katakana) cũng được.
- Từ có nhiều cách đọc (ví dụ `あいだ / ま`): gõ một cách là đủ.
- Gõ sai thì app hiện đáp án đúng và ô **"Gõ lại để ghi nhớ"**.

### Hán Việt từng chữ
Khi xem đáp án, từ được tách thành từng chữ kèm âm Hán Việt, ví dụ 開始 → **開 KHAI** · **始 THỦY**
(cũng có trong Từ điển). Bấm vào một chữ để xem âm Hán Việt và **mọi từ có chữ đó**:
bộ đang học trước, rồi các bộ khác. Mỗi từ có nút nghe và nét viết.

### Cặp hay nhầm
- Chọn sai đáp án thuộc về một từ khác (hoặc gõ ra cách đọc của từ khác), khung báo sai hiện thêm
  **"Bạn chọn đáp án của: …"** và app ghi lại **cặp hay nhầm** đó.
- Lần sau gặp một trong hai từ, từ kia thường xuất hiện làm **đáp án gây nhiễu** để bạn tập phân biệt.
- Xem danh sách trong **⋯ → Từ hay sai & cặp hay nhầm**, tab **Cặp hay nhầm**. Bấm **Tạo đề ôn các cặp hay nhầm**
  để làm đề gồm cả hai từ của mỗi cặp.
- Nút **Xoá thống kê sai** xoá cả số lần sai và các cặp hay nhầm của bộ đó (trên mọi thiết bị).

---

## 5. Ôn tập ngắt quãng (SRS)

Mỗi lần bạn trả lời một từ, app tự lên **lịch ôn** cho từ đó:

| Kết quả | Lần ôn tiếp theo |
|---|---|
| Đúng lần 1 | sau **1 ngày** |
| Đúng lần 2 | sau **3 ngày** |
| Đúng các lần sau | khoảng cách × hệ số dễ (~2,5): 8 ngày, rồi khoảng 20 ngày, 50 ngày… |
| **Sai** | quay lại từ đầu, ôn lại sau **10 phút** |

- Trong một ngày, mỗi từ chỉ được tăng lịch **một lần**. Làm lại cùng từ nhiều lần trong một buổi không đẩy lịch đi quá xa.
- Nút **Ôn tập** có **số đỏ** = số từ **đến hạn của mọi bộ**. Bấm vào để làm đề ôn (tối đa 20 từ,
  từ quá hạn lâu nhất trước). Từ của các bộ khác được ôn **chung một lượt**, không cần chuyển bộ.
- Từ không còn trong bộ nào (ví dụ bộ đã đổi file nguồn) không được tính vào mục tiêu ngày.
- Đang làm dở một đề mà bấm **Ôn tập** (hoặc đề Từ hay sai / Ôn 100 từ)? Xong lượt ôn, bấm
  **"Về đề đang học"** để quay lại **đúng câu** đang làm.
- **Từ điển** hiện trạng thái từng từ: *Mới • Đến hạn • Ôn sau X ngày*.

---

## 6. Mục tiêu ngày, chuỗi ngày & thống kê

- **Mục tiêu ngày** = đạt đủ số đề 20/20 (mặc định 1 đề) **và** ôn hết các từ đến hạn.
- Thanh trạng thái có hai ô:
  - **◔ x%**: tiến độ bộ đang học (số từ đã thuộc). Bấm để mở Thống kê.
  - 🎯 **Hôm nay x/1 đề · ôn y**: tiến độ mục tiêu ngày, kèm 🔥 **chuỗi ngày** đạt mục tiêu. Bấm để mở lộ trình Hôm nay.
- Cửa sổ **Thống kê** gồm:
  - **Mục tiêu hôm nay** và tỉ lệ đúng. Đổi mục tiêu: 1–5 đề mỗi ngày.
  - **Bộ đang học**: số từ đã thuộc, số đề đã đạt.
  - **Lịch ôn SRS**: số từ đến hạn • đang nhớ • nhớ lâu (từ 21 ngày trở lên) • chưa học.
  - **Lịch hoạt động** 18 tuần, mỗi ô là một ngày. Màu càng đậm thì càng nhiều câu; ô đậm nhất là ngày đạt mục tiêu.
  - **Số câu mỗi tuần** trong 8 tuần, kèm tỉ lệ đúng.
- Thống kê cộng dồn từ **mọi thiết bị** đã đăng nhập cùng tài khoản.

---

## 7. Nét viết Kanji

Bấm **Nét viết** (biểu tượng cọ) ngay sau khi trả lời, hoặc trong Từ điển / Từ hay sai.
App vẽ từng nét theo đúng thứ tự, có số thứ tự nét. Bấm **Vẽ lại** để xem lại.
Cần có mạng. Dữ liệu lấy từ KanjiVG (giấy phép CC BY-SA 3.0).

---

## 8. Các nút và phím tắt

| Nút | Chức năng |
|---|---|
| **Ôn tập** (số đỏ) | Ôn các từ đến hạn (SRS) |
| **Thống kê** | Mục tiêu, chuỗi ngày, biểu đồ |
| **Từ điển** | Tra cứu bộ đang học: gõ Kanji, Hiragana, **Romaji**, Hán Việt hoặc nghĩa |
| **☁️ Đồng bộ** | Đăng nhập Google, sao lưu (mục 9) |
| 🎨 | Đổi theme: Washi (sáng), Yozakura, Matcha, Aizome |
| **⋯** | Từ hay sai • Lịch sử làm đề • Chọn bộ / nạp Excel • Bật/tắt âm thanh • **Tự phát âm sau khi trả lời** • **Rung khi trả lời** (điện thoại Android) • Hướng dẫn • Đặt lại tiến trình bộ này |

Màn hình dưới 1024px chỉ hiện biểu tượng. Rê chuột hoặc giữ ngón tay lên biểu tượng để xem tên.

**Trên điện thoại** (màn hình dưới 640px):
- Thanh dưới đáy có **Hôm nay • Ôn tập • Thống kê • Từ điển**.
- **Đồng bộ** và **Giao diện** nằm trong menu **⋯**. Chấm nhỏ trên nút ⋯ là trạng thái đồng bộ.
- Trả lời xong, khung đúng/sai **trượt lên từ đáy**, có nút **Câu tiếp theo** to cho ngón cái.
- Gợi ý phím tắt được ẩn vì không dùng được trên màn hình cảm ứng.
- iPhone (Safari) không hỗ trợ rung nên tuỳ chọn Rung không hiện.

| Phím | Tác dụng |
|---|---|
| `1`–`4` hoặc `A`–`D` | Chọn đáp án |
| `Enter` / `Space` | Kiểm tra câu gõ • sang câu tiếp • bấm nút chính trong bảng kết quả |
| `Esc` | Đóng cửa sổ / menu |

### Đề ôn thêm
- **Từ hay sai** (trong ⋯): tạo đề ôn 20 từ bạn sai nhiều nhất trong bộ đang học. Tab **Cặp hay nhầm**: đề ôn các cặp từ hay chọn nhầm.
- **Đề Ôn 100 Từ**: mở khoá khi đạt 5 đề. App bốc 20 từ trong 5 đề đầu, ưu tiên từ cũ (lấy 6-5-4-3-2 từ ở mỗi đề).

---

## 9. Lưu tiến trình & đồng bộ

### Tự lưu trên máy (luôn bật)
- Lưu sau **mỗi câu** và khi đóng hoặc ẩn trang. Mở lại sẽ **tiếp tục đúng bộ, đúng chế độ, đúng câu**.
- Mở 2 tab cùng lúc không ghi đè nhau.
- Lần đầu mở bản mới, tiến trình của bản cũ được **tự chuyển sang bộ Kanji N3**.

### Đồng bộ bằng tài khoản Google
1. Bấm **☁️ Đồng bộ**, chọn **Đăng nhập bằng Google**, rồi chọn tài khoản.
   Nếu trình duyệt chặn cửa sổ bật lên, hãy cho phép popup cho trang này rồi bấm lại.
2. Trên máy khác, đăng nhập **cùng tài khoản**. Tiến trình sẽ tự gộp.

| Chấm cạnh ☁️ | Ý nghĩa |
|---|---|
| 🟢 | Đã đồng bộ |
| 🟡 | Đang lưu, hoặc mất mạng (sẽ tự gửi khi có mạng) |
| 🔴 | Lỗi. Mở cửa sổ Đồng bộ để xem chi tiết |
| ⚪ | Chưa đăng nhập, chỉ lưu trên máy |

Cách gộp khi dùng nhiều máy:
- **Từ đã thuộc** cộng dồn. **Số lần sai** lấy số lớn nhất. **Lịch ôn** lấy lần ôn mới nhất. **Thống kê** cộng từng máy.
- **Đặt lại tiến trình** chỉ áp dụng cho **bộ đó**, trên mọi máy. Các bộ khác và lịch ôn giữ nguyên.
- Dữ liệu đồng bộ tối đa khoảng 1 MB. Nếu gần chạm mức này, app tự bỏ bớt thống kê ngày cũ và lượt ôn cũ. Từ đã thuộc và lịch ôn luôn được giữ.
  Cửa sổ Đồng bộ hiện dung lượng đang dùng.

### Sao lưu thủ công
Trong ☁️ Đồng bộ:
- **Xuất file sao lưu**: tải file `.json`.
- **Nhập file sao lưu**: **gộp** vào tiến trình hiện có, không ghi đè. Nhập được cả file của bản cũ.

---

## 10. Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| "Không tải được danh sách bộ từ" | Bạn đang mở bằng `file://`. Chạy `npm start` rồi mở http://localhost:3000 |
| Bấm đăng nhập không có gì xảy ra | Trình duyệt chặn popup: cho phép popup rồi bấm lại |
| Chế độ Nghe đọc sai / không có tiếng | Máy chưa có giọng đọc tiếng Nhật. Cài giọng "Japanese" trong cài đặt giọng nói của Windows / điện thoại |
| Nét viết báo "Không có dữ liệu" | Cần có mạng. Một số chữ hiếm không có trong KanjiVG |
| Lỡ bấm Đặt lại | Nhập lại file sao lưu `.json` (nếu đã xuất trước đó) |

---

✨ *Chúc bạn học tốt!*
