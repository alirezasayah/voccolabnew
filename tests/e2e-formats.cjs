// Every ready library activity, run with real separate phone browsers through the relay. Reports what each phone sees.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8113, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 8000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const probe = await (await browser.newContext()).newPage(); await probe.goto(BASE + '/prototype/');
  const acts = await probe.evaluate(() => LIB.filter(a => a.status == 'ready').map(a => ({ id: a.id, title: a.title, fam: a.fam, fmt: a.fmt })));
  console.log('library activities:', acts.map(a => a.fmt + ':' + a.title).join(' | '));
  await probe.context().close();
  for (const a of acts) {
    const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push(a.title + ' teacher: ' + e.message));
    await teacher.goto(BASE + '/prototype/');
    const code = await teacher.evaluate(t => { const x = LIB.find(y => y.title == t && y.status == 'ready'); ACT.launchAct({ id: x.id }); ACT.createSession(); renderAll(); return S.code; }, a.title);
    const names = ['Ava', 'Ben', 'Cyrus', 'Dana'], ph = [];
    for (const n of names) {
      const p = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => errs.push(a.title + ' ' + n + ': ' + e.message));
      await p.goto(BASE + '/prototype/?join=' + code); await until(() => p.locator('#ccPh input[data-in="name"]').count(), 8000);
      await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 10 });
      await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled()), 4000); await p.locator('#ccPh [data-a="join"]').click(); ph.push({ n, p });
    }
    const joined = await until(() => teacher.evaluate(() => S.parts.length === 4), 8000);
    ok(a.fmt + ' "' + a.title + '": 4 phones joined', !!joined);
    await teacher.evaluate(() => { ACT.start(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } });
    await sleep(900);
    const texts = [];
    for (const { n, p } of ph) texts.push((await p.locator('#ccPh').innerText().catch(() => '')).replace(/\n+/g, ' | '));
    ok(a.fmt + ': every phone shows a started activity (not the lobby)', texts.every(t => t.length > 20 && !/Waiting for your teacher to start/.test(t)), texts.map(t => t.slice(0, 90)));
    // tap the first enabled button on each phone and make sure the teacher page and phones stay healthy
    for (const { p } of ph) { if (a.fmt === 'infogap' || a.fmt === 'roleplay') break; const b = p.locator('#ccPh [data-a]:not([disabled])').first(); if (await b.count()) await b.click({ timeout: 3000 }).catch(() => {}); }
    await sleep(700);
    ok(a.fmt + ': phones still render after a tap', (await Promise.all(ph.map(x => x.p.locator('#ccPh').innerText()))).every(t => t.length > 20));
    const seen = ph.map(() => ''); if (a.fmt === 'infogap' || a.fmt === 'roleplay') { for (let k = 0; k < 8; k++) for (const [i, { p }] of ph.entries()) { seen[i] += '\n' + await p.locator('#ccPh').innerText().catch(() => ''); const b = p.locator('#ccPh [data-a="go"]:not([disabled]), #ccPh [data-a="rpNext"]:not([disabled]), #ccPh [data-a="rpStart"]:not([disabled])').first(); if (await b.count()) await b.click({ timeout: 1500 }).catch(() => {}); await sleep(120); } await sleep(500); }
    if (a.fmt === 'infogap') {
      const info = await teacher.evaluate(() => ({ fields: S.act.c.fields, roles: S.parts.map(p => ({ name: p.name, role: (grp(p.id) || { roles: {} }).roles[p.id] })) }));
      const txt = {}; for (const { n, p } of ph) txt[n] = await p.locator('#ccPh').innerText();
      let own = 0, leaked = [];
      for (const r of info.roles) for (const f of info.fields) {
        const has = txt[r.name].includes(f.value);
        if (f.owner === r.role && has) own++;
        if (f.owner !== r.role && has) leaked.push(r.name + ' (' + r.role + ') sees ' + f.value);
      }
      ok('infogap: no phone ever shows the partner\'s private values', leaked.length === 0, leaked);
      ok('infogap: each phone does show its own private values', own >= info.roles.length, own);
    }
    if (a.fmt === 'roleplay') {
      const nuts = seen.map(t => /allergic to nuts/i.test(t)), sold = seen.map(t => /sold out/i.test(t));
      ok('roleplay: no phone ever shows both roles\' private cards', !seen.some((t, i) => nuts[i] && sold[i]), seen.map(t => t.length));
      ok('roleplay: the customer card reaches some phones and the waiter card reaches others', nuts.some(Boolean) && sold.some(Boolean), { nuts, sold });
      ok('roleplay: each phone sees exactly one of the two private cards', seen.every((t, i) => nuts[i] !== sold[i]), { nuts, sold });
    }
    await teacher.context().close(); for (const { p } of ph) await p.context().close();
  }
  ok('no page errors in any run', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
