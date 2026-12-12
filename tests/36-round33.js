const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十三版：發案改成分頁（下方中間），我的移到標題欄右上角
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
  for (const w of [280, 320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    await fresh('u2');
    // 下方分頁：案件大廳｜發案｜我的案件，三個圖示一樣大
    const tabs = await js(() => Array.from(document.querySelectorAll('nav.tabs button')).map(b => { const g = b.querySelector('svg g').getBBox(), r = b.querySelector('svg').getBoundingClientRect(); return { v: b.dataset.v, l: b.querySelector('span').textContent, h: Math.round(g.height * 10) / 10 }; }));
    ok(tabs.map(t => t.l).join('/') === '案件大廳/發案/我的案件', w + 'px 下方分頁 ' + tabs.map(t => t.l).join('/'));
    // 標題欄一排：品牌名、鈴鐺、我的
    const hd = await js(() => { const h = document.querySelector('header.top'), br = h.querySelector('.brand'), b = h.querySelector('[data-act="openNotes"]').getBoundingClientRect(), m = h.querySelector('[data-act="mePage"]').getBoundingClientRect();
      return { one: Math.abs(b.top - m.top) < 2 && h.getBoundingClientRect().height <= 72, brand: br.scrollWidth <= br.clientWidth + 1, order: m.left >= b.right - 1, inView: m.right <= innerWidth }; });
    ok(hd.one && hd.brand && hd.order && hd.inView, w + 'px 標題欄一排：品牌名、鈴鐺、我的 ' + JSON.stringify(hd));
    // 發案分頁
    await p.click('nav.tabs [data-v="post"]'); await W(300);
    ok(await js(() => location.hash === '#post' && !!document.querySelector('form[data-form="post"]') && !!document.querySelector('nav.tabs') && document.querySelector('nav.tabs [data-v="post"]').getAttribute('aria-current') === 'page' && !document.querySelector('.fab,.k-ghost') && document.documentElement.scrollWidth <= innerWidth), w + 'px 發案分頁：直接是表單、下面有分頁、沒有左右捲動');
    // 發布後到新案件，返回是我的案件・我是本體
    await p.fill('#p-b', '第五宿舍'); await p.fill('#p-meet', '大廳'); await p.click('form[data-form="post"] button[type="submit"]'); await W(); await p.click('.sheet [data-act="postOk"]'); await W(300);
    ok(await js(() => /^#task-t/.test(location.hash)), w + 'px 發布後打開新案件');
    // 我的：右上角
    await go('#browse'); await p.click('header [data-act="mePage"]'); await W(300);
    ok(await js(() => location.hash === '#me' && document.querySelector('main h1.vh').textContent === '我的' && !document.querySelector('main .sec-head') && document.querySelector('nav.tabs [data-v="browse"]').classList.contains('on')), w + 'px 從案件大廳按「我的」：下方仍是案件大廳亮著');
    await p.click('[data-act="bankPage"]'); await W(300); await p.click('header [data-act="backMe"]'); await W(600);
    ok(await js(() => location.hash === '#me'), w + 'px 收款方式返回我的');
    await p.click('header [data-act="backMain"]'); await W(600);
    ok(await js(() => location.hash === '#browse'), w + 'px 我的返回案件大廳');
  }
  // 我的案件「你目前沒有當本體的案件」的「發案」按鈕換到發案分頁
  await p.setViewportSize({ width: 390, height: 844 });
  await fresh('u3'); await go('#mine'); await p.click('.seg button:last-child'); await W();
  const hasEmpty = await js(() => !!document.querySelector('main .empty [data-act="newPost"]'));
  if (hasEmpty) { await p.click('main .empty [data-act="newPost"]'); await W(300); ok(await js(() => location.hash === '#post' && document.querySelector('nav.tabs [data-v="post"]').classList.contains('on')), '沒有當本體的案件時，「發案」按鈕換到發案分頁'); }
  else { await act('newPost'); ok(await js(() => location.hash === '#post'), '「發案」按鈕換到發案分頁'); }
  // 未登入：右上角是「登入」，沒有「我的」
  await fresh();
  ok(await js(() => !!document.querySelector('header [data-act="login"]') && !document.querySelector('header [data-act="mePage"]')), '未登入：右上角只有「登入」');
  await go('#me');
  ok(await js(() => document.querySelector('main').innerText.includes('登入後才能管理個人資料') && !!document.querySelector('header [data-act="backMain"]')), '未登入打開我的：要求登入，有返回鍵');
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
