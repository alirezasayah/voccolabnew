// Integration of the production app (/) and the prototype (/prototype/), and the connection-error state. Emulated Chromium on localhost.
// The ConnectionGate is bundled with esbuild and STUBS for react-router-dom / supabase-js (those npm packages are not installable offline),
// so this tests the gate and the server routes, NOT the full production bundle. The database checks use a real PostgreSQL 16 started here (skipped if it cannot be).
const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const path = require('path'), fs = require('fs'), os = require('os');
const ROOT = path.join(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, skipped = 0; const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x)))); };
const skip = (n, why) => { skipped++; console.log('SKIP ' + n + ' :: ' + why); };
const get = async (u, o) => { const r = await fetch(u, o); return { s: r.status, t: await r.text(), h: r.headers, loc: r.headers.get('location') }; };
function startServer(port, env) { return spawn('node', ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: port, ...env }, stdio: 'ignore' }); }
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ccint-')), dist = path.join(tmp, 'dist'); fs.mkdirSync(dist);
  /* --- test bundle of the gate --- */
  const es = require('esbuild');
  fs.writeFileSync(path.join(tmp, 'stub.js'), 'export const BrowserRouter=0,Routes=0,Route=0,Link=0,Navigate=0,createClient=()=>({});');
  fs.writeFileSync(path.join(tmp, 'entry.tsx'), `import React from 'react'; import { createRoot } from 'react-dom/client'; import { ConnectionGate } from ${JSON.stringify(path.join(ROOT, 'src/app/ConnectionGate.tsx'))};
    createRoot(document.getElementById('root')!).render(<ConnectionGate><div data-cc="app-ok">APPLICATION CHILDREN</div></ConnectionGate>);`);
  await es.build({ entryPoints: [path.join(tmp, 'entry.tsx')], bundle: true, outfile: path.join(dist, 'app.js'), format: 'iife', jsx: 'automatic', define: { 'import.meta': '{"env":{}}', 'process.env.NODE_ENV': '"production"' }, alias: { 'react-router-dom': path.join(tmp, 'stub.js'), '@supabase/supabase-js': path.join(tmp, 'stub.js') }, nodePaths: ['/opt/npm-tools/node_modules'], logLevel: 'error' });
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><meta charset=utf-8><title>VOCCO Lab app</title><div id="root"></div><script src="/app.js"></script>');

  /* --- A. no React build present: "/" must say so and must NOT show the prototype --- */
  let srv = startServer(8170, { CC_DIST: path.join(tmp, 'nodist') }); await sleep(900); let B = 'http://127.0.0.1:8170';
  let r = await get(B + '/');
  ok('I1 "/" with no production build returns 503 and a clear message', r.s === 503 && /not built/i.test(r.t), r.s);
  ok('I2 ...and that page is not the prototype', !/class-contest|ccPh|id="main"|config\.js/.test(r.t), r.t.slice(0, 120));
  r = await get(B + '/index.html'); ok('I3 "/index.html" and unknown paths never serve prototype files either', r.s === 503 && !/ccPh/.test(r.t));
  r = await get(B + '/live.js'); ok('I4 prototype scripts are not reachable at the root (/live.js)', r.s === 503, r.s);
  r = await get(B + '/prototype/'); ok('I5 "/prototype/" serves the prototype', r.s === 200 && /ccPh|id="main"/.test(r.t) && /VOCCO/.test(r.t), r.s);
  r = await get(B + '/prototype', { redirect: 'manual' }); ok('I6 "/prototype" redirects to "/prototype/"', r.s === 301 && r.loc === '/prototype/', [r.s, r.loc]);
  r = await get(B + '/prototype/live.js'); ok('I7 prototype assets are served under /prototype/', r.s === 200 && /CCLive/.test(r.t), r.s);
  r = await get(B + '/prototype/config.js'); ok('I8 /prototype/config.js is the generated runtime config', r.s === 200 && /CC_CONFIG/.test(r.t), r.s);
  r = await get(B + '/api/health'); let j = {}; try { j = JSON.parse(r.t); } catch (_) {}
  ok('I9 /api/health without a database is 503 "degraded" / not_configured (no pretending)', r.s === 503 && j.status === 'degraded' && j.database === 'not_configured' && j.server === 'up' && /^\d{4}-\d{2}-\d{2}-[a-z]/.test(j.build) && j.features && j.features.auth === false, [r.s, j]);
  r = await get(B + '/api/teachers/login', { method: 'GET' }); ok('I10 other /api paths answer 404 JSON "not_implemented" (there is no fake login endpoint)', r.s === 404 && /not_implemented/.test(r.t), [r.s, r.t]);
  r = await get(B + '/relay/auth'); ok('I11 the prototype relay still works at its old address', r.s === 204, r.s);
  srv.kill(); await sleep(300);

  /* --- B. the gate, in a browser --- */
  const browser = await chromium.launch(), errs = [];
  async function open(url) { const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); return p; }
  srv = startServer(8171, { CC_DIST: dist }); await sleep(900); B = 'http://127.0.0.1:8171';
  r = await get(B + '/some/deep/link'); ok('G0 with a build present, a deep link gets the app shell (single-page fallback)', r.s === 200 && /VOCCO Lab app/.test(r.t), r.s);
  let p = await open(B + '/'); await p.waitForSelector('[data-cc=conn-error]', { timeout: 10000 });
  let txt = await p.locator('[data-cc=conn-error]').innerText();
  ok('G1 database not configured: the page shows a connection error, not the application', /not ready/i.test(txt) && /no database is configured/i.test(txt) && /build 20\d\d-/.test(txt) && await p.locator('[data-cc=app-ok]').count() === 0, txt.slice(0, 200));
  ok('G2 the error offers a retry button and only a labelled link to the prototype (nothing loads it automatically)', await p.locator('[data-cc=conn-retry]').count() === 1 && /separate offline demo/.test(txt) && p.url() === B + '/', p.url());
  ok('G3 there is no login form or fake sign-in on the error page', await p.locator('input').count() === 0);
  srv.kill(); await sleep(400);
  await p.locator('[data-cc=conn-retry]').click(); await sleep(1500);
  txt = await p.locator('[data-cc=conn-error]').innerText();
  ok('G4 server stopped: retry shows "Cannot reach the server"', /cannot reach the server/i.test(txt), txt.slice(0, 120));
  await p.close();

  /* --- C. with a real PostgreSQL 16 --- */
  const B16 = '/usr/lib/postgresql/16/bin', PGD = path.join(tmp, 'pg'), PORT = 55433; let pgUp = false;
  try {
    if (process.getuid && process.getuid() === 0 && fs.existsSync(B16 + '/initdb')) {
      fs.mkdirSync(PGD); execSync(`chown postgres ${PGD} && chmod a+rx ${tmp}`);
      execSync(`su postgres -c "${B16}/initdb -D ${PGD} -A trust >/dev/null && ${B16}/pg_ctl -D ${PGD} -o '-p ${PORT} -k /tmp' -l ${PGD}/log.txt -w start >/dev/null"`);
      pgUp = true;
    }
  } catch (e) { pgUp = false; }
  if (!pgUp) { skip('G5-G8 real PostgreSQL checks', 'cannot start a local PostgreSQL 16 here'); }
  else {
    const psql = (db, args) => execSync(`${B16}/psql -h /tmp -p ${PORT} -U postgres -X -q -v ON_ERROR_STOP=1 -d ${db} ${args}`, { stdio: 'pipe' });
    psql('postgres', '-c "create database vocco_int"');
    const URL_ = `postgresql://postgres@127.0.0.1:${PORT}/vocco_int`;
    srv = startServer(8172, { CC_DIST: dist, DATABASE_URL: `postgresql:///vocco_int?host=/tmp&port=${PORT}&user=postgres` }); await sleep(1000); B = 'http://127.0.0.1:8172';
    r = await get(B + '/api/health'); try { j = JSON.parse(r.t); } catch (_) { j = {}; }
    ok('G5 database reachable but the VOCCO Lab tables are not installed: health says schema_missing (503)', r.s === 503 && j.database === 'schema_missing', [r.s, j]);
    p = await open(B + '/'); await p.waitForSelector('[data-cc=conn-error]', { timeout: 10000 }); txt = await p.locator('[data-cc=conn-error]').innerText();
    ok('G6 ...and the page shows that exact problem', /tables are not installed/i.test(txt) && await p.locator('[data-cc=app-ok]').count() === 0, txt.slice(0, 160));
    const S = path.join(ROOT, 'supabase');
    psql('vocco_int', `-f ${S}/tests/00_supabase_stub.sql`); for (const f of fs.readdirSync(S + '/migrations').sort()) if (/^000[1-5]|^0007|^0008/.test(f)) psql('vocco_int', `-f ${S}/migrations/${f}`);
    await p.locator('[data-cc=conn-retry]').click(); await p.waitForSelector('[data-cc=app-ok]', { timeout: 10000 });
    r = await get(B + '/api/health'); try { j = JSON.parse(r.t); } catch (_) { j = {}; }
    ok('G7 after the migrations are applied, health is 200 / database up', r.s === 200 && j.status === 'ok' && j.database === 'up', [r.s, j]);
    ok('G8 ...and only then does Retry reveal the application', await p.locator('[data-cc=app-ok]').count() === 1 && await p.locator('[data-cc=conn-error]').count() === 0);
    await p.close(); srv.kill();
    execSync(`su postgres -c "${B16}/pg_ctl -D ${PGD} -m fast stop >/dev/null"`);
  }
  ok('Z no uncaught page errors', errs.length === 0, errs);
  await browser.close(); try { srv.kill(); } catch (_) {}
  console.log(fails ? 'FAILED ' + fails : 'ALL PASSED' + (skipped ? ' (' + skipped + ' skipped)' : '')); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(1); });
