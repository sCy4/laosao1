const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十六版：過去的案件不閃、改藍點；發案說明在按鈕下面；發布時間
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
    // 1 剛結束的案件：藍點、不閃；離開再回來就沒有了
    await fresh('u2'); await go('#task-t3'); await act('cancelTask', { id: 't3' }); await p.click('.sheet [data-act="ok"]'); await W(300);
    await go('#browse'); await act('pick', { id: 'u1' }); await go('#mine'); await p.click('main [data-act="past"]'); await W(400);
    const a = await js(() => { const c = document.querySelector('main [data-act="open"][data-id="t3"]').closest('.card.task'); return { dot: !!c.querySelector('.tc-bar .upd-dot'), anim: getComputedStyle(c).animationName, others: Array.from(document.querySelectorAll('main .card.task')).filter(x => x !== c && x.querySelector('.upd-dot')).length }; });
    ok(a.dot && a.anim === 'none' && a.others === 0, w + 'px 1 剛結束的那一件橫條前面有藍點、沒有閃動，其他卡片沒有 ' + JSON.stringify(a));
    await go('#mine'); await go('#past');
    ok(await js(() => !document.querySelector('main .upd-dot')), w + 'px 1 離開再回來，藍點就沒有了');
    // 2 發案頁的說明在按鈕下面
    await go('#post');
    ok(await js(() => { const b = document.querySelector('form[data-form="post"] button[type="submit"]'), n = b.nextElementSibling; return !!n && n.matches('p.small') && n.textContent.startsWith('在同學採納了') && n.getBoundingClientRect().top >= b.getBoundingClientRect().bottom; }), w + 'px 2 發案頁的說明在「發布案件」下面');
    // 3 發布時間
    await go('#browse'); await p.click('[data-act="openSort"]'); await W();
    ok(await js(() => { const t = document.querySelector('.sheet').innerText; return t.includes('發布時間：新到舊') && t.includes('發布時間：舊到新') && !t.includes('刊登'); }), w + 'px 3 排序寫「發布時間」');
    await act('close');
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
