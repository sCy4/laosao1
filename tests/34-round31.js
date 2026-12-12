const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十一版：選單說明移到下面、被選中的替身看得到標記、卡片的標記在左下、黑名單不隱藏、收款方式按鈕同一排、等待開工、交代結果橫條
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
    // 1 浮動選單：說明在最下面（撤銷標記上面）
    await fresh('u1'); await go('#tags'); await p.click('.card.mini.tp .taglink'); await W();
    const mm = await js(() => { const m = document.querySelector('.tagmenu'), k = Array.from(m.children), n = m.querySelector('.tm-note'), r = m.querySelector('.tm-remove'); return { txt: n.textContent, idx: k.indexOf(n), rIdx: k.indexOf(r), len: k.length }; });
    ok(mm.txt === '只有你能看到標記，他出現時會顯示。' && mm.idx === mm.len - 2 && mm.rIdx === mm.len - 1, w + 'px 1 選單說明「只有你能看到標記，他出現時會顯示。」在撤銷標記上面 ' + JSON.stringify(mm));
    await fresh('u2'); await go('#task-t3'); await p.click('.card.mini .taglink'); await W();
    ok(await js(() => { const m = document.querySelector('.tagmenu'), n = m.querySelector('.tm-note'); return m.lastElementChild === n && !m.querySelector('.tm-remove'); }), w + 'px 1 還沒標記時說明在最下面');
    // 1 被選中、還沒確認接案的替身也看得到標記
    await fresh('u1'); await act('setTag', { uid: 'u2', type: 'trust' }); await go('#task-t11');
    ok(await js(() => { const n = document.querySelector('.tagnote'); return !!n && n.innerText.includes('該案本體是你標記過的人') && !!n.querySelector('.taglink.tg-trust') && !document.querySelector('.card.mini'); }), w + 'px 1 本體選了你！的時候看得到「該案本體是你標記過的人」');
    await p.click('[data-act="acceptMatch"]'); await W(300); await go('#task-t11');
    ok(await js(() => !document.querySelector('.tagnote') && !!document.querySelector('.card.mini .taglink.tg-trust')), w + 'px 1 確認接案後標記在本體資訊卡（不重複）');
    // 2 案件卡片：標記在左邊文字最下面，黑名單照樣顯示
    await fresh('u2'); await act('setTag', { uid: 'u3', type: 'black' }); await act('setTag', { uid: 'u1', type: 'custom' }); await go('#browse');
    const cards = await js(() => Array.from(document.querySelectorAll('#blist .card.task')).map(c => { const g = c.querySelector('.tc-tag .tagchip'), pl = c.querySelector('.tc-place').getBoundingClientRect(), pr = c.querySelector('.price').getBoundingClientRect(); if (!g) return { id: c.querySelector('[data-act="open"]').dataset.id, tag: null };
      const r = g.getBoundingClientRect(); return { id: c.querySelector('[data-act="open"]').dataset.id, tag: g.className.replace('tagchip ', ''), left: Math.abs(r.left - pl.left) < 1, below: r.top >= pl.bottom - 1, notRight: r.right < pr.left }; }));
    ok(cards.length === 3 && cards.every(c => c.tag && c.left && c.below && c.notRight) && cards.filter(c => c.tag === 'tg-black').length === 2 && !(await js(() => document.querySelector('main').innerText)).includes('已隱藏'), w + 'px 2 案件大廳：黑名單不隱藏，標記在左邊文字最下面 ' + JSON.stringify(cards));
    await go('#task-t1'); await go('#mine');
    ok(await js(() => { const c = document.querySelector('[data-act="open"][data-id="t1"]'); return !!c && !!c.closest('.card.task').querySelector('.tc-tag .tagchip.tg-custom'); }), w + 'px 2 我的案件的卡片也有標記');
    await fresh('u1'); await go('#mine'); await p.click('.seg button:last-child'); await W();
    ok(await js(() => !document.querySelector('.tc-tag')), w + 'px 2 自己的案件不顯示標記');
    // 3 收款方式：同一排
    await fresh('u2'); await go('#bank');
    for (const k of ['bank', 'linepay']) {
      await p.click('[data-act="payToggle"][data-v="' + k + '"]'); await W();
      const r = await js(() => { const g = document.querySelector('main .btns'); if (!g) return null; const [a, b] = g.querySelectorAll('.btn'), x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return { a: a.textContent, b: b.textContent, row: Math.abs(x.top - y.top) < 1 && x.right <= y.left, bFill: getComputedStyle(b).backgroundColor === 'rgb(0, 99, 156)', aOut: getComputedStyle(a).borderTopStyle === 'solid' }; });
      ok(r && r.a === '移除' && (k === 'bank' ? r.b === '儲存' : r.b === '換一張收款碼') && r.row && r.bFill && r.aOut, w + 'px 3 收款方式（' + k + '）：移除在左、主要按鈕在右 ' + JSON.stringify(r));
    }
    // 4 等待開工
    await fresh('u2'); await go('#task-t3');
    ok((await js(() => document.querySelector('.card.next h2').textContent)) === '等待開工', w + 'px 4 本體開工前也是「等待開工」');
    await fresh('u1'); await go('#task-t3');
    ok(await js(() => { const c = document.querySelector('.card.next'); return c.querySelector('h2').textContent === '等待開工' && c.querySelector('.card-hint').textContent === '別忘了出現。'; }), w + 'px 4 替身的等待開工卡下面「別忘了出現。」');
    // 6 橫條
    await fresh('u2'); await go('#mine'); await p.click('.seg button:last-child'); await W();
    ok(await js(() => { const c = document.querySelector('[data-act="open"][data-id="t6"]').closest('.card.task'); return c.querySelector('.tc-bar').innerText.trim() === '等待替身交代結果'; }), w + 'px 6 過了結束時間的卡片橫條「等待替身交代結果」');
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
