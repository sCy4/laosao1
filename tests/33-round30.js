const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第三十版：篩選本體標價在最上面；出價視窗的順序和「你目前的出價」；本體的打掃中、等待替身交代結果；驗收與付款卡的兩句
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
    // 1 篩選：本體標價在最上面
    await fresh('u1'); await p.click('.ftbtn'); await W(300);
    ok(await js(() => document.querySelector('.sheet form .field .lbl').textContent === '本體標價（NT$）'), w + 'px 1 篩選視窗第一個是本體標價');
    await act('close');
    // 2 出價視窗：本體標價在最上面，「你目前的出價」
    await fresh('u2'); await go('#task-t1'); await p.click('[data-act="openBid"]'); await W(); await p.fill('#op', '350'); await p.click('.sheet [type=submit]'); await W(300); await p.click('[data-act="openBid"]'); await W(300);
    const bs = await js(() => { const s = document.querySelector('.sheet'), pr = Array.from(s.querySelectorAll('p')).find(x => x.textContent.startsWith('本體標價')), bn = s.querySelector('.banner'); return { pr: pr && pr.textContent, bn: bn && bn.textContent, order: !!pr && !!bn && pr.getBoundingClientRect().bottom <= bn.getBoundingClientRect().top, old: /(^|[^的])目前出價/.test(s.innerText) }; });
    ok(bs.pr === '本體標價：NT$ 400' && bs.bn === '你目前的出價 NT$ 350' && bs.order && !bs.old, w + 'px 2 出價視窗：本體標價在最上面，下面是「你目前的出價」 ' + JSON.stringify(bs));
    await act('close');
    // 3 本體：待開工、打掃中…、等待替身交代結果
    await fresh('u2'); await go('#task-t3');
    const c0 = await js(() => document.querySelector('.card.next').innerText.replace(/\s+/g, ' ').trim());
    ok(c0 === '等待開工 完成後將通知你。', w + 'px 3 開工前：等待開工（第三十一版和替身一樣）／完成後將通知你。 ' + c0);
    await act('openDemo'); await act('ff', { v: '60' }); await act('close'); await go('#task-t3');
    const c1 = await js(() => document.querySelector('.card.next').innerText.replace(/\s+/g, ' ').trim());
    ok(c1 === '打掃中… 完成後將通知你。', w + 'px 3 打掃中：打掃中…／完成後將通知你。 ' + c1);
    await fresh('u2'); await go('#task-t6');
    const c2 = await js(() => document.querySelector('.card.next').innerText.replace(/\s+/g, ' ').trim());
    ok(c2 === '等待替身交代結果 打掃已結束。', w + 'px 3 過了結束時間：等待替身交代結果／打掃已結束。 ' + c2);
    // 驗收與付款卡的兩句
    await fresh('u1'); await go('#task-t4');
    const pc = await js(() => { const c = document.querySelector('.card.next'); return Array.from(c.querySelectorAll('p.small')).map(x => x.textContent); });
    ok(pc.some(x => /^\d+ (分鐘|小時)後你才可以按下「打掃未完成：拒絕付款」，請留意狀態更新。$/.test(x)) && pc.includes('請在 7 天內完成驗收。') && !pc.some(x => /賴帳|開工時間結束/.test(x)), w + 'px 3 驗收與付款：「N 小時後你才可以按下…，請留意狀態更新。」「請在 7 天內完成驗收。」 ' + JSON.stringify(pc));
    await fresh('u1'); await go('#task-t8');
    ok(await js(() => !document.querySelector('.card.next').innerText.includes('你才可以按下')), w + 'px 3 過了 24 小時就不寫「你才可以按下…」');
  }
  ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
