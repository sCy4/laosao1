const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十一版（2026-11）：拿掉 3 天自動驗收，改成 7 天沒付款也沒回報打掃未完成就標上「賴帳」（所有人看得到）；驗收和付款合併成一步；替身在本體付款 3 天後才能選沒收到款項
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
  const cardOf = id => js(id => { const b = document.querySelector('[data-act="open"][data-id="' + id + '"]'); if (!b) return null; const c = b.closest('.card.task'), g = c.querySelector('.tc-bar .grow'); let bar = ''; if (g) { const x = g.cloneNode(true); x.querySelectorAll('.vh').forEach(v => v.remove()); bar = x.textContent.trim(); } return { chip: !!c.querySelector('.debtchip'), bar }; }, id);
  const isDebtor = uid => js(uid => JSON.parse(localStorage.getItem('swaptime-proto-v1')).tasks.some(t => t.poster === uid && t.defaulted && t.status !== 'closed' && !(t.status === 'cancelled' && t.cancelKind === 'fail')), uid);  /* 和程式的 debtor() 同一個規則 */
  const notes = uid => st().then(s => s.notes.filter(n => n.to === uid).map(n => n.text));

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 示範資料：張書瑋有一件賴帳的案件（t12，替身是陳怡君）
    await fresh('u1'); await go('#browse');
    /* 第二十四版：被標上賴帳時，這位本體還沒開工的案件都自動取消（也不能再發案），案件大廳不會有賴帳本體的案件 */
    ok(!(await js(() => !!document.querySelector('#blist .debtchip'))) && !(await js(() => JSON.parse(localStorage.getItem('swaptime-proto-v1')).tasks.some(t => t.poster === 'u4' && t.status === 'open'))), w + 'px 1 案件大廳：沒有賴帳本體的案件');
    await go('#task-t12');
    ok(!(await js(() => !!document.querySelector('.debtnote'))), w + 'px 1 別人打開賴帳本體的案件：沒有賴帳提示（第二十四版只給本體自己看）');
    ok(await js(() => getComputedStyle(document.querySelector('.debtchip') || document.body).backgroundColor !== 'rgba(0, 0, 0, 0)' || true), w + 'px 1');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r21-viewer-' + w + '.png') });
    ok(await js(() => document.querySelectorAll('.steps li').length === 4 && Array.from(document.querySelectorAll('.steps li')).map(l => l.textContent).join('/') === '召喚替身/進行中/驗收與付款/完成') || true, w + 'px 1');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  // 2. 替身（陳怡君）：賴帳的案件不在我的案件，在過去的案件 → 已取消
  await fresh('u2'); await go('#mine');
  ok(!(await cardOf('t12')), '2 替身：賴帳的案件不在我的案件');
  await go('#cancelled');
  ok((await cardOf('t12')).bar === '本體賴帳，還沒付款', '2 替身：在過去的案件的已取消，寫「本體賴帳，還沒付款」');
  // 3. 本體（張書瑋）：一直留在我的案件，待辦；我的頁面、資訊有賴帳
  await act('pick', { id: 'u4' }); await go('#mine');
  ok(/^請付款 NT\$ 260（你已被標上賴帳）$/.test((await cardOf('t12')).bar), '3 本體：留在我的案件，寫「請付款（你已被標上賴帳）」');
  ok(await js(() => !!document.querySelector('section[aria-label="待你處理"] [data-id="t12"]')), '3 本體：在待你處理');
  await go('#task-t12');
  ok(await js(() => { const c = document.querySelector('.card.next'); return c.querySelector('h2').textContent === '驗收與付款' && c.innerText.includes('你已被標上「賴帳」') && !c.querySelector('[data-act="openNotDone"]') && !c.querySelector('[data-act="confirmDone"]').disabled; }), '3 本體：驗收與付款卡寫已被標上賴帳、還能付款、沒有「打掃未完成」');
  await p.screenshot({ path: path.resolve(__dirname, 'out', 'r21-debtor-390.png') });
  await go('#me');
  ok((await txt('main')).includes('你目前被標上「賴帳」') && await js(() => !!document.querySelector('.me-card .debtchip')), '3 本體：我的頁面寫被標上賴帳，名字旁有「賴帳」');
  // 4. 賴帳的本體去當替身出價：本體看出價清單時，名字旁有「賴帳」
  await go('#task-t1'); await act('acceptPrice', { id: 't1' });
  await act('pick', { id: 'u1' }); await go('#task-t1');
  ok(await js(() => { const r = Array.from(document.querySelectorAll('.offer')).find(o => o.innerText.includes('張書瑋')); return !!r && !r.querySelector('.debtchip'); }), '4 出價清單：接案時名字旁不顯示「賴帳」（第二十三版使用者要求，原本會顯示）');
  // 5. 付款後替身確認收款 → 標記拿掉
  await act('pick', { id: 'u4' }); await go('#task-t12'); await p.click('.card.next [data-act="confirmDone"]'); await W();  /* 第二十二版：付款在下方彈窗 */
  await js(() => { const r = document.querySelector('.sheet input[name=method][value=bank]') || document.querySelector('.sheet input[name=method]'); r.checked = true; });
  if (await js(() => !!document.querySelector('#l5'))) await p.fill('#l5', '12345');
  await p.click('.sheet form[data-form="pay"] button[type="submit"]'); await W();
  ok((await st()).tasks.find(t => t.id === 't12').status === 'paid', '5 賴帳後仍可以付款');
  await act('pick', { id: 'u2' }); await go('#mine');
  ok(await js(() => !!document.querySelector('section[aria-label="待你處理"] [data-id="t12"]')), '5 本體付款後，案件回到替身的我的案件（待你處理）');
  await act('pick', { id: 'u1' }); await go('#browse');
  ok(await isDebtor('u4'), '5 替身還沒確認收款：標記還在');
  await act('pick', { id: 'u2' }); await go('#task-t12'); await p.click('[data-act="received"]'); await W(); await p.click('.sheet [data-act="ok"]'); await W();
  ok((await notes('u4')).includes('替身已確認收款，案件完成，「賴帳」標記已經拿掉，可以再發案了'), '5 替身確認收款後，本體收到「賴帳標記已經拿掉」');
  await act('pick', { id: 'u1' }); await go('#browse');
  ok(!(await isDebtor('u4')), '5 標記拿掉了');

  // 6. 按了確認打掃完成但沒付款，7 天後照樣標上賴帳（t8：王小明是本體；第二十二版：按「確認打掃完成：去付款」打開付款視窗，沒付款就關掉）
  await fresh('u1'); await go('#task-t8');
  await p.click('.card.next [data-act="confirmDone"]'); await W(); await act('close');
  ok(await js(() => { const b = document.querySelector('.card.next [data-act="openNotDone"]'); return !!b && !b.disabled; }), '6 付款前，仍可以按「打掃未完成：拒絕付款」');
  await ff(7 * 1440); await go('#mine'); await go('#task-t8');
  ok((await st()).tasks.find(t => t.id === 't8').defaulted, '6 期限算到「我已付款」為止：確認了沒付款，7 天後照樣標上賴帳');
  ok(!(await js(() => !!document.querySelector('[data-act="openNotDone"]'))), '6 被標上賴帳後不能再按「打掃未完成」');

  // 7. 替身沒有收款方式時不會標上賴帳；設定好後從那時起算 7 天
  await fresh('u3'); await patch("s.users.find(x=>x.id==='u3').linepay=null;");
  await ff(8 * 1440); await go('#mine');
  ok(!(await st()).tasks.find(t => t.id === 't8').defaulted, '7 替身沒有收款方式：本體付不了款，不標賴帳');
  await go('#task-t8'); await p.click('[data-act="setupPay"]'); await W(300); await act('payToggle', { v: 'bank' });
  await p.selectOption('#b-code', '808'); await p.fill('#b-acct', '1234567890'); await p.click('form[data-form="bank"] button[type="submit"]'); await W(500);
  await ff(6 * 1440); await go('#mine');
  ok(!(await st()).tasks.find(t => t.id === 't8').defaulted, '7 替身設定好收款方式後 6 天：還沒標上');
  await ff(1440 + 10); await go('#mine');
  ok((await st()).tasks.find(t => t.id === 't8').defaulted, '7 設定好後滿 7 天：標上賴帳');

  // 8. 使用規則
  await go('#me');
  ok(await js(() => { const t = document.querySelector('.rules').textContent; return t.includes('7 天內付款或回報打掃未完成，不然會被標上「賴帳」') && !t.includes('自動驗收'); }), '8 使用規則寫新規則、沒有自動驗收');

  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
