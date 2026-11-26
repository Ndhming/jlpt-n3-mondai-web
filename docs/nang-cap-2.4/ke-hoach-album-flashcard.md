# Kế hoạch Album Flashcard (bản 2.4 + 2.4.1)

> Viết lại 26/11/2026 từ bản nháp của Gemini (`ke-hoach-album-flashcard.md` trong thư mục brain của Antigravity),
> đã đối chiếu với code hiện tại (sw `v14`, schema 2).
>
> **Mục tiêu:** trong **🃏 Rương Flashcard**, người học tự tạo **Album** (bộ từ riêng), đặt tên, chọn từ, ôn trong
> phạm vi album, và dùng album làm nguồn từ ở các trang khác. Dữ liệu đồng bộ nhiều thiết bị qua Firebase.

Chia làm 2 bản, mỗi bản test và deploy riêng:

| Bản | Nội dung | Vì sao tách |
|---|---|---|
| **2.4** | Lõi dữ liệu (`lib/albums.js`, schema 3) + trang Rương Flashcard có Album | Schema là phần khó quay lại nhất → cho chạy thật vài ngày trước khi nối thêm |
| **2.4.1** | Nối Album vào Từ điển, Làm bài, Lộ trình, Luyện Kanji, Cài đặt | Chỉ là giao diện, dựa trên API của 2.4 |

---

## 1. Nguyên tắc

1. **`bundle.srs` vẫn là lịch ôn duy nhất.** Một từ có thể nằm trong nhiều album, nhưng ôn ở đâu cũng cập nhật cùng một thẻ.
2. **Album chỉ là danh sách từ, không tạo thẻ SRS khi thêm từ.**
   Thẻ SRS chỉ sinh ra khi người học thật sự lật và chấm một từ lần đầu (trong album hoặc Rương).
   → Gom 200 từ vào album **không** làm badge "thẻ đến hạn" ở HUD / Trang chủ / Lộ trình nhảy vọt.
   Nút `🃏 Vào rương` hiện có giữ nguyên nghĩa cũ (tạo thẻ ngay).
3. **Xoá album không đụng tới SRS** của các từ bên trong.
4. **Gộp nhiều thiết bị theo từng trường, từng từ** (không theo cả album) để sửa song song không mất dữ liệu.
5. **Chế độ "ôn gấp" không ghi SRS** (xem 3.D).

---

## 2. Bản 2.4 — Lõi dữ liệu

### 2.1 Cấu trúc `bundle.albums`

```json
{
  "a_lq3x9k_7f2": {
    "c": 1732590000000,
    "name": ["Từ hay nhầm Mondai 3", 1732591234567],
    "del":  [false, 1732590000000],
    "ids":  {
      "m3-012": [true,  1732590100000],
      "m3-045": [true,  1732590200000],
      "m3-088": [false, 1732591000000]
    }
  }
}
```

- `c`: lúc tạo (ms). Gộp lấy **min**.
- `name`, `del`: cặp `[giá trị, t]`, gộp bằng `mergeLww` có sẵn trong `progress.js`.
- `ids`: mỗi từ là `[có trong album?, t]`, gộp **từng từ** bằng `mergeLww`.
  Gỡ từ = ghi `[false, now]`, không xoá khoá (để thiết bị khác không "hồi sinh" từ đó).
- Thứ tự hiển thị: theo `t` lúc thêm (mới nhất ở trên), không cần lưu mảng thứ tự.
- Mã album: `'a_' + Date.now().toString(36) + '_' + 3 ký tự ngẫu nhiên`.

**Ví dụ sửa song song:** điện thoại (offline) thêm từ A, máy tính thêm từ B → sau đồng bộ album có cả A và B.
Máy A xoá album (`del=[true,t]`), máy B đổi tên sau đó → album vẫn bị xoá (đổi tên không đụng `del`).

### 2.2 Giới hạn & dọn dẹp (trong `normalize`)

| Mục | Giới hạn | Khi vượt |
|---|---|---|
| Album đang dùng (`del=false`) | 30 | UI chặn nút "Tạo album"; `normalize` không cắt (tránh mất dữ liệu khi gộp) |
| Từ đang có trong 1 album (`true`) | 500 | UI chặn thêm, báo "Album đã đủ 500 từ" |
| Tổng khoá `ids` trong 1 album (cả `false`) | 800 | Bỏ các khoá `false` cũ nhất (chấp nhận rủi ro rất nhỏ: thiết bị offline lâu có thể hồi sinh 1 từ đã gỡ) |
| Tên album | 1–60 ký tự, đã `trim` | Cắt còn 60; tên rỗng → "Album không tên" |
| Album đã xoá (tombstone) | giữ tối đa 100 | Album xoá thì bỏ hết `ids`, `name` = `['', t]`; quá 100 thì bỏ cái cũ nhất |

Ước lượng dung lượng: 30 × 500 từ × ~30 byte ≈ 450 KB — vẫn dưới `MAX_DOC_BYTES = 900000` (`cloud.js:19`),
nhưng cộng với `srs`/`q` có thể sát ngưỡng. **Phải đo** bằng bundle thử nghiệm đầy đủ trong unit test;
nếu cần thì rút gọn định dạng (ví dụ `t` lưu theo giây, hoặc bỏ `t` của từ `true` và chỉ giữ `t` của từ đã gỡ).
`fitSize` không cắt album.

Mã từ không còn trong `db.vocab` (dữ liệu đổi phiên bản): **giữ trong dữ liệu**, chỉ ẩn ở giao diện và không tính vào số đếm.

### 2.3 Schema 2 → 3

- `progress.js`: `SCHEMA = 3`; `MIGRATIONS[2] = b => Object.assign({}, b, { schema: 3, albums: {} })`; thêm `normAlbums`, gộp album trong `merge`.
- Đặt logic album thuần (không DOM) trong **`public/js/lib/albums.js`** (UMD `N3Albums`): `create`, `rename`, `remove`,
  `setWord(album, id, on)`, `addMany`, `activeIds(album)`, `list(bundle)`, `normalize`, `merge`. `progress.js` gọi vào đây.
- App cũ (sw v14, schema 2) gặp dữ liệu schema 3: đã có sẵn chế độ chỉ đọc (`store.js:57`, `store.readOnly`). **Cần kiểm tra thêm**
  nhánh `cloud.js` — tải tài liệu Firestore schema 3 về app cũ phải báo nhẹ "Hãy tải lại trang để cập nhật", không ghi đè, không treo đồng bộ.
- `store.js`: thêm `Store.local.flashAlbum` (chuỗi, `''` = Rương chung). Album đã xoá / không tồn tại → tự về `''`.
- Reset tiến trình (tăng `epoch`): **xoá luôn album** cùng mọi dữ liệu khác (giữ đúng hành vi epoch hiện tại; đã duyệt, mục 6).

---

## 3. Bản 2.4 — Trang Rương Flashcard (`pages/flash-dict.js`, `css/app.css`)

### A. Thanh chọn album (đầu trang)
- Hàng chip, cuộn ngang trên điện thoại (không xuống nhiều dòng chiếm chỗ):
  - `🃏 Tất cả · đến hạn/tổng` — luôn đầu tiên, mặc định.
  - `📁 <Tên> · đến hạn/tổng` cho từng album (tên dài cắt bằng `…`, có `title` đầy đủ).
  - `+ Tạo album` → nhập tên → vào thẳng màn chọn từ.
- "Đến hạn" của album = thẻ SRS đến hạn trong album **+ từ chưa có thẻ** (hiện tách: `5 đến hạn · 12 mới`).

### B. Thao tác album đang chọn
- `✏️ Đổi tên` (sửa tại chỗ, Enter lưu, Esc huỷ).
- `📝 Sửa bộ từ (N)` → màn chọn từ.
- `🗑️ Xoá album` → hộp thoại tự làm (không dùng `confirm()`), ghi rõ "Tiến độ ôn của các từ vẫn được giữ".

### C. Màn chọn từ
1. **Tìm & tích chọn:** tìm theo Kanji / hiragana / romaji (đã có `romaji` trong `db.vocab`) / Hán Việt / nghĩa, lọc nhanh Mondai 1–5. Tích để thêm/gỡ ngay.
2. **Thêm theo lô:** "Thêm cả kết quả lọc (N từ)" — có xác nhận nếu N > 50, tự dừng ở giới hạn 500.
3. **Từ hay sai:** gom từ của các câu có `qStats(...).wrong > 0`. Câu → từ qua `App.db.questions.get(id).vocab`
   (giống `pages/path.js:212`), lọc trùng, bỏ từ không có trong `db.vocab`. Hiện trước số từ sẽ thêm.
4. **Danh sách từ trong album:** huy hiệu SRS (`🌰 Mới → 👑`) hoặc "chưa học", nút `✕` gỡ.

### D. Ôn trong album
- `currentFlash()` và `srsSummary()` nhận thêm danh sách `ids` để lọc.
- Từ chưa có thẻ: hiện như thẻ mới, **tối đa 20 từ mới mỗi lượt** (tránh ngợp); chấm xong mới tạo thẻ trong `bundle.srs`
  (từ lúc đó từ cũng xuất hiện ở "Tất cả").
- Hết thẻ đến hạn nhưng album còn từ → nút phụ `🔁 Ôn gấp cả album`:
  - Lật lần lượt toàn bộ từ (xáo trộn), có nút "Nhớ / Chưa nhớ" chỉ để tự đếm.
  - **Không ghi SRS.** Vẫn tính phút học như flashcard thường.
  - Ghi rõ trên màn: "Chế độ ôn gấp — không đổi lịch ôn".
- `H.dueIds()` (HUD, Trang chủ, Lộ trình) **giữ nguyên**: chỉ đếm thẻ SRS thật, không đếm từ chưa học trong album.

### E. Việc kèm theo của 2.4
- `public/index.html`: thêm `<script src="js/lib/albums.js">` (trước `progress.js` nếu `progress.js` gọi vào nó).
- `public/sw.js`: thêm vào `APP_SHELL`, **`VERSION = 'v15'`** (v14 đã dùng ở 2.3.1).
- `⚙️ Cài đặt`: dòng thống kê thêm `· X album` và `schema 3` (một dòng, làm luôn ở 2.4 để dễ kiểm tra khi deploy).
- Kiểm tra Xuất/Nhập JSON đi qua `normalize`/`merge` → album được giữ và gộp đúng.

---

## 4. Bản 2.4.1 — Nối Album vào các trang khác

Dùng chung một **bảng chọn album** (popover nhỏ: danh sách album có ô tích + "+ Album mới") cho mọi nút `📁 + Album`.

| Trang | File | Thay đổi |
|---|---|---|
| 🔎 Từ điển | `pages/flash-dict.js` | Cạnh `+ Vào rương` thêm `📁` mở bảng chọn album cho từ đó |
| Làm bài — khung giải thích | `app.js` | Cạnh `🃏 Vào rương` thêm `📁` (nút nhỏ, không đẩy bố cục trên điện thoại) |
| Kết quả bài | `app.js` | "Lưu các từ làm sai vào album…" |
| 🧭 Lộ trình — bước Học từ (`📋 Danh sách`) | `pages/path.js` | `📁 Lưu thành album` → tạo album tên mặc định "Chặng N – …" |
| ✍️ Luyện Kanji | `kanji.js` | Nguồn từ nhận thêm `album:<id>`: sửa `src()` ở `kanji.js:27` (hiện chỉ nhận `'srs'`, `'1'`–`'5'`). Album đã xoá → về `'1'`. **Kiểm tra đủ từ:** Ghép đôi cần ≥ 10 từ có Kanji, Tự viết cần ≥ 1 từ có Kanji, Đua ghép thẻ theo mức tối thiểu hiện có — không đủ thì tắt nút và ghi lý do. Màn kết quả mini game: "Lưu từ bị nhầm vào album…" |

`sw.js` → **v16**, cập nhật `APP_SHELL` nếu có file mới.

---

## 5. Triển khai & kiểm thử

### Trước khi bắt đầu
1. Ghi dòng mới vào bảng **"Đang sửa dở"** trong `PHIEN_GAN_NHAT.md` (file nào, bản nào) — `app.js`/`app.css` hay được nhiều chat cùng sửa.
2. Sao lưu `public/` vào `_backup/v2.3.1-truoc-album-2026-11-26/` **kèm `README.md` cách quay lại**.

### Bản 2.4
1. `lib/albums.js` + `progress.js` (schema 3) + `store.js`.
2. Unit test `tests/albums.test.js`, bổ sung `tests/progress.test.js`:
   - Chuyển schema 2 → 3 giữ nguyên 100% dữ liệu cũ.
   - Gộp đối xứng & idempotent: `merge(a,b) == merge(b,a)`, `merge(a,a) == a`.
   - 2 thiết bị thêm 2 từ khác nhau vào cùng album → có cả 2.
   - Máy A xoá album, máy B đổi tên / thêm từ sau đó → album vẫn xoá.
   - Máy A gỡ từ, máy B (bản cũ hơn) còn từ đó → từ vẫn bị gỡ.
   - Giới hạn: tên, 500 từ, 800 khoá, 100 tombstone.
   - **Đo dung lượng** bundle đầy (30 × 500 từ + srs/q thật) so với `MAX_DOC_BYTES`.
   - Thêm từ vào album **không** tạo thẻ trong `srs`; ôn gấp không đổi `srs`.
3. Giao diện Rương Flashcard (mục 3).
4. E2E: thêm `tests/e2e/album.js`, nối vào script `e2e` trong `package.json`
   (tạo → đổi tên → chọn từ 3 cách → ôn → ôn gấp → xoá; tải lại trang vẫn còn album).
5. Soát giao diện bằng Playwright: PC `1366×768`, điện thoại `390×844`, sáng/tối.
6. `npm test` + `npm run e2e` đạt → cập nhật `PHIEN_GAN_NHAT.md`, `CHANGELOG.md` → người dùng deploy.
7. Sau deploy: kiểm tra trang thật đúng sw v15; thử đồng bộ 2 thiết bị (hoặc 2 trình duyệt) cùng tài khoản.

### Bản 2.4.1
Sau khi 2.4 chạy ổn trên trang thật. Mở rộng `tests/e2e/album.js` (lưu từ từ Từ điển / Làm bài / Lộ trình; chơi Luyện Kanji
với nguồn album, album quá ít từ) và `tests/e2e/kanji.js`.

---

## 6. Đã quyết (người dùng duyệt 26/11/2026)

1. **Reset tiến trình xoá cả album** — đúng nghĩa "làm lại từ đầu".
2. **Tối đa 20 từ mới mỗi lượt ôn album.**
3. **Ôn gấp hoàn toàn không ghi SRS** (kể cả "Chưa nhớ").
