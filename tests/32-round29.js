const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十九版：標記一律在右上角、同樣大小、浮動選單看完整內容；出價放最右邊和本體標價對齊；收工卡不寫選填；不鼓勵的按鈕也有外框；兩個按鈕同一排（次要左、主要右）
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
  const LONG = '打掃很仔細，但遲到 20 分鐘';
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1 標記：每個地方都是同一顆按鈕、一樣大小、在右邊
    const sizes = [];
    const tagInfo = async (sel, rightOf) => js(([sel, rightOf]) => { const b = document.querySelector(sel + ' .taglink'); if (!b) return null; const r = b.getBoundingClientRect(), box = document.querySelector(sel).getBoundingClientRect();
      const ref = rightOf ? document.querySelector(rightOf).getBoundingClientRect().left : box.right - parseFloat(getComputedStyle(document.querySelector(sel)).paddingRight);
      return { h: Math.round(r.height), r: Math.round(ref - r.right), radius: getComputedStyle(b).borderRadius, nameRow: true }; }, [sel, rightOf]);
    await fresh('u1'); await go('#task-t1');  // 出價清單（王小明把林柏翰標成自訂內容）
    const a1 = await tagInfo('.offer:has(.tagwrap)', '.offer:has(.tagwrap) .price'); sizes.push(a1);
    ok(!!a1 && a1.r >= 0 && a1.r <= 16, w + 'px 1 出價清單：標記在姓名那一排的右邊、緊鄰出價 ' + JSON.stringify(a1));
    await go('#task-t7');  // 瀏覽別人的案件
    const a2 = await tagInfo('.tagnote'); sizes.push(a2);
    ok(!!a2 && Math.abs(a2.r) <= 1 && await js(() => { const n = document.querySelector('.tagnote'), t = n.querySelector('span').getBoundingClientRect(), b = n.querySelector('.taglink').getBoundingClientRect(); return b.left > t.right - 1 && b.top < t.bottom; }), w + 'px 1 該案本體是你標記過的人：標記在右邊（不再換到下一行） ' + JSON.stringify(a2));
    await go('#tags');
    const a3 = await tagInfo('.card.mini.tp'); sizes.push(a3);
    ok(!!a3 && Math.abs(a3.r) <= 1 && await js(() => { const c = document.querySelector('.card.mini.tp'), n = c.querySelector('.id-name').getBoundingClientRect(), b = c.querySelector('.taglink').getBoundingClientRect(); return Math.abs((n.top + n.bottom) / 2 - (b.top + b.bottom) / 2) < 4; }), w + 'px 1 標記過的人：標記在右上角、和姓名同一排（不再換到下一行） ' + JSON.stringify(a3));
    await fresh('u2'); await go('#task-t3');
    const a4 = await tagInfo('.card.mini'); sizes.push(a4);
    ok(!!a4 && Math.abs(a4.r) <= 1, w + 'px 1 資訊卡：標記在右上角 ' + JSON.stringify(a4));
    ok(sizes.every(x => x && x.h === 32 && x.radius === sizes[0].radius), w + 'px 1 四個地方的標記按鈕一樣大 ' + JSON.stringify(sizes));
    // 浮動選單：不推開下面的內容、第一行是完整的標記內容、不超出畫面
    const before = await js(() => document.querySelector('.card.mini').getBoundingClientRect().height);
    await p.click('.card.mini .taglink'); await W();
    const m = await js(() => { const t = document.querySelector('.tagmenu'), r = t.getBoundingClientRect(); return { pos: getComputedStyle(t).position, h: document.querySelector('.card.mini').getBoundingClientRect().height, left: r.left, right: r.right, shadow: getComputedStyle(t).boxShadow !== 'none' }; });
    ok(m.pos === 'absolute' && m.h === before && m.left >= 15 && m.right <= w - 15 && m.shadow, w + 'px 1 標記按了跳出浮動選單（有陰影、不推開內容、不超出畫面） ' + JSON.stringify(m));
    await p.click('.tagmenu [data-act="tagCustom"]'); await W(); await p.fill('.tm-custom input', LONG + '，下次會再找'); await p.click('.tm-custom [type=submit]'); await W(300);
    const cut = await js(() => { const l = document.querySelector('.card.mini .taglink .tg-lbl'); return l.scrollWidth > l.clientWidth; });
    await p.click('.card.mini .taglink'); await W();
    ok(cut && await js(t => { const f = document.querySelector('.tagmenu .tm-full'); return !!f && f.textContent === t; }, LONG + '，下次會再找'), w + 'px 1 自訂內容太長時按鈕用「…」，按了浮動選單第一行看得到全部的字');
    await p.mouse.click(5, 300); await W();
    ok(await js(() => !document.querySelector('.tagmenu')), w + 'px 1 點旁邊就關掉選單');
    // 2 出價放最右邊，和摘要卡的本體標價對齊
    await fresh('u1'); await go('#task-t1');
    const al = await js(() => { const s = document.querySelector('.sum-price .price').getBoundingClientRect().right; return Array.from(document.querySelectorAll('.offer .price')).map(e => Math.round(e.getBoundingClientRect().right - s)); });
    ok(al.length === 2 && al.every(d => Math.abs(d) <= 1), w + 'px 2 每筆出價的右邊和本體標價對齊 ' + JSON.stringify(al));
    ok(await js(() => document.documentElement.scrollWidth <= innerWidth && Array.from(document.querySelectorAll('.offer .idline')).every(e => e.scrollWidth <= e.clientWidth)), w + 'px 2 學號那行放得下、沒有左右捲動');
    // 3 收工卡不寫「選填」
    await fresh('u4'); await go('#task-t6');
    ok(await js(() => { const c = document.querySelector('.card.next'); return c.querySelector('h2').textContent === '收工' && c.innerText.includes('附上證明') && !c.innerText.includes('選填'); }), w + 'px 3 收工卡的附上證明不寫「選填」');
    // 4 兩個按鈕同一排：次要（外框）在左、主要（實心）在右；放不下時主要在上
    const pairOf = () => js(() => { const g = document.querySelector('.card.next .btns'); if (!g) return null; const [s, q] = g.querySelectorAll('.btn'), a = s.getBoundingClientRect(), b = q.getBoundingClientRect();
      return { sec: s.textContent, pri: q.textContent, secOut: getComputedStyle(s).borderTopStyle === 'solid' && getComputedStyle(s).backgroundColor === 'rgba(0, 0, 0, 0)', priFill: getComputedStyle(q).backgroundColor === 'rgb(0, 99, 156)', row: Math.abs(a.top - b.top) < 1 && a.right <= b.left, stack: b.bottom <= a.top + 1 }; });
    const f1 = await pairOf();
    ok(f1 && f1.sec === '案件失敗：打掃未完成' && f1.pri === '打掃完成' && f1.secOut && f1.priFill && (w >= 390 ? f1.row : (f1.row || f1.stack)), w + 'px 4 收工：案件失敗（外框）和打掃完成 ' + JSON.stringify(f1));
    await fresh('u1'); await go('#task-t11');
    const f2 = await pairOf(); ok(f2 && f2.sec === '拒絕' && f2.pri === '確認接案' && f2.row && f2.secOut && f2.priFill, w + 'px 4 本體選了你！：拒絕在左、確認接案在右 ' + JSON.stringify(f2));
    await fresh('u2'); await go('#task-t7');
    const f3 = await pairOf(); ok(f3 && f3.sec === '自行出價' && f3.pri === '接受本體標價' && f3.row, w + 'px 4 接案：自行出價在左、接受本體標價在右 ' + JSON.stringify(f3));
    await fresh('u1'); await go('#task-t8');
    const f4 = await pairOf(); ok(f4 && f4.sec === '打掃未完成：拒絕付款' && f4.pri === '確認打掃完成：去付款' && (f4.row || f4.stack), w + 'px 4 驗收與付款：同一組，字太長放不下時主要按鈕在上 ' + JSON.stringify(f4));
    // 不鼓勵按的按鈕都有外框
    await fresh('u1'); await go('#task-t11'); await act('pick', { id: 'u3' }); await go('#task-t11');
    ok(await js(() => { const b = document.querySelector('[data-act="withdrawPending"]'); return !!b && getComputedStyle(b).borderTopStyle === 'solid' && getComputedStyle(b).textDecorationLine === 'none'; }), w + 'px 4 沒被選上的「撤回出價」有外框');
    await fresh('u2'); await go('#task-t1'); await p.click('[data-act="openBid"]'); await W(); await p.fill('#op', '350'); await p.click('.sheet [type=submit]'); await W(300); await p.click('[data-act="openBid"]'); await W(300);
    const bs = await js(() => { const s = document.querySelector('.sheet [data-act="withdrawOffer"]'), q = document.querySelector('.sheet [type=submit]'), a = s.getBoundingClientRect(), b = q.getBoundingClientRect(); return { out: getComputedStyle(s).borderTopStyle === 'solid', row: Math.abs(a.top - b.top) < 1 && a.right <= b.left }; });
    ok(bs.out && bs.row, w + 'px 4 出價視窗：撤回出價（外框）在左、更新出價在右 ' + JSON.stringify(bs));
    await act('close'); await fresh('u2'); await go('#task-t3'); await p.click('details.trouble summary'); await W();
    ok(await js(() => { const b = document.querySelector('details.trouble [data-act="cancelTask"]'); return !!b && getComputedStyle(b).borderTopStyle === 'solid'; }), w + 'px 4 案件遇到問題？裡的取消案件有外框');
    await fresh('u2'); await go('#task-t4');
    ok(await js(() => { const b = document.querySelector('.card.next [data-act="failTask"]'); return !!b && getComputedStyle(b).borderTopStyle === 'solid' && b.classList.contains('block'); }), w + 'px 4 等待本體驗收：只有一顆的案件失敗也有外框');
    await fresh('u1'); await go('#task-t1'); await p.screenshot({ path: path.resolve(__dirname, 'out', 'r29-offers-' + w + '.png') });
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
