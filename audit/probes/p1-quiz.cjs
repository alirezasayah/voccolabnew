const { boot, rep } = require('./_h.cjs');
(async () => {
  const { page: P, close, errs } = await boot(8171);
  const R = async (id, sev, fn, arg) => { try { const r = await P.evaluate(fn, arg); rep(id, sev, r.verdict, r.detail); } catch (e) { rep(id, sev, 'PROBE-ERROR', e.message); } };
  const setup = `
    window.__mk = (set, extra) => { const a = newAct('ac'); a.title='T'; a.instr='I'; a.c.qs=[sampleQ('mc'),sampleQ('mc')]; a.c.qs.forEach(q=>q.pts=50); Object.assign(a.set,set||{}); Object.assign(a,extra||{});
      mkSession(a,null,false); const d1=addDev(),d2=addDev(),d3=addDev(); [d1,d2,d3].forEach((d,i)=>{d.pid=joinPart('P'+(i+1))}); startSession(); for(let i=0;i<3&&S.stage!="active";i++)nextStage(); return [d1,d2,d3]; };
    window.__ok = q => q.correct[0]; window.__bad = q => q.opts.find(o=>!q.correct.includes(o.id)).id;`;
  await P.evaluate(setup);
  // Q1: first3 ignores per-question points
  await R('Q1 first3 vs question points', 'Medium', () => { const [d1] = __mk({ mode: 'first3', rew: [30, 20, 10], timer: 0 }); const q = S.act.c.qs[S.qi]; acSubmit(d1.pid, __ok(q)); return { verdict: S.scores[d1.pid] == 30 ? 'CONFIRMED: question points (50) ignored; reward table used (30)' : 'not reproduced', detail: 'score=' + S.scores[d1.pid] }; });
  // Q2: lb=false but live comp shows ranking
  await R('Q2 "Show ranking to learners" off, timed mode', 'High', () => { const ds = __mk({ mode: 'timed', lb: false, comp: true, timer: 0 }); const q = S.act.c.qs[S.qi]; acSubmit(ds[0].pid, __ok(q)); const html = phoneHTML(ds[1]); return { verdict: /Top 3/.test(html) && /P1 · 50/.test(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')) ? 'CONFIRMED: ranking+scores of others still shown to learners' : 'not reproduced', detail: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300) }; });
  await R('Q2b same, speed mode', 'Low', () => { const ds = __mk({ mode: 'speed', lb: false, comp: true, timer: 20 }); const q = S.act.c.qs[S.qi]; acSubmit(ds[0].pid, __ok(q)); const t = phoneHTML(ds[1]).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); return { verdict: /P1/.test(t) ? 'winner name shown (design: live race) – lb flag ignored' : 'no', detail: t.slice(0, 200) }; });
  // Q3 class mode forces timed while launch note says otherwise
  await R('Q3 class mode silently forces Timed', 'Medium', () => { const a = newAct('ac'); a.title='T'; a.instr='I'; a.set.mode='speed'; a.mode='class'; pmOf(a); const before = ptsRules(a); mkSession(a,null,false); return { verdict: S.act.set.mode == 'timed' && /Fastest/.test(before) ? 'CONFIRMED: Set-up screen rule text says Speed; engine runs Timed' : 'not reproduced', detail: 'stored mode=speed, session mode=' + S.act.set.mode + ' | note: ' + before.slice(0, 60) }; });
  // Q4 timer 0 speed
  await R('Q4 speed bonus with timer 0', 'Low', () => { const [d1] = __mk({ mode: 'speed', timer: 0, bonus: 5 }); acSubmit(d1.pid, __ok(S.act.c.qs[S.qi])); return { verdict: 'info', detail: 'score=' + S.scores[d1.pid] + ' (bonus silently 0; UI says "needs a timer")' }; });
  // Q5 reward participation counts wrong answers
  await R('Q5 quiz participation reward', 'Low', () => { const [d1] = __mk({ mode: 'timed', timer: 0 }, { cap: { reward: { on: true, participation: 7 } } }); const q = S.act.c.qs[S.qi]; acSubmit(d1.pid, __bad(q)); return { verdict: 'info', detail: 'score after WRONG answer=' + S.scores[d1.pid] + ' (participation 7 awarded to wrong answer)' }; });
  // Q6 done.time ends quiz? and endsAt effect
  await R('Q6 quiz completion by time', 'Medium', () => { __mk({ mode: 'timed', timer: 0 }, { cap: { done: { time: 1 } } }); const e = S.endsAt; S.endsAt = Date.now() - 1; serverTick(); return { verdict: S.phase == 'done' ? 'works' : 'NOT ENDED by time limit', detail: 'endsAt set=' + !!e + ' phase=' + S.phase }; });
  await R('Q7 quiz completion by score', 'Medium', () => { const [d1] = __mk({ mode: 'timed', timer: 0 }, { cap: { done: { score: 40 } } }); acSubmit(d1.pid, __ok(S.act.c.qs[S.qi])); serverTick(); return { verdict: S.phase == 'done' ? 'works' : 'phase=' + S.phase + ' (score ' + S.scores[d1.pid] + ' >= 40, not ended until nextQ?)', detail: 'endReason=' + S.endReason }; });
  // Q8 rand.options reaches student + teacher preview mismatch
  await R('Q8 randomised options teacher preview order', 'Low', () => { const ds = __mk({ mode: 'timed', timer: 0 }, { cap: { rand: { options: true } } }); const q = S.act.c.qs[S.qi]; const stu = optsFor(q, ds[0].pid).map(o => o.id).join(), stu2 = optsFor(q, ds[1].pid).map(o => o.id).join(), orig = q.opts.map(o => o.id).join(); return { verdict: 'info', detail: 'orig==stu1:' + (orig == stu) + ' stu1==stu2:' + (stu == stu2) }; });
  // Q9 Free mode: timer value lost when toggling modes
  await R('Q9 mode toggle destroys timer', 'Low', () => { const a = newAct('ac'); a.set.timer = 45; E = { act: a, dirty: false, qo: 0 }; V = { v: 'edit' }; ACT.setMode({ v: 'free' }); ACT.setMode({ v: 'speed' }); return { verdict: a.set.timer == 20 ? 'CONFIRMED: 45 -> 20' : 'timer=' + a.set.timer, detail: '' }; });
  // Q10 quiz: pts range limit vs first3 reward range unvalidated
  await R('Q10 reward table / bonus unvalidated', 'Low', () => { const a = newAct('ac'); a.title='T'; a.instr='I'; a.c.qs=[sampleQ('mc')]; a.set.mode='first3'; a.set.rew=[-5,'abc',1e9]; a.set.bonus=-3; return { verdict: actIssues(a).length ? 'validated: ' + actIssues(a).join('; ') : 'CONFIRMED: no validation of negative/NaN/huge reward points or bonus', detail: JSON.stringify(a.set.rew) }; });
  console.log('PAGE ERRORS', JSON.stringify(errs)); await close();
})();
