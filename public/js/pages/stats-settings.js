/**
 * Trang Nhật ký (thống kê, biểu đồ 30 ngày) & Cài đặt (mục tiêu học, sao lưu) — tách từ app.js.
 * Đăng ký vào N3App.pages và N3App.handlers giống pomo.js / kanji.js.
 */
(function (root) {
  'use strict';

  const U = root.N3Util, A = root.N3Art, P = root.N3Progress, Store = root.N3Store;
  const Plan = root.N3Plan, ST = root.N3StudyTime, App = root.N3App;
  const { esc } = U;
  const $ = s => document.querySelector(s);
  const appEl = $('#app');
  const B = () => Store.bundle;
  const S = () => Store.bundle.settings;
  const H = App._;

  let resetArmed = 0;

  // ---------------------------------------------------------------------------
  // Nhật ký (thống kê)
  // ---------------------------------------------------------------------------
  function missList(n, m) {
    return Object.keys(B().q).filter(id => App.db.questions.has(id) && (!m || App.db.questions.get(id).mondai === m)).map(id => [id, P.qStats(B(), id)]).filter(([, s]) => s.wrong > 0)
      .sort((a, b) => b[1].wrong - a[1].wrong || b[1].last - a[1].last || (a[0] < b[0] ? -1 : 1)).slice(0, n);
  }
  /**
   * Biểu đồ cột chồng N ngày: câu đúng (dưới) + câu sai (trên) — một trục, chú thích + tooltip + bảng số liệu.
   * Màu đã kiểm tra bằng validator của skill dataviz (sáng: #2A7BBF/#D9467A, tối: #3D9DD9/#E0628F).
   */
  function dailyChart(n) {
    const days = U.lastDays(n).map(day => { const d = P.dayTotals(B(), day); return { day, ok: d.c, bad: Math.max(0, d.a - d.c) }; });
    const max = Math.max(5, ...days.map(d => d.ok + d.bad));
    const step = max <= 10 ? 5 : max <= 40 ? 10 : max <= 100 ? 25 : Math.ceil(max / 4 / 50) * 50;
    const top = Math.ceil(max / step) * step;
    const W = 600, Hh = 190, L = 34, R = 6, T = 8, Bm = 24, cw = (W - L - R) / n, bw = Math.max(4, cw - 4);
    const y = v => T + (Hh - T - Bm) * (1 - v / top);
    const label = day => day.slice(8) + '/' + day.slice(5, 7);
    const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    const bar = (x, y0, y1, cls, round) => {
      const h = y0 - y1;
      if (h <= 0) return '';
      const r = round ? Math.min(4, h, bw / 2) : 0;
      return `<path class="${cls}" d="M${x} ${y0}V${y1 + r}${r ? `Q${x} ${y1} ${x + r} ${y1}H${x + bw - r}Q${x + bw} ${y1} ${x + bw} ${y1 + r}` : `H${x + bw}`}V${y0}Z"/>`;
    };
    const cols = days.map((d, i) => {
      const x = L + i * cw + (cw - bw) / 2, base = y(0), yOk = y(d.ok), yAll = y(d.ok + d.bad);
      return `<g class="col" data-tip="${label(d.day)}: ${d.ok + d.bad} câu · ${d.ok} đúng · ${d.bad} sai">
        <rect class="hit" x="${L + i * cw}" y="${T}" width="${cw}" height="${Hh - T - Bm}"/>
        ${bar(x, base, yOk, 'ok', !d.bad)}${d.bad ? bar(x, d.ok ? yOk - 2 : base, yAll, 'bad', true) : ''}</g>`;
    }).join('');
    const xlabels = days.map((d, i) => (i % 7 === (n - 1) % 7 ? `<text class="axis" x="${L + i * cw + cw / 2}" y="${Hh - 6}" text-anchor="middle">${label(d.day)}</text>` : '')).join('');
    const grid = ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const total = days.reduce((a, d) => a + d.ok + d.bad, 0);
    return `<div class="chart-wrap">
      <div class="legend" aria-hidden="true"><span><i class="sw ok"></i>Câu đúng</span><span><i class="sw bad"></i>Câu sai</span></div>
      <svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Biểu đồ số câu đúng và sai mỗi ngày trong ${n} ngày, tổng ${total} câu">${grid}${cols}<line class="base" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>${xlabels}</svg>
      <div class="chart-tip" role="status" hidden></div>
      <details class="small"><summary>Xem bảng số liệu</summary><table class="data-table"><thead><tr><th>Ngày</th><th>Đúng</th><th>Sai</th><th>Tỉ lệ</th></tr></thead><tbody>
      ${days.filter(d => d.ok + d.bad).reverse().map(d => `<tr><td>${label(d.day)}</td><td>${d.ok}</td><td>${d.bad}</td><td>${Math.round(100 * d.ok / (d.ok + d.bad))}%</td></tr>`).join('') || '<tr><td colspan="4">Chưa có dữ liệu</td></tr>'}</tbody></table></details>
    </div>`;
  }

  function stats() {
    const confusions = new Map();
    for (const id of Object.keys(B().q)) {
      const q = App.db.questions.get(id);
      if (!q || ![1, 2, 4].includes(q.mondai)) continue;
      const picks = P.qStats(B(), id).picks;
      for (const [k, n] of Object.entries(picks)) {
        const pair = JSON.stringify([q.choices[q.answer - 1], q.choices[Number(k) - 1], q.mondai === 1 && H.hasKanji(q.target) ? q.target : '']);
        confusions.set(pair, (confusions.get(pair) || 0) + n);
      }
    }
    const ranking = (map, n) => [...map].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
    const goalMin = S().dailyMin, misses = missList(10, App.statsMondai), t = App.totals();
    const chips = [0, 1, 2, 3, 4, 5].map(m => `<button class="chip-btn" data-action="stats-filter" data-mode="${m}" aria-pressed="${(App.statsMondai || 0) === m}">${m ? 'M' + m : 'Tất cả'}</button>`).join('');
    return `${App.title(root.N3Art.uiIcon('log') + ' Nhật ký hàng hải', 'Thói quen học, độ chính xác từng đảo và những câu cần ôn.')}${H.metrics()}
    <div class="section stack">
      <section class="panel"><h2>📈 Tiến bộ 30 ngày</h2><p class="muted">Số câu đã làm mỗi ngày, chia đúng / sai. Rê chuột hoặc chạm vào cột để xem số.</p>${dailyChart(30)}</section>
      <section class="panel"><h2>${root.N3Art.uiIcon('calendar')} Hoạt động 28 ngày</h2><p class="muted">Ô càng hồng càng nhiều phút học (đậm nhất = đủ ${goalMin} phút). Từ cũ đến mới. Tổng: ${Math.floor(t.sec / 60)} phút học thực · ${t.a} câu · ${t.v} thẻ · ${t.w} chữ viết · ${t.pc} <img src="img/gomu.webp" alt="Pomodoro" class="gomu-ic"> (${t.pm} phút).</p><div class="strip" role="list">
      ${U.lastDays(28).map(date => {
        const d = P.dayTotals(B(), date), min = Math.floor(d.sec / 60), n = d.a + d.v;
        const lv = min >= goalMin ? 3 : min >= Math.ceil(goalMin / 2) ? 2 : (min || n) ? 1 : 0;
        return `<span role="listitem" class="day" data-lv="${lv}" title="${date}: ${min} phút · ${n} lượt"><span class="sr">${date}, ${min} phút, ${n} lượt học</span></span>`;
      }).join('')}</div></section>
      <section class="panel"><h2>🏝️ Độ chính xác theo đảo</h2>${[1, 2, 3, 4, 5].map(m => {
        const acc = H.accuracy(m), info = App.db.mondai[m].info;
        return `<div class="setting"><div class="row"><span><img src="${A.ISLANDS[m].img}" alt="" class="gomu-ic" aria-hidden="true"> Mondai ${m} · ${esc(info.vi)} ${App.starHTML(H.islandStars(m))}</span><strong>${acc ? acc.pct + '% · ' + acc.n + ' lượt' : 'Chưa luyện'}</strong></div>${acc ? App.progress(acc.pct, 100, info.vi) : ''}</div>`;
      }).join('')}</section>
      <section class="panel"><div class="row"><h2>${root.N3Art.uiIcon('seaking')} Câu hay sai</h2>${misses.length ? App.button('🔁 Làm lại các câu này', 'retry-misses', '', 'primary') : ''}</div><div class="row chips" style="justify-content:flex-start;margin:6px 0">${chips}</div>${misses.length ? `<ol class="list">${misses.map(([id, s]) => {
        const q = App.db.questions.get(id);
        return `<li><span class="tag">M${q.mondai}</span> <span class="jp" lang="ja">${H.promptHTML(q, true)}</span> → <span class="jp" lang="ja">${H.correctHTML(q)}</span> · <b>sai ${s.wrong}/${s.n} lần</b>${H.viHTML(q)}</li>`;
      }).join('')}</ol>` : "<p class='muted'>Câu đã trả lời sai sẽ xuất hiện ở đây.</p>"}</section>
      <section class="panel"><h2>🔀 Cặp dễ nhầm</h2>${confusions.size ? `<p class="muted">Đáp án đúng → phương án đã chọn (Mondai 1, 2, 4)</p><ul class="list">${ranking(confusions, 8).map(([k, n]) => {
        const [expected, selected, target] = JSON.parse(k);
        const shown = target ? root.N3Ruby.targetRuby(target, expected) : esc(expected);
        return `<li><span class="jp" lang="ja">${shown} → ${esc(selected)}</span> · ${n} lần</li>`;
      }).join('')}</ul>` : "<p class='muted'>Cặp từ và cách đọc bị nhầm sẽ xuất hiện ở đây.</p>"}</section>
    </div>`;
  }

  // ---------------------------------------------------------------------------
  // Cài đặt
  // ---------------------------------------------------------------------------
  function stageTotal() {
    let n = 0;
    for (let m = 1; m <= 5; m++) n += Plan.stageCount(App.db.mondai[m].sets.reduce((a, set) => a + set.questions.length, 0));
    return n;
  }
  function goalSection() {
    const s = S(), now = Date.now(), y = new Date(now).getFullYear();
    const left = Plan.daysLeft(s.examMonth, s.examYear, now);
    const total = stageTotal(), remaining = total - Object.values(B().path).filter(r => r.done).length;
    const sug = Plan.suggestPace(remaining, left != null && left >= 0 ? left : null);
    const years = [...new Set([y, y + 1, y + 2, s.examYear].filter(Boolean))].sort();
    const mins = [...new Set([...Plan.DAILY_MIN_OPTIONS, s.dailyMin])].sort((a, b) => a - b);
    const p = ST.progress(H.todaySec(), s.dailyMin);
    const examLine = left == null ? 'Chưa chọn kỳ thi'
      : left < 0 ? `Kỳ ${Plan.examLabel(s.examMonth, s.examYear)} đã qua — hãy chọn kỳ sau`
        : `Thi ${Plan.examLabel(s.examMonth, s.examYear)} · còn <b>${left}</b> ngày`;
    return `<section class="panel stack" id="goalSection"><h2>${root.N3Art.uiIcon('target')} Mục tiêu học</h2>
      <p class="goal-line">${examLine} · hôm nay ${p.min}/${p.goal} phút</p>
      <label class="row setting">Kỳ thi JLPT N3 <span class="row" style="gap:6px">
        <select data-setting="examMonth" aria-label="Tháng thi">${s.examMonth ? '' : '<option value="0" selected>Chưa chọn</option>'}${Plan.EXAM_MONTHS.map(m => `<option value="${m}" ${m === s.examMonth ? 'selected' : ''}>Tháng ${m}</option>`).join('')}</select>
        <select data-setting="examYear" aria-label="Năm thi">${s.examYear ? '' : '<option value="0" selected>Năm</option>'}${years.map(v => `<option value="${v}" ${v === s.examYear ? 'selected' : ''}>${v}</option>`).join('')}</select></span></label>
      <label class="row setting">Thời gian học mỗi ngày <select data-setting="dailyMin">${mins.map(m => `<option value="${m}" ${m === s.dailyMin ? 'selected' : ''}>${m} phút</option>`).join('')}</select></label>
      <label class="row setting"><span>Số chặng lộ trình mỗi ngày <small class="muted">· lộ trình ${total} chặng${left != null && left >= 0 ? ` · gợi ý ${sug.pace} chặng/ngày` : ''}</small></span>
        <select data-setting="pathPerDay">${Plan.PACE_OPTIONS.map(v => `<option value="${v}" ${v === s.pathPerDay ? 'selected' : ''}>${v} chặng</option>`).join('')}</select></label>
      <div class="row" style="justify-content:flex-start">${App.button(root.N3Art.navIcon('lo-trinh') + ' Chạy lại phần thiết lập', 'setup-again')}</div></section>`;
  }
  function profileNameSection() {
    const cur = P.profileName(B());
    return `<section class="panel stack" id="profileNameSection"><h2>🪪 Tên gọi của bạn</h2>
      <p class="small muted">Hiển thị trong hồ sơ (khi bấm vào ảnh đại diện trên thanh đầu trang) và trên Bảng Xếp Hạng (2–24 ký tự).</p>
      <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">
        <input id="settingsNameInput" class="ssj-input" style="max-width:260px;margin:0" type="text" maxlength="24" value="${esc(cur)}" placeholder="Nhập tên gọi của bạn…" aria-label="Tên gọi của bạn">
        ${App.button('💾 Lưu tên', 'save-profile-name', '', 'primary')}
      </div>
      <div id="settingsNameErr" class="small" style="color:#EF4444;min-height:1.1em;font-weight:700" role="alert"></div></section>`;
  }
  function settings() {
    const s = S(), idx = App.db.index, size = (JSON.stringify(B()).length / 1024).toFixed(0);
    const voices = H.jaVoices();
    return `<div class="narrow stack">${App.title(root.N3Art.uiIcon('settings') + ' Cài đặt', 'Mục tiêu học, tài khoản, cách học và sao lưu tiến độ.')}
      ${profileNameSection()}
      ${goalSection()}
      ${root.N3Cloud ? `<section class="panel stack" id="cloudSection">${root.N3Cloud.sectionHTML()}</section>` : ''}
      ${root.N3NotifyClient && root.N3NotifyClient.sectionHTML() ? `<section class="panel stack" id="notifySection">${root.N3NotifyClient.sectionHTML()}</section>` : ''}
      ${root.N3WidgetClient && root.N3WidgetClient.sectionHTML() ? `<section class="panel stack" id="widgetSection">${root.N3WidgetClient.sectionHTML()}</section>` : ''}
      <section class="panel"><h2>Trải nghiệm</h2>
      ${[['dark', 'Giao diện tối (biển đêm)'], ['furigana', 'Furigana trên Hán tự (ẩn ở từ được hỏi cho tới khi trả lời)'], ['sound', 'Âm báo đúng/sai'], ['auto', 'Tự phát âm khi lật thẻ'], ['vibrate', 'Rung khi trả lời sai']].map(([key, label]) => `<label class="row setting">${label}<input type="checkbox" data-setting="${key}" ${s[key] ? 'checked' : ''}></label>`).join('')}
      <label class="row setting"><span>Hiện bản dịch câu đề (sau khi trả lời) <small class="muted">· đã duyệt ${H.viCount().toLocaleString('vi-VN')}/${App.db.questions.size.toLocaleString('vi-VN')} câu</small></span><input type="checkbox" data-setting="showVi" ${H.showVi() ? 'checked' : ''}></label>
      <label class="row setting">Giọng đọc tiếng Nhật <span class="row" style="gap:6px"><select data-setting="voice"><option value="">Tự động · ưu tiên giọng nữ${root.N3Voice.auto(voices) ? ' (' + esc(root.N3Voice.auto(voices).name) + ')' : ''}</option>${voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>${App.button('♪', 'say', 'data-say="こんにちは、いっしょにがんばろう" aria-label="Nghe thử"')}</span></label></section>
      <section class="panel stack"><h2>💾 Sao lưu tiến độ</h2>
        <p class="muted">${Store.error ? esc(Store.error) : 'Tự lưu trên máy này sau mỗi câu trả lời.'} Xuất tệp để giữ một bản sao; nhập tệp sẽ <b>gộp</b> với tiến độ hiện có (không ghi đè).</p>
        <p class="small muted">Hiện có: ${Object.keys(B().q).length} câu đã làm · ${Object.keys(B().srs).length} thẻ · ${root.N3Albums ? root.N3Albums.list(B().albums).length : 0} album · ${Store.canPreview() ? root.N3Cards.count(B().cards) + ' thẻ tự viết · ' : ''}${Object.keys(B().sets).length} đề có điểm · ${size} KB · schema ${B().schema}${Store.imported.length ? ' · đã gộp dữ liệu từ bản mẫu cũ' : ''}</p>
      <div class="row" style="justify-content:flex-start">${App.button('Xuất tiến độ (.json)', 'export-save')}<label class="btn">Nhập &amp; gộp tiến độ<input type="file" id="restore" accept=".json,application/json" class="sr"></label>${App.button('Xóa toàn bộ', 'reset')}</div><div id="saveStatus" role="status"></div></section>
      <section class="panel stack"><h2>${root.N3Art.uiIcon('books')} Dữ liệu đề</h2>
        <button type="button" class="muted" data-action="admin-tap" style="all:unset;display:block;width:100%;text-align:left;cursor:default;color:var(--muted);touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent">Phiên bản dữ liệu <b>${esc(idx.version)}</b> · ${App.db.vocab.size} từ vựng · ${idx.mondai.reduce((n, m) => n + m.questions, 0)} câu theo Mondai · ${idx.tongHop.questions} câu đề dự đoán.</button>
        <ul class="list small">${idx.mondai.map(m => `<li>Mondai ${m.mondai} ${H.jp(m.ja)} ${esc(m.vi)}: ${m.questions} câu / ${m.sets} đề · ${m.vocab} từ</li>`).join('')}</ul>
        <p class="small muted">Nét viết Kanji: dữ liệu <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer">KanjiVG</a> (CC BY-SA 3.0).</p></section></div>`;
  }
  function downloadJSON(name, value) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function importBackup(data) {
    let incoming;
    if (data && data.schema != null) incoming = P.normalize(data);
    else if (data && Array.isArray(data.events) && data.cards && typeof data.cards === 'object') incoming = P.fromLegacy(data, 'legacy');
    else throw new Error('Tệp không phải bản sao lưu tiến độ.');
    incoming.epoch = B().epoch;
    const before = Object.keys(B().q).length;
    Store.replace(P.merge(B(), incoming), 'local');
    return Object.keys(B().q).length - before;
  }

  function chartTip(event) {
    const col = event.target.closest && event.target.closest('.chart .col');
    const wrap = event.target.closest && event.target.closest('.chart-wrap');
    document.querySelectorAll('.chart .col.on').forEach(c => { if (c !== col) c.classList.remove('on'); });
    if (!wrap) return;
    const tip = wrap.querySelector('.chart-tip');
    if (!col) { tip.hidden = true; return; }
    col.classList.add('on');
    tip.textContent = col.dataset.tip;
    tip.hidden = false;
    const box = wrap.getBoundingClientRect(), r = col.querySelector('.hit').getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min(box.width - tip.offsetWidth, r.left - box.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
  }

  // Đăng ký trang, hành động và sự kiện riêng
  Object.assign(App.pages, { stats, settings });
  App.importBackup = importBackup;
  App.stageTotal = stageTotal;

  Object.assign(App.handlers, {
    'stats-filter': el => { App.statsMondai = Number(el.dataset.mode); App.render(); },
    'save-profile-name': () => {
      const inp = document.getElementById('settingsNameInput');
      const err = document.getElementById('settingsNameErr');
      if (!inp) return;
      const NF = root.N3NameFilter;
      const check = NF ? NF.validate(inp.value) : { ok: !!inp.value.trim(), clean: inp.value.trim(), error: 'Hãy nhập tên gọi của bạn nhé!' };
      if (!check.ok) {
        if (err) err.textContent = check.error;
        inp.focus();
        return;
      }
      if (err) err.textContent = '';
      P.setProfileName(B(), check.clean);
      App.changed();
      if (H.hud) H.hud();
      App.toast(`🪪 Đã đổi tên gọi thành "${check.clean}"!`);
    },
    'retry-misses': () => H.startRetry(missList(10, App.statsMondai).map(([id]) => App.db.questions.get(id)), '👾 Ôn câu hay sai'),
    'admin-tap': (() => {
      let taps = 0, last = 0;
      return () => {
        const now = Date.now();
        taps = now - last < 1500 ? taps + 1 : 1;
        last = now;
        if (taps >= 5) {
          taps = 0;
          if (root.N3AdminUI && root.N3AdminUI.openPasscodeModal) root.N3AdminUI.openPasscodeModal();
        }
      };
    })(),
    'export-save': () => {
      if (App.session && !App.session.finished) App.persistSession();
      const b = P.normalize(B());
      b.exportedAt = new Date().toISOString();
      downloadJSON('haitrinh-n3-tien-do-' + U.dayKey() + '.json', b);
      App.toast('💾 Đã xuất file sao lưu');
    },
    reset: el => {
      if (Date.now() - resetArmed > 4000) { resetArmed = Date.now(); el.textContent = 'Bấm lần nữa để xóa'; return; }
      const fresh = P.empty();
      fresh.epoch = Date.now();
      fresh.settings = Object.assign({}, S());
      App.session = null;
      H.clearTimer();
      Store.replace(fresh, 'local');
      App.navigate('home');
      App.toast('Đã xóa toàn bộ tiến độ');
    }
  });

  appEl.addEventListener('pointermove', chartTip);
  appEl.addEventListener('pointerdown', chartTip);
  appEl.addEventListener('pointerleave', () => { const t = document.querySelector('.chart-tip'); if (t) t.hidden = true; });

  document.addEventListener('change', async event => {
    const el = event.target;
    if (el.id !== 'restore') return;
    const file = el.files && el.files[0];
    el.value = '';
    if (!file) return;
    try {
      const added = importBackup(JSON.parse(await file.text()));
      App.render();
      App.toast('💾 Đã gộp file sao lưu' + (added > 0 ? ` (+${added} câu đã làm)` : ''));
    } catch (e) {
      const box = $('#saveStatus');
      if (box) box.textContent = e instanceof SyntaxError ? 'Tệp không phải JSON hợp lệ.' : e.message;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
