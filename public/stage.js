/* VOCCO Lab presentation stage.
 *
 * Instruction slides and teacher-led modelling are drawn inside a fixed-size logical canvas (STAGE_W x STAGE_H CSS px).
 * The teacher's mirror, the simulated phones and every real phone render the SAME markup at the SAME logical size and only scale it
 * (uniformly, centred, letterboxed). Because layout never changes between screens, a point on the canvas is the same point of content
 * everywhere, so the shared pointer can be sent as normalised canvas coordinates (0..1).
 *
 * Scrolling: the lesson content scrolls inside the canvas (.pscroll). A pointer over that area also carries its position in the scroller's
 * content (cy, logical px) so each screen can compensate for its own scroll offset. Outside the scroller (header / footer) only x,y are used.
 */
(function () {
  'use strict';
  var W = 360, H = 720;

  function fit() {
    var list = document.querySelectorAll('.ccfit');
    for (var i = 0; i < list.length; i++) {
      var c = list[i], st = c.firstElementChild;
      if (!st || !st.hasAttribute('data-ccstage')) continue;
      var cw = c.clientWidth, ch = c.clientHeight;
      if (cw < 2 || ch < 2) continue;
      var s = Math.min(cw / W, ch / H), ox = (cw - W * s) / 2, oy = (ch - H * s) / 2;
      var t = 'translate(' + ox.toFixed(2) + 'px,' + oy.toFixed(2) + 'px) scale(' + s.toFixed(5) + ')';
      if (st.style.transform !== t) st.style.transform = t;
    }
  }

  /* Pointer (client px) -> normalised canvas coordinates. Returns null when the pointer is outside the canvas (letterbox area). */
  function norm(host, cx, cy) {
    var st = host && host.querySelector('[data-ccstage]'); if (!st) return null;
    var r = st.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null;
    var x = (cx - r.left) / r.width, y = (cy - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    var s = r.width / W, sc = st.querySelector('.pscroll'), ins = 0, ccy = 0;
    if (sc) {
      var q = sc.getBoundingClientRect();
      if (cy >= q.top && cy <= q.bottom && cx >= q.left && cx <= q.right) { ins = 1; ccy = (cy - q.top) / s + sc.scrollTop; }
    }
    return { x: x, y: y, ins: ins, cy: ccy };
  }

  /* Pointer state -> position inside this stage in logical px, or null when it should be hidden (e.g. scrolled out of view). */
  function place(st, P) {
    if (!st || !P || !isFinite(P.x) || !isFinite(P.y)) return null;
    var lx = P.x * W, ly = P.y * H;
    if (P.ins) {
      var sc = st.querySelector('.pscroll'), r = st.getBoundingClientRect();
      if (sc && r.width > 2) {
        var s = r.width / W, q = sc.getBoundingClientRect(), top = (q.top - r.top) / s, h = q.height / s;
        ly = top + (+P.cy || 0) - sc.scrollTop;
        if (ly < top - 2 || ly > top + h + 2) return null;
      }
    }
    return { x: lx, y: ly };
  }

  /* Draw the pointer inside every stage on the teacher page (mirror, simulated phones, read-only views). */
  function drawInline() {
    var S0 = window.S, P = S0 && S0.ptr, on = !!(P && P.vis && S0.showPtr && (S0.stage === 'model' || S0.stage === 'inst'));
    var els = document.querySelectorAll('.ph[data-mode="mirror"] .tptr,#phones .ph[data-mode="real"] .tptr,.ph.pv .tptr,.ph[data-mode="tdemo"] .tptr');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], st = el.closest('[data-ccstage]'), pos = on && st ? place(st, P) : null;
      if (!pos) { el.classList.remove('show'); continue; }
      el.style.left = pos.x + 'px'; el.style.top = pos.y + 'px'; el.classList.add('show');
      if (el.dataset.ck !== String(P.click)) { el.dataset.ck = P.click; if (P.click) { el.classList.remove('clk'); void el.offsetWidth; el.classList.add('clk'); } }
    }
  }

  var pend = false;
  function soon() { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; fit(); }); }
  var mo = new MutationObserver(function () { fit(); });
  function boot() {
    fit(); mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', fit); window.addEventListener('orientationchange', function () { fit(); setTimeout(fit, 250); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
    if (window.ResizeObserver) { var ro = new ResizeObserver(soon); ro.observe(document.documentElement); }
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);

  window.CCStage = { W: W, H: H, fit: fit, norm: norm, place: place, drawInline: drawInline };
})();
/* the prototype redraws its own pointer through updPtr(); route that to the stage-aware version */
(function () { if (typeof window.updPtr === 'function') window.updPtr = function () { try { CCStage.drawInline(); } catch (_) {} }; })();
