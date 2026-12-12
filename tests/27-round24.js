const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十四版（2026-11）：案件大廳的房子圖示；標上賴帳時還沒開工的案件自動取消、已經開工的不讓替身知道；過去的案件頁寫件數；篩選（深藍不寫數字、順序和名稱、底部浮起的一列和符合件數、重設）；分頁紅點和藍點不同時出現；留言板卡片的新留言數；打掃證明 6 張和用詞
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
  const notes = (uid, tid) => st().then(s => s.notes.filter(n => n.to === uid && (!tid || n.taskId === tid)).map(n => n.text));
  const task = id => st().then(s => s.tasks.find(t => t.id === id));
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const noScroll = () => js(() => document.documentElement.scrollWidth <= innerWidth);

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 案件大廳的圖示是房子：選中實心、沒選中外框
    await fresh('u1'); await go('#browse');
    const ic = async () => js(() => { const b = document.querySelector('nav.tabs [data-v="browse"]'), o = b.querySelector('svg .i-o'), f = b.querySelector('svg .i-f'); return { on: b.classList.contains('on'), o: getComputedStyle(o).display !== 'none' && o.getAttribute('d').startsWith('m12 5.69'), f: getComputedStyle(f).display !== 'none' && f.getAttribute('d').startsWith('M10 20v-6h4v6') }; });
    let a = await ic(); ok(a.on && a.f && !a.o, w + 'px 1 在案件大廳：實心的房子');
    await go('#mine'); a = await ic(); ok(!a.on && a.o && !a.f, w + 'px 1 在別的分頁：外框的房子');

    // 6. 篩選視窗
    await go('#browse'); await act('openFilter'); await W(250);
    const fl = await js(() => Array.from(document.querySelectorAll('form[data-form="filter"] .field > .lbl')).map(l => l.textContent));
    ok(fl.join('/') === '本體標價（NT$）/星期/日期/時段/替身性別', w + 'px 6 篩選視窗的順序和名稱（第三十版本體標價移到最上面）：' + fl.join('/'));
    const cards = await js(() => document.querySelectorAll('#blist .card.task').length);
    const ft = async () => js(() => { const s = document.querySelector('.sheet'), f = s.querySelector('.f-foot'), r = f.getBoundingClientRect(), sr = s.getBoundingClientRect(), b = Array.from(f.querySelectorAll('button')).map(x => x.textContent);
      return { text: f.querySelector('#f-hits').textContent, btn: b.join('/'), bottom: Math.abs(r.bottom - sr.bottom) < 2, shadow: getComputedStyle(f).boxShadow !== 'none', sticky: getComputedStyle(f).position === 'sticky' }; });
    let fo = await ft();
    ok(fo.text === cards + ' 個符合的案件' && fo.btn === '重設/套用' && fo.bottom && fo.shadow && fo.sticky, w + 'px 6 最下面一列浮起：「' + cards + ' 個符合的案件」、重設、套用 ' + JSON.stringify(fo));
    await js(() => { const s = document.querySelector('.sheet'); s.scrollTop = s.scrollHeight; }); await W(100); fo = await ft();
    const fo2 = await js(() => { const s = document.querySelector('.sheet'); s.scrollTop = 0; return 0; }); await W(100); const fo3 = await ft();
    ok(fo.bottom && fo3.bottom, w + 'px 6 捲到最上面、最下面，那一列都固定在視窗底部');
    await js(() => document.querySelector('#fg2').click()); await W(100);  /* 不勾限女 */
    const n1 = await js(() => document.querySelector('#f-hits').textContent);
    const expect = await js(() => JSON.parse(localStorage.getItem('swaptime-proto-v1')).tasks.filter(t => t.status === 'open' && t.gender !== '限女生').length);
    ok(n1 === expect + ' 個符合的案件' && expect < cards, w + 'px 6 改了條件（還沒按套用）件數馬上更新：' + n1);
    await p.fill('input[name="pmin"]', '0'); await p.click('form[data-form="filter"] button[type="submit"]'); await W();
    ok((await js(() => (document.querySelector('.sheet .ferr') || {}).textContent)) === '本體標價請填 NT$ 1 到 5,000 的整數，或不填', w + 'px 6 錯誤提示用「本體標價」');
    await p.fill('input[name="pmin"]', ''); await p.click('form[data-form="filter"] button[type="submit"]'); await W();
    const fb = await js(() => { const b = document.querySelector('[data-act="openFilter"]'); return { bg: getComputedStyle(b).backgroundColor, text: b.innerText.trim(), digit: /\d/.test(b.textContent) }; });
    ok(fb.bg === 'rgb(0, 99, 156)' && fb.text === '篩選' && !fb.digit, w + 'px 6 套用後篩選按鈕深藍底，不寫條件數');
    await act('openFilter'); await W(200); await p.click('[data-act="resetFilter"]'); await W(200);
    ok((await js(() => document.querySelector('#f-hits').textContent)) === cards + ' 個符合的案件' && (await js(() => document.querySelector('#fg2').checked)), w + 'px 6 按「重設」：條件回到不限，件數也回來');
    await act('close');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r24-browse-' + w + '.png') });

    // 4. 過去的案件頁裡面寫件數
    await go('#past');
    const sg = await js(() => Array.from(document.querySelectorAll('.seg button')).map(b => b.textContent));
    const cnt = await js(() => { const s = JSON.parse(localStorage.getItem('swaptime-proto-v1')); return [s.tasks.filter(t => t.status === 'closed' && (t.poster === 'u1' || t.assignee === 'u1')).length]; });
    ok(/^已完成（\d+）$/.test(sg[0]) && /^已取消（\d+）$/.test(sg[1]) && sg[0] === '已完成（' + cnt[0] + '）', w + 'px 4 過去的案件頁：已完成／已取消寫件數 ' + sg.join('、'));
    await go('#me'); ok(await js(() => document.querySelector('.card.linkrow[data-act="past"] .grow').textContent.trim() === '過去的案件'), w + 'px 4 外面的「過去的案件」仍不寫件數');

    // 8. 留言板卡片的新留言數（t3：陳怡君留了言，王小明還沒看）
    await go('#mine');
    const cardN = await js(() => { const c = document.querySelector('[data-act="open"][data-id="t3"]').closest('.card.task'), g = c.querySelector('.tc-bar .grow').cloneNode(true); g.querySelectorAll('.vh').forEach(v => v.remove()); return g.textContent.trim().replace(' 則未讀留言', ''); });  /* 第二十五版：案件卡片改在橫條寫「1 則未讀留言」 */
    await go('#task-t3');
    const cb = await js(() => { const s = document.getElementById('cmt-sec'), b = s && s.querySelector('.nbadge'); if (!b) return null; const r = b.getBoundingClientRect(), sr = s.getBoundingClientRect(); return { n: b.textContent, al: b.getAttribute('aria-label'), corner: r.right > sr.right - 12 && r.top < sr.top + 12, bg: getComputedStyle(b).backgroundColor }; });
    ok(!!cb && cb.n === cardN && cb.n === '1' && cb.al === '1 則新留言' && cb.corner && cb.bg === 'rgb(186, 26, 26)', w + 'px 8 留言板卡片右上角有紅色新留言數（和案件卡片橫條的未讀數一樣）' + JSON.stringify(cb));
    await js(() => document.getElementById('cmt-sec').scrollIntoView()); await W(100);
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r24-cmt-' + w + '.png') });
    await go('#mine'); await go('#task-t3');
    ok(!(await js(() => !!document.querySelector('#cmt-sec .nbadge'))), w + 'px 8 看過之後再打開就沒有了');

    // 7. 我的案件分頁：有紅色數字時不加藍點（陳怡君取消 t3，王小明的 t3 狀態有更新；王小明也有待你處理）
    await act('pick', { id: 'u2' }); await go('#task-t3'); await js(() => document.querySelector('details.trouble').open = true); await p.click('[data-act="cancelTask"]'); await W(); await p.click('.sheet [data-act="ok"]'); await W();
    await go('#browse'); await act('pick', { id: 'u1' }); await go('#browse');
    const nv = await js(() => { const b = document.querySelector('nav.tabs [data-v="mine"]'); return { badge: !!b.querySelector('.badge'), dot: !!b.querySelector('.upd-dot') }; });
    await go('#mine'); await act('seg', { k: 'mineRole', v: 'work' });
    const inside = await js(() => !!document.querySelector('main .upd-dot'));
    ok(nv.badge && !nv.dot && inside, w + 'px 7 分頁上只有紅色數字，不同時出現藍點（頁面裡的藍點照留）' + JSON.stringify(nv));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r24-nav-' + w + '.png'), clip: { x: 0, y: 764, width: w, height: 80 } });

    // 9. 替身的「打掃完成？」卡（t6：張書瑋是替身，已過結束時間）
    await fresh('u4'); await go('#task-t6');
    const wc = await js(() => { const c = document.querySelector('.card.next'), hd = c.querySelector('.stack-s .row'); return { h: c.querySelector('h2').textContent, t: c.innerText, l: hd.children[0].textContent, r: hd.children[1] ? hd.children[1].textContent : '', add: (c.querySelector('label.ph.add') || {}).textContent }; });
    ok(wc.h === '收工', w + 'px 9 卡片標題（第二十六版從「打掃完成？」改成「收工」）');
    ok(/將在 \d+ (分鐘|小時|天)後默認為打掃完成。/.test(wc.t) && !wc.t.includes('會自動算打掃完成'), w + 'px 9 「將在 x 小時後默認為打掃完成。」');
    ok(wc.l === '附上證明' && wc.r === '' && wc.add === '＋ 新增相片', w + 'px 9 「附上證明」（第二十九版拿掉「選填」）「＋ 新增相片」 ' + JSON.stringify([wc.l, wc.r, wc.add]));
    await p.setInputFiles('#f-ph', [1, 2, 3, 4, 5, 6, 7].map(i => ({ name: i + '.png', mimeType: 'image/png', buffer: PNG }))); await W(1500);
    ok((await task('t6')).photos.length === 6 && !(await js(() => !!document.querySelector('#f-ph'))) && (await txt('.card.next')).includes('已達六張上限'), w + 'px 9 最多 6 張：第 6 張後沒有「新增相片」，寫「已達六張上限」');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r24-proof-' + w + '.png'), fullPage: true });
    ok(await js(() => document.querySelector('.cmt-ph').getAttribute('aria-label') === '新增相片'), w + 'px 9 留言板的照片按鈕也叫「新增相片」');
    await p.click('[data-act="requestPay"]'); await W(); await act('pick', { id: 'u2' }); await go('#task-t6');
    ok(await js(() => { const h = document.querySelector('.card.next .stack-s .row'); return h.children[0].textContent === '打掃證明' && h.children[1].textContent === '6 張'; }), w + 'px 9 本體看到的仍叫「打掃證明」、寫張數');
    ok(await noScroll(), w + 'px 沒有左右捲動');
  }

  // 2. 標上賴帳時：這位本體還沒開工的案件全部自動取消；已經開工的照常，替身看不出本體是賴帳者
  await p.setViewportSize({ width: 390, height: 844 });
  await fresh('u1');
  await patch(`const n=Date.now()+s.clockOffset,H=3600e3,D=24*H,mk=(id,o)=>Object.assign({id,offers:[],assignee:null,price:null,budget:300,photos:[],comments:[],seen:{},gender:'不限',note:'',building:'第二宿舍',meet:'大廳',poster:'u1',createdAt:n-H},o);
    const t1=s.tasks.find(x=>x.id==='t1');t1.start=n+10*D;t1.end=t1.start+2*H;  /* 召喚替身，有兩人出價 */
    s.tasks.push(mk('t13',{status:'assigned',assignee:'u2',price:300,start:n+10*D,end:n+10*D+H,offers:[{id:'x1',user:'u2',price:300,at:n-H}]}));  /* 待開工（在標上之後才開工） */
    s.tasks.push(mk('t14',{status:'assigned',assignee:'u3',price:300,start:n+5*D,end:n+5*D+H,offers:[{id:'x2',user:'u3',price:300,at:n-H}]}));  /* 標上時已經開工 */
    s.tasks.push(mk('t15',{status:'pending',assignee:'u4',price:300,pendingAt:n-H,start:n+9*D,end:n+9*D+H,offers:[{id:'x3',user:'u4',price:300,at:n-2*H}]}));  /* 待替身確認 */`);
  await ff(7 * 1440 + 60); await go('#browse');
  const s2 = await st(), tk = id => s2.tasks.find(t => t.id === id), t8 = tk('t8');
  ok(t8.defaulted && ['t1', 't13', 't15'].every(id => tk(id).status === 'cancelled' && tk(id).cancelKind === 'debt' && tk(id).cancelAt === t8.defaultedAt), '2 標上賴帳時，召喚替身、待替身確認、待開工的案件都自動取消');
  ok(tk('t14').status !== 'cancelled' && tk('t4').status !== 'cancelled' && tk('t8').status !== 'cancelled', '2 已經開工的案件不取消（照常驗收、付款）');
  ok((await notes('u2', 't1')).includes('本體被標上「賴帳」，案件已自動取消') && (await notes('u3', 't1')).includes('本體被標上「賴帳」，案件已自動取消') && (await notes('u2', 't13')).includes('本體被標上「賴帳」，案件已自動取消') && (await notes('u4', 't15')).includes('本體被標上「賴帳」，案件已自動取消'), '2 出價的人、替身都收到通知');
  ok(!(await notes('u3', 't14')).some(x => x.includes('賴帳')), '2 已經開工的案件，替身沒有收到賴帳的通知');
  ok((await notes('u1')).includes('7 天內沒有付款或回報打掃未完成，你已被標上「賴帳」：還沒開工的案件都已取消，也不能發案，付款並由替身確認收款後就會拿掉'), '2 本體收到的通知寫還沒開工的案件都已取消');
  ok(!(await js(() => JSON.parse(localStorage.getItem('swaptime-proto-v1')).tasks.some(t => t.poster === 'u1' && t.status === 'open'))) && !(await js(() => !!document.querySelector('#blist .debtchip'))), '2 案件大廳沒有這位本體的案件');
  await go('#task-t1');
  ok((await txt('main')).includes('你被標上「賴帳」，還沒開工的案件都已自動取消。'), '2 本體看到的取消原因');
  await act('pick', { id: 'u2' }); await go('#task-t13');
  ok((await txt('main')).includes('本體被標上「賴帳」，案件已自動取消。'), '2 替身看到的取消原因');
  await go('#cancelled');
  ok(await js(() => Array.from(document.querySelectorAll('.card.task')).some(c => c.innerText.includes('已取消・本體被標上賴帳'))), '2 替身的已取消卡片：「已取消・本體被標上賴帳」');
  // 讓本體被標上的那件（t4：陳怡君是替身）：替身看得到
  await go('#task-t4');
  ok(await js(() => Array.from(document.querySelectorAll('.card.mini')).some(c => c.innerText.startsWith('本體') && !!c.querySelector('.debtchip'))) && (await txt('.card.next')).includes('已被標上「賴帳」'), '2 讓本體被標上的那件案件：替身看得到本體賴帳');
  // 已經開工的案件（t14：林柏翰是替身）：看不出本體是賴帳者
  await act('pick', { id: 'u3' }); await go('#task-t14');
  ok(!(await txt('main')).includes('已被標上') && !(await txt('main')).includes('目前被標上') && !(await js(() => !!document.querySelector('.debtchip, .debtnote'))), '2 已經開工的案件：替身看不到本體被標上「賴帳」（卡片上只有賴帳規則的說明）');
  await go('#mine');
  ok(!(await txt('main')).includes('賴帳'), '2 已經開工的案件：替身的我的案件也看不到「賴帳」');
  // 本體自己：還是看得到
  await act('pick', { id: 'u1' }); await go('#task-t14');
  ok((await txt('.debtnote')).includes('你目前被標上「賴帳」'), '2 本體自己的案件詳情仍有提示');
  await go('#me');
  ok(await js(() => /還沒開工的案件都會自動取消/.test(document.querySelector('.rules').textContent)), '2 使用規則寫還沒開工的案件會自動取消');

  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
