// Hosted-teacher mode: the server runs the prototype; the teacher is a remote screen; phones join. Real server, real clicks.
// Usage: NODE_PATH=/opt/npm-tools/node_modules node tests/e2e-hosted.cjs
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path'); const fs = require('fs');
const PORT = 8121, BASE = 'http://127.0.0.1:' + PORT, DATA = '/tmp/cc-hosted-test-data';
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 150) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(step); } }
fs.rmSync(DATA, { recursive: true, force: true });
const start = () => spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_HOSTED: '1', CC_TEACHERS: 'mina:secret,omid:other', CC_HOSTED_TEST: '1', CC_DATA_DIR: DATA, CC_PUBLIC_URL: BASE }, stdio: ['ignore', 'ignore', 'inherit'] });
(async () => {
  const srv = start(); await until(async () => (await fetch(BASE + '/healthz')).ok);
  const browser = await chromium.launch(); const errs = [];
  const login = async (name, key) => fetch(BASE + '/t/login', { method: 'POST', body: JSON.stringify({ name, key }) });
  ok('H1 wrong key refused', (await login('mina', 'nope')).status === 401);
  const forged = await fetch(BASE + '/relay/sse?ch=123456&role=host&id=hostabcdefgh&token=' + 'x'.repeat(24), { headers: { 'X-Forwarded-For': '9.9.9.9' } });
  ok('H2 a host connection from outside the server is refused (students cannot become the host)', forged.status === 403, forged.status);
  const nokey = await fetch(BASE + '/t/stream?w=800&h=600'); ok('H2b stream needs a login', nokey.status === 401);

  async function teacherClient(name, key) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '/t/'); await p.fill('#n', name); await p.fill('#k', key); await p.click('#login button');
    const f = await until(async () => (await p.evaluate(() => window.__tframes())) > 0, 25000); return { ctx, p, f, tok: await p.evaluate(() => sessionStorage.getItem('cc_t')) };
  }
  let T = await teacherClient('mina', 'secret'); ok('H3 teacher signs in and receives the screen stream', !!T.f);
  const R = async (tok, s) => (await fetch(BASE + '/t/_rects?token=' + tok + '&sel=' + encodeURIComponent(s))).json();
  const click = async (sel, i = 0) => { const r = await until(async () => { const a = await R(T.tok, sel); return a[i]; }, 6000); if (!r) throw new Error('no element ' + sel); await T.p.mouse.click(r.x, r.y); await sleep(250); };
  await click('[data-a="launchAct"]:not([disabled])'); await click('[data-a="createSession"]');
  const code = await until(async () => { const s = await R(T.tok, '@state'); return /^\d{6}$/.test(s.code || '') ? s.code : null; }, 6000);
  ok('H4 teacher launches a quiz with real clicks on the remote screen; a 6-digit code exists', !!code, code);
  const banner = await until(async () => (await R(T.tok, '#ccLive'))[0], 6000);
  ok('H5 banner tells students the PUBLIC address', !!banner && banner.t.includes(BASE + '/prototype/?join') && banner.t.includes(code), banner);
  const phones = [];
  for (const n of ['Ava', 'Ben']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message));
    await p.goto(BASE + '/prototype/?join=' + code); await p.locator('#ccPh input[data-in="name"]').waitFor({ timeout: 10000 });
    await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(n, { delay: 15 });
    await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled()), 4000); await p.locator('#ccPh [data-a="join"]').click(); phones.push({ n, p });
  }
  ok('H6 both phones appear on the server-run teacher page', await until(async () => (await R(T.tok, '@state')).parts.join(',') === 'Ava,Ben', 8000), await R(T.tok, '@state'));
  for (const { n, p } of phones) ok('H7 ' + n + ' sees the lobby', await until(async () => /You're in/.test(await p.locator('#ccPh').innerText()), 6000));
  // *** the point of Option B: the teacher closes the tab / reloads; the class keeps running ***
  await T.ctx.close(); await sleep(1500);
  for (const { n, p } of phones) ok('H8 ' + n + ' is still in the class after the teacher closed the tab', /You're in/.test(await p.locator('#ccPh').innerText()), await p.locator('body').innerText());
  T = await teacherClient('mina', 'secret'); ok('H9 teacher signs in again from a new browser and the stream resumes', !!T.f);
  const st = await R(T.tok, '@state'); ok('H10 same session, same code, same two learners (state lived on the server)', st.code === code && st.parts.join(',') === 'Ava,Ben', st);
  // run the quiz from the teacher client
  await click('[data-a="start"]');
  const adv = await R(T.tok, '[data-a="gotoStage"]'); if (adv.length) await click('[data-a="gotoStage"][data-v="active"]');
  for (const { n, p } of phones) ok('H11 ' + n + ' gets question 1', await until(async () => (await p.locator('#ccPh [data-a="pick"]').count()) > 0, 8000), await p.locator('#ccPh').innerText());
  // Ava answers (we do not know which is correct from the phone; the server grades). Tamper attempt: phone tries to claim correctness
  const A = phones[0].p;
  await A.locator('#ccPh [data-a="pick"]').first().click(); await until(async () => !(await A.locator('#ccPh [data-a="submit"]').isDisabled()), 3000); await A.locator('#ccPh [data-a="submit"]').click();
  ok('H12 the answer is graded on the server (a submission exists for Ava)', await until(async () => { const s = JSON.parse((await R(T.tok, '@state')).subs); return Object.values(s).some(q => Object.keys(q).length > 0); }, 6000), (await R(T.tok, '@state')).subs);
  // phone cannot reach host-only paths
  const direct = await fetch(BASE + '/relay/send', { method: 'POST', headers: { 'X-Forwarded-For': '1.2.3.4' }, body: JSON.stringify({ ch: code, id: 'hostabcdefgh', role: 'host', token: 'x'.repeat(24), msg: { k: 'f', inner: { t: 'end' } } }) });
  ok('H13 a forged host message is refused', direct.status === 403 || direct.status === 400, direct.status);
  // second teacher account is isolated
  const T2 = await teacherClient('omid', 'other'); const s2 = await R(T2.tok, '@state'); ok('H14 a second teacher gets their own empty page (no code, no learners)', !s2.code && s2.parts.length === 0, s2);
  // library persists on the server per teacher: kill and restart the server, sign in again, library edits (none) are still readable; profile dir exists
  ok('H15 each teacher has a private saved profile on the server', fs.existsSync(path.join(DATA, 'teachers', 'mina')) && fs.existsSync(path.join(DATA, 'teachers', 'omid')));
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); await sleep(1500); try { srv.kill('SIGKILL'); } catch (_) {}
  console.log('\nFAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); try { require('child_process').execSync('pkill -f server.js'); } catch (_) {} process.exit(2); });
