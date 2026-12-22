// Kiểm tra bố cục thẻ đảo (Hải đồ) & đầu trang đảo: tên tiếng Nhật và ví dụ tiếng Nhật xuống dòng riêng, không bị cắt ngang.
'use strict';
const { openEdge, sleep } = require('./lib/cdp');

const BASE = process.argv[2] || 'http://localhost:3123/';
const failures = [];
const check = (ok, label, detail) => {
  console.log((ok ? 'OK   ' : 'FAIL ') + label + (detail ? ' — ' + detail : ''));
  if (!ok) failures.push(label + (detail ? ' (' + detail + ')' : ''));
};

(async () => {
  const ed = await openEdge({ port: 9342, size: '390,844', profilePrefix: 'n3-islands-' });
  try {
    await ed.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await ed.send('Page.navigate', { url: BASE });
    check(await ed.ready(), 'Tải xong trang web');
    await ed.evalJs(`(() => { N3Progress.setOnboarded(N3Store.bundle, true); N3Store.changed(); N3Cloud.simulate(); })()`);
    await sleep(600);

    // 1) Kiểm tra 5 thẻ đảo trên Hải đồ ở màn hình điện thoại 390px
    const mobileCards = await ed.evalJs(`(() => {
      return [1, 2, 3, 4, 5].map(m => {
        const card = document.querySelector('.island.m' + m);
        const h3 = card && card.querySelector('.isle-info h3');
        const jp = h3 && h3.querySelector('.jp');
        if (!h3 || !jp) return { m, missing: true };
        const cs = getComputedStyle(jp);
        const range = document.createRange();
        range.setStart(h3.firstChild, 0);
        range.setEnd(h3.firstChild, h3.firstChild.textContent.trimEnd().length);
        const viRect = range.getBoundingClientRect();
        const jpRect = jp.getBoundingClientRect();
        return {
          m,
          display: cs.display,
          belowVi: jpRect.top >= viRect.bottom - 2,
          singleLine: jp.getClientRects().length === 1,
          viBottom: Math.round(viRect.bottom),
          jpTop: Math.round(jpRect.top),
          lines: jp.getClientRects().length
        };
      });
    })()`);

    for (const c of mobileCards) {
      check(
        !c.missing && c.display === 'block' && c.belowVi && c.singleLine,
        `Hải đồ 390px · Mondai ${c.m}: tên tiếng Nhật xuống dòng riêng, không gãy chữ`,
        `display=${c.display}, viBottom=${c.viBottom}, jpTop=${c.jpTop}, lines=${c.lines}`
      );
    }

    const overflowMobile = await ed.evalJs(`document.documentElement.scrollWidth <= window.innerWidth + 1`);
    check(overflowMobile, 'Hải đồ 390px không tràn ngang');

    // Chụp ảnh thẻ đảo trên điện thoại (cuộn tới Hải đồ)
    await ed.evalJs(`document.querySelector('.sea-map').scrollIntoView({ block: 'start' })`);
    await sleep(300);
    await ed.shot('islands-mobile-light', 'n3-e2e-');

    // Chụp chế độ tối trên điện thoại
    await ed.evalJs(`document.documentElement.dataset.theme = 'dark'`);
    await sleep(200);
    await ed.shot('islands-mobile-dark', 'n3-e2e-');
    await ed.evalJs(`delete document.documentElement.dataset.theme`);
    await sleep(150);

    // 2) Kiểm tra đầu trang Đảo (Mondai 3 & 4) ở 390px
    for (const m of [3, 4]) {
      await ed.evalJs(`N3App.navigate('island', ${m})`);
      await sleep(300);
      const head = await ed.evalJs(`(() => {
        const h1 = document.querySelector('.island-head h1');
        const jp = h1 && h1.querySelector('.jp');
        if (!h1 || !jp) return { missing: true };
        const cs = getComputedStyle(jp);
        const range = document.createRange();
        range.setStart(h1.firstChild, 0);
        range.setEnd(h1.firstChild, h1.firstChild.textContent.trimEnd().length);
        const viRect = range.getBoundingClientRect();
        const jpRect = jp.getBoundingClientRect();
        return {
          display: cs.display,
          belowVi: jpRect.top >= viRect.bottom - 2,
          singleLine: jp.getClientRects().length === 1,
          viBottom: Math.round(viRect.bottom),
          jpTop: Math.round(jpRect.top),
          lines: jp.getClientRects().length
        };
      })()`);
      check(
        !head.missing && head.display === 'block' && head.belowVi && head.singleLine,
        `Trang Đảo 390px · Mondai ${m}: tiêu đề tiếng Nhật xuống dòng riêng`,
        `display=${head.display}, viBottom=${head.viBottom}, jpTop=${head.jpTop}, lines=${head.lines}`
      );
    }

    // 3) Kiểm tra desktop 1366x768: cả tên tiếng Nhật lẫn ví dụ tiếng Nhật xuống dòng riêng
    await ed.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await ed.evalJs(`N3App.navigate('home')`);
    await sleep(400);

    const desktopCards = await ed.evalJs(`(() => {
      return [1, 2, 3, 4, 5].map(m => {
        const card = document.querySelector('.island.m' + m);
        const p = card && card.querySelector('.isle-info p');
        const ex = p && p.querySelector('.isle-ex');
        if (!p || !ex) return { m, missing: true };
        const range = document.createRange();
        range.setStart(p.firstChild, 0);
        range.setEnd(p.firstChild, p.firstChild.textContent.trimEnd().length);
        const taskRect = range.getBoundingClientRect();
        const exRect = ex.getBoundingClientRect();
        return {
          m,
          belowTask: exRect.top >= taskRect.bottom - 2,
          taskBottom: Math.round(taskRect.bottom),
          exTop: Math.round(exRect.top)
        };
      });
    })()`);

    for (const c of desktopCards) {
      check(
        !c.missing && c.belowTask,
        `Hải đồ 1366px · Mondai ${c.m}: ví dụ tiếng Nhật xuống dòng riêng dưới mô tả`,
        c.missing ? 'thiếu .isle-ex' : `taskBottom=${c.taskBottom}, exTop=${c.exTop}`
      );
    }

    await ed.evalJs(`document.querySelector('.sea-map').scrollIntoView({ block: 'start' })`);
    await sleep(300);
    await ed.shot('islands-desktop', 'n3-e2e-');

    // 4) Đồng bộ tên Đảo Wano (không còn "Tứ Hoàng") ở Hải đồ và phiên Thi thử
    const homeHasOld = await ed.evalJs(`document.body.innerText.includes('Tứ Hoàng')`);
    check(!homeHasOld, 'Trang chủ / Hải đồ không còn chữ "Tứ Hoàng"');

    await ed.evalJs(`N3App.navigate('practice')`);
    await sleep(250);
    await ed.click('[data-action=mock]');
    await sleep(300);
    const mockHead = await ed.evalJs(`(() => {
      const strong = document.querySelector('#app .narrow .row strong');
      const img = strong && strong.querySelector('img');
      return {
        text: strong ? strong.textContent.trim() : '',
        imgSrc: img ? img.getAttribute('src') : ''
      };
    })()`);
    check(
      mockHead.text.includes('Đảo Wano · Thi thử như đề thật') && !mockHead.text.includes('Tứ Hoàng') && mockHead.imgSrc === 'img/ui/torii.webp',
      'Thi thử dùng đúng nhãn "Đảo Wano · Thi thử như đề thật" và icon cổng torii (ui/torii.webp, 18/12)',
      `text="${mockHead.text}", imgSrc="${mockHead.imgSrc}"`
    );

    check(ed.logs.length === 0, 'Không có lỗi console/exception', ed.logs.join(' | '));
  } finally {
    await ed.close();
  }
  if (failures.length) {
    console.error('\nFAILURES:\n- ' + failures.join('\n- '));
    process.exit(1);
  }
})();
