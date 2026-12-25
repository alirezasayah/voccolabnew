// Shared board with real phones: typing + send + Enter, items arrive on the teacher board, phones see each other's items.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8114, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 6000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push('t: ' + e.message));
  await teacher.goto(BASE + '/prototype/');
  const code = await teacher.evaluate(() => { const x = LIB.find(y => y.fmt == 'board' && y.status == 'ready'); ACT.launchAct({ id: x.id }); ACT.createSession(); renderAll(); return S.code; });
  const ph = [];
  for (const n of ['Ava', 'Ben']) {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message));
    await p.goto(BASE + '/prototype/?join=' + code); await until(() => p.locator('#ccPh input[data-in="name"]').count());
    await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 10 });
    await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled())); await p.locator('#ccPh [data-a="join"]').click(); ph.push({ n, p });
  }
  await until(() => teacher.evaluate(() => S.parts.length === 2));
  await teacher.evaluate(() => { ACT.start(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } }); await sleep(800);
  const [A, B] = ph;
  const items = () => teacher.evaluate(() => S.bd.items.filter(i => !i.root).map(i => i.t));
  // Ava: type + tap send; Ben: type + Enter
  await A.p.locator('#ccPh input[data-in]').first().click(); await A.p.keyboard.type('morning coffee', { delay: 12 });
  await sleep(300); await A.p.locator('#ccPh [data-a="bsend"]').click();
  ok('B1 Ava\'s idea (typed on her phone, sent with the button) is on the teacher board', await until(async () => (await items()).includes('morning coffee')), await items());
  await B.p.locator('#ccPh input[data-in]').first().click(); await B.p.keyboard.type('weekend plans', { delay: 12 }); await B.p.keyboard.press('Enter');
  ok('B2 Ben\'s idea (sent with Enter) is on the teacher board', await until(async () => (await items()).includes('weekend plans')), await items());
  ok('B3 the input is cleared after sending (no stale text)', await until(async () => (await A.p.locator('#ccPh input[data-in]').first().inputValue()) === ''), await A.p.locator('#ccPh input[data-in]').first().inputValue());
  ok('B4 Ben\'s phone shows Ava\'s idea (shared workspace)', await until(async () => /morning coffee/.test(await B.p.locator('#ccPh').innerText())), await B.p.locator('#ccPh').innerText());
  // a flood of typing must not lose characters
  await A.p.locator('#ccPh input[data-in]').first().click(); await A.p.keyboard.type('the quick brown fox jumps', { delay: 0 });
  ok('B5 fast typing is not truncated', await until(async () => (await A.p.locator('#ccPh input[data-in]').first().inputValue()) === 'the quick brown fox jumps', 4000), await A.p.locator('#ccPh input[data-in]').first().inputValue());
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
