const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十五版：結束的案件直接到過去的案件（紅色數字）、所有案件、刊登時間排序、發案表單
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
    // 1 結束的案件：直接到過去的案件，紅色數字；點進去就算看過，切到最近結束的那一件
    await fresh('u2'); await go('#task-t3'); await act('cancelTask', { id: 't3' }); await p.click('.sheet [data-act="ok"]'); await W(300);
    await go('#browse'); await act('pick', { id: 'u1' }); await go('#mine');
    const m1 = await js(() => ({ grp: Array.from(document.querySelectorAll('.grp-h')).map(h => h.textContent).join('|'), dot: !!document.querySelector('nav.tabs .upd-dot, main .upd-dot'), badge: (document.querySelector('main [data-act="past"] .row-badge') || {}).textContent, todo: Array.from(document.querySelectorAll('section[aria-label="待你處理"] [data-act="open"]')).map(e => e.dataset.id) }));
    ok(!/已完成或取消/.test(m1.grp) && !m1.dot && m1.badge === '1' && !m1.todo.includes('t3'), w + 'px 1 取消的案件不在我的案件、沒有藍點、過去的案件寫 1、有未讀留言也不算待你處理 ' + JSON.stringify(m1));
    await p.click('header [data-act="mePage"]'); await W(300);
    ok(await js(() => (document.querySelector('main [data-act="past"] .row-badge') || {}).textContent === '1'), w + 'px 1 我的頁面的過去的案件也寫 1');
    await p.click('main [data-act="past"]'); await W(500);
    const pv = await js(() => { const c = document.querySelector('main [data-act="open"][data-id="t3"]'); return { kind: document.querySelector('.seg button.on').textContent, card: !!c, dot: !!c && !!c.closest('.card.task').querySelector('.tc-bar .upd-dot'), flash: !!document.querySelector('.card.task.flash') }; });
    ok(/^已取消/.test(pv.kind) && pv.card && pv.dot && !pv.flash, w + 'px 1 點進去自動切到已取消、剛結束的那一件橫條前面有藍點（第三十六版：不再閃一下） ' + JSON.stringify(pv));
    await go('#mine');
    ok(await js(() => !document.querySelector('main [data-act="past"] .row-badge')), w + 'px 1 點進過去的案件就算看過，數字消失');
    const st3 = await st(); ok(st3.tasks.find(t => t.id === 't3').stSeen.u1 === st3.tasks.find(t => t.id === 't3').stN, w + 'px 1 不用打開案件也算看過');
    // 自己結束的案件不算（替身自己按我已收款）
    await fresh('u1'); await patch("const t=s.tasks.find(t=>t.id==='t4');t.status='paid';t.paidAt=Date.now();t.payment={method:'LINE Pay',at:Date.now()};");
    await act('pick', { id: 'u2' }); await go('#task-t4'); await p.click('[data-act="received"]'); await W(); await p.click('.sheet [data-act="ok"]'); await W(300); await go('#mine');
    ok(await js(() => !document.querySelector('main [data-act="past"] .row-badge')), w + 'px 1 自己按的（我已收款）不算');
    // 3 所有案件
    await fresh(); 
    ok(await js(() => document.querySelector('nav.tabs [data-v="browse"] span').textContent === '所有案件' && !document.body.innerText.includes('案件大廳')), w + 'px 3 分頁名稱「所有案件」，全站沒有「案件大廳」');
    // 4 刊登時間：新到舊、舊到新順序相反
    const order = async (k, d) => { await act('pickSort', { k, v: d }); return js(() => Array.from(document.querySelectorAll('#blist [data-act="open"]')).map(e => e.dataset.id).join(',')); };
    const nw = await order('created', 'desc'), od = await order('created', 'asc');
    ok(nw && nw === od.split(',').reverse().join(',') && nw !== od, w + 'px 4 刊登時間：新到舊 ' + nw + '／舊到新 ' + od);
    // 5 發案表單
    await fresh('u1'); await go('#post');
    // 看得到的間距：上一個框（或框下的說明）的底，到下一個框（替身性別是框外的標題）的頂
    const pf = await js(() => { const f = document.querySelector('form[data-form="post"]'), kids = Array.from(f.children).filter(e => e.matches('.field,.two'));
      const box = e => { const out = e.querySelector(':scope > .lbl'), c = e.querySelector('.dt-btn,input,textarea,.checks'), h = e.querySelector(':scope > .small'), cr = c.getBoundingClientRect(); return { top: out && e.querySelector('.checks') ? out.getBoundingClientRect().top : cr.top, bottom: h ? h.getBoundingClientRect().bottom : cr.bottom }; };
      const bx = kids.map(box), gaps = bx.slice(1).map((r, i) => Math.round(r.top - bx[i].bottom));
      return { first: f.querySelector('.field .lbl').textContent, hint: (f.querySelector('#p-budget').parentElement.querySelector('.small') || {}).textContent, note: f.querySelector(':scope > p.small').textContent, gaps }; });
    ok(pf.first === '打掃日期', w + 'px 5 第一欄「打掃日期」');
    ok(pf.hint === '不填 = 自由出價', w + 'px 5 「不填 = 自由出價」');
    ok(pf.note === '在同學採納了你的標價或自行出價後，你可以從中選出自己的替身。', w + 'px 5 表單最下面的說明');
    ok(pf.gaps.every(g => g === pf.gaps[0]), w + 'px 5 每個欄位之間的間隔一樣 ' + JSON.stringify(pf.gaps));
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
