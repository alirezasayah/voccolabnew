/* Image safety net: if a picture genuinely cannot load, show a quiet note instead of a broken-image icon. Never replaces a working image. */
(function () {
  document.addEventListener('error', function (e) {
    var t = e.target; if (!t || t.tagName !== 'IMG' || t.dataset.ccfail) return;
    if (!/(^|\s)(cim|avimg)(\s|$)/.test(t.className) && !t.closest('.clm,.dcard,.isl,.mbc')) return;
    t.dataset.ccfail = '1';
    if (/avimg/.test(t.className)) { t.remove(); return; }
    var n = document.createElement('div'); n.className = 'imgx'; n.setAttribute('role', 'img'); n.setAttribute('aria-label', 'Picture could not load'); n.textContent = 'Picture could not load';
    t.replaceWith(n);
  }, true);
})();
