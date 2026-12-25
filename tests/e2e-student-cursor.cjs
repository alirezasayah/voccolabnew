// VOCCO Lab student journey (v3), image rendering and the shared teacher pointer. Real server, teacher page, emulated phones of different sizes.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path'); const fs = require('fs');
const PORT = 8144, BASE = 'http://127.0.0.1:' + PORT;
let fails = 0, total = 0; const ok = (n, c, x) => { total++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 120) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(step); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_AVATAR_PROMPT: '0' }, stdio: ['ignore', 'ignore', 'inherit'] });
  await until(async () => (await fetch(BASE + '/healthz')).ok);
  const browser = await chromium.launch(); const errs = [];
  // ---- image assets exist and resolve ----
  const need = ['img/quiz.svg', 'img/interview.svg', 'img/survey.svg', 'img/infogap.svg', 'img/roleplay.svg', 'img/fsw.svg', 'img/board_q.svg', 'img/board_mind.svg', 'brand/vocco-symbol.png', 'brand/vocco-lab-logo.png', ...Array.from({ length: 18 }, (_, i) => 'avatars/a' + String(i + 1).padStart(2, '0') + '.png')];
  const miss = []; for (const f of need) { const r = await fetch(BASE + '/prototype/' + f); if (!r.ok || (await r.arrayBuffer()).byteLength < 100) miss.push(f); }
  ok('I1 all ' + need.length + ' required image assets exist and are served (sample illustrations, logo, 18 avatars)', miss.length === 0, miss);
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push('teacher: ' + e.message));
  await teacher.goto(BASE + '/prototype/'); await teacher.waitForSelector('#main');
  const seeded = await teacher.evaluate(() => LIB.filter(a => a.ex == 1).map(a => [a.title, (a.pre && a.pre.inst && a.pre.inst.img) || '']));
  ok('I2 every sample activity has its own illustration assigned', seeded.length >= 8 && seeded.every(x => /^img\/.+\.svg$/.test(x[1])), seeded);
  // each activity type: its first instruction card renders a real, loaded image (not the clipboard stand-in), aspect ratio kept
  const kinds = await teacher.evaluate(() => LIB.filter(a => a.ex == 1).map(a => a.id));
  const imgRes = []; for (const id of kinds) {
    const r = await teacher.evaluate(async (id) => { const a = LIB.find(x => x.id == id); const h = (typeof instScreen === 'function') ? instScreen(a, 0, '', null) : ''; const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:360px;z-index:-1'; d.innerHTML = h; document.body.appendChild(d); const im = d.querySelector('img.cim'); if (!im) { d.remove(); return { t: a.title, none: true, art: !!d.querySelector('.iart') }; } await new Promise(r => { if (im.complete) r(); else { im.onload = r; im.onerror = r; } }); const o = { t: a.title, w: im.naturalWidth, rw: im.getBoundingClientRect().width, rh: im.getBoundingClientRect().height, nw: im.naturalWidth, nh: im.naturalHeight, art: !!d.querySelector('.iart') }; d.remove(); return o; }, id);
    imgRes.push(r);
  }
  ok('I3 instruction cards of all sample activities show their picture and no clipboard placeholder', imgRes.every(r => !r.none && r.w > 0 && !r.art), imgRes.filter(r => r.none || !r.w || r.art));
  ok('I4 pictures keep their aspect ratio (displayed ratio = natural ratio)', imgRes.every(r => r.nw > 0 && Math.abs(r.rw / r.rh - r.nw / r.nh) < 0.03), imgRes.map(r => [r.t, r.rw, r.rh, r.nw, r.nh]));
  const bad = await teacher.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<div class="isl"><img class="cim" src="img/does-not-exist.svg" alt=""></div>'; document.body.appendChild(d); return new Promise(r => setTimeout(() => { const o = [!!d.querySelector('.imgx'), !d.querySelector('img')]; d.remove(); r(o); }, 800)); });
  ok('I5 a picture that genuinely cannot load shows a quiet fallback note, not a broken-image icon', bad[0] && bad[1], bad);
  const code = await teacher.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); renderAll(); return S.code; });
  const mkp = async (w, h, url) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); return { ctx, p }; };
  // ---- student journey ----
  const F = await mkp(390, 780, BASE + '/prototype/?join');
  const t1 = await until(async () => await F.p.locator('#ccCode').count(), 8000) && await F.p.locator('#ccp').innerText();
  ok('J1 first visit: one screen, "Join a class", code field and a Continue button, no dashboard', /Join a class/.test(t1) && (await F.p.locator('#ccGo').innerText()) === 'Continue' && !/Settings|Profile|Trophy|achievement/i.test(t1), t1);
  ok('J2 the screen explains where the code comes from', /code from your teacher/.test(t1) && /link your teacher shares/.test(t1));
  await F.p.locator('#ccCode').fill('12'); await F.p.locator('#ccGo').click();
  ok('J3 an incomplete code gives a clear message', await until(async () => /6-digit code/.test(await F.p.locator('#ccp .m').innerText()), 3000));
  await F.ctx.close();
  const L = await mkp(390, 780, BASE + '/prototype/?join=' + code);
  ok('J4 invitation link: opens straight to the name step with the class code filled in', await until(async () => await L.p.locator('#ccPh input[data-in="name"]').count(), 8000) && (await L.p.locator('#ccPh input[data-in="code"]').inputValue()) === code);
  const nt = await L.p.locator('#ccPh').innerText();
  ok('J5 name step is short: heading, privacy note, one field, class code shown', /What’s your name\?/.test(nt) && /teacher and classmates will see this name/.test(nt) && (await L.p.locator('#ccPh input:visible').count()) === 1, nt);
  ok('J6 join button disabled until a name is typed', await L.p.locator('#ccPh [data-a="join"]').isDisabled());
  await L.p.locator('#ccPh input[data-in="name"]').click(); await L.p.keyboard.type('Ava', { delay: 12 });
  await until(async () => !(await L.p.locator('#ccPh [data-a="join"]').isDisabled()), 3000); await L.p.locator('#ccPh [data-a="join"]').click();
  ok('J7 joined: waiting screen says "You\'re in" and shows the activity guidance', await until(async () => /You're in/.test(await L.p.locator('#ccPh').innerText()), 6000));
  // duplicate name
  const D = await mkp(360, 700, BASE + '/prototype/?join=' + code);
  await D.p.locator('#ccPh input[data-in="name"]').waitFor({ timeout: 10000 }); await D.p.locator('#ccPh input[data-in="name"]').click(); await D.p.keyboard.type('ava', { delay: 12 });
  await until(async () => !(await D.p.locator('#ccPh [data-a="join"]').isDisabled()), 3000); await D.p.locator('#ccPh [data-a="join"]').click();
  ok('J8 a name already used in the class is refused with a clear explanation', await until(async () => /already used in this class/.test(await D.p.locator('#ccPh').innerText()), 4000), await D.p.locator('#ccPh').innerText());
  ok('J9 teacher still has exactly one learner called Ava', (await teacher.evaluate(() => S.parts.filter(p => p.name.toLowerCase() == 'ava').length)) === 1);
  await D.p.locator('#ccPh input[data-in="name"]').fill(''); await D.p.locator('#ccPh input[data-in="name"]').click(); await D.p.keyboard.type('Ben', { delay: 12 }); await sleep(500);
  await until(async () => !(await D.p.locator('#ccPh [data-a="join"]').isDisabled()), 3000); await D.p.locator('#ccPh [data-a="join"]').click();
  ok('J10 choosing another name works', await until(async () => /You're in/.test(await D.p.locator('#ccPh').innerText()), 12000), await D.p.locator('#ccPh').innerText());
  // ---- shared teacher pointer ----
  const small = await mkp(360, 640, BASE + '/prototype/?join=' + code), wide = await mkp(768, 1000, BASE + '/prototype/?join=' + code), land = await mkp(780, 360, BASE + '/prototype/?join=' + code);
  const code2 = await teacher.evaluate(() => { ACT.exitSession && 0; return S.code; });
  for (const [n, c] of [['Cy', small], ['Di', wide], ['Ed', land]]) { await c.p.locator('#ccPh input[data-in="name"]').waitFor({ timeout: 10000 }); await c.p.locator('#ccPh input[data-in="name"]').click(); await c.p.keyboard.type(n, { delay: 12 }); await until(async () => !(await c.p.locator('#ccPh [data-a="join"]').isDisabled()), 3000); await c.p.locator('#ccPh [data-a="join"]').click(); }
  await until(async () => (await teacher.evaluate(() => S.parts.length)) >= 5, 8000);
  // teacher starts the activity: students are on the instruction slides, the teacher can point
  await teacher.evaluate(() => { ACT.start(); renderAll(); });
  await until(async () => /Instructions/.test(await small.p.locator('#ccPh').innerText()), 6000);
  const box = await teacher.evaluate(() => { const r = document.querySelector('#main .ph[data-mode="mirror"] [data-ccstage]').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  ok('P0 teacher has a shared instruction surface', !!box && box.width > 200, box);
  const phones = { Ava: L, Cy: small, Di: wide, Ed: land };
  const tptr = () => teacher.evaluate(() => S.ptr && S.ptr.vis ? { x: S.ptr.x, y: S.ptr.y } : null);
  const ptr = async (p) => await p.evaluate(() => { const e = document.querySelector('.ccptr'); if (!e || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); const ph = document.querySelector('#ccPh [data-ccstage]').getBoundingClientRect(); const op = +getComputedStyle(e.querySelector('.tptr')).opacity; if (op < 0.9 || !e.querySelector('.tptr svg').getBoundingClientRect().width) return null; return { x: (parseFloat(e.style.left) - ph.left) / ph.width, y: (parseFloat(e.style.top) - ph.top) / ph.height, label: e.innerText.trim() }; });
  await teacher.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5); await sleep(150); await teacher.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5, { steps: 3 });
  for (const [n, c] of Object.entries(phones)) { const v = await until(async () => await ptr(c.p), 5000); ok('P1 ' + n + ' sees the teacher pointer labelled "Teacher"', !!v && v.label === 'Teacher', v); }
  const T1 = await tptr(); ok('P1b teacher pointer is at about 25% / 50% of the shared slide', !!T1 && Math.abs(T1.x - 0.25) < 0.1 && Math.abs(T1.y - 0.5) < 0.1, T1);
  for (const [n, c] of Object.entries(phones)) { const v = await ptr(c.p); ok('P2 ' + n + ' (' + (await c.p.evaluate(() => innerWidth + 'x' + innerHeight)) + '): pointer sits at the teacher\'s normalized position', !!v && !!T1 && Math.abs(v.x - T1.x) < 0.03 && Math.abs(v.y - T1.y) < 0.03, [v, T1]); }
  await teacher.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.2, { steps: 6 });
  await sleep(500); const T2 = await tptr(); for (const [n, c] of Object.entries(phones)) { const v = await until(async () => { const q = await ptr(c.p); return q && T2 && Math.abs(q.x - T2.x) < 0.03 ? q : null; }, 4000); ok('P3 ' + n + ': pointer follows the teacher to the new position (' + (T2 ? Math.round(T2.x * 100) + '% / ' + Math.round(T2.y * 100) + '%' : '?') + ')', !!v && Math.abs(v.y - T2.y) < 0.03, [v, T2]); }
  const cnt = await teacher.evaluate(() => 0); 
  await teacher.mouse.move(5, 5, { steps: 4 });
  for (const [n, c] of Object.entries(phones)) ok('P4 ' + n + ': pointer disappears when the teacher leaves the shared surface', !!(await until(async () => (await ptr(c.p)) === null, 4000)));
  // students cannot move the pointer
  await teacher.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 3 }); await until(async () => await ptr(small.p), 4000);
  const before = await ptr(wide.p);
  await small.p.evaluate(() => { const o = window.__x; }); // phones have no API to move it; try forging a message through the relay
  const forged = await small.p.evaluate(async (code) => { const id = sessionStorage.getItem('cc_rid'); const r = await fetch('/relay/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ch: code, id, role: 'phone', msg: { k: 'p', sid: 'x', surf: 'phone', x: 0.95, y: 0.95, vis: true, click: 0, seq: 99999 } }) }); return r.status; }, code);
  await sleep(600); const after = await ptr(wide.p);
  ok('P5 a student forging a pointer message (HTTP ' + forged + ') does not move the teacher pointer on other phones', !!before && !!after && Math.abs(after.x - before.x) < 0.03 && Math.abs(after.y - before.y) < 0.03, [before, after]);
  const forgedHost = await small.p.evaluate(async (code) => { const r = await fetch('/relay/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ch: code, id: 'hostx0000', role: 'host', token: 'guess', msg: { k: 'p', sid: 'x', surf: 'phone', x: 0.9, y: 0.9, vis: true, seq: 99999 } }) }); return r.status; }, code);
  ok('P6 pretending to be the host without the host token is rejected by the server (HTTP ' + forgedHost + ')', forgedHost === 403, forgedHost);
  // another class never receives it
  const codeB = '999999'; const other = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true }); const op = await other.newPage();
  await op.goto(BASE + '/prototype/?join'); await op.locator('#ccCode').fill(codeB); await op.locator('#ccGo').click(); await sleep(1500);
  await teacher.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4, { steps: 3 }); await sleep(600);
  ok('P7 a phone connected to a different class code never shows this teacher\'s pointer', (await op.locator('.ccptr:visible').count()) === 0);
  // not shown on private screens
  await teacher.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 3 }); await until(async () => await ptr(small.p), 4000);
  await small.p.locator('#ccAvChip').click(); await sleep(500);
  ok('P8 the pointer is hidden while the student has their profile card open', (await ptr(small.p)) === null);
  await small.p.locator('#ccCard [data-k=x]').click().catch(async () => { await small.p.locator('#ccCard').click({ position: { x: 3, y: 3 } }); });
  // activity stage: pointer hidden (not a shared surface for quizzes)
  await teacher.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3, { steps: 3 }); await until(async () => await ptr(wide.p), 4000);
  // live activity: nothing but the activity
  await teacher.evaluate(() => { ACT.gotoStage({ v: 'active' }); renderAll(); });
  await until(async () => (await L.p.locator('#ccPh [data-a="pick"]').count()) > 0, 8000);
  const live = await L.p.locator('#ccPh').innerText();
  ok('J11 live activity fills the screen: question + options, no settings/profile/menu text', /She ___ to school/.test(live) && !/Settings|Profile|Trophy/i.test(live));
  const optc = await L.p.evaluate(() => { const o = document.querySelector('#ccPh .opt'); const c = getComputedStyle(o); const lum = s => { const m = s.match(/\d+/g).map(Number); return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]); }; return [c.backgroundColor, c.color, Math.abs(lum(c.backgroundColor) - lum(c.color))]; });
  ok('J12 answer options are readable (dark text on a light card, not dark on dark)', optc[2] > 120, optc);
  const touch = await L.p.evaluate(() => Array.from(document.querySelectorAll('#ccPh .opt,#ccPh [data-a="submit"]')).map(e => e.getBoundingClientRect().height));
  ok('J13 touch targets are large (every option and Submit at least 44px tall)', touch.length >= 4 && touch.every(h => h >= 44), touch);
  ok('J14 no horizontal scrolling on a 360px phone', await D.p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await sleep(800); ok('P9 pointer is hidden when the screen is no longer an instruction/board surface', (await ptr(wide.p)) === null);
  // stale cursor: updates stop (teacher offline) -> cleared on the phone after 4 s
  await teacher.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3, { steps: 3 }); await until(async () => await ptr(wide.p), 4000);
  await teacher.context().setOffline(true); await sleep(5400);
  ok('P10 no stale cursor remains when updates stop (teacher connection lost): cleared on the phone after 4 s', (await ptr(wide.p)) === null);
  await teacher.context().setOffline(false);
  ok('S1 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('CHECKS ' + total + ' FAILS ' + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
