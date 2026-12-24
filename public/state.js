/* VOCCO Lab state ownership (Phase 3 of docs/PRODUCT_AUDIT.md). Loaded after reliability.js / integrity.js, teacher page only.
   3.1  Library, decks, boards and results are saved by MERGING with what another tab stored, not by overwriting it (see docs/STATE_ARCHITECTURE.md).
   3.2  Points have one ledger. Teacher adjustments, before or after an activity ends, reach live scores, the stored Results row,
        the report, the Control Center total and the CSV, and stay separate from automatically earned points.
   3.3  Who owns the single session object (S) is explicit: previews, simulations and board re-opens ask before replacing a running class,
        and a tab that runs a class publishes a lease so a second tab can warn before starting another. */
(function () {
  'use strict';
  if (typeof ACT === 'undefined' || typeof LIB === 'undefined' || !window.CCRel) return;
  var R = window.CCRel, St = window.CCState = { conflicts: [], tab: uid('t') };
  function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ================= 3.1 multi-tab merge ================= */
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
  }
  var D = {
    lib: { key: 'cc2_lib', arr: function () { return LIB; }, save: 'saveLib', tf: 'title', pfx: 'a', noun: 'activity', norm: function (a) { a.forEach(pmOf); a.forEach(capOf); } },
    decks: { key: 'cc2_decks', arr: function () { return DECKS; }, save: 'saveDecks', tf: 'name', pfx: 'dk', noun: 'deck' },
    boards: { key: 'cc2_boards', arr: function () { return BOARDS; }, save: 'saveBoards', tf: 'title', pfx: 'b', noun: 'board', cap: 20 },
    res: { key: 'cc2_res', arr: function () { return RES; }, save: 'saveRes', tf: 'title', pfx: 'r', noun: 'result', cap: 30, mineWins: true, byTime: true }
  };
  function cmp(d, x) { return canon(x); }
  function snap(arr, d) { var m = {}; (arr || []).forEach(function (x) { if (x && x.id != null) m[x.id] = cmp(d, x); }); return m; }
  Object.keys(D).forEach(function (n) { D[n].name = n; D[n].base = snap(D[n].arr(), D[n]); });
  function readStored(d) { try { var v = JSON.parse(localStorage.getItem(d.key) || 'null'); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function setInPlace(arr, out) { arr.splice.apply(arr, [0, arr.length].concat(out)); }

  /* three-way merge by id: base = what this tab last synced, mine = this tab's memory, theirs = what is stored now */
  function merge(d, mine, theirs) {
    var base = d.base, M = {}, out = [], seen = {}, notes = [];
    mine.forEach(function (m) { if (m && m.id != null) M[m.id] = m; });
    function title(x) { return String(x[d.tf] || 'Untitled'); }
    theirs.forEach(function (t) {
      if (!t || t.id == null) return; seen[t.id] = 1;
      var m = M[t.id], b = base[t.id], tc = cmp(d, t);
      if (m) {
        var mc = cmp(d, m);
        if (mc === tc) out.push(m);
        else if (b !== undefined && mc === b) out.push(t);                // only the other tab changed it
        else if (b !== undefined && tc === b) out.push(m);                // only this tab changed it
        else if (d.mineWins) out.push(m);                                 // results: this tab's copy (e.g. an adjustment) wins
        else { out.push(t); var c = JSON.parse(JSON.stringify(m)); c.id = uid(d.pfx); c[d.tf] = title(m) + ' (my changes)'; delete c.ex; out.push(c); notes.push({ kind: 'both', noun: d.noun, title: title(m), theirsId: t.id, copyId: c.id, mine: m, theirs: t }); }
      } else if (b === undefined) out.push(t);                            // created in the other tab
      else if (tc === b) { /* deleted here, untouched there: stays deleted */ }
      else { out.push(t); notes.push({ kind: 'deleted-here', noun: d.noun, title: title(t) }); }
    });
    mine.forEach(function (m) {
      if (!m || m.id == null || seen[m.id]) return; var b = base[m.id];
      if (b === undefined) out.push(m);                                   // created in this tab
      else if (cmp(d, m) === b) { /* deleted in the other tab, untouched here: stays deleted */ }
      else { out.push(m); notes.push({ kind: 'deleted-there', noun: d.noun, title: title(m) }); }
    });
    if (d.byTime) out.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    if (d.cap) out = out.slice(0, d.cap);
    return { out: out, notes: notes };
  }

  function wrapSave(d) {
    var orig = d.orig = window[d.save];
    window[d.save] = function () {
      var arr = d.arr(), theirs = readStored(d), notes = [];
      if (theirs && Array.isArray(arr)) {
        var r = merge(d, arr, theirs); notes = r.notes;
        if (canon(r.out) !== canon(arr)) { setInPlace(arr, r.out); if (d.norm) d.norm(arr); }
      }
      var f0 = R.failCount, ret = orig.apply(this, arguments);
      if (R.failCount === f0) d.base = snap(d.arr(), d);
      if (notes.length) report(notes);
      return ret;
    };
  }
  Object.keys(D).forEach(function (n) { wrapSave(D[n]); });
  /* The prototype fills in defaults (pmOf / capOf / preOf) in memory after loading, so the stored copy of an activity can differ from its in-memory copy
     without anyone editing it. Writing the normalised copy back once at start makes every tab compare like with like; without it a launch in one tab
     would look like an edit and two tabs would report false conflicts. */
  Object.keys(D).forEach(function (n) { var d = D[n], st = readStored(d); if (st && canon(st) !== canon(d.arr())) { try { d.orig(); } catch (e) { } } });

  /* idle tabs follow the other tab; a tab with unsaved editor changes keeps them and merges on save */
  function busy(d) { return (d.name === 'lib' || d.name === 'decks') && typeof E !== 'undefined' && E && E.dirty; }
  function adopt(d) {
    var v = readStored(d); if (!v) return;
    setInPlace(d.arr(), v); if (d.norm) d.norm(d.arr()); d.base = snap(d.arr(), d); d.stale = false;
    St.adopted = (St.adopted || 0) + 1; redraw(0);
  }
  function redraw(n) {
    var a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if (typing && n < 6) return setTimeout(function () { redraw(n + 1); }, 700);
    try { renderAll(); } catch (e) { }
  }
  window.addEventListener('storage', function (e) {
    if (e.storageArea !== localStorage || St.paused) return;   /* St.paused is a diagnostic hook: tests use it to simulate two tabs editing at the same moment */
    Object.keys(D).forEach(function (n) {
      var d = D[n]; if (d.key !== e.key) return;
      if (busy(d)) { d.stale = true; St.banner = 'Another tab changed the ' + d.noun + ' library while you were editing. Your changes will be merged with it when you save.'; redraw(0); } else adopt(d);
    });
  });

  function report(notes) {
    St.conflicts = St.conflicts.concat(notes);
    var both = notes.filter(function (n) { return n.kind === 'both'; }), li = notes.map(function (n) {
      return '<li>' + (n.kind === 'both' ? 'Another tab changed the ' + n.noun + ' <b>' + esc2(n.title) + '</b> at the same time. The other tab\'s version was kept and yours was saved as <b>' + esc2(n.title) + ' (my changes)</b>.'
        : n.kind === 'deleted-here' ? 'You deleted the ' + n.noun + ' <b>' + esc2(n.title) + '</b>, but another tab had edited it, so it was kept.'
        : 'Another tab deleted the ' + n.noun + ' <b>' + esc2(n.title) + '</b>, but you had edited it, so your version was kept.') + '</li>';
    }).join('');
    var btns = [{ id: 'ok', label: both.length ? 'Keep both' : 'OK', cls: 'pri' }];
    if (both.length) btns.push({ id: 'mine', label: 'Use my version instead', run: function () { useMine(both); } });
    try { R.modal({ title: 'Two tabs edited the same library', html: '<ul>' + li + '</ul><p>Nothing was lost. You can delete the extra copy if you do not need it.</p>', buttons: btns }); } catch (e) { }
    try { renderAll(); } catch (e) { }
  }
  function useMine(both) {
    both.forEach(function (n) {
      var d = n.noun === 'deck' ? D.decks : n.noun === 'board' ? D.boards : D.lib, arr = d.arr();
      var ti = arr.findIndex(function (x) { return x.id == n.theirsId; }), ci = arr.findIndex(function (x) { return x.id == n.copyId; });
      if (ti < 0 || ci < 0) return;
      var other = JSON.parse(JSON.stringify(arr[ti])), mine = JSON.parse(JSON.stringify(n.mine));
      mine.id = arr[ti].id; other.id = arr[ci].id; other[d.tf] = String(other[d.tf] || '') + ' (other tab)'; delete other.ex;
      arr[ti] = mine; arr[ci] = other;
    });
    saveLib(); saveDecks(); saveBoards(); renderAll();
  }
  St.merge = merge; St.canon = canon;

  /* ================= 3.2 one points ledger ================= */
  function breakdown(pid) {
    var by = {}, adj = 0;
    (S.led || []).forEach(function (x) { if (x.pid != pid) return; if (x.type === 'teacher') adj += x.pts; else by[x.type] = (by[x.type] || 0) + x.pts; });
    var total = S.scores[pid] || 0;
    return { auto: total - adj, adj: adj, total: total, by: by };
  }
  St.breakdown = breakdown;
  function stamp() {
    if (!S || S.preview || S.sim || !S.parts) return;
    var row = RES.find(function (x) { return x.id == S.id; }); if (!row) return;
    row.adjustments = row.adjustments || [];
    row.rows.forEach(function (x, i) { var p = S.parts[i]; if (!p) return; x.pid = p.id; x.pts = breakdown(p.id); if (window.CCPart) { var w = CCPart.withheld(p.id); if (w.length) x.partWithheld = w.length; } });
    if (S.rep && S.rep.learners) S.rep.learners.forEach(function (l) { var b = breakdown(l.id); l.auto = b.auto; l.adj = b.adj; l.by = b.by; });
    saveRes();
  }
  var _end = window.endSession;
  window.endSession = function (why) {
    var was = S && S.phase, r = _end.apply(this, arguments);
    try { if (S && was && was !== 'done' && S.phase === 'done') stamp(); } catch (e) { if (window.console) console.error('state: stamp failed', e); }
    return r;
  };

  /* the only way a teacher changes points; works live and after the activity ended */
  St.adjust = function (pid, d, note) {
    d = Math.round(+d); if (!d || !S || !S.scores || !S.parts.some(function (p) { return p.id == pid; })) return false;
    var late = S.phase === 'done', e = { key: 'tch:' + uid('k'), pid: pid, pts: d, type: 'teacher', at: now(), by: 'Teacher', note: String(note || '').slice(0, 200), late: late };
    S.led = S.led || []; S.led.push(e); S.scores[pid] = (S.scores[pid] || 0) + d;
    if (late) {
      var nm = (S.parts.find(function (p) { return p.id == pid; }) || {}).name || '?';
      if (typeof PL !== 'undefined' && PL) { PL.pts[pid] = (PL.pts[pid] || 0) + d; var it = plItem && plItem(); if (it && it.pts) it.pts[pid] = (it.pts[pid] || 0) + d; }
      var adjEntry = { pid: pid, name: nm, pts: d, at: e.at, by: e.by, note: e.note };
      if (S.rep) { (S.rep.adjustments = S.rep.adjustments || []).push(adjEntry); var l = (S.rep.learners || []).find(function (x) { return x.id == pid; }); if (l) { if (S.act.fam === 'ac' && typeof l.score === 'number') l.score += d; l.adj = (l.adj || 0) + d; } }
      var row = RES.find(function (x) { return x.id == S.id; });
      if (row) {
        var x = row.rows.find(function (y) { return y.pid == pid; });
        if (x) { x.pts = breakdown(pid); if (typeof x.a === 'number') x.a = x.pts.total; }
        (row.adjustments = row.adjustments || []).push(adjEntry); if (row.rep) row.rep = S.rep; saveRes();
      }
    }
    return true;
  };
  var _plPts = ACT.plPts;
  ACT.plPts = function (ds) {
    var n = Math.abs(Math.round(+PLD.pts)); if (!n) return;
    var s = +ds.s, pid = ds.id, cur = plTotal(pid), d = s > 0 ? n : -Math.min(n, cur); if (!d) return;
    if (!St.adjust(pid, d, '')) return _plPts.call(ACT, ds);
    PL.rw.push({ pid: pid, pts: d, t: now() });
    plEv('points', (d > 0 ? 'Awarded ' : 'Removed ') + Math.abs(d) + ' point' + (Math.abs(d) === 1 ? '' : 's') + (d > 0 ? ' to ' : ' from ') + plNm(pid), pid);
  };
  R.resultsCsv = function (list) {
    function cell(v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var rows = [['Activity', 'Type', 'Date', 'Row', 'Learner', 'Result', 'Detail', 'Earned points', 'Teacher adjustment', 'Total points', 'Adjusted at', 'Note', 'Correctness points', 'Participation points', 'Bonus points', 'Other earned points']];
    (list || []).forEach(function (r) {
      var when = r.at ? new Date(r.at).toISOString() : '';
      (r.rows || []).forEach(function (x) { var p = x.pts; var by = (p && p.by) || {}, oth = p ? p.auto - (by.answer || 0) - (by.participation || 0) - (by.bonus || 0) : ''; rows.push([r.title, r.label || r.fam, when, 'result', x.name, x.a, x.b, p ? p.auto : '', p ? p.adj : '', p ? p.total : '', '', '', p ? (by.answer || 0) : '', p ? (by.participation || 0) : '', p ? (by.bonus || 0) : '', oth]); });
      (r.adjustments || []).forEach(function (a) { rows.push([r.title, r.label || r.fam, when, 'adjustment', a.name, '', '', '', a.pts, '', a.at ? new Date(a.at).toISOString() : '', a.note || (a.by || 'Teacher'), '', '', '', '']); });
      if (!(r.rows || []).length) rows.push([r.title, r.label || r.fam, when, 'result', '', '', '', '', '', '', '', '', '', '', '', '']);
    });
    return rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n');
  };

  /* ================= 3.3 who owns the session ================= */
  var LEASE = 'cc_lease', STALE = 9000;
  function lease() { try { return JSON.parse(localStorage.getItem(LEASE) || 'null'); } catch (e) { return null; } }
  function beat() {
    try {
      var r = R.running();
      if (r) localStorage.setItem(LEASE, JSON.stringify({ tab: St.tab, title: r.title, code: r.code, at: Date.now() }));
      else { var l = lease(); if (l && l.tab === St.tab) localStorage.removeItem(LEASE); }
    } catch (e) { }
  }
  R.otherTab = function () { var l = lease(); return l && l.tab !== St.tab && Date.now() - l.at < STALE ? l : null; };
  setInterval(beat, 2500); beat();
  window.addEventListener('pagehide', function () { try { var l = lease(); if (l && l.tab === St.tab) localStorage.removeItem(LEASE); } catch (e) { } });
  St.beat = beat;
  St.owner = function () {
    if (typeof S === 'undefined' || !S) return { kind: 'none', tab: St.tab };
    return { kind: S.sim ? 'simulation' : S.preview ? 'preview' : 'class', id: S.id, code: S.code, planId: (typeof PL !== 'undefined' && PL) ? PL.id : null, phase: S.phase, tab: St.tab };
  };

  /* every route that replaces S asks first when a real class is running */
  Object.keys(ACT).forEach(function (k) {
    var src = String(ACT[k]);
    if (k === 'simRestart' || k === 'tryActGuarded') return;
    if (/startPreview\(|startSim\(/.test(src) || k === 'breopen') {
      var f = ACT[k]; ACT[k] = function (ds) { var self = this, a = arguments; R.guard(function () { return f.apply(self, a); }); };
    }
  });

  /* an answer that names a learner who is not in THIS session (for example one left over from the previous session) is refused, never scored */
  if (typeof acSubmit === 'function') {
    var _sub = acSubmit;
    window.acSubmit = function (pid, ans) {
      if (!S || !S.parts || !S.parts.some(function (p) { return p.id == pid; })) return 'That learner is not in this session';
      return _sub.apply(this, arguments);
    };
  }

  /* banner for a tab with unsaved edits while another tab saved */
  setInterval(function () {
    var b = document.getElementById('ccstatebar');
    if (!St.banner || !(D.lib.stale || D.decks.stale)) { if (b) b.remove(); St.banner = ''; return; }
    if (!b) { b = document.createElement('div'); b.id = 'ccstatebar'; b.className = 'ccrelbar'; b.style.background = '#8a5a00'; b.setAttribute('role', 'status'); (document.body.firstChild ? document.body.insertBefore(b, document.body.firstChild) : document.body.appendChild(b)); }
    b.textContent = St.banner;
  }, 800);
})();
