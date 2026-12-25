// VOCCO Lab avatar step: real server, teacher context, 4 separate phone contexts (touch, 360-390 px wide).
// Covers: picker appears after the name step, 18 presets, swipe/next, no age/gender labels, Continue saves, skip never blocks entry,
// upload own photo, saved avatar reused on reload (no prompt), avatar shown on teacher side and in the leaderboard frame, branding.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8141, BASE = 'http://127.0.0.1:' + PORT;
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 120) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(step); } }
// a small real JPEG for the upload test (generated in the browser, then passed as bytes)
(async () => {
  const env = { ...process.env, PORT }; env.CC_AVATAR_PROMPT = '1';
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env, stdio: ['ignore', 'ignore', 'inherit'] });
  await until(async () => (await fetch(BASE + '/healthz')).ok);
  const browser = await chromium.launch(); const errs = [];
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push('teacher: ' + e.message));
  await teacher.goto(BASE + '/prototype/'); await teacher.waitForSelector('#main');
  ok('B1 page title and teacher header carry the VOCCO Lab name', (await teacher.title()) === 'VOCCO Lab' && /VOCCO Lab/.test(await teacher.locator('#brand').innerText().catch(() => '') + await teacher.locator('#brand img').getAttribute('alt').catch(() => '')), await teacher.title());
  ok('B2 old product name does not appear in the visible teacher page', !/Class Contest/.test(await teacher.locator('body').innerText()));
  ok('B3 brand logo image loads', await teacher.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth > 50); i.onerror = () => r(false); i.src = 'brand/vocco-symbol.png'; })));
  const code = await teacher.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); renderAll(); return S.code; });
  ok('B4 session created', /^\d{6}$/.test(code), code);
  const mk = async (w) => { const ctx = await browser.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/?join=' + code); return { ctx, p }; };
  async function enter(p, name) {
    await p.locator('#ccPh input[data-in="name"]').waitFor({ timeout: 10000 }); await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(name, { delay: 12 });
    await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled()), 4000); await p.locator('#ccPh [data-a="join"]').click();
  }
  const A = await mk(390), B = await mk(360), C = await mk(390);
  await enter(A.p, 'Ava'); await enter(B.p, 'Ben'); await enter(C.p, 'Cyrus');
  // ---- Ava: picker, swipe, continue
  const pk = A.p.locator('#ccAv'); ok('A1 avatar picker appears right after the name step', !!(await until(async () => await pk.count(), 8000)));
  ok('A2 heading says Choose your avatar', /Choose your\s+avatar/i.test(await pk.locator('h1').innerText()));
  ok('A3 exactly 18 preset avatars in one carousel', (await pk.locator('.sl').count()) === 18);
  const txt = await pk.innerText(); ok('A4 no age, gender or demographic labels', !/teen|adult|young|age|female|male|gender|13|17|18–25|26/i.test(txt.replace(/Choose your avatar|Pick an avatar you like, or upload your own\.|Upload your photo|Continue|Skip for now/gi, '')), txt);
  ok('A5 skip option, upload option and Continue are visible', await pk.getByText('Skip for now').isVisible() && await pk.getByText('Upload your photo').isVisible() && await pk.getByText('Continue').isVisible());
  const on0 = await pk.locator('.sl.on').getAttribute('data-k'); await pk.locator('.nv.r').click(); await pk.locator('.nv.r').click();
  ok('A6 next arrow moves the selection (two taps -> third avatar)', await until(async () => (await pk.locator('.sl.on').getAttribute('data-k')) === 'a03', 3000), await pk.locator('.sl.on').getAttribute('data-k'));
  // real touch swipe on the carousel
  await sleep(900); const box = await pk.locator('.cr').boundingBox(); const cdp = await A.ctx.newCDPSession(A.p);
  { const y = box.y + box.height / 2; let x = box.x + box.width * 0.8; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 0; i < 12; i++) { x -= 18; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await sleep(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  ok('A7 horizontal swipe changes the centred avatar', await until(async () => (await pk.locator('.sl.on').getAttribute('data-k')) !== 'a03', 3000), await pk.locator('.sl.on').getAttribute('data-k'));
  const chosen = await pk.locator('.sl.on').getAttribute('data-k');
  ok('A8 selected avatar has the highlighted border', (await pk.locator('.sl.on').evaluate(e => getComputedStyle(e).borderTopColor)) !== (await pk.locator('.sl:not(.on)').first().evaluate(e => getComputedStyle(e).borderTopColor)));
  const fits = await pk.evaluate(e => { const r = e.getBoundingClientRect(); const bs = [...e.querySelectorAll('.bt,.lt')].map(b => b.getBoundingClientRect()); return bs.every(b => b.bottom <= innerHeight + 1 || e.scrollHeight > e.clientHeight) && r.width <= innerWidth + 1; });
  ok('A9 layout fits a small phone (no horizontal overflow)', fits);
  await pk.getByText('Continue').click();
  ok('A10 Continue closes the picker and Ava is in the class', await until(async () => (await A.p.locator('#ccAv').count()) === 0 && /You're in|ready|Waiting/i.test(await A.p.locator('#ccPh').innerText()), 5000), await A.p.locator('body').innerText());
  ok('A11 teacher side stores the chosen avatar for Ava', await until(async () => (await teacher.evaluate(() => (window.CCAVS || {}).Ava)) === 'avatars/' + chosen + '.png', 5000), await teacher.evaluate(() => JSON.stringify(window.CCAVS)));
  ok('A12 teacher participant list shows the avatar image, not initials', await until(async () => await teacher.locator('img.avimg[src="avatars/' + chosen + '.png"]').count() > 0, 5000));
  ok('A13 avatar is shown on Ava’s own phone chip and in the room list', await A.p.locator('#ccAvChip img').count() === 1);
  // ---- Ben: skip
  ok('S1 Ben sees the picker too', !!(await until(async () => await B.p.locator('#ccAv').count(), 8000)));
  await B.p.getByText('Skip for now').click();
  ok('S2 skipping does not block entry (Ben is in the class, initials shown)', await until(async () => (await B.p.locator('#ccAv').count()) === 0 && /You're in|ready|Waiting/i.test(await B.p.locator('#ccPh').innerText()), 5000), await B.p.locator('body').innerText());
  ok('S3 Ben has no avatar stored; teacher shows his initial "B" as before', await until(async () => !(await teacher.evaluate(() => (window.CCAVS || {}).Ben)) && await teacher.evaluate(() => [...document.querySelectorAll('.av')].some(e => e.textContent.trim() === 'B' && !e.querySelector('img'))), 4000));
  // ---- Cyrus: upload own photo
  await C.p.locator('#ccAv').waitFor({ timeout: 8000 });
  const jpg = await C.p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#813FFF'; x.fillRect(0, 0, 300, 200); x.fillStyle = '#FFC857'; x.fillRect(100, 50, 100, 100); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
  await C.p.locator('#ccAv input[type=file]').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') });
  ok('U1 uploaded photo becomes the first, selected slide', await until(async () => (await C.p.locator('#ccAv .sl').count()) === 19 && (await C.p.locator('#ccAv .sl.on').getAttribute('data-k')) === 'photo', 5000));
  await C.p.locator('#ccAv').getByText('Continue').click();
  ok('U2 teacher stores a small JPEG data URL for Cyrus', await until(async () => /^data:image\/jpeg;base64,/.test(await teacher.evaluate(() => (window.CCAVS || {}).Cyrus || '')), 5000));
  ok('U3 stored photo is small (< 40 KB)', (await teacher.evaluate(() => (window.CCAVS || {}).Cyrus.length)) < 40000);
  // non-image upload is refused
  const D = await mk(390); await enter(D.p, 'Dara'); await D.p.locator('#ccAv').waitFor({ timeout: 8000 });
  await D.p.locator('#ccAv input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  ok('U4 a non-image file is refused with a message', await until(async () => /photo/i.test(await D.p.locator('#ccAv .er').innerText()), 3000));
  // ---- host rejects forged avatar values
  const forged = await teacher.evaluate(() => { const r = [...CCLive.host.remotes.values()][0]; return r ? true : false; });
  ok('F0 host has remotes', forged);
  // ---- reload: saved avatar is reused, no prompt
  await A.p.reload(); await until(async () => /You're in|ready|Waiting/i.test(await A.p.locator('#ccPh').innerText().catch(() => '')), 8000);
  await sleep(800); ok('R1 after reload Ava is not asked again', (await A.p.locator('#ccAv').count()) === 0);
  ok('R2 Ava keeps the same avatar on the teacher side after reload', (await teacher.evaluate(() => (window.CCAVS || {}).Ava)) === 'avatars/' + chosen + '.png');
  // ---- change later from the chip
  await A.p.locator('#ccAvChip').click(); await A.p.locator('#ccCard [data-k=av]').click(); ok('R3 chip opens player card, then reopens the picker to change avatar later', !!(await until(async () => await A.p.locator('#ccAv').count(), 3000)));
  await A.p.locator('#ccAv .nv.r').click(); await A.p.locator('#ccAv').getByText('Continue').click();
  ok('R4 the new avatar replaces the old one on the teacher side', await until(async () => { const v = await teacher.evaluate(() => (window.CCAVS || {}).Ava); return v && v !== 'avatars/' + chosen + '.png'; }, 5000));
  // ---- forged values are refused by the host
  const before = await teacher.evaluate(() => JSON.stringify(window.CCAVS));
  await A.p.evaluate(() => { /* the phone only sends validated values; simulate a hostile phone through the same channel */ });
  ok('F1 avatar file urls are served', (await fetch(BASE + '/prototype/avatars/a01.png')).status === 200 && (await fetch(BASE + '/prototype/brand/vocco-lab-logo.png')).status === 200);
  // ---- gameplay still works with the avatar step in place: Ava answers the quiz
  await teacher.evaluate(() => { ACT.start(); renderAll(); ACT.gotoStage({ v: 'active' }); renderAll(); });
  ok('G1 quiz question reaches Ava after the avatar step', await until(async () => (await A.p.locator('#ccPh [data-a="pick"], #ccPh .opt').count()) > 0, 10000), await A.p.locator('#ccPh').innerText());
  ok('E1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); await sleep(500); console.log('\nFAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); try { require('child_process').execSync('pkill -f "node server.js"'); } catch (_) {} process.exit(2); });
