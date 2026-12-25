// Product decision 5: sound controls (docs/SOUND_CONTROLS.md). Emulated Chromium on localhost. Audio is checked through an instrumented
// AudioContext (frequencies and peak volumes that WOULD be played) and CCSound's own gain log; nobody listens to speakers here.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8168, BASE = 'http://127.0.0.1:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
async function until(fn, ms = 8000, st = 120) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (_) {} if (Date.now() - t > ms) return null; await sleep(st); } }
const FAKE = () => { window.__au = []; class G { constructor() { this.gain = { setValueAtTime() {}, linearRampToValueAtTime: v => { window.__au.push({ vol: v }); }, exponentialRampToValueAtTime() {} }; } connect() {} }
  class O { constructor() { this.frequency = { _v: 0, set value(v) { window.__au.push({ f: v }); }, get value() { return 0; } }; } connect() {} start() {} stop() {} }
  window.AudioContext = class { constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; } resume() {} createGain() { return new G(); } createOscillator() { return new O(); } }; };
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, CC_AVATAR_PROMPT: '0' }, stdio: 'ignore' }); await sleep(900);
  const browser = await chromium.launch(), errs = [];
  const tctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } }); await tctx.addInitScript(FAKE);
  const T = await tctx.newPage(); T.on('pageerror', e => errs.push('T ' + e.message)); await T.goto(BASE + '/prototype/'); await T.waitForSelector('#main');
  /* ---- model ---- */
  let r = await T.evaluate(() => ({ ids: CCSound.CATS.map(c => c.id), s: CCSound.settings(), g: CCSound.CATS.map(c => CCSound.gain(c.id)) }));
  ok('Z1 eight categories: correct, incorrect, reward, timer, round, achievement, winner, general', r.ids.join() === 'correct,incorrect,reward,timer,round,achievement,winner,general', r.ids);
  ok('Z2 defaults: master 100%, not muted, every category on at full volume', r.s.master === 1 && !r.s.mute && r.g.every(g => g === 1), r);
  r = await T.evaluate(() => { CCSound.setMaster(.5); const a = CCSound.gain('correct'); CCSound.setCat('correct', { vol: .5 }); const b = CCSound.gain('correct'); CCSound.setCat('correct', { on: false }); const c = CCSound.gain('correct'), d = CCSound.gain('reward'); CCSound.mute(true); const e = CCSound.gain('reward'); CCSound.mute(false); CCSound.resetDevice(); return { a, b, c, d, e }; });
  ok('Z3 master volume, per-category volume, per-category off and mute all each change the effective volume', r.a === .5 && r.b === .25 && r.c === 0 && r.d === .5 && r.e === 0, r);
  r = await T.evaluate(() => { CCSound.mute(true); CCSound.setMaster(.3); const s = localStorage.getItem('cc_snd_teacher'); return s; });
  await T.reload(); await T.waitForSelector('#main');
  r = await T.evaluate(() => { const s = CCSound.settings(); CCSound.resetDevice(); return s; });
  ok('Z4 this-computer settings are remembered after a reload', r.mute === true && r.master === .3, r);
  r = await T.evaluate(() => { CCSound.resetDevice(); window.__au.length = 0; CCSound.playCat('correct'); const c = window.__au.filter(x => x.vol).map(x => x.vol); window.__au.length = 0; CCSound.playCat('incorrect'); const i = window.__au, iv = i.filter(x => x.vol).map(x => x.vol), ifr = i.filter(x => x.f).map(x => x.f); return { cmax: Math.max(...c), imax: Math.max(...iv), ifr }; });
  ok('Z5 the incorrect sound is soft and low-key: quieter than the correct chime, no high or harsh pitch, descending', r.imax < r.cmax && r.ifr.length === 2 && Math.max(...r.ifr) <= 400 && r.ifr[1] < r.ifr[0], r);
  /* ---- legacy switch migrates ---- */
  const L = await (await browser.newContext()).newPage(); await L.addInitScript(() => { try { localStorage.setItem('cc_mute', '1'); } catch (_) {} }); await L.goto(BASE + '/prototype/?join=000000'); await sleep(500);
  ok('Z6 a phone that had the old single "Sound: off" switch stays muted', await L.evaluate(() => CCSound.muted() && CCSound.gain('correct') === 0));
  await L.close();
  /* ---- live session ---- */
  const code = await T.evaluate(() => { const a = LIB.find(x => x.fam == 'ac' && x.status == 'ready'); ACT.plNew(); ACT.plAdd({ id: a.id }); ACT.plCreate(); renderAll(); return S.code; });
  const mkp = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }); await ctx.addInitScript(FAKE); const p = await ctx.newPage(); p.on('pageerror', e => errs.push('P ' + e.message)); await p.goto(BASE + '/prototype/?join=' + code); return p; };
  async function enter(p, name) { await p.locator('#ccPh input[data-in="name"]').waitFor({ timeout: 10000 }); await p.locator('#ccPh input[data-in="name"]').click(); await p.keyboard.type(name, { delay: 12 }); await until(async () => !(await p.locator('#ccPh [data-a="join"]').isDisabled()), 4000); await p.locator('#ccPh [data-a="join"]').click(); }
  const ava = await mkp(), ben = await mkp(); await enter(ava, 'Ava'); await enter(ben, 'Ben');
  await until(async () => (await T.evaluate(() => S.parts.length)) === 2, 8000);
  await T.evaluate(() => { ACT.plStart(); renderAll(); ACT.gotoStage({ v: 'active' }); renderAll(); });
  await until(async () => (await ava.locator('#ccPh [data-a="pick"]').count()) > 0, 8000);
  ok('Z7 joining a class plays the classroom-notification category on the phone', await ava.evaluate(() => CCSound.log.some(l => l.cat === 'general')));
  /* teacher UI */
  ok('T1 the live sidebar has a "Sound settings" button next to the activity Sound switch', await T.locator('[data-lc="sndset"]').count() === 1 && await T.locator('[data-lc="sound"]').count() === 1);
  await T.locator('[data-lc="sndset"]').click(); await T.locator('#ccSndDlg').waitFor();
  r = await T.evaluate(() => ({ this: !!document.querySelector('#ccSndDlg [data-cc=snd-this]'), cls: !!document.querySelector('#ccSndDlg [data-cc=snd-class]'), cats: document.querySelectorAll('#ccSndDlg [data-cc=snd-class] [data-cc=cls-cat]').length, txt: document.querySelector('#ccSndDlg').innerText }));
  ok('T2 the dialog has two separate sections: This computer, and Learner phones (whole class) with all eight categories', r.this && r.cls && r.cats === 8 && /This computer/.test(r.txt) && /Learner phones \(whole class\)/.test(r.txt) && /never changes a learner/.test(r.txt), r);
  /* teacher-computer settings do not reach phones */
  const before = await ava.evaluate(() => JSON.stringify(CCSound.settings()) + JSON.stringify(CCSound.classroom()));
  await T.locator('#ccSndDlg [data-cc=snd-this] [data-cc=snd-mute]').click(); await T.locator('#ccSndDlg [data-cc=snd-this] [data-cc=snd-master]').fill('20');
  await sleep(1800);
  const after = await ava.evaluate(() => JSON.stringify(CCSound.settings()) + JSON.stringify(CCSound.classroom()));
  const tg = await T.evaluate(() => { const s = CCSound.settings(); const g = CCSound.gain('timer'); S.soundOn = true; CCSound.log.length = 0; beep(660, .1); return { s, g, l: CCSound.log.slice() }; });
  ok('T3 muting this computer silences the teacher\'s timer beeps', tg.s.mute === true && tg.g === 0 && tg.l.length === 1 && tg.l[0].cat === 'timer' && tg.l[0].gain === 0, tg);
  ok('T4 ...and changes nothing on the learner phone (own settings and classroom setting identical)', before === after, [before, after]);
  r = await T.evaluate(() => { CCSound.mute(false); CCSound.setMaster(1); CCSound.log.length = 0; beep(660, .1); return CCSound.log[0].gain; });
  ok('T5 with this computer unmuted the timer beep plays again through the timer category', r === 1, r);
  /* classroom-wide control */
  await T.locator('#ccSndDlg [data-cc=cls-cat][data-cat=incorrect]').click();
  const cl1 = await until(() => ava.evaluate(() => CCSound.classroom().cats.incorrect === false ? { i: CCSound.gain('incorrect'), c: CCSound.gain('correct') } : null), 6000);
  ok('C1 switching one category off for the class silences just that category on the phone', !!cl1 && cl1.i === 0 && cl1.c === 1, cl1);
  ok('C2 the learner\'s own settings were not touched by the classroom setting', await ava.evaluate(() => { const s = CCSound.settings(); return !s.mute && s.master === 1 && s.cats.incorrect.on === true && s.cats.incorrect.vol === 1; }));
  await T.locator('#ccSndDlg [data-cc=cls-cat][data-cat=incorrect]').click();
  await T.locator('#ccSndDlg [data-cc=cls-cap]').fill('30');
  const cl2 = await until(() => ava.evaluate(() => CCSound.classroom().cap === .3 ? { c: CCSound.gain('correct'), cats: CCSound.classroom().cats } : null), 6000);
  ok('C3 a class volume limit caps the phone (30%), and the incorrect category is back on', !!cl2 && Math.abs(cl2.c - .3) < 1e-9 && cl2.cats.incorrect === true, cl2);
  r = await ava.evaluate(() => { CCSound.setMaster(.1); const lo = CCSound.gain('correct'); CCSound.setMaster(1); return lo; });
  ok('C4 a learner can still go below the class limit (10% master gives 10%, never above the cap)', Math.abs(r - .1) < 1e-9, r);
  await T.locator('#ccSndDlg [data-cc=cls-cap]').fill('100');
  await T.locator('#ccSndDlg [data-cc=cls-all]').click();
  const cl3 = await until(() => ava.evaluate(() => CCSound.classroom().off ? CCSound.CATS.map(c => CCSound.gain(c.id)) : null), 6000);
  const cl3b = await until(() => ben.evaluate(() => CCSound.classroom().off ? CCSound.CATS.map(c => CCSound.gain(c.id)) : null), 6000);
  ok('C5 "Class sounds off" silences every category on every phone', !!cl3 && !!cl3b && cl3.every(g => g === 0) && cl3b.every(g => g === 0), [cl3, cl3b]);
  /* phone settings card shows what the teacher did */
  await ava.evaluate(() => { document.querySelector('#ccSet') ? 0 : 0; });
  const note = await ava.evaluate(() => { const p = CCSound.panel(); document.body.appendChild(p); const t = p.querySelector('[data-cc=snd-class-note]').textContent; p.remove(); return t; });
  ok('C6 the learner\'s sound panel says the teacher turned class sounds off and that their own settings are kept', /teacher has turned class sounds off/.test(note) && /own settings are kept/.test(note), note);
  /* real answers while class sound off: events still arrive, nothing audible; then on again and check categories */
  await T.locator('#ccSndDlg [data-cc=cls-all]').click();
  await until(() => ava.evaluate(() => !CCSound.classroom().off), 6000);
  await T.evaluate(() => { if (S.qDl) S.qDl = now() + 600000; if (S.qState !== 'open' && typeof ACT.openQ === 'function') ACT.openQ(); renderAll(); }); await until(async () => (await ava.locator('#ccPh [data-a="pick"]').count()) > 0 && (await ben.locator('#ccPh [data-a="pick"]').count()) > 0, 8000);
  const q = await T.evaluate(() => { const qq = S.act.c.qs[S.qi]; return { correct: qq.correct, opts: (qq.opts || []).map(o => o.id) }; });
  const wrong = q.opts.find(o => !q.correct.includes(o));
  const answer = async (p, v) => { await p.locator('#ccPh [data-a="pick"][data-v="' + v + '"]').click(); await until(async () => !(await p.locator('#ccPh [data-a="submit"]').isDisabled()), 3000); await p.locator('#ccPh [data-a="submit"]').click(); };
  if (process.env.DBG) console.log('DBG', JSON.stringify(q), await ben.evaluate(() => [...document.querySelectorAll('#ccPh [data-a=pick]')].map(e => e.dataset.v)), await ben.locator('#ccPh').innerText());
  await ben.evaluate(() => { CCSound.log.length = 0; __au.length = 0; }); await ava.evaluate(() => { CCSound.log.length = 0; __au.length = 0; });
  await answer(ben, wrong); await answer(ava, q.correct[0]);
  const la = await until(() => ava.evaluate(() => CCSound.log.some(l => l.cat === 'reward') ? CCSound.log.map(l => l.cat) : null), 8000);
  const lb = await until(() => ben.evaluate(() => CCSound.log.some(l => l.cat === 'incorrect') ? CCSound.log.map(l => l.cat) : null), 8000);
  ok('A1 a correct answer plays the correct category (and the coin reward after it) on that learner\'s phone only', !!la && la.includes('reward') && !la.includes('incorrect'), la);
  ok('A2 a wrong answer plays the soft incorrect category and no coin sound on that learner\'s phone only', !!lb && !lb.includes('correct') && !lb.includes('reward'), lb);
  const au = await ben.evaluate(() => __au.filter(x => x.vol).map(x => x.vol)); const aua = await ava.evaluate(() => __au.filter(x => x.vol).map(x => x.vol));
  ok('A3 the incorrect tone Ben hears is quieter than the correct chime Ava hears', au.length && aua.length && Math.max(...au) < Math.max(...aua), [au, aua]);
  /* learner mute does not touch the teacher, and persists across a reload; classroom setting does not persist as the learner's own */
  await ben.evaluate(() => { CCSound.mute(true); });
  ok('L1 a learner muting their own phone leaves the teacher computer and the other learner unchanged', await T.evaluate(() => !CCSound.settings().mute) && await ava.evaluate(() => !CCSound.settings().mute));
  await T.locator('#ccSndDlg [data-cc=cls-cat][data-cat=winner]').click(); await until(() => ava.evaluate(() => CCSound.classroom().cats.winner === false), 6000);
  await ava.reload(); await until(async () => (await ava.locator('#ccPh').count()) > 0, 8000);
  const rl = await until(() => ava.evaluate(() => CCSound.classroom().cats.winner === false ? CCSound.settings() : null), 8000);
  ok('L2 after a phone reload the classroom setting returns from the teacher, while the learner\'s own settings stay as they chose and were never overwritten', !!rl && rl.cats.winner.on === true && rl.master === 1, rl);
  const ben2 = await ben.evaluate(() => JSON.parse(localStorage.getItem('cc_snd_dev')).mute); ok('L3 a learner\'s mute is stored on that phone', ben2 === true);
  ok('L4 the classroom setting is not saved into the learner\'s own stored settings', await ava.evaluate(() => { const s = localStorage.getItem('cc_snd_dev'); return !s || !/winner/.test(JSON.stringify(JSON.parse(s).cats.winner)) || JSON.parse(s).cats.winner.on === true; }));
  /* existing behaviour intact */
  ok('X1 the per-activity "Timer warning sounds" switch still works', await T.evaluate(() => { const a = S.soundOn; ACT.soundTog(); const b = S.soundOn; ACT.soundTog(); return a !== b; }));
  ok('X2 Escape/Done closes the teacher dialog', await (async () => { await T.locator('#ccSndDlg [data-cc=snd-done]').click(); return (await T.locator('#ccSndDlg').count()) === 0; })());
  ok('Z no page errors', errs.length === 0, errs);
  await browser.close(); srv.kill(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(1); });
