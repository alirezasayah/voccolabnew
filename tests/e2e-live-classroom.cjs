// Live classroom reorganisation: (A) shared presentation canvas + teacher cursor accuracy, (B) sequential student onboarding, (C) Lab Control structure.
// Real Chromium on localhost, real relay server, real viewport sizes (emulated phones/tablet, NOT physical devices).
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8160, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 6000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(100); } }
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_AVATAR_PROMPT: '1' }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const mkCtx = (w, h, mobile) => browser.newContext(mobile ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
  const T = await (await mkCtx(1600, 900)).newPage(); T.on('pageerror', e => errs.push('teacher: ' + e.message)); await T.goto(BASE + '/prototype/');
  const code = await T.evaluate(() => { ACT.plNew(); const q = LIB.find(y => y.fam == 'ac' && y.status == 'ready'); ACT.plAdd({ id: q.id }); ACT.plCreate(); renderAll(); return S.code; });

  /* ===================== B. sequential onboarding (real phone page, fresh browser) ===================== */
  const joinFlow = await (await mkCtx(390, 780, true)).newPage(); joinFlow.on('pageerror', e => errs.push('joinFlow: ' + e.message));
  await joinFlow.goto(BASE + '/prototype/?join'); await joinFlow.locator('#ccCode').waitFor();
  const vis = (p, sel) => p.locator(sel).filter({ visible: true }).count();
  ok('B1 step 1 shows only the code field and Continue (no name field)', await vis(joinFlow, '#ccCode') === 1 && await vis(joinFlow, 'input[data-in="name"]') === 0 && /Join a class/.test(await joinFlow.innerText('body')) && /Continue/.test(await joinFlow.locator('#ccGo').innerText()));
  await joinFlow.locator('#ccCode').fill('000000'); await joinFlow.locator('#ccGo').click();
  ok('B2 an unknown code gives a clear explanation and no name step', await until(async () => /could not find an open class/i.test(await joinFlow.innerText('body')), 14000) && await vis(joinFlow, 'input[data-in="name"]') === 0, await joinFlow.innerText('body'));
  ok('B3 the code field is still there to try again', await vis(joinFlow, '#ccCode') === 1);
  await joinFlow.locator('#ccCode').fill(code); await joinFlow.locator('#ccGo').click();
  ok('B4 a valid code moves to a separate name screen', await until(() => vis(joinFlow, '#ccPh input[data-in="name"]').then(n => n === 1)));
  const nameTxt = await joinFlow.innerText('body');
  ok('B5 name screen heading is "What’s your name?" with Continue and no code field', /What’s your name\?/.test(nameTxt) && /Continue/.test(nameTxt) && await vis(joinFlow, '#ccCode') === 0 && await vis(joinFlow, 'input[data-in="code"]') === 0, nameTxt);
  ok('B6 Continue is disabled while the name is empty', await joinFlow.locator('#ccPh [data-a="join"]').isDisabled());
  await joinFlow.locator('#ccPh input[data-in="name"]').click(); await joinFlow.keyboard.type('!!!', { delay: 8 }); await sleep(400);
  await until(async () => !(await joinFlow.locator('#ccPh [data-a="join"]').isDisabled())); await joinFlow.locator('#ccPh [data-a="join"]').click();
  ok('B7 a name without letters or numbers is refused with a message', await until(async () => /at least one letter or number/i.test(await joinFlow.innerText('body'))), await joinFlow.innerText('body'));
  // refresh during onboarding keeps the validated code
  await joinFlow.reload(); 
  ok('B8 after a refresh on the name step the student is still on the name step (code kept, code screen not shown again)', await until(() => vis(joinFlow, '#ccPh input[data-in="name"]').then(n => n === 1)) && await vis(joinFlow, '#ccCode') === 0);
  await joinFlow.locator('#ccPh input[data-in="name"]').fill(''); await joinFlow.locator('#ccPh input[data-in="name"]').click(); await joinFlow.keyboard.type('Mina', { delay: 8 }); await sleep(400);
  await until(async () => !(await joinFlow.locator('#ccPh [data-a="join"]').isDisabled())); await joinFlow.locator('#ccPh [data-a="join"]').click();
  ok('B9 the avatar step appears after the name, with a clear "Skip for now"', await until(async () => await vis(joinFlow, '#ccAv') === 1 && await joinFlow.getByText('Skip for now').isVisible()));
  await joinFlow.getByText('Skip for now').click();
  ok('B10 skipping the avatar enters the classroom (waiting screen) and the teacher sees the learner', await until(() => T.evaluate(() => S.parts.some(p => p.name == 'Mina'))) && await until(async () => await vis(joinFlow, '#ccAv') === 0 && !/What’s your name/.test(await joinFlow.innerText('body'))), await joinFlow.innerText('body'));
  // invitation link goes straight to the name step
  const linkP = await (await mkCtx(390, 780, true)).newPage(); linkP.on('pageerror', e => errs.push('link: ' + e.message)); await linkP.goto(BASE + '/prototype/?join=' + code);
  ok('B11 an invitation link with the code goes straight to the name step', await until(() => vis(linkP, '#ccPh input[data-in="name"]').then(n => n === 1)) && await vis(linkP, '#ccCode') === 0);

  // simulated phones on the teacher page use the same sequence
  const T2 = await (await mkCtx(1500, 1000)).newPage(); T2.on('pageerror', e => errs.push('teacher2: ' + e.message)); await T2.goto(BASE + '/prototype/');
  const code2 = await T2.evaluate(() => { const a = LIB.find(y => y.fam == 'ac' && y.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); addDev(); renderAll(); return S.code; });
  const sp = T2.locator('#phones .ph').last();
  const svis = sel => sp.locator(sel).filter({ visible: true }).count();
  ok('B12 simulated phone step 1: code only', await until(async () => await svis('input[data-in="code"]') === 1 && await svis('input[data-in="name"]') === 0));
  await sp.locator('input[data-in="code"]').fill('123456'); await sp.locator('[data-a="jCode"]').click();
  ok('B13 simulated phone refuses a wrong code with an explanation', await until(async () => /does not match an open class/i.test(await sp.innerText())) && await svis('input[data-in="name"]') === 0, await sp.innerText());
  await sp.locator('input[data-in="code"]').fill(code2); await sp.locator('[data-a="jCode"]').click();
  ok('B14 simulated phone moves to the name step (separate screen)', await until(async () => await svis('input[data-in="name"]') === 1 && await svis('input[data-in="code"]') === 0));
  await sp.locator('input[data-in="name"]').fill('Zed'); await sp.locator('[data-a="join"]').click();
  ok('B15 simulated phone shows the avatar step with Skip for now', await until(async () => await svis('[data-a="avSkip"]') === 1 && await svis('[data-a="simAv"]') > 10));
  await sp.locator('[data-a="avSkip"]').click();
  ok('B16 skipping enters the class (learner is registered, lobby shown)', await until(() => T2.evaluate(() => S.parts.some(p => p.name == 'Zed'))) && await svis('[data-a="avSkip"]') === 0);

  /* ===================== A. shared canvas + cursor accuracy ===================== */
  const phones = {};
  async function joinPhone(key, w, h, name) {
    const p = await (await mkCtx(w, h, true)).newPage(); p.on('pageerror', e => errs.push(key + ': ' + e.message)); await p.goto(BASE + '/prototype/?join=' + code);
    await p.locator('#ccPh input[data-in="name"]').waitFor(); await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(name, { delay: 8 });
    await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled())); await p.locator('#ccPh [data-a="join"]').click();
    const sk = p.getByText('Skip for now'); if (await until(() => sk.isVisible(), 3000)) await sk.click();
    phones[key] = p; return p;
  }
  await joinPhone('portrait', 390, 780, 'Pia'); await joinPhone('tablet', 768, 1000, 'Tara'); await joinPhone('narrow', 520, 420, 'Nia'); await joinPhone('landscape', 780, 360, 'Lea');
  await T.evaluate(() => { ACT.plStart(); renderAll(); }); await sleep(1500);
  ok('A0 teacher is on the instruction screen and every phone has a presentation canvas', await T.evaluate(() => S.stage === 'inst') && (await Promise.all(Object.values(phones).map(p => p.locator('#ccPh [data-ccstage]').count()))).every(n => n === 1));
  const stageRect = p => p.evaluate(() => { const s = document.querySelector('#ccPh [data-ccstage]').getBoundingClientRect(); return { l: s.left, t: s.top, w: s.width, h: s.height }; });
  const tRect = () => T.evaluate(() => { const s = document.querySelector('#main .ph[data-mode="mirror"] [data-ccstage]').getBoundingClientRect(); return { l: s.left, t: s.top, w: s.width, h: s.height }; });
  const ptr = p => p.evaluate(() => { const e = document.querySelector('.ccptr'); if (!e) return null; return { vis: getComputedStyle(e).visibility === 'visible', x: parseFloat(e.style.left), y: parseFloat(e.style.top) }; });
  const moveFrac = async (fx, fy) => { const r = await tRect(); await T.mouse.move(r.l + fx * r.w - 6, r.t + fy * r.h - 6); await T.mouse.move(r.l + fx * r.w, r.t + fy * r.h, { steps: 3 }); await sleep(450); };
  const pts = [['centre', .5, .5], ['top-left', .02, .02], ['top-right', .98, .02], ['bottom-left', .02, .98], ['bottom-right', .98, .98], ['near top', .5, .01], ['near bottom', .5, .99], ['near left', .01, .5], ['near right', .99, .5], ['upper third', .3, .3]];
  async function checkAll(tag) {
    for (const [lab, fx, fy] of pts) {
      await moveFrac(fx, fy);
      for (const [k, p] of Object.entries(phones)) {
        const s = await stageRect(p), q = await ptr(p), ex = s.l + fx * s.w, ey = s.t + fy * s.h;
        ok(`A ${tag} ${k} ${lab}: cursor at the matching canvas position (dx ${q ? (q.x - ex).toFixed(1) : '?'}, dy ${q ? (q.y - ey).toFixed(1) : '?'})`, !!q && q.vis && Math.abs(q.x - ex) <= 2.5 && Math.abs(q.y - ey) <= 2.5, { q, ex, ey });
      }
    }
  }
  const tr0 = await tRect(), s0 = await stageRect(phones.portrait), s1 = await stageRect(phones.tablet), s2 = await stageRect(phones.landscape);
  ok('A1 teacher (16:9 desktop) and phones all draw the canvas at the same 1:2 shape (letterboxed), only the scale differs', [tr0, s0, s1, s2].every(r => Math.abs(r.h / r.w - 2) < 0.01), [tr0, s0, s1, s2]);
  await checkAll('initial');

  // same CONTENT under the cursor, not just the same relative box
  const leafs = await T.evaluate(() => { const sc = document.querySelector('#main .ph[data-mode="mirror"] [data-ccstage] .pscroll'), q = sc.getBoundingClientRect(), out = []; sc.querySelectorAll('*').forEach(e => { const t = (e.textContent || '').trim(); if (e.children.length === 0 && t.length > 3) { const r = e.getBoundingClientRect(); if (r.top >= q.top && r.bottom <= q.bottom && r.width > 8) out.push({ t, x: r.left + r.width / 2, y: r.top + r.height / 2 }); } }); return out; });
  ok('A2 the instruction slide has text elements to point at', leafs.length >= 2, leafs.length);
  const centreOf = (p, text) => p.evaluate(t => { const els = [...document.querySelectorAll('#ccPh [data-ccstage] .pscroll *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() === t); if (!els.length) return null; const r = els[0].getBoundingClientRect(); const sc = document.querySelector('#ccPh [data-ccstage] .pscroll').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, inView: r.top >= sc.top - 1 && r.bottom <= sc.bottom + 1 }; }, text);
  const sample = [leafs[0], leafs[Math.floor(leafs.length / 2)], leafs[leafs.length - 1]];
  for (const L of sample) {
    await T.mouse.move(L.x - 5, L.y - 5); await T.mouse.move(L.x, L.y, { steps: 3 }); await sleep(450);
    for (const [k, p] of Object.entries(phones)) { const c = await centreOf(p, L.t), q = await ptr(p); ok(`A3 ${k}: pointing at “${L.t.slice(0, 24)}” on the teacher canvas lands on the same text for the learner`, !!c && !!q && q.vis && Math.abs(q.x - c.x) <= 4 && Math.abs(q.y - c.y) <= 4, { c, q }); }
  }

  // resize / rotate
  await phones.tablet.setViewportSize({ width: 600, height: 900 }); await sleep(500);
  for (const [lab, fx, fy] of [['centre', .5, .5], ['bottom-right', .98, .98], ['top-left', .02, .02]]) { await moveFrac(fx, fy); const s = await stageRect(phones.tablet), q = await ptr(phones.tablet); ok(`A4 tablet resized 768x1000 -> 600x900: ${lab} still correct`, !!q && q.vis && Math.abs(q.x - (s.l + fx * s.w)) <= 2.5 && Math.abs(q.y - (s.t + fy * s.h)) <= 2.5, { s, q }); }
  await phones.portrait.setViewportSize({ width: 844, height: 390 }); await sleep(600);
  for (const [lab, fx, fy] of [['centre', .5, .5], ['bottom-right', .98, .98]]) { await moveFrac(fx, fy); const s = await stageRect(phones.portrait), q = await ptr(phones.portrait); ok(`A5 phone rotated portrait -> landscape: ${lab} still correct`, !!q && q.vis && Math.abs(q.x - (s.l + fx * s.w)) <= 2.5 && Math.abs(q.y - (s.t + fy * s.h)) <= 2.5, { s, q }); }
  await phones.portrait.setViewportSize({ width: 390, height: 780 }); await sleep(600);
  await T.setViewportSize({ width: 1200, height: 700 }); await sleep(600);
  { const r = await tRect(); ok('A6 teacher window resized: canvas rescaled but still 1:2', Math.abs(r.h / r.w - 2) < 0.01, r); }
  for (const [lab, fx, fy] of [['centre', .5, .5], ['upper right', .9, .1]]) { await moveFrac(fx, fy); const s = await stageRect(phones.portrait), q = await ptr(phones.portrait); ok(`A7 after the teacher window resized: ${lab} still correct on the phone`, !!q && q.vis && Math.abs(q.x - (s.l + fx * s.w)) <= 2.5 && Math.abs(q.y - (s.t + fy * s.h)) <= 2.5, { s, q }); }
  await T.setViewportSize({ width: 1600, height: 900 }); await sleep(600);

  // outside the canvas (letterbox area) hides the cursor
  { const s = await stageRect(phones.portrait), r = await tRect(); await T.mouse.move(r.l + r.w / 2, r.t + r.h / 2, { steps: 2 }); await sleep(400); const before = await ptr(phones.portrait);
    await T.evaluate(() => { const m = document.querySelector('#main .ph[data-mode="mirror"]'); const st = m.querySelector('[data-ccstage]').getBoundingClientRect(), mm = m.getBoundingClientRect(); window.__gap = { x: (mm.left + st.left) / 2, y: mm.top + mm.height / 2, has: st.left - mm.left > 4 }; });
    const gap = await T.evaluate(() => window.__gap);
    if (gap.has) { await T.mouse.move(gap.x, gap.y, { steps: 2 }); await sleep(500); const after = await ptr(phones.portrait); ok('A8 pointer over the letterbox (outside the canvas) is hidden for learners', !!before && before.vis && (!after || !after.vis), { before, after }); }
    else ok('A8 (teacher canvas fills its box here, letterbox check not applicable at this size; phones cover it in A9)', true);
    await T.mouse.move(5, 5); await sleep(4200); const gone = await ptr(phones.portrait); ok('A9 cursor disappears for learners once the teacher stops pointing (4 s)', !gone || !gone.vis, gone); }

  // scrolling: make the slide content scrollable identically on teacher and phone, then scroll each side differently
  const pad = '.ccstage .pscroll{overflow-y:auto} .ccstage .pscroll > *:last-child{margin-bottom:1200px!important}';
  await T.addStyleTag({ content: pad }); await phones.portrait.addStyleTag({ content: pad }); await sleep(400);
  const scrollable = await phones.portrait.evaluate(() => { const s = document.querySelector('#ccPh [data-ccstage] .pscroll'); return s.scrollHeight - s.clientHeight; });
  ok('A10 slide content is scrollable on the phone for the scroll tests', scrollable > 200, scrollable);
  const leaf2 = await T.evaluate(() => { const sc = document.querySelector('#main .ph[data-mode="mirror"] [data-ccstage] .pscroll'), q = sc.getBoundingClientRect(); const e = [...sc.querySelectorAll('*')].filter(x => x.children.length === 0 && (x.textContent || '').trim().length > 3 && x.getBoundingClientRect().top > q.top + 150).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] || [...sc.querySelectorAll('*')].filter(x => x.children.length === 0 && (x.textContent || '').trim().length > 3).pop(); const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), x: r.left + r.width / 2, y: r.top + r.height / 2, vis: r.bottom <= q.bottom }; });
  await phones.portrait.evaluate(() => { document.querySelector('#ccPh [data-ccstage] .pscroll').scrollTop = 70; }); await sleep(300);
  await T.mouse.move(leaf2.x - 4, leaf2.y - 4); await T.mouse.move(leaf2.x, leaf2.y, { steps: 3 }); await sleep(500);
  { const c = await centreOf(phones.portrait, leaf2.t), q = await ptr(phones.portrait); ok('A11 phone scrolled 70px while the teacher is not scrolled: cursor follows the same text (scroll-compensated)', !!c && !!q && q.vis && Math.abs(q.x - c.x) <= 4 && Math.abs(q.y - c.y) <= 4, { c, q, leaf2 }); }
  await phones.portrait.evaluate(() => { document.querySelector('#ccPh [data-ccstage] .pscroll').scrollTop = 900; }); await sleep(500);
  { const q = await ptr(phones.portrait); ok('A12 when that text is scrolled out of view on the learner’s screen the cursor is hidden instead of pointing at the wrong place', !q || !q.vis, q); }
  await phones.portrait.evaluate(() => { document.querySelector('#ccPh [data-ccstage] .pscroll').scrollTop = 0; });
  await T.evaluate(() => { document.querySelector('#main .ph[data-mode="mirror"] [data-ccstage] .pscroll').scrollTop = 60; }); await sleep(300);
  { const L = await T.evaluate(() => { const sc = document.querySelector('#main .ph[data-mode="mirror"] [data-ccstage] .pscroll'), q = sc.getBoundingClientRect(); const e = [...sc.querySelectorAll('*')].filter(x => x.children.length === 0 && (x.textContent || '').trim().length > 3 && x.getBoundingClientRect().top > q.top + 40 && x.getBoundingClientRect().bottom < q.bottom)[0]; const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await T.mouse.move(L.x - 4, L.y - 4); await T.mouse.move(L.x, L.y, { steps: 3 }); await sleep(500); const c = await centreOf(phones.portrait, L.t), q = await ptr(phones.portrait);
    ok('A13 teacher scrolled 60px while the phone is at the top: cursor still lands on the same text', !!c && !!q && q.vis && Math.abs(q.x - c.x) <= 4 && Math.abs(q.y - c.y) <= 4, { c, q, L }); }

  // students cannot move it
  { const before = await ptr(phones.tablet); const forged = await phones.landscape.evaluate(async code => { const id = sessionStorage.getItem('cc_rid'); const r = await fetch('/relay/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ch: code, id, role: 'phone', msg: { k: 'p', sid: 'x', surf: 'phone', x: 0.05, y: 0.95, vis: true, click: 0, seq: 99999 } }) }); return r.status; }, code);
    const forgedHost = await phones.landscape.evaluate(async code => { const r = await fetch('/relay/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ch: code, id: 'hostx0000', role: 'host', token: 'guess', msg: { k: 'p', sid: 'x', surf: 'phone', x: 0.9, y: 0.9, vis: true, seq: 99999 } }) }); return r.status; }, code);
    await sleep(600); const after = await ptr(phones.tablet);
    ok('A14 a student cannot move the shared cursor (forged phone message ignored, forged host message rejected with ' + forgedHost + ')', forgedHost === 403 && JSON.stringify(before) === JSON.stringify(after), { forged, forgedHost, before, after }); }

  /* ===================== C. Lab Control structure ===================== */
  const cc = await (await mkCtx(1500, 1000)).newPage(); cc.on('pageerror', e => errs.push('cc: ' + e.message)); await cc.goto(BASE + '/prototype/');
  const names = ['Reza', 'Sara', 'Arman', 'Niloofar'];
  async function startItem(title) {
    return cc.evaluate(({ names, title }) => { ACT.plNew(); const a = LIB.find(y => y.title === title); ACT.plAdd({ id: a.id }); ACT.plCreate(); names.forEach(n => { const d = addDev(); d.pid = joinPart(n, true); }); ACT.plStart(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } return a.fam; }, { names, title });
  }
  await startItem('Present simple check'); await sleep(600);
  const box = sel => cc.locator(sel).first().boundingBox();
  const tabs = await cc.locator('.ccd .stg button').allInnerTexts();
  ok('C1 quiz tabs are Class view, Answers, Progress; there is no Activity settings tab', tabs.length === 3 && /Class view/.test(tabs[0]) && /Progress/.test(tabs.join('')) && !/settings/i.test(tabs.join(' ')), tabs);
  const bp = await box('[data-lc="qpreview"]'), bl = await box('[data-lc="qlive"]');
  ok('C2 Class view: question preview on top, live statistics directly below it (same column)', !!bp && !!bl && bl.y >= bp.y + bp.height - 1 && bl.y - (bp.y + bp.height) < 40 && Math.abs(bl.x - bp.x) < 2, { bp, bl });
  ok('C3 preview shows the current question text without opening any other tab', await cc.evaluate(() => document.querySelector('[data-lc="qtext"]').textContent === S.act.c.qs[S.qi].text));
  ok('C4 live stats start at "0 of 4 answered" with one bar per option', /0 of 4 answered/.test(await cc.locator('[data-lc="answered"]').innerText()) && await cc.locator('[data-lc="qlive"] [data-lc="stat"]').count() === 4);
  const sbHas = await cc.evaluate(() => { const s = document.querySelector('[data-lc="sidebar"]'); return ['close', 'reveal', 'next', 'sound', 'end', 'skip'].every(k => s.querySelector('[data-lc="' + k + '"]')) && s.textContent.includes('Positive feedback') && s.textContent.includes('Corrective feedback'); });
  ok('C5 sidebar has close, reveal, next, sound, skip, end session, positive and corrective feedback', sbHas);
  ok('C6 Reveal answer and Next question are disabled while submissions are open', await cc.locator('[data-lc="sidebar"] [data-lc="reveal"]').isDisabled() && await cc.locator('[data-lc="sidebar"] [data-lc="next"]').isDisabled());
  // learners answer: Reza correct, Sara wrong
  await cc.evaluate(() => { const q = S.act.c.qs[S.qi], good = q.correct[0], bad = q.opts.find(o => !q.correct.includes(o.id)).id; const dv = n => DEV.find(d => d.pid == S.parts.find(p => p.name == n).id); ACT.pick({ v: bad }, dv('Sara')); ACT.submit({}, dv('Sara')); ACT.pick({ v: good }, dv('Reza')); ACT.submit({}, dv('Reza')); renderAll(); });
  await sleep(500);
  ok('C7 live stats update: 2 of 4 answered', /2 of 4 answered/.test(await cc.locator('[data-lc="answered"]').innerText()), await cc.locator('[data-lc="answered"]').innerText());
  ok('C8 the correct option shows 1 learner (50%)', await cc.evaluate(() => [...document.querySelectorAll('[data-lc="qlive"] [data-lc="stat"].ok')].some(e => /1 learner \(50%\)/.test(e.textContent))));
  // speed mode may already have closed the round after a correct answer
  const st0 = await cc.evaluate(() => S.qState);
  if (st0 === 'open') { await cc.locator('[data-lc="sidebar"] [data-lc="close"]').click(); await sleep(300); }
  ok('C9 Close submissions from the sidebar locks the question', await cc.evaluate(() => S.qState === 'closed'), await cc.evaluate(() => S.qState));
  ok('C10 Reveal answer is now enabled in the sidebar', !(await cc.locator('[data-lc="sidebar"] [data-lc="reveal"]').isDisabled()));
  await cc.locator('[data-lc="sidebar"] [data-lc="reveal"]').click(); await sleep(300);
  ok('C11 Reveal answer (sidebar) reveals the answer', await cc.evaluate(() => S.qState === 'revealed'));
  const phoneSees = await cc.evaluate(() => { const d = DEV.find(x => x.pid == S.parts[0].id); return /correct|answer|✓/i.test(learnerHTML(d).replace(/<[^>]+>/g, ' ')); });
  ok('C12 learners’ screens show the revealed state', phoneSees);
  // sound
  const snd0 = await cc.evaluate(() => S.soundOn); await cc.locator('[data-lc="sidebar"] [data-lc="sound"]').click(); await sleep(250);
  ok('C13 Sound toggle in the sidebar works', await cc.evaluate(s => S.soundOn === !s, snd0));
  // feedback: whole class, then one learner
  const m0 = await cc.evaluate(() => PL.msgs.length);
  await cc.locator('[data-lc="sidebar"] [data-lc="fb"]', { hasText: 'Great job!' }).click(); await sleep(250);
  ok('C14 positive feedback goes to the whole class when no learner is selected', await cc.evaluate(m => PL.msgs.length === m + 1 && PL.msgs[PL.msgs.length - 1].to === 'all' && PL.msgs[PL.msgs.length - 1].kind === 'praise', m0));
  await cc.locator('.lcard [data-a="plSel"]').first().click().catch(() => {}); 
  if (!(await cc.evaluate(() => !!PLD.sel))) await cc.evaluate(() => { PLD.sel = S.parts[1].id; renderAll(); }); await sleep(250);
  ok('C15 with a learner selected the sidebar still has Reveal / Next / Sound (nothing hidden behind a learner panel)', await cc.locator('[data-lc="sidebar"] [data-lc="reveal"]').count() === 1 && await cc.locator('[data-lc="sidebar"] [data-lc="next"]').count() === 1 && await cc.locator('[data-lc="sidebar"] [data-lc="sound"]').count() === 1);
  await cc.locator('[data-lc="sidebar"] [data-lc="fb"]', { hasText: 'Try again.' }).click(); await sleep(250);
  ok('C16 corrective feedback goes to the selected learner', await cc.evaluate(() => { const m = PL.msgs[PL.msgs.length - 1]; return m.kind === 'fix' && m.to === PLD.sel && m.text === 'Try again.'; }));
  await cc.evaluate(() => { PLD.sel = null; renderAll(); });
  // next question
  await cc.locator('[data-lc="sidebar"] [data-lc="next"]').click(); await sleep(400);
  ok('C17 Next question (sidebar) moves to question 2 with the preview and stats reset', await cc.evaluate(() => S.qi === 1 && S.qState === 'open') && /0 of 4 answered/.test(await cc.locator('[data-lc="answered"]').innerText()) && await cc.evaluate(() => document.querySelector('[data-lc="qtext"]').textContent === S.act.c.qs[1].text));
  // progress tab
  await cc.locator('.ccd .stg button', { hasText: 'Progress' }).click(); await sleep(300);
  const prog = await cc.evaluate(() => { const t = document.querySelector('[data-lc="scores"]'); if (!t) return null; const heads = [...t.querySelectorAll('th')].map(x => x.textContent); const rows = [...t.querySelectorAll('tr[data-learner]')].map(r => ({ n: r.dataset.learner, c: r.cells[4].textContent.trim() })); return { heads, rows, exp: S.parts.map(p => ({ n: p.name, c: String(S.scores[p.id] || 0) })) }; });
  ok('C18 Progress tab has the scores table (rank, learner, this question, correct, coins, session total)', !!prog && ['#', 'Learner', 'This question', 'Correct', 'Coins', 'Session total'].every(h => prog.heads.includes(h)), prog && prog.heads);
  ok('C19 scores in Progress equal the engine’s scores (Reza earned coins, others 0 or as scored)', !!prog && prog.rows.length === 4 && prog.rows.every(r => prog.exp.find(e => e.n === r.n).c === r.c) && prog.rows.some(r => +r.c > 0), prog);
  await cc.locator('.ccd .stg button', { hasText: 'Class view' }).click(); await sleep(300);
  ok('C20 the scores table is no longer in Class view', await cc.locator('[data-lc="scores"]').count() === 0 && !/Scores/.test(await cc.locator('.mainc').innerText()));
  // end session confirmation
  await cc.locator('[data-lc="sidebar"] [data-lc="end"]').click(); await sleep(250);
  ok('C21 End session asks for confirmation first and does not end yet', await cc.locator('[data-lc="sidebar"] [data-a="plYes"]').count() === 1 && await cc.evaluate(() => PL.phase === 'run'));
  await cc.locator('[data-lc="sidebar"] [data-a="plNo"]').click(); await sleep(250);
  ok('C22 Cancel keeps the session running', await cc.evaluate(() => PL.phase === 'run' && S.phase === 'live'));
  await cc.locator('[data-lc="sidebar"] [data-lc="end"]').click(); await cc.locator('[data-lc="sidebar"] [data-a="plYes"]').click(); await sleep(500);
  ok('C23 confirming ends the session', await cc.evaluate(() => PL.phase === 'summary'));

  // every sample activity (all formats that exist today) through the same Lab Control
  const titles = await cc.evaluate(() => LIB.filter(y => y.status == 'ready').map(y => y.title));
  for (const title of titles) {
    const c2 = await (await mkCtx(1500, 1000)).newPage(); c2.on('pageerror', e => errs.push('fmt ' + title + ': ' + e.message)); await c2.goto(BASE + '/prototype/');
    const info = await c2.evaluate(({ names, title }) => { ACT.plNew(); const a = LIB.find(y => y.title === title); ACT.plAdd({ id: a.id }); ACT.plCreate(); names.forEach(n => { const d = addDev(); d.pid = joinPart(n, true); }); ACT.plStart(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } return { fam: a.fam, sys: sysOf(a), fmt: a.fmt }; }, { names, title });
    await sleep(500);
    if (info.fmt === 'board') { await c2.locator('.ccd .stg button', { hasText: 'Class view' }).click(); await sleep(300); }
    const r = await c2.evaluate(() => { const s = document.querySelector('[data-lc="sidebar"]'), tabs = [...document.querySelectorAll('.ccd .stg button')].map(b => b.textContent.trim()); return { tabs, preview: !!document.querySelector('[data-lc="qpreview"]'), live: !!document.querySelector('[data-lc="qlive"]'), sound: !!s.querySelector('[data-lc="sound"]'), end: !!s.querySelector('[data-lc="end"]'), fb: s.textContent.includes('Positive feedback') && s.textContent.includes('Corrective feedback') }; });
    const quiz = info.fam === 'ac';
    ok(`C24 ${info.sys} / ${title}: class view (preview + live), sidebar (sound, end, feedback) present; Activity tools tab ${quiz ? 'absent (quiz)' : 'present'}`, r.live && r.sound && r.end && r.fb && (quiz ? !r.tabs.some(t => /Activity/.test(t)) : r.tabs.some(t => /Activity tools/.test(t))) && (r.preview || info.fmt === 'board'), r);
    for (const tab of ['Progress', 'Answers'].concat(quiz ? [] : ['Activity tools'])) { await c2.locator('.ccd .stg button', { hasText: tab }).click().catch(() => {}); await sleep(200); }
    if (!quiz) { await c2.locator('.ccd .stg button', { hasText: 'Activity tools' }).click(); await sleep(200); ok(`C25 ${title}: Activity tools has no duplicate End session button`, await c2.locator('.mainc button', { hasText: 'End session' }).count() === 0); }
    await c2.close();
  }
  ok('E1 no page errors in any page', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
