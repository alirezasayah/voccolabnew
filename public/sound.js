/* VOCCO Lab sound library: tiny synthesized tones (Web Audio, no audio files). Student phones only; off with one switch (player card), remembered per phone. Starts only after a touch (browser autoplay rule). */
(function () {
  var ctx = null, muted = false;
  try { muted = localStorage.getItem('cc_mute') === '1'; } catch (_) {}
  function ac() { if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (_) { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  function tone(c, f, t0, d, vol, type) { var o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + 0.02); }
  var SEQ = { join: [[523, 0, .14], [784, .12, .22]], coin: [[988, 0, .08], [1319, .07, .22]], correct: [[659, 0, .1], [880, .09, .18]], wrong: [[220, 0, .22]], start: [[392, 0, .1], [523, .1, .1], [784, .2, .25]], win: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .35]], tick: [[880, 0, .05]] };
  window.CCSound = {
    muted: function () { return muted; },
    mute: function (m) { muted = !!m; try { localStorage.setItem('cc_mute', muted ? '1' : '0'); } catch (_) {} },
    play: function (n) { if (muted || !SEQ[n]) return; var c = ac(); if (!c) return; var t = c.currentTime; SEQ[n].forEach(function (s) { tone(c, s[0], t + s[1], s[2], .12, n === 'wrong' ? 'triangle' : 'sine'); }); }
  };
})();
