/* Teacher sound controls. Two clearly separate sections:
   - This computer: the teacher's own sound (timer warnings). Never reaches learner phones.
   - Learner phones: a classroom-wide setting the teacher chooses. It is sent to phones and can only switch sounds off or lower the ceiling;
     it never overwrites a learner's own sound settings. */
(function () {
  if (!window.CCSound || typeof ACT === 'undefined' || CCSound.phone) return;
  /* the prototype's timer-warning beeps now go through the 'timer' category of THIS computer's settings */
  window.beep = function (f, d) { try { CCSound.beep('timer', f, d); } catch (_) {} };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function close() { var o = document.getElementById('ccSndDlg'); if (o) o.remove(); }
  ACT.sndOpen = function () {
    close();
    var d = el('div', 'ccx'); d.id = 'ccSndDlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Sound settings');
    d.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(23,19,33,.72);display:flex;align-items:center;justify-content:center;padding:16px';
    var c = el('div', 'cd'); c.style.cssText = 'width:min(560px,100%);max-height:88vh;overflow:auto;background:#241A3C;border:1px solid #4A3578;border-radius:20px;padding:20px;color:#F8F7FC;font-family:Inter,Vazirmatn,sans-serif';
    c.appendChild(el('h2', null, 'Sound settings')).style.cssText = 'margin:0 0 12px;font-size:20px';
    /* 1. this computer */
    var s1 = el('section'); s1.setAttribute('data-cc', 'snd-this'); s1.appendChild(el('h3', null, 'This computer')).style.cssText = 'margin:0 0 4px;font-size:16px';
    var n1 = el('p', null, 'Only you hear these. Changing them never changes a learner\u2019s phone.'); n1.style.cssText = 'margin:0 0 8px;font-size:13px;color:#B99AFF'; s1.appendChild(n1);
    s1.appendChild(CCSound.panel({ only: ['timer'] }));
    var n1b = el('p', null, 'Timer warnings are switched on or off for each activity with the \u201cSound\u201d button in the live sidebar. This computer only plays timer warnings.'); n1b.style.cssText = 'margin:8px 0 0;font-size:12px;color:#B99AFF'; s1.appendChild(n1b);
    c.appendChild(s1);
    /* 2. learner phones */
    var s2 = el('section'); s2.setAttribute('data-cc', 'snd-class'); s2.style.cssText = 'margin-top:18px;border-top:1px solid #4A3578;padding-top:14px';
    s2.appendChild(el('h3', null, 'Learner phones (whole class)')).style.cssText = 'margin:0 0 4px;font-size:16px';
    var n2 = el('p', null, 'This applies to every learner phone. It can switch sounds off or set a volume limit. Learners keep their own settings and can still turn sounds down or off for themselves.'); n2.style.cssText = 'margin:0 0 8px;font-size:13px;color:#B99AFF'; s2.appendChild(n2);
    var box = el('div', 'sndp'); s2.appendChild(box);
    function tgl(label, get, set, cc) { var b = el('button', 'sndt'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('data-cc', cc); function r() { var v = get(); b.setAttribute('aria-checked', v ? 'true' : 'false'); b.textContent = label + ': ' + (v ? 'on' : 'off'); } b.onclick = function () { set(!get()); r(); refresh(); }; r(); b._r = r; return b; }
    var allOn = tgl('Class sounds on learner phones', function () { return !CCSound.hostClass().off; }, function (v) { CCSound.setHostClass({ off: !v }); }, 'cls-all'); box.appendChild(allOn);
    var cr = el('label', 'sndr'); cr.appendChild(el('span', null, 'Volume limit')); var cs = el('input'); cs.type = 'range'; cs.min = 0; cs.max = 100; cs.step = 5; cs.value = Math.round(CCSound.hostClass().cap * 100); cs.setAttribute('aria-label', 'Learner volume limit'); cs.setAttribute('data-cc', 'cls-cap'); cs.oninput = function () { CCSound.setHostClass({ cap: +cs.value / 100 }); }; cr.appendChild(cs); box.appendChild(cr);
    var cats = [];
    CCSound.CATS.forEach(function (k) { var b = tgl(k.label, function () { return CCSound.hostClass().cats[k.id] !== false; }, function (v) { var o = {}; o[k.id] = v; CCSound.setHostClass({ cats: o }); }, 'cls-cat'); b.setAttribute('data-cat', k.id); box.appendChild(b); cats.push(b); });
    function refresh() { var off = CCSound.hostClass().off; cats.forEach(function (b) { b.style.opacity = off ? '.55' : ''; b._r(); }); }
    refresh();
    var st = el('p', null, 'Changes reach connected phones within a second or two.'); st.style.cssText = 'margin:8px 0 0;font-size:12px;color:#B99AFF'; s2.appendChild(st);
    c.appendChild(s2);
    var x = el('button', 'sm', 'Done'); x.type = 'button'; x.setAttribute('data-cc', 'snd-done'); x.style.cssText = 'margin-top:16px;width:100%;min-height:44px'; x.onclick = close; c.appendChild(x);
    d.appendChild(c); d.addEventListener('click', function (e) { if (e.target === d) close(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
    document.body.appendChild(d);
  };
})();
