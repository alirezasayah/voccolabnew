/* VOCCO Lab configuration integrity (Phase 2 of docs/PRODUCT_AUDIT.md). Loaded after the prototype, teacher page only.
   Q10  reward / bonus / timer values are range-checked before an activity can be Ready
   B5   an Interview that takes its prompts from a card deck no longer demands a typed Partner A/B question
   B3   the launch-screen rule text describes the mode that really runs (class mode always runs Timed)
   Q9   switching competition mode no longer destroys the timer you had set
   (display patches Q1, B6, B7 are build patches 10 in build/make-index.cjs) */
(function () {
  'use strict';
  if (typeof ACT === 'undefined' || typeof actIssues !== 'function') return;
  var MAXPTS = 1000, MAXTIMER = 3600;
  function whole(v) { return v !== '' && v != null && isFinite(+v) && Math.floor(+v) === +v; }

  var _issues = actIssues;
  window.actIssues = function (a) {
    var r = _issues(a);
    try {
      if (a && a.fam === 'ac' && a.set) {
        var s = a.set;
        if (s.mode !== 'free' && +s.timer > MAXTIMER) r.push('Timer must be ' + MAXTIMER + ' seconds or less');
        if (s.mode === 'first3') (s.rew || []).forEach(function (v, i) { if (!whole(v) || +v < 0 || +v > MAXPTS) r.push('First-3 reward ' + (i + 1) + ' must be a whole number from 0 to ' + MAXPTS); });
        if (s.mode === 'speed' && s.bonus !== '' && s.bonus != null && (!whole(s.bonus) || +s.bonus < 0 || +s.bonus > MAXPTS)) r.push('Speed bonus must be a whole number from 0 to ' + MAXPTS);
      }
      if (a && a.fmt === 'interview' && a.mode !== 'class' && typeof capActive === 'function' && capActive(a, 'deck')) {
        r = r.filter(function (m) { return !/^Add at least one question for Partner [AB]$/.test(m); });
      }
    } catch (e) { /* never let a check break the editor */ }
    return r;
  };

  var _rules = ptsRules;
  window.ptsRules = function (a) {
    if (a && a.mode === 'class' && a.fam === 'ac') { var c = clone(a); c.set.mode = 'timed'; return _rules(c); }
    return _rules(a);
  };

  ACT.setMode = function (ds) {
    var s = E.act.set;
    if (ds.v === 'free') { if (+s.timer > 0) s.lastTimer = s.timer; s.timer = 0; }
    else if (!+s.timer) s.timer = s.lastTimer || 20;
    s.mode = ds.v; E.dirty = true;
  };
})();
