/* VOCCO Lab role-play timer modes (product decision 3). Loaded after trios.js, teacher page only.
   Each learner's role-play timer starts when they tap Start (existing). What happens at 0:00 is now a setting, c.timerMode:
     'advisory' (default, and what activities saved before this did): the phone says the time is up and the learner carries on.
     'enforced': that learner's role-play ends automatically and moves to the normal next step (self rating, partner rating, reflection, done).
   During the class the teacher can: switch mode, extend everyone's time (+1/+2/+5 min, also for learners who have not started yet),
   turn the timer off, restart it, or finish the scene for everyone. Switching to Enforced never ends a conversation that is already
   overdue: those learners get a visible 60 seconds first. */
(function () {
  'use strict';
  if (typeof ACT === 'undefined' || typeof liveEX !== 'function') return;
  function cfg() { return S && S.act && S.act.fmt === 'roleplay' && S.act.c ? S.act.c : null; }
  function mode() { var c = cfg(); return c && c.timerMode === 'enforced' ? 'enforced' : 'advisory'; }
  function log(t) { (S.rpLog = S.rpLog || []).push({ t: now(), ev: t }); }
  function inScene() { return Object.keys(S.me || {}).map(function (k) { return [k, S.me[k]]; }).filter(function (x) { return x[1] && x[1].step === 'scene'; }); }
  function finish(m) { m.step = rpNextStep(m, 'scene'); }

  function enforce() {
    var c = cfg(); if (!c || mode() !== 'enforced' || S.phase !== 'live' || S.stage !== 'active' || S.paused || S.rpOff) return false;
    var ch = false;
    inScene().forEach(function (x) { var m = x[1]; if (m.dl && now() > m.dl) { m.autoEnded = true; finish(m); ch = true; } });
    if (ch) log('Time ran out: role-play ended automatically for some learners');
    return ch;
  }
  var _tick = window.serverTick;
  window.serverTick = function () { var ch = _tick.apply(this, arguments); try { if (enforce()) ch = true; } catch (e) { } return ch; };

  var _start = ACT.rpStart;
  ACT.rpStart = function (ds, d) {
    _start.apply(this, arguments);
    var m = me(d.pid);
    if (S.rpOff) m.dl = null; else if (m.dl && S.rpExtra) m.dl += S.rpExtra * 60000;
  };

  ACT.rptMode = function (ds) {
    var c = cfg(); if (!c) return; var v = ds.v === 'enforced' ? 'enforced' : 'advisory';
    c.timerMode = v;
    if (v === 'enforced') inScene().forEach(function (x) { var m = x[1]; if (m.dl && m.dl <= now()) m.dl = now() + 60000; });   /* grace: never cut an overdue conversation off without notice */
    log('Mode set to ' + v); renderAll();
  };
  ACT.rptExtend = function (ds) {
    var c = cfg(); if (!c) return; var k = Math.max(1, Math.min(30, Math.round(+ds.v) || 1));
    S.rpOff = false; S.rpExtra = (S.rpExtra || 0) + k;
    inScene().forEach(function (x) { var m = x[1]; m.dl = Math.max(m.dl || 0, now()) + k * 60000; });
    log('Extended by ' + k + ' min'); renderAll();
  };
  ACT.rptOff = function () {
    if (!cfg()) return; S.rpOff = true; inScene().forEach(function (x) { x[1].dl = null; });
    log('Timer turned off'); renderAll();
  };
  ACT.rptRestart = function () {
    var c = cfg(); if (!c) return; S.rpOff = false; var t = (+c.timer || 5);
    inScene().forEach(function (x) { x[1].dl = now() + t * 60000; });
    log('Timer restarted (' + t + ' min)'); renderAll();
  };
  ACT.rptFinish = function () {
    if (!cfg()) return; var n = 0; inScene().forEach(function (x) { finish(x[1]); n++; });
    log('Scene finished by the teacher for ' + n + ' learner' + (n === 1 ? '' : 's')); renderAll();
  };

  function card() {
    var c = cfg(); if (!c || S.phase !== 'live' || S.stage !== 'active' || (!(+c.timer > 0) && !S.rpExtra && !S.rpOff)) return '';
    var sc = inScene(), over = sc.filter(function (x) { return x[1].dl && now() > x[1].dl; }).length, off = !!S.rpOff, md = mode();
    var b = function (a, v, t, on) { return '<button class="sm ' + (on ? 'pri' : '') + '" data-a="' + a + '"' + (v != null ? ' data-v="' + v + '"' : '') + (on ? ' aria-pressed="true"' : '') + '>' + t + '</button>'; };
    return '<div class="card" data-cc="rpt"><h2>Role-play timer</h2><div class="row" style="flex-wrap:wrap;gap:6px">' +
      '<span class="mu" style="align-self:center">When time runs out:</span>' + b('rptMode', 'advisory', 'Advisory', md === 'advisory') + b('rptMode', 'enforced', 'Enforced', md === 'enforced') + '</div>' +
      '<div class="mu" style="margin:6px 0">' + (md === 'advisory' ? 'Learners see that time is up and carry on until they finish.' : 'Each learner\'s role-play ends automatically at 0:00. Extend the time to keep a good conversation going.') + '</div>' +
      '<div class="row" style="flex-wrap:wrap;gap:6px">' + b('rptExtend', 1, '+1 min') + b('rptExtend', 2, '+2 min') + b('rptExtend', 5, '+5 min') + (off ? b('rptRestart', null, 'Restart timer') : b('rptOff', null, 'Turn timer off')) + b('rptFinish', null, 'Finish the scene for everyone') + '</div>' +
      '<div class="mu" style="margin-top:6px" data-cc="rpt-status">' + (off ? 'Timer is off. ' : '') + sc.length + ' in the scene' + (over && !off ? ', ' + over + ' past time' : '') + '.</div></div>';
  }
  var _live = window.liveEX;
  window.liveEX = function () { var h = _live.apply(this, arguments); try { return card() + h; } catch (e) { return h; } };

  var _issues = window.actIssues;
  window.actIssues = function (a) {
    var r = _issues(a);
    try {
      if (a && a.fmt === 'roleplay' && a.c) {
        if (a.c.timerMode != null && a.c.timerMode !== 'advisory' && a.c.timerMode !== 'enforced') r.push('Timer mode is not recognised');
        if (a.c.timer !== '' && a.c.timer != null && (!isFinite(+a.c.timer) || +a.c.timer < 0 || +a.c.timer > 60 || Math.floor(+a.c.timer) !== +a.c.timer)) r.push('Role-play timer must be a whole number of minutes from 0 to 60');
      }
    } catch (e) { }
    return r;
  };
  window.CCRpTimer = { mode: mode, enforce: enforce };
})();
