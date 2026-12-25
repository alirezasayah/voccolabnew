// Match & Build formats through real phones: smoke test (content reaches phones, taps are accepted, nothing throws).
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8117, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 6000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
const T = (a, b) => ({ a: { t: a, img: '' }, b: { t: b, img: '' } });
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  for (const fmt of ['mpairs', 'domino', 'sbuild', 'sortit', 'memory']) {
    const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push(fmt + ' t: ' + e.message));
    await teacher.goto(BASE + '/prototype/');
    const code = await teacher.evaluate(([fmt]) => {
      const a = newAct('mb', fmt); a.title = 'MB ' + fmt; a.instr = 'Do the task'; a.status = 'ready';
      const mk = (x, y) => ({ id: uid('p'), a: { t: x, img: '' }, b: { t: y, img: '' } });
      if (fmt == 'mpairs' || fmt == 'memory') a.c.pairs = [mk('cat', 'gato'), mk('dog', 'perro'), mk('bird', 'pajaro')];
      if (fmt == 'domino') a.c.cards = [mk('one', 'uno'), mk('two', 'dos'), mk('three', 'tres')];
      if (fmt == 'sbuild') a.c.items = [{ id: uid('s'), text: 'I like green apples', chunks: 'I|like|green|apples', custom: false }];
      if (fmt == 'sortit') a.c.cats = [{ id: uid('c'), name: 'Fruit', items: [{ id: uid('i'), t: 'apple', img: '' }, { id: uid('i'), t: 'pear', img: '' }] }, { id: uid('c'), name: 'Animals', items: [{ id: uid('i'), t: 'horse', img: '' }, { id: uid('i'), t: 'frog', img: '' }] }];
      LIB.push(a); ACT.launchAct({ id: a.id }); ACT.createSession(); renderAll(); return S.code;
    }, [fmt]);
    const ph = [];
    for (const n of ['Ava', 'Ben']) {
      const p = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => errs.push(fmt + ' ' + n + ': ' + e.message));
      await p.goto(BASE + '/prototype/?join=' + code); await until(() => p.locator('#ccPh input[data-in="name"]').count());
      await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 8 });
      await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled())); await p.locator('#ccPh [data-a="join"]').click(); ph.push(p);
    }
    await until(() => teacher.evaluate(() => S.parts.length === 2));
    await teacher.evaluate(() => { ACT.start(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } }); await sleep(900);
    const txt = await Promise.all(ph.map(p => p.locator('#ccPh').innerText()));
    const want = { mpairs: /cat|gato/, domino: /one|uno/, sbuild: /green|apples/, sortit: /apple|Fruit/, memory: /./ }[fmt];
    ok(fmt + ': content reaches both phones', txt.every(t => want.test(t) && !/Waiting for your teacher to start/.test(t)), txt.map(t => t.slice(0, 120)));
    for (const p of ph) { for (const sel of ['[data-a="mbTile"]', '[data-a="mbW"]', '[data-a="mbC"]', '[data-a="mbI"]', '[data-a="mbF"]']) { const b = p.locator('#ccPh ' + sel + ':not([disabled])').first(); if (await b.count()) { await b.click({ timeout: 2000 }).catch(() => {}); break; } } }
    await sleep(600);
    ok(fmt + ': phones still render after taps', (await Promise.all(ph.map(p => p.locator('#ccPh').innerText()))).every(t => t.length > 15));
    await teacher.context().close(); for (const p of ph) await p.context().close();
  }
  ok('no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
