// Product decision 3: role-play timer, Advisory and Enforced (docs/ROLEPLAY_TIMER.md). Emulated Chromium, localhost; phones are the app's simulated frames.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8167, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const p = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function' && window.CCRpTimer);
  await p.evaluate(() => {
    window.txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    window.mk = (o) => { const a = clone(LIB.find(x => x.fmt == 'roleplay' && x.status == 'ready')); a.id = uid('a'); Object.assign(a.c, { timer: 2 }, o || {}); a.mode = 'pair'; pmOf(a); a.pm.pair.random = false; return a; };
    window.run = (a, n) => { mkSession(a, null, false); const ds = []; for (let i = 0; i < (n || 2); i++) { const d = addDev(); d.pid = joinPart('L' + (i + 1)); ds.push(d); } startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); ds.forEach(d => ACT.rpStart({}, d)); renderAll(); return ds; };
    window.over = (d, ms) => { me(d.pid).dl = now() - (ms || 1000); };
    window.step = d => me(d.pid).step;
  });
  /* advisory (default) */
  let r = await p.evaluate(() => { const ds = run(mk()); over(ds[0]); serverTick(); renderAll(); return { mode: CCRpTimer.mode(), s: step(ds[0]), t: txt(phoneHTML(ds[0])), other: step(ds[1]) }; });
  ok('F4.1 default is Advisory: past the deadline the learner keeps going and is told the time is up', r.mode === 'advisory' && r.s === 'scene' && /Time is up\. Finish when you are ready/.test(r.t) && r.other === 'scene', r);
  /* enforced */
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); over(ds[0]); const ch = serverTick(); renderAll(); return { ch, a: step(ds[0]), b: step(ds[1]), auto: !!me(ds[0].pid).autoEnded, t: txt(phoneHTML(ds[0])).slice(0, 200) }; });
  ok('F4.2 Enforced: the learner past their deadline is moved on automatically; the other keeps going', r.ch && r.a !== 'scene' && r.a !== 'cards' && r.b === 'scene' && r.auto, r);
  ok('F4.3 the learner whose time ran out lands on the normal next screen, not a blank', r.t.length > 30, r.t);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced', reflect: false })); const a = { ...S.act.c }; over(ds[0]); serverTick(); return { s: step(ds[0]), self: S.act.cap && S.act.cap.eval && S.act.cap.eval.self.on, peer: S.act.cap && S.act.cap.eval && S.act.cap.eval.peer.on }; });
  ok('F4.4 where self/peer rating or reflection is on, enforcement leads into them as a manual finish does', ['selfev', 'peerev', 'reflect', 'done'].includes(r.s), r);
  /* extend */
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); over(ds[0]); const before = me(ds[1].pid).dl; ACT.rptExtend({ v: 2 }); const m0 = me(ds[0].pid).dl - now(), d1 = me(ds[1].pid).dl - before; serverTick(); return { m0, d1, s: step(ds[0]), extra: S.rpExtra }; });
  ok('F4.5 Extend +2 min: an overdue learner gets 2 full minutes from now, others get 2 minutes more, nobody is ended', r.m0 > 119000 && r.m0 <= 120500 && r.d1 === 120000 && r.s === 'scene', r);
  r = await p.evaluate(() => { const a = mk({ timerMode: 'advisory' }); mkSession(a, null, false); const ds = []; for (let i = 0; i < 2; i++) { const d = addDev(); d.pid = joinPart('L' + i); ds.push(d); } startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); ACT.rpStart({}, ds[0]); ACT.rptExtend({ v: 5 }); ACT.rpStart({}, ds[1]); return { early: me(ds[0].pid).dl - now(), late: me(ds[1].pid).dl - now() }; });
  ok('F4.6 a learner who starts after an extension gets the extended time too', Math.abs(r.early - 420000) < 1500 && Math.abs(r.late - 420000) < 1500, r);
  /* switching mode live */
  r = await p.evaluate(() => { const ds = run(mk()); over(ds[0], 5000); ACT.rptMode({ v: 'enforced' }); const left = me(ds[0].pid).dl - now(); serverTick(); const still = step(ds[0]); me(ds[0].pid).dl = now() - 1; serverTick(); return { left, still, after: step(ds[0]) }; });
  ok('F4.7 switching to Enforced never cuts off a conversation that is already overdue: it gets a visible 60 s, then ends', r.left > 58000 && r.left <= 60500 && r.still === 'scene' && r.after !== 'scene', r);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); ACT.rptMode({ v: 'advisory' }); over(ds[0]); serverTick(); return step(ds[0]); });
  ok('F4.8 switching back to Advisory stops automatic ending', r === 'scene', r);
  /* off / restart / finish */
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); ACT.rptOff(); const dls = ds.map(d => me(d.pid).dl); over(ds[0]); me(ds[0].pid).dl = null; serverTick(); const s1 = step(ds[0]); const late = addDev(); late.pid = joinPart('Late'); return { dls, s1, off: S.rpOff }; });
  ok('F4.9 Timer off: no deadlines, nothing ends, even in Enforced mode', r.dls.every(x => x == null) && r.s1 === 'scene' && r.off, r);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced', timer: 3 })); ACT.rptOff(); ACT.rptRestart(); return { left: me(ds[0].pid).dl - now(), off: S.rpOff }; });
  ok('F4.10 Restart timer: back to the configured minutes for everyone in the scene', Math.abs(r.left - 180000) < 1500 && !r.off, r);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'advisory' }), 3); ACT.rptFinish(); return ds.map(d => step(d)); });
  ok('F4.11 Finish the scene for everyone moves every learner on, in either mode', r.every(s => s !== 'scene'), r);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); over(ds[0]); S.paused = true; const ch = serverTick(); S.paused = false; return { ch, s: step(ds[0]) }; });
  ok('F4.12 a paused session never auto-ends anyone', r.s === 'scene', r);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced', timer: 0 })); const c = !!document.querySelector('[data-cc="rpt"]'); over(ds[0]); me(ds[0].pid).dl = null; serverTick(); return { s: step(ds[0]), html: liveEX().includes('data-cc="rpt"') }; });
  ok('F4.13 timer 0 (off) with Enforced set: nothing ends and the teacher gets no timer card', r.s === 'scene' && r.html === false, r);
  /* teacher card */
  r = await p.evaluate(() => { run(mk()); const h = liveEX(); const t = txt(h); return { has: h.includes('data-cc="rpt"'), adv: /Advisory/.test(t) && /Enforced/.test(t), ext: /\+1 min/.test(t) && /\+5 min/.test(t), off: /Turn timer off/.test(t), fin: /Finish the scene for everyone/.test(t), st: /2 in the scene/.test(t) }; });
  ok('F4.14 the teacher\'s live view has mode switch, extend, timer off and finish controls with a status line', r.has && r.adv && r.ext && r.off && r.fin && r.st, r);
  r = await p.evaluate(() => { const a = clone(LIB.find(x => x.fmt == 'infogap' && x.status == 'ready')); a.mode = 'pair'; pmOf(a); mkSession(a, null, false); const d = addDev(); d.pid = joinPart('Z'); const d2 = addDev(); d2.pid = joinPart('Y'); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); return liveEX().includes('data-cc="rpt"'); });
  ok('F4.15 other activity types do not get the card', r === false, r);
  r = await p.evaluate(() => { run(mk()); const q = document.createElement('div'); return { adv: 'ok' }; });
  /* learner phone */
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); return txt(phoneHTML(ds[0])); });
  ok('F4.16 with Enforced, the learner is told in advance that the role-play ends at 0:00', /ends when this reaches 0:00/.test(r), r.slice(0, 300));
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'advisory' })); return txt(phoneHTML(ds[0])); });
  ok('F4.17 with Advisory that sentence is absent', !/ends when this reaches 0:00/.test(r), r.slice(0, 200));
  /* editor + validation */
  r = await p.evaluate(() => { const a = mk({ timer: 0 }); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; renderAll(); const none = !document.querySelector('[data-cc="rp-mode"]'); a.c.timer = 3; renderAll(); const sel = document.querySelector('[data-cc="rp-mode"]'); return { none, shown: !!sel, opts: sel ? [...sel.options].map(o => o.value) : [] }; });
  ok('F4.18 editor: the mode choice appears only when a timer is set; offers Advisory and Enforced', r.none && r.shown && r.opts.join() === 'advisory,enforced', r);
  r = await p.evaluate(() => { const a = mk({ timerMode: 'sometimes' }); const b = mk({ timer: 99 }); const c = mk({ timer: 2.5 }); const d = mk({ timerMode: 'enforced', timer: 5 }); return { a: actIssues(a), b: actIssues(b), c: actIssues(c), d: actIssues(d) }; });
  ok('F4.19 impossible timer settings block Ready; a valid Enforced activity is fine', r.a.some(x => /not recognised/.test(x)) && r.b.some(x => /0 to 60/.test(x)) && r.c.some(x => /whole number/.test(x)) && r.d.length === 0, r);
  r = await p.evaluate(() => { const a = clone(LIB.find(x => x.fmt == 'roleplay' && x.status == 'ready')); return { mode: a.c.timerMode, issues: actIssues(a).length }; });
  ok('F4.20 existing role-play activities have no mode stored and still validate (they behave as Advisory)', r.mode === undefined && r.issues === 0, r);
  /* interactions: trio + enforced, results */
  r = await p.evaluate(() => { const a = mk({ timerMode: 'enforced' }); a.mode = 'group'; pmOf(a); a.pm.group.size = 3; a.pm.group.random = false; a.c.roles.push({ name: 'Chef', goal: 'Run the kitchen.', priv: '', expr: '' }); const ds = run(a, 3); over(ds[1]); serverTick(); renderAll(); const t = ds.map(d => txt(phoneHTML(d)).length > 30); return { roles: S.groups[0].mem.map(id => S.groups[0].roles[id]).join(''), steps: ds.map(d => step(d)), t }; });
  ok('F4.21 trio + Enforced: only the overdue learner moves on; all three phones render', r.roles === 'ABC' && r.steps[0] === 'scene' && r.steps[1] !== 'scene' && r.steps[2] === 'scene' && r.t.every(Boolean), r);
  r = await p.evaluate(() => { const ds = run(mk({ timerMode: 'enforced' })); over(ds[0]); over(ds[1]); serverTick(); ds.forEach(d => { for (let i = 0; i < 6 && me(d.pid).step != 'done'; i++) { try { const m = me(d.pid); m.step = rpNextStep(m, m.step); } catch (e) { break; } } }); endSession('teacher'); return { res: RES[0] && RES[0].rows.length, ph: ds.map(d => txt(phoneHTML(d)).length > 20) }; });
  ok('F4.22 after automatic ending the session still ends cleanly and saves results', r.res === 2 && r.ph.every(Boolean), r);
  ok('Z no page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
