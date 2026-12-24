/* VOCCO Lab groups of three (product decision 2). Loaded after participation.js, teacher page only.
   Role-play and Information Gap used to be hard-wired to two roles ('A'/'B'); a trio got A,B,A.
   Now:
     - Role-play may define a third role; Information Gap may define a third information set (owner 'C', role name c.rC).
     - Roles are handed out in group order and cycle through the roles the ACTIVITY defines (A,B,C,A,B,C...), so a trio with three roles gives
       everyone their own role, and a trio with two roles gives the third learner the first role (shared), never nothing.
       A shared role is said so on the learner's phone ("You share this role with X").
     - Pressing Shuffle rotates the roles inside each group (offset = shuffle count).
     - Interview keeps its two roles. Other activity types are untouched.
   The editor checks that every role has a name/goal (Role-play) or owns at least one field (Information Gap). */
(function () {
  'use strict';
  if (typeof ACT === 'undefined') return;
  var L = 'ABC';
  function hasC(c) { return !!(c && (String(c.rC || '').trim() || (c.fields || []).some(function (f) { return f.owner === 'C'; }))); }
  function roleCount(a) {
    if (!a || !a.c) return 2;
    if (a.fmt === 'roleplay') return Math.max(2, Math.min(3, (a.c.roles || []).length || 2));
    if (a.fmt === 'infogap') return hasC(a.c) ? 3 : 2;
    return 2;
  }
  window.CCTrio = {
    roleCount: roleCount, hasC: hasC,
    ri: function (role, n) { var i = L.indexOf(role); if (i < 0) i = 0; return Math.min(i, (n || 2) - 1); },
    assign: function (mem, a) {
      var n = roleCount(a), off = (typeof S !== 'undefined' && S && S.shufN) || 0, out = {};
      mem.forEach(function (id, j) { out[id] = L[(j + off) % n]; });
      return out;
    },
    /* "You share this role with X" for the learner's intro card */
    share: function (g, pid) {
      if (!g) return '';
      var role = g.roles[pid], o = g.mem.filter(function (x) { return x !== pid && g.roles[x] === role; }).map(function (x) { return (S.parts.find(function (y) { return y.id === x; }) || {}).name; }).filter(Boolean);
      return o.length ? 'You share this role with ' + o.join(' & ') + '.' : '';
    },
    solvable: function (c) {
      var r = ['A', 'B'].concat(hasC(c) ? ['C'] : []);
      return r.every(function (k) { return c.fields.some(function (f) { return f.owner === k; }); });
    }
  };

  /* editor: add / remove the third role of a role-play */
  ACT.rpRole = function (ds) {
    var c = E.act.c;
    if (ds.k === 'add' && c.roles.length < 3) c.roles.push({ name: '', goal: '', priv: '', expr: '' });
    if (ds.k === 'del' && c.roles.length > 2) c.roles.pop();
    E.dirty = true; renderAll();
  };

  var _issues = window.actIssues;
  window.actIssues = function (a) {
    var r = _issues(a);
    try {
      if (a && a.fmt === 'infogap' && a.c) {
        if (hasC(a.c)) {
          if (!String(a.c.rC || '').trim()) r.push('Give the third role a name');
          if (!a.c.fields.some(function (f) { return f.owner === 'C'; })) r.push('The third role must own at least one field, or give it no name and use two roles');
        }
      }
      if (a && a.fmt === 'roleplay' && a.c && (a.c.roles || []).length > 3) r.push('A role-play can have at most three roles');
    } catch (e) { }
    return r;
  };
})();
