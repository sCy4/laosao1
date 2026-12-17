const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 方案 K（Material Design 3）：全站
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 390]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: 'dark' })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const W = (ms = 150) => p.waitForTimeout(ms);
    const js = (f, a) => p.evaluate(f, a);
    const act = async (a, x = {}) => { await js(([a, x]) => { const el = document.createElement('button'); el.dataset.act = a; Object.assign(el.dataset, x); document.body.appendChild(el); el.click(); el.remove(); }, [a, x]); await W(); };
    const go = async h => { await js(h => { location.hash = h; }, h); await W(250); };
    await p.goto(B + '#browse'); await js(() => { localStorage.clear(); localStorage.setItem('swaptime-intro-v1', '1'); }); await p.reload(); await W(300);
    await act('pick', { id: 'u1' });

    // 全站都是方案 K：方案 I 的樣式和閃屏都拿掉了；手機是深色模式時每一頁仍是淺色底
    ok(await js(() => !document.getElementById('theme-i') && !!document.getElementById('theme-k') && !document.getElementById('theme-k').media), w + 'px 只有方案 K 一套樣式');
    const pages = ['#browse', '#post', '#mine', '#me', '#bank', '#past', '#favs', '#tags', '#profile', '#task-t1', '#task-t8', '#task-t11'];
    for (const h of pages) {
      await go(h);
      const f = await js(() => {
        const small = [];
        document.querySelectorAll('header.top *, main *, nav.tabs *').forEach(el => {
          if (!Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())) return;
          const cs = getComputedStyle(el), rc = el.getBoundingClientRect();
          if (rc.width < 2 || cs.visibility === 'hidden' || el.closest('[aria-hidden="true"]')) return;  /* 視覺隱藏、給螢幕閱讀器的字不算；純裝飾的字（例如換成箭頭圖示的「›」）也不算 */
          if (parseFloat(cs.fontSize) < 12) small.push(el.textContent.trim().slice(0, 10) + ' ' + cs.fontSize);
        });
        return { bg: getComputedStyle(document.body).backgroundColor, sw: document.documentElement.scrollWidth, small };
      });
      ok(f.bg === 'rgb(255, 255, 255)' && f.sw <= w && f.small.length === 0, w + 'px ' + h + '：淺色底、沒有左右捲動、字不小於 12px ' + (f.small.length ? JSON.stringify(f.small) : ''));
    }
    await go('#task-t3'); await go('#mine');  /* 第二十五版：有未讀留言的 t3 也算待你處理，先打開讀過，才有一般的橫條可以比 */
    if (w === 390) await p.screenshot({ path: OUT + '/k-mine-390.png', fullPage: true });

    // 元件的樣子
    ok(await js(() => { const on = document.querySelector('nav.tabs button.on'), bf = getComputedStyle(on, '::before'), f = on.querySelector('svg .i-f');
      return on.dataset.v === 'mine' && bf.backgroundColor === 'rgb(217, 226, 255)' && bf.width === '64px' && !!f && getComputedStyle(f).display !== 'none'; }), w + 'px 底部導覽列：圖示在膠囊裡，選中的分頁膠囊有底色、圖示換成實心');
    ok(await js(() => { const c = getComputedStyle(document.querySelector('.card.task')); return c.borderRadius === '12px' && c.boxShadow === 'none' && c.backgroundColor === 'rgb(255, 255, 255)' && c.borderTopWidth === '1px'; }), w + 'px 案件卡片：12px 圓角的白底外框卡（設計評論後）');
    ok(await js(() => { const t = document.querySelector('.tc-bar.todo'), n = document.querySelector('.tc-bar:not(.todo)');
      return !!t && getComputedStyle(t).color === 'rgb(186, 26, 26)' && !!t.querySelector('.tc-dot') && !!n && getComputedStyle(n).color !== getComputedStyle(t).color; }), w + 'px 輪到你的狀態列是紅點加紅字（設計評論後不用大片色塊），其他是灰字');
    // 我是本體＝琥珀、我是替身＝青：兩個都有醒目的底色，而且顏色不同
    ok(await js(() => { const bg = s => getComputedStyle(document.querySelector(s)).backgroundColor;
      return bg('.card.task.is-poster .tc-tab') === 'rgb(255, 214, 161)' && bg('.card.task.is-worker .tc-tab') === 'rgb(163, 233, 240)'; }), w + 'px 身分標籤：我是本體是琥珀色、我是替身是青色');
    ok(await js(() => Array.from(document.querySelectorAll('.tc-d')).every(d => /^\d+月\d+日（[日一二三四五六]）$/.test(d.textContent))), w + 'px 日期方塊的文字內容仍是「11月20日（五）」');

    // 動態只在「換了」的那一次播放：切換身分時勾勾長出來；收藏等其他原因重畫時不重播
    await act('seg', { k: 'mineRole', v: 'own' });
    ok(await js(() => !!document.querySelector('.seg button.on.k-in')), w + 'px 切換「我是替身／我是本體」時勾勾有動畫');
    await act('fav', { id: 't2' }); await act('fav', { id: 't2' });
    ok(!(await js(() => !!document.querySelector('.seg button.on.k-in, nav.tabs button.on.k-in'))), w + 'px 其他原因重畫畫面時不重播動畫');
    await go('#browse'); await p.click('nav.tabs [data-v="mine"]'); await W(250);
    ok(await js(() => !!document.querySelector('nav.tabs button.on.k-in')), w + 'px 換到別的分頁時，膠囊從中間展開');

    // 上方應用程式列往下捲時換底色
    await js(() => window.scrollTo(0, 400)); await W(400);  /* 底色有 0.2 秒的漸變，等它跑完再量 */
    ok(await js(() => document.querySelector('header.top').classList.contains('scrolled') && getComputedStyle(document.querySelector('header.top')).backgroundColor === 'rgb(236, 238, 244)'), w + 'px 往下捲時上方應用程式列換底色');
    await js(() => window.scrollTo(0, 0)); await W(250);
    ok(!(await js(() => document.querySelector('header.top').classList.contains('scrolled'))), w + 'px 捲回最上面時換回原本的底色');

    // 水波紋：按下卡片時出現（每一頁都有）
    const press = async () => { const bx = await p.locator('main .tc-open').first().boundingBox(); await p.mouse.move(bx.x + 60, bx.y + 30); await p.mouse.down(); await W(60);
      const has = await js(() => !!document.querySelector('.k-ripple')); await p.mouse.move(2, 2); await p.mouse.up(); await W(650); return has; };
    ok(await press(), w + 'px 我的案件：按下卡片時有水波紋');
    await go('#browse');
    ok(await press(), w + 'px 接案頁：按下卡片時也有水波紋');

    // 詳情頁：頂端的日期、時間、標價由上到下；收藏星號在卡片右上角
    await go('#task-t1');
    ok(await js(() => { const d = document.querySelector('.sum-date').getBoundingClientRect(), t = document.querySelector('.sum-time').getBoundingClientRect(), pr = document.querySelector('.sum-price').getBoundingClientRect();
      return d.bottom <= t.top + 1 && t.bottom <= pr.top + 1 && !!document.querySelector('.steps li.cur'); }), w + 'px 詳情頁頂端：日期 → 時間 → 標價由上到下');
    // 使用者意見：「標記」放在人物資料卡的右邊（還沒標記時，名字下面不多佔一行）
    // 第七版：使用者要求和人物姓名同一排（「本體／替身」是標題，自己一排），學號那一行在下面用整張卡的寬度
    await go('#task-t3');
    ok(await js(() => { const c = document.querySelector('.card.mini'), r = c.getBoundingClientRect(), t = c.querySelector('.taglink').getBoundingClientRect(), n = c.querySelector('.id-name').getBoundingClientRect(),
        role = c.querySelector('.mini-role').getBoundingClientRect(), id = c.querySelector('.idline').getBoundingClientRect();
      return c.querySelector('.taglink').textContent === '標記' && Math.abs(t.right - (r.right - 17)) < 2 && Math.abs((t.top + t.bottom) / 2 - (n.top + n.bottom) / 2) < 3 && t.top >= role.bottom && id.top >= t.bottom - 1; }), w + 'px 人物資料卡：「標記」在右邊、和姓名同一排');
    await go('#browse');
    // 使用者要求：卡片上不放收藏星號（只能在案件詳情的「⋮」收藏）；第一排是日期和時間，卡片疊起來時日期、時間各自對齊在同一條直線上
    ok(await js(() => { const cs = Array.from(document.querySelectorAll('#blist .card.task')); const xs = cs.map(c => Math.round(c.querySelector('.tc-time').getBoundingClientRect().left));
      return cs.length >= 2 && !document.querySelector('.card.task .favbtn') && xs.every(x => x === xs[0]) && cs.every(c => /^\d+月\d+日（[日一二三四五六]）$/.test(c.querySelector('.tc-d').textContent)); }), w + 'px 卡片沒有收藏星號；每張卡片的時間對齊在同一條直線上');
    // 使用者要求：出過價的案件，「已出價 NT$…」寫在卡片底部的橫條，不再標在標價上面
    await act('pick', { id: 'u3' }); await go('#browse');
    ok(await js(() => { const c = document.querySelector('[data-act="open"][data-id="t1"]').closest('.card.task'), bar = c.querySelector('.tc-bar');
      return !!bar && /^已出價 NT\$ \d+，等待本體選人$/.test(bar.textContent) && !c.querySelector('.s-bid'); }), w + 'px 出過價的案件：底部橫條寫「已出價 NT$…，等待本體選人」（第三十二版「等」統一成「等待」）');
    // 使用者要求：篩選可以只看某幾個星期幾開工的案件；套用後搜尋框下面出現可以移除的小標籤
    await act('openFilter'); await W(200);
    const dayOf = await js(() => { const s = JSON.parse(localStorage.getItem('swaptime-proto-v1')), t = s.tasks.find(x => x.id === 't1'); return new Date(t.start).getDay(); });
    await js(d => { document.querySelector('#fday' + d).click(); document.querySelector('form[data-form="filter"] button[type="submit"]').click(); }, dayOf); await W(250);
    ok(await js(d => { const s = JSON.parse(localStorage.getItem('swaptime-proto-v1')); const ids = Array.from(document.querySelectorAll('#blist [data-act="open"]')).map(e => e.dataset.id);
      return ids.length > 0 && ids.every(id => new Date(s.tasks.find(t => t.id === id).start).getDay() === d) && document.querySelectorAll('.fchip').length === 1 && document.querySelector('.toolbar .ftbtn').classList.contains('active'); }, dayOf), w + 'px 篩選星期：只剩那一天開工的案件，下面出現一個篩選小標籤');
    await p.click('.fchip'); await W(250);
    ok(await js(() => !document.querySelector('.fchip') && !document.querySelector('.toolbar .ftbtn').classList.contains('active')), w + 'px 按篩選小標籤的 ✕ 就移除那個篩選');
    ok(errs.length === 0, w + 'px no console errors ' + JSON.stringify(errs));
    await p.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
