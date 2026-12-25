// Phase 2 configuration integrity (docs/PRODUCT_AUDIT.md Q1, Q9, Q10, B3, B5, B6, B7). Emulated Chromium on localhost.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8162, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const p = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function');
  const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  await p.evaluate(() => { window.mk = (set, over) => { const a = newAct('ac'); a.title = 'T'; a.instr = 'I'; a.c.qs = [sampleQ('mc'), sampleQ('mc')]; Object.assign(a.set, set || {}); Object.assign(a, over || {}); return a; };
    window.run = (a) => { mkSession(a, null, false); const ds = [addDev(), addDev()]; ds.forEach((d, i) => d.pid = joinPart('P' + (i + 1))); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); return ds; }; window.txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); });

  /* Q1: points that do not count are not shown as if they did */
  const ed = await p.evaluate(() => { const a = mk({ mode: 'first3', rew: [30, 20, 10], timer: 0 }); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; renderAll(); const first = { input: !!document.querySelector('[data-bind$=".pts"]'), note: !!document.querySelector('[data-cc="pts-unused"]') }; a.set.mode = 'timed'; renderAll(); return { first, timed: { input: !!document.querySelector('[data-bind$=".pts"]'), note: !!document.querySelector('[data-cc="pts-unused"]') } }; });
  ok('Q1.1 First 3: the question points input is replaced by an explanation', !ed.first.input && ed.first.note, ed);
  ok('Q1.2 other modes keep the points input', ed.timed.input && !ed.timed.note, ed);
  const q1 = await p.evaluate(() => { const ds = run(mk({ mode: 'first3', rew: [30, 20, 10], timer: 0 })); return { phone: txt(phoneHTML(ds[0])).slice(0, 400), teacher: txt(document.body.innerText || '') }; });
  ok('Q1.3 the learner sees the reward table, not the per-question points', /First 3 score: 30 \/ 20 \/ 10 coins/.test(q1.phone) && !/ 50 coins/.test(q1.phone), q1.phone);
  const q1b = await p.evaluate(() => { const ds = run(mk({ mode: 'timed', timer: 0 })); return txt(phoneHTML(ds[0])); });
  ok('Q1.4 timed mode still shows the question points', /\d+ coins/.test(q1b) && !/First 3 score/.test(q1b), q1b.slice(0, 200));

  /* Q9: timer survives a trip through Free mode */
  const q9 = await p.evaluate(() => { const a = mk({ timer: 45 }); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; ACT.setMode({ v: 'free' }); const f = a.set.timer; ACT.setMode({ v: 'speed' }); const s = a.set.timer; ACT.setMode({ v: 'timed' }); const t = a.set.timer; const b = mk({}); b.set.timer = 0; E = { act: b, dirty: false, qo: 0 }; ACT.setMode({ v: 'timed' }); return { f, s, t, fresh: b.set.timer }; });
  ok('Q9.1 timer 45 -> Free (0) -> Speed returns 45', q9.f === 0 && q9.s === 45 && q9.t === 45, q9);
  ok('Q9.2 a never-set timer still defaults to 20', q9.fresh === 20, q9);

  /* Q10: ranges */
  const q10 = await p.evaluate(() => { const t = (set) => actIssues(mk(set)).filter(m => /reward|bonus|Timer/i.test(m)); return {
    negRew: t({ mode: 'first3', rew: [-5, 20, 10] }), nanRew: t({ mode: 'first3', rew: [30, 'abc', 10] }), hugeRew: t({ mode: 'first3', rew: [30, 20, 1e9] }), fracRew: t({ mode: 'first3', rew: [30, 2.5, 10] }), blankRew: t({ mode: 'first3', rew: [30, '', 10] }),
    okRew: t({ mode: 'first3', rew: [30, 20, 0] }), negBonus: t({ mode: 'speed', bonus: -3, timer: 20 }), hugeBonus: t({ mode: 'speed', bonus: 99999, timer: 20 }), okBonus: t({ mode: 'speed', bonus: 10, timer: 20 }), emptyBonus: t({ mode: 'speed', bonus: '', timer: 20 }), bigTimer: t({ mode: 'timed', timer: 99999 }), okTimer: t({ mode: 'timed', timer: 3600 }),
    ignoredWhenNotFirst3: t({ mode: 'timed', rew: [-1, -1, -1] }) }; });
  ok('Q10.1 negative, non-numeric, huge, fractional and blank rewards are each refused', ['negRew', 'nanRew', 'hugeRew', 'fracRew', 'blankRew'].every(k => q10[k].length === 1), q10);
  ok('Q10.2 valid rewards (including 0) pass', q10.okRew.length === 0, q10);
  ok('Q10.3 bad bonus refused, good or empty bonus accepted', q10.negBonus.length === 1 && q10.hugeBonus.length === 1 && !q10.okBonus.length && !q10.emptyBonus.length, q10);
  ok('Q10.4 timer above 3600 refused, 3600 allowed', q10.bigTimer.length === 1 && !q10.okTimer.length, q10);
  ok('Q10.5 reward table is only checked in First 3 mode', q10.ignoredWhenNotFirst3.length === 0, q10);
  const q10b = await p.evaluate(() => { const a = mk({ mode: 'first3', rew: [-5, 20, 10] }); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; ACT.saveReady(); renderAll(); return { saved: LIB.some(x => x.id == a.id), shown: /First-3 reward 1/.test(document.body.innerText) }; });
  ok('Q10.6 an invalid reward blocks "Ready" and the editor says why', !q10b.saved && q10b.shown, q10b);
  const samples = await p.evaluate(() => LIB.filter(a => a.status == 'ready').map(a => [a.title, actIssues(a).length]));
  ok('Q10.7 shipped sample activities still pass', samples.every(x => x[1] === 0), samples);

  /* B7: capacity label */
  const b7 = await p.evaluate(() => { if (S && S.phase != 'done') endSession('teacher'); ACT.plNew(); const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.plAdd({ id: a.id }); ACT.plCreate(); const dv = addDev(); dv.pid = joinPart('Z', true); ACT.plStart(); V = { v: 'cc' }; renderAll(); const t1 = document.body.innerText.match(/Learners\s*\n?\s*\d+ \/ \d+/); window.CC_CONFIG.maxLearners = 7; renderAll(); const t2 = document.body.innerText.match(/Learners\s*\n?\s*\d+ \/ \d+/); return [t1 && t1[0].replace(/\s+/g, ' '), t2 && t2[0].replace(/\s+/g, ' ')]; });
  ok('B7.1 Lab Control capacity shows the real class limit (default 30, not 12)', /1 \/ 30/.test(b7[0] || ''), b7);
  ok('B7.2 and follows the configured limit', /1 \/ 7/.test(b7[1] || ''), b7);

  /* B3: class mode text */
  const b3 = await p.evaluate(() => { const a = mk({ mode: 'speed', bonus: 10, timer: 20 }, { mode: 'class' }); pmOf(a); return { cls: ptsRules(a), solo: ptsRules(mk({ mode: 'speed', bonus: 10, timer: 20 })) }; });
  ok('B3.1 class mode describes Timed scoring, not the stored Speed mode', /Every correct answer earns/.test(b3.cls) && !/Fastest/.test(b3.cls), b3);
  ok('B3.2 solo Speed text is unchanged', /Fastest correct answer/.test(b3.solo), b3);

  /* B5: deck replaces typed questions */
  const b5 = await p.evaluate(() => { const dk = DECKS[0]; const mkI = (deckOn) => { const a = newAct('ex', 'interview'); a.title = 'I'; a.instr = 'x'; a.mode = 'group'; pmOf(a); const c = capOf(a); c.deck.on = deckOn; c.deck.id = dk.id; c.turn.on = deckOn; return a; }; const withDeck = actIssues(mkI(true)), without = actIssues(mkI(false)); const a = mkI(true); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; ACT.saveReady(); return { withDeck, without, saved: LIB.some(x => x.id == a.id && x.status == 'ready') }; });
  ok('B5.1 with a deck chosen, no typed Partner A question is demanded', b5.withDeck.length === 0 && b5.saved, b5);
  ok('B5.2 without a deck the question is still required', b5.without.some(m => /Partner A/.test(m)), b5);
  const b5b = await p.evaluate(() => { const a = newAct('ex', 'interview'); a.title = 'I'; a.instr = 'x'; a.mode = 'group'; pmOf(a); const c = capOf(a); c.deck.on = true; c.deck.id = 'nope'; c.turn.on = true; return actIssues(a); });
  ok('B5.3 a deck that does not exist is still reported', b5b.some(m => /deck/i.test(m)), b5b);

  /* B6: messages */
  const b6 = await p.evaluate(() => { const out = {}; let ds = run(mk({ mode: 'speed', timer: 20 })); acSubmit(ds[0].pid, S.act.c.qs[S.qi].correct[0]); out.speedOther = txt(phoneHTML(ds[1])); ds = run(mk({ mode: 'timed', timer: 20 })); closeQ(); out.timedNone = txt(phoneHTML(ds[1])); ds = run(mk({ mode: 'speed', timer: 20 })); closeQ(); out.speedNobody = txt(phoneHTML(ds[1])); return out; });
  ok('B6.1 speed mode: the loser is told a classmate answered first, not "no answer submitted"', /Question closed/.test(b6.speedOther) && /classmate answered correctly first/.test(b6.speedOther) && !/No answer was submitted/.test(b6.speedOther), b6.speedOther.slice(0, 260));
  ok('B6.2 timed mode with no answer keeps "Time\'s up / No answer was submitted"', /Time's up/.test(b6.timedNone) && /No answer was submitted/.test(b6.timedNone), b6.timedNone.slice(0, 260));
  ok('B6.3 speed mode where nobody answered correctly keeps "Time\'s up"', /Time's up/.test(b6.speedNobody), b6.speedNobody.slice(0, 260));
  const fs = await p.evaluate(() => { const a = clone(LIB.find(x => x.fmt == 'fsw')); a.c.reuse = 'diff'; mkSession(a, null, false); const ds = [addDev(), addDev()]; ds.forEach((d, i) => d.pid = joinPart('F' + i)); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); const ms = S.act.c.missions.filter(x => x.text.trim()); const m = me(ds[0].pid); m.go = true; m.recs[ms[0].id] = { who: ds[1].pid, status: 'recorded', rej: [] }; return txt(phoneHTML(ds[0])); });
  ok('B6.4 Find someone who: when every classmate is used up, the learner is pointed to Skip (not told to wait)', /Skip this mission/.test(fs) && !/Wait for more people to join/.test(fs), fs.slice(0, 400));

  ok('Z1 no page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log('FAILS ' + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(2); });
