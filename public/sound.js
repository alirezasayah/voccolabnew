/* VOCCO Lab sound: synthesized tones (Web Audio, no audio files), grouped into eight categories.
   Three separate settings, never mixed up:
   1. THIS DEVICE  : master volume, mute all, per-category on/off + volume. Stored in this browser only.
                     A learner phone keeps its own copy; a teacher computer keeps its own copy.
   2. CLASSROOM    : set by the teacher, sent to learner phones with every frame. It can only SWITCH OFF a category (or everything)
                     or LOWER the ceiling for learner phones. It is kept in memory on the phone and never written over the learner's own settings.
   3. Timer warnings on the teacher's computer use setting 1 (teacher profile) only.
   Effective loudness on a phone = master x category volume (own settings), then capped by the classroom ceiling. Either side can silence a sound. */
(function () {
  var PHONE = /[?&]join(=|&|$)/.test(location.search) || location.hash === '#join';
  var CATS = [
    { id: 'correct', label: 'Correct answer', hint: 'A short, bright two-note chime.' },
    { id: 'incorrect', label: 'Incorrect answer', hint: 'A soft, low note. Never harsh.' },
    { id: 'reward', label: 'Coins and rewards', hint: 'The coin sparkle.' },
    { id: 'timer', label: 'Timer warnings', hint: 'Short beeps at 10 s, 5 s and 0 s.' },
    { id: 'round', label: 'New round or activity', hint: 'A rising three-note start.' },
    { id: 'achievement', label: 'Achievement or unlock', hint: 'Badges and level-ups.' },
    { id: 'winner', label: 'Winner announcement', hint: 'The victory fanfare.' },
    { id: 'general', label: 'Classroom notifications', hint: 'Joining a class and similar.' }
  ];
  var IDS = CATS.map(function (c) { return c.id; });
  /* [frequency, start, length] ; incorrect is deliberately soft: low-ish, sine, quiet, gentle decay */
  var SEQ = {
    general: [[523, 0, .14], [784, .12, .22]], reward: [[988, 0, .08], [1319, .07, .22]], correct: [[659, 0, .1], [880, .09, .18]],
    incorrect: [[330, 0, .26], [294, .16, .3]], round: [[392, 0, .1], [523, .1, .1], [784, .2, .25]],
    winner: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .35]], achievement: [[587, 0, .1], [784, .1, .1], [988, .2, .1], [1175, .3, .28]], timer: [[880, 0, .05]]
  };
  var BASE = { incorrect: .07, timer: .08 }, BASEDEF = .12;
  var LEGACY = { join: 'general', coin: 'reward', correct: 'correct', wrong: 'incorrect', start: 'round', win: 'winner', tick: 'timer' };
  var KEY = PHONE ? 'cc_snd_dev' : 'cc_snd_teacher', CKEY = 'cc_snd_class';
  var ctx = null, last = null;

  function clamp(v, d) { v = +v; return isFinite(v) ? Math.min(1, Math.max(0, v)) : d; }
  function blank() { var o = { master: 1, mute: false, cats: {} }; IDS.forEach(function (i) { o.cats[i] = { on: true, vol: 1 }; }); return o; }
  function norm(x) {
    var o = blank(); if (!x || typeof x !== 'object') return o;
    o.master = clamp(x.master, 1); o.mute = x.mute === true;
    IDS.forEach(function (i) { var c = x.cats && x.cats[i]; if (c && typeof c === 'object') o.cats[i] = { on: c.on !== false, vol: clamp(c.vol, 1) }; });
    return o;
  }
  function blankClass() { var o = { off: false, cap: 1, cats: {} }; IDS.forEach(function (i) { o.cats[i] = true; }); return o; }
  function normClass(x) {
    var o = blankClass(); if (!x || typeof x !== 'object') return o;
    o.off = x.off === true; o.cap = clamp(x.cap, 1); IDS.forEach(function (i) { if (x.cats && x.cats[i] === false) o.cats[i] = false; }); return o;
  }
  function load(k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (_) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }

  var dev = norm(load(KEY));
  try { if (!load(KEY) && localStorage.getItem('cc_mute') === '1') dev.mute = true; } catch (_) {}   /* the old single switch carries over */
  var hostCls = normClass(load(CKEY));   /* teacher side: what the teacher chose for the whole class (kept on the teacher's computer) */
  var phoneCls = blankClass();           /* phone side: what the teacher last sent; memory only, never persisted, never edits dev */

  function ac() { if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (_) { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  function tone(c, f, t0, d, vol, type) { var o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + 0.02); }

  /* effective gain 0..1 for a category on THIS page (0 = silent) */
  function gain(cat) {
    if (dev.mute) return 0; var c = dev.cats[cat]; if (!c || !c.on) return 0;
    var g = dev.master * c.vol;
    if (PHONE) { if (phoneCls.off || phoneCls.cats[cat] === false) return 0; g = Math.min(g, phoneCls.cap); }
    return g;
  }
  function playCat(cat) {
    var g = gain(cat); last = { cat: cat, gain: g, t: Date.now() }; CCSound.log.push(last); if (CCSound.log.length > 200) CCSound.log.shift();
    if (g <= 0 || !SEQ[cat]) return false;
    var c = ac(); if (!c) return false; var t = c.currentTime, v = (BASE[cat] || BASEDEF) * g;
    SEQ[cat].forEach(function (s) { tone(c, s[0], t + s[1], s[2], v, 'sine'); });
    return true;
  }

  var CCSound = window.CCSound = {
    CATS: CATS, log: [], phone: PHONE,
    /* legacy API, still used by the older call sites */
    muted: function () { return dev.mute; },
    mute: function (m) { dev.mute = !!m; save(KEY, dev); try { localStorage.setItem('cc_mute', dev.mute ? '1' : '0'); } catch (_) {} },
    play: function (n) { var c = LEGACY[n] || (SEQ[n] ? n : null); if (!c) return false; return playCat(c); },
    playCat: playCat,
    /* plain beep on this page for a category (used for the teacher's timer warnings) */
    beep: function (cat, f, d) { var g = gain(cat); CCSound.log.push({ cat: cat, gain: g, t: Date.now(), f: f }); if (g <= 0) return false; var c = ac(); if (!c) return false; tone(c, f, c.currentTime, d, (BASE[cat] || BASEDEF) * g, 'sine'); return true; },
    gain: gain, last: function () { return last; },
    /* this device's own settings */
    settings: function () { return JSON.parse(JSON.stringify(dev)); },
    setMaster: function (v) { dev.master = clamp(v, 1); save(KEY, dev); },
    setCat: function (id, p) { if (!dev.cats[id]) return; if (p && 'on' in p) dev.cats[id].on = !!p.on; if (p && 'vol' in p) dev.cats[id].vol = clamp(p.vol, 1); save(KEY, dev); },
    resetDevice: function () { dev = blank(); save(KEY, dev); },
    /* classroom setting: the teacher edits hostClass(); phones only ever receive it */
    hostClass: function () { return JSON.parse(JSON.stringify(hostCls)); },
    setHostClass: function (p) {
      if (p && 'off' in p) hostCls.off = !!p.off; if (p && 'cap' in p) hostCls.cap = clamp(p.cap, 1);
      if (p && p.cats) IDS.forEach(function (i) { if (i in p.cats) hostCls.cats[i] = !!p.cats[i]; });
      save(CKEY, hostCls);
      try { if (!PHONE && typeof window.renderAll === 'function') window.renderAll(); } catch (_) {}   /* phones get the new setting with the next frame */
    },
    classWire: function () { return JSON.parse(JSON.stringify(hostCls)); },
    receiveClass: function (x) { phoneCls = normClass(x); },
    classroom: function () { return JSON.parse(JSON.stringify(phoneCls)); },
    classroomRestricts: function () { return PHONE && (phoneCls.off || phoneCls.cap < 1 || IDS.some(function (i) { return phoneCls.cats[i] === false; })); }
  };

  /* ---- settings panel (shared by the phone settings card and the teacher dialog) ---- */
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function slider(v, on, label) { var s = el('input'); s.type = 'range'; s.min = 0; s.max = 100; s.step = 5; s.value = Math.round(v * 100); s.setAttribute('aria-label', label); s.oninput = function () { on(+s.value / 100); }; return s; }
  function toggle(label, on, set, cls) { var b = el('button', 'sndt ' + (cls || ''), ''); b.type = 'button'; b.setAttribute('role', 'switch'); function r() { b.setAttribute('aria-checked', on() ? 'true' : 'false'); b.textContent = label + ': ' + (on() ? 'on' : 'off'); } b.onclick = function () { set(!on()); r(); }; r(); return b; }
  CCSound.panel = function (opt) {
    opt = opt || {}; var box = el('div', 'sndp'); box.setAttribute('data-cc', 'snd-panel');
    var show = opt.only || IDS;
    var ms = toggle('Mute all', function () { return dev.mute; }, function (v) { CCSound.mute(v); refresh(); }); ms.setAttribute('data-cc', 'snd-mute'); box.appendChild(ms);
    var mr = el('label', 'sndr'); mr.appendChild(el('span', null, 'Master volume')); var msl = slider(dev.master, function (v) { CCSound.setMaster(v); }, 'Master volume'); msl.setAttribute('data-cc', 'snd-master'); mr.appendChild(msl); box.appendChild(mr);
    var note = el('div', 'sndn', ''); note.setAttribute('data-cc', 'snd-class-note'); box.appendChild(note);
    var rows = {};
    CATS.forEach(function (c) {
      if (show.indexOf(c.id) < 0) return;
      var r = el('div', 'sndc'); r.setAttribute('data-cat', c.id);
      var t = toggle(c.label, function () { return dev.cats[c.id].on; }, function (v) { CCSound.setCat(c.id, { on: v }); refresh(); }); t.setAttribute('data-cc', 'snd-cat'); r.appendChild(t);
      var s = slider(dev.cats[c.id].vol, function (v) { CCSound.setCat(c.id, { vol: v }); }, c.label + ' volume'); s.setAttribute('data-cc', 'snd-vol'); r.appendChild(s);
      var p = el('button', 'sndp1', 'Test'); p.type = 'button'; p.setAttribute('data-cc', 'snd-test'); p.onclick = function () { playCat(c.id); }; r.appendChild(p);
      box.appendChild(r); rows[c.id] = r;
    });
    function refresh() {
      if (PHONE && CCSound.classroomRestricts()) {
        var parts = []; if (phoneCls.off) parts.push('Your teacher has turned class sounds off.'); else { var off = CATS.filter(function (c) { return phoneCls.cats[c.id] === false; }).map(function (c) { return c.label.toLowerCase(); }); if (off.length) parts.push('Your teacher has turned off: ' + off.join(', ') + '.'); if (phoneCls.cap < 1) parts.push('Your teacher has set a volume limit.'); }
        note.textContent = parts.join(' ') + ' Your own settings are kept.'; note.style.display = '';
      } else { note.textContent = ''; note.style.display = 'none'; }
      Object.keys(rows).forEach(function (id) { rows[id].style.opacity = gain(id) > 0 ? '' : '.55'; });
    }
    box._refresh = refresh; refresh(); return box;
  };
  CCSound.css = '.sndp{display:flex;flex-direction:column;gap:8px;text-align:left;font-size:14px}.sndp .sndt{border:1px solid #6B50A8;background:#2E2250;color:#F8F7FC;border-radius:12px;padding:10px 12px;font:inherit;font-weight:600;text-align:left;cursor:pointer;min-height:44px}.sndp .sndt[aria-checked=false]{background:#1D1630;color:#B99AFF}.sndr,.sndc{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.sndc .sndt{flex:1 1 150px}.sndr span{flex:0 0 110px}.sndp input[type=range]{flex:1 1 90px;min-width:80px;accent-color:#813FFF}.sndp .sndp1{border:1px solid #6B50A8;background:transparent;color:#B99AFF;border-radius:10px;padding:8px 10px;font:inherit;min-height:40px;cursor:pointer}.sndn{background:#35136F;border-radius:10px;padding:8px 10px;font-size:13px;color:#F8F7FC}';
  (function () { var s = document.createElement('style'); s.setAttribute('data-cc', 'snd-css'); s.textContent = CCSound.css; (document.head || document.documentElement).appendChild(s); })();
})();
