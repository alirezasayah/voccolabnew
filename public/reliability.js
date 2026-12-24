/* VOCCO Lab reliability layer (Phase 1 of docs/PRODUCT_AUDIT.md). Loaded after the prototype, teacher page only.
   A3  storage failures are no longer swallowed: a persistent bar tells the teacher and offers a download.
   A2  (patched in build/make-index.cjs, reported here) an unreadable saved library/results value was backed up before samples loaded.
   A1  starting another class while one is running asks first; ending it saves its results.
   E1  "Save draft and leave" with an empty title keeps the work and shows what is missing.
   B1  every launch / add-to-plan re-checks the activity (actIssues), so a Ready activity whose deck was deleted cannot start. */
(function () {
  'use strict';
  if (typeof ACT === 'undefined' || typeof LIB === 'undefined') return;
  var R = window.CCRel = { fails: {}, failCount: 0, notes: [] };
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function download(name, text, type) {
    try { var b = new Blob([text], { type: type }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 500); return true; } catch (e) { return false; }
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  R.resultsCsv = function (list) {
    var rows = [['Activity', 'Type', 'Date', 'Learner', 'Result', 'Detail']];
    (list || []).forEach(function (r) { var when = r.at ? new Date(r.at).toISOString() : ''; (r.rows || []).forEach(function (x) { rows.push([r.title, r.label || r.fam, when, x.name, x.a, x.b]); }); if (!(r.rows || []).length) rows.push([r.title, r.label || r.fam, when, '', '', '']); });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  };
  R.downloadResults = function () { return download('vocco-results-' + stamp() + '.csv', R.resultsCsv(typeof RES !== 'undefined' ? RES : []), 'text/csv') && download('vocco-results-' + stamp() + '.json', JSON.stringify(typeof RES !== 'undefined' ? RES : [], null, 2), 'application/json'); };

  /* ---------- notice bar ---------- */
  var bar = null;
  function ensureBar() { if (bar && bar.isConnected) return bar; bar = el('div', 'ccrelbar'); bar.setAttribute('role', 'alert'); document.body.appendChild(bar); return bar; }
  function drawBar() {
    var b = ensureBar(), keys = Object.keys(R.notes_by || {});
    if (!keys.length) { b.remove(); bar = null; document.body.style.paddingTop = ''; return; }
    b.innerHTML = '';
    keys.forEach(function (k) {
      var n = R.notes_by[k], row = el('div', 'ccrelrow ' + (n.level || 'err')); row.dataset.rel = k;
      row.appendChild(el('div', 'ccreltx', '<b>' + esc2(n.title) + '</b> ' + esc2(n.text)));
      var act = el('div', 'ccrelact');
      (n.actions || []).forEach(function (a) { var bt = el('button', 'sm', esc2(a.label)); bt.type = 'button'; bt.onclick = function () { a.run(); }; act.appendChild(bt); });
      var x = el('button', 'sm ghost', 'Dismiss'); x.type = 'button'; x.onclick = function () { delete R.notes_by[k]; drawBar(); }; act.appendChild(x);
      row.appendChild(act); b.appendChild(row);
    });
    document.body.style.paddingTop = b.offsetHeight + 'px';
  }
  R.notes_by = {};
  R.note = function (key, n) { R.notes_by[key] = n; drawBar(); };
  R.clear = function (key) { if (R.notes_by[key]) { delete R.notes_by[key]; drawBar(); } };

  /* ---------- A3: storage failures ---------- */
  var KEYS = { cc2_lib: 'library', cc2_res: 'results', cc2_decks: 'card decks', cc2_boards: 'boards', cc2_sim: 'simulation results', cc2_sess: 'session summary' };
  function failNote(k) {
    var what = KEYS[k] || 'data';
    if (k === 'cc2_res') return { level: 'err', title: 'Class results were not saved.', text: 'This browser refused to store them (storage full or blocked). They exist only on this screen. Download them now, or they are lost when you close this tab.', actions: [{ label: 'Download results', run: R.downloadResults }] };
    if (k === 'cc2_lib') return { level: 'err', title: 'Your changes were not saved.', text: 'This browser refused to store the library (storage full or blocked). Your work is still on screen. Download a backup now.', actions: [{ label: 'Download library backup', run: function () { ACT.libExport(); } }] };
    return { level: 'err', title: 'Some ' + what + ' were not saved.', text: 'This browser refused to store them (storage full or blocked). Download a library backup and free some space.', actions: [{ label: 'Download library backup', run: function () { ACT.libExport(); } }] };
  }
  var origSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    try { var r = origSet.apply(this, arguments); if (this === window.localStorage && R.fails[k]) { delete R.fails[k]; R.clear('save:' + k); } return r; }
    catch (e) { if (this === window.localStorage && /^cc2_/.test(k) && !/^cc2_corrupt_/.test(k)) { R.fails[k] = true; R.failCount++; R.note('save:' + k, failNote(k)); } throw e; }
  };
  try { var pk = 'cc2_probe'; localStorage.setItem(pk, '1'); localStorage.removeItem(pk); }
  catch (e) { R.note('storage-blocked', { level: 'err', title: 'This browser is blocking storage.', text: 'Nothing you create will be remembered (a private window can cause this). Download backups regularly.', actions: [] }); }

  /* ---------- A2: unreadable saved data was backed up at startup ---------- */
  (window.__ccCorrupt || []).forEach(function (c, i) {
    var what = KEYS[c.key] || c.key;
    R.note('corrupt:' + i, { level: 'warn', title: 'Your saved ' + what + ' could not be read.', text: (c.key === 'cc2_lib' ? 'Sample activities were loaded instead. ' : 'It was reset. ') + (c.backup ? 'A copy of the unreadable data was kept in this browser as ' + c.backup + '.' : 'A copy could not be kept in the browser, so download it now.') + ' Nothing was deleted.',
      actions: [{ label: 'Download the unreadable data', run: function () { var raw = c.raw; if (raw == null) { try { raw = localStorage.getItem(c.backup); } catch (e) { } } download('vocco-unreadable-' + (c.key || 'data').replace('cc2_', '') + '-' + stamp() + '.txt', raw || '', 'text/plain'); } }] });
  });

  /* ---------- modal ---------- */
  function modal(o) {
    var old = document.getElementById('ccrelModal'); if (old) old.remove();
    var ov = el('div', 'ccrelov'); ov.id = 'ccrelModal'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    var box = el('div', 'ccrelbox'); box.appendChild(el('h3', '', esc2(o.title))); box.appendChild(el('div', 'ccrelbody', o.html));
    var act = el('div', 'ccrelbtns');
    o.buttons.forEach(function (b) { var bt = el('button', b.cls || '', esc2(b.label)); bt.type = 'button'; bt.dataset.rel = b.id; bt.onclick = function () { ov.remove(); if (b.run) b.run(); }; act.appendChild(bt); });
    box.appendChild(act); ov.appendChild(box); document.body.appendChild(ov);
    var first = act.querySelector('button'); if (first) first.focus();
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') { ov.remove(); } });
    return ov;
  }
  R.modal = modal;

  /* ---------- E1 + A3: saving the editor ---------- */
  window.commit = function (st) {
    var a = E.act;
    if (!String(a.title || '').trim()) { E.show = true; return false; }
    var f0 = R.failCount;
    a.status = st; delete a.ex;
    var i = LIB.findIndex(function (x) { return x.id == a.id; }), c = clone(a);
    if (i < 0) LIB.push(c); else LIB[i] = c;
    saveLib();
    if (R.failCount > f0) { E.show = false; E.saveFailed = true; return false; }   // stays unsaved: dirty flag kept
    E.saveFailed = false; E.dirty = false; E.show = false; return true;
  };
  ACT.leaveSave = function () {
    var ok = window.commit('draft');
    if (!ok) { E.leave = false; if (!E.saveFailed) E.show = true; return; }  // empty title: stay, show what is missing; storage failure: stay, bar explains
    V = { v: 'lib' }; E = null;
  };

  /* ---------- B1/E2: launch-time validation ---------- */
  function problems(a) {
    var out = [];
    if (!a) return ['This activity no longer exists.'];
    try { actIssues(a).forEach(function (t) { out.push(t); }); } catch (e) { out.push('The activity could not be checked (' + e.message + ').'); }
    return out;
  }
  R.problems = problems;
  function blockModal(names, list, editId) {
    var li = list.map(function (t) { return '<li>' + esc2(t) + '</li>'; }).join('');
    modal({ title: 'This activity cannot start yet', html: '<p><b>' + esc2(names) + '</b> has settings that would break it in class:</p><ul>' + li + '</ul><p>Nothing was started.</p>',
      buttons: [{ id: 'fix', label: editId ? 'Open in editor' : 'Close', cls: 'pri', run: function () { if (editId) { ACT.editAct({ id: editId }); renderAll(); } } }].concat(editId ? [{ id: 'close', label: 'Close' }] : []) });
  }

  /* ---------- A1: never replace a running class silently ---------- */
  function running() {
    if (typeof S === 'undefined' || !S || S.preview || S.sim) return null;
    if (S.phase === 'done') return null;
    var n = (S.parts || []).length;
    if (S.phase === 'live' || n > 0) return { title: S.act && S.act.title, code: S.code, n: n, live: S.phase === 'live' };
    if (typeof PL !== 'undefined' && PL && PL.phase === 'run') return { title: S.act && S.act.title, code: S.code, n: n, live: true };
    return null;
  }
  R.running = running;
  R.guard = function (run) { return guard(run); };
  function endRunning() {
    try { if (S && S.phase !== 'done') endSession('teacher'); } catch (e) { }
    if (typeof PL !== 'undefined' && PL && (PL.phase === 'run' || PL.phase === 'lobby')) { PL.phase = 'summary'; }
  }
  function guard(run, final) {
    var r = running();
    if (!r) {
      var o = final && R.otherTab && R.otherTab();   /* only where a class is actually created, not when a launch screen is opened */   /* state.js: another browser tab is running a class */
      if (o) return modal({ title: 'Another tab is running a class', html: '<p><b>' + esc2(o.title || 'An activity') + '</b>' + (o.code ? ' (code ' + esc2(o.code) + ')' : '') + ' is running in another tab of this browser.</p><p>Two classes from one browser share the same library and results. They will not overwrite each other, but you will need to switch tabs to run each one.</p>',
        buttons: [{ id: 'cancel', label: 'Cancel', cls: 'pri' }, { id: 'go', label: 'Start here anyway', run: function () { run(); renderAll(); } }] });
      return run();
    }
    modal({ title: 'A class is still running', html: '<p><b>' + esc2(r.title || 'Current activity') + '</b>' + (r.code ? ' (code ' + esc2(r.code) + ')' : '') + ' has <b>' + r.n + '</b> learner' + (r.n == 1 ? '' : 's') + (r.live ? ' and is in progress' : ' waiting in the lobby') + '.</p><p>Starting something else ends it for everyone. Its results are saved first.</p>',
      buttons: [{ id: 'keep', label: 'Keep the current class', cls: 'pri' }, { id: 'end', label: 'End it, save results and continue', cls: 'danger', run: function () { endRunning(); run(); renderAll(); } }] });
  }
  var _launch = ACT.launchAct;
  ACT.launchAct = function (ds) {
    var a = LIB.find(function (x) { return x.id == ds.id; }), p = problems(a);
    if (p.length || (a && a.status !== 'ready')) { return blockModal(a ? a.title : 'Activity', (a && a.status !== 'ready' ? ['It is saved as a draft. Mark it Ready first.'] : []).concat(p), a && a.id); }
    guard(function () { _launch.call(ACT, ds); });
  };
  var _create = ACT.createSession;
  ACT.createSession = function () {
    var a = LIB.find(function (x) { return x.id == V.id; }), p = problems(a);
    if (p.length) return blockModal(a ? a.title : 'Activity', p, a && a.id);
    guard(function () { _create.call(ACT); }, true);
  };
  var _plNew = ACT.plNew;
  ACT.plNew = function () { guard(function () { _plNew.call(ACT); }); };
  var _plAdd = ACT.plAdd;
  if (_plAdd) ACT.plAdd = function (ds) {
    var a = LIB.find(function (x) { return x.id == ds.id; }), p = problems(a);
    if (p.length) return blockModal(a ? a.title : 'Activity', p, a && a.id);
    return _plAdd.call(ACT, ds);
  };
  var _plCreate = ACT.plCreate;
  ACT.plCreate = function () {
    var bad = [];
    (PL.items || []).forEach(function (it) { var a = it.act, p = problems(a); if (p.length) bad.push((a && a.title || 'Activity') + ': ' + p.join('; ')); });
    if (bad.length) return blockModal('This plan', bad, null);
    guard(function () { _plCreate.call(ACT); }, true);
  };
})();
