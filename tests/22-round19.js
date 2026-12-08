const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第十九版（2026-11）：召喚替身時的出價卡放在摘要下面、白底；我的頁面的順序
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const W = (ms = 150) => p.waitForTimeout(ms);
  const js = (f, a) => p.evaluate(f, a);
  const act = async (a, x = {}) => { await js(([a, x]) => { const el = document.createElement('button'); el.dataset.act = a; Object.assign(el.dataset, x); document.body.appendChild(el); el.click(); el.remove(); }, [a, x]); await W(); };
  const go = async h => { await js(h => { location.hash = h; }, h); await W(250); };
  const st = () => js(() => JSON.parse(localStorage.getItem('swaptime-proto-v1')));
  const fresh = async uid => { await p.goto('about:blank'); await p.goto(B + '#browse'); await js(() => { localStorage.clear(); localStorage.setItem('swaptime-intro-v1', '1'); }); await p.reload(); await W(300); if (uid) await act('pick', { id: uid }); };
  const patch = async (src) => { await js(src => { const s = JSON.parse(localStorage.getItem('swaptime-proto-v1')); (new Function('s', src))(s); localStorage.setItem('swaptime-proto-v1', JSON.stringify(s)); }, src); await p.reload(); await W(300); };
  const ff = async min => { await act('openDemo'); await act('ff', { v: String(min) }); await act('close'); };
  const ferrText = () => js(() => (document.querySelector('.ferr') || {}).textContent || '');
  const place = () => js(() => { const nx = document.querySelector('.card.next'), sm = document.querySelector('.card.sum'); return { top: nx.getBoundingClientRect().bottom <= sm.getBoundingClientRect().top, bg: getComputedStyle(nx).backgroundColor }; });
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    await fresh('u1');
    // 1. 召喚替身：本體的「收到的出價」在摘要下面、白底
    await go('#task-t1'); let k = await place();
    ok(!k.top && k.bg === 'rgb(255, 255, 255)', w + 'px 1 收到的出價在摘要下面、白底');
    // 替身的「出價」卡也一樣（t2：林柏翰的案件，王小明可以出價）
    await go('#task-t2'); k = await place();
    ok(!k.top && k.bg === 'rgb(255, 255, 255)', w + 'px 1 出價卡在摘要下面、白底');
    // 確認接案起放上面、灰底（t11：陳怡君選了王小明）
    await go('#task-t11'); k = await place();
    ok(k.top && k.bg === 'rgb(230, 232, 238)' && (await js(() => document.querySelector('.card.next h2').textContent)) === '本體選了你！', w + 'px 1 確認接案在摘要上面、灰底（第二十七版標題「本體選了你！」）');
    ok(await js(() => { const b = document.querySelector('[data-act="acceptMatch"]').getBoundingClientRect(); return b.bottom <= innerHeight; }), w + 'px 1 確認接案按鈕在第一屏');
    await act('pick', { id: 'u2' }); await go('#task-t11'); k = await place();
    ok(k.top && k.bg === 'rgb(230, 232, 238)', w + 'px 1 待替身確認接案在摘要上面、灰底');
    await act('pick', { id: 'u3' }); await go('#task-t11'); k = await place();
    ok(!k.top, w + 'px 1 沒被選上的替身：卡片在摘要下面');
    // 2. 我的：個人資料、收款方式黏在一起，接著過去的案件、收藏的案件、標記過的人
    await go('#me');
    const m = await js(() => { const card = document.querySelector('.me-card'), rows = Array.from(document.querySelectorAll('main > .card.linkrow')); const r = e => e.getBoundingClientRect();
      return { order: rows.map(x => x.querySelector('b').textContent), gap1: r(rows[0]).top - r(card).bottom, gap2: r(rows[1]).top - r(rows[0]).bottom, gap3: r(rows[2]).top - r(rows[1]).bottom }; });
    ok(m.order.join('/') === '收款方式/過去的案件/收藏的案件/標記過的人', w + 'px 2 順序：' + m.order.join('/'));
    ok(m.gap1 <= 4 && m.gap2 >= 16 && m.gap3 <= 4, w + 'px 2 個人資料和收款方式黏在一起，過去的案件上面間隔大 ' + JSON.stringify(m));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r19-me-' + w + '.png') });
  }
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
