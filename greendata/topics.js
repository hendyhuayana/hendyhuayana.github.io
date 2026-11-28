/* Hendy in Green Data · "My topics": side menu, topic text and a live example built from real data.
 * Reuses the six <article class="xp"> already in the page (so translations keep working).
 * Every number in the examples comes from the saved data files or NASA GIBS; nothing is typed by hand.
 */
(function () {
  'use strict';
  var box = document.querySelector('#expertise .expertise');
  if (!box) return;
  var t = window.t || function (s) { var a = arguments; return String(s).replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); };
  var LOC = window.GD_LOCALE || 'es-PE';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(v, d) { return v == null || isNaN(v) ? '–' : Number(v).toLocaleString(LOC, { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function day(iso) { return new Intl.DateTimeFormat(LOC, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso.slice(0, 10) + 'T12:00:00Z')); }
  var memo = {};
  function getJSON(u) { return memo[u] || (memo[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })); }
  var H = Math.floor(Date.now() / 3600e3);

  // NASA GIBS still image of Peru (WMS 1.3.0, EPSG:4326 → bbox is lat,lon)
  function gibsImg(layers, date, fmtImg) {
    return 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326' +
      '&BBOX=-18.6,-81.6,0.2,-68.4&WIDTH=560&HEIGHT=800&FORMAT=' + (fmtImg || 'image/jpeg') + '&LAYERS=' + layers + '&TIME=' + date;
  }
  function daysAgo(n) { return new Date(Date.now() - n * 864e5).toISOString().slice(0, 10); }

  function frame(title, body, src) {
    return '<div class="dm-head"><span class="dm-live"><i></i>' + esc(t('Live example')) + '</span><span class="dm-title">' + esc(title) + '</span></div>' +
      '<div class="dm-body">' + body + '</div><p class="dm-src">' + esc(t('Source:')) + ' ' + src + '</p>';
  }
  function line(vals, W, Hh, color) {
    var ok = vals.filter(function (v) { return v != null; }), lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok);
    if (hi === lo) hi = lo + 1;
    var d = '';
    vals.forEach(function (v, i) { if (v == null) return; d += (d ? 'L' : 'M') + (i / (vals.length - 1) * W).toFixed(1) + ' ' + (Hh - (v - lo) / (hi - lo) * Hh).toFixed(1); });
    return { d: d, lo: lo, hi: hi, y: function (v) { return Hh - (v - lo) / (hi - lo) * Hh; } };
  }

  var DEMOS = {
    // El Niño: weekly Niño 1+2 anomaly since 1981 (NOAA CPC)
    'xp-climate': function () {
      return getJSON('data/enso.json').then(function (d) {
        var rows = d.weekly.rows, v = rows.map(function (r) { return r[1]; }), last = rows[rows.length - 1];
        var max = rows.reduce(function (m, r) { return r[1] > m[1] ? r : m; }, rows[0]);
        var W = 520, Hh = 170, L = line(v, W, Hh);
        var svg = '<svg viewBox="0 0 ' + W + ' ' + (Hh + 20) + '" class="dm-svg" role="img" aria-label="' + esc(t('Niño 1+2 weekly anomaly since 1981')) + '">' +
          '<line x1="0" x2="' + W + '" y1="' + L.y(0).toFixed(1) + '" y2="' + L.y(0).toFixed(1) + '" class="dm-zero"/>' +
          '<path d="' + L.d + '" class="dm-line warm"/>' +
          '<text x="0" y="' + (Hh + 16) + '">' + rows[0][0].slice(0, 4) + '</text><text x="' + W + '" y="' + (Hh + 16) + '" text-anchor="end">' + last[0].slice(0, 4) + '</text></svg>';
        var tbl = '<dl class="dm-mono"><div><dt>' + esc(t('Latest week')) + '</dt><dd>' + day(last[0]) + '</dd></div>' +
          '<div><dt>' + esc(t('Niño 1+2 anomaly')) + '</dt><dd class="hot">' + (last[1] > 0 ? '+' : '') + fmt(last[1], 1) + ' °C</dd></div>' +
          '<div><dt>' + esc(t('Highest since {0}', rows[0][0].slice(0, 4))) + '</dt><dd>+' + fmt(max[1], 1) + ' °C · ' + max[0].slice(0, 4) + '</dd></div></dl>';
        return frame(t('Niño 1+2 weekly anomaly since 1981'), svg + tbl, '<a href="https://www.cpc.ncep.noaa.gov/" target="_blank" rel="noopener">NOAA CPC</a> · OISST v2.1');
      });
    },
    // Geospatial: Peru's departments drawn from the open INEI boundaries
    'xp-geo': function () {
      return getJSON('data/peru_departments.geojson').then(function (g) {
        var x0 = -81.4, x1 = -68.6, y0 = -18.4, y1 = 0.1, W = 300, Hh = W * (y1 - y0) / (x1 - x0);
        function P(c) { return ((c[0] - x0) / (x1 - x0) * W).toFixed(1) + ' ' + ((y1 - c[1]) / (y1 - y0) * Hh).toFixed(1); }
        function ring(r) { return 'M' + r.map(P).join('L') + 'Z'; }
        var paths = g.features.map(function (f) {
          var gm = f.geometry, polys = gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates;
          return '<path d="' + polys.map(function (p) { return p.map(ring).join(''); }).join('') + '"><title>' + esc(f.properties.name) + '</title></path>';
        }).join('');
        var svg = '<div class="dm-geo"><svg viewBox="0 0 ' + W + ' ' + Hh.toFixed(0) + '" class="dm-map" role="img" aria-label="' + esc(t('Departments of Peru')) + '">' + paths + '</svg>' +
          '<dl class="dm-mono"><div><dt>' + esc(t('Departments')) + '</dt><dd>' + g.features.length + '</dd></div><div><dt>' + esc(t('Format')) + '</dt><dd>GeoJSON · WGS84</dd></div>' +
          '<div><dt>' + esc(t('Hover a department')) + '</dt><dd class="dm-hover">–</dd></div></dl></div>';
        return frame(t('Departments of Peru'), svg, 'INEI · <a href="https://github.com/juaneladio/peru-geojson" target="_blank" rel="noopener">peru-geojson</a> (MPL-2.0)');
      });
    },
    // Remote sensing: today's true colour image of Peru (VIIRS)
    'xp-rs': function () {
      var d = daysAgo(1);
      return Promise.resolve(frame(t('Peru from space · {0}', day(d)),
        '<img class="dm-img" src="' + gibsImg('VIIRS_NOAA20_CorrectedReflectance_TrueColor', d) + '" alt="' + esc(t('True colour satellite image of Peru')) + '" loading="lazy" width="560" height="800">',
        '<a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS</a> · VIIRS NOAA-20'));
    },
    // Early warning: active floods and droughts (GDACS)
    'xp-ews': function () {
      var TYPE = { flood: 'Flood', drought: 'Drought', cyclone: 'Tropical cyclone' };
      return getJSON('data/emergencies.json?h=' + H).then(function (d) {
        var ev = d.events || [];
        var rows = ev.length ? ev.map(function (e) {
          return '<li class="lv-' + esc(e.level) + '"><span class="dm-type" style="--t:' + (e.type === 'drought' ? '#e0861b' : '#2d7ff9') + '">' + (e.type === 'drought' ? '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M5.6 18.4l1.7-1.7M16.7 7.3l1.7-1.7"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11L12 4.5 19.5 11M7 9.5V14h10V9.5"/><path d="M2.5 17.5c1.6 0 1.6-1.3 3.2-1.3s1.6 1.3 3.2 1.3 1.6-1.3 3.1-1.3 1.6 1.3 3.2 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3.1 1.3M2.5 21c1.6 0 1.6-1.3 3.2-1.3s1.6 1.3 3.2 1.3 1.6-1.3 3.1-1.3 1.6 1.3 3.2 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3.1 1.3"/></svg>') + '</span><b>' + esc(t(TYPE[e.type] || 'Event')) + ' · ' + esc((e.country || '').split(',').map(function (c) { return t(c.trim()); }).join(', ')) + '</b><code>' + esc(t('Since {0}', day(e.from))) + '</code></li>';
        }).join('') : '<li>' + esc(t('No active events right now')) + '</li>';
        return frame(t('Active floods and droughts · {0}', ev.length), '<ul class="dm-list">' + rows + '</ul><p class="dm-note">' + esc(t('Updated: {0}', day(d.updated))) + '</p>',
          '<a href="https://www.gdacs.org/" target="_blank" rel="noopener">GDACS</a>');
      });
    },
    // Air: fine particles in Lima, last 24 hours (Copernicus CAMS)
    'xp-air': function () {
      return getJSON('data/air.json?h=' + H).then(function (d) {
        var h = d.air[13].hourly, now = new Date().toISOString().slice(0, 13), i = 0;
        h.time.forEach(function (x, k) { if (x.slice(0, 13) <= now) i = k; });
        var s = h.pm2_5.slice(Math.max(0, i - 23), i + 1), vals = s.filter(function (v) { return v != null; });
        var mean = vals.reduce(function (a, b) { return a + b; }, 0) / (vals.length || 1);
        var W = 520, Hh = 150, hi = Math.max(20, Math.max.apply(null, vals) * 1.15);
        function Y(v) { return Hh - v / hi * Hh; }
        var p = ''; s.forEach(function (v, k) { if (v == null) return; p += (p ? 'L' : 'M') + (k / (s.length - 1) * W).toFixed(1) + ' ' + Y(v).toFixed(1); });
        var svg = '<svg viewBox="0 0 ' + W + ' ' + (Hh + 20) + '" class="dm-svg" role="img" aria-label="' + esc(t('PM2.5 in Lima · last 24 hours')) + '">' +
          '<line x1="0" x2="' + W + '" y1="' + Y(15).toFixed(1) + '" y2="' + Y(15).toFixed(1) + '" class="dm-ref"/><text x="' + W + '" y="' + (Y(15) - 5).toFixed(1) + '" text-anchor="end">' + esc(t('WHO 15')) + '</text>' +
          '<path d="' + p + '" class="dm-line"/><text x="0" y="' + (Hh + 16) + '">' + esc(t('24 h ago')) + '</text><text x="' + W + '" y="' + (Hh + 16) + '" text-anchor="end">' + esc(t('Now')) + '</text></svg>';
        var ok = mean <= 15;
        var tbl = '<dl class="dm-mono"><div><dt>' + esc(t('24-hour average')) + '</dt><dd class="' + (ok ? 'good' : 'hot') + '">' + fmt(mean, 1) + ' µg/m³</dd></div>' +
          '<div><dt>' + esc(t('WHO guideline')) + '</dt><dd>15 µg/m³</dd></div>' +
          '<div><dt>' + esc(t('Status')) + '</dt><dd class="' + (ok ? 'good' : 'hot') + '">' + esc(t(ok ? 'Within the guideline' : 'Above the guideline')) + '</dd></div></dl>';
        return frame(t('PM2.5 in Lima · last 24 hours'), svg + tbl, '<a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noopener">Copernicus CAMS</a> · Open-Meteo');
      });
    },
    // Fires: active fires detected yesterday (VIIRS)
    'xp-fire': function () {
      var d = daysAgo(1);
      return Promise.resolve(frame(t('Active fires detected on {0}', day(d)),
        '<div class="dm-fire"><img class="dm-img" src="' + gibsImg('BlueMarble_ShadedRelief_Bathymetry', '2004-08-01') + '" alt="" loading="lazy" width="560" height="800">' +
        '<img class="dm-img dm-over" src="' + gibsImg('VIIRS_NOAA21_Thermal_Anomalies_375m_All', d, 'image/png') + '&TRANSPARENT=TRUE" alt="' + esc(t('Map of active fires in Peru')) + '" loading="lazy" width="560" height="800"></div>' +
        '<p class="dm-note">' + esc(t('Each red dot is a fire hotspot seen by the satellite.')) + '</p>',
        '<a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS</a> · VIIRS NOAA-21 375 m'));
    }
  };

  // ---------- build the layout from the existing articles
  var arts = [].slice.call(box.querySelectorAll('article.xp'));
  if (!arts.length) return;
  var menu = document.createElement('div'); menu.className = 'tp-menu'; menu.setAttribute('role', 'tablist'); menu.setAttribute('aria-label', t('My topics'));
  var main = document.createElement('div'); main.className = 'tp-main';
  var demo = document.createElement('div'); demo.className = 'tp-demo'; demo.setAttribute('aria-live', 'polite');
  arts.forEach(function (a, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tp-tab'; b.id = 'tp-' + a.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', a.id);
    var ico = a.querySelector('.svc-ico'), h = a.querySelector('h3');
    b.innerHTML = (ico ? ico.outerHTML : '') + '<span>' + h.innerHTML + '</span>';
    menu.appendChild(b);
    a.setAttribute('role', 'tabpanel'); a.setAttribute('aria-labelledby', b.id);
    var k = document.createElement('p'); k.className = 'tp-kicker'; k.textContent = t('Topic {0} of {1}', i + 1, arts.length);
    a.insertBefore(k, a.firstChild);
    if (ico) ico.remove();
    main.appendChild(a);
  });
  box.innerHTML = ''; box.classList.add('topics');
  box.appendChild(menu); box.appendChild(main); box.appendChild(demo);

  var tabs = [].slice.call(menu.children), cur = -1, seq = 0;
  function show(i, focus) {
    if (i === cur) return; cur = i; var my = ++seq;
    tabs.forEach(function (b, k) { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
    arts.forEach(function (a, k) { a.hidden = k !== i; });
    if (focus) tabs[i].focus();
    demo.innerHTML = '<div class="skeleton tall"></div>';
    var f = DEMOS[arts[i].id];
    (f ? f() : Promise.reject()).then(function (html) {
      if (my !== seq) return;
      demo.innerHTML = html;
      var hv = demo.querySelector('.dm-hover');
      if (hv) demo.querySelectorAll('.dm-map path').forEach(function (p) {
        p.addEventListener('mouseenter', function () { hv.textContent = p.querySelector('title').textContent; });
      });
    }).catch(function () { if (my === seq) demo.innerHTML = '<p class="dm-note">' + esc(t('This open-data service is busy right now. Please try again in a moment.')) + '</p>'; });
  }
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () { show(i); });
    b.addEventListener('keydown', function (e) {
      var n = tabs.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); show((i + 1) % n, true); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); show((i - 1 + n) % n, true); }
    });
  });
  // links like #xp-fire open that topic
  function fromHash() { var k = arts.findIndex(function (a) { return '#' + a.id === location.hash; }); if (k > -1) show(k); }
  window.addEventListener('hashchange', fromHash);
  show(0); fromHash();
})();
