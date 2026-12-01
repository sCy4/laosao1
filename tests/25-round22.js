const { chromium } = require('playwright');
const path = require('path');
const B = 'file://' + path.resolve(__dirname, '..', 'index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 第二十二版（2026-11）：驗收與付款卡兩個按鈕（確認打掃完成：去付款／打掃未完成：拒絕付款），按了從下面滑出付款或寫原因的視窗；本體要等開工時間結束 24 小時後才能拒絕付款；賴帳移到卡片底部；搜尋列矮一點；通知拿掉「案件」小標籤；過去的案件上面有分隔線；待你處理、全部案件字小一點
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
  const task = id => st().then(s => s.tasks.find(t => t.id === id));
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const noScroll = () => js(() => document.documentElement.scrollWidth <= innerWidth);

  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    // 1. 驗收與付款卡（t4：王小明是本體、陳怡君是替身；替身在結束前就按了打掃完成）
    await fresh('u1'); await go('#task-t4');
    const c = await js(() => { const c = document.querySelector('.card.next'), y = c.querySelector('[data-act="confirmDone"]'), n = c.querySelector('[data-act="openNotDone"]'), ph = c.querySelector('.photos');
      return { h: c.querySelector('h2').textContent, y: y && y.textContent, yFilled: y && !y.classList.contains('ghost'), n: n && n.textContent, nOut: n && n.classList.contains('out') && getComputedStyle(n).borderTopStyle === 'solid',
        order: !!(ph && y && n) && ph.getBoundingClientRect().bottom <= y.getBoundingClientRect().top && y.getBoundingClientRect().bottom <= n.getBoundingClientRect().top,
        nDis: n && n.disabled, text: c.innerText }; });
    ok(c.h === '驗收與付款' && c.y === '確認打掃完成：去付款' && c.yFilled && c.n === '打掃未完成：拒絕付款' && c.nOut && c.order, w + 'px 1 驗收與付款卡：打掃證明，下面兩個按鈕「確認打掃完成：去付款」（實心）、「打掃未完成：拒絕付款」（外框） ' + JSON.stringify(c).slice(0, 200));
    ok(c.nDis && /開工時間結束 24 小時後，也就是 \d+月\d+日（[日一二三四五六]）\d\d:\d\d 之後，才能按「打掃未完成：拒絕付款」。/.test(c.text), w + 'px 1 替身提早按了打掃完成：「打掃未完成：拒絕付款」要等開工時間結束 24 小時後，寫明時間');
    await act('openNotDone', { id: 't4' });
    ok(!(await js(() => !!document.querySelector('.sheet form[data-form="notdone"]'))), w + 'px 1 時間還沒到，硬按也打不開');
    ok((await txt('.card.next')).includes('沒有付款或回報打掃未完成，你會被標上「賴帳」'), w + 'px 1 卡片仍寫賴帳期限');
    // 按「確認打掃完成：去付款」→ 下方彈窗付款，卡片上的打掃證明還在
    await p.click('.card.next [data-act="confirmDone"]'); await W(300);
    const sh = await js(() => { const s = document.querySelector('.sheet'); return { h: s.querySelector('h2').textContent, t: s.innerText, ways: s.querySelectorAll('.pway').length, photos: document.querySelectorAll('.card.next .photos img').length }; });
    ok(sh.h === '付款給替身' && /金額\s*NT\$\s*300/.test(sh.t) && sh.ways === 2 && sh.t.includes('選一種付款方式') && sh.t.includes('我已付款'), w + 'px 1 下方彈窗：付款給替身、金額、兩種付款方式、我已付款');
    ok(sh.photos === 2 && (await task('t4')).status === 'done', w + 'px 1 打開付款視窗時卡片上的打掃證明還在，案件狀態還沒變');
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r22-paysheet-' + w + '.png') });
    // 選 LINE Pay，放大收款碼再關掉，回到付款視窗、仍是 LINE Pay
    await p.click('.sheet label[for="pm-linepay"]'); await W();
    await p.click('.sheet img.qr'); await W();
    ok(await js(() => !!document.querySelector('.sheet .big-photo')), w + 'px 1 點收款碼可以放大');
    await act('close');
    ok(await js(() => { const s = document.querySelector('.sheet'); return !!s && s.querySelector('h2').textContent === '付款給替身' && document.querySelector('#pm-linepay').checked; }), w + 'px 1 關掉放大的收款碼，回到付款視窗，選的還在');
    // 銀行轉帳要填末五碼
    await p.click('.sheet label[for="pm-bank"]'); await W(); await p.click('.sheet form[data-form="pay"] button[type="submit"]'); await W();
    ok((await js(() => (document.querySelector('.sheet .ferr') || {}).textContent)) === '請輸入 5 位數字', w + 'px 1 選銀行轉帳沒填末五碼 → 欄位下提示');
    await p.fill('#l5', '54321'); await p.click('.sheet form[data-form="pay"] button[type="submit"]'); await W();
    const t4 = await task('t4');
    ok(t4.status === 'paid' && t4.payment.last5 === '54321' && t4.confirmedAt && !(await js(() => !!document.querySelector('.sheet'))), w + 'px 1 按「我已付款」：視窗關掉，案件變成待確認收款');
    ok((await notes('u2')).includes('本體確認打掃完成並付款 NT$ 300，收到後請按「我已收款」') && !(await notes('u2')).some(x => x.includes('接下來會付款')), w + 'px 1 替身收到一則「確認打掃完成並付款」（不再另外通知確認打掃完成）');
    ok((await txt('.card.next h2')) === '待替身確認收款' && (await js(() => document.querySelectorAll('.card.next .photos img').length)) === 2, w + 'px 1 付款後的卡片也看得到打掃證明');
    await act('pick', { id: 'u2' }); await go('#task-t4');
    ok((await js(() => document.querySelectorAll('.card.next .photos img').length)) === 2 && (await txt('.card.next')).includes('帳號末五碼'), w + 'px 1 替身的確認收款卡也看得到打掃證明');

    // 2. 結束時間 24 小時後才能「打掃未完成：拒絕付款」，按了是寫原因的視窗
    await fresh('u1'); await ff(23 * 60); await go('#task-t4');
    ok(await js(() => { const n = document.querySelector('.card.next [data-act="openNotDone"]'); return !!n && !n.disabled && !document.querySelector('.card.next').innerText.includes('才能按「打掃未完成'); }), w + 'px 2 結束 24 小時後可以按，說明句不見了');
    await p.click('.card.next [data-act="openNotDone"]'); await W();
    ok((await txt('.sheet h2')) === '打掃未完成' && (await js(() => !!document.querySelector('.sheet #nd-text') && !!document.querySelector('.sheet #nd-f'))), w + 'px 2 下方彈窗寫原因、附照片');
    await p.fill('#nd-text', '地板沒拖'); await p.setInputFiles('#nd-f', { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await W(500);
    await p.click('form[data-form="notdone"] button[type="submit"]'); await W();
    ok((await task('t4')).cancelKind === 'notdone', w + 'px 2 送出後案件取消，本體不用付款');
    // t8：替身在結束時間後才按打掃完成，已經可以拒絕付款；待辦橫條不再有「請付款」這一步
    await fresh('u1'); await go('#task-t8');
    ok(await js(() => { const n = document.querySelector('.card.next [data-act="openNotDone"]'); return !!n && !n.disabled; }), w + 'px 2 已過結束 24 小時的案件可以直接按');
    await go('#mine');
    ok(await js(() => { const c = document.querySelector('[data-act="open"][data-id="t8"]').closest('.card.task').querySelector('.tc-bar .grow').cloneNode(true); c.querySelectorAll('.vh').forEach(v => v.remove()); return /^請驗收並付款（還剩 \d+ (小時|天)）$/.test(c.textContent.trim()); }), w + 'px 2 待辦橫條是「請驗收並付款（還剩…）」');

    // 3. 賴帳：放在卡片底部一條，寫明是這位本體，不和地點、限男限女排在一起
    await go('#browse');
    const d = await js(() => { const c = document.querySelector('[data-act="open"][data-id="t7"]').closest('.card.task'), s = c.querySelector('.tc-debt'), row = c.querySelector('.tc-row');
      return { s: s && s.innerText.replace(/\s+/g, ' '), chip: !!(s && s.querySelector('.debtchip')), inMain: !!c.querySelector('.tc-main .debtchip'), below: !!s && s.getBoundingClientRect().top >= row.getBoundingClientRect().bottom,
        line: s && getComputedStyle(s).borderTopStyle, fit: !!s && s.scrollWidth <= s.clientWidth + 1, others: Array.from(document.querySelectorAll('.card.task')).filter(x => x.querySelector('.tc-debt')).length }; });
    ok(d.s === '賴帳 這位本體有案件超過 7 天沒付款' && d.chip && !d.inMain && d.below && d.line === 'solid' && d.fit && d.others === 1, w + 'px 3 案件大廳：賴帳在卡片底部一條（細線隔開、一行放得下），不在地點那一排 ' + JSON.stringify(d));
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r22-browse-' + w + '.png') });
    // 4. 搜尋列矮一點（56 → 48）
    const tb = await js(() => { const t = document.querySelector('.toolbar'), r = t.getBoundingClientRect(), f = t.querySelector('[data-act="openFilter"]').getBoundingClientRect(); return { h: r.height, rad: getComputedStyle(t).borderTopLeftRadius, inside: f.top >= r.top && f.bottom <= r.bottom, card: document.querySelector('.card.task').getBoundingClientRect().top }; });
    ok(tb.h === 48 && tb.rad === '24px' && tb.inside, w + 'px 4 搜尋列高 48、全圓角，篩選圖示在裡面 ' + JSON.stringify(tb));
    ok(tb.card < 185, w + 'px 4 第一張卡片往上移（' + tb.card + 'px）');
    await act('pick', { id: 'u4' }); await go('#browse');
    ok(!(await js(() => !!document.querySelector('[data-act="open"][data-id="t7"]').closest('.card.task').querySelector('.tc-debt'))), w + 'px 3 本體自己的卡片不顯示（詳情頁和「我的」有提示）');
    await go('#task-t7');
    ok((await txt('.debtnote')).includes('你目前被標上「賴帳」'), w + 'px 3 本體自己的詳情頁仍有提示');

    // 5. 通知第二行不再有「案件」小標籤
    await fresh('u1'); await go('#browse'); await act('openNotes'); await W(200);
    const n = await js(() => Array.from(document.querySelectorAll('.note')).map(x => ({ c: (x.querySelector('.note-case') || {}).textContent, l: !!x.querySelector('.note-case-l') })));
    ok(n.length > 0 && n.every(x => /^\S+・\d+月\d+日（[日一二三四五六]）\d\d:\d\d 至 \d\d:\d\d$/.test(x.c) && !x.l), w + 'px 5 通知第二行只寫地點、日期和時間，沒有「案件」小標籤 → ' + JSON.stringify(n[0]));
    await act('close');

    // 6. 我的案件：過去的案件上面有分隔線；待你處理、全部案件字小一點
    await go('#mine');
    const m = await js(() => { const past = document.querySelector('main > .card.linkrow[data-act="past"]'), hr = past && past.previousElementSibling, cards = Array.from(document.querySelectorAll('main .card.task')), last = cards[cards.length - 1];
      return { hr: !!hr && hr.matches('hr.past-sep'), line: hr && getComputedStyle(hr).borderTopStyle, gapA: hr && last && hr.getBoundingClientRect().top - last.getBoundingClientRect().bottom, gapB: hr && past.getBoundingClientRect().top - hr.getBoundingClientRect().bottom,
        h: Array.from(document.querySelectorAll('h2.grp-h')).map(h => [h.textContent.replace(/（.*/, ''), getComputedStyle(h).fontSize]) }; });
    ok(m.hr && m.line === 'solid' && m.gapA >= 16 && m.gapB >= 12, w + 'px 6 過去的案件上面有一條分隔線，和案件分開 ' + JSON.stringify(m));
    ok(m.h.length === 2 && m.h.every(x => x[1] === '18px') && m.h[0][0] === '待你處理' && m.h[1][0] === '全部案件', w + 'px 6 待你處理、全部案件 18px（原本 22px）');
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await W(200);
    await p.screenshot({ path: path.resolve(__dirname, 'out', 'r22-mine-' + w + '.png') });
    ok(await noScroll(), w + 'px 沒有左右捲動');
  }
  // 使用規則寫到新的規則
  await fresh('u1'); await go('#me');
  ok(await js(() => /結束 24 小時後/.test(document.querySelector('.rules').textContent) && document.querySelector('.rules').textContent.includes('打掃未完成：拒絕付款')), '使用規則寫「打掃未完成：拒絕付款」要等開工時間結束 24 小時後');
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
