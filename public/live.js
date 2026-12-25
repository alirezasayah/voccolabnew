/* Class Contest live layer (Option A: the teacher's browser runs the class).
 *
 * HOST  = the teacher's page (the prototype, unchanged). Each real phone becomes a "remote" copy of one of the prototype's own
 *         simulated phones: the host renders that phone's screen exactly as before and sends the HTML to the real phone.
 * PHONE = a thin terminal (?join). It shows the HTML it is given and sends taps / typing back. It holds no class data.
 *
 * Transports: 'http' (relay in server.js, SSE + POST, directed delivery) or 'supabase' (Realtime Broadcast, needs no tables).
 * Broadcast transports deliver every message to every subscriber, so all payloads are encrypted per phone (ECDH P-256 + AES-GCM).
 * Limits are listed in docs/KNOWN_LIMITATIONS.md. Nothing here is a substitute for a server-side authority.
 */
(function () {
  'use strict';
  var CFG = Object.assign({ transport: 'http', maxLearners: 30, forceCrypto: false, avatarPrompt: true }, window.CC_CONFIG || {});
  var IS_PHONE = /[?&]join(=|&|$)/.test(location.search) || location.hash === '#join';
  var subtle = window.crypto && window.crypto.subtle;
  var enc8 = new TextEncoder(), dec8 = new TextDecoder();

  /* ---------- small helpers ---------- */
  function b64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64(a).replace(/[+/=]/g, function (c) { return c === '+' ? '-' : c === '/' ? '_' : ''; }); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- crypto (only used when the transport broadcasts to everyone) ---------- */
  var Sec = {
    ok: !!subtle,
    pair: function () { return subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']); },
    pub: function (kp) { return subtle.exportKey('raw', kp.publicKey).then(b64); },
    rid: function (pubB64) { return subtle.digest('SHA-256', unb64(pubB64)).then(function (h) { return b64(h).replace(/[+/=]/g, '').slice(0, 22); }); },
    derive: function (priv, pubB64) {
      return subtle.importKey('raw', unb64(pubB64), { name: 'ECDH', namedCurve: 'P-256' }, false, []).then(function (pub) {
        return subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
    },
    seal: function (key, obj) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc8.encode(JSON.stringify(obj))).then(function (ct) { return { iv: b64(iv), ct: b64(ct) }; });
    },
    open: function (key, m) { return subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, key, unb64(m.ct)).then(function (p) { return JSON.parse(dec8.decode(p)); }); }
  };

  /* ---------- transports ---------- */
  function HttpTransport(o) { this.o = o; this.needsCrypto = false; this.onMessage = function () {}; this.onStatus = function () {}; }
  HttpTransport.prototype.start = function () {
    var self = this, o = this.o;
    return new Promise(function (resolve, reject) {
      var url = '/relay/sse?ch=' + o.ch + '&role=' + o.role + '&id=' + encodeURIComponent(o.id) + '&token=' + encodeURIComponent(o.token || '') + (o.key ? '&key=' + encodeURIComponent(o.key) : '');
      var es = self.es = new EventSource(url), first = true;
      es.onopen = function () { self.onStatus(true); if (first) { first = false; resolve(); } else self.onMessage({ k: 'reopen' }); };
      es.onerror = function () { self.onStatus(false); if (first && es.readyState === 2) { first = false; reject(new Error('relay refused the connection')); } };
      es.onmessage = function (e) { try { self.onMessage(JSON.parse(e.data)); } catch (_) {} };
    });
  };
  HttpTransport.prototype.send = function (msg, to) {
    var o = this.o; if (to) msg = Object.assign({}, msg, { to: to });
    return fetch('/relay/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ ch: o.ch, role: o.role, id: o.id, token: o.token, to: to, msg: msg }) }).catch(function () {});
  };
  HttpTransport.prototype.stop = function () { try { this.es.close(); } catch (_) {} };

  function SupaTransport(o) { this.o = o; this.needsCrypto = true; this.onMessage = function () {}; this.onStatus = function () {}; }
  SupaTransport.prototype.start = function () {
    var self = this, o = this.o;
    return new Promise(function (resolve, reject) {
      function go() {
        if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) return reject(new Error('Supabase URL / anon key missing in config.js'));
        var client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { realtime: { params: { eventsPerSecond: 40 } } });
        var ch = self.ch = client.channel('cc-' + o.ch, { config: { broadcast: { self: false, ack: false } } }), ready = false;
        ch.on('broadcast', { event: 'm' }, function (p) { self.onMessage(p.payload); });
        ch.subscribe(function (st) {
          if (st === 'SUBSCRIBED') { ready = true; self.onStatus(true); resolve(); }
          else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { self.onStatus(false); if (!ready) reject(new Error('realtime ' + st)); }
        });
        self.client = client;
      }
      if (window.supabase) return go();
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
      s.onload = go; s.onerror = function () { reject(new Error('could not load the realtime library')); }; document.head.appendChild(s);
    });
  };
  SupaTransport.prototype.send = function (msg, to) { var p = Object.assign({}, msg); if (to) p.to = to; return this.ch.send({ type: 'broadcast', event: 'm', payload: p }); };
  SupaTransport.prototype.stop = function () { try { this.client.removeChannel(this.ch); } catch (_) {} };
  function makeTransport(o) { return CFG.transport === 'supabase' ? new SupaTransport(o) : new HttpTransport(o); }
  function useCrypto(tr) { return !!(tr.needsCrypto || CFG.forceCrypto); }

  /* =====================================================================================================
   *  HOST (teacher page)
   * ===================================================================================================== */
  var H = { sid: null, code: null, tr: null, crypto: false, remotes: new Map(), up: false, err: '' };
  var ALLOWED_INPUT = ['in', 'ws', 'note', 'bmv'];

  function hostWanted() { return (typeof S !== 'undefined' && S && !S.sim && !S.preview && S.code) ? S : null; }
  function teacherKey() {
    if (!CFG.teacherKey) return Promise.resolve('');
    var tries = 0;
    function ask() {
      var k = tries === 0 ? (localStorage.getItem('cc_teacher_key') || '') : '';
      if (!k) { if (tries >= 3) return Promise.reject(new Error('teacher key not accepted')); k = window.prompt('Teacher key (set by whoever runs this server):') || ''; }
      tries++;
      return fetch('/relay/auth?key=' + encodeURIComponent(k)).then(function (r) { if (r.status === 204) { try { localStorage.setItem('cc_teacher_key', k); } catch (_) {} return k; } try { localStorage.removeItem('cc_teacher_key'); } catch (_) {} return ask(); });
    }
    return ask();
  }
  function openHost(sess) {
    var token = store('cc_host_' + sess.code) || rnd(24); store('cc_host_' + sess.code, token);
    H.sid = sess.code; H.code = sess.code; H.remotes = new Map(); H.err = '';
    var tr = H.tr = makeTransport({ ch: sess.code, role: 'host', id: 'host' + rnd(10), token: token, key: '' });
    H.crypto = useCrypto(tr) && Sec.ok;
    if (useCrypto(tr) && !Sec.ok) H.err = 'This page needs HTTPS for encrypted classroom messages.';
    tr.onStatus = function (u) { H.up = u; banner(); };
    tr.onMessage = function (m) { onHostMessage(m, tr); };
    teacherKey().then(function (k) { tr.o.key = k; if (tr !== H.tr) return; return tr.start(); }).then(function () { if (tr === H.tr) { H.up = true; banner(); } }).catch(function (e) { H.up = false; H.err = 'Phones cannot connect: ' + e.message; banner(); });
  }
  function closeHost(why) {
    if (H.tr) {
      try { H.remotes.forEach(function (r, rid) { hostSend(r, rid, { t: 'end', why: why || 'The session ended.' }); }); } catch (_) {}
      var tr = H.tr; setTimeout(function () { tr.stop(); }, 400);
    }
    H.tr = null; H.sid = null; H.code = null; H.remotes = new Map(); H.up = false; banner();
  }
  function hostSend(r, rid, inner) {
    var tr = H.tr; if (!tr) return Promise.resolve();
    if (H.crypto) { if (!r.key) return Promise.resolve(); return Sec.seal(r.key, inner).then(function (e) { return tr.send({ k: 'f', iv: e.iv, ct: e.ct }, rid); }); }
    return tr.send({ k: 'f', inner: inner }, rid);
  }
  function remoteFrame(r) { return document.querySelector('#phones .ph[data-dev="' + r.dev.id + '"]'); }
  /* progression events for one phone, derived by OBSERVING the engine (ledger, graded answers, completion). Cumulative per run, de-duplicated by id; nothing here changes scoring. */
  function gxScan(r) {
    try {
      if (typeof S === 'undefined' || !S || S.preview || S.sim || !r.dev.pid) return null;
      var pid = r.dev.pid, g = r.gx; if (!g || g.sid !== S.id) g = r.gx = { sid: S.id, ev: [], seen: {} };
      function add(e) { if (g.seen[e.id]) return false; g.seen[e.id] = 1; g.ev.push(e); return true; }
      (S.led || []).forEach(function (x) { if (x.pid == pid && x.key && typeof x.pts === 'number') add({ id: 'c:' + S.id + ':' + x.key, k: 'coin', p: x.pts }); });
      var ac = S.act.fam === 'ac', qs = ac ? S.act.c.qs : [], right = 0, wrong = 0;
      if (ac) qs.forEach(function (q) { var sb = (S.subs[q.id] || {})[pid]; if (sb && typeof sb.ok === 'boolean') { if (sb.ok) right++; else wrong++; add({ id: 'a:' + S.id + ':' + q.id, k: 'ans', ok: sb.ok }); } });
      var grpO = S.groups && S.groups.length ? grp(pid) : null, done = false;
      try { done = !!completedNow(pid) && (!ac || right + wrong > 0); } catch (_) {}
      if (done) add({ id: 'd:' + S.id, k: 'done', ac: ac, total: qs.length, right: right, wrong: wrong, team: !!grpO });
      var res = null;
      if (done || S.phase === 'done') {
        var fin = S.phase === 'done', score = S.scores[pid] || 0, rk = ac ? ranks() : null, rank = rk ? rk.r[pid] : null, n = S.parts.length, tie = false;
        if (rk) S.parts.forEach(function (x) { if (x.id != pid && rk.r[x.id] === rank) tie = true; });
        if (ac && S.act && S.act.set && !S.act.set.lb) { rank = null; tie = false; }   /* Show ranking OFF: nothing comparative goes to the phone */
        res = { done: true, fin: fin, ac: ac, score: score, n: n, rank: rank, tie: tie, scored: ac && S.parts.some(function (x) { return (S.scores[x.id] || 0) > 0; }), winner: !!(fin && ac && rank === 1 && score > 0 && rank != null),
                team: grpO ? grpO.mem.reduce(function (t, x) { return t + (S.scores[x] || 0); }, 0) : null };
      }
      return { sid: S.id, ev: g.ev, res: res, sq: grpO ? (parseInt(String(grpO.id).slice(1), 10) || null) : null };
    } catch (e) { return null; }
  }
  function pushFrame(r, rid, force) {
    var ph = remoteFrame(r); if (!ph || ph._h == null) return;
    var html = ph._h, mode = ph.dataset.mode || 'real', joined = !!r.dev.pid, gx = gxScan(r), gs = (gx ? gx.ev.length + '|' + JSON.stringify(gx.res) + '|' + gx.sq : '') + '|' + JSON.stringify(window.CCSound ? CCSound.classWire() : 0), nm = ''; try { var pp = S.parts.find(function (x) { return x.id == r.dev.pid; }); nm = pp ? pp.name : ''; } catch (_) {}
    if (force || html !== r.html || mode !== r.mode || joined !== r.joined || nm !== r.nm || gs !== r.gs) {
      r.fv++; r.html = html; r.mode = mode; r.joined = joined; r.nm = nm; r.gs = gs; r.sentAck = r.ack;
      hostSend(r, rid, { t: 'frame', fv: r.fv, html: html, mode: mode, ack: r.ack, now: Date.now(), code: H.code, joined: joined, nm: nm, gx: gx, snd: window.CCSound ? CCSound.classWire() : null });
    } else if (r.sentAck !== r.ack) { r.sentAck = r.ack; hostSend(r, rid, { t: 'ack', ack: r.ack, fv: r.fv }); }
  }
  function onHostMessage(m, tr) {
    if (tr !== H.tr) return;
    if (m.k === 'sys' || m.k === 'reopen') return;
    if (m.k === 'gone') { var g = H.remotes.get(m.from); if (g) g.off = true; banner(); return; }
    var rid = m.rid || m.from; if (!rid) return;
    if (m.k === 'hello') return onHello(m, rid);
    if (m.k !== 'm') return;
    var r = H.remotes.get(rid); if (!r) return;
    var go = function (inner) { if (tr === H.tr) onPhoneEvent(r, rid, inner); };
    if (H.crypto) { if (!r.key) return; Sec.open(r.key, m).then(go).catch(function () { /* forged or corrupted: ignore */ }); }
    else go(m.inner);
  }
  function onHello(m, rid) {
    var sess = hostWanted(); if (!sess || sess.code !== H.sid) return;
    function proceed(key) {
      var r = H.remotes.get(rid);
      if (!r) {
        if (H.remotes.size >= 120) return;
        var d = addDev(); d.remote = rid; d.draft.code = sess.code;
        r = { dev: d, key: key, fv: 0, html: null, mode: null, ack: 0, sentAck: -1, seq: 0, off: false };
        H.remotes.set(rid, r);
      } else { r.key = key; r.off = false; r.html = null; r.seq = 0; r.ack = 0; r.sentAck = -1; }
      renderAll(); pushFrame(r, rid, true); banner();
    }
    if (!H.crypto) return proceed(null);
    if (!m.pub) return;
    Sec.rid(m.pub).then(function (want) {
      if (want !== rid) return; // the id must be the hash of the phone's public key: nobody can hijack another phone's id
      return Sec.pair().then(function (kp) {
        return Sec.pub(kp).then(function (hp) {
          return Sec.derive(kp.privateKey, m.pub).then(function (key) { H.tr.send({ k: 'welcome', hpub: hp }, rid); proceed(key); });
        });
      });
    }).catch(function () {});
  }
  /* VOCCO Lab avatars: the phone sends { t:'avatar', id:'a07' } (one of 18 presets) or { t:'avatar', photo:'data:image/jpeg;base64,...' } (96px photo).
     The host validates the value and stores it by learner name; the prototype then draws the avatar wherever it drew initials. */
  function setAvatar(r, e) {
    if (typeof S === 'undefined' || !S || !r.dev.pid) return;
    var p = S.parts.find(function (x) { return x.id == r.dev.pid; }); if (!p) return;
    var src = null;
    if (typeof e.id === 'string' && /^a(0[1-9]|1[0-8])$/.test(e.id)) src = 'avatars/' + e.id + '.png';
    else if (typeof e.photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{20,40000}$/.test(e.photo)) src = e.photo;
    if (!src) return;
    window.CCAVS = window.CCAVS || {}; window.CCAVS[p.name] = src; renderAll();
  }
  function onPhoneEvent(r, rid, e) {
    if (!e || typeof e.seq !== 'number' || e.seq <= r.seq) return; // replay / reordering protection
    r.seq = e.seq; r.ack = e.seq;
    var ph = remoteFrame(r);
    try {
      if (ph) {
        if (e.t === 'click') {
          if (e.fv === r.fv && Array.isArray(e.vals)) e.vals.slice(0, 8).forEach(function (v) {
            if (!v || ALLOWED_INPUT.indexOf(v.attr) < 0 || typeof v.key !== 'string') return;
            var t = ph.querySelector('[data-' + v.attr + '="' + cssEsc(v.key) + '"]');
            if (t && t.tagName !== 'BUTTON' && t.type !== 'checkbox' && t.type !== 'radio' && String(t.value) !== String(v.val)) { t.value = String(v.val == null ? '' : v.val).slice(0, 500); t.dispatchEvent(new Event('input', { bubbles: true })); }
          });
          if (e.fv === r.fv) { var el = ph.querySelectorAll('[data-a]')[e.idx | 0]; if (el && !el.disabled) { if (typeof S !== 'undefined' && S) el.click(); } }
          else { r.html = null; } // the phone was looking at an older screen: do not act on it, send the current one
        } else if (e.t === 'input' || e.t === 'change') {
          if (ALLOWED_INPUT.indexOf(e.attr) >= 0 && typeof e.key === 'string') {
            var t = ph.querySelector('[data-' + e.attr + '="' + cssEsc(e.key) + '"]');
            if (t && t.tagName !== 'BUTTON') {
              if (t.type === 'checkbox' || t.type === 'radio') t.checked = !!e.checked; else t.value = String(e.val == null ? '' : e.val).slice(0, 500);
              t.dispatchEvent(new Event(e.t === 'input' ? 'input' : 'change', { bubbles: true }));
            }
          }
        } else if (e.t === 'key' && e.key === 'Enter' && ALLOWED_INPUT.indexOf(e.attr) >= 0) {
          var t2 = ph.querySelector('[data-' + e.attr + '="' + cssEsc(e.id) + '"]');
          if (t2) t2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        } else if (e.t === 'bye') { r.off = true; banner(); }
      }
      if (e.t === 'avatar') setAvatar(r, e);
    } catch (err) { if (window.console) console.error('live: event failed', err); }
    pushFrame(r, rid, false);
  }
  /* ---- shared teacher pointer (host side) ----
     The prototype already tracks the teacher pointer on instruction/model slides (S.ptr, normalized 0..1, throttled). This layer reads that state (and the board canvas for board activities),
     and broadcasts it to the phones as a small {k:'p'} message. Phones draw it in a separate overlay. The server stamps the sender: only the authorised host can produce from:'host'. */
  var PT = { last: 0, timer: null, seq: 0, key: '', board: null };
  function ptrState() {
    try {
      if (typeof S === 'undefined' || !S || S.sim || S.preview || !H.tr || !H.up) return null;
      if (!S.showPtr) return { vis: false };
      var P = S.ptr;
      if ((S.stage === 'inst' || S.stage === 'model') && P) return { surf: 'phone', x: P.x, y: P.y, ins: P.ins ? 1 : 0, cy: P.ins ? Math.round((P.cy || 0) * 10) / 10 : 0, vis: !!P.vis, click: P.click || 0 };
      if (S.stage === 'active' && S.act && S.act.fmt === 'board' && PT.board) return { surf: 'board', x: PT.board.x, y: PT.board.y, vis: !!PT.board.vis, click: PT.board.click || 0 };
    } catch (_) {}
    return { vis: false };
  }
  function ptrSend(force) {
    var st = ptrState(); if (!st) return;
    var key = [S.id, st.surf || '', st.vis ? Math.round((st.x || 0) * 1000) : '', st.vis ? Math.round((st.y || 0) * 1000) : '', st.vis ? 1 : 0, st.click || 0, st.ins || 0, Math.round(st.cy || 0)].join('|');
    if (key === PT.key && !force) return;
    var wait = 70 - (Date.now() - PT.last);
    if (wait > 0) { if (!PT.timer) PT.timer = setTimeout(function () { PT.timer = null; ptrSend(false); }, wait); return; }
    PT.last = Date.now(); PT.key = key;
    var msg = { k: 'p', sid: S.id, surf: st.surf || 'none', x: st.vis ? +(+st.x).toFixed(4) : 0, y: st.vis ? +(+st.y).toFixed(4) : 0, vis: !!st.vis, click: st.click || 0, ins: st.ins ? 1 : 0, cy: st.cy || 0, seq: ++PT.seq };
    try { var pr = H.tr.send(msg); if (pr && pr.catch) pr.catch(function () {}); } catch (_) {}
  }
  document.addEventListener('pointermove', function (e) {
    try {
      if (typeof S !== 'undefined' && S && S.stage === 'active' && S.act && S.act.fmt === 'board' && S.showPtr) {
        var el = e.target.closest && e.target.closest('#main [data-bcv]');
        if (el) { var r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) PT.board = { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), vis: true, t: Date.now(), click: PT.board && PT.board.click || 0 }; }
        else if (PT.board && PT.board.vis) PT.board.vis = false;
      }
    } catch (_) {}
    ptrSend(false);
  }, true);
  document.addEventListener('pointerdown', function () { if (PT.board && PT.board.vis) { PT.board.click = Date.now(); ptrSend(false); } }, true);
  setInterval(function () { if (PT.board && PT.board.vis && Date.now() - PT.board.t > 3000) { PT.board.vis = false; } ptrSend(false); }, 1000);
  var _updPtr = window.updPtr; if (typeof _updPtr === 'function') window.updPtr = function () { var r = _updPtr.apply(this, arguments); try { ptrSend(false); } catch (_) {} return r; };
  window.CC_PTR = { state: ptrState, send: ptrSend, seq: function () { return PT.seq; } };

  function afterRender() {
    var w = hostWanted();
    if ((w ? w.code : null) !== H.sid) { if (H.sid) closeHost('The session ended.'); if (w) openHost(w); }
    H.remotes.forEach(function (r, rid) { if (!DEV.includes(r.dev)) return; pushFrame(r, rid, false); });
    ptrSend(false);
    banner();
  }
  function banner() {
    var el = document.getElementById('ccLive');
    if (IS_PHONE) return;
    if (!H.sid) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'ccLive'; el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;background:#0F1B3D;color:#fff;border-radius:14px;padding:9px 14px;font:13px/1.4 Poppins,system-ui,sans-serif;box-shadow:0 4px 18px #0004;max-width:min(92vw,520px)'; document.body.appendChild(el); }
    var on = 0; H.remotes.forEach(function (r) { if (!r.off) on++; });
    var pm = location.search.match(/[?&]pub=([^&]+)/), url = (pm ? decodeURIComponent(pm[1]).replace(/\/$/, '') + '/' : location.origin + location.pathname.replace(/[^/]*$/, '')) + '?join';
    el.innerHTML = H.err ? '⚠ ' + esc(H.err) : (H.up ? '<span style="color:#7CE7B6">●</span> ' : '<span style="color:#FFC83D">●</span> Reconnecting… ') +
      'Students open <b>' + esc(url) + '</b> and enter code <b style="color:#FFC83D;letter-spacing:1px">' + esc(H.code) + '</b> · ' + on + ' phone' + (on == 1 ? '' : 's') + ' connected';
  }

  /* =====================================================================================================
   *  PHONE (student page)
   * ===================================================================================================== */
  function phoneMain() {
    document.body.classList.add('ccp');
    var css = document.createElement('style');
    css.textContent = 'body.ccp>*:not(#ccp){display:none!important}body.ccp{background:#171321}' +
      '#ccp{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font:15px/1.45 var(--font)}' +
      '#ccp .ph{width:100%;max-width:520px;height:100dvh;height:100svh;border:0;border-radius:0;margin:0;font-size:16px}' +
      '#ccp .jn{width:min(92vw,360px);text-align:center}#ccp .jn h1{font-size:28px;line-height:1.1;margin:0 0 18px}' +
      '#ccp .jn input{width:100%;box-sizing:border-box;font:700 26px var(--font);letter-spacing:6px;text-align:center;padding:12px;border-radius:14px;border:2px solid #4A3578;background:#fff;color:#171321;margin-bottom:12px}' +
      '#ccp .jn button{width:100%;min-height:52px;border:0;border-radius:14px;background:var(--coral);color:#fff;font:700 17px var(--font);box-shadow:0 3px 0 #5b25c4}' +
      '#ccp .jn .m{color:#aeb9e6;margin-top:12px;min-height:44px}#ccp .jn .e{color:#ffb3ad}';
    document.head.appendChild(css);
    var root = document.createElement('div'); root.id = 'ccp'; document.body.appendChild(root);
    var metaV = document.querySelector('meta[name=viewport]'); if (!metaV) { metaV = document.createElement('meta'); metaV.name = 'viewport'; document.head.appendChild(metaV); } metaV.content = 'width=device-width,initial-scale=1,viewport-fit=cover';

    var P = { tr: null, rid: null, kp: null, key: null, seq: 0, fv: 0, pending: null, got: false, code: null, off: 0, mode: 'real', timer: null, crypto: false };
    var realNow = Date.now.bind(Date); Date.now = function () { return realNow() + P.off; };

    /* State 1: welcome / join. One purpose: enter the class code (or arrive with it prefilled from the teacher's link). */
    function showJoin(msg, isErr, code) {
      root.innerHTML = '<div class="jn"><img class="jlogo" src="brand/vocco-lab-logo.png" alt="VOCCO Lab"><div class="jdots" aria-label="Step 1 of 3"><i class="c"></i><i></i><i></i></div><h1>Join a class</h1>' +
        '<p class="how">Enter the 6-digit code from your teacher, or open the link your teacher shares.</p>' +
        '<input id="ccCode" inputmode="numeric" maxlength="6" placeholder="Class code" autocomplete="off" aria-label="Class code" value="' + esc(code || '') + '">' +
        '<button id="ccGo">Continue</button><div class="m ' + (isErr ? 'e' : '') + '" role="status">' + (msg ? esc(msg) : '') + '</div><div class="ccTag">MAKE EVERY LESSON A CHALLENGE.</div></div>';
      var inp = root.querySelector('#ccCode'), go = root.querySelector('#ccGo');
      go.onclick = function () { var c = inp.value.replace(/\D/g, ''); if (c.length !== 6) return showJoin('Enter the 6-digit code from your teacher.', true, c); connect(c); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') go.onclick(); };
    }
    /* State 5: no live class. Join is the main action; Profile and Settings are small and secondary. */
    function showIdle(msg) {
      var nm = lsGet('cc_name');
      root.innerHTML = '<div class="jn idle"><img class="jlogo" src="brand/vocco-lab-logo.png" alt="VOCCO Lab"><h1>You\u2019re not in a class right now</h1>' +
        '<p class="how">' + esc(msg || 'When your teacher starts a class, join it with their code or link.') + '</p>' +
        '<button id="ccJoin2">Join a class</button><div class="sec2"><button id="ccProf" type="button">Profile</button><button id="ccSet" type="button">Settings</button></div></div>';
      root.querySelector('#ccJoin2').onclick = function () { showJoin('', false, ''); };
      root.querySelector('#ccProf').onclick = function () { P.nm = P.nm || nm; openCard(true); };
      root.querySelector('#ccSet').onclick = openSettings;
    }
    function openSettings() {
      var old = document.getElementById('ccCard'); if (old) old.remove();
      var d = document.createElement('div'); d.id = 'ccCard'; d.className = 'ccx'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Settings');
      d.innerHTML = '<div class="cd"><div class="cnm">Settings</div><div class="cnm2" style="font-size:13px;color:#B99AFF;margin:-4px 0 8px">Sound on this phone</div><div data-k="sndbox" style="max-height:46vh;overflow:auto;margin-bottom:10px"></div><button type="button" class="b2" data-k="av">Change avatar</button><button type="button" class="b1" data-k="x">Done</button></div>';
      if (window.CCSound) d.querySelector('[data-k=sndbox]').appendChild(CCSound.panel());
      d.addEventListener('click', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-k');
        if (k === 'av') { d.remove(); openPicker(); } else if (k === 'x' || e.target === d) d.remove(); });
      document.body.appendChild(d);
    }
    function showFrame() {
      if (root.querySelector('.ph')) return;
      root.innerHTML = '<div class="ph" data-mode="real" id="ccPh"></div>';
      var ph = root.querySelector('#ccPh');
      ph.addEventListener('click', function (e) {
        e.stopPropagation(); var el = e.target.closest('[data-a]'); if (!el || el.disabled || P.mode === 'mirror') return;
        flush();
        var vals = []; Array.prototype.forEach.call(ph.querySelectorAll('input,textarea'), function (i) { var a = ALLOWED_INPUT.filter(function (k) { return i.dataset[k] != null; })[0]; if (a && i.type !== 'checkbox' && i.type !== 'radio' && i.type !== 'hidden') vals.push({ attr: a, key: i.dataset[a], val: i.value }); });
        send({ t: 'click', idx: Array.prototype.indexOf.call(ph.querySelectorAll('[data-a]'), el), fv: P.fv, vals: vals });
      });
      var pend = {};
      function sendInput(type, el) {
        var ds = el.dataset, attr = ALLOWED_INPUT.filter(function (k) { return ds[k] != null; })[0]; if (!attr) return;
        var k = attr + '|' + ds[attr];
        pend[k] = { t: type, attr: attr, key: ds[attr], val: el.value, checked: el.checked };
        if (type === 'change' || el.type === 'checkbox' || el.type === 'radio') { flush(); return; }
        clearTimeout(pend._t); pend._t = setTimeout(flush, 90);
      }
      function flush() { clearTimeout(pend._t); Object.keys(pend).forEach(function (k) { if (k === '_t') return; var v = pend[k]; delete pend[k]; send(v); }); }
      ph.addEventListener('input', function (e) { e.stopPropagation(); sendInput('input', e.target); });
      ph.addEventListener('change', function (e) { e.stopPropagation(); sendInput('change', e.target); });
      ph.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && e.target.dataset) { var a = ALLOWED_INPUT.filter(function (k) { return e.target.dataset[k] != null; })[0]; if (a) { flush(); send({ t: 'key', key: 'Enter', attr: a, id: e.target.dataset[a] }); } } });
      P.flush = flush;
    }
    function applyFrame(f) {
      showFrame(); var ph = root.querySelector('#ccPh');
      if (f.snd && window.CCSound) CCSound.receiveClass(f.snd);
      if (f.gx && f.gx.sid && f.gx.sid !== P.sndSid) { var first = !P.sndSid; P.sndSid = f.gx.sid; if (!first && window.CCSound) CCSound.playCat('round'); }
      P.fv = f.fv; P.mode = f.mode || 'real'; ph.dataset.mode = P.mode; if (f.now) P.off = f.now - realNow();
      patch(ph, f.html); try { ptrDraw(); } catch (_) {}
      if (f.joined) { P.nm = f.nm || P.nm; if (f.nm) lsSet('cc_name', f.nm); onJoined(); }
      P.sq = f.sq || (f.gx && f.gx.sq) || null; if (f.gx && window.CCGam) { try { CCGam.ingest(P.nm, f.gx); CCGam.result(f.gx); } catch (_) {} }
    }
    /* ---- shared teacher pointer (phone side): a separate overlay, never part of the lesson content. Only {k:'p'} messages stamped from the host are accepted. ---- */
    var PL = { el: null, st: null, t: 0, ck: 0 };
    function ptrRecv(m) {
      if (PL.st && m.sid !== PL.st.sid) PL.st = null;
      if (PL.st && typeof m.seq === 'number' && m.seq <= PL.st.seq) return;           // late / duplicate update
      PL.st = { surf: m.surf, x: Math.min(1, Math.max(0, +m.x)), y: Math.min(1, Math.max(0, +m.y)), ins: m.ins === 1, cy: isFinite(+m.cy) ? +m.cy : 0, vis: m.vis === true, click: m.click || 0, sid: m.sid, seq: m.seq || 0 }; PL.t = Date.now(); ptrDraw();
    }
    function ptrDraw() {
      var s = PL.st, sx = 0, sy = 0, show = false;
      if (s && s.vis && isFinite(s.x) && isFinite(s.y) && Date.now() - PL.t < 4000 && !document.getElementById('ccCard') && !document.getElementById('ccTrophy') && !document.getElementById('ccAv')) {
        var ph = root.querySelector('#ccPh');
        if (ph && s.surf === 'board') { var bc = ph.querySelector('[data-bcv]'), r = bc && bc.getBoundingClientRect(); if (r && r.width > 5 && r.height > 5) { sx = r.left + s.x * r.width; sy = r.top + s.y * r.height; show = true; } }
        else if (ph && s.surf === 'phone' && window.CCStage) {
          /* the teacher's point on the shared canvas -> this screen: canvas rectangle + scale (handles letterboxing, resize, rotation) and own scroll offset */
          var stg = ph.querySelector('[data-ccstage]'), pos = stg ? CCStage.place(stg, s) : null;
          if (pos) { var sr = stg.getBoundingClientRect(), k = sr.width / CCStage.W; sx = sr.left + pos.x * k; sy = sr.top + pos.y * k; show = sr.width > 5; }
        }
      }
      if (!PL.el) { if (!show) return; PL.el = document.createElement('div'); PL.el.className = 'ccptr'; PL.el.innerHTML = PTR + '<span class="ccptl">Teacher</span>'; document.body.appendChild(PL.el); }
      PL.el.style.visibility = show ? 'visible' : 'hidden'; if (!show) return;
      PL.el.style.left = sx + 'px'; PL.el.style.top = sy + 'px';
      var t = PL.el.querySelector('.tptr'); t.classList.add('show');
      if (s.click && s.click !== PL.ck) { PL.ck = s.click; t.classList.remove('clk'); void t.offsetWidth; t.classList.add('clk'); }
    }
    setInterval(ptrDraw, 800);
    window.addEventListener('resize', function () { ptrDraw(); }); window.addEventListener('orientationchange', function () { setTimeout(ptrDraw, 300); });
    document.addEventListener('scroll', function () { ptrDraw(); }, true);
    new MutationObserver(function () { ptrDraw(); }).observe(document.body, { childList: true });   // profile card / trophy room opening or closing hides or restores the pointer at once
    /* avatar step: shown right after the learner has entered the class (name chosen); never blocks entry; skippable; remembered on this phone. */
    var av = { asked: false, chip: null };
    function lsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
    function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} }
    function savedAvatar() { try { return JSON.parse(lsGet('cc_avatar') || 'null'); } catch (_) { return null; } }
    function sendAvatar(a) { if (a && (a.id || a.photo)) send({ t: 'avatar', id: a.id, photo: a.photo }); }
    function chipUpdate() {
      if (!av.chip || !av.chip.isConnected) { av.chip = document.createElement('button'); av.chip.id = 'ccAvChip'; av.chip.type = 'button'; av.chip.setAttribute('aria-label', 'Change your avatar'); av.chip.onclick = function () { openCard(); }; root.appendChild(av.chip); }
      var a = savedAvatar(), src = a && (a.photo || (a.id ? 'avatars/' + a.id + '.png' : null));
      av.chip.innerHTML = src ? '<img alt="" src="' + src + '">' : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="9" r="4" fill="#B99AFF"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7z" fill="#B99AFF"/></svg>';
    }
    function openPicker() {
      if (!window.CCAvatarPicker) return;
      CCAvatarPicker.open({ current: savedAvatar(), onDone: function (res) { lsSet('cc_av_done', '1'); if (res) { lsSet('cc_avatar', JSON.stringify(res)); sendAvatar(res); } chipUpdate(); } });
    }
    /* player card: avatar, name, coins (read from the live phone screen), sound switch, change avatar */
    function coinsNow() { var ks = root.querySelectorAll('#ccPh .kv'); for (var i = 0; i < ks.length; i++) { var sp = ks[i].querySelector('span'); if (sp && /^Your coins/.test(sp.textContent)) { var b = ks[i].querySelector('b'); return b ? b.textContent : null; } } return null; }
    function openCard(fromIdle) {
      var old = document.getElementById('ccCard'); if (old) { old.remove(); return; }
      var a = savedAvatar(), src = a && (a.photo || (a.id ? 'avatars/' + a.id + '.png' : null)), c = coinsNow();
      var d = document.createElement('div'); d.id = 'ccCard'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Player card');
      d.innerHTML = '<div class="cd"><div class="cav">' + (src ? '<img alt="" src="">' : '') + '</div><div class="cnm"></div><div class="cco"><i></i><b></b> coin balance</div>' +
        '<button type="button" class="b1" data-k="tr">Trophy Room</button><button type="button" class="b2" data-k="av">Change avatar</button><button type="button" class="b2" data-k="sset">Sound settings</button><button type="button" class="b2" data-k="x">Close</button></div>';
      if (src) d.querySelector('img').src = src;
      if (window.CCGam) { var cb = CCGam.cardBlock(P.nm); d.querySelector('.cnm').after(cb); }
      if (P.sq) { var sqE = document.createElement('div'); sqE.className = 'ccsq sq' + ((P.sq - 1) % 5); sqE.textContent = 'Squad ' + P.sq; d.querySelector('.cnm').after(sqE); }
      d.querySelector('.cnm').textContent = P.nm || 'Player'; d.querySelector('.cco b').textContent = window.CCGam ? CCGam.info(P.nm).bal : (c == null ? '0' : c);
      d.addEventListener('click', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-k');
        if (k === 'sset') { d.remove(); openSettings(); }
        else if (k === 'tr') { d.remove(); CCGam.openTrophy(P.nm, src); } else if (k === 'av') { d.remove(); openPicker(); } else if (k === 'x' || e.target === d) d.remove(); });
      document.body.appendChild(d);
    }
    function onJoined() {
      chipUpdate();
      if (av.asked) return; av.asked = true; if (window.CCSound) CCSound.playCat('general');
      var a = savedAvatar();
      if (a) { sendAvatar(a); return; }                    // returning on this phone: reuse the saved avatar, no prompt
      if (CFG.avatarPrompt !== false && lsGet('cc_av_done') !== '1') openPicker();
    }
    function onFrame(f) {
      if (f.t === 'end') { P.got = false; clearInterval(P.timer); if (P.tr) P.tr.stop(); P.tr = null; store('cc_code', null); showIdle(f.why || 'Your last class has ended.'); return; }
      if (f.t === 'frame') { P.got = true; if (typeof f.ack === 'number' && f.ack < P.seq) { P.pending = f; return; } P.pending = null; applyFrame(f); }
      else if (f.t === 'ack') { if (f.ack >= P.seq && P.pending) { var p = P.pending; P.pending = null; applyFrame(p); } }
    }
    function send(inner) {
      if (!P.tr) return; inner.seq = ++P.seq;
      if (P.crypto) { if (!P.key) return; Sec.seal(P.key, inner).then(function (e) { P.tr.send({ k: 'm', rid: P.rid, iv: e.iv, ct: e.ct }); }); }
      else P.tr.send({ k: 'm', rid: P.rid, inner: inner });
    }
    function hello() { if (!P.tr) return; var m = { k: 'hello', rid: P.rid }; if (P.crypto) m.pub = P.pubB64; P.tr.send(m); }
    function badCode(code) {
      P.hostSeen = false; clearInterval(P.timer); if (P.tr) { P.tr.stop(); P.tr = null; } store('cc_code', null); P.got = false;
      showJoin('We could not find an open class with code ' + code + '. Check the digits, or ask your teacher whether the class has started. The class may also have ended.', true, code);
    }
    function connect(code) {
      P.code = code; P.hostSeen = false; if (P.badT) { clearTimeout(P.badT); P.badT = null; } showJoin('Checking your code…', false, code);
      var prep = function () { return Promise.resolve(); };
      var tr0 = makeTransport({ ch: code, role: 'phone', id: 'x' }); P.crypto = useCrypto(tr0);
      if (P.crypto && !Sec.ok) return showJoin('This connection needs HTTPS. Ask your teacher for the https:// address.', true, code);
      if (P.crypto) {
        prep = function () {
          var saved = store('cc_kp'), p = saved ? JSON.parse(saved) : null;
          var load = p ? Promise.all([subtle.importKey('jwk', p.priv, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']), Promise.resolve(p.pub)]).then(function (a) { P.kp = { privateKey: a[0] }; P.pubB64 = a[1]; })
            : Sec.pair().then(function (kp) { return Promise.all([Sec.pub(kp), subtle.exportKey('jwk', kp.privateKey)]).then(function (a) { P.kp = kp; P.pubB64 = a[0]; store('cc_kp', JSON.stringify({ priv: a[1], pub: a[0] })); }); });
          return load.then(function () { return Sec.rid(P.pubB64); }).then(function (r) { P.rid = r; });
        };
      } else { P.rid = store('cc_rid') || rnd(16); store('cc_rid', P.rid); }
      prep().then(function () {
        P.seq = 0; P.key = null; P.got = false;
        P.tr = makeTransport({ ch: code, role: 'phone', id: P.rid });
        P.tr.onMessage = function (m) {
          if (m.k === 'p') { if (m.from === 'host') ptrRecv(m); return; }
          if (m.k === 'sys') {
            if (m.host === false) { PL.st = null; ptrDraw(); }
            if (m.host === false && !P.got) { if (!P.badT) P.badT = setTimeout(function () { P.badT = null; if (!P.got && !P.hostSeen) badCode(code); }, 6000); return; }   // grace period: the teacher's page may be reconnecting                 // nobody is running a class with this code: explain and let the student try again
            if (m.host === true) { P.hostSeen = true; if (P.badT) { clearTimeout(P.badT); P.badT = null; } store('cc_code', code); if (!P.got) hello(); }       // the code is valid: keep it so a refresh does not lose it
            return;
          }
          if (m.k === 'reopen') { hello(); return; }
          if (m.to && m.to !== P.rid) return;
          if (m.k === 'welcome' && P.crypto) { Sec.derive(P.kp.privateKey, m.hpub).then(function (k) { P.key = k; P.seq = 0; }); return; }
          if (m.k === 'f') {
            if (P.crypto) { if (!P.key || m.to !== P.rid) return; Sec.open(P.key, m).then(onFrame).catch(function () {}); }
            else onFrame(m.inner);
          }
        };
        return P.tr.start();
      }).then(function () {
        hello(); var tries = 0;
        clearInterval(P.timer);
        P.timer = setInterval(function () { if (P.got) return; tries++; if (tries > 6) { badCode(code); return; } hello(); }, 1800);
      }).catch(function (e) { showJoin('Could not connect: ' + e.message, true, code); });
    }
    window.addEventListener('pagehide', function () { try { if (P.tr && P.got) send({ t: 'bye' }); } catch (_) {} });
    var m = location.search.match(/[?&]join=(\d{6})/), saved = store('cc_code');
    if (m) connect(m[1]); else if (saved && /^\d{6}$/.test(saved)) connect(saved); else if (lsGet('cc_name')) showIdle(); else showJoin('', false, '');
  }

  /* ---------- boot ---------- */
  if (IS_PHONE) { phoneMain(); return; }
  var _ra = window.renderAll;
  if (typeof _ra === 'function') {
    window.renderAll = function () { var r = _ra.apply(this, arguments); try { afterRender(); } catch (e) { if (window.console) console.error('live: afterRender', e); } return r; };
  }
  window.CCLive = { host: H, config: CFG, gxScan: gxScan };
})();
