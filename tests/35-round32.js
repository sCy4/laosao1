const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十二版：看不到本體資料時標記只能看；價格在右下角；兩顆按鈕一樣寬；等待；卡片標題和橫條一致；原因：結果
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
    // 1 還看不到本體資料：標記只能看
    await fresh('u1'); await go('#task-t7'); await p.click('.tagnote .taglink'); await W();
    ok(await js(() => { const m = document.querySelector('.tagmenu'); return !!m && !m.querySelector('[data-act="setTag"],[data-act="tagCustom"],[data-act="untag"]') && m.querySelector('.tm-full').textContent === '打掃很仔細，但遲到 20 分鐘' && !!m.querySelector('.tm-note'); }), w + 'px 1 瀏覽案件：標記只能點開看完整內容，不能更改');
    await act('setTag', { uid: 'u2', type: 'trust' }); await go('#task-t11'); await p.click('.tagnote .taglink'); await W();
    ok(await js(() => { const m = document.querySelector('.tagmenu'); return !!m && !m.querySelector('[data-act="setTag"]'); }), w + 'px 1 本體選了你！：標記只能看');
    await p.click('[data-act="acceptMatch"]'); await W(300); await go('#task-t11'); await p.click('.card.mini .taglink'); await W();
    ok(await js(() => document.querySelectorAll('.tagmenu [data-act="setTag"]').length === 2), w + 'px 1 確認接案、看得到本體資料後就可以更改');
    // 2 價格在右下角
    await fresh('u2'); await act('setTag', { uid: 'u3', type: 'black' }); await go('#browse');
    const pr = await js(() => Array.from(document.querySelectorAll('#blist .card.task')).map(c => { const m = c.querySelector('.tc-main').getBoundingClientRect(), p = c.querySelector('.tc-side .price').getBoundingClientRect(), b = c.querySelector('.tc-body').getBoundingClientRect(); return { bottom: Math.round(m.bottom - p.bottom), right: Math.round(b.right - p.right), tag: !!c.querySelector('.tc-tag') }; }));
    ok(pr.length === 3 && pr.every(x => Math.abs(x.bottom) <= 2 && Math.abs(x.right) <= 1) && pr.some(x => x.tag), w + 'px 2 每張卡的價格都在右下角（有標記也一樣） ' + JSON.stringify(pr));
    // 3 兩顆按鈕一樣寬；放不下時上下兩排、主要在上
    const pairOf = () => js(() => { const g = document.querySelector('.card.next .btns'); const [a, b] = g.querySelectorAll('.btn'), x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return { w: [Math.round(x.width), Math.round(y.width)], row: Math.abs(x.top - y.top) < 1, priTop: y.bottom <= x.top + 1, fit: [a, b].every(e => e.scrollWidth <= e.clientWidth + 1) }; });
    await fresh('u1'); await go('#task-t11'); const q1 = await pairOf();
    ok(q1.row && Math.abs(q1.w[0] - q1.w[1]) <= 1, w + 'px 3 拒絕／確認接案一樣寬 ' + JSON.stringify(q1));
    await fresh('u2'); await go('#task-t7'); const q2 = await pairOf();
    ok(q2.row && Math.abs(q2.w[0] - q2.w[1]) <= 1 && q2.fit, w + 'px 3 自行出價／接受本體標價一樣寬 ' + JSON.stringify(q2));
    await fresh('u1'); await go('#task-t8'); const q3 = await pairOf();
    ok(!q3.row && q3.priTop && q3.fit, w + 'px 3 字放不下時上下兩排、主要按鈕在上、字沒有被截掉 ' + JSON.stringify(q3));
    await fresh('u2'); await go('#bank'); await p.click('[data-act="payToggle"][data-v="bank"]'); await W();
    ok(await js(() => { const [a, b] = document.querySelectorAll('main .btns .btn'); return Math.abs(a.getBoundingClientRect().width - b.getBoundingClientRect().width) <= 1; }), w + 'px 3 收款方式的移除／儲存一樣寬');
    // 改進 1：本體的等待開工不寫說明
    await fresh('u2'); await go('#task-t3');
    ok(await js(() => document.querySelector('.card.next').innerText.trim() === '等待開工'), w + 'px 改進 1 本體的等待開工卡只有標題');
    // 改進 2、3：等待、卡片標題和橫條一致
    await go('#mine'); await p.click('.seg button:last-child'); await W();
    const bars = await js(() => Object.fromEntries(Array.from(document.querySelectorAll('.card.task')).map(c => [c.querySelector('[data-act="open"]').dataset.id, c.querySelector('.tc-bar') ? c.querySelector('.tc-bar').innerText.trim() : ''])));
    ok(/^等待開工（距開工 \d+ (分鐘|小時|天)）$/.test(bars.t3 || '') || /則未讀留言/.test(bars.t3 || ''), w + 'px 改進 3 等待開工的橫條 ' + bars.t3);
    ok(/^等待替身確認（距開工 \d+ (分鐘|小時|天)）$/.test(bars.t11 || ''), w + 'px 改進 3 等待替身確認的橫條 ' + bars.t11);
    await fresh('u2'); await go('#task-t3'); await go('#mine'); await p.click('.seg button:last-child'); await W();
    ok(/^等待開工（距開工/.test(await js(() => document.querySelector('[data-act="open"][data-id="t3"]').closest('.card.task').querySelector('.tc-bar').innerText.trim())), w + 'px 改進 3 讀過留言後橫條「等待開工（距開工…）」');
    await fresh('u1'); await go('#mine');
    ok(await js(() => { const c = document.querySelector('[data-act="open"][data-id="t4"]'); return !c || !document.body.innerText.match(/(^|[^待])等(本體|替身)/); }), w + 'px 改進 2 我的案件沒有「等本體／等替身」');
    // 改進 4：原因：結果
    await fresh('u4'); await go('#task-t6');
    ok(await js(() => document.querySelector('[data-act="failTask"]').textContent === '打掃未完成：案件失敗'), w + 'px 改進 4 替身的按鈕「打掃未完成：案件失敗」');
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
