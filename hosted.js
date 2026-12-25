// Hosted-teacher mode (CC_HOSTED=1). The server runs the approved prototype in a headless Chromium (one per teacher account)
// and the teacher uses it remotely at /t/ (screen stream + mouse/keyboard). Reloading or closing the teacher's tab does not end the class.
// Env: CC_TEACHERS="name:key,name2:key2" (required), CC_PUBLIC_URL (what students type; default = address the teacher used),
//      CC_DATA_DIR (default ./data; each teacher's library/results live in data/teachers/<name>), CC_IDLE_MIN (default 360),
//      CC_HOSTED_TEST=1 (TEST ONLY: enables /t/_rects used by the automated test; never enable in production).
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const TEACHERS = new Map(); for (const kv of (process.env.CC_TEACHERS || '').split(',')) { const i = kv.indexOf(':'); if (i > 0) TEACHERS.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); }
const DATA = path.resolve(process.env.CC_DATA_DIR || path.join(__dirname, 'data')), IDLE = (+process.env.CC_IDLE_MIN || 360) * 60_000, TEST = process.env.CC_HOSTED_TEST === '1';
const tokens = new Map();    // token -> { name, t }
const sessions = new Map();  // name -> { ctx, page, cdp, viewers:Set, last, w, h, ready:Promise }
const tries = new Map();     // ip -> [n, t]  login throttling
const send = (res, code, body, type) => { res.writeHead(code, { 'Content-Type': type || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(body); };
const json = (res, code, o) => send(res, code, JSON.stringify(o), 'application/json');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const slug = n => n.replace(/[^A-Za-z0-9_-]/g, '_');
function body(req, max = 20000) { return new Promise((ok, no) => { let s = 0; const p = []; req.on('data', c => { s += c.length; if (s > max) { no(new Error('too big')); req.destroy(); } else p.push(c); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(p).toString('utf8') || '{}')); } catch (e) { no(e); } }); }); }
function who(u, req) { const t = u.searchParams.get('token') || (req.headers.authorization || '').replace(/^Bearer /, ''); const r = tokens.get(t); return r ? r.name : null; }

async function ensure(name, w, h, pub, port) {
  let s = sessions.get(name);
  if (s && s.page && !s.page.isClosed()) { s.last = Date.now(); return s; }
  if (s && s.ready) return s.ready;
  let chromium; try { chromium = require('playwright').chromium; } catch (_) { throw new Error('Playwright is not installed on the server (npm i playwright && npx playwright install chromium)'); }
  s = { viewers: new Set(), last: Date.now(), w, h, frame: null };
  sessions.set(name, s);
  s.ready = (async () => {
    const dir = path.join(DATA, 'teachers', slug(name)); fs.mkdirSync(dir, { recursive: true });
    s.ctx = await chromium.launchPersistentContext(dir, { headless: true, viewport: { width: w, height: h }, args: ['--no-sandbox'] });
    s.page = s.ctx.pages()[0] || await s.ctx.newPage();
    s.page.on('pageerror', e => console.error('[hosted ' + name + '] page error: ' + e.message));
    s.cdp = await s.ctx.newCDPSession(s.page);
    s.cdp.on('Page.screencastFrame', f => {
      s.frame = { d: f.data, w: f.metadata.deviceWidth, h: f.metadata.deviceHeight };
      const m = 'data: ' + JSON.stringify(s.frame) + '\n\n'; for (const r of s.viewers) try { r.write(m); } catch (_) {}
      s.cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    });
    await s.page.goto('http://127.0.0.1:' + port + '/prototype/?hosted=1&pub=' + encodeURIComponent(pub.replace(/\/$/, '') + '/prototype'));   /* the students' address is the prototype's: "/" is the production app */
    await s.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 });
    return s;
  })();
  try { await s.ready; } catch (e) { sessions.delete(name); throw e; }
  return s;
}
async function resize(s, w, h) { w = Math.max(360, Math.min(3000, w | 0)); h = Math.max(300, Math.min(2000, h | 0)); if (s.w === w && s.h === h) return; s.w = w; s.h = h; await s.page.setViewportSize({ width: w, height: h }); }
setInterval(async () => {
  for (const [name, s] of sessions) {
    if (s.viewers.size || Date.now() - s.last < IDLE || !s.page) continue;
    const live = await s.page.evaluate(() => (typeof S !== 'undefined' && !!S.code && !S.sim)).catch(() => false);
    if (live) continue;
    sessions.delete(name); try { await s.ctx.close(); } catch (_) {}
  }
}, 60_000).unref();

const KEYS = new Set(['Enter', 'Backspace', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Home', 'End', 'PageUp', 'PageDown']);
async function input(s, m) {
  const p = s.page; s.last = Date.now();
  if (m.t === 'move') await p.mouse.move(+m.x, +m.y);
  else if (m.t === 'down') { await p.mouse.move(+m.x, +m.y); await p.mouse.down({ button: m.b === 2 ? 'right' : 'left' }); }
  else if (m.t === 'up') { await p.mouse.move(+m.x, +m.y); await p.mouse.up({ button: m.b === 2 ? 'right' : 'left' }); }
  else if (m.t === 'wheel') { await p.mouse.move(+m.x, +m.y); await p.mouse.wheel(+m.dx || 0, +m.dy || 0); }
  else if (m.t === 'key' && KEYS.has(m.key)) { await p.keyboard.press(m.key); }
  else if (m.t === 'combo' && /^[a-z]$/.test(m.key) && m.k === 'a') { await p.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); }
  else if (m.t === 'text' && typeof m.text === 'string') { await p.keyboard.insertText(m.text.slice(0, 2000)); }
}

async function handle(req, res, u, server) {
  const p = u.pathname;
  try {
    if (TEACHERS.size === 0) return send(res, 503, 'No teacher accounts configured: set CC_TEACHERS="name:key"');
    if (p === '/t' ) { res.writeHead(302, { Location: '/t/' }); return res.end(); }
    if (p === '/t/' || p === '/t/index.html') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'teacher.html')), 'text/html; charset=utf-8');
    if (p === '/t/login' && req.method === 'POST') {
      const ip = req.socket.remoteAddress + (req.headers['x-forwarded-for'] || ''), now = Date.now(); const r = tries.get(ip) || [0, now];
      if (now - r[1] > 600_000) { r[0] = 0; r[1] = now; } if (r[0] >= 10) return send(res, 429, 'too many attempts, wait a few minutes');
      const b = await body(req), k = TEACHERS.get(String(b.name || '').trim());
      if (!k || !safeEq(k, b.key || '')) { r[0]++; tries.set(ip, r); return send(res, 401, 'wrong name or key'); }
      const t = crypto.randomBytes(24).toString('hex'); tokens.set(t, { name: String(b.name).trim(), t: now }); return json(res, 200, { token: t, name: String(b.name).trim() });
    }
    const name = who(u, req); if (!name) return send(res, 401, 'login required');
    const port = server.address().port;
    const pub = process.env.CC_PUBLIC_URL || ((req.headers['x-forwarded-proto'] || 'http') + '://' + (req.headers['x-forwarded-host'] || req.headers.host));
    if (p === '/t/stream') {
      const w = +u.searchParams.get('w') || 1280, h = +u.searchParams.get('h') || 800;
      const s = await ensure(name, w, h, pub, port); await resize(s, w, h);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write('retry: 1500\n\n');
      s.viewers.add(res); s.last = Date.now();
      await s.cdp.send('Page.stopScreencast').catch(() => {}); await s.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 }).catch(() => {});
      const hb = setInterval(() => { try { res.write(': hb\n\n'); } catch (_) {} }, 20000);
      req.on('close', () => { clearInterval(hb); s.viewers.delete(res); s.last = Date.now(); });
      return;
    }
    const s = sessions.get(name); if (!s || !s.page) return send(res, 409, 'no session; open the stream first');
    if (p === '/t/input' && req.method === 'POST') { await input(s, await body(req)); return send(res, 204, ''); }
    if (p === '/t/resize' && req.method === 'POST') { const b = await body(req); await resize(s, b.w, b.h); return send(res, 204, ''); }
    if (TEST && p === '/t/_rects') { const sel = u.searchParams.get('sel'); return json(res, 200, await s.page.evaluate(q => { const o = q === '@state' ? (() => { const z = typeof S !== 'undefined' && S; return z ? { code: z.code || '', parts: (z.parts || []).map(x => x.name), qi: z.qi, qState: z.qState, subs: JSON.stringify(z.subs || {}) } : { code: '', parts: [], subs: '{}' }; })() : [...document.querySelectorAll(q)].map(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, t: e.innerText.slice(0, 200) }; }); return o; }, sel)); }
    return send(res, 404, 'not found');
  } catch (e) { console.error('[hosted] ' + e.message); try { send(res, 500, e.message); } catch (_) {} }
}
module.exports = { handle };
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { for (const s of sessions.values()) try { await s.ctx.close(); } catch (_) {} process.exit(0); });
