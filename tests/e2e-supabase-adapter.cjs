// Tests OUR Supabase Realtime adapter + encryption with a FAKE supabase-js client (BroadcastChannel-based, same API surface we use:
// createClient().channel(name,{config}).on('broadcast',{event},cb).subscribe(cb) / .send({type,event,payload}) / removeChannel).
// It does NOT talk to Supabase. Real Supabase behaviour (limits, REST fallback, latency) is untested.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8119, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 8000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
const FAKE = () => {
  window.__wire = [];
  window.supabase = { createClient: () => ({ channel(name) {
    const bc = new BroadcastChannel('fake-' + name), handlers = []; let subCb;
    bc.onmessage = e => { window.__wire.push(JSON.stringify(e.data)); handlers.forEach(h => h({ payload: e.data })); };
    return { on(_t, _f, cb) { handlers.push(cb); return this; }, subscribe(cb) { subCb = cb; setTimeout(() => cb('SUBSCRIBED'), 20); return this; }, send(m) { bc.postMessage(m.payload); return Promise.resolve('ok'); }, _bc: bc };
  }, removeChannel(c) { try { c._bc.close(); } catch (_) {} } }) };
};
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_TRANSPORT: 'supabase', CC_SUPABASE_URL: 'https://example.invalid', CC_SUPABASE_ANON_KEY: 'anon' }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [], ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(FAKE);
  const teacher = await ctx.newPage(); teacher.on('pageerror', e => errs.push('t: ' + e.message)); await teacher.goto(BASE + '/prototype/');
  ok('S0 config selects the supabase transport', await teacher.evaluate(() => CC_CONFIG.transport === 'supabase'));
  const code = await teacher.evaluate(() => { const x = LIB.find(y => y.fam == 'ac' && y.status == 'ready'); ACT.launchAct({ id: x.id }); ACT.createSession(); renderAll(); return S.code; });
  const ph = [];
  for (const n of ['Ava', 'Ben']) { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); await p.goto(BASE + '/prototype/?join=' + code); ph.push({ n, p }); }
  for (const { n, p } of ph) ok('S1 ' + n + ' gets the join screen via the adapter (encrypted handshake)', await until(() => p.locator('#ccPh input[data-in="name"]').count()), await p.locator('body').innerText());
  for (const { n, p } of ph) { await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 8 }); await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled())); await p.locator('#ccPh [data-a="join"]').click(); }
  ok('S2 both joined', await until(() => teacher.evaluate(() => S.parts.length === 2)));
  await teacher.evaluate(() => { ACT.start(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } }); await sleep(800);
  const q = await teacher.evaluate(() => { const qq = S.act.c.qs[S.qi]; return { correct: qq.correct[0] }; });
  await ph[0].p.locator('#ccPh [data-a="pick"][data-v="' + q.correct + '"]').click(); await until(async () => !(await ph[0].p.locator('#ccPh [data-a="submit"]').isDisabled())); await ph[0].p.locator('#ccPh [data-a="submit"]').click();
  ok('S3 correct answer graded on the teacher side', await until(() => teacher.evaluate(() => { const qq = S.act.c.qs[S.qi], pid = S.parts.find(p => p.name === 'Ava').id, r = (S.subs[qq.id] || {})[pid]; return !!r && r.ok === true; })));
  const wire = await teacher.evaluate(() => window.__wire.join('\n'));
  ok('S4 nothing readable crosses the wire (names, html, answers encrypted)', !/data-a=|"inner"|Ava|Ben/.test(wire.replace(/"rid":"[^"]*"/g, '')) && /"ct":/.test(wire), wire.slice(0, 160));
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
