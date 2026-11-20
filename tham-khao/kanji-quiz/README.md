# Luyện Kanji 漢

App học Kanji chạy tĩnh (HTML + JS, không cần build), host trên Firebase Hosting:
**https://kanji-quiz-6b8f4.web.app**

Hướng dẫn cho người học: [`public/docs/HUONG_DAN_SU_DUNG.md`](public/docs/HUONG_DAN_SU_DUNG.md)

## Cấu trúc thư mục

```
public/                 ← toàn bộ trang web (Firebase Hosting phục vụ thẳng thư mục này)
  index.html            ← trang duy nhất; chế độ học chọn trong app (?mode=typing|reverse|listen)
  typing.html           ← chuyển hướng link cũ /typing → ?mode=typing
  sw.js                 ← service worker (PWA): học khi mất mạng; danh sách tải sẵn phải khớp file / CDN đang dùng
  manifest.webmanifest  ← thông tin cài app lên màn hình chính; icons/ là biểu tượng app
  css/app.css           ← giao diện + 4 theme
  js/
    lib/                ← logic thuần, test được bằng Node
      util.js             tiện ích (xáo trộn, ngày, escape)
      vocab.js            đọc bảng từ vựng (dùng chung cho app và scripts/build-decks.js)
      romaji.js           Romaji → Hiragana, chấm câu gõ
      srs.js              lịch ôn ngắt quãng (SM-2 rút gọn)
      progress-model.js   dữ liệu tiến trình schema 2, chuyển đổi bản cũ, gộp giữa thiết bị
    ui.js               toast, cửa sổ, menu, theme, âm thanh / phát âm
    store.js            lưu tiến trình trên máy (localStorage)
    app.js              bộ máy làm bài: bộ từ, chế độ, đề, phiên, SRS
    stats.js            cửa sổ Thống kê
    strokes.js          nét viết (KanjiVG)
    cloud-sync.js       đồng bộ Firebase + sao lưu .json
    firebase-config.js  cấu hình Firebase (công khai theo thiết kế)
    tailwind-config.js  ánh xạ màu Tailwind → biến theme
  data/                 ← bộ từ cho web (tạo bởi `npm run decks`, đừng sửa tay)
  docs/                 ← hướng dẫn sử dụng & thiết lập Firebase
scripts/build-decks.js  ← Vocab/*.xlsx (các bộ được chọn) → public/data/*.json
tests/                  ← test Node cho lib/
Vocab/                  ← file Excel gốc (riêng tư, không lên web, không vào Git)
_backup/                ← các bản cũ để quay lại (không sửa)
firebase.json, .firebaserc, firestore.rules
```

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm install` | Cài thư viện đọc Excel (chỉ cần cho `npm run decks`) |
| `npm start` | Chạy thử: http://localhost:3000 |
| `npm test` | Chạy test (gộp dữ liệu, chuyển đổi bản cũ, SRS, Romaji, đọc Excel) |
| `npm run decks` | Tạo lại `public/data/` từ `Vocab/`. Thêm/bớt bộ: sửa mảng `DECKS` trong `scripts/build-decks.js` |
| `npm run deploy` | Đưa `public/` lên Firebase Hosting (miễn phí, gói Spark) |

Đăng nhập Firebase CLI (một lần, trong cửa sổ PowerShell thường): `npx firebase-tools@13 login`.

## Dữ liệu

- localStorage `kanji_progress_v2`: tiến trình schema 2 (xem đầu file `progress-model.js`).
  Khoá của bản trước (`kanji_n3_app_state_v6`, `kanji_session_v1`, `kanji_sync_meta_v1`) chỉ được đọc để chuyển đổi, **không xoá**.
- Firestore `users/{uid}`, trường `data` (chuỗi JSON của cùng bundle), tối đa ~900 KB (tự thu gọn nếu vượt).

## Quay lại bản cũ

- `_backup/v2-truoc-tai-cau-truc-2026-10-28/`: bản đã có Firebase, trước khi tái cấu trúc (có README hướng dẫn).
- `_backup/v1-truoc-firebase-2026-10-28/`: bản trước khi có Firebase.
- Lịch sử Git: `git log`, `git checkout <commit> -- <file>`.
