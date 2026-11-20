# JLPT N3 文字・語彙 Mondai — Web luyện tập

Web: https://jlpt-n3-mondai.web.app · Firebase project `jlpt-n3-mondai` (gói Spark)

```
CLAUDE.md, PHIEN_GAN_NHAT.md, CHANGELOG.md   ← đọc trước khi làm
scripts/build-data.js, scripts/dinh-chinh.js  ← Excel (tai-nguyen/, riêng tư) → public/data/*.json
public/                                       ← web tĩnh (mọi thứ ở đây đều công khai)
  index.html, css/app.css, data/*.json
  js/lib/ util, romaji, srs, quiz, progress    ← logic thuần, có test
  js/ art, data, store, strokes, app, pomo, cloud, firebase-config, main
tests/*.test.js, tests/e2e/smoke.js
firebase.json, firestore.rules, .firebaserc
_backup/                                      ← bản sao trước thay đổi lớn (không sửa / xoá)
```

| Lệnh | Việc |
|---|---|
| `npm run data` | Build lại dữ liệu từ Excel |
| `npm test` | Test Node |
| `npm start` | Chạy thử http://localhost:3123 |
| `npm run e2e` | Smoke test Edge headless (cần `npm start`) |
| `npm run deploy` | Đưa web + Firestore rules lên (người dùng tự chạy `! npm run deploy`) |
