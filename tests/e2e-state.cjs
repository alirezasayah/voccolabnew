// Phase 3 state ownership (docs/PRODUCT_AUDIT.md L5/L6/R2/A1 residue; docs/STATE_ARCHITECTURE.md). Two tabs of one emulated Chromium profile on localhost.
// Not real devices. "Two tabs editing at the same moment" is produced with CCState.paused (a diagnostic hook that stops one tab from following the other).
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8163, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 5000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(100); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
  const mk = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function' && window.CCState); return p; };
  const A = await mk(), B = await mk();
  const modal = p => p.evaluate(() => { const m = document.getElementById('ccrelModal'); return m ? m.innerText : ''; });
  const click = (p, label) => p.evaluate(l => { const b = [...document.querySelectorAll('#ccrelModal button')].find(x => x.innerText.trim() == l); if (b) b.click(); return !!b; }, label);
  const ids = await A.evaluate(() => LIB.filter(a => !(a.fam == 'ac' && a.status == 'ready')).slice(0, 4).map(a => a.id));
  const [X, Y, W, Q] = ids;
  const title = (p, id) => p.evaluate(i => (LIB.find(a => a.id == i) || {}).title || null, id);
  const stored = (p, id) => p.evaluate(i => { const l = JSON.parse(localStorage.getItem('cc2_lib')); const a = l.find(x => x.id == i); return a ? a.title : null; }, id);
  const storedTitles = p => p.evaluate(() => JSON.parse(localStorage.getItem('cc2_lib')).map(a => a.title));
  const edit = (p, id, t) => p.evaluate(([i, t]) => { const a = LIB.find(x => x.id == i); a.title = t; saveLib(); }, [id, t]);
  const pause = (p, v) => p.evaluate(v => { CCState.paused = v; }, v);

  /* ---------- 3.1 multi-tab library ---------- */
  ok('S0 fixtures: four other sample activities and two tabs loaded', ids.length === 4, ids);
  await B.evaluate(() => { ACT.newAct({ fam: 'ac', fmt: 'quiz', qt: 'mc' }); const a = E.act; a.title = 'Made in B'; a.instr = 'x'; a.c.qs[0].text = 'q'; a.c.qs[0].opts[0].t = 'a'; a.c.qs[0].opts[1].t = 'b'; a.c.qs[0].correct = [a.c.qs[0].opts[0].id]; E.dirty = true; window.__newId = a.id; commit('ready'); });
  const nid = await B.evaluate(() => window.__newId);
  ok('S1.1 an idle tab follows a save made in another tab (no reload)', !!await until(async () => (await title(A, nid)) === 'Made in B'), await title(A, nid));

  await pause(B, true);
  await edit(A, X, 'X from A'); await edit(B, Y, 'Y from B');
  ok('S1.2 edits to DIFFERENT activities in two tabs both survive in storage', (await stored(A, X)) === 'X from A' && (await stored(A, Y)) === 'Y from B', [await stored(A, X), await stored(A, Y)]);
  ok('S1.3 the tab that saved last holds both changes in memory too', (await title(B, X)) === 'X from A' && (await title(B, Y)) === 'Y from B');
  await pause(B, false);
  ok('S1.4 the other tab follows and also shows both', !!await until(async () => (await title(A, Y)) === 'Y from B'));

  /* same activity edited in both */
  await pause(B, true);
  await edit(A, X, 'X edit A'); await edit(B, X, 'X edit B');
  const tt = await storedTitles(A);
  ok('S2.1 same activity edited in both tabs: neither version is lost', tt.includes('X edit A') && tt.includes('X edit B (my changes)'), tt.filter(t => /^X/.test(t)));
  const m1 = await modal(B);
  ok('S2.2 the tab that lost the race is told what happened, in plain words', /Another tab changed the activity/.test(m1) && /X edit B \(my changes\)/.test(m1) && /Keep both/.test(m1), m1);
  ok('S2.3 "Use my version instead" makes this tab\'s version the main one and keeps the other as a copy', await click(B, 'Use my version instead') && (await until(async () => (await stored(B, X)) === 'X edit B')) && (await storedTitles(B)).includes('X edit A (other tab)'), await storedTitles(B));
  await click(B, 'OK'); await pause(B, false);

  /* edit vs delete */
  await pause(B, true);
  await A.evaluate(i => { ACT.delAct({ id: i }); }, Y);
  await edit(B, Y, 'Y edited while deleted elsewhere');
  ok('S3.1 edited here, deleted in the other tab: the edited version is kept and the teacher is told', (await stored(B, Y)) === 'Y edited while deleted elsewhere' && /deleted the activity/.test(await modal(B)), await modal(B));
  await click(B, 'OK'); await pause(B, false); await sleep(600);
  await pause(B, true);
  await edit(A, Y, 'Y edited in A'); await B.evaluate(i => { ACT.delAct({ id: i }); }, Y);
  ok('S3.2 deleted here, edited in the other tab: it is kept and the teacher is told', (await stored(B, Y)) === 'Y edited in A' && /you deleted/i.test((await modal(B)).replace(/<[^>]+>/g, '')), await modal(B));
  await click(B, 'OK'); await pause(B, false); await sleep(600);

  /* a plain delete must not be undone by another tab's later save (audit L5/L6) */
  await pause(B, true);
  await A.evaluate(i => { ACT.delAct({ id: i }); }, W);
  await edit(B, Q, 'Q renamed in B');
  ok('S3.3 an activity deleted in one tab is NOT resurrected by a save from another tab', (await stored(B, W)) === null && (await stored(B, Q)) === 'Q renamed in B', [await stored(B, W), await stored(B, Q)]);
  await pause(B, false);
  ok('S3.4 and the other tab keeps it deleted', (await title(A, W)) === null);

  /* open editor with unsaved changes is never overwritten by another tab */
  const Q2 = await A.evaluate(() => LIB.filter(a => !(a.fam == 'ac' && a.status == 'ready'))[0].id);
  await A.evaluate(i => { ACT.editAct({ id: i }); E.act.title = 'typed but unsaved'; E.dirty = true; renderAll(); }, Q2);
  await B.evaluate(() => { ACT.newAct({ fam: 'ac', fmt: 'quiz', qt: 'mc' }); const a = E.act; a.title = 'Second made in B'; a.instr = 'x'; a.c.qs[0].text = 'q'; a.c.qs[0].opts[0].t = 'a'; a.c.qs[0].opts[1].t = 'b'; a.c.qs[0].correct = [a.c.qs[0].opts[0].id]; E.dirty = true; commit('ready'); });
  await sleep(900);
  const d1 = await A.evaluate(() => ({ t: E.act.title, dirty: E.dirty, bar: !!document.getElementById('ccstatebar') || window.CCState.banner }));
  ok('S4.1 a tab with unsaved editor changes keeps them when another tab saves, and says the library changed', d1.t === 'typed but unsaved' && d1.dirty && d1.bar, d1);
  await A.evaluate(() => { commit(E.act.status); });
  const after = await storedTitles(A);
  ok('S4.2 saving then merges: both the typed edit and the other tab\'s new activity are stored', after.includes('typed but unsaved') && after.includes('Second made in B'), after.slice(-6));
  await A.evaluate(() => { V = { v: 'lib' }; E = null; renderAll(); });

  /* defaults filled in lazily (pmOf / capOf / preOf) are not an edit: no false conflict */
  await pause(A, true);
  await edit(B, Q, 'Q renamed again in B');
  await A.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); delete a.pre; mkSession(a, null, true); S = null; DEV = []; saveLib(); });
  const fc = await modal(A);
  ok('S4.3 defaults the app fills in when it launches something are not mistaken for a conflicting edit', !/Two tabs edited/.test(fc) && (await stored(A, Q)) === 'Q renamed again in B', fc.slice(0, 200));
  await pause(A, false); await sleep(400);

  /* decks */
  await pause(B, true);
  await A.evaluate(() => { DECKS.push({ id: 'dk_A1', name: 'Deck from A', desc: '', cards: [] }); saveDecks(); });
  await B.evaluate(() => { DECKS.push({ id: 'dk_B1', name: 'Deck from B', desc: '', cards: [] }); saveDecks(); });
  const dk = await B.evaluate(() => JSON.parse(localStorage.getItem('cc2_decks')).map(d => d.id));
  ok('S5.1 decks added in two tabs at once are both kept', dk.includes('dk_A1') && dk.includes('dk_B1'), dk);
  await pause(B, false);

  /* results */
  const fin = (p, nm) => p.evaluate(nm => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); mkSession(clone(a), null, false); const d = addDev(); d.pid = joinPart(nm); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); endSession('teacher'); return S.id; }, nm);
  await pause(B, true);
  const ra = await fin(A, 'Ann'), rb = await fin(B, 'Ben');
  const rs = await B.evaluate(() => JSON.parse(localStorage.getItem('cc2_res')).map(r => r.id));
  ok('S6.1 results saved by two tabs at the same time are both kept', rs.includes(ra) && rs.includes(rb), { rs, ra, rb });
  await pause(B, false);
  ok('S6.2 and the other tab shows both', !!await until(async () => A.evaluate(([x, y]) => RES.some(r => r.id == x) && RES.some(r => r.id == y), [ra, rb])));

  /* ---------- 3.2 results consistency ---------- */
  const P = await mk();
  await P.evaluate(() => { window.plan = () => { if (S && S.phase != 'done') endSession('teacher'); ACT.plNew(); const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready' && x.c.qs.length >= 2); ACT.plAdd({ id: a.id }); ACT.plCreate(); window.ds = [addDev(), addDev(), addDev()]; ds.forEach((d, i) => d.pid = joinPart('L' + (i + 1), true)); ACT.plStart(); startSession(); for (let i = 0; i < 4 && S.stage != 'active'; i++) nextStage(); V = { v: 'cc' }; renderAll(); return ds.map(d => d.pid); }; });
  const pids = await P.evaluate(() => plan());
  const live0 = await P.evaluate(([a, b, c]) => { acSubmit(a, S.act.c.qs[S.qi].correct[0]); const q = S.act.c.qs[S.qi]; const wrong = q.opts.find(o => !q.correct.includes(o.id)).id; acSubmit(b, wrong); return { a: S.scores[a], b: S.scores[b] }; }, pids);
  await P.evaluate(([a]) => { PLD.pts = 5; ACT.plPts({ s: 1, id: a }); }, pids);
  const live1 = await P.evaluate(([a]) => ({ score: S.scores[a], tot: plTotal(a), br: CCState.breakdown(a), led: S.led.filter(x => x.pid == a).map(x => x.type) }), pids);
  ok('R1.1 live: +5 is in the live score, the Control Center total and the ledger', live1.score === live0.a + 5 && live1.tot === live1.score && live1.br.adj === 5 && live1.br.auto === live0.a && live1.led.includes('teacher'), { live0, live1 });
  await P.evaluate(() => endSession('teacher'));
  const end1 = await P.evaluate(([a]) => { const row = RES[0].rows.find(r => r.pid == a); const l = RES[0].rep.learners.find(x => x.id == a); const st = JSON.parse(localStorage.getItem('cc2_res'))[0].rows.find(r => r.pid == a); return { a: row.a, pts: row.pts, repScore: l.score, repAdj: l.adj, stored: st.pts, pl: PL.pts[a] }; }, pids);
  ok('R2.1 at the end the stored Results row, the report and Control Center agree, with earned and adjusted kept apart', end1.a === live1.score && end1.pts.total === live1.score && end1.pts.adj === 5 && end1.pts.auto === live0.a && end1.repScore === live1.score && end1.repAdj === 5 && end1.pl === live1.score && end1.stored.adj === 5, end1);
  await P.evaluate(([a, b]) => { PLD.pts = 4; ACT.plPts({ s: 1, id: a }); PLD.pts = 2; ACT.plPts({ s: -1, id: a }); PLD.pts = 9; ACT.plPts({ s: -1, id: b }); }, pids);
  const late = await P.evaluate(([a, b]) => { const g = (id) => { const row = RES[0].rows.find(r => r.pid == id), st = JSON.parse(localStorage.getItem('cc2_res'))[0].rows.find(r => r.pid == id); return { live: S.scores[id], pl: plTotal(id), row: row.a, rowTot: row.pts.total, rowAdj: row.pts.adj, rowAuto: row.pts.auto, stored: st.a, rep: RES[0].rep.learners.find(x => x.id == id).score }; }; return { a: g(a), b: g(b), log: RES[0].adjustments.map(x => x.pts) }; }, pids);
  ok('R2.2 +4 then −2 after the activity ended reach the score, Control Center total, Results row (memory and storage) and report', [late.a.live, late.a.pl, late.a.row, late.a.rowTot, late.a.stored, late.a.rep].every(v => v === live1.score + 2) && late.a.rowAdj === 7 && late.a.rowAuto === live0.a, late);
  ok('R2.3 removing more points than a learner has stops at zero (nothing negative, nothing logged)', [late.b.live, late.b.pl, late.b.row, late.b.stored, late.b.rep].every(v => v === 0) && late.b.rowAdj === 0, late.b);
  ok('R2.4 every adjustment is logged (who, when, amount) in the Results row', late.log.length === 2 && late.log.includes(4) && late.log.includes(-2), late.log);
  const csv = await P.evaluate(() => CCRel.resultsCsv(RES));
  ok('R3.1 the CSV has separate Earned / Teacher adjustment / Total columns and an adjustment log', /Earned points,Teacher adjustment,Total points/.test(csv) && /,adjustment,/.test(csv), csv.split('\n').slice(0, 4));
  const rank = await P.evaluate(() => { const r = RES[0].rows.slice().sort((x, y) => y.pts.total - x.pts.total).map(x => x.pts.total); return { r, s: S.parts.map(p => S.scores[p.id]).sort((a, b) => b - a) }; });
  ok('R3.2 ranking from the stored row equals ranking from the live scores', JSON.stringify(rank.r) === JSON.stringify(rank.s), rank);
  const view = await P.evaluate(() => { V = { v: 'res' }; renderAll(); return document.body.innerText; });
  ok('R3.3 the Results screen shows "earned +N teacher" next to an adjusted score', /\d+ earned \+\d+ teacher/.test(view), view.slice(0, 300));
  await P.reload(); await P.waitForFunction(() => typeof mkSession == 'function');
  const reload = await P.evaluate(([a]) => { const row = RES[0].rows.find(r => r.pid == a); return { a: row.a, adj: row.pts.adj, log: RES[0].adjustments.length }; }, pids);
  ok('R4.1 after a reload the adjustment, the total and the log are still there', reload.a === live1.score + 2 && reload.adj === 7 && reload.log === 2, reload);
  const nonAc = await P.evaluate(() => { const a = LIB.find(x => x.fmt == 'interview' && x.status == 'ready') || LIB.find(x => x.fam != 'ac' && x.status == 'ready'); mkSession(clone(a), null, false); const d = addDev(); d.pid = joinPart('N1'); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); CCState.adjust(S.parts[0].id, 3, 'participation'); endSession('teacher'); CCState.adjust(S.parts[0].id, 2, 'late'); const r = RES[0].rows[0]; return { pts: r.pts, a: r.a, fam: S.act.fam }; });
  ok('R5.1 activities without a numeric score still carry the ledger split (earned / adjustment / total)', nonAc.pts && nonAc.pts.adj === 5 && nonAc.pts.total === 5 && nonAc.pts.auto === 0, nonAc);

  /* ---------- 3.3 session ownership ---------- */
  const O = await mk();
  const own0 = await O.evaluate(() => { ACT.launchAct({ id: LIB.find(x => x.fam == 'ac' && x.status == 'ready').id }); ACT.createSession(); return { o: CCState.owner(), id: S && S.id }; });
  ok('O1.1 the session owner is explicit (class, id, code, tab)', own0.o.kind === 'class' && own0.o.id === own0.id && !!own0.o.code && !!own0.o.tab, own0);
  await O.evaluate(() => { const d = addDev(); d.pid = joinPart('Zed'); });
  await O.evaluate(() => { ACT.tryAct({ id: LIB.find(x => x.fam == 'ac' && x.status == 'ready').id }); });
  const g1 = await O.evaluate(() => ({ id: S.id, prev: !!S.preview, owner: CCState.owner().kind })); const gm = await modal(O);
  ok('O2.1 Preview while a class is running asks first and does not replace it', /A class is still running/.test(gm) && !g1.prev && g1.owner === 'class', { gm, g1 });
  await click(O, 'Keep the current class');
  ok('O2.2 "Keep" leaves the class and its learners untouched', await O.evaluate(() => !S.preview && S.parts.length === 1 && S.parts[0].name === 'Zed'));
  await O.evaluate(() => { V = { v: 'sim', sim: simCfg(LIB.find(x => x.fam == 'ac' && x.status == 'ready')) }; ACT.startSimGo(); });
  ok('O2.3 starting a simulation while a class is running asks first too', /A class is still running/.test(await modal(O)) && await O.evaluate(() => !S.sim));
  await click(O, 'Keep the current class');
  await O.evaluate(() => { ACT.tryAct({ id: LIB.find(x => x.fam == 'ac' && x.status == 'ready').id }); });
  await click(O, 'End it, save results and continue');
  const g2 = await O.evaluate(() => ({ owner: CCState.owner().kind, res: RES[0] && RES[0].rows.some(r => r.name == 'Zed') }));
  ok('O2.4 choosing "End it" saves the class results first, then the preview starts', g2.owner === 'preview' && g2.res, g2);
  await O.evaluate(() => { endSession('teacher'); V = { v: 'lib' }; renderAll(); });

  /* lease across tabs */
  const T1 = await mk(), T2 = await mk();
  await T1.evaluate(() => { ACT.launchAct({ id: LIB.find(x => x.fam == 'ac' && x.status == 'ready').id }); ACT.createSession(); const d = addDev(); d.pid = joinPart('Kim'); CCState.beat(); });
  const seen = await until(() => T2.evaluate(() => !!CCRel.otherTab()), 3000);
  ok('O3.1 a second tab can see that another tab is running a class', !!seen);
  await T2.evaluate(() => { ACT.launchAct({ id: LIB.find(x => x.fam == 'ac' && x.status == 'ready').id }); ACT.createSession(); });
  const lm = await modal(T2);
  ok('O3.2 starting a class in the second tab warns first', /Another tab is running a class/.test(lm) && await T2.evaluate(() => !S), lm);
  await click(T2, 'Cancel');
  ok('O3.3 Cancel starts nothing', await T2.evaluate(() => !S));
  await T2.evaluate(() => { ACT.launchAct({ id: LIB.find(x => x.fam == 'ac' && x.status == 'ready').id }); ACT.createSession(); }); await click(T2, 'Start here anyway');
  ok('O3.4 "Start here anyway" starts it (the choice stays with the teacher)', await T2.evaluate(() => !!S && !S.preview));
  await T2.evaluate(() => { if (S) endSession('teacher'); S = null; });
  await T1.evaluate(() => { endSession('teacher'); CCState.beat(); });
  const lz = await until(() => T2.evaluate(() => !CCRel.otherTab()), 4000);
  ok('O3.5 the lease is released when the class ends', !!lz, await T2.evaluate(() => localStorage.getItem('cc_lease')));

  /* stale input after a session was replaced */
  const stale = await O.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); mkSession(clone(a), null, false); const d = addDev(); const old = d.pid = joinPart('Old'); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); endSession('teacher'); mkSession(clone(a), null, false); const d2 = addDev(); d2.pid = joinPart('New'); startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); let r, err = null; try { r = acSubmit(old, S.act.c.qs[S.qi].correct[0]); } catch (e) { err = e.message; } return { err, r: String(r), scores: JSON.stringify(S.scores), led: S.led.length }; });
  ok('O4.1 an answer from a learner of an earlier session cannot score in the new one', !stale.err && !/"p_/.test(stale.scores.replace(/"p_\w+":0/g, '')) && stale.led === 0, stale);

  ok('Z no uncaught page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
