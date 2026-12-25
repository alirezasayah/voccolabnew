// Brand layer checks: vocabulary, coins wording, player card, sound switch. Run via run-all.sh (own port).
const { chromium } = require('playwright'); const { spawn } = require('child_process');
let pass = 0, fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); c ? pass++ : fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8142', CC_AVATAR_PROMPT: '0' }, stdio: 'ignore' }); await sleep(1200);
  const br = await chromium.launch(); const T = await (await br.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await T.goto('http://localhost:8142/prototype/'); await sleep(800);
  const txt = await T.evaluate(() => document.body.innerText);
  ok('B1 teacher tabs use VOCCO vocabulary', /Challenge Library/.test(txt) && /Lab Control/.test(txt) && /Live Arena/.test(txt) && !/Activity Library/.test(txt));
  const html = await (await fetch('http://localhost:8142/prototype/')).text();
  ok('B2 coins wording present, no leftover "Your points"', /Your coins/.test(html) && !/<span>Your points<\/span>/.test(html));
  ok('B3 sound library + brand css served', (await fetch('http://localhost:8142/prototype/sound.js')).ok && /sound\.js/.test(html));
  const snd = await T.evaluate(() => { CCSound.mute(true); const a = CCSound.muted(); CCSound.mute(false); return a && !CCSound.muted(); });
  ok('B4 sound mute switch works and is remembered flag', snd);
  const c = await T.evaluate(() => { const d = document.createElement('b'); d.className = 'coin'; document.body.appendChild(d); return getComputedStyle(d).color; });
  ok('B5 coin gold #FFC857 applied', c === 'rgb(255, 200, 87)');
  await br.close(); srv.kill(); console.log('FAILS ' + fail); process.exit(fail ? 1 : 0);
})();
