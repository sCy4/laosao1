const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十七版（2026-12）：卡片的提示字放進卡片裡；本體選了你！／確認接案？；等待開工不寫時間；替身的「打掃未完成：案件失敗」在收工、等待本體驗收卡，按了要寫原因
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
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 提示字在卡片裡最下面（接案卡、本體選了你！卡）
    await fresh('u2'); await go('#task-t1');
    const inCard = () => js(() => { const c = document.querySelector('.card.next'), h = c.querySelector('.card-hint'); return !!h && h === c.lastElementChild && !c.nextElementSibling?.classList?.contains('card-hint'); });
    ok(await inCard(), w + 'px 1 接案卡：提示字在卡片裡最下面');
    await act('pick', { id: 'u1' }); await go('#task-t11');
    ok(await inCard(), w + 'px 1 本體選了你！卡：提示字在卡片裡最下面');
    // 2. 本體選了你！／確認接案？
    ok(await js(() => { const c = document.querySelector('.card.next'); return c.querySelector('h2').textContent === '本體選了你！' && c.querySelector('.np-lead').textContent === '確認接案？'; }), w + 'px 2 標題「本體選了你！」、副標題「確認接案？」');
    // 3. 等待開工只有標題
    await go('#task-t3');
    ok(await js(() => { const c = document.querySelector('.card.next'); return c.querySelector('h2').textContent === '等待開工' && c.innerText.replace(/\s+/g, ' ').trim() === '等待開工 別忘了出現。' && !/\d\d:\d\d|開工時間/.test(c.innerText); }), w + 'px 3 等待開工卡不寫開工時間（第三十一版多了提示字「別忘了出現。」）');
    // 4. 收工卡的「打掃未完成：案件失敗」，要寫原因
    await fresh('u4'); await go('#task-t6');
    ok(await js(() => { const b = document.querySelector('.card.next [data-act="failTask"]'), d = document.querySelector('.card.next [data-act="requestPay"]'); return !!b && b.classList.contains('ghost') && !!b.closest('.btns') && b.closest('.btns') === d.closest('.btns') && !document.querySelector('details.trouble'); }), w + 'px 4 收工卡有「打掃未完成：案件失敗」（第二十九版：外框、和打掃完成放一組），「案件遇到問題？」不再有');
    await p.click('.card.next [data-act="failTask"]'); await W();
    ok((await txt('.sheet h2')) === '打掃未完成：案件失敗' && await js(() => !!document.querySelector('.sheet #nd-text')), w + 'px 4 按了滑出寫原因的視窗');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r27-fail-' + w + '.png') });
    await p.click('form[data-form="fail"] button[type="submit"]'); await W();
    ok((await st()).tasks.find(t => t.id === 't6').status === 'assigned', w + 'px 4 沒寫原因不能結束');
    await p.fill('#nd-text', '冰箱太多東西，來不及清完'); await p.click('form[data-form="fail"] button[type="submit"]'); await W();
    const t6 = (await st()).tasks.find(t => t.id === 't6');
    ok(t6.cancelKind === 'fail' && t6.endNote.text === '冰箱太多東西，來不及清完', w + 'px 4 寫了原因才結束，存下原因');
    ok((await txt('main')).includes('你寫的原因') && (await txt('main')).includes('冰箱太多東西'), w + 'px 4 替身看得到自己寫的原因');
    await act('pick', { id: 'u2' }); await go('#task-t6');
    ok((await txt('main')).includes('替身寫的原因') && (await txt('main')).includes('冰箱太多東西'), w + 'px 4 本體看得到替身寫的原因');
    // 等待本體驗收卡也有；被標上賴帳的案件沒有
    await fresh('u2'); await go('#task-t4');
    ok(await js(() => document.querySelector('.card.next h2').textContent === '等待本體驗收' && !!document.querySelector('.card.next [data-act="failTask"]')), w + 'px 4 等待本體驗收卡也有');
    await go('#task-t12');
    ok(!(await js(() => !!document.querySelector('[data-act="failTask"]'))), w + 'px 4 本體被標上賴帳的案件沒有');
    ok(await js(() => document.documentElement.scrollWidth <= innerWidth), w + 'px 沒有左右捲動');
  }
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
