const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十三版（2026-11）：篩選按鈕有字、比較顯眼；戶名不用和姓名相同；賴帳的人不能發案（接案時不顯示賴帳）；過去的案件不寫件數；瀏覽別人的案件時，標記過的本體用白底小卡「該案本體是你標記過的人」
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
  const notes = uid => st().then(s => s.notes.filter(n => n.to === uid).map(n => n.text));
  const NOPOST = '你目前被標上「賴帳」，不能發案，接案不受影響。把逾期的案件付款，並由替身確認收款後就可以再發案。';

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 篩選按鈕：搜尋列右邊有字的淺色按鈕；套用條件後變主色、寫條件數；搜尋框的提示字放得下
    await fresh('u1'); await go('#browse');
    const f = await js(() => { const t = document.querySelector('.toolbar'), b = t.querySelector('[data-act="openFilter"]'), r = t.getBoundingClientRect(), q = b.getBoundingClientRect(), cs = getComputedStyle(b), i = document.querySelector('#q'), ic = getComputedStyle(i);
      const c = document.createElement('canvas').getContext('2d'); c.font = ic.fontSize + ' ' + ic.fontFamily;
      return { label: b.innerText.trim(), svg: !!b.querySelector('svg'), h: q.height, inside: q.top >= r.top && q.bottom <= r.bottom && q.right <= r.right, bg: cs.backgroundColor, ph: i.placeholder, fits: c.measureText(i.placeholder).width <= i.clientWidth }; });
    ok(f.label === '篩選' && f.svg && f.h === 36 && f.inside && f.bg === 'rgb(217, 226, 255)', w + 'px 1 篩選是搜尋列裡有字的淺藍按鈕（圖示＋「篩選」） ' + JSON.stringify(f));
    ok(f.ph === '搜尋案件' && f.fits, w + 'px 1 搜尋框的提示字放得下（第二十四版改成「搜尋案件」）');
    await act('openFilter'); await js(() => { document.querySelector('#fg1').click(); document.querySelector('form[data-form="filter"] button[type="submit"]').click(); }); await W(250);
    const fa = await js(() => { const b = document.querySelector('[data-act="openFilter"]'); return { bg: getComputedStyle(b).backgroundColor, n: (b.querySelector('.fcount') || {}).textContent, al: b.getAttribute('aria-label') }; });
    ok(fa.bg === 'rgb(0, 99, 156)' && fa.n === undefined && fa.al === '篩選，已套用 1 個條件', w + 'px 1 套用條件後按鈕是主色（第二十四版不寫條件數） ' + JSON.stringify(fa));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r23-browse-' + w + '.png'), clip: { x: 0, y: 0, width: w, height: 260 } });
    ok(await js(() => document.documentElement.scrollWidth <= innerWidth), w + 'px 1 沒有左右捲動');

    // 6. 瀏覽別人的案件：標記過的本體（t2：林柏翰的案件，王小明標記過林柏翰）
    await go('#task-t2');
    const g = await js(() => { const n = document.querySelector('.tagnote'), s = n && n.firstElementChild, c = n && n.querySelector('.taglink'), cs = n && getComputedStyle(n), nx = document.querySelector('.card.next');
      return n && { first: s.textContent, below: c.getBoundingClientRect().left >= s.getBoundingClientRect().right - 1, bg: cs.backgroundColor, border: cs.borderTopStyle + ' ' + cs.borderTopWidth, banner: n.classList.contains('banner'), chip: (() => { const x = c.cloneNode(true); x.querySelectorAll('.vh').forEach(v => v.remove()); return x.textContent.trim(); })(), nextBg: nx && getComputedStyle(nx).backgroundColor }; });
    ok(!!g && g.first === '該案本體是你標記過的人' && g.below && g.chip === '打掃很仔細，但遲到 20 分鐘', w + 'px 6 標記小卡：「該案本體是你標記過的人」，標記在同一排右邊（第二十九版使用者要求全站標記都在右邊，原本換到下一行） ' + JSON.stringify(g));
    ok(!!g && g.bg === 'rgb(255, 255, 255)' && g.border === 'solid 1px' && !g.banner, w + 'px 6 標記小卡是白底外框，不是灰底（灰底留給「你的下一步」）');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r23-tagnote-' + w + '.png'), fullPage: true });

    // 5. 過去的案件不寫件數
    await go('#mine');
    ok(await js(() => { const r = document.querySelector('main > .card.linkrow[data-act="past"]'); return !!r && r.querySelector('.grow').textContent.trim() === '過去的案件'; }), w + 'px 5 我的案件：「過去的案件」不寫已完成、已取消幾筆');
    await go('#me');
    ok(await js(() => { const r = document.querySelector('.card.linkrow[data-act="past"]'); return !!r && r.querySelector('.grow').textContent.trim() === '過去的案件' && !r.querySelector('.small'); }), w + 'px 5 我的：「過去的案件」不寫件數');
    await go('#past');
    ok(await js(() => Array.from(document.querySelectorAll('.seg button')).every(b => /（\d+）$/.test(b.textContent)) && document.querySelectorAll('.seg button').length === 2), w + 'px 5 過去的案件頁裡面：「已完成／已取消」寫件數（第二十四版使用者要求，外面的列不寫）');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  // 3. 戶名不用和姓名相同
  await fresh('u3'); await go('#bank'); await act('payToggle', { v: 'bank' });
  ok(!(await txt('main')).includes('必須和你的姓名'), '3 收款方式不再寫「必須和你的姓名…相同」');
  await p.selectOption('#b-code', '700'); await p.fill('#b-acct', '12345678901'); await p.fill('#b-name', '');
  await p.click('form[data-form="bank"] button[type="submit"]'); await W();
  ok((await js(() => (document.querySelector('.ferr') || {}).textContent)) === '請填戶名', '3 戶名沒填 → 欄位下提示');
  await p.fill('#b-name', '林媽媽'); await p.click('form[data-form="bank"] button[type="submit"]'); await W();
  ok((await st()).users.find(x => x.id === 'u3').bank.name === '林媽媽', '3 戶名和姓名不同也可以儲存');
  await fresh('u1'); await go('#me'); await p.click('[data-act="editProfile"]'); await W();
  await p.fill('input[name="name"]', '王大明'); await p.click('form[data-form="profile"] button[type="submit"]'); await W();
  ok((await st()).users.find(x => x.id === 'u1').name === '王大明', '3 改姓名不用先改收款方式的戶名');

  // 4. 賴帳的人不能發案（張書瑋，示範資料裡被標上賴帳）
  await fresh('u4'); await go('#browse');
  // 第三十三版：發案改成分頁，賴帳的人按「發案」分頁看到的是「目前不能發案」的說明（原本是跳出視窗）
  ok(await js(() => !!document.querySelector('nav.tabs [data-v="post"]')), '4 下方分頁仍有發案');
  await p.click('nav.tabs [data-v="post"]'); await W();
  const sh = await txt('main');
  ok(sh.includes('目前不能發案') && sh.includes(NOPOST) && sh.includes('查看逾期的案件') && !(await js(() => !!document.querySelector('form[data-form="post"]'))), '4 按發案：寫「目前不能發案」，沒有發案表單');
  await p.click('main [data-act="open"]'); await W(300);
  ok((await js(() => location.hash)) === '#task-t12', '4 「查看逾期的案件」打開讓你被標上賴帳的案件');
  await go('#post');
  ok((await txt('main')).includes('目前不能發案') && !(await js(() => !!document.querySelector('form[data-form="post"]'))), '4 直接打開發案網址：沒有發案表單');
  await go('#me');
  ok((await txt('main')).includes(NOPOST) && await js(() => !!document.querySelector('.me-card .debtchip')), '4 我的：寫不能發案，名字旁有「賴帳」');
  await go('#task-t12');  /* 第二十四版：t7 改成林柏翰的案件，改看張書瑋自己的 t12 */
  ok((await txt('.debtnote')) === NOPOST, '4 自己的案件詳情也寫不能發案');
  // 未登入按發案，登入的是賴帳的人
  await fresh(); await act('newPost'); await act('pick', { id: 'u4' }); await W(300);
  ok((await txt('main')).includes('目前不能發案') && !(await js(() => !!document.querySelector('form[data-form="post"]'))), '4 未登入按發案、登入後是賴帳的人：發案畫面寫不能發案');
  // 仍可以接案；接案時不顯示賴帳
  await fresh('u4'); await go('#task-t1'); await act('acceptPrice', { id: 't1' });
  ok(!!(await st()).tasks.find(t => t.id === 't1').offers.find(o => o.user === 'u4'), '4 賴帳的人仍可以出價');
  await act('pick', { id: 'u1' }); await go('#task-t1');
  ok(await js(() => { const r = Array.from(document.querySelectorAll('.offer')).find(o => o.innerText.includes('張書瑋')); return !!r && !r.querySelector('.debtchip') && !document.querySelector('main .debtchip'); }), '4 出價清單：名字旁不顯示「賴帳」');
  await js(() => Array.from(document.querySelectorAll('.offer')).find(o => o.innerText.includes('張書瑋')).querySelector('[data-act="choose"]').click()); await W(); await p.click('.sheet [data-act="ok"]'); await W();
  ok((await st()).tasks.find(t => t.id === 't1').assignee === 'u4' && !(await js(() => !!document.querySelector('main .debtchip'))), '4 待替身確認接案卡：不顯示「賴帳」');
  await act('pick', { id: 'u4' }); await go('#task-t1'); await act('acceptMatch', { id: 't1' }); await act('pick', { id: 'u1' }); await go('#task-t1');
  ok((await txt('main')).includes('張書瑋') && !(await js(() => !!document.querySelector('main .debtchip'))), '4 替身資訊卡：不顯示「賴帳」');
  await act('setTag', { uid: 'u4', type: 'trust' }); await go('#tags');
  ok((await txt('main')).includes('張書瑋') && !(await js(() => !!document.querySelector('main .debtchip'))), '4 標記過的人：不顯示「賴帳」');
  // 讓本體被標上的那件案件：替身看到的本體資訊卡有「賴帳」（第二十四版：所有案件不會再有賴帳本體的案件，見 27）
  await fresh('u2'); await go('#task-t12');
  ok(await js(() => Array.from(document.querySelectorAll('.card.mini')).some(c => c.innerText.startsWith('本體') && !!c.querySelector('.id-name .debtchip'))), '4 替身看到的本體資訊卡：名字旁有「賴帳」');
  // 付款、替身確認收款後就可以再發案
  await fresh('u4'); await go('#task-t12'); await p.click('.card.next [data-act="confirmDone"]'); await W();
  await js(() => { const r = document.querySelector('.sheet input[name=method][value=linepay]') || document.querySelector('.sheet input[name=method]'); r.checked = true; }); await p.click('.sheet form[data-form="pay"] button[type="submit"]'); await W();
  await go('#browse'); await p.click('nav.tabs [data-v="post"]'); await W(400);
  ok((await txt('main')).includes('目前不能發案'), '4 只按了我已付款還不行（替身還沒確認收款）');
  await act('pick', { id: 'u2' }); await go('#task-t12'); await p.click('[data-act="received"]'); await W(); await p.click('.sheet [data-act="ok"]'); await W();
  ok((await notes('u4')).includes('替身已確認收款，案件完成，「賴帳」標記已經拿掉，可以再發案了'), '4 標記拿掉時通知「可以再發案了」');
  await act('pick', { id: 'u4' }); await go('#browse'); await p.click('nav.tabs [data-v="post"]'); await W(600);
  ok((await js(() => location.hash)) === '#post' && (await js(() => !!document.querySelector('form[data-form="post"]'))), '4 標記拿掉後可以發案');
  // 新被標上賴帳：通知寫不能發案（t4：王小明是本體）
  await fresh('u1'); await ff(7 * 1440 + 60); await go('#browse');
  ok((await notes('u1')).includes('7 天內沒有付款或回報打掃未完成，你已被標上「賴帳」：還沒開工的案件都已取消，也不能發案，付款並由替身確認收款後就會拿掉'), '4 標上賴帳的通知寫不能發案');
  await p.click('nav.tabs [data-v="post"]'); await W();
  ok((await txt('main')).includes('目前不能發案'), '4 新被標上賴帳的人也不能發案');
  await go('#me');
  ok(await js(() => !document.querySelector('.rules') && !document.body.innerText.includes('使用規則')), '4 使用規則已拿掉（使用者之後自己加回來）');

  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
