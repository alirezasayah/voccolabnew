// Product decision 4: separate correctness / participation / bonus rewards, with safeguards (docs/PARTICIPATION.md). Emulated Chromium, localhost.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8165, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const p = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function' && window.CCPart);
  await p.evaluate(() => {
    window.txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    window.mk = (rw, set, nq) => { const a = newAct('ac'); a.title = 'P'; a.instr = 'I'; a.c.qs = []; for (let i = 0; i < (nq || 4); i++) a.c.qs.push(sampleQ('mc')); Object.assign(a.set, set || {}); const c = capOf(a); c.reward.on = true; Object.assign(c.reward, rw); return a; };
    window.run = (a, n) => { mkSession(a, null, false); const ds = []; for (let i = 0; i < (n || 1); i++) { const d = addDev(); d.pid = joinPart('L' + (i + 1)); ds.push(d); } startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); return ds; };
    window.ans = (pid, good, ageMs) => { const q = S.act.c.qs[S.act.set.mode == 'free' ? S.prog[pid].qi : S.qi]; if (ageMs != null) { S.qStart = now() - ageMs; if (S.act.set.mode == 'free') S.startedAt = now() - ageMs; } const a = good ? q.correct[0] : q.opts.find(o => !q.correct.includes(o.id)).id; const r = acSubmit(pid, a); if (S.act.set.mode == 'free' && !r) S.prog[pid].qi++; return { r, led: S.led.filter(x => x.pid == pid && /^(ans|part|bon):/.test(x.key)).map(x => x.type + ':' + x.pts).join(','), score: S.scores[pid] }; };
    window.next = () => { closeQ(); nextQ(); };
  });
  /* separate rewards (rule every = legacy behaviour) */
  let r = await p.evaluate(() => { const ds = run(mk({ participation: 0 })); const w = ans(ds[0].pid, false); return w; });
  ok('F2.1 no participation set: a wrong answer earns nothing and loses nothing', r.score === 0 && r.led === '', r);
  r = await p.evaluate(() => { const ds = run(mk({ participation: 2 })); const w = ans(ds[0].pid, false); return w; });
  ok('F2.2 participation 2, legacy rule: a wrong answer earns 2 participation and 0 correctness', r.score === 2 && /participation:2/.test(r.led) && !/answer:[1-9]/.test(r.led), r);
  r = await p.evaluate(() => { const ds = run(mk({ participation: 2 }, { bonus: 0 })); const w = ans(ds[0].pid, true); const q = S.act.c.qs[S.qi]; return { ...w, qp: +q.pts, by: CCState.breakdown(ds[0].pid).by }; });
  ok('F2.3 a correct answer earns correctness and participation as two separate ledger entries', r.score === r.qp + 2 && r.by.answer === r.qp && r.by.participation === 2, r);
  r = await p.evaluate(() => { const a = mk({ participation: 0 }, { mode: 'speed', timer: 20, bonus: 10 }); const ds = run(a); const w = ans(ds[0].pid, true); return { ...w, by: CCState.breakdown(ds[0].pid).by, sub: S.subs[S.act.c.qs[S.qi].id][ds[0].pid].pts, qp: +S.act.c.qs[S.qi].pts }; });
  ok('F2.4 speed bonus is its own ledger entry; the learner total is unchanged (question points + bonus)', r.by.answer === r.qp && r.by.bonus > 0 && r.score === r.qp + r.by.bonus && r.sub === r.score, r);
  r = await p.evaluate(() => { const ds = run(mk({ participation: 2 }, { mode: 'first3' })); const a = ans(ds[0].pid, false); return { a, wins: S.wins.length }; });
  ok('F2.5 First-3: a wrong answer earns participation and takes no place', r.a.score === 2 && r.wins === 0, r);
  /* never lose coins */
  r = await p.evaluate(() => { const ds = run(mk({ participation: 1 }, { mode: 'free' }), 1); const pid = ds[0].pid; const s = []; for (let i = 0; i < 4; i++) { s.push(ans(pid, i % 2 === 0, 9000).score); } const neg = S.led.some(x => x.pts < 0); return { s, neg }; });
  ok('F2.6 a learner\'s total never goes down after wrong answers; no negative ledger entry', r.s.every((v, i) => i === 0 || v >= r.s[i - 1]) && !r.neg, r);
  /* safeguards */
  r = await p.evaluate(() => { const ds = run(mk({ participation: 3, partRule: 'meaningful', partMin: 3, partStreak: 4 })); const pid = ds[0].pid; const fast = ans(pid, false, 200); const w = S.subs[S.act.c.qs[S.qi].id][pid].partWhy; return { fast, w }; });
  ok('F2.7 "real attempt": an answer faster than the minimum time earns no participation, and the reason is recorded', r.fast.score === 0 && r.w === 'too fast', r);
  r = await p.evaluate(() => { const ds = run(mk({ participation: 3, partRule: 'meaningful', partMin: 3, partStreak: 4 })); const slow = ans(ds[0].pid, false, 6000); return slow; });
  ok('F2.8 the same wrong answer after a real attempt time earns the participation coins', r.score === 3, r);
  r = await p.evaluate(() => { const ds = run(mk({ participation: 3, partRule: 'meaningful', partMin: 0, partStreak: 2 }, { mode: 'free' }, 6)); const pid = ds[0].pid, out = []; for (let i = 0; i < 3; i++) out.push(ans(pid, false, 9000).score); out.push(ans(pid, true, 9000).score); out.push(ans(pid, false, 9000).score); return out; });
  ok('F2.9 after N wrong answers in a row participation stops; a correct answer starts it again', r[0] === 3 && r[1] === 6 && r[2] === 6 && r[3] > 6 && r[4] >= r[3] + 3, r);
  r = await p.evaluate(() => { const ds = run(mk({ participation: 3, partRule: 'meaningful', partMin: 0, partStreak: 0 }, { mode: 'free' }, 6)); const pid = ds[0].pid; let last = 0; for (let i = 0; i < 6; i++) last = ans(pid, false, 9000).score; return last; });
  ok('F2.10 streak 0 means never stop', r === 18, r);
  r = await p.evaluate(() => { const a = mk({ participation: 3, partRule: 'meaningful', partMin: 0 }); a.c.qs[0] = sampleQ('sa'); const ds = run(a); const pid = ds[0].pid; const q = S.act.c.qs[0]; const e = acSubmit(pid, 'x'); return { e, sc: S.scores[pid], why: (S.subs[q.id][pid] || {}).partWhy }; });
  ok('F2.11 a one-character typed answer earns no participation', r.sc === 0 && r.why === 'answer too short', r);
  r = await p.evaluate(() => { const a = mk({ participation: 3, partRule: 'meaningful', partMin: 3 }); mkSession(a, null, false); S.sim = true; const d = addDev(); d.pid = joinPart('Bot'); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); return ans(d.pid, false).score; });
  ok('F2.12 simulations bypass the rule (their learners answer instantly by design)', r === 3, r);
  /* legacy and defaults */
  r = await p.evaluate(() => { const a = mk({ participation: 3 }); delete a.cap.reward.partRule; const ds = run(a); return ans(ds[0].pid, false, 100).score; });
  ok('F2.13 an activity saved before this feature (no rule stored) keeps paying for every answer', r === 3, r);
  r = await p.evaluate(() => { ACT.newAct({ fam: 'ac', fmt: 'quiz', qt: 'mc' }); const rw = E.act.cap.reward; return { rule: rw.partRule, min: rw.partMin, st: rw.partStreak }; });
  ok('F2.14 a new activity starts with the safeguard (real attempt, 3 s, 4 in a row)', r.rule === 'meaningful' && r.min === 3 && r.st === 4, r);
  /* validation */
  r = await p.evaluate(() => { const a = mk({ participation: 3, partRule: 'meaningful', partMin: 99, partStreak: 2.5 }); const b = mk({ participation: 3, partRule: 'bogus' }); const c = mk({ participation: 5000 }); return { a: actIssues(a), b: actIssues(b), c: actIssues(c) }; });
  ok('F2.15 impossible settings block "Ready": seconds, streak, rule name, size', r.a.some(x => /0 to 60/.test(x)) && r.a.some(x => /0 to 50/.test(x)) && r.b.some(x => /not recognised/.test(x)) && r.c.some(x => /1000/.test(x)), r);
  r = await p.evaluate(() => { const a = mk({ participation: 3, partRule: 'meaningful', partMin: 3, partStreak: 4 }); return actIssues(a).length; });
  ok('F2.16 a valid configuration has no issues', r === 0, r);
  /* teacher UI + learner UI */
  r = await p.evaluate(() => { const a = mk({ participation: 3, partRule: 'every' }); E = { act: a, dirty: false, qo: 0, tab: 'settings' }; V = { v: 'edit' }; renderAll(); const html = document.body.innerHTML; const every = !!document.querySelector('[data-cc="part-rule"]'); const noMin = !/A real attempt takes at least/.test(document.body.innerText); a.cap.reward.partRule = 'meaningful'; renderAll(); return { every, noMin, min: /A real attempt takes at least/.test(document.body.innerText), streak: /wrong answers in a row/.test(document.body.innerText), note: /Coins already earned are never taken away/.test(document.body.innerText) }; });
  ok('F2.17 the editor offers the rule; the seconds and streak fields appear only for "real attempt"', r.every && r.noMin && r.min && r.streak, r);
  r = await p.evaluate(() => { const a = mk({ participation: 3, partRule: 'every' }, { mode: 'free', fb: 'always' }, 3); const ds = run(a); S.prog[ds[0].pid].qi = 0; const q0 = S.act.c.qs[0]; acSubmit(ds[0].pid, q0.opts.find(o => !q0.correct.includes(o.id)).id); renderAll(); return txt(phoneHTML(ds[0])); });
  ok('F2.18 the learner\'s feedback card shows the participation coins separately', /\+3 participation/.test(r), r.slice(0, 300));
  /* results */
  r = await p.evaluate(() => { const a = mk({ participation: 2, partRule: 'every' }, { mode: 'speed', timer: 20, bonus: 10 }, 2); const ds = run(a, 2); ans(ds[0].pid, true); ans(ds[1].pid, false); endSession('teacher'); const rows = RES[0].rows.map(x => x.pts); const csv = CCRel.resultsCsv(RES.slice(0, 1)); renderAll(); const rep = txt(reportHTML(S.rep)); return { rows, head: csv.split('\r\n')[0], first: csv.split('\r\n')[1], rep }; });
  ok('F2.19 the stored results keep correctness, participation and bonus apart', r.rows[0].by.answer > 0 && r.rows[0].by.participation === 2 && r.rows[0].by.bonus > 0 && r.rows[0].auto === r.rows[0].by.answer + 2 + r.rows[0].by.bonus, r.rows);
  ok('F2.20 the CSV has Correctness / Participation / Bonus columns and the report shows the split', /Correctness points,Participation points,Bonus points/.test(r.head) && /participation 2/.test(r.rep) && /bonus/.test(r.rep), { head: r.head, rep: r.rep.slice(0, 400) });
  r = await p.evaluate(() => { const a = mk({ participation: 2, partRule: 'meaningful', partMin: 3 }, {}, 2); const ds = run(a); ans(ds[0].pid, false, 100); endSession('teacher'); return RES[0].rows[0].partWithheld; });
  ok('F2.21 the teacher\'s result row records how many participation awards were withheld', r === 1, r);
  /* teacher adjustment interplay */
  r = await p.evaluate(() => { const ds = run(mk({ participation: 2, partRule: 'every' })); ans(ds[0].pid, false); endSession('teacher'); CCState.adjust(S.parts[0].id, 3, ''); const x = RES[0].rows[0].pts; return x; });
  ok('F2.22 teacher adjustment stays separate from participation', r.by.participation === 2 && r.adj === 3 && r.total === 5, r);
  ok('Z no page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
