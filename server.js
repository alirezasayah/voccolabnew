// Class Contest self-hosted server. Zero dependencies (Node 18+). Serves the app and a small realtime relay (Server-Sent Events).
// The teacher's browser is the authority for the class; this server only forwards messages and stores nothing.
//   node server.js                 -> http://localhost:8080
// Env: CC_TEACHER_KEY (optional: teachers must enter it before a class can be opened), PORT, HOST, RELAY_MODE=directed|broadcast (broadcast is for tests only), CC_TRANSPORT, CC_SUPABASE_URL, CC_SUPABASE_ANON_KEY, CC_MAX_LEARNERS, CC_FORCE_CRYPTO=1
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const TEACHER_KEY = process.env.CC_TEACHER_KEY || '';
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '0.0.0.0', MODE = process.env.RELAY_MODE || 'directed';
const PUB = path.join(__dirname, 'public'), DIST = process.env.CC_DIST || path.join(__dirname, 'dist'), MAX_BODY = 1_000_000, MAX_PHONES = +process.env.CC_MAX_PHONES || 120;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const HOSTED = process.env.CC_HOSTED === '1';
const isLocal = req => !req.headers['x-forwarded-for'] && /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || '');
const channels = new Map(); // code -> { token, host: res|null, phones: Map(id -> res), last: ts }
const rate = new Map();     // sender key -> [count, windowStart]
const okCode = s => /^[0-9]{6}$/.test(s || ''), okId = s => /^[A-Za-z0-9_-]{8,64}$/.test(s || '');
const ev = (res, obj) => { try { res.write('data: ' + JSON.stringify(obj) + '\n\n'); } catch (_) {} };
function limited(key) { const t = Date.now(), r = rate.get(key); if (!r || t - r[1] > 1000) { rate.set(key, [1, t]); return false; } return ++r[0] > 80; }
setInterval(() => { const t = Date.now(); for (const [k, r] of rate) if (t - r[1] > 5000) rate.delete(k); for (const [c, ch] of channels) if (!ch.host && !ch.phones.size && t - ch.last > 3600_000) channels.delete(c); }, 60_000).unref();
setInterval(() => { for (const ch of channels.values()) { if (ch.host) try { ch.host.write(': hb\n\n'); } catch (_) {} for (const r of ch.phones.values()) try { r.write(': hb\n\n'); } catch (_) {} } }, 20_000).unref();

function sse(req, res, q) {
  const code = q.get('ch'), role = q.get('role'), id = q.get('id'), token = q.get('token') || '';
  if (!okCode(code) || !okId(id) || (role !== 'host' && role !== 'phone')) { res.writeHead(400); return res.end('bad request'); }
  let ch = channels.get(code);
  if (HOSTED && role === 'host' && !isLocal(req)) { res.writeHead(403); return res.end('host runs on the server'); }
  if (role === 'host' && TEACHER_KEY && q.get('key') !== TEACHER_KEY) { res.writeHead(401); return res.end('teacher key required'); }
  if (role === 'host') {
    if (ch && ch.token !== token && ch.host) { res.writeHead(409); return res.end('code in use'); }
    if (!ch) { if (token.length < 16) { res.writeHead(400); return res.end('bad token'); } ch = { token, host: null, phones: new Map(), last: Date.now() }; channels.set(code, ch); }
    else if (ch.token !== token) { res.writeHead(409); return res.end('code in use'); }
  } else if (!ch) { ch = { token: null, host: null, phones: new Map(), last: Date.now() }; channels.set(code, ch); }
  if (role === 'phone' && ch.phones.size >= MAX_PHONES && !ch.phones.has(id)) { res.writeHead(429); return res.end('class is full'); }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 1500\n\n');
  ch.last = Date.now();
  if (role === 'host') {
    if (ch.host) try { ch.host.end(); } catch (_) {}
    ch.host = res; ev(res, { k: 'sys', phones: [...ch.phones.keys()] });
    for (const r of ch.phones.values()) ev(r, { k: 'sys', host: true });
  } else {
    const old = ch.phones.get(id); if (old) try { old.end(); } catch (_) {}
    ch.phones.set(id, res); ev(res, { k: 'sys', host: !!ch.host });
  }
  req.on('close', () => {
    ch.last = Date.now();
    if (role === 'host') { if (ch.host === res) { ch.host = null; for (const r of ch.phones.values()) ev(r, { k: 'sys', host: false }); } }
    else if (ch.phones.get(id) === res) { ch.phones.delete(id); if (ch.host) ev(ch.host, { k: 'gone', from: id }); }
  });
}
function send(req, res) {
  let size = 0; const parts = [];
  req.on('data', c => { size += c.length; if (size > MAX_BODY) { res.writeHead(413); res.end(); req.destroy(); } else parts.push(c); });
  req.on('end', () => {
    if (size > MAX_BODY) return;
    let b; try { b = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch (_) { res.writeHead(400); return res.end('bad json'); }
    const ch = channels.get(b && b.ch); if (!ch || !okId(b.id) || (b.role !== 'host' && b.role !== 'phone') || typeof b.msg !== 'object' || !b.msg) { res.writeHead(400); return res.end('bad request'); }
    if (HOSTED && b.role === 'host' && !isLocal(req)) { res.writeHead(403); return res.end('not host'); }
    if (limited(b.ch + ':' + b.id)) { res.writeHead(429); return res.end('slow down'); }
    ch.last = Date.now();
    if (b.role === 'host') {
      if (ch.token !== b.token || !ch.host) { res.writeHead(403); return res.end('not host'); }
      const m = { ...b.msg, from: 'host' };
      if (MODE === 'broadcast') { for (const r of ch.phones.values()) ev(r, m); }
      else if (b.to) { const r = ch.phones.get(b.to); if (r) ev(r, m); }
      else for (const r of ch.phones.values()) ev(r, m);
    } else {
      if (!ch.phones.has(b.id)) { res.writeHead(403); return res.end('not connected'); }
      const m = { ...b.msg, from: b.id };
      if (ch.host) ev(ch.host, m);
      if (MODE === 'broadcast') for (const [k, r] of ch.phones) if (k !== b.id) ev(r, m);
    }
    res.writeHead(204); res.end();
  });
}
function configJs() {
  const c = { transport: process.env.CC_TRANSPORT || 'http', maxLearners: +process.env.CC_MAX_LEARNERS || 30, forceCrypto: process.env.CC_FORCE_CRYPTO === '1', avatarPrompt: process.env.CC_AVATAR_PROMPT !== '0', teacherKey: !!TEACHER_KEY && !HOSTED };
  if (process.env.CC_SUPABASE_URL) { c.supabaseUrl = process.env.CC_SUPABASE_URL; c.supabaseAnonKey = process.env.CC_SUPABASE_ANON_KEY || ''; }
  return 'window.CC_CONFIG=' + JSON.stringify(c) + ';\n';
}
/* Static files from one folder. `root` is public/ (the classroom PROTOTYPE, served only under /prototype/) or dist/ (the production React app, served at /). */
function stat(req, res, p, root) {
  root = root || PUB;
  if (p === '/' || p === '') p = '/index.html';
  if (p === '/join' && root === PUB) p = '/index.html';
  const f = path.normalize(path.join(root, decodeURIComponent(p)));
  if (!f.startsWith(root + path.sep) && f !== root) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); res.end(d);
  });
}
/* The production app at "/". It is NEVER the prototype: if the React build is missing the server says so (503) and stops. */
function app(req, res, p) {
  const idx = path.join(DIST, 'index.html');
  if (!fs.existsSync(idx)) {
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>VOCCO Lab</title><body style="font:16px system-ui;background:#171321;color:#F8F7FC;padding:24px;max-width:560px;margin:auto"><h1>The application is not built</h1><p>This server has no production build (<code>dist/</code>). Run <code>npm run build</code> and restart. The prototype is not shown here on purpose; it is only available at <a style="color:#B99AFF" href="/prototype/">/prototype/</a>.</p>');
  }
  const f = path.normalize(path.join(DIST, decodeURIComponent(p)));
  if (f.startsWith(DIST + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile()) return stat(req, res, p, DIST);
  if (path.extname(p)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('not found'); }
  return stat(req, res, '/index.html', DIST);   /* single-page-app fallback */
}
/* Health of the backend as the React app sees it. 200 only when the server AND the PostgreSQL database (with the schema applied) answer. */
let BUILD = 'unknown'; try { BUILD = JSON.parse(fs.readFileSync(path.join(__dirname, 'build-info.json'), 'utf8')).build; } catch (_) {}   /* visible marker so a pushed change can be recognised in the running app */
let PGDRIVER; try { PGDRIVER = require('pg'); } catch (_) { PGDRIVER = null; }
function dbHealth() {
  const url = process.env.DATABASE_URL;
  if (!url) return Promise.resolve('not_configured');
  const Q = "select to_regclass('public.sessions') is not null as ok";
  if (PGDRIVER) {
    return new Promise(resolve => {
      const c = new PGDRIVER.Client({ connectionString: url, connectionTimeoutMillis: 3000 }); let done = false;
      const fin = v => { if (!done) { done = true; try { c.end(); } catch (_) {} resolve(v); } };
      setTimeout(() => fin('down'), 4000);
      c.connect().then(() => c.query(Q)).then(r => fin(r.rows[0] && r.rows[0].ok ? 'up' : 'schema_missing')).catch(() => fin('down'));
    });
  }
  /* interim path until the pg driver is installed: ask the psql client, if the machine has one */
  return new Promise(resolve => {
    require('child_process').execFile('psql', [url, '-X', '-Atc', Q.replace('as ok', '')], { timeout: 4000 }, (e, out) => {
      if (e && e.code === 'ENOENT') return resolve('driver_missing');
      if (e) return resolve('down');
      resolve(String(out).trim() === 't' ? 'up' : 'schema_missing');
    });
  });
}
async function health(res) {
  const database = await dbHealth(), ok = database === 'up';
  res.writeHead(ok ? 200 : 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': process.env.CC_API_CORS || '*' });
  res.end(JSON.stringify({ status: ok ? 'ok' : 'degraded', server: 'up', build: BUILD, database, features: { auth: false, api: false, live: false } }));
}
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/relay/sse' && req.method === 'GET') return sse(req, res, u.searchParams);
  if (u.pathname === '/relay/send' && req.method === 'POST') return send(req, res);
  if (u.pathname === '/relay/auth') { const ok = !TEACHER_KEY || u.searchParams.get('key') === TEACHER_KEY; res.writeHead(ok ? 204 : 401); return res.end(); }
  if (HOSTED && (u.pathname === '/t' || u.pathname.startsWith('/t/'))) return require('./hosted').handle(req, res, u, server);
  if (u.pathname === '/api/health') return health(res);
  if (u.pathname.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'not_implemented' })); }
  if (u.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (u.pathname === '/config.js' || u.pathname === '/prototype/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(configJs()); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (u.pathname === '/prototype') { res.writeHead(301, { Location: '/prototype/' + u.search }); return res.end(); }
  if (u.pathname.startsWith('/prototype/')) return stat(req, res, u.pathname.slice('/prototype'.length), PUB);
  app(req, res, u.pathname);
});
server.keepAliveTimeout = 65_000;
if (require.main === module) server.listen(PORT, HOST, () => console.log(`Class Contest on http://${HOST}:${PORT} (relay mode: ${MODE})`));
module.exports = { server, channels };
