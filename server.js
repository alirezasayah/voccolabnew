// Class Contest self-hosted server. Zero dependencies (Node 18+). Serves the app and a small realtime relay (Server-Sent Events).
// The teacher's browser is the authority for the class; this server only forwards messages and stores nothing.
//   node server.js                 -> http://localhost:8080
// Env: CC_TEACHER_KEY (optional: teachers must enter it before a class can be opened), PORT, HOST, RELAY_MODE=directed|broadcast (broadcast is for tests only), CC_TRANSPORT, CC_SUPABASE_URL, CC_SUPABASE_ANON_KEY, CC_MAX_LEARNERS, CC_FORCE_CRYPTO=1
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const TEACHER_KEY = process.env.CC_TEACHER_KEY || '';
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '0.0.0.0', MODE = process.env.RELAY_MODE || 'directed';
const PUB = path.join(__dirname, 'public'), MAX_BODY = 1_000_000, MAX_PHONES = +process.env.CC_MAX_PHONES || 120;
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
function stat(req, res, p) {
  if (p === '/' || p === '') p = '/index.html';
  if (p === '/join') p = '/index.html';
  const f = path.normalize(path.join(PUB, decodeURIComponent(p)));
  if (!f.startsWith(PUB + path.sep) && f !== PUB) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); res.end(d);
  });
}
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/relay/sse' && req.method === 'GET') return sse(req, res, u.searchParams);
  if (u.pathname === '/relay/send' && req.method === 'POST') return send(req, res);
  if (u.pathname === '/relay/auth') { const ok = !TEACHER_KEY || u.searchParams.get('key') === TEACHER_KEY; res.writeHead(ok ? 204 : 401); return res.end(); }
  if (HOSTED && (u.pathname === '/t' || u.pathname.startsWith('/t/'))) return require('./hosted').handle(req, res, u, server);
  if (u.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (u.pathname === '/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(configJs()); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  stat(req, res, u.pathname);
});
server.keepAliveTimeout = 65_000;
if (require.main === module) server.listen(PORT, HOST, () => console.log(`Class Contest on http://${HOST}:${PORT} (relay mode: ${MODE})`));
module.exports = { server, channels };
