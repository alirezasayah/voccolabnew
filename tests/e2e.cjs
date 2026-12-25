// End-to-end test: real server process, one teacher browser context, several separate phone contexts.
// Usage: NODE_PATH=/opt/npm-tools/node_modules node tests/e2e.cjs [directed|broadcast]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const MODE = process.argv[2] || 'directed', PORT = MODE === 'broadcast' ? 8112 : 8111, BASE = 'http://127.0.0.1:' + PORT;
let fails = 0; const log = [];
const ok = (n, c, x) => { if (!c) fails++; log.push((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); console.log(log[log.length - 1]); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 100) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(step); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, RELAY_MODE: MODE, CC_FORCE_CRYPTO: MODE === 'broadcast' ? '1' : '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', d => process.stderr.write(d));
  await until(async () => (await fetch(BASE + '/healthz')).ok);
  const browser = await chromium.launch();
  const errs = [];
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  teacher.on('pageerror', e => errs.push('teacher: ' + e.message));
  await teacher.goto(BASE + '/prototype/'); await teacher.waitForSelector('#main');
  ok('T0 config loaded from server (' + MODE + ')', await teacher.evaluate(() => !!window.CC_CONFIG && window.CC_CONFIG.transport === 'http'));
  // teacher starts a real session from the library (quiz)
  const code = await teacher.evaluate(() => {
    const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); renderAll(); return S.code;
  });
  ok('T1 session created with a 6-digit code', /^\d{6}$/.test(code), code);
  ok('T2 teacher banner shows join info', await until(async () => /Students open .*join.*code/.test(await teacher.locator('#ccLive').innerText()), 4000), 'no banner');
  // phones: three independent browser contexts
  const phones = [];
  const names = ['Ava', 'Ben', 'Cyrus'];
  for (const n of names) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => { window.__raw = []; const E = window.EventSource; window.EventSource = function (u) { const es = new E(u); es.addEventListener('message', e => window.__raw.push(e.data)); return es; }; });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message));
    await p.goto(BASE + '/prototype/?join=' + code);
    phones.push({ n, p });
  }
  for (const { n, p } of phones) {
    const f = await until(async () => await p.locator('#ccPh input[data-in="name"]').count(), 8000);
    ok('P1 ' + n + ' receives the join screen from the teacher', !!f, await p.locator('body').innerText());
    ok('P1b ' + n + ' code is pre-filled', (await p.locator('#ccPh input[data-in="code"]').inputValue().catch(() => '')) === code);
  }
  // typing + join
  for (const { n, p } of phones) {
    await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 15 });
    ok('P2 ' + n + ' typed name kept (no lost characters)', await until(async () => (await p.locator('#ccPh input[data-in="name"]').inputValue()) === n, 3000));
    await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled()), 4000);
    await p.locator('#ccPh [data-a="join"]').click();
  }
  ok('T3 teacher sees all three learners', await until(async () => (await teacher.evaluate(() => S.parts.map(x => x.name).join(','))) === 'Ava,Ben,Cyrus', 6000), await teacher.evaluate(() => S.parts.map(x => x.name)));
  for (const { n, p } of phones) ok('P3 ' + n + ' sees the lobby', await until(async () => /You're in/.test(await p.locator('#ccPh').innerText()), 5000), await p.locator('body').innerText());
  // start quiz
  await teacher.evaluate(() => { ACT.start(); renderAll(); });
  ok('T3b students are held on the instruction screen (teacher-guided)', await until(async () => /Your teacher is guiding the class/.test(await phones[0].p.locator('#ccPh').innerText()), 5000));
  await teacher.evaluate(() => { ACT.gotoStage({ v: 'active' }); renderAll(); });
  for (const { n, p } of phones) ok('P4 ' + n + ' gets question 1', await until(async () => (await p.locator('#ccPh [data-a="pick"]').count()) > 0 || (await p.locator('#ccPh [data-a="pickTF"]').count()) > 0 || (await p.locator('#ccPh input').count()) > 0, 6000), await p.locator('#ccPh').innerText());
  // answer: Ava correct, Ben wrong, Cyrus no answer
  const q = await teacher.evaluate(() => { const qq = S.act.c.qs[S.qi]; return { type: qq.type, correct: qq.correct, opts: (qq.opts || []).map(o => o.id), tf: qq.tf }; });
  ok('T4 first question is multiple choice (library quiz)', q.type === 'mc', q);
  const [A, B] = phones;
  // speed mode: the first correct answer closes the round, so Ben (wrong) answers first, then Ava (correct); Cyrus does not answer
  const wrong = q.opts.find(o => !q.correct.includes(o));
  await B.p.locator('#ccPh [data-a="pick"][data-v="' + wrong + '"]').click();
  await until(async () => !(await B.p.locator('#ccPh [data-a="submit"]').isDisabled()), 3000);
  await B.p.locator('#ccPh [data-a="submit"]').click();
  ok('T4b Ben\'s wrong answer is recorded as wrong and the round stays open', await until(async () => teacher.evaluate(() => { const qq = S.act.c.qs[S.qi], pid = S.parts.find(p => p.name === 'Ben').id, r = (S.subs[qq.id] || {})[pid]; return !!r && r.ok === false && S.qState === 'open'; }), 3000), await teacher.evaluate(() => JSON.stringify(S.subs)));
  await A.p.locator('#ccPh [data-a="pick"][data-v="' + q.correct[0] + '"]').click();
  await until(async () => !(await A.p.locator('#ccPh [data-a="submit"]').isDisabled()), 3000);
  await A.p.locator('#ccPh [data-a="submit"]').click();
  ok('T5 Ava\'s correct answer is graded correct on the teacher side and closes the speed round', await until(async () => teacher.evaluate(() => { const qq = S.act.c.qs[S.qi], pid = S.parts.find(p => p.name === 'Ava').id, r = (S.subs[qq.id] || {})[pid]; return !!r && r.ok === true && r.pts > 0 && S.qState !== 'open'; }), 4000), await teacher.evaluate(() => JSON.stringify(S.subs)));
  ok('T5b Cyrus (no answer) has no submission', await teacher.evaluate(() => { const qq = S.act.c.qs[S.qi], pid = S.parts.find(p => p.name === 'Cyrus').id; return !((S.subs[qq.id] || {})[pid]); }));
  ok('P5 Ava sees feedback on her own screen', await until(async () => /Correct|correct|✓/.test(await A.p.locator('#ccPh').innerText()), 5000), await A.p.locator('#ccPh').innerText());
  // stale click protection: click on a screen version the teacher already left must not act
  const before = await teacher.evaluate(() => JSON.stringify(S.parts.map(p => p.score)));
  // privacy: each phone only ever receives its own frames
  for (const { n, p } of phones) {
    const raw = await p.evaluate(() => window.__raw.join('\n'));
    for (const other of names.filter(x => x !== n)) {
      const frames = raw.split('\n');
      const leaked = frames.filter(f => f.includes('You are ' + other) || f.includes('"name":"' + other + '"'));
      if (MODE === 'directed') ok('S1 ' + n + ' never received ' + other + "'s private frames (server-directed)", !frames.some(f => /You are /.test(f) && f.includes('You are ' + other)), leaked.length);
      else ok('S1 ' + n + ' sees only ciphertext for ' + other + ' (broadcast + encryption)', !raw.includes('You are ' + other) && /"ct":/.test(raw), raw.slice(0, 120));
    }
  }
  if (MODE === 'broadcast') { const rawA = await A.p.evaluate(() => window.__raw.join('\n')); ok('S2 broadcast frames are encrypted (no plain html in transit)', !/data-a=/.test(rawA) && /"iv":/.test(rawA)); }
  // end: teacher closes -> phones get end/or final screen; new session -> old phones told
  await teacher.evaluate(() => { ACT.exitSession(); renderAll(); });
  for (const { n, p } of phones) ok('P6 ' + n + ' is told the session ended', await until(async () => /ended|Enter a new code|Join a/.test(await p.locator('body').innerText()), 5000), await p.locator('body').innerText());
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill();
  console.log('\nFAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
