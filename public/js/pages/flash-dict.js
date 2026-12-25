/**
 * Trang Flashcard (SRS) & Từ điển — tách từ app.js để giữ file lõi gọn gàng.
 * Đăng ký vào N3App.pages và N3App.handlers giống pomo.js / kanji.js.
 *
 * Bản 2.4 — Album: người học tự tạo bộ từ riêng (lib/albums.js, bundle.albums).
 * - Album chỉ là danh sách từ: thêm từ KHÔNG tạo thẻ SRS. Thẻ sinh ra khi chấm từ đó lần đầu.
 * - Ôn trong album: thẻ đến hạn trước, rồi từ chưa học (tối đa 20 từ mới mỗi lượt).
 * - "Ôn gấp": lật cả album không chờ hạn, KHÔNG ghi SRS (chỉ tự đếm nhớ / chưa nhớ).
 * - Thẻ tự viết (lib/cards.js, bundle.cards): bộ cố định "Thẻ của tôi" (id MINE). Form viết thẻ nằm trong màn thêm từ,
 *   dùng chung cho album và "Thẻ của tôi". Đang thử: bọc bằng Store.canPreview().
 * - Album đang xem lưu theo máy: Store.local.flashAlbum ('' = Tất cả).
 */
(function (root) {
  'use strict';

  const U = root.N3Util, SRS = root.N3SRS, Store = root.N3Store, App = root.N3App, AL = root.N3Albums, C = root.N3Cards;
  const { esc } = U;
  const $ = s => document.querySelector(s);
  const appEl = $('#app');
  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const H = App._;

  let swipe = null, skipClickUntil = 0;

  // Trạng thái giao diện album (chỉ trong bộ nhớ)
  // form: '' | 'new' | 'rename' | 'delete' · setup: id album đang chọn từ · cram: phiên ôn gấp
  // fresh: số từ mới đã học trong lượt này của album · confirmAdd: số từ chờ xác nhận thêm theo lô
  const ui = { form: '', setup: null, q: '', m: 0, fresh: { id: '', n: 0 }, cram: null, confirmAdd: 0, focus: null,
    // mode: 'viet' (form viết thẻ) | 'kho' · card: chữ đang gõ, edit: id thẻ đang sửa, bad: ô thiếu · del: thẻ chờ xác nhận xoá
    mode: 'viet', card: { text: null, edit: '', bad: '' }, del: '' };
  const MINE = 'mine';
  const MINE_NAME = 'Thẻ của tôi';
  const CONFIRM_OVER = 50;
  const SETUP_LIMIT = 60;

  const albums = () => B().albums;
  const wordOf = H.wordOf;
  const known = id => !!wordOf(id);
  const canWrite = () => Store.canPreview();
  const isMine = id => id === MINE && canWrite();
  /** Bộ đang mở được: album còn dùng hoặc "Thẻ của tôi" */
  const hasSet = id => isMine(id) || !!AL.get(albums(), id);
  const setName = id => (id === MINE ? MINE_NAME : AL.displayName(AL.get(albums(), id)));
  const myWords = () => (canWrite() ? C.list(B().cards).map(c => wordOf(c.id)) : []);
  function curAlbumId() {
    const id = Store.local.flashAlbum || '';
    if (id && !hasSet(id)) { Store.local.flashAlbum = ''; Store.saveLocal(); return ''; }
    return id;
  }
  function pickAlbum(id) {
    Store.local.flashAlbum = id || '';
    Store.saveLocal();
    App.flashId = null;
    App.flipped = false;
    Object.assign(ui, { form: '', setup: null, cram: null, confirmAdd: 0, del: '' });
  }
  const albumWords = id => (isMine(id) ? myWords().map(w => w.id).reverse() : AL.activeIds(AL.get(albums(), id)).filter(known));

  /** Hàng đợi ôn của album: thẻ đến hạn (hạn sớm nhất trước) rồi từ chưa có thẻ (còn bao nhiêu suất từ mới trong lượt) */
  function albumQueue(id) {
    const ids = albumWords(id), srs = B().srs, now = Date.now();
    const due = ids.filter(w => srs[w] && SRS.isDue(srs[w], now)).sort((a, b) => srs[a].d - srs[b].d || (a < b ? -1 : 1));
    const fresh = ids.filter(w => !srs[w]);
    if (ui.fresh.id !== id) ui.fresh = { id, n: 0 };
    const room = Math.max(0, AL.LIMITS.fresh - ui.fresh.n);
    return { ids, due, fresh, room, queue: due.concat(fresh.slice(0, room)) };
  }
  /** Số đến hạn + chưa học của 1 album (hiện trên chip) */
  function albumCounts(id) {
    const ids = albumWords(id), srs = B().srs, now = Date.now();
    return { total: ids.length, todo: ids.filter(w => !srs[w] || SRS.isDue(srs[w], now)).length };
  }

  // ---------------------------------------------------------------------------
  // Flashcard (SRS)
  // ---------------------------------------------------------------------------
  function currentFlash() {
    const id = curAlbumId();
    const info = id ? albumQueue(id) : null;
    const due = info ? info.queue : H.dueIds();
    if (!due.includes(App.flashId)) App.flashId = due[0] || null;
    return { due, info, word: App.flashId ? wordOf(App.flashId) : null };
  }
  function srsSummary(ids) {
    const counts = [0, 0, 0, 0, 0, 0];
    const srs = B().srs;
    for (const id of ids || Object.keys(srs)) if (srs[id] && known(id)) counts[SRS.badge(srs[id])]++;
    return `<div class="srs-row">${counts.map((n, i) => `<div class="srs-cell"><small>${H.SRS_BADGE[i]}</small><strong>${n}</strong></div>`).join('')}</div>`;
  }

  function albumBar(cur) {
    const list = AL.list(albums()), srsN = Object.keys(B().srs).filter(known).length;
    const chip = (id, label, n, title) => `<button class="album-chip" data-action="album-pick" data-id="${esc(id)}" aria-pressed="${cur === id}" title="${esc(title)}"><span class="album-chip-name">${label}</span><span class="album-num">${n}</span></button>`;
    const chips = [chip('', root.N3Art.uiIcon('chest') + ' Tất cả', `${H.dueIds().length}/${srsN}`, `${H.dueIds().length} thẻ đến hạn · ${srsN} thẻ trong rương`)]
      .concat(canWrite() ? [MINE].map(id => { const c = albumCounts(id); return chip(id, root.N3Art.uiIcon('quill') + ' ' + MINE_NAME, `${c.todo}/${c.total}`, `${MINE_NAME}: ${c.todo} thẻ cần ôn / ${c.total} thẻ`); }) : [])
      .concat(list.map(a => { const c = albumCounts(a.id); return chip(a.id, root.N3Art.uiIcon('album') + ' ' + esc(a.name), `${c.todo}/${c.total}`, `${a.name}: ${c.todo} từ cần ôn / ${c.total} từ`); }));
    const canNew = list.length < AL.LIMITS.albums;
    return `<div class="album-bar" role="group" aria-label="Chọn album">${chips.join('')}
      ${canNew ? '<button class="album-chip album-new" data-action="album-new">+ Tạo album</button>' : `<span class="small muted">Đã đủ ${AL.LIMITS.albums} album</span>`}</div>
      ${ui.form === 'new' ? nameForm('album-new', '', 'Tạo') : ''}`;
  }
  function nameForm(kind, value, label) {
    return `<form class="album-form" data-form="${kind}"><label class="sr" for="albumName">Tên album</label>
      <input id="albumName" class="search" maxlength="${AL.LIMITS.name}" value="${esc(value)}" placeholder="Tên album, ví dụ: Từ hay nhầm Mondai 3" autocomplete="off" enterkeyhint="done">
      <div class="row album-form-btns"><button type="button" class="btn" data-action="album-cancel">Huỷ</button><button type="submit" class="btn primary">${label}</button></div></form>`;
  }
  function albumTools(id) {
    if (isMine(id)) return `<div class="album-tools">${App.button(`${root.N3Art.uiIcon('quill')} Viết và sửa thẻ (${albumWords(id).length})`, 'album-setup', '', 'primary')}</div>`;
    const a = AL.get(albums(), id), n = albumWords(id).length;
    if (ui.form === 'rename') return nameForm('album-rename', a.name[0], 'Lưu tên');
    if (ui.form === 'delete') return `<div class="panel album-confirm" role="alertdialog" aria-labelledby="albumDelTitle"><p id="albumDelTitle"><strong>Xoá album “${esc(AL.displayName(a))}”?</strong></p>
      <p class="small muted">Chỉ xoá album. Tiến độ ôn của ${n} từ bên trong vẫn được giữ trong rương.</p>
      <div class="row album-form-btns">${App.button('Huỷ', 'album-cancel')}${App.button('🗑️ Xoá album', 'album-del-yes', '', 'danger')}</div></div>`;
    return `<div class="album-tools">${App.button('✏️<span class="album-lbl"> Đổi tên</span>', 'album-rename', 'aria-label="Đổi tên album"')}${App.button(`${root.N3Art.uiIcon('quill')} Sửa bộ từ (${n})`, 'album-setup', '', n ? '' : 'primary')}${App.button('🗑️<span class="album-lbl"> Xoá</span>', 'album-del', 'aria-label="Xoá album"')}</div>`;
  }

  function flashView() {
    if (ui.setup && hasSet(ui.setup)) return setupView();
    ui.setup = null;
    const id = curAlbumId();
    if (ui.cram && ui.cram.id === id && id) return cramView();
    ui.cram = null;
    const { due, info, word } = currentFlash(), c = App.crew();
    const card = word && B().srs[word.id];
    const sub = info ? `${info.ids.length} từ trong ${isMine(id) ? 'bộ' : 'album'} · ${info.due.length} thẻ đến hạn · ${info.fresh.length} từ chưa học`
      : due.length + ' thẻ đến hạn ôn · lặp lại ngắt quãng, nhớ càng lâu khoảng cách càng dài';
    let body;
    if (word) {
      const meta = `${H.wordSrc(word)} · ${card ? H.SRS_BADGE[SRS.badge(card)] : '✨ Từ mới'}`;
      body = `${H.flashCardHTML('flashCard', 'flip', App.flipped, meta, word)}
        <div class="row">${App.button('← Chưa nhớ', 'review', 'data-remember="0"')}<span class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(word))}" aria-label="Phát âm"`)}${H.hasKanji(word.kanji) ? App.button('✍️', 'strokes', `data-word="${esc(word.kanji)}" data-tab="write" aria-label="Tự viết Kanji"`) : ''}</span>${App.button('Nhớ rồi →', 'review', 'data-remember="1"', 'primary')}</div>
        <p class="muted small">Vuốt hoặc dùng phím mũi tên trái/phải để đánh giá. Ôn hết lượt (≥ ${root.N3Economy.FLASH_ROUND_MIN_CARDS} thẻ): +${root.N3Economy.FLASH_ROUND_EXP} EXP · +${root.N3Economy.FLASH_ROUND_BERRY} berry, tối đa ${root.N3Economy.FLASH_ROUND_MAX} lượt/ngày.</p>`;
    } else if (info) {
      const more = info.fresh.length && !info.room;
      const msg = !info.ids.length ? isMine(id) ? 'Chưa có thẻ nào. Viết thẻ đầu tiên nhé~' : 'Album chưa có từ nào. Thêm vài từ để bắt đầu ôn nhé~'
        : more ? `Xong ${AL.LIMITS.fresh} từ mới của lượt này rồi! Còn ${info.fresh.length} từ chưa học.` : `Hết thẻ cần ôn trong ${isMine(id) ? 'bộ này' : 'album'} rồi~`;
      body = `<div class="panel buddy"><span class="face">${App.face(App.companion(), App.level())}</span><div class="stack"><p><strong>${c.name}:</strong> ${msg}</p>
        <div class="row" style="justify-content:flex-start">${!info.ids.length ? App.button(root.N3Art.uiIcon('quill') + (isMine(id) ? ' Viết thẻ' : ' Thêm từ'), 'album-setup', '', 'primary')
          : (more ? App.button(`+ Học tiếp ${Math.min(AL.LIMITS.fresh, info.fresh.length)} từ mới`, 'album-more', '', 'primary') : '') +
            App.button(`🔁 Ôn gấp cả ${isMine(id) ? 'bộ' : 'album'} (${info.ids.length} từ)`, 'album-cram', '', more ? '' : 'primary')}</div>
        ${info.ids.length ? '<p class="small muted">Ôn gấp: lật lại toàn bộ album không chờ hạn (ví dụ trước ngày thi). Không đổi lịch ôn.</p>' : ''}</div></div>`;
    } else {
      const unseen = App.db.vocab.size - Object.keys(B().srs).filter(x => App.db.vocab.has(x)).length;
      body = `<div class="panel buddy"><span class="face">${App.face(App.companion(), App.level())}</span><div class="stack"><p><strong>${c.name}:</strong> Rương trống rồi~ Hết thẻ đến hạn!</p>
        <div class="row" style="justify-content:flex-start">${unseen ? `<label>Thêm 10 thẻ mới từ <select id="addFrom">${[1, 2, 3, 4, 5].map(m => `<option value="${m}">Mondai ${m} · ${esc(App.db.mondai[m].info.vi)}</option>`).join('')}</select></label>${App.button('+ Thêm thẻ', 'add-batch', '', 'primary')}` : ''}${App.button('Tra thêm từ', 'dict')}</div></div></div>`;
    }
    return `<div class="narrow stack">${App.title(info ? root.N3Art.uiIcon(isMine(id) ? 'quill' : 'album') + ' ' + esc(setName(id)) : root.N3Art.navIcon('flashcard') + ' Rương flashcard', sub)}
      <div class="stack album-head">${albumBar(id)}${id ? albumTools(id) : ''}</div>
      ${srsSummary(info ? info.ids : null)}
      ${body}</div>`;
  }
  // Cân bằng EXP lần 2: không cộng EXP từng thẻ. Ôn hết hàng thẻ (≥ 10 thẻ) = 1 lượt: 10 EXP + 5 Berry,
  // tối đa 3 lượt / ngày có thưởng; Berry (cả nội tại Nami) tính vào trần Berry lặp lại 250 / ngày.
  const round = { n: 0 };
  function finishRound() {
    const E = root.N3Economy, n = round.n;
    round.n = 0;
    if (n < E.FLASH_ROUND_MIN_CARDS) return;
    const dt = P().dayTotals(B(), U.dayKey());
    if ((dt.fr || 0) >= E.FLASH_ROUND_MAX) { App.toast(`Xong lượt ${n} thẻ! Hôm nay đã đủ ${E.FLASH_ROUND_MAX} lượt có thưởng.`); return; }
    const C = root.N3Crew, cp = root.N3CrewPage;
    const withNami = C && cp ? C.applyPassive(cp.activeCrewId(), cp.activeCrewStage(), 'berry', E.FLASH_ROUND_BERRY, { feature: 'flash' }) : E.FLASH_ROUND_BERRY;
    const berry = E.clampBerryBonus(withNami, dt.rb || 0);
    App.addDaily('fr', 1);
    App.gainExp(E.FLASH_ROUND_EXP);
    if (berry) { App.addDaily('berry', berry); App.addDaily('rb', berry); }
    App.toast(`🃏 Xong lượt ${n} thẻ! +${E.FLASH_ROUND_EXP} EXP${berry ? ` · +${berry} berry` : ''}`);
  }
  function review(remembered) {
    const { word, info } = currentFlash();
    if (!word) return;
    if (info && !B().srs[word.id]) ui.fresh.n++;
    B().srs[word.id] = SRS.review(B().srs[word.id], remembered);
    App.addDaily('v', 1);
    if (root.N3Pomo) root.N3Pomo.growTree(2);
    const cardEl = $('#flashCard');
    if (root.N3FX) {
      if (remembered) { root.N3FX.ok(1); root.N3FX.floatText('✓ Đã nhớ', cardEl, 'good'); }
      else root.N3FX.bad();
    }
    round.n++;
    App.changed();
    App.flashId = null;
    App.flipped = false;
    if (!currentFlash().word) finishRound();
    App.render();
    App.announce(remembered ? 'Đã nhớ. Thẻ đã được lên lịch ôn.' : 'Chưa nhớ. Thẻ sẽ xuất hiện lại sau 10 phút.');
    const card = $('#flashCard');
    if (card) card.focus();
  }
  function flip() {
    if (ui.cram) { cramFlip(); return; }
    const { word } = currentFlash();
    if (!word) return;
    App.flipped = !App.flipped;
    const card = $('#flashCard');
    H.flipCardDOM(card, App.flipped);
    if (root.N3FX) root.N3FX.flip();
    if (card) card.focus();
    if (App.flipped && S().auto) App.speak(H.kanaOf(word));
  }
  /** Chấm thẻ: đang ôn gấp → chỉ đếm; còn lại → ghi SRS */
  const rate = remembered => (ui.cram ? cramMark(remembered) : review(remembered));

  // ---------------------------------------------------------------------------
  // Ôn gấp cả album (không ghi SRS)
  // ---------------------------------------------------------------------------
  function startCram(id, ids) {
    const order = U.shuffle(ids);
    ui.cram = { id, order, i: 0, ok: 0, miss: [], flipped: false };
    App.render();
    const card = $('#flashCard');
    if (card) card.focus();
  }
  function cramWord() { const c = ui.cram; return c && c.i < c.order.length ? wordOf(c.order[c.i]) : null; }
  function cramView() {
    const c = ui.cram, word = cramWord(), n = c.order.length;
    const head = App.title('🔁 Ôn gấp · ' + esc(setName(c.id)), 'Lật lần lượt cả album, không chờ hạn.');
    const note = '<p class="album-note" role="note">⚡ Chế độ ôn gấp — không đổi lịch ôn, không cộng EXP</p>';
    if (!word) {
      return `<div class="narrow stack">${head}${note}<div class="panel stack album-done"><h2>Xong ${n} từ!</h2>
        <p>Nhớ <strong>${c.ok}</strong> / ${n} · chưa nhớ <strong>${c.miss.length}</strong></p>
        <div class="row" style="justify-content:flex-start">${c.miss.length ? App.button(`🔁 Ôn lại ${c.miss.length} từ chưa nhớ`, 'cram-miss', '', 'primary') : ''}${App.button('Ôn gấp lại cả album', 'album-cram')}${App.button('← Về album', 'cram-exit')}</div></div></div>`;
    }
    return `<div class="narrow stack">${head}${note}
      <div class="row"><span class="small muted" aria-live="polite">Thẻ ${c.i + 1} / ${n} · nhớ ${c.ok}</span>${App.button('✕ Thoát', 'cram-exit', '', 'ghost')}</div>
      <div class="album-progress" aria-hidden="true"><span style="width:${Math.round(100 * c.i / n)}%"></span></div>
      ${H.flashCardHTML('flashCard', 'flip', c.flipped, `${H.wordSrc(word)} · ôn gấp`, word)}
      <div class="row">${App.button('← Chưa nhớ', 'cram-mark', 'data-remember="0"')}<span class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(word))}" aria-label="Phát âm"`)}${H.hasKanji(word.kanji) ? App.button('✍️', 'strokes', `data-word="${esc(word.kanji)}" data-tab="write" aria-label="Tự viết Kanji"`) : ''}</span>${App.button('Nhớ →', 'cram-mark', 'data-remember="1"', 'primary')}</div>
      <p class="muted small">Vuốt hoặc phím mũi tên trái/phải. Kết quả ôn gấp chỉ để bạn tự kiểm tra.</p></div>`;
  }
  function cramFlip() {
    const word = cramWord();
    if (!word) return;
    ui.cram.flipped = !ui.cram.flipped;
    const card = $('#flashCard');
    H.flipCardDOM(card, ui.cram.flipped);
    if (root.N3FX) root.N3FX.flip();
    if (card) card.focus();
    if (ui.cram.flipped && S().auto) App.speak(H.kanaOf(word));
  }
  function cramMark(remembered) {
    const c = ui.cram, word = cramWord();
    if (!word) return;
    if (remembered) c.ok++; else c.miss.push(word.id);
    c.i++;
    c.flipped = false;
    if (root.N3FX) {
      if (c.i >= c.order.length) root.N3FX.win();
      else if (remembered) root.N3FX.ok(1);
      else root.N3FX.bad();
    }
    App.render();
    App.announce(remembered ? 'Nhớ.' : 'Chưa nhớ.');
    const card = $('#flashCard') || $('.album-done .btn');
    if (card) card.focus();
  }

  // ---------------------------------------------------------------------------
  // Chọn từ cho album
  // ---------------------------------------------------------------------------
  const FROM_MINE = 6;   // giá trị lọc "thẻ tự viết", đứng sau Mondai 1–5
  /** Lọc từ theo chuỗi tìm (Kanji / hiragana / romaji / Hán Việt / nghĩa / từ gần nghĩa) và Mondai — dùng chung với Từ điển */
  function matchWords(query, mondai) {
    const key = U.fold(query);
    const loose = s => s.replace(/ou/g, 'o').replace(/uu/g, 'u');
    return (mondai === FROM_MINE ? myWords() : myWords().concat([...App.db.vocab.values()])).filter(w => (!mondai || mondai === FROM_MINE || w.mondai === mondai) && (!key ||
      [w.kanji, H.kanaOf(w), w.romaji, w.hanViet, w.meaning, w.synonym && w.synonym.word].some(value => {
        const k = U.fold(value);
        return k.includes(key) || loose(k).includes(loose(key));
      })));
  }
  /** Từ của các câu từng làm sai, chưa có trong album */
  function wrongWords(album) {
    const out = new Set();
    for (const qid of Object.keys(B().q)) {
      if (!(P().qStats(B(), qid).wrong > 0)) continue;
      const q = App.db.questions.get(qid);
      if (q && q.vocab && known(q.vocab) && !AL.has(album, q.vocab)) out.add(q.vocab);
    }
    return [...out];
  }
  const P = () => root.N3Progress;
  const FIELD = { k: 'cardK', r: 'cardR', m: 'cardM', ex: 'cardEx', hv: 'cardHv', exVi: 'cardExVi' };
  const writing = () => canWrite() && (isMine(ui.setup) || ui.mode === 'viet');
  /** Chữ đang gõ trong form (viết mới thì nhớ nháp trên máy) */
  function cardText() {
    if (!ui.card.text) ui.card.text = Object.assign({}, Store.local.cardDraft);
    return ui.card.text;
  }
  function saveDraft() {
    if (ui.card.edit) return;
    const t = cardText();
    Store.local.cardDraft = Object.values(t).some(Boolean) ? t : null;
    Store.saveLocal();
  }
  function clearCard(text) {
    ui.card = { text: text || {}, edit: '', bad: '' };
    saveDraft();
  }
  function cardForm() {
    const t = cardText(), edit = ui.card.edit;
    const field = (f, label, hint, need) => `<label class="card-field card-${f}" for="${FIELD[f]}"><span>${label}${need ? ' <b aria-hidden="true">*</b>' : ''}</span>
      <input class="search" type="text" id="${FIELD[f]}" data-card="${f}" maxlength="${C.LIMITS[f]}" value="${esc(t[f] || '')}" placeholder="${hint}" autocomplete="off" autocapitalize="off" ${f === 'k' || f === 'r' || f === 'ex' ? 'lang="ja"' : ''} ${need ? 'aria-required="true"' : ''} aria-invalid="${ui.card.bad === f}"></label>`;
    return `<form class="card-form" data-form="card" novalidate>
      ${field('k', 'Từ', 'Ví dụ: 転勤', true)}
      <div id="cardSame" aria-live="polite"></div>
      <div class="card-pair">${field('r', 'Cách đọc', 'てんきん')}${field('m', 'Nghĩa', 'chuyển công tác', true)}</div>
      ${field('ex', 'Ví dụ', '来月、大阪に転勤する。')}
      <details class="card-more" ${t.hv || t.exVi ? 'open' : ''}><summary>Thêm Hán Việt, dịch ví dụ</summary><div class="card-pair">${field('hv', 'Hán Việt', 'CHUYỂN CẦN')}${field('exVi', 'Dịch ví dụ', 'Tháng sau tôi chuyển đến Osaka.')}</div></details>
      <div id="cardPreview"></div>
      <div class="row card-btns">${edit ? App.button('Huỷ sửa', 'card-cancel', 'type="button"') + '<button type="submit" class="btn primary">Lưu thay đổi</button>'
        : '<button type="submit" class="btn" data-more="1">Lưu, viết tiếp</button><button type="submit" class="btn primary">Lưu thẻ</button>'}</div>
      <p class="small muted">${Store.adminMode ? 'Đang ở Admin: thẻ chỉ là dữ liệu thử, không lên tài khoản và widget.' : 'Đừng ghi thông tin riêng tư lên thẻ.'}</p></form>`;
  }
  /** Phần đổi theo chữ đang gõ: báo trùng + thẻ xem trước (không vẽ lại ô nhập) */
  function cardParts() {
    const same = $('#cardSame'), box = $('#cardPreview');
    if (!same || !box) return;
    const t = cardText(), clean = C.textOf(t), album = AL.get(albums(), ui.setup);
    const mine = clean.k ? C.findSame(clean, myWords().filter(w => w.id !== ui.card.edit)).same.filter(w => !clean.r || w.reading === clean.r || w.reading === w.kanji) : [];
    const kho = clean.k && !ui.card.edit ? C.findSame(clean, App.db.vocab.values()) : { same: [], sound: [] };
    // Một từ có thể nằm ở nhiều Mondai: chỉ hiện một dòng
    const row = (w, btn) => `<div class="album-row">${wordRow(w, btn)}</div>`;
    const use = w => (album ? AL.has(album, w.id) ? '<span class="small muted album-badge">đã có trong album</span>' : App.button('+ Dùng từ này', 'card-use', `type="button" data-id="${esc(w.id)}"`)
      : B().srs[w.id] ? '<span class="small muted album-badge">đã ở trong rương</span>' : App.button('+ Vào rương', 'card-use', `type="button" data-id="${esc(w.id)}"`));
    const seen = new Set();
    const list = (kho.same.length ? kho.same : kho.sound).filter(w => { const key = w.kanji + '|' + w.reading; return !seen.has(key) && seen.add(key); });
    same.innerHTML = (mine.length ? `<div class="card-same"><p><strong>Bạn đã viết thẻ này rồi.</strong></p>${row(mine[0], App.button('Mở thẻ cũ', 'card-edit', `type="button" data-id="${esc(mine[0].id)}"`))}</div>` : '') +
      (list.length ? `<div class="card-same"><p><strong>${kho.same.length ? 'Từ này đã có trong kho.' : 'Trong kho có từ cùng cách đọc.'}</strong> Bạn vẫn viết thẻ riêng được.</p>${list.slice(0, 2).map(w => row(w, use(w))).join('')}</div>` : '');
    box.innerHTML = clean.k ? H.flashCardHTML('cardFlip', 'card-flip', box.dataset.on === '1', 'Xem trước', C.toWord('', Object.assign({ m: '' }, clean))) : '';
    const btn = $('#cardFlip');
    if (btn) btn.type = 'button';
  }
  function editCard(id) {
    const card = C.get(B().cards, id);
    if (!card) return;
    ui.card = { text: C.textOf(card), edit: id, bad: '' };
    ui.del = '';
    ui.mode = 'viet';
    App.render();
    restoreFocus('#cardK');
    const form = $('.card-form');
    if (form) form.scrollIntoView({ block: 'center' });
  }
  function savedWhere() {
    if (Store.adminMode) return 'Dữ liệu thử của Admin.';
    const st = root.N3Cloud ? root.N3Cloud.state() : {};
    if (!st.user) return 'Mới lưu trên máy này.';
    return root.navigator.onLine === false ? 'Có mạng sẽ tự lưu lên tài khoản.' : 'Đang lưu lên tài khoản.';
  }
  const CARD_ERR = { k: 'Điền từ giúp mình nhé', m: 'Điền nghĩa giúp mình nhé', full: `Đã đủ ${C.LIMITS.cards} thẻ, xoá bớt thẻ cũ nhé`, size: 'Hết chỗ lưu thẻ, xoá bớt thẻ cũ hoặc viết ngắn lại nhé', gone: 'Thẻ này đã bị xoá ở máy khác' };
  function submitCard(more) {
    if (Store.readOnly) { App.toast('Chưa lưu được. Tải lại trang để cập nhật bản mới nhé'); return; }
    const edit = ui.card.edit, cards = B().cards;
    const r = edit ? C.update(cards, edit, cardText()) : C.create(cards, cardText());
    if (r.error) {
      ui.card.bad = FIELD[r.error] ? r.error : '';
      document.querySelectorAll('[data-card]').forEach(el => el.setAttribute('aria-invalid', String(el.dataset.card === ui.card.bad)));
      App.toast(CARD_ERR[r.error]);
      if (ui.card.bad) $('#' + FIELD[ui.card.bad]).focus();
      return;
    }
    const full = !edit && AL.get(albums(), ui.setup) && AL.setWord(albums(), ui.setup, r.id, true) === 'full';
    clearCard();
    App.changed();
    if (root.N3Cloud && root.N3Cloud.state().user) root.N3Cloud.pushNow();
    if (!edit && !more) { ui.setup = null; App.flashId = null; App.flipped = false; }
    App.render();
    if (!edit && !more) root.scrollTo(0, 0);
    restoreFocus(edit || more ? '#cardK' : '#flashCard');
    App.toast(full ? `Album đã đầy nên thẻ nằm ở “${MINE_NAME}”` : `✍️ ${edit ? 'Đã sửa thẻ' : 'Đã lưu thẻ'}. ${savedWhere()}`);
    App.announce(edit ? 'Đã sửa thẻ.' : 'Đã lưu thẻ.');
  }

  function setupView() {
    const mine = isMine(ui.setup);
    const back = `<div class="row" style="justify-content:flex-start">${App.button('← Xong, về ôn tập', 'album-setup-done', '', writing() ? '' : 'primary')}</div>`;
    const inside = '<section class="panel stack" aria-labelledby="albumInHead"><h2 id="albumInHead"></h2><div id="albumIn" class="album-list"></div></section></div>';
    const modes = canWrite() && !mine ? `<div class="row chips card-modes" role="group" aria-label="Cách thêm từ">${[['viet', '✍️ Viết thẻ mới'], ['kho', 'Chọn từ kho N3']].map(([k, label]) => `<button class="chip-btn" data-action="album-mode" data-mode="${k}" aria-pressed="${ui.mode === k}">${label}</button>`).join('')}</div>` : '';
    if (writing()) {
      return `<div class="narrow stack album-setup">${App.title(root.N3Art.uiIcon('quill') + ' ' + (mine ? MINE_NAME : 'Bộ từ · ' + esc(setName(ui.setup))), mine ? 'Tự gõ từ bạn muốn nhớ, rồi ôn như thẻ thường.' : `Thẻ viết ở đây vào luôn album này và bộ “${MINE_NAME}”.`)}
      ${back}<section class="panel stack" aria-labelledby="albumAddHead"><h2 id="albumAddHead">${ui.card.edit ? 'Sửa thẻ' : mine ? 'Viết thẻ' : 'Thêm từ'}</h2>${modes}${cardForm()}</section>${inside}`;
    }
    const chips = [0, 1, 2, 3, 4, 5].concat(canWrite() ? [FROM_MINE] : []).map(m => `<button class="chip-btn" data-action="album-filter" data-mode="${m}" aria-pressed="${ui.m === m}">${m === FROM_MINE ? MINE_NAME : m ? 'Mondai ' + m : 'Tất cả'}</button>`).join('');
    return `<div class="narrow stack album-setup">${App.title(root.N3Art.uiIcon('quill') + ' Bộ từ · ' + esc(setName(ui.setup)), 'Bấm vào từ để thêm / gỡ. Thay đổi được lưu ngay.')}
      ${back}
      <section class="panel stack" aria-labelledby="albumAddHead"><h2 id="albumAddHead">Thêm từ</h2>${modes}
        <label class="sr" for="albumQuery">Tìm từ để thêm</label><input class="search" type="search" id="albumQuery" placeholder="Ví dụ: 位置, いち, ichi, vị trí" value="${esc(ui.q)}" autocomplete="off">
        <div class="row chips" style="justify-content:flex-start">${chips}</div>
        <div id="albumAddBar"></div>
        <div id="albumMatches" class="album-list"></div></section>
      ${inside}`;
  }
  function wordRow(w, inner) {
    return `<span class="album-word"><span class="jp" lang="ja">${esc(w.kanji)}</span><small>${w.mine && w.reading === w.kanji ? '' : `<span lang="ja">${esc(H.kanaOf(w))}</span>${w.hanViet ? ' · ' + esc(w.hanViet) : ''} · `}${esc(w.meaning)}</small></span>${inner}`;
  }
  /** Vẽ lại phần thay đổi của màn chọn từ (giữ ô tìm kiếm đang gõ) */
  function setupParts() {
    if (!ui.setup || !$('#albumIn')) return;
    setupInside();
    if (writing()) { cardParts(); return; }
    const a = AL.get(albums(), ui.setup);
    const matches = matchWords(ui.q, ui.m), filtered = !!(U.fold(ui.q) || ui.m);
    const fresh = matches.filter(w => !AL.has(a, w.id)), wrong = wrongWords(a);
    const bar = ui.confirmAdd
      ? `<div class="album-confirm-inline" role="alert"><span>Thêm <strong>${ui.confirmAdd}</strong> từ vào album?</span>${App.button('Huỷ', 'album-add-cancel')}${App.button('Thêm', 'album-add-filter', 'data-ok="1"', 'primary')}</div>`
      : `<div class="row" style="justify-content:flex-start">${filtered ? App.button(`+ Thêm cả ${fresh.length} từ đang lọc`, 'album-add-filter', fresh.length ? '' : 'disabled') : ''}${App.button(`+ Từ hay làm sai (${wrong.length})`, 'album-add-wrong', wrong.length ? '' : 'disabled title="Chưa có câu làm sai nào có từ mới"')}</div>`;
    $('#albumAddBar').innerHTML = bar;
    $('#albumMatches').innerHTML = `<p class="small muted" role="status">${matches.length} từ${matches.length > SETUP_LIMIT ? ` · hiện ${SETUP_LIMIT} từ đầu, gõ thêm để lọc` : ''}</p>` +
      matches.slice(0, SETUP_LIMIT).map(w => {
        const on = AL.has(a, w.id);
        return `<button class="album-row album-pick m${w.mondai}" data-action="album-toggle" data-id="${esc(w.id)}" aria-pressed="${on}"><span class="album-tick" aria-hidden="true">${on ? '✓' : '+'}</span>${wordRow(w, `<span class="tag">${w.mine ? MINE_NAME : 'M' + w.mondai}</span>`)}</button>`;
      }).join('');
  }
  function setupInside() {
    const mine = isMine(ui.setup), ids = albumWords(ui.setup).reverse(), srs = B().srs;
    $('#albumInHead').textContent = mine ? `Thẻ đã viết (${ids.length}/${C.LIMITS.cards})` : `Trong album (${ids.length}/${AL.LIMITS.words})`;
    $('#albumIn').innerHTML = ids.length ? ids.map(id => {
      const w = wordOf(id), card = srs[id];
      if (ui.del === id) return `<div class="album-confirm-inline" role="alert"><span>Xoá hẳn thẻ <strong class="jp" lang="ja">${esc(w.kanji)}</strong>? Lịch ôn của thẻ cũng mất.</span>${App.button('Giữ lại', 'card-del-no', `data-id="${esc(id)}"`)}${App.button('Xoá thẻ', 'card-del-yes', `data-id="${esc(id)}"`, 'danger')}</div>`;
      const edit = w.mine ? `<button class="mode-icon" data-action="card-edit" data-id="${esc(id)}" aria-label="Sửa thẻ ${esc(w.kanji)}">✏️</button>` : '';
      const out = mine ? `<button class="mode-icon" data-action="card-del" data-id="${esc(id)}" aria-label="Xoá thẻ ${esc(w.kanji)}">🗑️</button>` : `<button class="mode-icon" data-action="album-remove" data-id="${esc(id)}" aria-label="Gỡ ${esc(w.kanji)} khỏi album">✕</button>`;
      return `<div class="album-row">${wordRow(w, `<span class="small muted album-badge">${card ? H.SRS_BADGE[SRS.badge(card)] : 'chưa học'}</span>${edit}${out}`)}</div>`;
    }).join('') : `<p class="muted small">${mine ? 'Chưa có thẻ nào. Viết thẻ đầu tiên ở trên nhé.' : writing() ? 'Chưa có từ nào. Viết thẻ ở trên hoặc chọn từ kho N3.' : 'Chưa có từ nào. Tìm và bấm vào từ ở trên để thêm.'}</p>`;
  }
  function restoreFocus(sel) {
    if (!sel) return;
    const el = document.querySelector(sel);
    if (el) el.focus({ preventScroll: true });
  }
  const attrSel = (action, id) => `[data-action="${action}"][data-id="${root.CSS && CSS.escape ? CSS.escape(id) : id}"]`;
  function addResult(r, what) {
    if (r.added) { App.changed(); H.hud(); }
    const full = r.full ? ` · ${r.full} từ chưa thêm được vì album đã đủ ${AL.LIMITS.words} từ (hoặc mọi album đã đủ ${AL.LIMITS.total} từ)` : '';
    App.toast(r.added ? `📁 +${r.added} ${what}${full}` : r.full ? 'Album đã đầy' : 'Không có từ mới để thêm');
    App.announce(`Đã thêm ${r.added} từ vào album.${full}`);
  }

  // ---------------------------------------------------------------------------
  // Từ điển
  // ---------------------------------------------------------------------------
  function dictionary() {
    const chips = [0, 1, 2, 3, 4, 5].concat(canWrite() ? [FROM_MINE] : []).map(m => `<button class="chip-btn" data-action="dict-filter" data-mode="${m}" aria-pressed="${App.dictMondai === m}">${m === FROM_MINE ? 'Từ mới thêm' : m ? 'Mondai ' + m : 'Tất cả'}</button>`).join('');
    return `<div class="narrow">${App.title(root.N3Art.uiIcon('dict') + ' Từ điển', `Tra ${App.db.vocab.size} từ bằng Hán tự, hiragana, romaji, Hán Việt hoặc tiếng Việt.`)}
      <label class="sr" for="query">Tìm từ vựng</label><input class="search" type="search" id="query" placeholder="Ví dụ: 位置, いち, ichi, vị trí" value="${esc(App.query)}" autocomplete="off">
      <div class="row chips" style="justify-content:flex-start;margin-top:10px">${chips}</div>
      <div id="matches" class="stack search-results"></div></div>`;
  }
  function dictionaryResults() {
    const matches = matchWords(App.query, App.dictMondai);
    const box = $('#matches');
    if (!box) return;
    box.innerHTML = `<p class="muted small" role="status">${matches.length} từ${matches.length > H.DICT_LIMIT ? ` · hiện ${H.DICT_LIMIT} kết quả đầu` : ''}</p>` +
      (canWrite() && (!matches.length || App.dictMondai === FROM_MINE) ? `<div class="row" style="justify-content:flex-start">${App.button(root.N3Art.uiIcon('quill') + (!matches.length && App.query.trim() ? ` Viết thẻ cho “${esc(App.query.trim().slice(0, C.LIMITS.k))}”` : ' Viết thẻ mới'), 'card-from-dict', '', 'primary')}</div>` : '') +
      matches.slice(0, H.DICT_LIMIT).map(w => {
        const card = B().srs[w.id];
        const when = [...(w.years || []), ...(w.periods || [])].join(', ');
        return `<article class="panel entry m${w.mondai}"><div class="row"><div><span class="tag">${H.wordSrc(w)}</span>${when ? ` <span class="small muted">${esc(when)}</span>` : ''}${w.tags ? ` <span class="small muted">· ${esc(w.tags.join(', '))}</span>` : ''}
          <h2>${w.mine && w.reading === w.kanji ? H.jp(w.kanji, 'head') : H.wordRuby(w.kanji, w.reading, 'head')}</h2><p class="muted">${esc(w.romaji)}</p></div>
          <div class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(w))}" aria-label="Phát âm"`)}${H.hasKanji(w.kanji) ? App.button('👀 Nét viết', 'strokes', `data-word="${esc(w.kanji)}"`) + App.button('✍️ Tự viết', 'strokes', `data-word="${esc(w.kanji)}" data-tab="write"`) : ''}${App.button(card ? H.SRS_BADGE[SRS.badge(card)] : '+ Vào rương', 'add', `data-id="${esc(w.id)}" ${card ? 'disabled' : ''}`)}${root.N3AlbumPicker.wordButton(w.id)}${w.mine ? App.button('✏️ Sửa', 'card-edit-dict', `data-id="${esc(w.id)}"`) : ''}</div></div>
          <p><strong>${esc(w.hanViet)}</strong>${w.hanViet ? ' · ' : ''}${esc(w.meaning)}</p>
          ${w.synonym ? `<p>${H.synonymHTML(w.synonym)}</p>` : ''}
          ${(w.examples || []).map(ex => `<p class="jp example" lang="ja">${H.ruby(ex.ja)}</p>${ex.vi ? `<p class="muted">${esc(ex.vi)}</p>` : ''}`).join('')}</article>`;
      }).join('');
  }

  // Đăng ký trang, hành động và sự kiện riêng
  Object.assign(App.pages, { flash: flashView, dict: dictionary });
  // Địa chỉ màn phụ: setup/<album> (chọn từ) · cram (ôn gấp, chỉ có trong bộ nhớ) · viet (link từ widget → form của "Thẻ của tôi")
  App.routes.flash = {
    get: () => (ui.setup ? ['setup', ui.setup] : ui.cram ? ['cram'] : []),
    set: ([sub, id]) => {
      if (sub === 'viet') { sub = 'setup'; id = MINE; }
      ui.setup = sub === 'setup' && hasSet(id) ? id : null;
      if (ui.setup) { Store.local.flashAlbum = id; Store.saveLocal(); }
      if (sub !== 'cram') ui.cram = null;
      ui.confirmAdd = 0;
      return null;
    }
  };
  App._dictRender = dictionaryResults;
  // Sau mỗi lần vẽ trang Flashcard: điền phần động của màn chọn từ hoặc cuộn chip album đang chọn vào khung nhìn
  App._flashRender = () => {
    if (ui.setup) { setupParts(); return; }
    const active = $('.album-bar .album-chip[aria-pressed="true"]');
    if (active && active.scrollIntoView) active.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  };

  const ADD_FIELD = '#cardK, #albumQuery';
  function openWriter() {
    pickAlbum(MINE);
    ui.setup = MINE;
    App.navigate('flash');
    root.scrollTo(0, 0);
    restoreFocus('#cardK');
  }
  function focusName() { const el = $('#albumName'); if (el) { el.focus(); el.select(); } }
  Object.assign(App.handlers, {
    flip: () => { if (Date.now() > skipClickUntil) flip(); },
    review: el => review(el.dataset.remember === '1'),
    add: el => {
      const id = el.dataset.id;
      if (!known(id) || B().srs[id]) return;
      B().srs[id] = SRS.newCard(Date.now() - 1);
      App.changed();
      H.hud();
      if (App.page === 'dict') { dictionaryResults(); $('#query').focus(); } else { el.disabled = true; el.innerHTML = root.N3Art.uiIcon('chest') + ' Đã vào rương'; }
      App.announce('Đã thêm vào rương flashcard.');
      App.toast('🃏 Đã cho vào rương');
    },
    'add-batch': () => {
      const m = Number($('#addFrom').value);
      const fresh = App.db.mondai[m].vocab.filter(w => !B().srs[w.id]).slice(0, 10);
      if (!fresh.length) { App.toast('Mondai ' + m + ' đã vào rương hết rồi'); return; }
      const now = Date.now() - 1;
      for (const w of fresh) B().srs[w.id] = SRS.newCard(now);
      App.changed();
      App.render();
      App.toast('🃏 +' + fresh.length + ' thẻ Mondai ' + m);
    },
    'dict-filter': el => { App.dictMondai = Number(el.dataset.mode); App.render(); },

    // ── Album ──
    'album-pick': el => { pickAlbum(el.dataset.id); App.render(); restoreFocus(attrSel('album-pick', el.dataset.id)); },
    'album-new': () => { ui.form = 'new'; App.render(); focusName(); },
    'album-rename': () => { ui.form = 'rename'; App.render(); focusName(); },
    'album-del': () => { ui.form = 'delete'; App.render(); restoreFocus('[data-action="album-cancel"]'); },
    'album-cancel': () => { const was = ui.form; ui.form = ''; App.render(); restoreFocus(was === 'new' ? '[data-action="album-new"]' : was === 'rename' ? '[data-action="album-rename"]' : '[data-action="album-del"]'); },
    'album-del-yes': () => {
      const id = curAlbumId(), name = AL.displayName(AL.get(albums(), id));
      if (!AL.remove(albums(), id)) return;
      pickAlbum('');
      App.changed();
      App.render();
      App.toast(`🗑️ Đã xoá album “${name}”`);
      App.announce('Đã xoá album. Tiến độ ôn của các từ vẫn được giữ.');
      restoreFocus('[data-action="album-pick"][data-id=""]');
    },
    'album-setup': () => { ui.setup = curAlbumId() || null; ui.confirmAdd = 0; ui.del = ''; App.render(); root.scrollTo(0, 0); restoreFocus(ADD_FIELD); },
    'album-mode': el => { ui.mode = el.dataset.mode; ui.confirmAdd = 0; if (ui.card.edit) clearCard(); App.render(); restoreFocus(ADD_FIELD); },
    'album-setup-done': () => { if (ui.card.edit) clearCard(); ui.del = ''; ui.setup = null; ui.confirmAdd = 0; App.flashId = null; App.flipped = false; App.render(); root.scrollTo(0, 0); },
    'album-filter': el => { ui.m = Number(el.dataset.mode); ui.confirmAdd = 0; document.querySelectorAll('[data-action="album-filter"]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); setupParts(); },
    'album-toggle': el => {
      const id = el.dataset.id, a = AL.get(albums(), ui.setup);
      if (!a || !known(id)) return;
      const on = !AL.has(a, id), r = AL.setWord(albums(), ui.setup, id, on);
      if (r === 'full') { App.toast(AL.count(a) >= AL.LIMITS.words ? `Album đã đủ ${AL.LIMITS.words} từ` : `Mọi album cộng lại đã đủ ${AL.LIMITS.total} từ`); return; }
      if (r !== true) return;
      App.changed();
      setupParts();
      restoreFocus(attrSel('album-toggle', id));
      App.announce(on ? 'Đã thêm vào album.' : 'Đã gỡ khỏi album.');
    },
    'album-remove': el => {
      const id = el.dataset.id;
      if (AL.setWord(albums(), ui.setup, id, false) !== true) return;
      App.changed();
      // Giữ vị trí bàn phím: chuyển sang nút gỡ kế tiếp
      const btns = [...document.querySelectorAll('[data-action="album-remove"]')], k = btns.indexOf(el);
      const next = btns[k + 1] || btns[k - 1];
      const nextId = next && next.dataset.id;
      setupParts();
      restoreFocus(nextId ? attrSel('album-remove', nextId) : '#albumQuery');
      App.announce('Đã gỡ khỏi album.');
    },
    'album-add-filter': el => {
      const a = AL.get(albums(), ui.setup);
      if (!a) return;
      const ids = matchWords(ui.q, ui.m).filter(w => !AL.has(a, w.id)).map(w => w.id);
      if (!ids.length) return;
      if (ids.length > CONFIRM_OVER && el.dataset.ok !== '1') { ui.confirmAdd = ids.length; setupParts(); restoreFocus('[data-action="album-add-cancel"]'); return; }
      ui.confirmAdd = 0;
      addResult(AL.addMany(albums(), ui.setup, ids), 'từ');
      setupParts();
      restoreFocus('#albumQuery');
    },
    'album-add-cancel': () => { ui.confirmAdd = 0; setupParts(); restoreFocus('#albumQuery'); },
    'album-add-wrong': () => {
      const a = AL.get(albums(), ui.setup);
      if (!a) return;
      addResult(AL.addMany(albums(), ui.setup, wrongWords(a)), 'từ hay làm sai');
      setupParts();
    },
    // ── Thẻ tự viết ──
    'card-flip': el => { const box = $('#cardPreview'), on = box.dataset.on !== '1'; box.dataset.on = on ? '1' : ''; H.flipCardDOM(el, on); if (root.N3FX) root.N3FX.flip(); },
    'card-use': el => {
      const id = el.dataset.id;
      if (AL.get(albums(), ui.setup)) {
        const r = AL.setWord(albums(), ui.setup, id, true);
        if (r === 'full') { App.toast('Album đã đầy'); return; }
        App.toast('📁 Đã thêm từ có sẵn vào album');
      } else {
        if (!B().srs[id]) B().srs[id] = SRS.newCard(Date.now() - 1);
        App.toast('🃏 Đã cho từ có sẵn vào rương');
      }
      clearCard();
      App.changed();
      App.render();
      restoreFocus('#cardK');
    },
    'card-edit': el => editCard(el.dataset.id),
    'card-cancel': () => { clearCard(); App.render(); restoreFocus('#cardK'); },
    'card-del': el => { ui.del = el.dataset.id; setupInside(); restoreFocus('[data-action="card-del-no"]'); },
    'card-del-no': el => { ui.del = ''; setupInside(); restoreFocus(attrSel('card-del', el.dataset.id)); },
    'card-del-yes': el => {
      const id = el.dataset.id;
      ui.del = '';
      if (C.remove(B().cards, id)) {
        delete B().srs[id];
        AL.list(albums()).forEach(a => AL.setWord(albums(), a.id, id, false));
        if (ui.card.edit === id) clearCard();
        App.changed();
        App.toast('🗑️ Đã xoá thẻ');
      }
      App.render();
      restoreFocus('#cardK');
    },
    'card-from-dict': () => {
      const q = App.query.trim();
      if (q && !matchWords(q, 0).length) clearCard(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(q) ? { k: q } : { m: q });
      openWriter();
    },
    'card-edit-dict': el => { openWriter(); editCard(el.dataset.id); },
    'album-more': () => { ui.fresh.n = 0; App.flashId = null; App.flipped = false; App.render(); restoreFocus('#flashCard'); },
    'album-cram': () => { const id = curAlbumId(); const ids = albumWords(id); if (ids.length) startCram(id, ids); },
    'cram-miss': () => { const c = ui.cram; if (c && c.miss.length) startCram(c.id, c.miss); },
    'cram-mark': el => cramMark(el.dataset.remember === '1'),
    'cram-exit': () => { ui.cram = null; App.flashId = null; App.flipped = false; App.render(); restoreFocus('[data-action="album-setup"]'); }
  });

  document.addEventListener('submit', event => {
    const form = event.target.closest && event.target.closest('form[data-form]');
    if (!form) return;
    event.preventDefault();
    if (form.dataset.form === 'card') { submitCard(!!(event.submitter && event.submitter.dataset.more)); return; }
    const name = AL.cleanName($('#albumName').value);
    if (!name) { App.toast('Hãy đặt tên cho album'); focusName(); return; }
    if (form.dataset.form === 'album-new') {
      const id = AL.create(albums(), name);
      if (!id) { App.toast(`Đã đủ ${AL.LIMITS.albums} album`); return; }
      App.changed();
      pickAlbum(id);
      ui.setup = id;          // tạo xong vào thẳng màn chọn từ
      App.render();
      root.scrollTo(0, 0);
      restoreFocus(ADD_FIELD);
      App.toast(`📁 Đã tạo album “${name}”`);
    } else {
      if (AL.rename(albums(), curAlbumId(), name)) App.changed();
      ui.form = '';
      App.render();
      restoreFocus('[data-action="album-rename"]');
    }
  });
  document.addEventListener('input', event => {
    if (event.target.id === 'query') { App.query = event.target.value; dictionaryResults(); }
    else if (event.target.id === 'albumQuery') { ui.q = event.target.value; ui.confirmAdd = 0; setupParts(); }
    else if (event.target.dataset && event.target.dataset.card) {
      const f = event.target.dataset.card;
      cardText()[f] = event.target.value;
      if (ui.card.bad === f) { ui.card.bad = ''; event.target.setAttribute('aria-invalid', 'false'); }
      saveDraft();
      cardParts();
    }
  });
  // Đang ở màn chọn từ mà dữ liệu đổi từ thiết bị khác (trang bị vẽ lại) → trả con trỏ về ô tìm kiếm / nút đang chọn
  document.addEventListener('focusin', event => {
    const t = event.target;
    if (!ui.setup || !t.closest || !t.closest('.album-setup')) return;
    ui.focus = t.id ? '#' + t.id : t.dataset.action && t.dataset.id ? attrSel(t.dataset.action, t.dataset.id) : null;
  });
  Store.subscribe(source => {
    if (source !== 'external' || App.page !== 'flash' || !ui.setup || !ui.focus) return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== appEl && document.contains(active)) return;
    const sel = ui.focus, el = document.querySelector(sel);
    if (!el) return;
    el.focus({ preventScroll: true });
    if (el.id === 'albumQuery' || el.dataset.card) { const n = el.value.length; el.setSelectionRange(n, n); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && event.target.id === 'albumName') { event.preventDefault(); App.handlers['album-cancel'](); return; }
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if ($('#strokeDialog').open || $('#resumeDialog').open || event.target.matches('input,select,textarea,[contenteditable],a')) return;
    if (App.page !== 'flash' || ui.setup) return;
    if (event.key === ' ' && !event.target.closest('button')) { event.preventDefault(); flip(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); rate(event.key === 'ArrowRight'); }
  });
  appEl.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || !event.target.closest('#flashCard')) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.target.closest('#flashCard').setPointerCapture(event.pointerId);
  });
  appEl.addEventListener('pointercancel', () => { swipe = null; });
  appEl.addEventListener('pointerup', event => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
    skipClickUntil = Date.now() + 350;
    rate(dx > 0);
  });
})(typeof window !== 'undefined' ? window : globalThis);
