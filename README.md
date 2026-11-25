# JLPT N3 文字・語彙 Mondai — Web luyện tập

Web: https://jlpt-n3-mondai.web.app · Firebase project `jlpt-n3-mondai` (gói Spark)

```
CLAUDE.md, PHIEN_GAN_NHAT.md, CHANGELOG.md   ← đọc trước khi làm
scripts/build-data.js, scripts/dinh-chinh.js  ← Excel (tai-nguyen/, riêng tư) → public/data/*.json
public/                                       ← web tĩnh (mọi thứ ở đây đều công khai)
  index.html, sw.js (PWA), data/*.json
  css/ app.css (chung), kanji.css (trang Luyện Kanji), path.css (Lộ trình + menu ☰ Thêm)
  js/lib/ util, romaji, srs, quiz, progress, voice, ruby, stroke-match, plan, studytime, games, path   ← logic thuần, có test
  js/ art, data, store, strokes (Nét viết / Tự viết), app (lõi: Hải đồ, Luyện tập, Làm bài, Kết quả), pomo,
      kanji (✍️ Luyện Kanji: Tự viết + 2 mini game), onboard (đăng nhập + thiết lập), cloud, firebase-config, main
  js/pages/ flash-dict (Flashcard, Từ điển), stats-settings (Nhật ký, Cài đặt), path (🧭 Lộ trình học)
tests/*.test.js (Node), tests/e2e/ smoke, viet, v2, kanji, path (+ lib/cdp.js)
docs/nang-cap-2.0/  ← thiết kế 00-FLOW.md, prompt 01-PROMPTS.md, checklist đăng nhập
firebase.json, firestore.rules, .firebaserc
_backup/                                      ← bản sao trước thay đổi lớn (không sửa / xoá)
```

| Lệnh | Việc |
|---|---|
| `npm run data` | Build lại dữ liệu từ Excel |
| `npm test` | Test Node |
| `npm start` | Chạy thử http://localhost:3123 |
| `npm run e2e` | E2E Edge headless: smoke, viet, v2, kanji, path (cần `npm start`) |
| `npm run deploy` | Đưa web + Firestore rules lên (người dùng tự chạy `! npm run deploy`) |
