/* VOCCO Lab progression: levels, badges, Trophy Room, result strip. Student phone only.
   It OBSERVES verified events sent by the host (coin ledger entries, graded answers, completion); it never changes scoring.
   State is stored per learner name in this phone's localStorage (no accounts yet) and is protected against replays by event ids. */
(function () {
  var LEVELS = [[1, 0, 'Rookie'], [2, 100, 'Explorer'], [3, 250, 'Challenger'], [4, 500, 'Contender'], [5, 900, 'Specialist'], [6, 1500, 'Veteran'], [7, 2400, 'Expert'], [8, 3600, 'Master'], [9, 5200, 'Champion'], [10, 7200, 'Legend']];
  var BADGES = [
    { id: 'first_challenge', g: 'Participation', n: 'First Challenge', r: 'Complete your first activity.' },
    { id: 'regular_player', g: 'Participation', n: 'Regular Player', r: 'Complete 10 activities.' },
    { id: 'dedicated_player', g: 'Participation', n: 'Dedicated Player', r: 'Complete 50 activities.' },
    { id: 'first_success', g: 'Accuracy', n: 'First Success', r: 'Answer your first question correctly.' },
    { id: 'sharp_mind', g: 'Accuracy', n: 'Sharp Mind', r: 'Answer 10 questions correctly.' },
    { id: 'precision', g: 'Accuracy', n: 'Precision', r: 'Answer 50 questions correctly.' },
    { id: 'on_a_roll', g: 'Consistency', n: 'On a Roll', r: 'Get 3 correct answers in a row.' },
    { id: 'unstoppable', g: 'Consistency', n: 'Unstoppable', r: 'Get 5 correct answers in a row.' },
    { id: 'perfect_round', g: 'Consistency', n: 'Perfect Round', r: 'Answer every question of a quiz correctly. Only quizzes with graded answers count.' },
    { id: 'team_player', g: 'Teamwork', n: 'Team Player', r: 'Complete your first team activity.' },
    { id: 'team_champion', g: 'Teamwork', n: 'Team Champion', r: 'Be on a team that an activity declares the winner. No activity declares team winners yet, so this stays locked for now.' }
  ];
  var MAXSEEN = 3000, queue = [], showing = false;
  function key(n) { return 'cc_gam:' + String(n || 'player').toLowerCase().slice(0, 40); }
  function blank() { return { v: 1, life: 0, bal: 0, lvl: 1, acts: 0, correct: 0, streak: 0, best: 0, badges: {}, seen: {}, order: [] }; }
  function load(n) { try { var s = JSON.parse(localStorage.getItem(key(n)) || 'null'); if (s && s.v === 1) return s; } catch (_) {} return blank(); }
  function save(n, s) { try { localStorage.setItem(key(n), JSON.stringify(s)); } catch (_) {} }
  function levelOf(life) { var l = 1; for (var i = 0; i < LEVELS.length; i++) if (life >= LEVELS[i][1]) l = LEVELS[i][0]; return l; }
  function info(s) {
    var l = Math.max(s.lvl, levelOf(s.life)), cur = LEVELS[l - 1], nxt = LEVELS[l] || null;
    return { level: l, name: cur[2], from: cur[1], next: nxt ? nxt[1] : null, nextName: nxt ? nxt[2] : null, max: !nxt, pct: nxt ? Math.min(100, Math.round((s.life - cur[1]) / (nxt[1] - cur[1]) * 100)) : 100, life: s.life, bal: s.bal };
  }
  function award(s, id, out) { if (s.badges[id]) return; s.badges[id] = Date.now(); out.badges.push(id); }
  function ingest(name, gx) {
    var out = { badges: [], levelUps: [], coins: 0, ans: null };
    if (!gx || !Array.isArray(gx.ev)) return out;
    var s = load(name), changed = false;
    gx.ev.forEach(function (e) {
      if (!e || !e.id || s.seen[e.id]) return;
      s.seen[e.id] = 1; s.order.push(e.id); changed = true;
      if (e.k === 'coin' && typeof e.p === 'number' && isFinite(e.p)) {
        s.bal += e.p; if (e.p > 0) { s.life += e.p; out.coins += e.p; }          // only earned (positive) coins count toward level; removals never lower it
      } else if (e.k === 'ans') {
        if (e.ok === true) out.ans = 'correct'; else if (e.ok === false) out.ans = 'incorrect';
        if (e.ok === true) { s.correct++; s.streak++; if (s.streak > s.best) s.best = s.streak; } else if (e.ok === false) s.streak = 0;
      } else if (e.k === 'done') {
        s.acts++;
        if (e.ac === true && e.total > 0 && e.right === e.total && e.wrong === 0) award(s, 'perfect_round', out);
        if (e.team === true) award(s, 'team_player', out);
      } else if (e.k === 'teamwin') award(s, 'team_champion', out);
      if (s.acts >= 1) award(s, 'first_challenge', out); if (s.acts >= 10) award(s, 'regular_player', out); if (s.acts >= 50) award(s, 'dedicated_player', out);
      if (s.correct >= 1) award(s, 'first_success', out); if (s.correct >= 10) award(s, 'sharp_mind', out); if (s.correct >= 50) award(s, 'precision', out);
      if (s.best >= 3) award(s, 'on_a_roll', out); if (s.best >= 5) award(s, 'unstoppable', out);
      var nl = levelOf(s.life); if (nl > s.lvl) { for (var l = s.lvl + 1; l <= nl; l++) out.levelUps.push(l); s.lvl = nl; }
    });
    while (s.order.length > MAXSEEN) delete s.seen[s.order.shift()];
    if (changed) save(name, s);
    out.badges.forEach(function (id) { toast('badge', 'New achievement unlocked', badge(id).n); });
    out.levelUps.forEach(function (l) { toast('level', 'Level up!', 'Level ' + l + ' · ' + LEVELS[l - 1][2]); });
    if (out.ans && window.CCSound) CCSound.playCat(out.ans);
    if (out.coins > 0 && window.CCSound) { if (out.ans) setTimeout(function () { CCSound.playCat('reward'); }, 380); else CCSound.playCat('reward'); }
    if ((out.badges.length || out.levelUps.length) && window.CCSound) setTimeout(function () { CCSound.playCat('achievement'); }, out.ans || out.coins > 0 ? 800 : 0);
    if (out.badges.length || out.levelUps.length || out.coins > 0) pulse();
    return out;
  }
  function badge(id) { for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) return BADGES[i]; return { n: id, r: '' }; }
  function pulse() { var c = document.getElementById('ccAvChip'); if (!c) return; c.classList.remove('ccpulse'); void c.offsetWidth; c.classList.add('ccpulse'); }
  /* small, non-blocking notification: never covers the activity, ignores touches, queued one after another */
  function toast(kind, a, b) { queue.push([kind, a, b]); if (!showing) next(); }
  function next() {
    var q = queue.shift(); if (!q) { showing = false; return; } showing = true;
    var d = document.createElement('div'); d.className = 'ccx cctoast ' + q[0]; d.setAttribute('role', 'status');
    d.innerHTML = '<i></i><div><small></small><b></b></div>'; d.querySelector('small').textContent = q[1]; d.querySelector('b').textContent = q[2];
    document.body.appendChild(d); setTimeout(function () { d.classList.add('out'); setTimeout(function () { d.remove(); next(); }, 350); }, 2800);
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function bar(i) { var b = el('div', 'ccbar'), f = el('i'); f.style.width = i.pct + '%'; b.appendChild(f); return b; }
  function progressText(i) { return i.max ? 'Maximum level reached — progression complete' : (i.next - i.life) + ' coins to Level ' + (i.level + 1) + ' (' + i.nextName + ') · next level at ' + i.next + ' coins'; }
  /* summary block for the player card */
  function cardBlock(name) {
    var s = load(name), i = info(s), w = el('div', 'cclv');
    w.appendChild(el('div', 'lvh', 'Level ' + i.level + ' · ' + i.name)); w.appendChild(bar(i)); w.appendChild(el('div', 'lvt', progressText(i)));
    w.appendChild(el('div', 'lvt', 'Lifetime coins earned: ' + i.life + ' · Badges: ' + Object.keys(s.badges).length + ' / ' + BADGES.length)); return w;
  }
  function openTrophy(name, src) {
    var old = document.getElementById('ccTrophy'); if (old) old.remove();
    var s = load(name), i = info(s), earned = Object.keys(s.badges).length;
    var d = el('div', 'ccx'); d.id = 'ccTrophy'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Trophy Room');
    var in_ = el('div', 'tr'), top = el('div', 'trh');
    var av = el('div', 'trav'); if (src) { var im = el('img'); im.alt = ''; im.src = src; av.appendChild(im); } top.appendChild(av);
    var who = el('div', 'trw'); who.appendChild(el('b', null, name || 'Player')); who.appendChild(el('span', null, 'Level ' + i.level + ' · ' + i.name)); top.appendChild(who);
    var x = el('button', 'trx', 'Close'); x.type = 'button'; x.onclick = function () { d.remove(); }; top.appendChild(x); in_.appendChild(top);
    in_.appendChild(el('h2', null, 'Trophy Room')); in_.appendChild(bar(i)); in_.appendChild(el('div', 'lvt', progressText(i)));
    var st = el('div', 'trs');
    [['Lifetime coins earned', i.life], ['Current coin balance', i.bal], ['Badges earned', earned + ' / ' + BADGES.length]].forEach(function (p) { var c = el('div', 'stc'); c.appendChild(el('small', null, p[0])); c.appendChild(el('b', 'coinv', String(p[1]))); st.appendChild(c); });
    in_.appendChild(st);
    var last = null;
    BADGES.forEach(function (b) {
      if (b.g !== last) { in_.appendChild(el('h3', null, b.g)); last = b.g; }
      var got = !!s.badges[b.id], c = el('div', 'bd ' + (got ? 'earned' : 'locked')); c.setAttribute('data-badge', b.id); c.setAttribute('data-state', got ? 'earned' : 'locked');
      c.appendChild(el('i', null, got ? '★' : '🔒')); var t = el('div'); t.appendChild(el('b', null, b.n)); t.appendChild(el('span', null, b.r)); t.appendChild(el('em', null, got ? 'Earned' : 'Locked')); c.appendChild(t); in_.appendChild(c);
    });
    in_.appendChild(el('p', 'lvt', 'Progress is stored on this phone for this name. Levels use coins earned; removing coins never lowers your level.'));
    d.appendChild(in_); d.addEventListener('click', function (e) { if (e.target === d) d.remove(); }); document.body.appendChild(d);
  }
  /* result strip: victory only where the engine ranks learners (quiz); otherwise a plain completion message. Short, dismissible, not modal. */
  var shown = {};
  function result(gx) {
    var r = gx && gx.res; if (!r || !r.done) return; var k = 'r:' + gx.sid + ':' + (r.fin ? 'f' : 'p'); if (shown[k]) return; shown[k] = 1;
    var win = r.fin && r.ac && r.winner === true, d = el('div', 'ccx ccstrip ' + (win ? 'win' : 'fin'));
    var h = win ? (r.tie ? 'Victory! Shared 1st place' : 'Victory! 1st place') : 'Activity complete';
    var l = [];
    if (r.fin && r.ac && r.scored && r.rank != null) l.push('You finished ' + ordinal(r.rank) + ' of ' + r.n + (r.tie && !win ? ' (tied)' : '') + ' with ' + r.score + ' coins.');
    else if (r.score > 0) l.push('You earned ' + r.score + ' coins.');
    if (r.team != null) l.push('Your squad earned ' + r.team + ' coins together.');
    if (!l.length) l.push('Well done for taking part.');
    d.appendChild(el('b', null, h)); d.appendChild(el('span', null, l.join(' '))); var x = el('button', null, '×'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss'); x.onclick = function () { d.remove(); }; d.appendChild(x);
    document.body.appendChild(d); if (win && window.CCSound) CCSound.playCat('winner'); setTimeout(function () { d.remove(); }, 12000);
  }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  window.CCGam = { LEVELS: LEVELS, BADGES: BADGES, levelOf: levelOf, info: function (n) { return info(load(n)); }, state: load, ingest: ingest, cardBlock: cardBlock, openTrophy: openTrophy, result: result, _reset: function (n) { try { localStorage.removeItem(key(n)); } catch (_) {} } };
})();
