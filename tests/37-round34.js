const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十四版：發案頁不寫「共 1 小時」；沒有案件時不顯示清除篩選；按品牌名回到案件大廳；我的不顯示標題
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
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1 發案頁沒有「共 1 小時」
    await fresh('u1'); await go('#post');
    ok(await js(() => !/共 \d/.test(document.querySelector('form[data-form="post"]').innerText)), w + 'px 1 發案頁不寫「共 1 小時」');
    // 2 案件大廳沒有案件
    await patch("s.tasks=s.tasks.filter(t=>t.status!=='open');"); await go('#browse');
    ok(await js(() => { const e = document.querySelector('#blist .empty') || document.querySelector('main .empty'); return !!e && e.innerText.trim() === '目前沒有案件' && !e.querySelector('[data-act="resetAll"]'); }), w + 'px 2 沒有案件、沒有篩選：只寫「目前沒有案件」，沒有清除按鈕');
    await fresh('u1'); await go('#browse'); await p.fill('#q', 'zzzz'); await W(300);
    ok(await js(() => { const e = document.querySelector('main .empty'); return !!e && e.innerText.includes('沒有符合條件的案件') && !!e.querySelector('[data-act="resetAll"]'); }), w + 'px 2 有搜尋但沒有符合的：照樣有「清除搜尋和篩選」');
    // 3 按品牌名回到案件大廳
    await go('#mine'); await p.click('header .brand'); await W(300);
    ok(await js(() => location.hash === '#browse' && document.querySelector('nav.tabs [data-v="browse"]').classList.contains('on')), w + 'px 3 按「替身掃者」回到案件大廳');
    await go('#post'); await p.click('header .brand'); await W(300);
    ok(await js(() => location.hash === '#browse'), w + 'px 3 從發案頁按也回到案件大廳');
    ok(await js(() => { const b = getComputedStyle(document.querySelector('header .brand')); return b.fontSize === (innerWidth <= 360 ? '20px' : '22px') && b.backgroundColor === 'rgba(0, 0, 0, 0)'; }), w + 'px 3 品牌名的樣子沒變');
    // 4 我的不顯示標題
    await go('#me');
    ok(await js(() => !document.querySelector('main .sec-head') && document.querySelector('main h1').classList.contains('vh')), w + 'px 4 我的不顯示標題');
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
