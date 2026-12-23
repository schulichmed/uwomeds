/*
 * The uwomeds.com bar on MedFriend pages (scripts/prepare-medfriend.mjs): the same behaviour as
 * the site header (src/scripts/global.ts). The Menu button opens the list on narrow screens,
 * only one dropdown is open at a time, and a click outside or Escape closes it.
 */
(function () {
  var bar = document.querySelector('.uwomeds-bar');
  if (!bar) return;
  bar.classList.add('js');

  var toggle = bar.querySelector('.uwomeds-bar-toggle');
  var nav = bar.querySelector('.uwomeds-bar-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('open', !open);
    });
  }

  var dropdowns = Array.prototype.slice.call(bar.querySelectorAll('details'));
  dropdowns.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) dropdowns.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });
  document.addEventListener('click', function (ev) {
    if (!(ev.target instanceof Node) || !bar.contains(ev.target)) dropdowns.forEach(function (d) { d.open = false; });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    var open = dropdowns.filter(function (d) { return d.open; })[0];
    if (open) {
      open.open = false;
      var s = open.querySelector('summary');
      if (s) s.focus();
    }
  });
})();
