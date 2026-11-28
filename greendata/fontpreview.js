/* Temporary: preview title fonts with ?font=b|c|d|e (to be removed once one is chosen) */
(function () {
  var k = (new URLSearchParams(location.search).get('font') || '').toLowerCase();
  var O = {
    b: ['family=Geist:wght@400;500;600', '"Geist", sans-serif', 500, '-.03em'],
    c: ['family=Instrument+Serif:ital@0;1', '"Instrument Serif", serif', 400, '-.01em'],
    d: ['family=Newsreader:opsz,wght@6..72,500;6..72,600', '"Newsreader", serif', 500, '-.015em'],
    e: ['family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700', '"Bricolage Grotesque", sans-serif', 600, '-.03em']
  }[k];
  if (!O) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + O[0] + '&display=swap'; document.head.appendChild(l);
  var S = 'h1, h2, h3, .page-h1, .block-h, .xp h3, .foot-name b, .env-place b, .env-h3, .gw-box h2, .env-step, .pc-head b, .em-head h3, .comp-name, .comp-dh, .nm b, .dm-title, .closing-h, .rs-card h3, .pc-big, .kpi .v, .fig b, .k-num, .wm, .foot-giant text';
  var st = document.createElement('style');
  st.textContent = S + '{font-family:' + O[1] + '!important;font-weight:' + O[2] + '!important;letter-spacing:' + O[3] + '!important}';
  document.head.appendChild(st);
  // keep the choice while moving between pages
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
    try { var u = new URL(a.href, location.href); if (u.origin === location.origin && !u.searchParams.has('font')) { u.searchParams.set('font', k); a.href = u.toString(); } } catch (x) {}
  }, true);
})();
