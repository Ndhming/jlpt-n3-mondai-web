/**
 * Bảng chọn album dùng chung (bản 2.4.1) — hộp thoại #albumDialog trong index.html. window.N3AlbumPicker
 *
 *   N3AlbumPicker.open(ids, { title, name, from })
 *     ids  : mã từ vựng (từ không có trong dữ liệu bị bỏ qua)
 *     title: tiêu đề hộp thoại · name: tên gợi ý khi tạo album mới · from: nút đã mở (để trả con trỏ về)
 *
 * 1 từ  → mỗi album là một nút bật / tắt (thêm hoặc gỡ từ đó).
 * Nhiều từ → bấm album để thêm các từ còn thiếu (không gỡ từ nào).
 * Ô "Album mới" tạo album và thêm luôn các từ. Thêm vào album KHÔNG tạo thẻ SRS (xem lib/albums.js).
 */
(function (root) {
  'use strict';

  const U = root.N3Util, AL = root.N3Albums, App = root.N3App, Store = root.N3Store;
  const { esc } = U;
  const $ = s => document.querySelector(s);
  const dlg = () => document.getElementById('albumDialog');
  const albums = () => Store.bundle.albums;
  const st = { ids: [], title: '', name: '', from: null, dirty: false };

  const inAlbum = a => st.ids.filter(id => AL.has(a, id)).length;

  function rowHTML(item) {
    const a = AL.get(albums(), item.id), have = inAlbum(a), n = st.ids.length, all = have === n;
    const one = n === 1;
    const state = one ? (all ? 'Đã có · bấm để gỡ' : 'Bấm để thêm') : all ? `Đã có đủ ${n} từ` : have ? `Đã có ${have}/${n} · bấm để thêm ${n - have} từ` : `Bấm để thêm ${n} từ`;
    return `<button class="album-row album-pick" data-action="ap-toggle" data-id="${esc(item.id)}" aria-pressed="${all}" ${!one && all ? 'aria-disabled="true"' : ''}>
      <span class="album-tick" aria-hidden="true">${all ? '✓' : have ? '–' : '+'}</span>
      <span class="album-word"><b class="album-chip-name">${root.N3Art.uiIcon('album')} ${esc(item.name)}</b><small>${state} · ${item.count}/${AL.LIMITS.words} từ</small></span></button>`;
  }

  function paint() {
    const box = $('#albumDialogBody');
    if (!box) return;
    const list = AL.list(albums()), n = st.ids.length, canNew = list.length < AL.LIMITS.albums;
    box.innerHTML = `<div class="row"><h2 id="albumDialogTitle">${root.N3Art.richLabel(st.title)}</h2><button class="mode-icon" data-action="ap-close" aria-label="Đóng">✕</button></div>
      <p class="muted small">${n === 1 ? 'Chọn album để thêm / gỡ từ này.' : `${n} từ · chọn album để thêm các từ còn thiếu.`} Thêm vào album không làm tăng số thẻ cần ôn.</p>
      ${list.length ? `<div class="album-list ap-list">${list.map(rowHTML).join('')}</div>` : '<p class="muted">Bạn chưa có album nào. Tạo album đầu tiên ở dưới nhé.</p>'}
      ${canNew ? `<form class="album-form ap-form" id="apForm"><label for="apName"><b>+ Album mới</b>${n > 1 ? ` <span class="muted small">(thêm luôn ${n} từ)</span>` : ''}</label>
        <div class="row ap-new"><input class="search" id="apName" maxlength="${AL.LIMITS.name}" autocomplete="off" placeholder="Tên album" value="${esc(st.name)}">
        <button class="btn" type="submit">Tạo</button></div></form>` : `<p class="muted small">Đã đủ ${AL.LIMITS.albums} album — xoá bớt ở ${root.N3Art.uiIcon('chest')} Flashcard để tạo mới.</p>`}
      <div class="row" style="justify-content:flex-end">${App.button('Xong', 'ap-close', '', list.length ? 'primary' : '')}</div>`;
  }

  function open(ids, opts) {
    const d = dlg();
    if (!d) return;
    const o = opts || {};
    st.ids = [...new Set((ids || []).filter(id => App.db && App.db.vocab.has(id)))];
    if (!st.ids.length) { App.toast('Không có từ nào để lưu'); return; }
    if (Store.readOnly) { App.toast('Dữ liệu đang ở chế độ chỉ đọc — tải lại trang để cập nhật bản mới'); return; }
    st.title = o.title || (st.ids.length === 1 ? '📁 Lưu vào album' : `📁 Lưu ${st.ids.length} từ vào album`);
    // Bỏ emoji đầu mỗi đoạn của nhãn bài: "Từ sai · 🔷 Mondai 4" → "Từ sai · Mondai 4"
    st.name = AL.cleanName(String(o.name || '').replace(/(^|· )[^\p{L}\p{N}·]+/gu, '$1'));
    st.from = o.from || null;
    st.dirty = false;
    paint();
    if (!d.open) d.showModal();
    const first = d.querySelector('.ap-list [aria-pressed="false"]') || d.querySelector('#apName') || d.querySelector('[data-action="ap-close"]');
    if (first) first.focus();
  }

  /** Đóng: trang bên dưới vẽ lại (số album trên nút 📁), con trỏ về nút đã mở */
  function onClose() {
    const from = st.from, sel = from && from.dataset && from.dataset.action ? `[data-action="${from.dataset.action}"][data-ids="${root.CSS && CSS.escape ? CSS.escape(from.dataset.ids || '') : ''}"]` : null;
    if (st.dirty) { st.dirty = false; App.render(); }
    const el = (from && document.contains(from) && from) || (sel && document.querySelector(sel));
    if (el) el.focus({ preventScroll: true });
    st.from = null;
  }

  function toggle(el) {
    const id = el.dataset.id, a = AL.get(albums(), id);
    if (!a) return;
    const name = AL.displayName(a);
    if (st.ids.length === 1) {
      const on = !AL.has(a, st.ids[0]), r = AL.setWord(albums(), id, st.ids[0], on);
      if (r === 'full') { App.toast(AL.count(a) >= AL.LIMITS.words ? `Album đã đủ ${AL.LIMITS.words} từ` : `Mọi album cộng lại đã đủ ${AL.LIMITS.total} từ`); return; }
      if (r !== true) return;
      App.announce(on ? `Đã thêm vào album ${name}.` : `Đã gỡ khỏi album ${name}.`);
      App.toast(on ? `📁 Đã thêm vào “${name}”` : `Đã gỡ khỏi “${name}”`);
    } else {
      const r = AL.addMany(albums(), id, st.ids);
      if (!r.added) { App.toast(r.full ? 'Album đã đầy' : 'Các từ này đã có trong album'); return; }
      const full = r.full ? ` · ${r.full} từ chưa thêm được vì đã đầy` : '';
      App.toast(`📁 +${r.added} từ vào “${name}”${full}`);
      App.announce(`Đã thêm ${r.added} từ vào album ${name}.${full}`);
    }
    st.dirty = true;
    App.changed();
    paint();
    const again = document.querySelector(`#albumDialog [data-action="ap-toggle"][data-id="${CSS.escape(id)}"]`);
    if (again) again.focus();
  }

  function submit(event) {
    event.preventDefault();
    const name = AL.cleanName($('#apName').value);
    if (!name) { App.toast('Hãy đặt tên cho album'); $('#apName').focus(); return; }
    const id = AL.create(albums(), name);
    if (!id) { App.toast(`Đã đủ ${AL.LIMITS.albums} album`); return; }
    const r = AL.addMany(albums(), id, st.ids);
    st.dirty = true;
    App.changed();
    App.toast(`📁 Đã tạo “${name}” với ${r.added} từ${r.full ? ` (${r.full} từ chưa thêm được vì đã đầy)` : ''}`);
    App.announce(`Đã tạo album ${name} với ${r.added} từ.`);
    st.name = '';
    paint();
    const again = document.querySelector(`#albumDialog [data-action="ap-toggle"][data-id="${CSS.escape(id)}"]`);
    if (again) again.focus();
  }

  Object.assign(App.handlers, {
    // Nút 📁 ở mọi trang: data-ids="id1 id2 …", data-name (tên gợi ý), data-title (tuỳ chọn)
    'album-open': el => open(String(el.dataset.ids || '').split(/\s+/).filter(Boolean), { name: el.dataset.name, title: el.dataset.title, from: el }),
    'ap-toggle': el => { if (el.getAttribute('aria-disabled') !== 'true') toggle(el); },
    'ap-close': () => { const d = dlg(); if (d && d.open) d.close(); }
  });

  /** Nút 📁 nhỏ cho 1 từ (Từ điển, khung giải thích): hiện số album đang chứa từ đó */
  function wordButton(id, classes) {
    const n = AL.list(albums()).filter(a => AL.has(AL.get(albums(), a.id), id)).length;
    return App.button(`${root.N3Art.uiIcon('album')}${n ? `<span class="ap-n">${n}</span>` : ''}`, 'album-open', `data-ids="${esc(id)}" aria-label="Lưu vào album${n ? ` (đang ở ${n} album)` : ''}" title="Lưu vào album"`, classes || '');
  }
  /** Nút lưu nhiều từ: label, ids, tên album gợi ý */
  const listButton = (label, ids, name, classes) => App.button(label, 'album-open', `data-ids="${esc(ids.join(' '))}" data-name="${esc(name || '')}"`, classes || '');

  const d = dlg();
  if (d) {
    d.addEventListener('close', onClose);
    d.addEventListener('submit', submit);
    // Phím trong hộp thoại không lọt ra trang bên dưới (1–4 trả lời câu, phím cách lật thẻ…)
    d.addEventListener('keydown', event => event.stopPropagation());
    d.addEventListener('click', event => { if (event.target === d) d.close(); });
  }
  // Dữ liệu đổi từ thiết bị khác khi đang mở → vẽ lại danh sách album
  Store.subscribe(source => { if (source === 'external' && d && d.open) paint(); });

  root.N3AlbumPicker = { open, wordButton, listButton, isOpen: () => !!(d && d.open) };
})(typeof window !== 'undefined' ? window : globalThis);
