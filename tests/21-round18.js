const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第十八版（2026-11）：學號那行不換行、你的下一步灰底放上面、發案按鈕主色、付款進度條、留言板、過去的案件按鈕、通知標「案件」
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
  const LONG = '打掃很仔細但常常遲到二十分鐘以上要提早說';
  const oneLine = () => js(() => Array.from(document.querySelectorAll('.idline')).every(e => e.getBoundingClientRect().height <= parseFloat(getComputedStyle(e).lineHeight) + 1));

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 長的自訂標記、長的系級，學號那一行都不換行
    await fresh('u2');
    await patch("s.tags.u2={u1:{type:'custom',text:'" + LONG + "',at:1},u3:{type:'custom',text:'" + LONG + "',at:1}};s.users.find(x=>x.id==='u1').cls='資訊工程學系四年級A';s.users.find(x=>x.id==='u3').cls='企業管理學系三年級';");
    for (const h of ['#task-t11', '#task-t3', '#task-t5', '#tags']) { await go(h); ok(await oneLine(), w + 'px 1 ' + h + ' 學號那一行不換行'); }
    await act('pick', { id: 'u1' }); await patch("s.tags.u1.u3={type:'custom',text:'" + LONG + "',at:1};"); await go('#task-t1');
    ok(await oneLine(), w + 'px 1 出價清單學號那一行不換行');
    // 2. 你的下一步在摘要卡上面、灰底（第十九版：召喚替身時例外，所以改用待付款的 t8 檢查）
    await go('#task-t8');
    const n = await js(() => { const nx = document.querySelector('.card.next'), sm = document.querySelector('.card.sum'); return { above: nx.getBoundingClientRect().bottom <= sm.getBoundingClientRect().top, bg: getComputedStyle(nx).backgroundColor, sh: getComputedStyle(nx).boxShadow }; });
    ok(n.above && n.bg === 'rgb(230, 232, 238)' && n.sh === 'none', w + 'px 2 你的下一步在摘要卡上面、灰底 ' + JSON.stringify(n));
    // 3. 發案按鈕：主色實心
    await go('#browse');
    ok(await js(() => { const t = document.querySelector('nav.tabs [data-v="post"]'), bs = Array.from(document.querySelectorAll('nav.tabs button')); return !document.querySelector('.fab') && bs.indexOf(t) === 1; }), w + 'px 3 發案在下方分頁的中間（第三十三版：右下角的發案按鈕改成分頁）');
    // 4. 付款進度（t8：王小明是本體，待驗收與付款）。第二十二版：付款改在下方彈窗；彈窗蓋住摘要卡，所以彈窗裡寫金額
    await go('#task-t8');
    await p.click('.card.next [data-act="confirmDone"]'); await W();
    const pc = await txt('.sheet');
    ok(!/只付款到這裡|用 LINE Pay 掃描|已經超過 24 小時/.test(pc), w + 'px 4 拿掉多餘的句子');
    await js(() => { const r = document.querySelector('.sheet input[name=method]'); if (r) r.checked = true; }); await p.click('.sheet form[data-form="pay"] button[type="submit"]'); await W();
    ok((await txt('.card.next h2')) === '等待替身確認收款', w + 'px 4 卡片標題「等待替身確認收款」（第三十二版統一成「等待」）');
    ok(await js(() => Array.from(document.querySelectorAll('.card.next ol.steps.pay li')).map(l => l.textContent).join('/') === '你付款/替身確認收款'), w + 'px 4 付款進度條：你付款／替身確認收款');
    ok(await js(() => { const l = document.querySelectorAll('.card.next ol.steps.pay li'); return l[0].classList.contains('past') && l[1].classList.contains('cur'); }), w + 'px 4 付款後第一格打勾、第二格是目前');
    // 5. 留言板
    ok(!(await txt('#cmt-sec')).includes('只有你們兩人看得到'), w + 'px 5 留言板不寫「只有你們兩人看得到」');
    // 6. 我的案件最下面：過去的案件
    await go('#mine');
    ok(await js(() => { const b = document.querySelector('main > .card.linkrow[data-act="past"]'), d = document.querySelector('.demo-entry'); return !!b && b.getBoundingClientRect().bottom <= d.getBoundingClientRect().top; }), w + 'px 6 我的案件最下面有「過去的案件」');
    await p.click('main > .card.linkrow[data-act="past"]'); await W(300);
    ok(await js(() => location.hash === '#past' && document.querySelector('h1').textContent === '過去的案件'), w + 'px 6 按了到過去的案件');
    // 7. 通知：時間在第一行右邊，第二行標「案件」
    await go('#browse'); await act('openNotes'); await W(200);
    ok(await js(() => Array.from(document.querySelectorAll('.note')).every(n => { const top = n.querySelector('.note-top'), ago = top && top.querySelector('.note-ago'), c = n.querySelector('.note-case'); return ago && /前$|剛剛/.test(ago.textContent) && (!c || !c.querySelector('.note-case-l')); })), w + 'px 7 通知：時間在第一行，第二行不再標「案件」（第二十二版使用者要求拿掉）');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r18-notes-' + w + '.png') }); await act('close');
    ok(await js(() => document.documentElement.scrollWidth <= innerWidth), w + 'px 沒有左右捲動');
  }
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
