const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十版（2026-11）：收到的出價寫「請選擇你的替身」；本體的「打掃未完成」移到驗收卡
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
  const ferrText = () => js(() => (document.querySelector('.ferr') || {}).textContent || '');
  const txt = sel => js(s => (document.querySelector(s) || {}).innerText || '', sel);
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 收到的出價（t1：王小明的案件，2 人出價）
    await fresh('u1'); await go('#task-t1');
    ok(await js(() => { const c = document.querySelector('.card.next'), h = c.querySelector('h2'), l = c.querySelector('.np-lead'); return l && l.textContent === '請選擇你的替身' && h.nextElementSibling === l; }), w + 'px 1 收到的出價標題下面寫「請選擇你的替身」');
    await act('pick', { id: 'u3' }); await go('#task-t7');  /* 林柏翰的案件，還沒有人出價（第二十四版 t7 從張書瑋改成林柏翰） */
    ok(!(await txt('.card.next')).includes('請選擇你的替身') && (await txt('.card.next')).includes('還沒有人出價'), w + 'px 1 沒人出價時不寫「請選擇你的替身」');
    // 2. 驗收卡：確認打掃完成下面有低調的「打掃未完成」（t4：王小明是本體，待驗收）
    await act('pick', { id: 'u1' }); await go('#task-t4');
    const k = await js(() => { const c = document.querySelector('.card.next'), ok = c.querySelector('[data-act="confirmDone"]'), no = c.querySelector('[data-act="openNotDone"]');
      return { no: no && no.textContent, out: no && no.classList.contains('ghost') && getComputedStyle(no).borderTopStyle === 'solid', below: no && ok && no.getBoundingClientRect().top > ok.getBoundingClientRect().bottom, trouble: !!document.querySelector('details.trouble [data-act="openNotDone"]') }; });
    /* 第二十二版：改名「打掃未完成：拒絕付款」，是外框按鈕（和「確認打掃完成：去付款」並列的另一個選擇，不再是灰字） */
    ok(k.no === '打掃未完成：拒絕付款' && k.out && k.below && !k.trouble, w + 'px 2 驗收卡：確認打掃完成下面有「打掃未完成：拒絕付款」，案件遇到問題裡沒有 ' + JSON.stringify(k));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r20-check-' + w + '.png') });
    await ff(23 * 60); await go('#mine'); await go('#task-t4');  /* 第二十二版：替身提早按了打掃完成，本體也要等結束 24 小時後才能按 */
    await p.click('.card.next [data-act="openNotDone"]'); await W();
    ok((await txt('.sheet h2')) === '打掃未完成', w + 'px 2 表單標題「打掃未完成」');
    await p.fill('#nd-text', '浴室沒有洗'); await p.setInputFiles('#nd-f', { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await W(500);
    await p.click('form[data-form="notdone"] button[type="submit"]'); await W();
    const t4 = (await st()).tasks.find(t => t.id === 't4');
    ok(t4.status === 'cancelled' && t4.cancelKind === 'notdone' && t4.endNote.text === '浴室沒有洗', w + 'px 2 要寫原因、附照片，送出後案件取消');
    // 打掃中（還沒按打掃完成）：本體沒有「打掃未完成」（t6：陳怡君是本體，已開工）
    await fresh('u2'); await go('#task-t6');  /* 重新開始（上面快轉了 23 小時，t6 已經自動算打掃完成） */
    ok(!(await js(() => !!document.querySelector('[data-act="openNotDone"]'))) && !(await js(() => !!document.querySelector('details.trouble'))), w + 'px 2 打掃中的本體沒有「打掃未完成」也沒有「案件遇到問題？」');
    ok(await js(() => document.documentElement.scrollWidth <= innerWidth), w + 'px 沒有左右捲動');
  }
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
