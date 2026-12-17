const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十八版：等待替身確認、替身資訊卡提早顯示、不寫金額、成交價、拒絕、次要按鈕一律外框、出價清單沒有空白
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
    // 1 本體選人後：標題「等待替身確認」、不寫金額；替身資訊卡在摘要卡下面
    await fresh('u2'); await go('#task-t11');
    const a = await js(() => { const n = document.querySelector('.card.next'), s = document.querySelector('.card.sum'), m = document.querySelector('.card.mini');
      return { h: n.querySelector('h2').textContent, price: /NT\$/.test(n.innerText), pick: !!document.querySelector('.pickbox'), mini: m && m.innerText, after: !!m && !!s && m.getBoundingClientRect().top > s.getBoundingClientRect().bottom, tag: !!m && !!m.querySelector('.taglink') }; });
    ok(a.h === '等待替身確認' && !a.price && !a.pick && /^替身/.test(a.mini) && /王小明/.test(a.mini) && /S11240117/.test(a.mini) && a.after && a.tag, w + 'px 1 等待替身確認：沒有金額，替身資訊卡在摘要卡下面、有標記 ' + JSON.stringify(a));
    ok(await js(() => /成交價/.test(document.querySelector('.sum-price').innerText) && !document.body.innerText.includes('選中的出價')), w + 'px 1 本體看到的摘要卡也寫「成交價」');
    // 3 替身：本體選了你！不寫金額、摘要卡「成交價」、拒絕
    await fresh('u1'); await go('#task-t11');
    const b3 = await js(() => { const n = document.querySelector('.card.next'), y = n.querySelector('[data-act="acceptMatch"]'), d = n.querySelector('[data-act="declineMatch"]');
      return { t: n.innerText, sp: document.querySelector('.sum-price').innerText, d: d.textContent, yBg: getComputedStyle(y).backgroundColor, dBg: getComputedStyle(d).backgroundColor, dBorder: getComputedStyle(d).borderTopStyle + ' ' + getComputedStyle(d).borderTopColor, noPerson: !document.querySelector('.card.mini') }; });
    ok(!/NT\$|你的出價/.test(b3.t) && /成交價/.test(b3.sp) && /220/.test(b3.sp) && b3.d === '拒絕' && b3.noPerson, w + 'px 3 本體選了你！不寫金額、摘要卡寫成交價、按鈕「拒絕」、替身還看不到本體資料 ' + JSON.stringify(b3).slice(0, 200));
    // 4 兩個選項的卡片：主要按鈕藍色實心、次要按鈕透明加外框
    const look = async () => js(() => { const n = document.querySelector('.card.next'), bs = Array.from(n.querySelectorAll('.btn.block'));
      return bs.map(b => ({ t: b.textContent, bg: getComputedStyle(b).backgroundColor, bd: getComputedStyle(b).borderTopStyle, bc: getComputedStyle(b).borderTopColor })); });
    // 第二十九版：次要按鈕放在左邊（程式裡排在前面），所以 l[0] 是次要、l[1] 是主要
    const same = (l) => l.length === 2 && l[1].bg === 'rgb(0, 99, 156)' && l[0].bg === 'rgba(0, 0, 0, 0)' && l[0].bd === 'solid' && l[0].bc !== 'rgba(0, 0, 0, 0)';
    const l1 = await look(); ok(same(l1), w + 'px 4 確認接案／拒絕 ' + JSON.stringify(l1));
    await fresh('u1'); await go('#task-t8'); const l2 = await look(); ok(same(l2) && l2[0].t === '打掃未完成：拒絕付款', w + 'px 4 確認打掃完成：去付款／打掃未完成：拒絕付款 ' + JSON.stringify(l2));
    await fresh('u2'); await go('#task-t7'); const l3 = await look(); ok(same(l3) && l3[0].t === '自行出價', w + 'px 4 接受本體標價／自行出價 ' + JSON.stringify(l3));
    ok(l1[0].bc === l2[0].bc && l2[0].bc === l3[0].bc, w + 'px 4 三張卡的外框顏色一樣');
    await fresh('u2'); await go('#task-t11'); const l4 = await js(() => { const b = document.querySelector('[data-act="unchoose"]'); return getComputedStyle(b).borderTopStyle; });
    ok(l4 === 'solid', w + 'px 4 重新選擇替身也是外框按鈕');
    // 拒絕的確認視窗、通知、本體看到的提示
    await fresh('u1'); await go('#task-t11'); await p.click('[data-act="declineMatch"]'); await W();
    ok(await js(() => { const s = document.querySelector('.sheet').innerText; return s.includes('拒絕接案？') && !s.includes('婉拒'); }), w + 'px 3 確認視窗「拒絕接案？」');
    await p.click('[data-act="ok"]'); await W(300);
    const s3 = await st(); ok(s3.notes.some(n => n.to === 'u2' && n.text === '王小明拒絕了，請改選其他人'), w + 'px 3 本體收到「王小明拒絕了，請改選其他人」');
    // 2 出價清單：沒有標記的出價者，學號下面沒有多一塊空白（第二十九版：選這位改到出價下面、和學號同一排，仍沒有多出來的空白）
    await fresh('u1'); await go('#task-t1');
    const o = await js(() => Array.from(document.querySelectorAll('.offer')).map(e => { const r = e.getBoundingClientRect(), id = e.querySelector('.idline').getBoundingClientRect(), tg = e.querySelector('.tagwrap'), bt = e.querySelector('[data-act="choose"]').getBoundingClientRect(), pr = e.querySelector('.price').getBoundingClientRect();
      const last = Math.max(id.bottom, bt.bottom); return { tag: !!tg, gap: Math.round(r.bottom - last - parseFloat(getComputedStyle(e).paddingBottom)), btnRow: bt.top >= pr.bottom - 1 && Math.abs((bt.top + bt.bottom) / 2 - (id.top + id.bottom) / 2) < 6, noScroll: document.documentElement.scrollWidth <= innerWidth }; }));
    ok(o.length === 2 && o.every(x => x.gap <= 2 && x.btnRow && x.noScroll) && o.some(x => !x.tag) && o.some(x => x.tag), w + 'px 2 出價清單：選這位在出價下面、和學號同一排，沒有標記時學號下面沒有空白 ' + JSON.stringify(o));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r28-offers-' + w + '.png') });
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
