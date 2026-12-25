// Reload / reconnect, class-size cap, wrong code, host re-open guard.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8115, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 6000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_MAX_LEARNERS: '2' }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push('t: ' + e.message));
  await teacher.goto(BASE + '/prototype/');
  ok('R0 class-size cap comes from server config', await teacher.evaluate(() => CC_CONFIG.maxLearners === 2));
  const code = await teacher.evaluate(() => { const x = LIB.find(y => y.fam == 'ac' && y.status == 'ready'); ACT.launchAct({ id: x.id }); ACT.createSession(); renderAll(); return S.code; });
  async function phone(n) { const p = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); await p.goto(BASE + '/prototype/?join=' + code); await until(() => p.locator('#ccPh input[data-in="name"]').count()); await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 8 }); await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled())); await p.locator('#ccPh [data-a="join"]').click(); return p; }
  const a = await phone('Ava'), b = await phone('Ben'), c = await phone('Cyrus');
  ok('R1 two learners joined', await until(() => teacher.evaluate(() => S.parts.length === 2)));
  ok('R2 third learner is refused by the class-size cap', await until(async () => /class is full/i.test(await c.locator('#ccPh').innerText()), 4000), await c.locator('#ccPh').innerText());
  ok('R2b the cap did not add a participant', await teacher.evaluate(() => S.parts.length === 2));
  const pidBefore = await teacher.evaluate(() => S.parts.find(p => p.name === 'Ava').id);
  await a.reload();
  ok('R3 after a reload Ava is back in the lobby as the same participant (no duplicate)', await until(async () => /You're in/.test(await a.locator('#ccPh').innerText()), 7000) && await teacher.evaluate(id => S.parts.length === 2 && S.parts.some(p => p.id === id), pidBefore), await a.locator('body').innerText());
  const w = await (await browser.newContext({ viewport: { width: 390, height: 780 } })).newPage(); await w.goto(BASE + '/prototype/?join=111111');
  ok('R4 a wrong code ends with a clear message', await until(async () => /could not find an open class|No class found|Waiting for your teacher/.test(await w.locator('body').innerText()), 15000), await w.locator('body').innerText());
  // a second teacher page cannot take over an open code
  const t2 = await (await browser.newContext()).newPage(); await t2.goto(BASE + '/prototype/');
  const r = await t2.evaluate(async code => { const res = await fetch('/relay/sse?ch=' + code + '&role=host&id=hostattacker1&token=0123456789abcdef0123456789'); const s = res.status; try { res.body.cancel() } catch (_) {} return s; }, code);
  ok('R5 someone else cannot register as host for an open code (409)', r === 409, r);
  const rs = await t2.evaluate(async code => (await fetch('/relay/send', { method: 'POST', body: JSON.stringify({ ch: code, role: 'host', id: 'hostattacker1', token: 'x'.repeat(24), msg: { k: 'f' } }) })).status, code);
  ok('R6 forged host messages are refused (403)', rs === 403, rs);
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
