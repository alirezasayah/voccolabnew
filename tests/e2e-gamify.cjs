// VOCCO Lab progression: levels, badges, Trophy Room, result strip. Part A drives the progression engine with synthetic verified events
// (so every threshold / badge / edge case is exercised). Part B uses the real engine: real server, teacher page, 2 emulated phones.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8143, BASE = 'http://127.0.0.1:' + PORT;
let fails = 0, total = 0; const ok = (n, c, x) => { total++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 120) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(step); } }
(async () => {
  const env = { ...process.env, PORT, CC_AVATAR_PROMPT: '0' };
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env, stdio: ['ignore', 'ignore', 'inherit'] });
  await until(async () => (await fetch(BASE + '/healthz')).ok);
  const browser = await chromium.launch(); const errs = [];
  // ---------------- Part A: engine ----------------
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 780 } }); const A = await ctxA.newPage(); A.on('pageerror', e => errs.push('A: ' + e.message));
  await A.goto(BASE + '/prototype/'); await A.waitForSelector('#main');
  const ev = (...a) => a; // helper no-op
  const run = (code) => A.evaluate(code);
  // L: thresholds
  const TH = [[1, 0], [2, 100], [3, 250], [4, 500], [5, 900], [6, 1500], [7, 2400], [8, 3600], [9, 5200], [10, 7200]];
  for (const [lv, th] of TH) {
    const r = await run(`(function(){CCGam._reset('t');CCGam.ingest('t',{ev:[{id:'c1',k:'coin',p:${th}}]});var at=CCGam.info('t').level;CCGam._reset('t');CCGam.ingest('t',{ev:[{id:'c1',k:'coin',p:${Math.max(0, th - 1)}}]});return [at,CCGam.info('t').level]})()`);
    ok('L' + lv + ' level ' + lv + ' starts at ' + th + ' lifetime coins (' + (th ? (th - 1) + ' stays one level lower' : 'base level') + ')', r[0] === lv && r[1] === (th ? lv - 1 : 1), r);
  }
  let r = await run(`(function(){CCGam._reset('t');CCGam.ingest('t',{ev:[{id:'c1',k:'coin',p:7200}]});var i=CCGam.info('t');return [i.max,i.pct,i.next,CCGam.cardBlock('t').textContent]})()`);
  ok('L11 max level shows a completed progression state', r[0] === true && r[1] === 100 && r[2] === null && /progression complete/.test(r[3]), r);
  r = await run(`(function(){CCGam._reset('t');CCGam.ingest('t',{ev:[{id:'c1',k:'coin',p:150}]});var i=CCGam.info('t');return [i.level,i.pct,i.next,i.nextName,CCGam.cardBlock('t').textContent]})()`);
  ok('L12 progress to next level and next threshold are shown (150 coins -> 33% to 250)', r[0] === 2 && r[1] === 33 && r[2] === 250 && /next level at 250 coins/.test(r[4]) && /Level 2/.test(r[4]), r);
  // persistence
  await run(`CCGam._reset('p');CCGam.ingest('p',{ev:[{id:'c1',k:'coin',p:300},{id:'d1',k:'done',ac:false,team:false}]});0`);
  await A.reload(); await A.waitForSelector('#main');
  r = await run(`(function(){var i=CCGam.info('p'),s=CCGam.state('p');return [i.level,i.life,!!s.badges.first_challenge]})()`);
  ok('L13 level, lifetime coins and badges persist after a page reload', r[0] === 3 && r[1] === 300 && r[2] === true, r);
  // spending / removal
  r = await run(`(function(){CCGam._reset('s');CCGam.ingest('s',{ev:[{id:'c1',k:'coin',p:260},{id:'c2',k:'coin',p:-200}]});var i=CCGam.info('s');return [i.level,i.life,i.bal]})()`);
  ok('L14 removing/spending coins lowers the balance but never the level or lifetime coins', r[0] === 3 && r[1] === 260 && r[2] === 60, r);
  // duplicates
  r = await run(`(function(){CCGam._reset('d');var g={ev:[{id:'c1',k:'coin',p:40},{id:'c2',k:'coin',p:30}]};CCGam.ingest('d',g);CCGam.ingest('d',g);CCGam.ingest('d',{ev:[{id:'c1',k:'coin',p:40},{id:'c2',k:'coin',p:30},{id:'c3',k:'coin',p:5}]});var i=CCGam.info('d');return [i.life,i.bal]})()`);
  ok('L15 replayed / re-sent coin events are not counted twice (40+30+5 = 75)', r[0] === 75 && r[1] === 75, r);
  // level-up notification is non-blocking
  await run(`CCGam._reset('u');CCGam.ingest('u',{ev:[{id:'c1',k:'coin',p:120}]});0`);
  r = await run(`(function(){var t=document.querySelector('.cctoast.level');return t?[t.textContent,getComputedStyle(t).pointerEvents,!document.querySelector('.ccx[role=dialog]')]:null})()`);
  ok('L16 level-up shows a small toast that ignores touches (no modal)', !!r && /Level up/.test(r[0]) && /Level 2/.test(r[0]) && r[1] === 'none' && r[2] === true, r);
  // badges
  const B = async (name, evs, id, expect = true) => { const out = await run(`(function(){CCGam._reset('b');var o=CCGam.ingest('b',{ev:${JSON.stringify(evs)}});return [!!CCGam.state('b').badges['${id}'],o.badges.filter(function(x){return x==='${id}'}).length]})()`); ok(name, out[0] === expect && out[1] === (expect ? 1 : 0), out); };
  const mk = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  await B('B1 First Challenge after 1 completed activity', [{ id: 'd0', k: 'done', ac: false }], 'first_challenge');
  await B('B2 Regular Player at 10 activities (not at 9)', mk(10, i => ({ id: 'd' + i, k: 'done', ac: false })), 'regular_player');
  await B('B2b not at 9', mk(9, i => ({ id: 'd' + i, k: 'done', ac: false })), 'regular_player', false);
  await B('B3 Dedicated Player at 50 activities', mk(50, i => ({ id: 'd' + i, k: 'done', ac: false })), 'dedicated_player');
  await B('B4 First Success on the first correct answer', [{ id: 'a0', k: 'ans', ok: true }], 'first_success');
  await B('B5 Sharp Mind at 10 correct answers', mk(10, i => ({ id: 'a' + i, k: 'ans', ok: true })), 'sharp_mind');
  await B('B6 Precision at 50 correct answers', mk(50, i => ({ id: 'a' + i, k: 'ans', ok: true })), 'precision');
  await B('B7 On a Roll at 3 consecutive correct answers', mk(3, i => ({ id: 'a' + i, k: 'ans', ok: true })), 'on_a_roll');
  await B('B8 Unstoppable at 5 consecutive correct answers', mk(5, i => ({ id: 'a' + i, k: 'ans', ok: true })), 'unstoppable');
  await B('B9 Perfect Round: graded quiz, all correct', [{ id: 'd0', k: 'done', ac: true, total: 4, right: 4, wrong: 0 }], 'perfect_round');
  await B('B10 Team Player: completed team activity', [{ id: 'd0', k: 'done', ac: false, team: true }], 'team_player');
  await B('B11 Team Champion: explicit team-winner event', [{ id: 'w0', k: 'teamwin' }], 'team_champion');
  // negatives / edge cases
  await B('E1 streak broken by a wrong answer (2 right, wrong, 2 right) -> no On a Roll', [{ id: 'a1', k: 'ans', ok: true }, { id: 'a2', k: 'ans', ok: true }, { id: 'a3', k: 'ans', ok: false }, { id: 'a4', k: 'ans', ok: true }, { id: 'a5', k: 'ans', ok: true }], 'on_a_roll', false);
  await B('E2 4 right, wrong, 4 right -> no Unstoppable (streak resets)', [...mk(4, i => ({ id: 'x' + i, k: 'ans', ok: true })), { id: 'w', k: 'ans', ok: false }, ...mk(4, i => ({ id: 'y' + i, k: 'ans', ok: true }))], 'unstoppable', false);
  await B('E3 Perfect Round NOT awarded when the activity has no graded answers', [{ id: 'd0', k: 'done', ac: false, total: 0, right: 0, wrong: 0 }], 'perfect_round', false);
  await B('E4 Perfect Round NOT awarded with one wrong answer', [{ id: 'd0', k: 'done', ac: true, total: 4, right: 3, wrong: 1 }], 'perfect_round', false);
  await B('E5 Perfect Round NOT awarded when not every question was answered', [{ id: 'd0', k: 'done', ac: true, total: 4, right: 2, wrong: 0 }], 'perfect_round', false);
  await B('E6 Team Champion NOT awarded by a completed team activity alone', [{ id: 'd0', k: 'done', ac: false, team: true }], 'team_champion', false);
  await B('E7 Team Champion NOT awarded by coins or answers', [{ id: 'c0', k: 'coin', p: 500 }, { id: 'a0', k: 'ans', ok: true }], 'team_champion', false);
  await B('E8 unknown / malformed events award nothing', [{ id: 'z1', k: 'ans' }, { id: 'z2', k: 'mystery', ok: true }, { k: 'done' }], 'first_challenge', false);
  r = await run(`(function(){CCGam._reset('n');var o1=CCGam.ingest('n',{ev:[{id:'a1',k:'ans',ok:true}]});var o2=CCGam.ingest('n',{ev:[{id:'a1',k:'ans',ok:true},{id:'a2',k:'ans',ok:true}]});var o3=CCGam.ingest('n',{ev:[{id:'a9',k:'ans',ok:true}]});return [o1.badges.length,o2.badges.length,o3.badges.length,Object.keys(CCGam.state('n').badges).length]})()`);
  ok('E9 a badge is never awarded twice (later events and replays award nothing new)', r[0] === 1 && r[1] === 0 && r[2] === 1 && r[3] === 2, r); // a1 -> first_success; a1+a2 replay -> none; a9 (3rd correct) -> on_a_roll
  r = await until(async () => await run(`document.querySelectorAll('.cctoast.badge').length`), 20000, 300);
  ok('E10 badge notifications are small toasts (not modals)', r >= 1 && await run(`!document.querySelector('.ccx[role=dialog]')`));
  // Trophy Room
  await run(`CCGam._reset('Tia');CCGam.ingest('Tia',{ev:[{id:'c1',k:'coin',p:300},{id:'c2',k:'coin',p:-50},{id:'a1',k:'ans',ok:true},{id:'d1',k:'done',ac:false}]});CCGam.openTrophy('Tia',null);0`);
  const tr = await run(`(function(){var q=function(s){return Array.prototype.slice.call(document.querySelectorAll('#ccTrophy '+s))};return {all:q('.bd').length,earned:q('.bd.earned').map(function(x){return x.dataset.badge}).sort(),locked:q('.bd.locked').length,text:document.getElementById('ccTrophy').innerText,lockReq:q('.bd.locked').every(function(x){return x.querySelector('span').textContent.length>10}),name:document.querySelector('#ccTrophy .trw b').textContent}})()`);
  ok('T1 Trophy Room lists all 11 badges; earned and locked are distinct states', tr.all === 11 && tr.earned.join() === 'first_challenge,first_success' && tr.locked === 9, tr);
  ok('T2 locked badges explain their requirement', tr.lockReq && /Complete 10 activities/.test(tr.text) && /Answer 50 questions correctly/.test(tr.text) && /No activity declares team winners yet/.test(tr.text));
  ok('T3 Trophy Room shows name, level, lifetime coins, balance, badge count', tr.name === 'Tia' && /Level 3 · Challenger/.test(tr.text) && /Lifetime coins earned\s*300/i.test(tr.text.replace(/\n/g, ' ')) && /Current coin balance\s*250/i.test(tr.text.replace(/\n/g, ' ')) && /2 \/ 11/.test(tr.text), tr.text);
  const css = await run(`(function(){var e=document.querySelector('#ccTrophy .bd.earned'),l=document.querySelector('#ccTrophy .bd.locked');return [getComputedStyle(e).borderColor,getComputedStyle(l).borderStyle,getComputedStyle(l).opacity]})()`);
  ok('T4 earned = gold border, locked = dashed and dimmed', css[0] === 'rgb(255, 200, 87)' && css[1] === 'dashed' && +css[2] < 1, css);
  const wA = await run(`document.querySelector('#ccTrophy .tr').getBoundingClientRect().width`);
  ok('T5 Trophy Room fits a 390px phone (no horizontal overflow)', wA <= 390 && await run(`document.documentElement.scrollWidth<=390`), wA);
  await run(`document.getElementById('ccTrophy').remove();0`);
  // victory / completion strip
  const strip = async (res) => { await run(`document.querySelectorAll('.ccstrip').forEach(function(x){x.remove()});CCGam.result({sid:'S${Math.random().toString(36).slice(2)}',res:${JSON.stringify(res)}});0`); return await run(`(function(){var s=document.querySelector('.ccstrip');return s?[s.className,s.innerText]:null})()`); };
  let s = await strip({ done: true, fin: true, ac: true, score: 30, n: 5, rank: 1, tie: false, scored: true, winner: true, team: null });
  ok('V1 quiz, final, ranked first with coins -> Victory screen', !!s && /win/.test(s[0]) && /Victory! 1st place/.test(s[1]), s);
  s = await strip({ done: true, fin: true, ac: true, score: 30, n: 5, rank: 1, tie: true, scored: true, winner: true, team: null });
  ok('V2 tie for first is shown as shared, not as a single invented winner', !!s && /Shared 1st place/.test(s[1]), s);
  s = await strip({ done: true, fin: true, ac: true, score: 10, n: 5, rank: 3, tie: false, scored: true, winner: false, team: null });
  ok('V3 not first -> completion screen with rank, no Victory', !!s && /Activity complete/.test(s[1]) && !/Victory/.test(s[1]) && /3rd of 5/.test(s[1]), s);
  s = await strip({ done: true, fin: true, ac: false, score: 20, n: 5, rank: null, tie: false, scored: false, winner: false, team: null });
  ok('V4 activity without a ranking rule (not a quiz) -> completion, never Victory', !!s && /Activity complete/.test(s[1]) && !/Victory/.test(s[1]), s);
  s = await strip({ done: true, fin: false, ac: true, score: 30, n: 5, rank: 1, tie: false, scored: true, winner: false, team: null });
  ok('V5 not final yet (learner finished early) -> completion only, no Victory', !!s && !/Victory/.test(s[1]), s);
  s = await strip({ done: true, fin: true, ac: true, score: 0, n: 5, rank: 1, tie: true, scored: false, winner: false, team: null });
  ok('V6 nobody scored -> no winner is invented', !!s && !/Victory/.test(s[1]) && /Activity complete/.test(s[1]), s);
  s = await strip({ done: true, fin: true, ac: false, score: 12, n: 5, rank: null, tie: false, scored: false, winner: false, team: 40 });
  ok('V7 team result shows team coins, no team winner is declared', !!s && /squad earned 40 coins/.test(s[1]) && !/Victory|champion/i.test(s[1]), s);
  s = await run(`(function(){document.querySelectorAll('.ccstrip').forEach(function(x){x.remove()});var sid='SX';CCGam.result({sid:sid,res:{done:true,fin:true,ac:false,score:1,n:2,rank:null,winner:false}});CCGam.result({sid:sid,res:{done:true,fin:true,ac:false,score:1,n:2,rank:null,winner:false}});return document.querySelectorAll('.ccstrip').length})()`);
  ok('V8 the strip is shown once per result, not repeated on every frame', s === 1, s);
  await ctxA.close();

  // ---------------- Part B: real engine, server, 2 phones ----------------
  const teacher = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); teacher.on('pageerror', e => errs.push('teacher: ' + e.message));
  await teacher.goto(BASE + '/prototype/'); await teacher.waitForSelector('#main');
  const code = await teacher.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.launchAct({ id: a.id }); ACT.createSession(); renderAll(); return S.code; });
  const mkp = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/prototype/?join=' + code); return p; };
  async function enter(p, name) { await p.locator('#ccPh input[data-in="name"]').waitFor({ timeout: 10000 }); await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(name, { delay: 12 }); await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled()), 4000); await p.locator('#ccPh [data-a="join"]').click(); }
  const ava = await mkp(), ben = await mkp(); await enter(ava, 'Ava'); await enter(ben, 'Ben');
  await until(async () => (await teacher.evaluate(() => S.parts.length)) === 2, 8000);
  await teacher.evaluate(() => { ACT.start(); renderAll(); ACT.gotoStage({ v: 'active' }); renderAll(); });
  await until(async () => (await ava.locator('#ccPh [data-a="pick"]').count()) > 0, 8000);
  const q = await teacher.evaluate(() => { const qq = S.act.c.qs[S.qi]; return { correct: qq.correct, opts: (qq.opts || []).map(o => o.id) }; });
  const wrong = q.opts.find(o => !q.correct.includes(o));
  const answer = async (p, v) => { await p.locator('#ccPh [data-a="pick"][data-v="' + v + '"]').click(); await until(async () => !(await p.locator('#ccPh [data-a="submit"]').isDisabled()), 3000); await p.locator('#ccPh [data-a="submit"]').click(); };
  await answer(ben, wrong); await sleep(400); await answer(ava, q.correct[0]);
  const st = (p, n) => p.evaluate(n => { try { return JSON.parse(localStorage.getItem('cc_gam:' + n)); } catch (_) { return null; } }, n);
  const sa = await until(async () => { const s = await st(ava, 'ava'); return s && s.correct === 1 ? s : null; }, 8000);
  const led = await teacher.evaluate(() => { const pid = S.parts.find(p => p.name === 'Ava').id; return { pts: S.scores[pid], led: (S.led || []).filter(x => x.pid == pid).reduce((a, x) => a + x.pts, 0) }; });
  ok('R1 real engine: Ava\'s phone recorded 1 correct answer from the engine\'s graded result', !!sa && sa.correct === 1 && sa.streak === 1, sa);
  ok('R2 real engine: lifetime coins on the phone equal the engine ledger total for Ava', !!sa && sa.life === led.led && led.led > 0 && sa.bal === led.led, [sa && sa.life, led]);
  ok('R3 real engine: First Success was awarded, and only that (no participation-based badges)', !!sa && !!sa.badges.first_success && Object.keys(sa.badges).join() === 'first_success', sa && Object.keys(sa.badges));
  ok('R4 real engine: the badge-earned notification is a small toast', await until(async () => (await ava.locator('.cctoast:visible').count()) > 0, 4000));
  const sb = await st(ben, 'ben');
  ok('R5 real engine: Ben\'s wrong answer gives no coins, no correct count, streak 0', !!sb && sb.life === 0 && sb.correct === 0 && sb.streak === 0 && Object.keys(sb.badges).length === 0, sb);
  await ava.reload(); await until(async () => (await ava.locator('#ccPh').count()) > 0, 8000); await sleep(1500);
  const sa2 = await st(ava, 'ava');
  ok('R6 real engine: reloading the phone (frames replayed) does not double count coins or answers', !!sa2 && sa2.life === sa.life && sa2.correct === 1 && sa2.bal === sa.bal, sa2);
  // end the session: results come from the existing ranking
  await teacher.evaluate(() => { endSession('teacher'); renderAll(); });
  const vA = await until(async () => { const t = await ava.locator('.ccstrip:visible').count() ? await ava.locator('.ccstrip:visible').innerText() : ''; return t || null; }, 8000);
  const vB = await until(async () => { const t = await ben.locator('.ccstrip:visible').count() ? await ben.locator('.ccstrip:visible').innerText() : ''; return t || null; }, 8000);
  ok('R7 real engine: the learner ranked first by the existing results gets the Victory screen', /Victory! 1st place/.test(vA || ''), vA);
  ok('R8 real engine: the other learner gets a completion screen, not Victory', /Activity complete/.test(vB || '') && !/Victory/.test(vB || ''), vB);
  // player card shows level + trophy room opens
  await ava.locator('#ccAvChip').click();
  const card = await ava.locator('#ccCard').innerText();
  ok('R9 player card shows level, progress to the next level, and Trophy Room entry', /Level 1 · Rookie/.test(card) && /to Level 2/.test(card) && /Trophy Room/.test(card), card);
  await ava.locator('#ccCard [data-k=tr]').click();
  ok('R10 Trophy Room opens from the player card and shows Ava with 1 / 11 badges', await until(async () => /Ava/.test(await ava.locator('#ccTrophy').innerText()) && /1 \/ 11/.test(await ava.locator('#ccTrophy').innerText()), 3000));
  ok('R11 no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log('CHECKS ' + total + ' FAILS ' + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
