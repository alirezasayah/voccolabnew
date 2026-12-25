/* VOCCO Lab - Lab Control information architecture (teacher side).
 *
 *  Class view   : (1) Question preview, (2) live statistics for that question directly below it, then the learner avatars.
 *  Right sidebar: quick-access controls that are always visible while a lesson runs: question controls (close / reveal / next), sound,
 *                 timer, skip, end session, positive and corrective feedback, class actions. Nothing here needs another tab.
 *  Progress tab : scores table (rank, learner, this question, correct, coins, session total).
 *  Activity tools tab: only for formats that have format-specific live controls (interview turns, roleplay, info gap, survey, board). Quizzes have none, so the tab is not shown.
 * Scoring, engine state and actions are the prototype's own (ACT.closeQ / reveal / nextQ / plAskEnd / plFb ...); this file only re-arranges the UI.
 */
(function () {
  'use strict';
  if (typeof window.ccRun !== 'function' || typeof window.plControls !== 'function') return;

  const isQuiz = a => a.fam === 'ac', isLive = a => isQuiz(a) && a.set.mode !== 'free';
  const sbc = () => PLD.sbc || (PLD.sbc = { cls: true });                       // collapsed sections; class actions start collapsed
  const sec = (k, title, body) => { const c = !!sbc()[k]; return `<div class="sec sbs" data-sb="${k}"><button class="sbh" data-a="sbTog" data-v="${k}" aria-expanded="${!c}"><span>${title}</span><i>${c ? '▸' : '▾'}</i></button>${c ? '' : '<div class="sbb">' + body + '</div>'}</div>`; };
  const btn = (key, label, cls, dis, act, extra) => `<button class="${cls || ''}" data-lc="${key}" ${act && !dis ? 'data-a="' + act + '"' : ''} ${dis ? 'disabled' : ''} ${extra || ''}>${label}</button>`;

  /* ---------- Class view ---------- */
  function qPreview() {
    const a = S.act, q = a.c.qs[S.qi], st = S.qState;
    const opts = (q.type === 'mc' || q.type === 'ms') ? q.opts.map(o => ({ t: o.t, ok: q.correct.includes(o.id) })) : q.type === 'tf' ? [{ t: 'True', ok: !!q.tf }, { t: 'False', ok: !q.tf }] : [];
    const badge = st === 'open' && S.qDl ? `<span class="timer" data-timer="${S.qDl}">${fmt(S.qDl - now())}</span>` : `<span class="badge ${st === 'open' ? 'n' : ''}" data-lc="qstate">${st === 'open' ? 'Open' : st === 'closed' ? 'Submissions locked' : 'Answer revealed'}</span>`;
    return `<div class="card qcard" data-lc="qpreview"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Question preview</h2>${badge}</div>
      <div class="mu" style="margin-top:6px">Question ${S.qi + 1} / ${a.c.qs.length} · ${TY[q.type]} · ${a.set.mode === 'first3' ? 'first 3: ' + a.set.rew.join(' / ') : q.pts} coins</div>
      <div class="qtx" data-lc="qtext">${esc(q.text)}</div>
      ${opts.length ? opts.map((o, i) => `<div class="opt pv ${o.ok ? 'ok' : ''}"><b>${'ABCDEFGH'[i]}</b><span class="grow">${esc(o.t)}</span>${o.ok ? '<span>✓</span>' : ''}</div>`).join('') : ''}
      <div class="opt keyr" data-lc="qkey">✓ Correct answer: <b>${esc(keyTx(q))}</b></div></div>`;
  }
  function qLive() {
    const a = S.act, q = a.c.qs[S.qi], sb = S.subs[q.id] || {}, vals = Object.values(sb), tot = vals.length, N = S.parts.length;
    let labels = []; if (q.type === 'mc' || q.type === 'ms') labels = q.opts.map(o => o.t); else if (q.type === 'tf') labels = ['True', 'False'];
    const cnt = {}; vals.forEach(s => { const t = ansTx(q, s.ans); (q.type === 'ms' ? String(t).split(/,\s*/) : [t]).forEach(x => cnt[x] = (cnt[x] || 0) + 1); });
    const keyset = (q.type === 'mc' || q.type === 'ms') ? q.correct.map(i => optTx(q, i)) : [keyTx(q)];
    const waiting = S.parts.filter(p => !sb[p.id]).map(p => esc(p.name));
    return `<div class="card qcard" data-lc="qlive"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Live responses</h2><b data-lc="answered">${tot} of ${N} answered</b></div>
      <div class="pbar" style="margin:8px 0"><i style="width:${N ? Math.round(tot * 100 / N) : 0}%"></i></div>
      ${labels.length ? labels.map((o, i) => { const c = cnt[o] || 0, pc = tot ? Math.round(c * 100 / tot) : 0; return `<div class="opt ${keyset.includes(o) ? 'ok' : ''}" data-lc="stat"><span class="bar" style="width:${pc}%"></span><b>${'ABCDEFGH'[i]}</b><span class="grow">${esc(o)}</span><span>${c} learner${c === 1 ? '' : 's'} (${pc}%)</span></div>`; }).join('') : '<div class="mu">Open answers are reviewed under Answers.</div>'}
      ${waiting.length && waiting.length <= 8 ? `<div class="mu" style="margin-top:6px">Waiting for: ${waiting.join(', ')}</div>` : ''}</div>`;
  }
  function otherSummary() {
    const a = S.act, done = S.parts.filter(p => isDone(p.id)).length;
    return `<div class="card qcard" data-lc="qpreview"><h2>Activity preview</h2><div class="qtx">${esc(a.title)}</div><div class="mu">${esc(sysOf(a))} · ${esc(isQuiz(a) ? 'Free mode' : fmtLabel(a))}</div><div class="mu" style="margin-top:6px">${done} of ${S.parts.length} learners complete.</div></div>`;
  }
  function otherLive() {
    const a = S.act;
    if (isQuiz(a)) { const qs = a.c.qs; return `<div class="card qcard" data-lc="qlive"><h2>Live progress</h2><table><tr><th>Learner</th><th>Progress</th></tr>${S.parts.map(p => `<tr><td>${esc(p.name)}</td><td>${Math.min(S.prog[p.id].qi + 1, qs.length)}/${qs.length}${S.prog[p.id].qi >= qs.length ? ' · done' : ''}</td></tr>`).join('')}</table></div>`; }
    if (S.groups && S.groups.length) return `<div class="card qcard" data-lc="qlive"><h2>Live status · pairs / groups</h2><table><tr><th>Group</th><th>Members</th><th>Progress</th></tr>${S.groups.map((g, i) => `<tr><td>${i + 1}</td><td>${g.mem.map(m => esc(plNm(m))).join(' & ')}</td><td>${esc(g.mem.map(m => progTx(m)).filter((x, j, ar) => ar.indexOf(x) === j).join(' / '))}</td></tr>`).join('')}</table></div>`;
    return `<div class="card qcard" data-lc="qlive"><h2>Live status</h2><table><tr><th>Learner</th><th>Status</th><th>Progress</th></tr>${S.parts.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(statusTx(p.id))}</td><td>${esc(progTx(p.id))}</td></tr>`).join('')}</table></div>`;
  }
  function classView() { const a = S.act; return `<div class="cvs">${isLive(a) ? qPreview() + qLive() : otherSummary() + otherLive()}</div>${plLearnersCard()}`; }

  /* ---------- Progress tab ---------- */
  window.plProg = function () {
    const b = plProgressBits(), a = S.act, ac = isQuiz(a), cls = isLive(a);
    let out = `<div class="card"><h2>Activity progress</h2>${cls ? `<div class="mu">Question ${S.qi + 1} of ${a.c.qs.length}</div>` : ''}<div class="pbar"><i style="width:${b.pc}%"></i></div><div class="mu">${b.pc}% of learners have submitted or completed</div>
      <div class="tiles"><div><b>${b.n}</b>Learners</div><div><b>${b.done}</b>Submitted</div><div><b>${b.active}</b>Active</div><div><b>${b.wait}</b>Waiting</div></div></div>`;
    if (ac && !(a.mode === 'class' && pm0(a).scoring === false)) {
      const qs = a.c.qs, rk = ranks(), free = !cls;
      let sum = '';
      if (cls) { const q = qs[S.qi], sb = S.subs[q.id] || {}, v = Object.values(sb); sum = `<div class="mu" data-lc="qsum" style="margin-bottom:6px">Question ${S.qi + 1}: ${v.length} of ${S.parts.length} answered · ${v.filter(x => x.ok).length} correct</div>`; }
      const rows = rk.l.map(([id, s]) => {
        const p = S.parts.find(x => x.id === id);
        const stt = free ? `Question ${Math.min(S.prog[id].qi + 1, qs.length)}/${qs.length}${S.prog[id].qi >= qs.length ? ' · done' : ''}` : (() => { const u = (S.subs[qs[S.qi].id] || {})[id]; return u ? 'Answered' + (u.ok ? ' ✓' : ' ✗') + (u.ok && u.method && u.method !== 'exact' ? ' · ' + METHOD_TX[u.method] : '') : '—'; })();
        return `<tr data-learner="${esc(p.name)}"><td>${rk.r[id]}</td><td><b>${esc(p.name)}</b></td><td>${stt}</td><td>${acCorrect(id)} correct</td><td><b>${s}</b></td><td>${plTotal(id)}</td></tr>`;
      }).join('');
      out += `<div class="card" data-lc="scores"><h2>Scores</h2>${sum}<table><tr><th>#</th><th>Learner</th><th>${free ? 'Progress' : 'This question'}</th><th>Correct</th><th>Coins</th><th>Session total</th></tr>${rows}</table></div>`;
    } else if (!ac) {
      out += `<div class="card" data-lc="scores"><h2>Scores</h2><table><tr><th>Learner</th><th>Status</th><th>Progress</th><th>Coins</th></tr>${S.parts.map(p => `<tr data-learner="${esc(p.name)}"><td>${esc(p.name)}</td><td>${plStatus(p)[0]}</td><td>${esc(S.stage === 'active' ? progTx(p.id) : '')}</td><td>${plTotal(p.id)}</td></tr>`).join('')}</table></div>`;
    }
    return out;
  };

  /* ---------- Sidebar ---------- */
  function sbLesson() {
    const a = S.act, live = S.phase === 'live', act = live && S.stage === 'active', st = S.qState;
    let h = '';
    if (isLive(a)) {
      const last = S.qi + 1 >= a.c.qs.length;
      h += `<div class="sbq">${btn('close', '🔒 Close submissions', 'sm', !(act && st === 'open'), 'closeQ')}${btn('reveal', st === 'revealed' ? '✓ Answer revealed' : '👁 Reveal answer', 'sm pri', !(act && st === 'closed'), 'reveal')}${btn('next', last ? 'Finish activity' : 'Next question →', 'sm pri', !(act && st !== 'open'), 'nextQ')}${act && st === 'closed' ? btn('reopen', '🔓 Reopen submissions', 'sm', false, 'plReopen') : ''}</div>`;
      if (act && st === 'open') h += '<div class="mu" style="margin-top:6px">Close submissions, then reveal the answer.</div>';
    } else if (live && !isQuiz(a)) h += `<div class="mu">Format-specific controls (${esc(fmtLabel(a))}) are in the <b>Activity tools</b> tab.</div><button class="sm" data-lc="tools" data-a="plTab" data-v="set" style="margin-top:6px">Open Activity tools</button>`;
    else if (live && isQuiz(a)) h += '<div class="mu">Learners work at their own pace. Follow them in Progress.</div>';
    if (!act && live) h += '<div class="mu" style="margin-top:6px">Question controls unlock when the activity starts.</div>';
    return sec('q', isLive(a) ? 'Live question' : 'Live activity', h);
  }
  function sbSession() {
    const a = S.act, live = S.phase === 'live', ac = isLive(a), tm = S.endsAt || S.qDl, dur = ac && a.set.timer ? (+a.set.timer) * 1000 : 0, pct = tm && dur ? Math.max(0, Math.min(100, Math.round((tm - now()) * 100 / dur))) : 0;
    let h = `<div class="sbq">${btn('sound', 'Sound: ' + (S.soundOn ? 'On' : 'Off'), 'sm', false, 'soundTog')}${btn('sndset', 'Sound settings', 'sm', false, 'sndOpen')}${live && S.stage === 'active' ? btn('pause', S.paused ? '▶ Resume' : '⏸ Pause', 'sm', false, 'plPause') : ''}${live ? btn('skip', '⏭ Skip activity', 'sm', false, 'plAsk', 'data-k="skip" data-i="' + plIdx() + '"') : ''}</div>`;
    h += `<div class="mu" style="margin-top:8px">⏱ Timer</div>${tm && live ? `<div class="bigt" data-timer="${tm}">${fmt(tm - now())}</div>${dur ? `<div class="pbar"><i style="width:${pct}%"></i></div>` : ''}<div class="g3"><button class="sm" data-a="plTime" data-d="60">+1 min</button><button class="sm" data-a="plTime" data-d="-60">−1 min</button>${dur && S.qDl ? '<button class="sm" data-a="plTReset">↺ Reset</button>' : '<span></span>'}</div>` : '<div class="mu">No countdown running.</div>'}`;
    h += `<div style="margin-top:10px">${btn('end', 'End session', 'sm danger', false, 'plAskEnd')}</div>${PLD.ask && PLD.ask.k === 'end' ? plAskBox() : ''}`;
    return sec('s', 'Session', h);
  }
  function sbFeedback(p) {
    const to = p ? p.id : 'all', who = p ? esc(p.name) : 'the whole class';
    const head = `<div class="sbto" data-lc="fbto">Sending to <b>${who}</b>${p ? ' <button class="sm ghost" data-a="plBackPanel">✕ whole class</button>' : ''}</div>`;
    const g = (arr, kind, c) => `<div class="g2">${arr.map(t => `<button class="sm ${c}" data-lc="fb" data-a="plFb" data-to="${to}" data-kind="${kind}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
    return head + sec('pos', 'Positive feedback', g(PRAISE, 'praise', 'qpraise')) + sec('neg', 'Corrective feedback', g(FIXES, 'fix', 'qfix'))
      + sec('cus', 'Custom message', `<div class="row"><input data-pl="fb" value="${esc(PLD.fb)}" placeholder="Write to ${p ? esc(p.name) : 'the class'}" class="grow"><button class="sm" data-a="plFb" data-to="${to}" data-kind="msg">Send</button></div><div class="mu" style="margin-top:6px">Feedback never changes coins. Use + / − on a learner’s avatar.</div>`);
  }
  function sbClass() {
    return sec('cls', 'Class actions', `<div class="g3"><button class="sm" data-a="plPop" data-v="msg">💬 Announce</button><button class="sm" data-a="plTab" data-v="class">👥 Pairs</button><button class="sm" data-a="plRandom">🎲 Random</button></div>${PLD.rand ? `<div class="mu" style="margin-top:6px">Picked: <b>${esc(PLD.rand)}</b></div>` : ''}${PLD.pop === 'msg' ? plCompose() : ''}<div class="mu" style="margin-top:6px">Click a learner’s avatar to send feedback to just them.</div>`);
  }
  window.plControls = function () {
    const p = PLD.sel && S.parts.find(x => x.id === PLD.sel); if (PLD.sel && !p) PLD.sel = null;
    if (p && PLD.rmode === 'msg') return plMsgPanel(p);
    if (p && PLD.rmode === 'view') return plViewPanel(p);
    const who = p ? plWho(p).replace('← Class panel', '✕ Whole class') : '';
    const hasNext = PL.items.some(x => x.status === 'pending');
    const nxt = `<div class="sec"><button class="nexta" data-lc="nextact" data-a="${S.phase === 'done' ? (hasNext ? 'plNext' : 'plAskEnd') : 'plAsk'}" data-k="skip" data-i="${plIdx()}">${S.phase === 'done' ? (hasNext ? '→ Next activity' : 'Finish session') : hasNext ? '→ Next activity' : 'Finish activity'}</button></div>`;
    return who + sbLesson() + sbSession() + sbFeedback(p) + sbClass() + nxt;
  };
  Object.assign(ACT, { sbTog(ds) { const c = sbc(); c[ds.v] = !c[ds.v]; } });

  /* ---------- ccRun with the new structure (same shell, header and left column as the prototype; only tabs and the main area change) ---------- */
  /* the sidebar's End session (with confirmation) replaces the unconfirmed copies inside format panels */
  const noEnd = h => h.replace(/<button[^>]*data-a="endNow"[^>]*>[^<]*<\/button>/g, '');
  window.ccRun = function () {
    const it = plItem(), a = S.act, done = S.phase === 'done', live = S.phase === 'live', hasNext = PL.items.some(x => x.status === 'pending'), pres = live && S.stage !== 'active';
    const isB = a.fmt === 'board', hasTools = !isQuiz(a);
    if (PLD.tab === 'set' && !hasTools) PLD.tab = 'class';
    const tabs = (isB ? [['board', '▦ Board']] : []).concat([['class', '👥 Class view'], ['subs', '☰ Answers'], ['prog', '▥ Progress']], hasTools ? [['set', '⚙ Activity tools']] : []);
    let main = '';
    if (done) main = `<div class="card"><h2>Activity finished: ${esc(it.act.title)}</h2><div class="row">${hasNext ? '<button class="pri" data-a="plNext">Next activity →</button>' : '<button class="pri" data-a="plAskEnd">Finish and open summary</button>'}</div></div>` + doneHTML();
    else if (pres) main = stageBar() + (S.stage === 'inst' ? liveInst() : liveModel());
    else if (PLD.tab === 'board' && isB) main = noEnd(liveBoard()); else if (PLD.tab === 'subs') main = plSubs(); else if (PLD.tab === 'prog') main = plProg();
    else if (PLD.tab === 'set') main = noEnd(liveEX());
    else main = classView();
    return `<div class="ccd"><div class="ccbar"><b>Class Contest</b><span class="mu">Lab Control · Live class</span><span class="badge live">● ${PL.paused ? 'PAUSED' : 'LIVE'}</span><span class="grow"></span><button class="sm" data-a="plTab" data-v="feed">Events</button></div>
 ${PL.dev ? '<div class="simb">DEVELOPER SIMULATOR · simulated phones are shown on the right for testing only</div>' : ''}
 <div class="ccg3"><div class="side">${plSide()}</div><div class="mainc">${plActHead()}${pres || done ? '' : `<div class="stg">${tabs.map(([k, l]) => `<button class="${PLD.tab === k ? 'on' : ''}" data-a="plTab" data-v="${k}">${l}</button>`).join('')}</div>`}${PLD.tab === 'feed' && !pres && !done ? plFeed() : main}</div><div class="side cmdp" data-lc="sidebar">${plControls()}</div></div><div class="devl"><button class="lnk" data-a="plDev">${PL.dev ? 'Hide' : 'Open'} developer testing tools</button></div></div>`;
  };
})();
