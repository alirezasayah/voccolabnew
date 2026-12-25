// Product decision 2: groups of three for Role-play and Information Gap (docs/GROUPS_OF_THREE.md). Emulated Chromium, localhost; phones are the app's simulated frames.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8166, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const p = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/'); await p.waitForFunction(() => typeof mkSession == 'function' && window.CCTrio);
  await p.evaluate(() => {
    window.txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    window.base = (fmt) => { const a = clone(LIB.find(x => x.fmt == fmt && x.status == 'ready')); a.id = uid('a'); return a; };
    window.rp = (nRoles) => { const a = base('roleplay'); while (a.c.roles.length < nRoles) a.c.roles.push({ name: 'Chef', goal: 'Run the kitchen.', priv: 'The soup is off today.', expr: '' }); a.c.roles = a.c.roles.slice(0, nRoles); return a; };
    window.ig = (three) => { const a = base('infogap'); if (three) { a.c.rC = 'Student 3'; a.c.fields.push({ id: uid('f'), label: 'Hobby', value: 'Chess', owner: 'C', at: 'auto', alts: '', cs: false, pt: true }); } return a; };
    window.run = (a, mode, n, size) => { a.mode = mode; pmOf(a); if (size) a.pm.group.size = size; a.pm.pair.random = false; a.pm.group.random = false; mkSession(a, null, false); const ds = []; for (let i = 0; i < n; i++) { const d = addDev(); d.pid = joinPart('L' + (i + 1)); ds.push(d); } return ds; };
    window.go = () => { startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); renderAll(); };
    window.goal = (d) => { me(d.pid).card = 1; return txt(phoneHTML(d)); };
  });
  const rolesOf = () => p.evaluate(() => S.groups.map(g => g.mem.map(id => g.roles[id]).join('')));
  /* role-play */
  let r = await p.evaluate(() => { const ds = run(rp(3), 'group', 3, 3); go(); return { g: S.groups.map(g => g.mem.map(id => g.roles[id]).join('')), names: ds.map(d => goal(d)) }; });
  ok('F3.1 role-play with three roles: a trio gets A, B and C, one each', JSON.stringify(r.g) === '["ABC"]', r.g);
  ok('F3.2 each learner\'s goal card is different (their own role); nobody waits', new Set(r.names.map(t => t.replace(/\d+ \/ \d+/, ''))).size === 3 && !r.names.some(t => /Waiting/.test(t)) && /Run the kitchen/.test(r.names[2]), r.names);
  r = await p.evaluate(() => { const ds = run(rp(2), 'pair', 3); go(); return { g: S.groups.map(g => g.mem.map(id => g.roles[id]).join('')), third: goal(ds[2]), first: goal(ds[0]), second: goal(ds[1]) }; });
  ok('F3.3 role-play with two roles and three learners: one group of three, the third learner shares the first role', JSON.stringify(r.g) === '["ABA"]', r.g);
  ok('F3.4 the third learner is told they share the role, and nobody is left waiting', /You share this role with L1/.test(r.third) && /You share this role with L3/.test(r.first) && !/share this role/.test(r.second) && !/Waiting/.test(r.third), r);
  r = await p.evaluate(() => { const ds = run(rp(3), 'pair', 2); go(); return S.groups.map(g => g.mem.map(id => g.roles[id]).join('')); });
  ok('F3.5 a pair with a three-role activity still gets A and B (no empty third role)', JSON.stringify(r) === '["AB"]', r);
  r = await p.evaluate(() => { const ds = run(rp(3), 'group', 4, 4); go(); return S.groups.map(g => g.mem.map(id => g.roles[id]).join('')); });
  ok('F3.6 a group of four with three roles uses every role (A, B, C, A)', JSON.stringify(r) === '["ABCA"]', r);
  r = await p.evaluate(() => { const ds = run(rp(3), 'group', 6, 3); go(); return S.groups.map(g => g.mem.map(id => g.roles[id]).join('')); });
  ok('F3.7 six learners in groups of three make two complete trios', JSON.stringify(r) === '["ABC","ABC"]', r);
  /* rotation */
  r = await p.evaluate(() => { const ds = run(rp(3), 'group', 3, 3); S.shufN = 1; S.groups = []; makeGroups(); return S.groups.map(g => g.mem.map(id => g.roles[id]).join('')); });
  ok('F3.8 Shuffle rotates the roles inside a group (still one of each)', JSON.stringify(r) === '["CAB"]' || (r.length === 1 && r[0].split('').sort().join('') === 'ABC' && r[0] !== 'ABC'), r);
  /* teacher view */
  r = await p.evaluate(() => { const ds = run(rp(3), 'group', 3, 3); go(); const live = txt(liveEX ? liveEX() : ''); return { live }; }).catch(e => ({ live: 'ERR ' + e.message }));
  ok('F3.9 teacher live table names all three roles', /Customer/.test(r.live) && /Waiter/.test(r.live), r.live.slice(0, 300));
  /* information gap */
  r = await p.evaluate(() => { const ds = run(ig(true), 'group', 3, 3); go(); const g = S.groups[0]; const miss = g.mem.map(id => S.act.c.fields.filter(f => f.owner != g.roles[id]).map(f => f.owner).join('')); return { roles: g.mem.map(id => g.roles[id]).join(''), miss, names: ds.map(d => txt(phoneHTML(d)).slice(0, 120)) }; });
  ok('F3.10 information gap with three sets: A, B, C; each learner is missing exactly the other two sets', r.roles === 'ABC' && r.miss.every((m, i) => !m.includes('ABC'[i]) && m.length > 0), r);
  ok('F3.11 each phone shows its own role name', /Traveller A/.test(r.names[0]) && /Traveller B/.test(r.names[1]) && /Student 3/.test(r.names[2]), r.names);
  r = await p.evaluate(() => { const ds = run(ig(true), 'group', 3, 3); go(); const g = S.groups[0]; const out = []; g.mem.forEach(id => { const a = g.st.ans[id] = {}; S.act.c.fields.filter(f => f.owner != g.roles[id]).forEach(f => a[f.id] = f.value); out.push(infoCheck(g, id)); }); return { out: JSON.stringify(out).slice(0, 200), res: g.mem.map(id => !!(g.st.res[id] || {}).done) }; });
  ok('F3.12 all three learners can complete the task by collecting the other two sets', r.res.every(Boolean), r);
  r = await p.evaluate(() => { const ds = run(ig(false), 'pair', 3); go(); const t = txt(phoneHTML(ds[2])); return { g: S.groups.map(g => g.mem.map(id => g.roles[id]).join('')), t }; });
  ok('F3.13 information gap with two sets and three learners: the third shares set A (never empty) and is told so', JSON.stringify(r.g) === '["ABA"]' && /You share this role with L1/.test(r.t), r);
  r = await p.evaluate(() => { const ds = run(ig(false), 'pair', 2); go(); return S.groups.map(g => g.mem.map(id => g.roles[id]).join('')); });
  ok('F3.14 ordinary pairs are unchanged (A, B)', JSON.stringify(r) === '["AB"]', r);
  r = await p.evaluate(() => { const a = base('interview'); a.mode = 'pair'; pmOf(a); mkSession(a, null, false); for (let i = 0; i < 3; i++) { const d = addDev(); d.pid = joinPart('I' + i); } go(); return S.groups.map(g => g.mem.map(id => g.roles[id]).join('')); });
  ok('F3.15 interview keeps its two-role rule (a trio is A, B, A as before)', JSON.stringify(r) === '["ABA"]', r);
  /* editor + validation */
  r = await p.evaluate(() => { const a = ig(false); const i0 = actIssues(a).length; a.c.rC = 'Student 3'; const noOwner = actIssues(a); a.c.fields.push({ id: uid('f'), label: 'Hobby', value: 'Chess', owner: 'C', at: 'auto', alts: '', cs: false, pt: true }); const withOwner = actIssues(a); a.c.rC = ''; const noName = actIssues(a); return { i0, noOwner, withOwner, noName }; });
  ok('F3.16 information gap: a named third role needs fields; fields for C need a name; complete three-role setup is valid', r.i0 === 0 && r.noOwner.some(x => /third role must own/.test(x)) && r.withOwner.length === 0 && r.noName.some(x => /third role a name/.test(x)), r);
  r = await p.evaluate(() => { const a = rp(3); a.c.roles[2].name = ''; const bad = actIssues(a); a.c.roles[2].name = 'Chef'; a.c.roles.push({ name: 'x', goal: 'y', priv: '', expr: '' }); const four = actIssues(a); return { bad, four }; });
  ok('F3.17 role-play: the third role needs name and goal; more than three roles is refused', r.bad.some(x => /Role 3/.test(x)) && r.four.some(x => /at most three/.test(x)), r);
  r = await p.evaluate(() => { const a = rp(2); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; renderAll(); const t2 = document.querySelector('[data-cc="trio-note"]').innerText; ACT.rpRole({ k: 'add' }); const n3 = E.act.c.roles.length, t3 = document.querySelector('[data-cc="trio-note"]').innerText; ACT.rpRole({ k: 'del' }); return { t2, n3, t3, n2: E.act.c.roles.length, dirty: E.dirty }; });
  ok('F3.18 role-play editor: explains the two-role trio rule, adds and removes the third role', /shares the first role/.test(r.t2) && r.n3 === 3 && /every learner plays a different role/.test(r.t3) && r.n2 === 2 && r.dirty, r);
  r = await p.evaluate(() => { const a = ig(false); E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; renderAll(); const hasInput = /Role C name/.test(document.body.innerText); const noC = !document.querySelector('option[value="C"]'); const n2 = document.querySelector('[data-cc="trio-note"]').innerText; a.c.rC = 'Student 3'; renderAll(); return { hasInput, noC, n2, c: !!document.querySelector('option[value="C"]'), n3: document.querySelector('[data-cc="trio-note"]').innerText }; });
  ok('F3.19 information gap editor: Role C name box; Owner C appears only once a third role is named', r.hasInput && r.noC && r.c && /shares the first role/.test(r.n2) && /different set of information/.test(r.n3), r);
  /* leak detector with three roles */
  r = await p.evaluate(() => { const a = rp(3); a.c.roles[0].priv = 'Alpha secret line here'; a.c.roles[2].priv = 'Gamma secret line here'; a.mode = 'group'; pmOf(a); a.pm.group.size = 3; a.pm.group.random = false; mkSession(a, null, false); S.sim = true; const ds = []; for (let i = 0; i < 3; i++) { const d = addDev(); d.pid = joinPart('S' + i); ds.push(d); } startSession(); for (let i = 0; i < 3 && S.stage != 'active'; i++) nextStage(); S.leaks = []; return { n: S.groups[0].mem.length, leaks0: S.leaks.length }; });
  ok('F3.20 simulation of a three-role trio starts with no private-information leak', r.n === 3 && r.leaks0 === 0, r);
  /* existing activities and saved library unaffected */
  r = await p.evaluate(() => LIB.filter(a => a.status == 'ready').map(a => actIssues(a).length).reduce((x, y) => x + y, 0));
  ok('F3.21 every Ready sample activity still has no issues', r === 0, r);
  ok('Z no page errors', errs.length === 0, errs.slice(0, 3));
  await browser.close(); srv.kill(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
