/* VOCCO Lab participation rewards (product decision 4). Loaded after ranking.js, teacher page only.
   Answer & Check pays three things separately, and the ledger and results keep them apart:
     correctness  ledger type 'answer'         (question points, or the First-3 table)
     bonus        ledger type 'bonus'          (speed bonus)
     participation ledger type 'participation' (cap.reward.participation, given even to a wrong answer)
   A wrong answer never removes coins: it earns no correctness coins, and may earn participation coins.
   Participation rule (cap.reward.partRule):
     'every'      every submitted answer earns it. This is what activities saved before this feature do (field absent).
     'meaningful' only a real attempt earns it. New activities are created with this rule.
   A real attempt = not faster than partMin seconds (from the question opening, or from the learner's previous answer in Free mode),
                    a typed answer of at least 2 characters, and not beyond partStreak wrong answers in a row (0 = never stop).
   Simulations (S.sim) bypass the rule: their learners answer instantly by design.
   Other activity types keep their existing flat participation reward; the safeguard applies to Answer & Check only. */
(function () {
  'use strict';
  if (typeof ACT === 'undefined' || typeof acSubmit !== 'function') return;
  var D = { min: 3, streak: 4 };
  function n(v, d) { return v === '' || v == null || !isFinite(+v) ? d : +v; }
  function cfg(a) { var r = (a && a.cap && a.cap.reward) || {}; return { rule: r.partRule || 'every', min: n(r.partMin, D.min), streak: n(r.partStreak, D.streak) }; }
  function openedAt(pid) {
    var free = S.act.set.mode === 'free', t = S.qStart || 0;
    if (free) {
      t = S.startedAt || 0;
      Object.keys(S.subs || {}).forEach(function (qid) { var s = S.subs[qid][pid]; if (s && s.t > t) t = s.t; });
    }
    return t;
  }
  function wrongRun(pid) {
    var mine = [];
    (S.act.c.qs || []).forEach(function (q, i) { var s = (S.subs || {})[q.id] && S.subs[q.id][pid]; if (s) mine.push({ s: s, i: i }); });
    mine.sort(function (a, b) { return a.s.t - b.s.t || a.i - b.i; });   /* time, then question order (answers can share a millisecond) */
    var c = 0; for (var k = mine.length - 1; k >= 0 && mine[k].s.ok === false; k--) c++;
    return c;
  }
  window.CCPart = {
    defaults: D, cfg: cfg,
    check: function (pid, q, ans, ok) {
      var c = cfg(S.act);
      if (c.rule !== 'meaningful' || S.sim) return { ok: true };
      var t0 = openedAt(pid);
      if (t0 && now() - t0 < c.min * 1000) return { ok: false, why: 'too fast' };
      if (typeof ans === 'string' && ans.trim().length < 2) return { ok: false, why: 'answer too short' };
      if (!ok && c.streak > 0 && wrongRun(pid) >= c.streak) return { ok: false, why: 'too many wrong in a row' };
      return { ok: true };
    },
    /* learners whose participation coins were withheld, for the teacher's results */
    withheld: function (pid) {
      var out = [];
      Object.keys(S.subs || {}).forEach(function (qid) { var s = S.subs[qid][pid]; if (s && s.partWhy) out.push(s.partWhy); });
      return out;
    }
  };

  /* new Answer & Check activities start with the safeguard on; activities saved earlier are left exactly as they were */
  var _new = ACT.newAct;
  ACT.newAct = function () {
    var r = _new.apply(this, arguments);
    try { if (E && E.act && E.act.fam === 'ac') { var rw = capOf(E.act).reward; if (rw.partRule === undefined) { rw.partRule = 'meaningful'; rw.partMin = D.min; rw.partStreak = D.streak; } } } catch (e) { }
    return r;
  };

  /* range checks: an activity with an impossible participation rule cannot be Ready */
  var _issues = window.actIssues;
  window.actIssues = function (a) {
    var r = _issues(a);
    try {
      var w = a && a.cap && a.cap.reward;
      if (a && a.fam === 'ac' && w && w.on) {
        var whole = function (v) { return v !== '' && v != null && isFinite(+v) && Math.floor(+v) === +v; };
        if (+w.participation > 1000) r.push('Participation points must be 1000 or less');
        if (w.partRule && w.partRule !== 'every' && w.partRule !== 'meaningful') r.push('Participation rule is not recognised');
        if (w.partRule === 'meaningful') {
          if (w.partMin != null && (!whole(w.partMin) || +w.partMin < 0 || +w.partMin > 60)) r.push('A real attempt must take 0 to 60 whole seconds');
          if (w.partStreak != null && (!whole(w.partStreak) || +w.partStreak < 0 || +w.partStreak > 50)) r.push('Wrong answers in a row must be 0 to 50 (0 = never stop)');
        }
      }
    } catch (e) { }
    return r;
  };
})();
