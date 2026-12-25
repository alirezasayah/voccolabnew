// Product decision 1: ranking privacy (docs/PRODUCT_DECISIONS.md). Emulated Chromium on localhost; learner phones are the app's own simulated phone frames.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8164, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const p = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function' && window.CCRanking);
  await p.evaluate(() => {
    window.txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    window.mk = (set) => { const a = newAct('ac'); a.title = 'T'; a.instr = 'I'; a.c.qs = [sampleQ('mc'), sampleQ('mc')]; Object.assign(a.set, set || {}); return a; };
    window.run = (a) => { mkSession(a, null, false); const ds = [addDev(), addDev(), addDev()]; ['Aria', 'Bo', 'Cy'].forEach((n, i) => ds[i].pid = joinPart(n)); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); return ds; };
    window.snapshot = (ds) => { const q = S.act.c.qs[S.qi]; const wrong = q.opts.find(o => !q.correct.includes(o.id)).id; acSubmit(ds[0].pid, q.correct[0]); acSubmit(ds[1].pid, q.correct[0]); acSubmit(ds[2].pid, wrong); renderAll(); return ds.map(d => txt(phoneHTML(d))); };
  });
  const OTHERS = /Bo|Cy|Aria/;
  for (const mode of ['timed', 'speed', 'first3']) {
    const off = await p.evaluate((mode) => { const ds = run(mk({ mode, lb: false, comp: true, timer: 0 })); const t = snapshot(ds); return { aria: t[0], cy: t[2] }; }, mode);
    ok(`F1.${mode}.1 ranking OFF: Aria's phone shows no classmate names (${mode})`, !/\b(Bo|Cy)\b/.test(off.aria), off.aria.slice(0, 300));
    ok(`F1.${mode}.2 ranking OFF: no competition panel, rank or leaderboard on the phone`, !/Top 3|Live progress|Rank|Leaderboard|Place/.test(off.aria + off.cy), off.aria.slice(0, 300));
    const on = await p.evaluate((mode) => { const ds = run(mk({ mode, lb: true, comp: true, timer: 0 })); const t = snapshot(ds); return t[0]; }, mode);
    ok(`F1.${mode}.3 ranking ON still shows the live competition panel (${mode})`, /Top 3|Live progress/.test(on), on.slice(0, 300));
  }
  /* own score still visible; end of activity */
  const done = await p.evaluate(() => { const ds = run(mk({ mode: 'timed', lb: false, timer: 0 })); snapshot(ds); endSession('teacher'); renderAll(); return { a: txt(phoneHTML(ds[0])), c: txt(phoneHTML(ds[2])) }; });
  ok('F1.4 OFF at the end: learner sees own score and correct count only', /Your score/.test(done.a) && /Correct answers/.test(done.a) && !/Your rank|Leaderboard/.test(done.a) && !/\b(Bo|Cy)\b/.test(done.a), done.a.slice(0, 300));
  const doneOn = await p.evaluate(() => { const ds = run(mk({ mode: 'timed', lb: true, timer: 0 })); snapshot(ds); endSession('teacher'); renderAll(); return txt(phoneHTML(ds[0])); });
  ok('F1.5 ON at the end: rank and public leaderboard with names and scores', /Your rank/.test(doneOn) && /Leaderboard/.test(doneOn) && /Bo/.test(doneOn), doneOn.slice(0, 300));
  /* feedback rank per question */
  const fbk = await p.evaluate(() => { const r = {}; for (const lb of [false, true]) { const a = mk({ mode: 'timed', lb, timer: 0 }); const ds = run(a); const q = S.act.c.qs[S.qi]; acSubmit(ds[0].pid, q.correct[0]); acSubmit(ds[1].pid, q.correct[0]); acSubmit(ds[2].pid, q.correct[0]); closeQ(); S.qState = 'revealed'; renderAll(); r[lb ? 'on' : 'off'] = txt(phoneHTML(ds[0])); } return r; });
  ok('F1.6 per-question feedback shows "Rank" only when ranking is ON', !/Rank #/.test(fbk.off) && /Rank #/.test(fbk.on), { off: fbk.off.slice(0, 250), on: fbk.on.slice(0, 250) });
  /* result strip event */
  const ev = await p.evaluate(() => { const out = {}; for (const lb of [false, true]) { const ds = run(mk({ mode: 'timed', lb, timer: 0 })); snapshot(ds); endSession('teacher'); const g = CCLive.gxScan({ dev: { pid: ds[0].pid }, gx: null }); out[lb ? 'on' : 'off'] = g && g.res; } return out; });
  ok('F1.7 OFF: the "finished 1st of 3 / Victory" event carries no rank, tie or winner', ev.off && ev.off.rank === null && ev.off.tie === false && ev.off.winner === false && ev.off.score >= 0, ev.off);
  ok('F1.8 ON: the event still carries rank and winner', ev.on && ev.on.rank === 1 && ev.on.winner === true, ev.on);
  const strip = await p.evaluate(() => { const ds = run(mk({ mode: 'timed', lb: false, timer: 0 })); snapshot(ds); endSession('teacher'); const g = CCLive.gxScan({ dev: { pid: ds[0].pid }, gx: null }); const box = document.createElement('div'); document.body.appendChild(box); if (window.CCGam && CCGam.result) { CCGam.result(g); } return document.body.innerText.includes('finished 1st') || document.body.innerText.includes('Victory'); });
  ok('F1.9 OFF: no victory/placing text appears on screen', strip === false, strip);
  const stripOn = await p.evaluate(() => { const ds = run(mk({ mode: 'timed', lb: true, timer: 0 })); snapshot(ds); endSession('teacher'); const g = CCLive.gxScan({ dev: { pid: ds[0].pid }, gx: null }); CCGam.result(g); return /finished 1st|Victory/.test(document.body.innerText); });
  ok('F1.9b (control) ON: the same strip does show the placing, so F1.9 can fail', stripOn === true, stripOn);
  /* teacher keeps everything */
  const teach = await p.evaluate(() => { const ds = run(mk({ mode: 'timed', lb: false, timer: 0 })); snapshot(ds); const live = txt(liveAC()); endSession('teacher'); const rep = txt(reportHTML(S.rep)); return { live, rep, res: RES[0].rows.map(r => r.name + ':' + r.a) }; });
  ok('F1.10 teacher live view still lists every learner with score and rank while ranking is OFF', /Aria/.test(teach.live) && /Bo/.test(teach.live) && /Cy/.test(teach.live) && /correct/.test(teach.live), teach.live.slice(0, 300));
  ok('F1.11 teacher report and stored results keep every learner and score', /Aria/.test(teach.rep) && /Cy/.test(teach.rep) && teach.res.length === 3, teach);
  /* editor wording */
  const ed = await p.evaluate(() => { const a = mk({ lb: false }); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; renderAll(); const off = document.querySelector('[data-cc="lb-note"]').innerText; a.set.lb = true; renderAll(); return { off, on: document.querySelector('[data-cc="lb-note"]').innerText }; });
  ok('F1.12 the editor explains both states in plain words', /only their own score/.test(ed.off) && /You always see the full ranking/.test(ed.off) && /public leaderboard/.test(ed.on), ed);
  /* other activity types untouched */
  const other = await p.evaluate(() => { const a = LIB.find(x => x.fmt == 'interview' && x.status == 'ready') || LIB.find(x => x.fam != 'ac' && x.status == 'ready'); mkSession(clone(a), null, false); const d = addDev(); d.pid = joinPart('Dee'); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); renderAll(); return txt(phoneHTML(d)).length > 20; });
  ok('F1.13 non-quiz activities still render for learners', other);
  ok('Z no page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
