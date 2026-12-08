const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十六版（2026-12）：未讀留言只算本體和替身；接案卡（原本出價卡）和卡片下方的流程提示；確認接案？；等待開工、收工；等待本體驗收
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
  const txt = sel => js(s => (document.querySelector(s) || {}).innerText || '', sel);
  const card = () => js(() => { const c = document.querySelector('.card.next'), h = c.querySelector('.card-hint'), x = c.cloneNode(true); x.querySelectorAll('.card-hint').forEach(e => e.remove()); return { h: c.querySelector('h2').textContent, t: x.innerText.trim(), hint: h ? h.textContent : null };  /* 第二十七版：提示字在卡片裡最下面 */ });
  const say = async (uid, id, text) => { await act('pick', { id: uid }); await go('#task-' + id); await p.fill('#cmt-in', text); await p.click('form[data-form="comment"] button[type="submit"]'); await W(); await go('#browse'); };
  const HB = '本體將從所有出價者中選擇替身。';

  // 1. 未讀留言只算本體和替身（t3：陳怡君是本體、王小明是替身；林柏翰、張書瑋不相干）
  await fresh('u1'); await say('u2', 't3', '大家好');
  for (const uid of ['u3', 'u4']) {
    await act('pick', { id: uid }); await go('#mine');
    ok(!(await js(() => !!document.querySelector('[data-act="open"][data-id="t3"]'))) && !(await js(() => /未讀留言/.test(document.querySelector('main').innerText))), '1 ' + uid + ' 不是這件的本體或替身：沒有未讀留言、不在待你處理');
    ok((await st()).notes.filter(n => n.to === uid && n.kind === 'cmt').length === 0, '1 ' + uid + ' 沒有留言通知');
  }
  await act('pick', { id: 'u1' }); await go('#mine');
  ok(await js(() => !!document.querySelector('section[aria-label="待你處理"] [data-id="t3"]')), '1 替身照樣有未讀留言');

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 2、3. 接案卡（t2：林柏翰的案件；王小明還沒出價）
    await fresh(); await go('#task-t2');
    let c = await card(); ok(c.h === '接案' && c.hint === HB && c.t.includes('登入後出價'), w + 'px 2 未登入：卡片標題「接案」，下方提示流程');
    await act('pick', { id: 'u1' }); await go('#task-t2');
    c = await card(); ok(c.h === '接案' && c.hint === HB && !c.t.includes('你目前的出價'), w + 'px 2 還沒出價就看得到提示 ' + JSON.stringify(c));
    await act('pick', { id: 'u2' }); await go('#task-t1');  /* 陳怡君出過價 */
    c = await card();
    ok(c.h === '接案' && /你目前的出價\s*NT\$ \d+/.test(c.t) && !c.t.includes('等本體選人') && !c.t.includes('選中後會通知你') && c.hint === HB, w + 'px 2 出價後只寫「你目前的出價 NT$ …」，提示照樣在下方');
    ok(await js(() => { const h = document.querySelector('.card-hint'), r = h.getBoundingClientRect(), c = document.querySelector('.card.next').getBoundingClientRect(); return r.top >= c.top && r.bottom <= c.bottom && !h.nextElementSibling && getComputedStyle(h).fontSize === '14px'; }), w + 'px 2 提示字在卡片裡最下面、14px（第二十七版）');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r26-bid-' + w + '.png'), fullPage: true });

    // 4. 確認接案？（t11：王小明被選中）
    await act('pick', { id: 'u1' }); await go('#task-t11');
    c = await card();
    ok(c.h === '本體選了你！' && /^本體選了你！\s*確認接案？\s*你的出價\s*NT\$ 220\s*確認接案\s*婉拒$/.test(c.t) && c.hint === '如果太久沒有確認，本體可能會重新選擇替身。', w + 'px 4 確認接案？只留你的出價，卡片下方提示 ' + JSON.stringify(c));

    // 5. 等待開工（t3：王小明是替身，還沒開工）
    await go('#task-t3'); c = await card();
    ok(c.h === '等待開工' && c.t === '等待開工'  /* 第二十七版不寫開工時間 */ && !(await js(() => !!document.querySelector('.card.next [data-act="requestPay"], .card.next #f-ph'))), w + 'px 5 開工前是「等待開工」，沒有打掃完成和照片 ' + c.t.replace(/\n/g, ' | '));
    // 6. 收工（快轉到開工後）
    await ff(60); await go('#mine'); await go('#task-t3'); c = await card();
    ok(c.h === '收工' && c.t.includes('打掃完成了嗎？') && c.t.includes('附上證明') && !c.t.includes('按下後會通知本體驗收') && !c.t.includes('提早完成也可以直接按') && !(await js(() => document.querySelector('.card.next [data-act="requestPay"]').disabled)), w + 'px 6 開工後是「收工」：打掃完成了嗎？、附上證明、打掃完成，沒有原本的說明句 ' + c.t.replace(/\n/g, ' | '));
    await p.click('.card.next [data-act="requestPay"]'); await W();
    // 7. 等待本體驗收
    c = await card();
    ok(c.h === '等待本體驗收' && c.t.includes('本體應在 7 天內完成驗收並付款。') && !c.t.includes('已通知本體驗收') && !c.t.includes('賴帳'), w + 'px 7 「等待本體驗收」：本體應在 7 天內完成驗收並付款 ' + c.t.replace(/\n/g, ' | '));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r26-check-' + w + '.png'), fullPage: true });
    ok(await js(() => document.documentElement.scrollWidth <= innerWidth), w + 'px 沒有左右捲動');
  }
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
