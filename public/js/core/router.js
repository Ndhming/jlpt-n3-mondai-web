/**
 * Nút Back / Forward / tải lại: nối trạng thái màn hình (N3App.page, param) với lịch sử trình duyệt.
 *
 * - Địa chỉ luôn SUY RA từ trạng thái app: sau mỗi lần vẽ, app.js gọi sync() để ghi địa chỉ khi màn đã đổi.
 *   Trang có màn phụ khai báo App.routes[trang] = { get() → parts[], set(parts) → { page?, param } | null }.
 * - Popup (hộp thoại, menu Thêm, menu người dùng): lúc mở thêm 1 bước lịch sử cùng địa chỉ → Back chỉ đóng popup;
 *   đóng bằng nút ✕ thì tự lùi lại bước đó. Cổng bắt buộc (đăng nhập / thiết lập) không đóng được bằng Back.
 * - Đang làm bài / đánh Boss: Back đã đổi địa chỉ rồi mới báo → tiến lại chỗ cũ, sau đó hỏi.
 *
 * history.state của mỗi bước: { n3: 1, i: thứ tự, r: địa chỉ, p: địa chỉ bước ngay trước, o: 1 nếu là bước của popup }
 */
(function (root) {
  'use strict';

  const App = root.N3App, R = root.N3Route;
  const $ = id => document.getElementById(id);
  const HOME = R.format('home');
  const WAIT_MS = 1500;

  let cur = null;        // bước lịch sử hiện tại (null = chưa khởi động)
  let wait = null;       // đang chờ popstate do chính mình gọi: { i, then, timer }
  let mode = '';         // 'replace' = lần ghi tới sửa bước hiện tại thay vì thêm bước mới
  let leaveTo = null;    // bước người dùng muốn tới khi đang được hỏi "Thoát bài?"
  let allow = false;     // đã đồng ý thoát → lần popstate tới không hỏi nữa
  const scroll = new Map();

  // --- Popup ---
  const gateLocked = () => !!(root.N3Onboard && root.N3Onboard.mode && root.N3Onboard.isOpen());
  /** Popup đóng được bằng Back. Không tính: hộp hỏi thoát (xử lý riêng), cổng bắt buộc, chọn Đồng minh lần đầu (Back = rời trang). */
  const popups = () => [...document.querySelectorAll('dialog[open]')]
    .filter(d => d.id !== 'leaveDialog' && d.id !== 'freeNpcDialog' && !(d.id === 'gateDialog' && gateLocked()));
  const menus = () => ['moreMenu', 'hudMenu'].map($).filter(m => m && !m.hidden);
  const popupOpen = () => popups().length > 0 || menus().length > 0;
  function closePopups() {
    popups().forEach(d => { if (d.id === 'strokeDialog') root.N3Strokes.close(); else d.close(); });
    App.closeMenus();
  }

  // --- Ghi lịch sử ---
  function here() {
    const r = App.routes[App.page];
    return R.format(App.page, r && r.get ? r.get() : []);
  }
  function put(kind, st) {
    if (kind === 'push') scroll.set(cur.i, root.scrollY);
    cur = Object.assign({ n3: 1 }, st);
    root.history[kind === 'push' ? 'pushState' : 'replaceState'](cur, '', st.r);
  }
  /** history.go do app gọi: popstate tương ứng chỉ xác nhận, không chuyển màn */
  function quietGo(delta, i, then) {
    if (wait) clearTimeout(wait.timer);
    wait = { i, then, timer: setTimeout(() => { wait = null; }, WAIT_MS) };
    root.history.go(delta);
  }

  /** App sắp tự đổi màn (vd phiên bị đóng ở máy khác), không phải người dùng chuyển → đừng thêm bước Back */
  function replaceNext() { mode = 'replace'; }

  /** Đưa địa chỉ về khớp với màn đang hiện */
  function sync() {
    if (!cur) return;
    if (wait) return;                       // xong popstate đang chờ sẽ gọi lại
    const want = here(), m = mode;
    mode = '';
    if (want !== cur.r) {
      if (cur.o) put('replace', { i: cur.i, r: want, p: cur.r });                                  // popup vừa đóng để sang màn mới
      else if (m === 'replace' || R.isSwap(cur.r, want)) put('replace', { i: cur.i, r: want, p: cur.p });
      else if (R.isTransient(cur.r)) {
        if (cur.p === want) { quietGo(-1, cur.i - 1); return; }
        put('replace', { i: cur.i, r: want, p: cur.p });
      } else put('push', { i: cur.i + 1, r: want, p: cur.r });
    }
    const open = popupOpen();
    if (open && !cur.o) put('push', { i: cur.i + 1, r: cur.r, p: cur.p, o: 1 });
    else if (!open && cur.o) quietGo(-1, cur.i - 1);
  }

  // --- Đọc lịch sử ---
  /** Địa chỉ → { page, param } mở được; sai / bị khoá → trang chủ */
  function resolve(hash) {
    const to = R.parse(hash), home = { page: 'home', param: null };
    if (!to || !App.pages[to.page]) return home;
    if (root.N3CrewPage && !root.N3CrewPage.canOpen(to.page)) return home;
    const r = App.routes[to.page];
    if (!r) return { page: to.page, param: null };
    return Object.assign({ page: to.page, param: null }, r.set(to.parts));
  }

  const inQuiz = () => App.page === 'quiz' && !!App.session && !App.session.finished;
  const leaveDialog = () => $('leaveDialog');

  function onPop(event) {
    if (!cur) return;
    let next = event.state && event.state.n3 ? event.state : null;
    if (wait) {
      const w = wait;
      clearTimeout(w.timer);
      wait = null;
      if (next && next.i === w.i) { cur = next; if (w.then) w.then(); sync(); return; }
    }
    if (!next) {                            // người dùng tự sửa địa chỉ trên thanh trình duyệt
      next = { n3: 1, i: cur.i + 1, r: root.location.hash || HOME, p: cur.r };
      root.history.replaceState(next, '', next.r);
    }
    const delta = next.i - cur.i;
    const stay = then => { if (delta) quietGo(-delta, cur.i, then); else if (then) then(); };
    const agreed = allow;
    allow = false;

    if (gateLocked()) { stay(); return; }
    if (leaveDialog().open) { leaveDialog().close(); stay(); return; }     // Back lần nữa khi đang hỏi = ở lại
    if (popupOpen()) {
      closePopups();
      if (!cur.o) { stay(); return; }
    }
    if (next.r === cur.r) { cur = next; sync(); return; }

    if (!agreed) {
      if (inQuiz()) { stay(() => askLeave(next.i)); return; }
      const boss = root.N3BossPage;
      if (boss && boss.asking()) { App.handlers['boss-leave-stay'](); stay(); return; }
      const to = R.parse(next.r) || { page: 'home' };
      if (boss && !boss.guardLeave(to.page, undefined, next.i)) { stay(); return; }
    }

    scroll.set(cur.i, root.scrollY);
    cur = next;
    mode = 'replace';
    const to = resolve(next.r);
    App.show(to.page, to.param);
    root.scrollTo(0, scroll.get(next.i) || 0);
  }

  // --- Hỏi trước khi thoát bài ---
  function askLeave(i) {
    if (!inQuiz()) return;
    leaveTo = i;
    const s = App.session, n = s.answers.filter(Boolean).length;
    $('leaveText').textContent = `Đã làm ${n}/${s.questions.length} câu. Bài được lưu lại, bạn có thể làm tiếp ở trang Luyện tập.`
      + (s.timed ? ' Đồng hồ thi thử vẫn chạy.' : '');
    leaveDialog().showModal();
  }
  /** Tới bước lịch sử i mà không hỏi lại (đã đồng ý thoát) */
  function goTo(i) {
    if (!cur || i === cur.i) return;
    allow = true;
    root.history.go(i - cur.i);
  }
  Object.assign(App.handlers, {
    'leave-stay': () => leaveDialog().close(),
    'leave-go': () => { leaveDialog().close(); if (leaveTo != null) goTo(leaveTo); leaveTo = null; }
  });

  /** Gọi 1 lần trước lần vẽ đầu tiên: mở đúng màn theo địa chỉ */
  function start() {
    if ('scrollRestoration' in root.history) root.history.scrollRestoration = 'manual';
    const st = root.history.state, to = resolve(root.location.hash);
    App.page = to.page;
    App.param = to.param;
    if (st && st.n3) cur = Object.assign({}, st);
    else {
      put('replace', { i: 0, r: HOME, p: '' });
      // Mở thẳng một màn: đặt Hải đồ ở dưới để Back không thoát web ngay
      const r = here();
      if (r !== HOME) put('push', { i: 1, r, p: HOME });
    }
    mode = 'replace';
    root.addEventListener('popstate', onPop);
    new MutationObserver(() => sync()).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden'] });
  }

  root.N3Router = { start, sync, replaceNext, goTo };
})(window);
