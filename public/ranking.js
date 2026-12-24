/* VOCCO Lab ranking privacy (product decision 1). Loaded after state.js, teacher page only.
   Answer & Check has a "Show ranking to learners" setting (set.lb). When it is OFF a learner must not see other learners' names, scores,
   positions or comparative performance: only their own score and progress. The teacher always sees the full ranking and every result.
   What this file does: hides the live competition panel (it names classmates and shows their scores / places) when ranking is off.
   Other surfaces are guarded where they are built: phone result card and per-question rank (prototype, already conditional on set.lb),
   result strip event (live.js + gamify.js), editor wording (build patch 12). */
(function () {
  'use strict';
  if (typeof compHTML !== 'function') return;
  var _comp = compHTML;
  window.compHTML = function (p) {
    try { if (S && S.act && S.act.fam === 'ac' && !S.act.set.lb) return ''; } catch (e) { }
    return _comp.apply(this, arguments);
  };
  window.CCRanking = { learnersMaySee: function () { return !(S && S.act && S.act.fam === 'ac') || !!S.act.set.lb; } };
})();
