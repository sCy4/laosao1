const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十五版（2026-12）：有未讀留言的案件放進待你處理、橫條寫幾則未讀、卡片右上角不再有紅點；同一案件的留言連續來只通知一次；三個分頁圖示大小、位置一致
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
  const cmtNotes = uid => st().then(s => s.notes.filter(n => n.to === uid && n.kind === 'cmt' && n.taskId === 't3'));
  const say = async (uid, text) => { await act('pick', { id: uid }); await go('#task-t3'); await p.fill('#cmt-in', text); await p.click('form[data-form="comment"] button[type="submit"]'); await W(); await go('#browse'); };
  const barOf = id => js(id => { const b = document.querySelector('[data-act="open"][data-id="' + id + '"]'); if (!b) return null; const c = b.closest('.card.task'), g = c.querySelector('.tc-bar .grow').cloneNode(true); g.querySelectorAll('.vh').forEach(v => v.remove()); return { text: g.textContent.trim(), todo: c.querySelector('.tc-bar').classList.contains('todo'), inTodo: !!b.closest('section[aria-label="待你處理"]') }; }, id);

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 有未讀留言的案件（t3：陳怡君留了一則，王小明還沒看）
    await fresh('u1'); await go('#mine');
    const c = await barOf('t3');
    ok(c && c.inTodo && c.todo && c.text === '1 則未讀留言', w + 'px 1 有未讀留言的案件在待你處理，橫條寫「1 則未讀留言」 ' + JSON.stringify(c));
    ok(!(await js(() => !!document.querySelector('.card.task .nbadge'))), w + 'px 1 案件卡片右上角不再有紅點');
    const tabN = await js(() => Number((document.querySelector('nav.tabs [data-v="mine"] .badge') || {}).textContent || 0));
    const todoN = await js(() => document.querySelectorAll('section[aria-label="待你處理"] .card.task').length);
    ok(tabN === todoN && tabN > 0, w + 'px 1 分頁上的數字也算進去（' + tabN + '）');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r25-mine-' + w + '.png'), fullPage: true });
    await go('#task-t3'); await go('#mine');
    const c2 = await barOf('t3');
    ok(c2 && !c2.inTodo && !c2.todo && c2.text !== '1 則未讀留言', w + 'px 1 打開讀過就移出待你處理，橫條回到原本的句子：' + (c2 && c2.text));

    // 3. 三個分頁圖示：圖形一樣高、中心在同一條線
    const ic = await js(() => Array.from(document.querySelectorAll('nav.tabs button svg')).map(v => { const p = Array.from(v.querySelectorAll('path')).find(x => getComputedStyle(x).display !== 'none'), r = p.getBoundingClientRect(), s = v.getBoundingClientRect(); return { h: r.height, c: (r.top + r.bottom) / 2 - s.top }; }));
    ok(ic.length === 3 && ic.every(x => x.h >= 17.5 && x.h <= 19.5 && Math.abs(x.c - 12) < 0.6) && Math.abs(ic[0].h - ic[1].h) < 0.6, w + 'px 2 三個圖示一樣大（高 18～19）、中心對齊 ' + JSON.stringify(ic.map(x => [+x.h.toFixed(1), +x.c.toFixed(1)])));
    await p.mouse.move(5, 5);
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r25-nav-' + w + '.png'), clip: { x: 0, y: 764, width: w, height: 80 } });
  }

  // 1. 通知：同一案件的留言連續來，對方還沒打開案件讀過，只會有一則（看過鈴鐺也不再跳紅點）
  await p.setViewportSize({ width: 390, height: 844 });
  await fresh('u1');
  await say('u2', '我到了');
  let n = await cmtNotes('u1');
  ok(n.length === 1 && !n[0].read && n[0].text === '陳怡君留言：「我到了」', '1 有新留言時通知：' + (n[0] && n[0].text));
  await act('pick', { id: 'u1' }); await act('openNotes'); await act('close');  /* 看了鈴鐺，但沒打開案件 */
  await say('u2', '在一樓等你');
  n = await cmtNotes('u1');
  ok(n.length === 1 && n[0].read && /^陳怡君留了 3 則新留言，最新一則：「在一樓等你」$/.test(n[0].text), '1 連續來的留言併在同一則、不再跳紅點：' + n.map(x => x.text + (x.read ? '（已讀）' : '')).join('／'));
  await act('pick', { id: 'u1' }); await go('#browse');
  ok(!(await js(() => !!document.querySelector('.bell .nbadge'))), '1 鈴鐺沒有新的紅點');
  await go('#mine'); ok((await barOf('t3')).text === '3 則未讀留言', '1 橫條寫「3 則未讀留言」');
  await go('#task-t3'); await go('#browse');  /* 打開讀過 */
  await say('u2', '鑰匙拿到了嗎？');
  n = await cmtNotes('u1');
  ok(n.length === 2 && !n[0].read && n[0].text === '陳怡君留言：「鑰匙拿到了嗎？」', '1 讀過之後再有新留言，才會再通知一次');

  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
