const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第十版（2026-11）：發案畫面從下面滑上來、自訂標記改淡黃色、出過價的案件顯示進度條
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 390]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 844 } })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const W = (ms = 150) => p.waitForTimeout(ms);
    const js = (f, a) => p.evaluate(f, a);
    const act = async (a, x = {}) => { await js(([a, x]) => { const el = document.createElement('button'); el.dataset.act = a; Object.assign(el.dataset, x); document.body.appendChild(el); el.click(); el.remove(); }, [a, x]); await W(); };
    const go = async h => { await js(h => { location.hash = h; }, h); await W(250); };
    await p.goto(B + '#browse'); await js(() => { localStorage.clear(); localStorage.setItem('swaptime-intro-v1', '1'); }); await p.reload(); await W(300);
    await act('pick', { id: 'u1' }); await go('#browse');

    // 3. 第三十三版（使用者決定）：發案改成分頁，和其他分頁一樣換頁沒有特效（第十版的滑上來、滑下去和底下的複本都拿掉）
    const open = await js(() => new Promise(res => { document.querySelector('nav.tabs [data-v="post"]').click(); setTimeout(() => {
      const m = document.querySelector('main'); res({ ghost: !!document.querySelector('.k-ghost'), anim: getComputedStyle(m).animationName, top: Math.round(m.getBoundingClientRect().top), form: !!document.querySelector('form[data-form="post"]'), tabs: !!document.querySelector('nav.tabs') }); }, 40); }));
    ok(!open.ghost && open.anim === 'none' && open.top >= 63 && open.top < 70 && open.form && open.tabs, w + 'px 3 按「發案」分頁：直接換頁，沒有滑動和複本 ' + JSON.stringify(open));
    await go('#browse');

    // 4. 標記「自訂內容」：第十版是淡黃色；第十一版使用者改成淡藍色。仍要和提示框（淡紫、淺藍紫）、本體標籤（琥珀）不一樣
    await go('#task-t1');  /* 示範資料：王小明把林柏翰標成自訂內容 */
    const col = await js(() => { const bg = e => e ? getComputedStyle(e).backgroundColor : null; const tmp = document.createElement('div'); tmp.innerHTML = '<div class="banner warn">x</div><div class="banner info">x</div>'; document.querySelector('main').appendChild(tmp);
      const r = { chip: bg(document.querySelector('.taglink.tg-custom')), warn: bg(tmp.children[0]), info: bg(tmp.children[1]), role: bg(document.querySelector('.sum-role')) }; tmp.remove(); return r; });
    ok(col.chip === 'rgb(207, 229, 255)' && new Set(Object.values(col)).size === 4, w + 'px 4 自訂標記是淡藍色，和提示框、本體標籤分得開 ' + JSON.stringify(col));
    await go('#tags');
    ok(await js(() => getComputedStyle(document.querySelector('.card.mini.tp .taglink.tg-custom')).backgroundColor === 'rgb(207, 229, 255)'), w + 'px 4 標記過的人頁的自訂標記也是淡藍色');

    // 5. 出過價的案件顯示進度條（召喚替身階段）；沒出價的人照樣看不到
    await act('pick', { id: 'u3' }); await go('#task-t1');
    ok(await js(() => { const c = document.querySelector('.steps li.cur'); return !!c && c.textContent === '召喚替身'; }), w + 'px 5 出過價的案件：進度條停在「召喚替身」');
    await go('#task-t11');  /* 林柏翰也出過價，但本體選了別人 */
    ok(await js(() => !!document.querySelector('.steps')), w + 'px 5 本體選了別人、還在等確認時，出過價的人也看得到進度條');
    await act('pick', { id: 'u4' }); await go('#task-t1');
    ok(await js(() => !document.querySelector('.steps')), w + 'px 5 沒出價的人看不到進度條');
    await act('pick', { id: 'u3' }); await go('#task-t1');
    ok(await js(() => { const b = document.querySelector('[data-act="acceptPrice"]'), r = b.getBoundingClientRect(), n = document.querySelector('nav.tabs').getBoundingClientRect(); return r.bottom <= n.top; }), w + 'px 5 加了進度條之後，出價的按鈕仍在第一屏');

    ok(errs.length === 0, w + 'px no console errors ' + JSON.stringify(errs));
    await p.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
