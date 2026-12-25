// Applies the plain-PostgreSQL compatibility layer and the migrations, once each, in order, and records them in public._cc_migrations.
//   DATABASE_URL=postgresql://user:pass@host:5432/dbname node scripts/migrate.cjs [--seed]
// Safe to re-run: files already recorded are skipped. A file that fails is rolled back and the run stops.
// Uses the `pg` driver when installed, otherwise the `psql` client. --seed also applies 0006_demo_seed.sql (demo content; skipped by default).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const url = process.env.DATABASE_URL; if (!url) { console.error('DATABASE_URL is not set'); process.exit(2); }
const root = path.join(__dirname, '..', 'supabase'), seed = process.argv.includes('--seed');
const files = [['compat/plain_postgres.sql', path.join(root, 'compat/plain_postgres.sql')]].concat(
  fs.readdirSync(path.join(root, 'migrations')).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort().filter(f => seed || !/demo_seed/.test(f)).map(f => ['migrations/' + f, path.join(root, 'migrations', f)]));
let pg = null; try { pg = require('pg'); } catch (_) {}
const psql = (args, input) => execFileSync('psql', [url, '-X', '-q', '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
(async () => {
  const q = pg ? (() => { const c = new pg.Client({ connectionString: url }); return c.connect().then(() => ({ run: s => c.query(s), end: () => c.end() })); })() : null;
  const c = q ? await q : null;
  const sql = async s => c ? (await c.run(s)).rows : psql(['-At', '-c', s]).split('\n').filter(Boolean).map(x => [x]);
  await (c ? c.run : s => psql(['-c', s]))('create table if not exists public._cc_migrations (name text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await sql('select name from public._cc_migrations')).map(r => c ? r.name : r[0]));
  for (const [name, file] of files) {
    if (done.has(name)) { console.log('skip   ' + name); continue; }
    const body = fs.readFileSync(file, 'utf8').replace(/^\s*begin\s*;/im, '');
    try {
      if (c) { await c.run('begin'); await c.run(body); await c.run("insert into public._cc_migrations(name) values ('" + name + "')"); await c.run('commit'); }
      else psql(['-1'], body + "\ninsert into public._cc_migrations(name) values ('" + name + "');\n");
      console.log('applied ' + name);
    } catch (e) { if (c) { try { await c.run('rollback'); } catch (_) {} } console.error('FAILED  ' + name + ': ' + String(e.stderr || e.message).split('\n').slice(0, 3).join(' | ')); process.exit(1); }
  }
  if (c) c.end(); console.log('migrations complete');
})();
