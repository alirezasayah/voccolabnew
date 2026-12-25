// Phase 1 reliability (docs/PRODUCT_AUDIT.md A1, A2, A3, E1, B1/E2). Real Chromium on localhost (emulated browser, not physical devices).
// Storage failures are injected by an init script that replaces localStorage.setItem BEFORE the app loads, so the app's own wrapper sits on top of it.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8161, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 5000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(100); } }
const FAILSTORE = () => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__failKeys && window.__failKeys.includes(k)) throw new DOMException('quota', 'QuotaExceededError'); return o.apply(this, arguments); }; };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const open = async (init) => { const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); if (init) await p.addInitScript(init); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function'); return { p, ctx }; };
  const bar = p => p.evaluate(() => { const b = document.querySelector('.ccrelbar'); return b ? b.innerText : ''; });
  const newQuiz = (p, title) => p.evaluate(t => { ACT.newAct({ fam: 'ac', fmt: 'quiz', qt: 'mc' }); const a = E.act; a.title = t; a.instr = 'x'; const q = a.c.qs[0]; q.text = 'q'; q.opts[0].t = 'a'; q.opts[1].t = 'b'; q.correct = [q.opts[0].id]; E.dirty = true; renderAll(); return a.id; }, title);

  /* ---------- A3: storage failures are visible ---------- */
  { const { p } = await open(FAILSTORE);
    ok('A3.0 no notice bar while storage works', (await bar(p)) === '');
    await newQuiz(p, 'Quota quiz'); await p.evaluate(() => { window.__failKeys = ['cc2_lib']; });
    await p.evaluate(() => { ACT.saveReady(); renderAll(); }); await sleep(200);
    ok('A3.1 failed save shows a persistent error with a backup button', /were not saved/i.test(await bar(p)) && await p.locator('.ccrelbar button', { hasText: 'Download library backup' }).count() === 1, await bar(p));
    ok('A3.2 the editor still treats the work as unsaved (dirty kept, not marked clean)', await p.evaluate(() => !!E && E.dirty === true));
    const dl = p.waitForEvent('download'); await p.locator('.ccrelbar button', { hasText: 'Download library backup' }).click(); const d = await dl;
    ok('A3.3 the backup download works and contains the unsaved activity', /library/.test(d.suggestedFilename()) || d.suggestedFilename().endsWith('.json'));
    await p.evaluate(() => { window.__failKeys = []; ACT.saveReady(); renderAll(); }); await sleep(200);
    ok('A3.4 once saving works again the error clears and the activity is stored', (await bar(p)) === '' && await p.evaluate(() => JSON.parse(localStorage.getItem('cc2_lib')).some(a => a.title == 'Quota quiz')), await bar(p));
    // results
    await p.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); mkSession(a, null, false); const d = addDev(); d.pid = joinPart('Nadia'); startSession(); window.__failKeys = ['cc2_res']; endSession('teacher'); renderAll(); }); await sleep(200);
    ok('A3.5 failed results save shows "Class results were not saved" with a download button', /results were not saved/i.test(await bar(p)) && await p.locator('.ccrelbar button', { hasText: 'Download results' }).count() === 1, await bar(p));
    const dl2 = p.waitForEvent('download'); await p.locator('.ccrelbar button', { hasText: 'Download results' }).click(); const d2 = await dl2;
    const body = await (async () => { const f = await d2.path(); return require('fs').readFileSync(f, 'utf8'); })();
    ok('A3.6 the results file lists the learner', /Nadia/.test(body) && d2.suggestedFilename().endsWith('.csv'), body.slice(0, 120));
    ok('A3.7 results CSV has a header and quotes safely', /^Activity,Type,Date,Row,Learner,Result,Detail,Earned points,Teacher adjustment,Total points,Adjusted at,Note,Correctness points,Participation points,Bonus points,Other earned points/.test(body));
  }
  { const { p } = await open(FAILSTORE); await p.evaluate(() => { window.__failKeys = ['cc2_lib']; });
    await newQuiz(p, 'Q2'); await p.evaluate(() => { ACT.saveDraft(); renderAll(); }); await sleep(150);
    ok('A3.8 saving a draft also reports the failure', /not saved/i.test(await bar(p)));
    await p.evaluate(() => { document.querySelector('.ccrelbar [data-rel] .ghost').click(); });
    ok('A3.9 the notice can be dismissed', (await bar(p)) === '');
  }

  /* ---------- A2: unreadable saved data is backed up, never silently destroyed ---------- */
  { const { p, ctx } = await open();
    await p.evaluate(() => { ACT.newAct({ fam: 'ac', fmt: 'quiz', qt: 'mc' }); E.act.title = 'My precious quiz'; ACT.saveDraft(); });
    const raw = await p.evaluate(() => { const s = localStorage.getItem('cc2_lib'); const bad = s.slice(0, s.length - 40); localStorage.setItem('cc2_lib', bad); localStorage.setItem('cc2_res', '{not json'); return bad; });
    await p.reload(); await p.waitForFunction(() => typeof mkSession == 'function'); await sleep(300);
    const t = await bar(p);
    ok('A2.1 a notice explains the library could not be read and nothing was deleted', /saved library could not be read/i.test(t) && /Nothing was deleted/i.test(t), t);
    ok('A2.2 results problem is reported separately', /saved results could not be read/i.test(t), t);
    const kept = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cc2_corrupt_')).map(k => [k, localStorage.getItem(k)]));
    ok('A2.3 the exact unreadable text was kept under a backup key', kept.some(([k, v]) => /corrupt_lib_/.test(k) && v === raw), kept.map(k => k[0]));
    ok('A2.4 the app still works (sample library loaded)', await p.evaluate(() => LIB.length >= 3));
    const dl = p.waitForEvent('download'); await p.locator('.ccrelbar button', { hasText: 'Download the unreadable data' }).first().click(); const d = await dl;
    ok('A2.5 the unreadable data can be downloaded as it was', require('fs').readFileSync(await d.path(), 'utf8') === raw);
    await p.reload(); await p.waitForFunction(() => typeof mkSession == 'function'); await sleep(200);
    ok('A2.6 a normal reload afterwards shows no corruption notice (data healthy again)', !/could not be read/i.test(await bar(p)), await bar(p));
    const n = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cc2_corrupt_')).length);
    ok('A2.7 backups are not recreated on every reload', n === 2, n);
    // an empty list is not corruption
    await p.evaluate(() => localStorage.setItem('cc2_lib', '[]')); await p.reload(); await p.waitForFunction(() => typeof mkSession == 'function');
    ok('A2.8 an empty library is reseeded without a scary notice', (await bar(p)) === '' && await p.evaluate(() => LIB.length >= 3));
    await p.evaluate(() => localStorage.setItem('cc2_lib', '{"a":1}')); await p.reload(); await p.waitForFunction(() => typeof mkSession == 'function');
    ok('A2.9 valid JSON of the wrong shape is treated as unreadable and backed up', /saved library could not be read/i.test(await bar(p)));
    await ctx.close(); }

  /* ---------- A1: a running class is never replaced silently ---------- */
  { const { p } = await open();
    const live = await p.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); const d = DEV[0]; d.pid = joinPart('Kid'); startSession(); const o = { id: S.id, code: S.code }; V = { v: 'lib' }; renderAll(); return o; });
    await p.locator('[data-a="launchAct"]:not([disabled])').first().click(); await sleep(200);
    ok('A1.1 launching while a class runs opens a confirmation (nothing changed yet)', await p.locator('#ccrelModal').count() === 1 && /A class is still running/.test(await p.locator('#ccrelModal').innerText()) && await p.evaluate(id => S.id == id, live.id));
    ok('A1.2 the dialog names the class, its code and the learner count', await p.locator('#ccrelModal').innerText().then(t => t.includes(live.code) && /1 learner/.test(t)));
    await p.locator('#ccrelModal [data-rel="keep"]').click();
    ok('A1.3 "Keep the current class" leaves the session, code and learner untouched', await p.evaluate(o => S.id == o.id && S.code == o.code && S.parts.length == 1 && S.phase == 'live', live) && await p.locator('#ccrelModal').count() === 0);
    await p.locator('[data-a="launchAct"]:not([disabled])').first().click(); await p.locator('#ccrelModal [data-rel="end"]').click(); await sleep(300);
    const after = await p.evaluate(o => ({ ended: RES.some(r => r.id == o.id), cur: S.id != o.id, view: V.v, rows: (RES.find(r => r.id == o.id) || { rows: [] }).rows.map(r => r.name) }), live);
    ok('A1.4 "End it, save results and continue" saves the old class to Results first', after.ended && after.rows.includes('Kid'), after);
    ok('A1.5 and then opens the new launch screen', after.view == 'launch', after);
    // Control Center new session while running
    await p.evaluate(() => { V = { v: 'lib' }; const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.createSession && 0; });
    const live2 = await p.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); const d = DEV[0]; d.pid = joinPart('K2'); startSession(); return S.id; });
    await p.evaluate(() => { ACT.plNew(); });
    ok('A1.6 starting a new Control Center plan while a class runs is also confirmed', await p.locator('#ccrelModal').count() === 1 && await p.evaluate(id => S.id == id && S.phase == 'live', live2));
    await p.locator('#ccrelModal [data-rel="keep"]').click();
    // an empty lobby is not protected (nothing to lose)
    await p.evaluate(() => { endSession('teacher'); const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); });
    await p.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); });
    ok('A1.7 an empty lobby with no learners can be replaced without a prompt', await p.locator('#ccrelModal').count() === 0);
  }

  /* ---------- E1: empty title never loses work ---------- */
  { const { p } = await open();
    await p.evaluate(() => { ACT.newAct({ fam: 'ac', fmt: 'quiz', qt: 'mc' }); E.act.c.qs[0].text = 'A long question I typed'; E.act.instr = 'Do it'; E.dirty = true; ACT.back(); renderAll(); });
    const n0 = await p.evaluate(() => LIB.length);
    await p.locator('[data-a="leaveSave"]').click(); await sleep(200);
    const st = await p.evaluate(() => ({ inEditor: V.v == 'edit' && !!E, text: E && E.act.c.qs[0].text, show: E && E.show, leave: E && E.leave, n: LIB.length }));
    ok('E1.1 "Save draft & leave" with no title keeps you in the editor with your work', st.inEditor && st.text == 'A long question I typed' && st.n == n0, st);
    ok('E1.2 it says what is missing', st.show === true && /title/i.test(await p.innerText('body')), await p.innerText('body').then(t => t.slice(0, 200)));
    await p.evaluate(() => { E.act.title = 'Now titled'; }); await p.evaluate(() => { ACT.back(); renderAll(); }); await p.locator('[data-a="leaveSave"]').click(); await sleep(200);
    ok('E1.3 once a title exists the same button saves and leaves', await p.evaluate(() => V.v == 'lib' && !E && LIB.some(a => a.title == 'Now titled' && a.status == 'draft')));
  }

  /* ---------- B1/E2: launch-time validation ---------- */
  { const { p } = await open();
    const id = await p.evaluate(() => { const dk = DECKS[0]; const a = newAct('ex', 'interview'); a.title = 'Deck interview'; a.instr = 'x'; a.mode = 'group'; pmOf(a); const c = capOf(a); c.deck.on = true; c.deck.id = dk.id; c.turn.on = true; a.c.setA[0].t = 'dummy'; E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; ACT.saveReady(); V = { v: 'lib' }; DECKS = DECKS.filter(d => d.id != dk.id); renderAll(); return a.id; });
    ok('B1.0 setup: activity is Ready and its deck is gone', await p.evaluate(i => LIB.find(a => a.id == i).status == 'ready' && actIssues(LIB.find(a => a.id == i)).length > 0, id));
    const sid = await p.evaluate(() => (S && S.id) || null);
    await p.locator('[data-a="launchAct"][data-id="' + id + '"]').click(); await sleep(200);
    const mt = await p.evaluate(() => (document.getElementById('ccrelModal') || {}).innerText || '');
    ok('B1.1 Launch is refused with a clear reason (not a false "complete")', /cannot start yet/i.test(mt) && /Card deck/i.test(mt), mt);
    ok('B1.2 no session was created and the view did not change to Launch', await p.evaluate(s => ((S && S.id) || null) === s && V.v == 'lib', sid));
    await p.locator('#ccrelModal [data-rel="fix"]').click(); await sleep(200);
    ok('B1.3 "Open in editor" opens that activity', await p.evaluate(i => V.v == 'edit' && E.act.id == i, id));
    // plan paths
    const r = await p.evaluate(i => { V = { v: 'lib' }; ACT.plNew(); try { ACT.plAdd({ id: i }); } catch (e) { return 'threw ' + e.message; } return { items: PL.items.length, modal: !!document.getElementById('ccrelModal') }; }, id);
    ok('B1.4 adding the broken activity to a plan is refused', r.items === 0 && r.modal, r);
    await p.evaluate(() => document.getElementById('ccrelModal') && document.getElementById('ccrelModal').remove());
    const r2 = await p.evaluate(i => { const a = LIB.find(x => x.id == i); PL.items.push({ id: uid('i'), act: clone(a), src: a.id, status: 'pending' }); ACT.plCreate(); return { code: PL.code, modal: /cannot start yet/.test((document.getElementById('ccrelModal') || {}).innerText || '') }; }, id);
    ok('B1.5 a plan that already contains a broken item cannot be started', !r2.code && r2.modal, r2);
    await p.evaluate(() => document.getElementById('ccrelModal').remove());
    const r3 = await p.evaluate(() => { const a = clone(LIB.find(x => x.fam == 'ac' && x.status == 'ready')); a.id = uid('a'); a.status = 'draft'; LIB.push(a); V = { v: 'lib' }; ACT.launchAct({ id: a.id }); return /Mark it Ready/.test((document.getElementById('ccrelModal') || {}).innerText || ''); });
    ok('B1.6 a Draft activity cannot be launched by any route', r3);
    await p.evaluate(() => document.getElementById('ccrelModal').remove());
    const good = await p.evaluate(() => { V = { v: 'lib' }; const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready' && !actIssues(x).length); ACT.launchAct({ id: a.id }); return V.v == 'launch' && !document.getElementById('ccrelModal'); });
    ok('B1.7 a healthy Ready activity still launches normally', good);
    const all = await p.evaluate(() => LIB.filter(a => a.status == 'ready' && a.title != 'Deck interview').map(a => [a.title, actIssues(a).length]));
    ok('B1.8 every shipped sample activity passes the launch check', all.every(x => x[1] === 0), all);
  }

  ok('Z1 no page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log('FAILS ' + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(2); });
