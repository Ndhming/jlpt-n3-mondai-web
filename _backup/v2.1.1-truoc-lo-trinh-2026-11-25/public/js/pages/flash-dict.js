/**
 * Trang Flashcard (SRS) & Từ điển — tách từ app.js để giữ file lõi gọn gàng.
 * Đăng ký vào N3App.pages và N3App.handlers giống pomo.js / kanji.js.
 */
(function (root) {
  'use strict';

  const U = root.N3Util, SRS = root.N3SRS, Store = root.N3Store, App = root.N3App;
  const { esc } = U;
  const $ = s => document.querySelector(s);
  const appEl = $('#app');
  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const H = App._;

  let swipe = null, skipClickUntil = 0;

  // ---------------------------------------------------------------------------
  // Flashcard (SRS)
  // ---------------------------------------------------------------------------
  function currentFlash() {
    const due = H.dueIds();
    if (!due.includes(App.flashId)) App.flashId = due[0] || null;
    return { due, word: App.flashId ? App.db.vocab.get(App.flashId) : null };
  }
  function srsSummary() {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const [id, card] of Object.entries(B().srs)) if (App.db.vocab.has(id)) counts[SRS.badge(card)]++;
    return `<div class="srs-row">${counts.map((n, i) => `<div class="srs-cell"><small>${H.SRS_BADGE[i]}</small><strong>${n}</strong></div>`).join('')}</div>`;
  }
  function flashBack(word) {
    return `${H.wordRuby(word.kanji, word.reading, 'head word')}
      <strong>${esc(word.hanViet)}${word.hanViet ? ' · ' : ''}${esc(word.meaning)}</strong>
      ${word.synonym ? `<span>${H.synonymHTML(word.synonym)}</span>` : ''}
      ${word.examples ? `<span class="jp" lang="ja">${H.ruby(word.examples[0].ja)}</span>${word.examples[0].vi ? `<span class="small">${esc(word.examples[0].vi)}</span>` : ''}` : ''}
      <small>Bấm để xem mặt trước</small>`;
  }
  function flashView() {
    const { due, word } = currentFlash(), c = App.crew();
    const unseen = App.db.vocab.size - Object.keys(B().srs).filter(id => App.db.vocab.has(id)).length;
    const card = word && B().srs[word.id];
    return `<div class="narrow stack">${App.title('🃏 Rương flashcard', due.length + ' thẻ đến hạn ôn · lặp lại ngắt quãng, nhớ càng lâu khoảng cách càng dài')}
      ${srsSummary()}
      ${word ? `<button class="flash" id="flashCard" data-action="flip" aria-pressed="${App.flipped}">
        <small>Mondai ${word.mondai} · ${H.SRS_BADGE[SRS.badge(card)]}</small>
        ${App.flipped ? flashBack(word) : `<span class="big jp" lang="ja">${esc(word.kanji)}</span><small>Bấm để lật<span class="kbd-hint"> · phím cách</span></small>`}</button>
        <div class="row">${App.button('← Chưa nhớ', 'review', 'data-remember="0"')}<span class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(word))}" aria-label="Phát âm"`)}${H.hasKanji(word.kanji) ? App.button('✍️', 'strokes', `data-word="${esc(word.kanji)}" data-tab="write" aria-label="Tự viết Kanji"`) : ''}</span>${App.button('Nhớ rồi →', 'review', 'data-remember="1"', 'primary')}</div>
        <p class="muted small">Vuốt hoặc dùng phím mũi tên trái/phải để đánh giá. Mỗi thẻ ôn +3 EXP.</p>` :
      `<div class="panel buddy"><span class="face">${App.face(App.companion(), App.level())}</span><div class="stack"><p><strong>${c.name}:</strong> Rương trống rồi~ Hết thẻ đến hạn!</p>
        <div class="row" style="justify-content:flex-start">${unseen ? `<label>Thêm 10 thẻ mới từ <select id="addFrom">${[1, 2, 3, 4, 5].map(m => `<option value="${m}">Mondai ${m} · ${esc(App.db.mondai[m].info.vi)}</option>`).join('')}</select></label>${App.button('+ Thêm thẻ', 'add-batch', '', 'primary')}` : ''}${App.button('Tra thêm từ', 'dict')}</div></div></div>`}</div>`;
  }
  function review(remembered) {
    const { word } = currentFlash();
    if (!word) return;
    B().srs[word.id] = SRS.review(B().srs[word.id], remembered);
    App.addDaily('v', 1);
    App.gainExp(3);
    if (root.N3Pomo) root.N3Pomo.growTree(3);
    App.changed();
    App.flashId = null;
    App.flipped = false;
    App.render();
    App.announce(remembered ? 'Đã nhớ. Thẻ đã được lên lịch ôn.' : 'Chưa nhớ. Thẻ sẽ xuất hiện lại sau 10 phút.');
    const card = $('#flashCard');
    if (card) card.focus();
  }
  function flip() {
    const { word } = currentFlash();
    if (!word) return;
    App.flipped = !App.flipped;
    App.render();
    const card = $('#flashCard');
    if (card) card.focus();
    if (App.flipped && S().auto) App.speak(H.kanaOf(word));
  }

  // ---------------------------------------------------------------------------
  // Từ điển
  // ---------------------------------------------------------------------------
  function dictionary() {
    const chips = [0, 1, 2, 3, 4, 5].map(m => `<button class="chip-btn" data-action="dict-filter" data-mode="${m}" aria-pressed="${App.dictMondai === m}">${m ? 'Mondai ' + m : 'Tất cả'}</button>`).join('');
    return `<div class="narrow">${App.title('🔎 Từ điển', `Tra ${App.db.vocab.size} từ bằng Hán tự, hiragana, romaji, Hán Việt hoặc tiếng Việt.`)}
      <label class="sr" for="query">Tìm từ vựng</label><input class="search" type="search" id="query" placeholder="Ví dụ: 位置, いち, ichi, vị trí" value="${esc(App.query)}" autocomplete="off">
      <div class="row chips" style="justify-content:flex-start;margin-top:10px">${chips}</div>
      <div id="matches" class="stack search-results"></div></div>`;
  }
  function dictionaryResults() {
    const key = U.fold(App.query);
    const loose = s => s.replace(/ou/g, 'o').replace(/uu/g, 'u');
    const matches = [...App.db.vocab.values()].filter(w => (!App.dictMondai || w.mondai === App.dictMondai) && (!key ||
      [w.kanji, H.kanaOf(w), w.romaji, w.hanViet, w.meaning, w.synonym && w.synonym.word].some(value => {
        const k = U.fold(value);
        return k.includes(key) || loose(k).includes(loose(key));
      })));
    const box = $('#matches');
    if (!box) return;
    box.innerHTML = `<p class="muted small" role="status">${matches.length} từ${matches.length > H.DICT_LIMIT ? ` · hiện ${H.DICT_LIMIT} kết quả đầu` : ''}</p>` +
      matches.slice(0, H.DICT_LIMIT).map(w => {
        const card = B().srs[w.id];
        const when = [...(w.years || []), ...(w.periods || [])].join(', ');
        return `<article class="panel entry m${w.mondai}"><div class="row"><div><span class="tag">Mondai ${w.mondai}</span>${when ? ` <span class="small muted">${esc(when)}</span>` : ''}${w.tags ? ` <span class="small muted">· ${esc(w.tags.join(', '))}</span>` : ''}
          <h2>${H.wordRuby(w.kanji, w.reading, 'head')}</h2><p class="muted">${esc(w.romaji)}</p></div>
          <div class="row" style="gap:6px">${App.button('♪', 'say', `data-say="${esc(H.kanaOf(w))}" aria-label="Phát âm"`)}${H.hasKanji(w.kanji) ? App.button('👀 Nét viết', 'strokes', `data-word="${esc(w.kanji)}"`) + App.button('✍️ Tự viết', 'strokes', `data-word="${esc(w.kanji)}" data-tab="write"`) : ''}${App.button(card ? H.SRS_BADGE[SRS.badge(card)] : '+ Vào rương', 'add', `data-id="${esc(w.id)}" ${card ? 'disabled' : ''}`)}</div></div>
          <p><strong>${esc(w.hanViet)}</strong>${w.hanViet ? ' · ' : ''}${esc(w.meaning)}</p>
          ${w.synonym ? `<p>${H.synonymHTML(w.synonym)}</p>` : ''}
          ${(w.examples || []).map(ex => `<p class="jp example" lang="ja">${H.ruby(ex.ja)}</p>${ex.vi ? `<p class="muted">${esc(ex.vi)}</p>` : ''}`).join('')}</article>`;
      }).join('');
  }

  // Đăng ký trang, hành động và sự kiện riêng
  Object.assign(App.pages, { flash: flashView, dict: dictionary });
  App._dictRender = dictionaryResults;

  Object.assign(App.handlers, {
    flip: () => { if (Date.now() > skipClickUntil) flip(); },
    review: el => review(el.dataset.remember === '1'),
    add: el => {
      const id = el.dataset.id;
      if (!App.db.vocab.has(id) || B().srs[id]) return;
      B().srs[id] = SRS.newCard(Date.now() - 1);
      App.changed();
      H.hud();
      if (App.page === 'dict') { dictionaryResults(); $('#query').focus(); } else { el.disabled = true; el.textContent = '🃏 Đã vào rương'; }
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
    'dict-filter': el => { App.dictMondai = Number(el.dataset.mode); App.render(); }
  });

  document.addEventListener('input', event => {
    if (event.target.id !== 'query') return;
    App.query = event.target.value;
    dictionaryResults();
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if ($('#strokeDialog').open || $('#resumeDialog').open || event.target.matches('input,select,textarea,[contenteditable],a')) return;
    if (App.page !== 'flash') return;
    if (event.key === ' ' && !event.target.closest('button')) { event.preventDefault(); flip(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); review(event.key === 'ArrowRight'); }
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
    review(dx > 0);
  });
})(typeof window !== 'undefined' ? window : globalThis);
