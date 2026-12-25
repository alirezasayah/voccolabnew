// Optional teacher key (CC_TEACHER_KEY): a class cannot be opened without it; phones never need it.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8118, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 6000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(120); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_TEACHER_KEY: 'open-sesame' }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch();
  const open = async (answers) => { const t = await (await browser.newContext()).newPage(); let n = 0; t.on('dialog', d => d.accept(answers[Math.min(n++, answers.length - 1)])); await t.goto(BASE + '/prototype/'); const code = await t.evaluate(() => { const x = LIB.find(y => y.fam == 'ac' && y.status == 'ready'); ACT.launchAct({ id: x.id }); ACT.createSession(); renderAll(); return S.code; }); return { t, code, prompts: () => n }; };
  const bad = await open(['nope']);
  ok('K1 wrong teacher key: class is not opened and the teacher sees why', await until(async () => /Phones cannot connect: teacher key not accepted/.test(await bad.t.locator('#ccLive').innerText()), 8000), await bad.t.locator('#ccLive').innerText().catch(() => 'no banner'));
  const good = await open(['open-sesame']);
  ok('K2 correct teacher key opens the class', await until(async () => /code \d{6}/.test(await good.t.locator('#ccLive').innerText()) && !/cannot connect/.test(await good.t.locator('#ccLive').innerText()), 6000));
  const p = await (await browser.newContext({ isMobile: true })).newPage(); await p.goto(BASE + '/prototype/?join=' + good.code);
  ok('K3 phones need no key', await until(async () => (await p.locator('#ccPh input[data-in="name"]').count()) > 0, 8000));
  const direct = await good.t.evaluate(async () => (await fetch('/relay/sse?ch=123456&role=host&id=zzzzzzzzzz&token=abcdefabcdefabcdefabcdef')).status);
  ok('K4 direct host registration without the key is refused (401)', direct === 401, direct);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
