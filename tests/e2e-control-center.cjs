// Control Center sequence (2 activities) with real phones: phones must stay connected when the next activity starts.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8116, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 6000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push('t: ' + e.message));
  await teacher.goto(BASE + '/prototype/');
  const code = await teacher.evaluate(() => { ACT.plNew(); const q = LIB.find(y => y.fam == 'ac' && y.status == 'ready'), b = LIB.find(y => y.fmt == 'board' && y.status == 'ready'); ACT.plAdd({ id: q.id }); ACT.plAdd({ id: b.id }); ACT.plCreate(); renderAll(); return S.code; });
  ok('C1 control-center session has a code and 2 activities', /^\d{6}$/.test(code) && await teacher.evaluate(() => PL.items.length === 2), code);
  const ph = [];
  for (const n of ['Ava', 'Ben']) {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message));
    await p.goto(BASE + '/prototype/?join=' + code); await until(() => p.locator('#ccPh input[data-in="name"]').count());
    await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 8 });
    await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled())); await p.locator('#ccPh [data-a="join"]').click(); ph.push({ n, p });
  }
  ok('C2 both phones joined the sequence lobby', await until(() => teacher.evaluate(() => S.parts.length === 2)));
  await teacher.evaluate(() => { ACT.plStart(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } }); await sleep(800);
  ok('C3 phones show activity 1 (quiz)', (await Promise.all(ph.map(x => x.p.locator('#ccPh [data-a="pick"]').count()))).every(n => n > 0));
  // move on to activity 2
  await teacher.evaluate(() => { const nx = PL.items.find(i => i.status == 'pending'); startItem(nx.id, false); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } }); await sleep(1200);
  const bd = await Promise.all(ph.map(x => x.p.locator('#ccPh input[data-in]').count()));
  ok('C4 phones stayed connected and now show activity 2 (board) without re-joining', bd.every(n => n > 0), await ph[0].p.locator('body').innerText());
  ok('C5 same participants, no duplicates', await teacher.evaluate(() => S.parts.length === 2 && PL.parts.length === 2));
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
