const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第九版（2026-11）：「發案」改成右下角的按鈕、「接案」改名「案件大廳」、替身的「退出案件」收起來、日期時間字體
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 390]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 700 } })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const W = (ms = 150) => p.waitForTimeout(ms);
    const js = (f, a) => p.evaluate(f, a);
    const act = async (a, x = {}) => { await js(([a, x]) => { const el = document.createElement('button'); el.dataset.act = a; Object.assign(el.dataset, x); document.body.appendChild(el); el.click(); el.remove(); }, [a, x]); await W(); };
    const go = async h => { await js(h => { location.hash = h; }, h); await W(250); };
    const fresh = async () => { await p.goto('about:blank'); await p.goto(B + '#browse'); await js(() => { localStorage.clear(); localStorage.setItem('swaptime-intro-v1', '1'); }); await p.reload(); await W(300); };
    const hasFab = () => js(() => !!document.querySelector('.fab'));

    // 第三十三版（使用者決定）：下方分頁「案件大廳／發案／我的案件」，「我的」移到標題欄右上角；第九版的右下角發案按鈕、全螢幕發案畫面拿掉
    await fresh();
    ok(await js(() => Array.from(document.querySelectorAll('nav.tabs button span:not(.badge)')).map(e => e.textContent).join('/') === '案件大廳/發案/我的案件' && document.querySelector('main h1.vh').textContent === '案件大廳'), w + 'px 下方分頁：案件大廳／發案／我的案件');
    // 第二十四版：案件大廳的圖示改成房子（像社群平台的「主頁」，選中時是實心的房子；第十一版是公事包）
    ok(await js(() => { const b = document.querySelector('nav.tabs [data-v="browse"]'), f = b.querySelector('svg .i-f'); return b.classList.contains('on') && !!f && f.getAttribute('d').startsWith('M10 20v-6h4v6') && getComputedStyle(f).display !== 'none'; }), w + 'px 案件大廳的圖示是房子（原本公事包');

    // 未登入按「發案」分頁：到發案頁並打開登入，登入後就是發案表單
    await p.click('nav.tabs [data-v="post"]'); await W(250);
    ok(await js(() => location.hash === '#post' && (document.querySelector('.m-layer .sheet') || {}).innerText.includes('登入後才能發案')), w + 'px 未登入按「發案」：要求登入，說明原因');
    await act('close'); await act('pick', { id: 'u1' });
    ok(await js(() => !!document.querySelector('form[data-form="post"]')), w + 'px 登入後就是發案表單');

    // 發案頁和其他主分頁一樣：標題欄是品牌名＋鈴鐺＋「我的」，下面有分頁（發案那格選中、圖示實心），沒有 ✕
    ok(await js(() => { const h = document.querySelector('header.top'), t = document.querySelector('nav.tabs [data-v="post"]'), f = t && t.querySelector('svg .i-f');
      return !!h.querySelector('.brand') && !!h.querySelector('[data-act="openNotes"]') && !!h.querySelector('[data-act="mePage"]') && !h.querySelector('[data-act="closePost"]') && t.classList.contains('on') && !!f && getComputedStyle(f).display !== 'none'; }), w + 'px 發案頁：品牌名、鈴鐺、我的，下方分頁的發案選中');
    ok(await js(() => !document.querySelector('form[data-form="post"]').previousElementSibling || !document.querySelector('main .banner')), w + 'px 發案表單上面沒有多的提示（使用者要求保持簡單）');

    // 全站都沒有右下角的發案按鈕
    const where = {};
    for (const h of ['#browse', '#post', '#mine', '#me', '#bank', '#task-t1']) { await go(h); where[h] = await hasFab(); }
    ok(Object.values(where).every(x => !x), w + 'px 沒有右下角的發案按鈕 ' + JSON.stringify(where));

    // 填到一半換分頁，回來時內容還在；重新整理也還在
    await go('#post'); await p.fill('#p-b', '第五宿舍'); await W();
    await p.click('nav.tabs [data-v="browse"]'); await W(300); await p.click('nav.tabs [data-v="post"]'); await W(300);
    ok(await js(() => document.querySelector('#p-b').value === '第五宿舍'), w + 'px 換分頁再回來，填到一半的內容還在');
    await p.reload(); await W(400);
    ok(await js(() => document.querySelector('#p-b').value === '第五宿舍'), w + 'px 重新整理後內容還在');

    // 「我的」在標題欄右上角（鈴鐺右邊），按了是下一層頁面，左上返回鍵回到原本的分頁
    await go('#mine');
    const me = await js(() => { const b = document.querySelector('header [data-act="openNotes"]').getBoundingClientRect(), m = document.querySelector('header [data-act="mePage"]').getBoundingClientRect(); return { right: m.left >= b.right - 1, inside: m.right <= innerWidth - 8 }; });
    ok(me.right && me.inside, w + 'px 「我的」在鈴鐺右邊 ' + JSON.stringify(me));
    await p.click('header [data-act="mePage"]'); await W(300);
    ok(await js(() => location.hash === '#me' && !!document.querySelector('header [data-act="backMain"]') && !document.querySelector('header .brand') && !document.querySelector('main .sec-head') && document.querySelector('main h1.vh').textContent === '我的' && document.querySelector('nav.tabs [data-v="mine"]').classList.contains('on')), w + 'px 我的：返回鍵、不顯示標題（第三十四版）、下方分頁保留原本的高亮');
    await p.click('header [data-act="backMain"]'); await W(600);
    ok(await js(() => location.hash === '#mine'), w + 'px 從我的返回原本的分頁');
    await go('#me'); await p.reload(); await W(400); await p.click('header [data-act="backMain"]'); await W(700);
    ok(await js(() => ['#browse', '#post', '#mine'].includes(location.hash)), w + 'px 重新整理後按返回也回得去');
    await p.setViewportSize({ width: w, height: 700 });

    // 用詞：「接案頁」改叫「案件大廳」
    await go('#me');
    ok(await js(() => document.querySelector('.rules').textContent.includes('案件大廳') && !document.querySelector('.rules').textContent.includes('接案頁') && !document.body.innerText.includes('接案頁')), w + 'px 使用規則寫「案件大廳」');

    // 2. 替身的「退出案件」收在「案件遇到問題？」裡
    await go('#task-t3');
    ok(await js(() => { const b = document.querySelector('[data-act="withdrawAssign"]'), d = b && b.closest('details.trouble'); return !!d && !d.open && !b.checkVisibility(); }), w + 'px 2 替身的「退出案件」收在「案件遇到問題？」裡');

    // 3、4. 字體：卡片日期時間一般字體；詳情頁日期比時間大一點、都不粗體
    await go('#browse');
    ok(await js(() => { const d = getComputedStyle(document.querySelector('.tc-d')), t = getComputedStyle(document.querySelector('.tc-time')); return d.fontWeight === '700' && t.fontWeight === '400'; }), w + 'px 3 卡片的日期粗體、時間一般字體（第十四版）');
    await go('#task-t1');
    ok(await js(() => { const d = getComputedStyle(document.querySelector('.sum-date')), t = getComputedStyle(document.querySelector('.sum-time')); return parseFloat(d.fontSize) > parseFloat(t.fontSize) && d.fontWeight === '700' && t.fontWeight === '400'; }), w + 'px 4 詳情頁日期比時間大一點、日期粗體（第十四版）');

    ok(errs.length === 0, w + 'px no console errors ' + JSON.stringify(errs));
    await p.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
