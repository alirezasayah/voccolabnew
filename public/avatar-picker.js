/* VOCCO Lab mobile avatar picker (phone side). One large avatar at a time, swipe carousel, upload own photo, skippable.
   API: CCAvatarPicker.open({ current, onDone(result|null) })   result = { id:'a07' } or { photo:'data:image/jpeg;base64,...' } ; null = skipped.
   No age groups, ages or gender labels appear anywhere in this screen. */
(function () {
  'use strict';
  var N = 18;
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function photoFromFile(file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type)) return no(new Error('Please choose a photo (JPG or PNG).'));
      if (file.size > 12 * 1024 * 1024) return no(new Error('That photo is too large. Choose one under 12 MB.'));
      var fr = new FileReader();
      fr.onerror = function () { no(new Error('Could not read that photo.')); };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () { no(new Error('Could not open that photo.')); };
        im.onload = function () {
          var s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 96;
          var x = c.getContext('2d'); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 96, 96);
          var q = 0.72, d = c.toDataURL('image/jpeg', q); while (d.length > 30000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
          ok(d);
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function open(o) {
    o = o || {}; var old = document.getElementById('ccAv'); if (old) old.remove();
    var photo = o.current && o.current.photo ? o.current.photo : null;
    var root = el('div'); root.id = 'ccAv'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Choose your avatar');
    root.appendChild(el('img', 'lg')).src = 'brand/vocco-lab-logo.png';
    root.appendChild(el('div', 'stp', '<i class="d">✓</i><b class="d"></b><i class="d">✓</i><b class="d"></b><i class="c"></i><b></b><i></i><b></b><i></i>'));
    root.appendChild(el('h1', '', 'Choose your <span>avatar</span>'));
    root.appendChild(el('div', 'sb', 'Pick an avatar you like, or upload your own.'));
    var wrap = el('div', 'wrap'), cr = el('div', 'cr'), prev = el('button', 'nv l', '‹'), next = el('button', 'nv r', '›');
    prev.setAttribute('aria-label', 'Previous avatar'); next.setAttribute('aria-label', 'Next avatar'); prev.type = next.type = 'button';
    var slides = [], dots = el('div', 'dots'), total = 0;
    function addSlide(src, label, key) {
      var b = el('button', 'sl'); b.type = 'button'; b.setAttribute('aria-label', label); b.dataset.k = key;
      var im = el('img'); im.src = src; im.alt = ''; im.draggable = false; b.appendChild(im); cr.appendChild(b); slides.push(b); dots.appendChild(el('i'));
      b.onclick = function () { go(slides.indexOf(b), true); }; return b;
    }
    function buildSlides() {
      cr.innerHTML = ''; dots.innerHTML = ''; slides = [];
      if (photo) addSlide(photo, 'Your photo', 'photo');
      for (var i = 1; i <= N; i++) { var id = 'a' + (i < 10 ? '0' : '') + i; addSlide('avatars/' + id + '.png', 'Avatar ' + i + ' of ' + N, id); }
      total = slides.length;
    }
    var cur = 0, ignore = false;
    function mark(i) {
      cur = i; slides.forEach(function (s, j) { s.classList.toggle('on', j === i); s.setAttribute('aria-current', j === i ? 'true' : 'false'); });
      Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle('on', j === i); });
      prev.disabled = i <= 0; next.disabled = i >= total - 1;
    }
    var lockUntil = 0, settleT = 0;
    function go(i, smooth) {
      i = Math.max(0, Math.min(total - 1, i)); mark(i); var s = slides[i]; var left = s.offsetLeft - (cr.clientWidth - s.offsetWidth) / 2;
      if (smooth) { lockUntil = Date.now() + 450; clearTimeout(settleT); settleT = setTimeout(settle, 480); }   // ignore scroll events caused by our own animation
      cr.scrollTo({ left: left, behavior: smooth ? 'smooth' : 'auto' });
    }
    function nearest() { var mid = cr.scrollLeft + cr.clientWidth / 2, best = 0, bd = 1e9; slides.forEach(function (s, j) { var d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = j; } }); return best; }
    function settle() { if (Date.now() < lockUntil) { clearTimeout(settleT); settleT = setTimeout(settle, lockUntil - Date.now() + 30); return; } var b = nearest(); if (b !== cur) mark(b); }
    var raf = 0;
    cr.addEventListener('scroll', function () {
      clearTimeout(settleT); settleT = setTimeout(settle, 140);   // when scrolling stops, mark whichever avatar is centred
      if (raf || Date.now() < lockUntil) return; raf = requestAnimationFrame(function () {
        raf = 0; if (Date.now() < lockUntil) return; var mid = cr.scrollLeft + cr.clientWidth / 2, best = 0, bd = 1e9;
        slides.forEach(function (s, j) { var d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = j; } });
        if (best !== cur) mark(best);
      });
    }, { passive: true });
    prev.onclick = function () { go(cur - 1, true); }; next.onclick = function () { go(cur + 1, true); };
    wrap.appendChild(prev); wrap.appendChild(cr); wrap.appendChild(next); root.appendChild(wrap); root.appendChild(dots);
    var err = el('div', 'er'); err.setAttribute('role', 'status'); root.appendChild(err);
    var file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.hidden = true; root.appendChild(file);
    var up = el('button', 'bt up', '<span aria-hidden="true">⬆</span> Upload your photo'); up.type = 'button'; up.onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files && file.files[0]; if (!f) return; err.textContent = '';
      photoFromFile(f).then(function (d) { photo = d; buildSlides(); go(0, false); }).catch(function (e) { err.textContent = e.message; });
      file.value = '';
    };
    var cont = el('button', 'bt go', 'Continue <span aria-hidden="true">→</span>'); cont.type = 'button';
    var later = el('button', 'lt', 'I’ll do this later'); later.type = 'button';
    function done(res) { document.removeEventListener('keydown', key); root.remove(); if (o.onDone) o.onDone(res); }
    cont.onclick = function () { var k = slides[cur].dataset.k; done(k === 'photo' ? { photo: photo } : { id: k }); };
    later.onclick = function () { done(null); };
    function key(e) { if (e.key === 'ArrowRight') go(cur + 1, true); else if (e.key === 'ArrowLeft') go(cur - 1, true); }
    document.addEventListener('keydown', key);
    root.appendChild(up); root.appendChild(cont); root.appendChild(later);
    document.body.appendChild(root); buildSlides();
    var start = 0; if (o.current && o.current.id) { var j = o.current.id.replace('a', '') | 0; start = (photo ? 1 : 0) + Math.max(0, j - 1); } else if (photo) start = 0;
    go(start, false); requestAnimationFrame(function () { go(start, false); });
  }
  window.CCAvatarPicker = { open: open, count: N };
})();
