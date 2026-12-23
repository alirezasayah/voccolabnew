// Sweep every visible Lab Control button for every ready sample activity: click, record page errors and whether anything observable changed.
const { boot, rep } = require('./_h.cjs');
const SKIP = /^(endNow|plYes|plNo|plCancel|plNewSess|plAsk|plAskEnd|plRm|plRmLearner|plNext)$/;
(async () => { const { page: P, ctx, close, errs } = await boot(8176);
 const titles = await P.evaluate(() => LIB.filter(a => a.status == 'ready').map(a => a.title));
 const summary = {};
 for (const title of titles) {
  const pg = await ctx.newPage(); const pe = []; pg.on('pageerror', e => pe.push(e.message)); await pg.goto(P.url()); await pg.waitForFunction(() => typeof mkSession == 'function');
  const info = await pg.evaluate(t => { ACT.plNew(); const a = LIB.find(y => y.title === t); ACT.plAdd({ id: a.id }); ACT.plCreate(); ['Ali', 'Sara', 'Reza', 'Mina'].forEach(n => { const d = addDev(); d.pid = joinPart(n, true); }); ACT.plStart(); renderAll(); if (S.stage != 'active') { ACT.gotoStage({ v: 'active' }); renderAll(); } return { fmt: a.fmt, fam: a.fam }; }, title);
  await pg.waitForTimeout(400);
  const keys = await pg.evaluate(() => { const seen = new Set(), out = []; document.querySelectorAll('.ccd [data-a], [data-lc="sidebar"] [data-a]').forEach(b => { const k = b.dataset.a + '|' + (b.dataset.v ?? '') + '|' + (b.dataset.k ?? '') + '|' + (b.textContent || '').trim().slice(0, 24); if (!seen.has(k)) { seen.add(k); out.push({ a: b.dataset.a, v: b.dataset.v ?? '', k: b.dataset.k ?? '', t: (b.textContent || '').trim().slice(0, 40), dis: b.disabled }); } }); return out; });
  const res = [];
  for (const c of keys) {
   if (SKIP.test(c.a) || c.dis) { res.push({ ...c, r: c.dis ? 'disabled' : 'skipped(destructive)' }); continue; }
   const before = await pg.evaluate(() => { const strip = s => s.replace(/\d+:\d\d/g, '').replace(/\d+ ?s\b/g, ''); return JSON.stringify({ st: [S.phase, S.stage, S.qState, S.qi, S.paused, S.soundOn, S.showPtr, S.locked, S.scores, PL.phase, PL.joinOpen, Object.keys(S.subs).length, S.endsAt && 1, S.spot, S.qDl && 1], txt: strip(document.body.innerText), ev: PL.ev.length, tab: PLD.tab, sb: JSON.stringify(PLD.sbc || {}) }) });
   const n0 = pe.length;
   const clicked = await pg.evaluate(c => { const el = [...document.querySelectorAll('[data-a]')].find(b => b.dataset.a == c.a && (b.dataset.v ?? '') == c.v && (b.dataset.k ?? '') == c.k && (b.textContent || '').trim().slice(0, 40) == c.t && !b.disabled); if (!el) return false; el.click(); return true; }, c);
   await pg.waitForTimeout(120);
   const after = await pg.evaluate(() => { const strip = s => s.replace(/\d+:\d\d/g, '').replace(/\d+ ?s\b/g, ''); return JSON.stringify({ st: [S.phase, S.stage, S.qState, S.qi, S.paused, S.soundOn, S.showPtr, S.locked, S.scores, PL.phase, PL.joinOpen, Object.keys(S.subs).length, S.endsAt && 1, S.spot, S.qDl && 1], txt: strip(document.body.innerText), ev: PL.ev.length, tab: PLD.tab, sb: JSON.stringify(PLD.sbc || {}) }) });
   res.push({ ...c, r: !clicked ? 'not-clickable' : pe.length > n0 ? 'ERROR: ' + pe.slice(n0).join('|') : before === after ? 'NO-OP' : 'changed' });
  }
  summary[title] = { fmt: info.fmt, total: res.length, noop: res.filter(x => x.r == 'NO-OP').map(x => x.a + (x.v ? ':' + x.v : '') + ' "' + x.t + '"'), errors: res.filter(x => /^ERROR/.test(x.r)).map(x => x.a + ' ' + x.r), pageErrors: pe };
  await pg.close();
 }
 console.log(JSON.stringify(summary, null, 1)); await close(); })();
