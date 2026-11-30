/* Hendy in Green Data · Environmental data page
 * Biodiversity (iNaturalist + GBIF), soil (SoilGrids), air (CAMS) and water (GloFAS) for a chosen place.
 * Every number comes from the source at view time (soil for the listed places is read from data/soil.json,
 * saved from SoilGrids, because soil does not change from day to day and the SoilGrids API is often busy).
 */
(function () {
  'use strict';
  var t = window.t || function (s) { var a = arguments; return String(s).replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); };
  var LOC = window.GD_LOCALE || 'en-US', LANG = window.GD_LANG || 'en';
  var INAT_LOCALE = { en: 'en', es: 'es', pt: 'pt-BR', fr: 'fr', de: 'de', zh: 'zh-CN' }[LANG] || 'en';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(v, d) { return v == null || isNaN(v) ? '–' : Number(v).toLocaleString(LOC, { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function getJSON(url, tries) {
    tries = tries || 2;
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).catch(function (e) {
      if (tries <= 1) throw e;
      return new Promise(function (ok) { setTimeout(ok, 2500); }).then(function () { return getJSON(url, tries - 1); });
    });
  }

  var PLACES = [
    { id: 'huascaran', name: 'Huascarán National Park', region: 'Áncash', lat: -9.07, lon: -77.62 },
    { id: 'cusco', name: 'Sacred Valley', region: 'Cusco', lat: -13.33, lon: -72.08 },
    { id: 'huaytapallana', name: 'Huaytapallana', region: 'Junín', lat: -11.93, lon: -75.06 },
    { id: 'lachay', name: 'Lomas de Lachay', region: 'Lima', lat: -11.36, lon: -77.37 },
    { id: 'paracas', name: 'Paracas', region: 'Ica', lat: -13.85, lon: -76.25 },
    { id: 'titicaca', name: 'Lake Titicaca', region: 'Puno', lat: -15.75, lon: -70.1 },
    { id: 'manu', name: 'Manu', region: 'Madre de Dios', lat: -12.6, lon: -71.4 },
    { id: 'tambopata', name: 'Tambopata', region: 'Madre de Dios', lat: -12.85, lon: -69.4 },
    { id: 'iquitos', name: 'Iquitos', region: 'Loreto', lat: -3.85, lon: -73.35 },
    { id: 'pucallpa', name: 'Pucallpa', region: 'Ucayali', lat: -8.40, lon: -74.55 },
    { id: 'tumbes', name: 'Tumbes mangroves', region: 'Tumbes', lat: -3.45, lon: -80.3 },
    { id: 'arequipa', name: 'Arequipa countryside', region: 'Arequipa', lat: -16.35, lon: -71.6 },
    // around the world
    { id: 'galapagos', world: true, name: 'Galápagos Islands', region: 'Ecuador', lat: -0.69, lon: -90.33 },
    { id: 'manaus', world: true, name: 'Amazon rainforest near Manaus', region: 'Brazil', lat: -2.95, lon: -60.05 },
    { id: 'monteverde', world: true, name: 'Monteverde cloud forest', region: 'Costa Rica', lat: 10.30, lon: -84.80 },
    { id: 'patagonia', world: true, name: 'Torres del Paine', region: 'Chile', lat: -51.0, lon: -73.0 },
    { id: 'yellowstone', world: true, name: 'Yellowstone', region: 'United States', lat: 44.6, lon: -110.5 },
    { id: 'blackforest', world: true, name: 'Black Forest', region: 'Germany', lat: 48.0, lon: 8.2 },
    { id: 'serengeti', world: true, name: 'Serengeti', region: 'Tanzania', lat: -2.33, lon: 34.83 },
    { id: 'andasibe', world: true, name: 'Andasibe rainforest', region: 'Madagascar', lat: -18.93, lon: 48.42 },
    { id: 'sagarmatha', world: true, name: 'Sagarmatha (Everest)', region: 'Nepal', lat: 27.8, lon: 86.7 },
    { id: 'borneo', world: true, name: 'Kinabalu, Borneo', region: 'Malaysia', lat: 6.0, lon: 116.55 },
    { id: 'daintree', world: true, name: 'Daintree rainforest', region: 'Australia', lat: -16.17, lon: 145.42 }
  ];
  var RADIUS = 15; // km around the point
  var state = { lat: PLACES[0].lat, lon: PLACES[0].lon, label: PLACES[0].name, placeId: PLACES[0].id, tab: 'biota' };
  var cache = {}, soilFile = null;

  // ------------------------------------------------------------------ plain-language box (same look as the home charts)
  function explain(simple, tips, src) {
    return '<div class="explainer"><p class="ex-simple"><b>' + esc(t('In simple terms:')) + '</b> ' + simple + '</p>' +
      '<details class="ex-how"><summary>' + esc(t('How to read this?')) + '</summary><ul>' +
      tips.map(function (x) { return '<li>' + esc(t(x)) + '</li>'; }).join('') + '</ul></details></div>' +
      (src ? '<p class="src-line"><b>' + esc(t('Source:')) + '</b> ' + src + '</p>' : '');
  }
  function link(href, text) { return '<a href="' + href + '" target="_blank" rel="noopener">' + esc(text) + '</a>'; }
  function msg(text, retry) {
    return '<div class="msg">' + esc(text) + (retry ? '<br><button type="button" class="env-retry">' + esc(t('Retry')) + '</button>' : '') + '</div>';
  }
  function placeName() { return state.placeId ? t(state.label) : (state.label || t('the chosen point')); }
  function key(tab) { return tab + ':' + state.lat.toFixed(3) + ',' + state.lon.toFixed(3); }

  // ------------------------------------------------------------------ biodiversity
  var GROUPS = { Plantae: 'Plants', Aves: 'Birds', Insecta: 'Insects', Mammalia: 'Mammals', Fungi: 'Fungi', Arachnida: 'Spiders & relatives',
    Reptilia: 'Reptiles', Amphibia: 'Amphibians', Actinopterygii: 'Fish', Mollusca: 'Molluscs', Animalia: 'Other animals', Chromista: 'Algae & kelp', Protozoa: 'Protozoa' };
  function loadBiota() {
    var q = 'lat=' + state.lat + '&lng=' + state.lon + '&radius=' + RADIUS + '&quality_grade=research&locale=' + INAT_LOCALE;
    var d = 0.135; // about 15 km
    var poly = 'POLYGON((' + [[state.lon - d, state.lat - d], [state.lon + d, state.lat - d], [state.lon + d, state.lat + d], [state.lon - d, state.lat + d], [state.lon - d, state.lat - d]].map(function (p) { return p[0].toFixed(3) + ' ' + p[1].toFixed(3); }).join(',') + '))';
    return Promise.all([
      getJSON('https://api.inaturalist.org/v1/observations/iconic_taxa_species_counts?' + q),
      getJSON('https://api.inaturalist.org/v1/observations/species_counts?' + q + '&per_page=12'),
      getJSON('https://api.gbif.org/v1/occurrence/search?limit=0&geometry=' + encodeURIComponent(poly)).catch(function () { return null; })
    ]).then(function (r) { return { groups: r[0].results, total: r[1].total_results, top: r[1].results, gbif: r[2] && r[2].count }; });
  }
  function renderBiota(b) {
    if (!b.total) return msg(t('No verified observations within {0} km of this point yet. Try a nearby place.', RADIUS));
    var groups = b.groups.slice().sort(function (x, y) { return y.count - x.count; });
    var max = groups[0].count;
    var bars = groups.slice(0, 7).map(function (g) {
      var n = g.taxon.name, w = Math.max(4, g.count / max * 100);
      return '<li><span class="eb-l">' + esc(t(GROUPS[n] || n)) + '</span><span class="eb-bar"><i style="width:' + w.toFixed(1) + '%"></i></span><span class="eb-v">' + fmt(g.count) + '</span></li>';
    }).join('');
    var cards = b.top.map(function (s) {
      var x = s.taxon, ph = x.default_photo, img = ph ? (ph.medium_url || ph.url) : '';
      var common = x.preferred_common_name || x.name;
      return '<a class="sp" href="https://www.inaturalist.org/taxa/' + x.id + '" target="_blank" rel="noopener">' +
        (img ? '<img src="' + esc(img) + '" alt="' + esc(common) + '" loading="lazy" title="' + esc(ph.attribution || '') + '">' : '<span class="sp-noimg"></span>') +
        '<span class="sp-t"><b>' + esc(common) + '</b><i>' + esc(x.name) + '</i><small>' + esc(t('{0} observations', fmt(s.count))) + '</small></span></a>';
    }).join('');
    var g1 = groups[0], g2 = groups[1];
    var simple = t('Within {0} km of {1}, people have recorded {2} species with verified photos.', RADIUS, esc(placeName()), '<strong>' + fmt(b.total) + '</strong>') + ' ' +
      (g2 ? t('Most are {0} ({1}) and {2} ({3}).', esc(t(GROUPS[g1.taxon.name] || g1.taxon.name)).toLowerCase(), fmt(g1.count), esc(t(GROUPS[g2.taxon.name] || g2.taxon.name)).toLowerCase(), fmt(g2.count)) : '');
    return '<div class="env-kpis">' +
      kpi(t('Species recorded'), fmt(b.total), t('within {0} km · iNaturalist', RADIUS)) +
      kpi(t('Biodiversity records'), b.gbif != null ? fmt(b.gbif) : '–', t('museums, science and citizens · GBIF')) +
      '</div>' +
      '<h3 class="env-h3">' + esc(t('Species by group')) + '</h3><ul class="env-bars">' + bars + '</ul>' +
      '<h3 class="env-h3">' + esc(t('Most observed species')) + '</h3><div class="sp-grid">' + cards + '</div>' +
      explain(simple, ['Each species was identified from a photo and confirmed by at least two people (research grade).',
        'More records do not always mean more biodiversity: they also depend on how many people visit and take photos.',
        'GBIF gathers records from museums, scientific surveys and citizen science from around the world.'],
        link('https://www.inaturalist.org/', 'iNaturalist') + ' (' + esc(t('research-grade observations')) + ') · ' + link('https://www.gbif.org/', 'GBIF') + '. ' + esc(t('Photos: iNaturalist users, with their licences. Tap a species to learn more.')));
  }

  // ------------------------------------------------------------------ soil
  function loadSoil() {
    var fromFile = state.placeId && soilFile && soilFile.places && soilFile.places[state.placeId];
    if (fromFile) return Promise.resolve(fromFile);
    var url = 'https://rest.isric.org/soilgrids/v2.0/properties/query?lon=' + state.lon.toFixed(4) + '&lat=' + state.lat.toFixed(4) +
      '&property=phh2o&property=soc&property=clay&property=sand&property=silt&property=nitrogen&depth=0-5cm&value=mean';
    return getJSON(url, 3).then(soilFromApi);
  }
  function soilFromApi(d) {
    var out = {};
    d.properties.layers.forEach(function (L) { var v = L.depths[0].values.mean; out[L.name] = v == null ? null : v / L.unit_measure.d_factor; });
    return out; // ph (pH), soc (g/kg), clay/sand/silt (%), nitrogen (g/kg)
  }
  function phClass(ph) { return ph < 5.5 ? 'strongly acidic' : ph < 6.5 ? 'slightly acidic' : ph <= 7.5 ? 'neutral' : 'alkaline'; }
  function texture(s) {
    if (s.clay >= 40) return 'clayey';
    if (s.sand >= 70) return 'sandy';
    if (s.silt >= 50) return 'silty';
    return 'loamy (balanced)';
  }
  function socClass(v) { return v < 10 ? 'low' : v < 30 ? 'medium' : 'high'; }
  function renderSoil(s) {
    if (!s || s.phh2o == null) return msg(t('No soil estimate here: it may be a city, a lake, rock or ice. Try a point nearby.'));
    var tex = texture(s);
    var bar = '<div class="tex-bar" aria-hidden="true"><i class="tx-sand" style="width:' + s.sand + '%"></i><i class="tx-silt" style="width:' + s.silt + '%"></i><i class="tx-clay" style="width:' + s.clay + '%"></i></div>' +
      '<div class="tex-leg"><span><i class="tx-sand"></i>' + esc(t('Sand')) + ' ' + fmt(s.sand) + '%</span><span><i class="tx-silt"></i>' + esc(t('Silt')) + ' ' + fmt(s.silt) + '%</span><span><i class="tx-clay"></i>' + esc(t('Clay')) + ' ' + fmt(s.clay) + '%</span></div>';
    var simple = t('The topsoil near {0} is {1} (pH {2}) and {3}, with {4} g of organic carbon per kilogram ({5}).',
      esc(placeName()), esc(t(phClass(s.phh2o))), '<strong>' + fmt(s.phh2o, 1) + '</strong>', esc(t(tex)), '<strong>' + fmt(s.soc) + '</strong>', esc(t(socClass(s.soc))));
    return '<div class="env-kpis">' +
      kpi(t('Acidity (pH)'), fmt(s.phh2o, 1), t(phClass(s.phh2o))) +
      kpi(t('Organic carbon'), fmt(s.soc) + '<small>g/kg</small>', t(socClass(s.soc))) +
      kpi(t('Nitrogen'), fmt(s.nitrogen, 1) + '<small>g/kg</small>', t('a key nutrient for plants')) +
      '</div>' +
      '<h3 class="env-h3">' + esc(t('Texture: what the soil is made of')) + ' · ' + esc(t(tex)) + '</h3>' + bar +
      explain(simple, ['pH 7 is neutral; below 7 the soil is acidic and above 7 it is alkaline.',
        'Organic carbon comes from plant and animal remains: it keeps soil fertile and stores carbon that would otherwise be in the air.',
        'These are model estimates for the top 5 cm at 250 m resolution (SoilGrids), not laboratory samples.'],
        link('https://soilgrids.org/', 'SoilGrids 2.0') + ', ISRIC · CC BY 4.0');
  }

  // ------------------------------------------------------------------ air
  function loadAir() {
    return Promise.all([
      getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + state.lat + '&longitude=' + state.lon +
        '&current=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,uv_index&hourly=pm2_5&past_days=1&forecast_days=2&timezone=auto'),
      getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + state.lat + '&longitude=' + state.lon +
        '&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min&forecast_days=7&timezone=auto').catch(function () { return null; })
    ]).then(function (r) { var a = r[0]; a.wx = r[1] && r[1].daily; return a; });
  }
  function pmChart(h, nowIso) {
    var v = h.pm2_5, n = v.length, W = 640, H = 150, now = 0;
    h.time.forEach(function (x, i) { if (x.slice(0, 13) <= nowIso) now = i; });
    var vals = v.filter(function (x) { return x != null; }); if (vals.length < 2) return '';
    var hi = Math.max(55, Math.max.apply(null, vals) * 1.1);
    function X(i) { return i / (n - 1) * W; } function Y(x) { return H - x / hi * H; }
    var past = '', fut = '';
    v.forEach(function (x, i) { if (x == null) return; var p = X(i).toFixed(1) + ' ' + Y(x).toFixed(1); if (i <= now) past += (past ? 'L' : 'M') + p; if (i >= now) fut += (fut ? 'L' : 'M') + p; });
    function ref(val, lab) { return '<line x1="0" x2="' + W + '" y1="' + Y(val) + '" y2="' + Y(val) + '" stroke="var(--ref)" stroke-dasharray="4 4"/><text x="' + W + '" y="' + (Y(val) - 4) + '" text-anchor="end">' + esc(lab) + '</text>'; }
    return '<h3 class="env-h3">' + esc(t('Fine particles PM2.5 · 48 hours')) + '</h3><figure class="env-spark"><svg viewBox="0 0 ' + W + ' ' + (H + 18) + '" role="img" aria-label="' + esc(t('Fine particles PM2.5 · 48 hours')) + '">' +
      ref(15, t('WHO 15')) + ref(50, t('Peru 50')) +
      '<path d="' + past + '" fill="none" stroke="var(--series-1)" stroke-width="2.4"/><path d="' + fut + '" fill="none" stroke="var(--series-1)" stroke-width="2.4" stroke-dasharray="5 4" opacity=".8"/>' +
      '<line x1="' + X(now) + '" x2="' + X(now) + '" y1="0" y2="' + H + '" stroke="var(--muted)"/><text x="' + (X(now) + 6) + '" y="12" class="lbl">' + esc(t('Now')) + '</text>' +
      '<text x="0" y="' + (H + 15) + '">' + esc(t('24 h ago')) + '</text><text x="' + W + '" y="' + (H + 15) + '" text-anchor="end">' + esc(t('in 24 h')) + '</text>' +
      '</svg><figcaption>' + esc(t('Solid line: estimated. Dotted line: forecast. Dashed lines: WHO guideline (15) and Peru’s standard (50).')) + '</figcaption></figure>';
  }
  function rainBars(w) {
    if (!w || !w.precipitation_sum) return '';
    var v = w.precipitation_sum, max = Math.max(1, Math.max.apply(null, v.map(function (x) { return x || 0; })));
    var days = w.time.map(function (d, i) { return i === 0 ? t('Today') : new Intl.DateTimeFormat(LOC, { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z')); });
    return '<h3 class="env-h3">' + esc(t('Rain · next 7 days')) + '</h3><div class="rain-bars">' + v.map(function (x, i) {
      return '<div class="rb"><span class="rb-v">' + fmt(x, 1) + '</span><i style="height:' + Math.max(2, (x || 0) / max * 100).toFixed(0) + '%"></i><span class="rb-d">' + esc(days[i]) + '</span></div>';
    }).join('') + '</div><p class="env-src">' + esc(t('Daily rainfall in mm. 1 mm = 1 litre of water per square metre.')) + '</p>';
  }
  function renderAir(a) {
    var c = a.current || {};
    if (c.pm2_5 == null) return msg(t('No air-quality estimate for this point right now.'), true);
    var pmLabel = c.pm2_5 <= 15 ? 'within the WHO guideline' : c.pm2_5 <= 50 ? 'above the WHO guideline' : 'above Peru’s standard';
    var simple = t('Right now the air near {0} has {1} µg/m³ of fine particles (PM2.5), {2}.', esc(placeName()), '<strong>' + fmt(c.pm2_5) + '</strong>', esc(t(pmLabel)));
    return '<div class="env-kpis">' +
      kpi('PM2.5', fmt(c.pm2_5) + '<small>µg/m³</small>', t(pmLabel)) +
      kpi('PM10', fmt(c.pm10) + '<small>µg/m³</small>', t('coarser dust')) +
      kpi(t('Nitrogen dioxide'), fmt(c.nitrogen_dioxide) + '<small>µg/m³</small>', t('mostly from traffic')) +
      kpi(t('Ozone'), fmt(c.ozone) + '<small>µg/m³</small>', t('forms with sunlight')) +
      kpi(t('UV index'), fmt(c.uv_index, 1), c.uv_index >= 8 ? t('Avoid the sun from 10 am to 4 pm') : c.uv_index >= 3 ? t('Wear sunscreen') : t('Minimal protection needed')) +
      '</div>' + (a.hourly ? pmChart(a.hourly, (c.time || '').slice(0, 13)) : '') + rainBars(a.wx) +
      explain(simple, ['Fine particles are so small they can enter the lungs; the lower the number, the cleaner the air.',
        'The WHO recommends keeping PM2.5 below 15 µg/m³ on average over 24 hours.',
        'These are estimates from the Copernicus CAMS model, not readings from a monitoring station.'],
        link('https://atmosphere.copernicus.eu/', 'Copernicus CAMS') + ' · ' + esc(t('weather:')) + ' ' + link('https://open-meteo.com/', 'Open-Meteo') + ' · CC BY 4.0');
  }

  // ------------------------------------------------------------------ water
  function loadWater() {
    return Promise.all([
      getJSON('https://flood-api.open-meteo.com/v1/flood?latitude=' + state.lat + '&longitude=' + state.lon + '&daily=river_discharge&past_days=30&forecast_days=30'),
      getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + state.lat + '&longitude=' + state.lon + '&daily=precipitation_sum&forecast_days=7&timezone=America%2FLima')
    ]).then(function (r) { return { flood: r[0].daily, rain: r[1].daily }; });
  }
  function renderWater(w) {
    var q = w.flood.river_discharge, times = w.flood.time, today = new Date().toISOString().slice(0, 10), now = 0;
    times.forEach(function (d, i) { if (d <= today) now = i; });
    var qNow = q[now], qMax = Math.max.apply(null, q.slice(now).filter(function (v) { return v != null; }));
    var rain = (w.rain.precipitation_sum || []).reduce(function (s, v) { return s + (v || 0); }, 0);
    var hasRiver = qNow != null && qMax >= 1;
    var simple = hasRiver
      ? t('The nearest river modelled near {0} carries about {1} m³/s today, and could reach {2} m³/s in the next 30 days. About {3} mm of rain are expected this week.', esc(placeName()), '<strong>' + fmt(qNow) + '</strong>', fmt(qMax), fmt(rain, 1))
      : t('There is little or no modelled river flow near {0}. About {1} mm of rain are expected this week.', esc(placeName()), fmt(rain, 1));
    return '<div class="env-kpis">' +
      kpi(t('River flow today'), hasRiver ? fmt(qNow) + '<small>m³/s</small>' : '–', t('nearest river · GloFAS')) +
      kpi(t('Forecast peak'), hasRiver ? fmt(qMax) + '<small>m³/s</small>' : '–', t('next 30 days')) +
      kpi(t('Rain this week'), fmt(rain, 1) + '<small>mm</small>', t('next 7 days')) +
      '</div>' + (hasRiver ? spark(q, now) : '') +
      explain(simple, ['m³/s means cubic metres of water passing every second: 1 m³ is 1,000 litres.',
        'GloFAS is a global model: it estimates the river closest to the point, roughly every 5 km.',
        'Water quality (metals, pH, oxygen) is measured in the field by the authorities and is not available here as live open data.'],
        link('https://global-flood.emergency.copernicus.eu/', 'GloFAS (Copernicus)') + ' · ' + esc(t('rain forecast:')) + ' ' + link('https://open-meteo.com/', 'Open-Meteo') + ' · CC BY 4.0');
  }
  function spark(q, now) {
    var W = 640, H = 120, n = q.length, vals = q.filter(function (v) { return v != null; });
    var lo = 0, hi = Math.max.apply(null, vals) * 1.1 || 1;
    function x(i) { return i / (n - 1) * W; } function y(v) { return H - (v - lo) / (hi - lo) * H; }
    var past = '', fut = '';
    q.forEach(function (v, i) { if (v == null) return; var p = x(i).toFixed(1) + ' ' + y(v).toFixed(1); if (i <= now) past += (past ? 'L' : 'M') + p; if (i >= now) fut += (fut ? 'L' : 'M') + p; });
    return '<figure class="env-spark"><svg viewBox="0 0 ' + W + ' ' + (H + 18) + '" role="img" aria-label="' + esc(t('River flow: last 30 days and next 30 days')) + '">' +
      '<path d="' + past + '" fill="none" stroke="var(--series-1)" stroke-width="2.4"/>' +
      '<path d="' + fut + '" fill="none" stroke="var(--series-1)" stroke-width="2.4" stroke-dasharray="5 4" opacity=".8"/>' +
      '<line x1="' + x(now) + '" x2="' + x(now) + '" y1="0" y2="' + H + '" stroke="var(--muted)"/>' +
      '<text x="' + (x(now) + 6) + '" y="12" class="lbl">' + esc(t('Today')) + '</text>' +
      '<text x="0" y="' + (H + 15) + '">' + esc(t('30 days ago')) + '</text><text x="' + W + '" y="' + (H + 15) + '" text-anchor="end">' + esc(t('in 30 days')) + '</text>' +
      '</svg><figcaption>' + esc(t('Solid line: modelled flow. Dotted line: forecast.')) + '</figcaption></figure>';
  }

  function kpi(k, v, s) { return '<div class="env-kpi"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div><div class="s">' + esc(s) + '</div></div>'; }

  // ------------------------------------------------------------------ wiring
  var LOADERS = { biota: [loadBiota, renderBiota], soil: [loadSoil, renderSoil], air: [loadAir, renderAir], water: [loadWater, renderWater] };
  // ------------------------------------------------------------------ place postcard: every component at a glance, plus "compare"
  function load(tab) {
    var k = key(tab);
    if (cache[k]) return Promise.resolve(cache[k]);
    return LOADERS[tab][0]().then(function (d) { cache[k] = d; return d; });
  }
  function summary(tab, d) {
    try {
      if (tab === 'biota') return { n: d.total, photos: d.top.slice(0, 4), groups: d.groups.slice().sort(function (x, y) { return y.count - x.count; }).slice(0, 2) };
      if (tab === 'soil') return d && d.phh2o != null ? { ph: d.phh2o, soc: d.soc, tex: texture(d) } : null;
      if (tab === 'air') { var c = d.current || {}; return c.pm2_5 != null ? { pm: c.pm2_5, uv: c.uv_index } : null; }
      if (tab === 'water') {
        var q = d.flood.river_discharge, today = new Date().toISOString().slice(0, 10), now = 0;
        d.flood.time.forEach(function (x, i) { if (x <= today) now = i; });
        var rain = (d.rain.precipitation_sum || []).reduce(function (a, v) { return a + (v || 0); }, 0);
        return { q: q[now], rain: rain };
      }
    } catch (e) { return null; }
  }
  var TITLES = { biota: 'Biota', soil: 'Soil', air: 'Air', water: 'Water' };
  var ICONS = {
    biota: '<path d="M12 21c-5 0-8-3.5-8-8 6 0 8 3 8 8zM12 21c0-6 3-10 9-10 0 6-4 10-9 10z"/>',
    soil: '<path d="M3 9h18M3 14h18M3 19h18"/><circle cx="8" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/>',
    air: '<path d="M4 9h11a3 3 0 1 0-3-3M4 15h15a3 3 0 1 1-3 3"/>',
    water: '<path d="M12 3s7 7.5 7 12a7 7 0 1 1-14 0c0-4.5 7-12 7-12z"/>'
  };
  // one row of the fact sheet: indicator · result · reference · status (no made-up thresholds)
  var IND = { biota: 'Species recorded within 15 km', soil: 'Topsoil pH (0–5 cm)', air: 'PM2.5 now', water: 'Nearest river flow today' };
  function cells(tab, s) {
    var none = { val: '–', ref: '–', st: t('No data here'), cls: 'na' };
    if (!s) return none;
    if (tab === 'biota') return { val: fmt(s.n), ref: t('Citizen-science records'), st: t('Record, not a full inventory'), cls: 'info',
      extra: '<span class="f-photos">' + s.photos.map(function (x) { var ph = x.taxon.default_photo; return ph ? '<img src="' + esc(ph.square_url || ph.url) + '" alt="' + esc(x.taxon.preferred_common_name || x.taxon.name) + '" title="' + esc(x.taxon.preferred_common_name || x.taxon.name) + '" loading="lazy">' : ''; }).join('') + '</span>' };
    if (tab === 'soil') { var c = phClass(s.ph); return { val: fmt(s.ph, 1), ref: t('Neutral range: 6.5–7.5'), st: t(c), cls: c === 'neutral' ? 'ok' : 'warn' }; }
    if (tab === 'air') { var ok = s.pm <= 15; return { val: fmt(s.pm) + ' <small>µg/m³</small>', ref: t('WHO guideline: 15 µg/m³'), st: t(ok ? 'Within the guideline' : 'Above the guideline'), cls: ok ? 'ok' : 'bad' }; }
    if (tab === 'water') {
      if (s.q != null && s.q >= 1) return { val: fmt(s.q) + ' <small>m³/s</small>', ref: 'GloFAS', st: t('Model estimate'), cls: 'info' };
      return { val: fmt(s.rain, 1) + ' <small>mm</small>', ref: t('Rain expected in the next 7 days'), st: t('Forecast'), cls: 'info', ind: 'Rain in the next 7 days' };
    }
    return none;
  }
  function paintRow(tab, s, failed) {
    var r = $('cb-' + tab); if (!r) return;
    var c = failed ? { val: '–', ref: '–', st: t('No data here'), cls: 'na' } : cells(tab, s);
    if (c.ind) r.querySelector('.f-ind').textContent = t(c.ind);
    r.querySelector('.f-val').innerHTML = c.val + (c.extra || '');
    r.querySelector('.f-ref').textContent = c.ref;
    var st = String(c.st); r.querySelector('.f-st').innerHTML = '<i class="st-' + c.cls + '"></i>' + esc(st.charAt(0).toUpperCase() + st.slice(1));
  }
  var seq = 0, pinned = null;
  var TABS = ['biota', 'soil', 'air', 'water'];
  var WHAT = { biota: 'Species seen by people nearby', soil: 'Acidity and texture of the topsoil', air: 'Fine particles in the air right now', water: 'Nearest river and rain this week' };
  var SRC = { biota: 'iNaturalist · GBIF', soil: 'SoilGrids (ISRIC)', air: 'Copernicus CAMS', water: 'GloFAS · Open-Meteo' };
  var datas = {};
  function paintDetail() {
    var box = $('comp-detail'), tab = state.tab, d = datas[tab];
    TABS.forEach(function (x) { var b = $('cb-' + x); if (b) { b.setAttribute('aria-selected', x === tab); b.tabIndex = x === tab ? 0 : -1; } });
    box.setAttribute('aria-labelledby', 'cb-' + tab);
    box.innerHTML = '<h3 class="comp-dh">' + esc(t(TITLES[tab])) + ' · ' + esc(placeName()) + '</h3>' +
      (d === undefined ? '<div class="skeleton tall"></div>' : d === null ? '<p class="pc-none">' + esc(t('This open-data service is busy right now. Please try again in a moment.')) + '</p>' : LOADERS[tab][1](d));
  }
  function show() {
    var my = ++seq;
    var sub = state.placeId ? t(regionOf()) : (state.sub || fmt(state.lat, 3) + ', ' + fmt(state.lon, 3));
    var name = placeName();
    $('pc-head').innerHTML = '<div><p class="kicker">' + esc(t('Environmental components of')) + '</p><b>' + esc(name) + '</b><span>' + esc(sub) + '</span></div>' +
      '<button type="button" class="pc-pin" id="pc-pin">' + esc(pinned ? t('Compare with {0}', pinned.name) : t('Compare with another place')) + '</button>';
    datas = {};
    TABS.forEach(function (tab) {
      var r = $('cb-' + tab);
      r.querySelector('.f-ind').textContent = t(IND[tab]);
      r.querySelector('.f-val').innerHTML = '<span class="skeleton"></span>'; r.querySelector('.f-ref').textContent = ''; r.querySelector('.f-st').textContent = '';
    });
    var fm = $('f-meta'); if (fm) fm.textContent = fmt(state.lat, 3) + '°, ' + fmt(state.lon, 3) + '° · ' + t('Queried on {0}', new Intl.DateTimeFormat(LOC, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()));
    paintDetail();
    var sums = {};
    TABS.forEach(function (tab) {
      load(tab).then(function (d) {
        if (my !== seq) return;
        datas[tab] = d; sums[tab] = summary(tab, d);
        paintRow(tab, sums[tab]);
        if (tab === state.tab) paintDetail();
        renderCompare(sums, name);
      }).catch(function () {
        if (my !== seq) return;
        datas[tab] = null;
        paintRow(tab, null, true);
        if (tab === state.tab) paintDetail();
      });
    });
    $('pc-pin').addEventListener('click', function () {
      if (pinned && pinned.name !== name) { pinned = null; show(); return; }
      pinned = { name: name, sums: sums };
      if (window.gdToast) window.gdToast(t('Now choose another place to compare'));
      this.textContent = t('Choose another place…');
    });
    lastSums = sums;
  }
  function buildBoxes() {
    $('comp-grid').innerHTML =
      '<div class="f-top"><b>' + esc(t('Environmental fact sheet')) + '</b><span id="f-meta"></span></div>' +
      '<div class="f-row f-hd" aria-hidden="true"><span>' + esc(t('Component')) + '</span><span>' + esc(t('Indicator')) + '</span><span>' + esc(t('Result')) + '</span><span>' + esc(t('Reference')) + '</span><span>' + esc(t('Status')) + '</span><span></span></div>' +
      TABS.map(function (tab) {
        return '<button type="button" role="tab" class="f-row f-' + tab + '" id="cb-' + tab + '" data-tab="' + tab + '" aria-controls="comp-detail" aria-selected="false">' +
          '<span class="f-comp"><svg class="f-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[tab] + '</svg>' + esc(t(TITLES[tab])) + '</span><span class="f-ind"></span><span class="f-val"></span><span class="f-ref"></span><span class="f-st"></span>' +
          '<span class="f-go" aria-hidden="true">→</span></button>';
      }).join('') +
      '<p class="f-foot">' + esc(t('Sources')) + ': iNaturalist · GBIF · SoilGrids (ISRIC) · Copernicus CAMS · GloFAS. ' + esc(t('Models and citizen science, not official measurements.')) + '</p>';
    var tabs = TABS.map(function (x) { return $('cb-' + x); });
    function pick(b, focus) {
      state.tab = b.dataset.tab; paintDetail(); if (focus) b.focus();
      try { history.replaceState(null, '', location.search + '#' + state.tab); } catch (e) {}
    }
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () {
        pick(b);
        var dt = $('comp-detail'), r = dt.getBoundingClientRect();
        if (r.top > innerHeight - 120) dt.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); pick(tabs[(i + 1) % tabs.length], true); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); pick(tabs[(i - 1 + tabs.length) % tabs.length], true); }
      });
    });
  }
  var lastSums = null;
  function renderCompare(sums, name) {
    var box = $('pc-compare'); if (!box) return;
    if (!pinned || pinned.name === name) { box.innerHTML = ''; return; }
    var A = pinned.sums, B = sums;
    function row(label, fa, fb) { return '<tr><th>' + esc(t(label)) + '</th><td>' + fa + '</td><td>' + fb + '</td></tr>'; }
    function v(o, f) { try { var x = f(o); return x == null ? '–' : x; } catch (e) { return '–'; } }
    box.innerHTML = '<table class="pc-table"><thead><tr><th></th><th>' + esc(pinned.name) + '</th><th>' + esc(name) + '</th></tr></thead><tbody>' +
      row('Species recorded', v(A.biota, function (s) { return fmt(s.n); }), v(B.biota, function (s) { return fmt(s.n); })) +
      row('Soil pH', v(A.soil, function (s) { return fmt(s.ph, 1); }), v(B.soil, function (s) { return fmt(s.ph, 1); })) +
      row('Organic carbon (g/kg)', v(A.soil, function (s) { return fmt(s.soc); }), v(B.soil, function (s) { return fmt(s.soc); })) +
      row('PM2.5 (µg/m³)', v(A.air, function (s) { return fmt(s.pm); }), v(B.air, function (s) { return fmt(s.pm); })) +
      row('UV index', v(A.air, function (s) { return fmt(s.uv, 1); }), v(B.air, function (s) { return fmt(s.uv, 1); })) +
      row('Rain this week (mm)', v(A.water, function (s) { return fmt(s.rain, 1); }), v(B.water, function (s) { return fmt(s.rain, 1); })) +
      '</tbody></table>';
  }
  function regionOf() { var p = PLACES.find(function (x) { return x.id === state.placeId; }); return p ? p.region : ''; }

  var map, marker;
  function setPoint(lat, lon, place, found, zoom) {
    state.lat = lat; state.lon = lon; state.placeId = place ? place.id : null;
    state.label = place ? place.name : found ? found.name : ''; state.sub = found ? found.sub : '';
    if (zoom && map) map.setView([lat, lon], zoom, { animate: !reduce });
    $('env-place').value = place ? place.id : 'custom';
    document.querySelectorAll('#env-place-list button').forEach(function (b) { b.setAttribute('aria-selected', !!place && b.dataset.id === place.id); });
    if (marker) marker.setLatLng([lat, lon]);
    if (map && !zoom) map.panTo([lat, lon], { animate: !reduce });
    show();
  }

  function init() {
    var sel = $('env-place');
    function opts(list) { return list.map(function (p) { return '<option value="' + p.id + '">' + esc(t(p.name)) + ' (' + esc(t(p.region)) + ')</option>'; }).join(''); }
    sel.innerHTML = '<optgroup label="' + esc(t('Peru')) + '">' + opts(PLACES.filter(function (p) { return !p.world; })) + '</optgroup>' +
      '<optgroup label="' + esc(t('Around the world')) + '">' + opts(PLACES.filter(function (p) { return p.world; })) + '</optgroup>' +
      '<option value="custom" hidden>' + esc(t('Point chosen on the map')) + '</option>';
    // the same places as buttons (left column)
    var pl = $('env-place-list');
    if (pl) {
      function grp(title, list) { return '<p class="epl-h">' + esc(title) + '</p>' + list.map(function (p) { return '<button type="button" role="option" data-id="' + p.id + '" aria-selected="' + (p.id === state.placeId) + '"><b>' + esc(t(p.name)) + '</b><span>' + esc(t(p.region)) + '</span></button>'; }).join(''); }
      pl.innerHTML = grp(t('Peru'), PLACES.filter(function (p) { return !p.world; })) + grp(t('Around the world'), PLACES.filter(function (p) { return p.world; }));
      pl.addEventListener('click', function (e) { var b = e.target.closest('button[data-id]'); if (!b) return; var p = PLACES.find(function (x) { return x.id === b.dataset.id; }); if (p) setPoint(p.lat, p.lon, p, null, 9); });
    }
    sel.addEventListener('change', function () { var p = PLACES.find(function (x) { return x.id === sel.value; }); if (p) setPoint(p.lat, p.lon, p, null, 9); });

    map = L.map('env-map', { zoomControl: true, scrollWheelZoom: false, attributionControl: true, zoomSnap: 0.25, minZoom: 2, worldCopyJump: true }).setView([-10, -60], 3);
    var baseLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 13, maxNativeZoom: 17, tileSize: 128, zoomOffset: 1, attribution: 'Esri, Maxar, Earthstar Geographics' }).addTo(map);
    var labelsLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 13, detectRetina: true }).addTo(map);
    // department boundaries (INEI via github.com/juaneladio/peru-geojson, MPL-2.0)
    getJSON('../data/peru_departments.geojson', 1).then(function (g) {
      var deps = L.geoJSON(g, {
        style: { color: '#d7f36b', weight: 1.2, opacity: .7, fillColor: '#b6e34f', fillOpacity: .03 },
        onEachFeature: function (f, layer) {
          layer.bindTooltip(f.properties.name, { className: 'gd-tip dep-tip', sticky: true, direction: 'top' });
          layer.on('mouseover', function () { layer.setStyle({ weight: 2.4, opacity: 1, fillOpacity: .12 }); });
          layer.on('mouseout', function () { deps.resetStyle(layer); });
          layer.on('click', function (e) { setPoint(+e.latlng.lat.toFixed(4), +e.latlng.lng.toFixed(4), null); });
        }
      }).addTo(map);
      deps.bringToBack();
    }).catch(function () {});
    PLACES.forEach(function (p) {
      L.circleMarker([p.lat, p.lon], { radius: 6, weight: 2, color: '#0b1411', fillColor: '#b6e34f', fillOpacity: 1 })
        .bindTooltip(t(p.name), { className: 'gd-tip', direction: 'top', offset: [0, -6] })
        .on('click', function (e) { L.DomEvent.stopPropagation(e); setPoint(p.lat, p.lon, p); }).addTo(map);
    });
    if (window.gdMapTools) window.gdMapTools(map, { home: [[-60, -170], [75, 175]], base: baseLayer, labels: labelsLayer, baseKey: 'sat', onLocate: function (ll) { setPoint(+ll[0].toFixed(4), +ll[1].toFixed(4), null, { name: t('Your location'), sub: '' }); } });
    // ocean layers from NASA GIBS on top of the map (the same WMTS services can be added to ArcGIS)
    var WMTS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/wmts.cgi?SERVICE=WMTS&REQUEST=GetCapabilities';
    // open data layers on the map: NASA GIBS (ocean, water, land, air), plus biodiversity tiles from iNaturalist and GBIF
    var GROUPS = [['Ocean', [
        ['GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies', 'Sea temperature anomaly (El Niño)', 7, 2],
        ['GHRSST_L4_MUR_Sea_Surface_Temperature', 'Sea temperature', 7, 2],
        ['VIIRS_NOAA20_Chlorophyll_a', 'Chlorophyll-a (phytoplankton) · VIIRS NOAA-20', 7, 1],
        ['OCI_PACE_Chlorophyll_a', 'Chlorophyll-a · PACE', 7, 1],
        ['S3A_OLCI_Chlorophyll_a', 'Chlorophyll-a · Sentinel-3A', 7, 2],
        ['SMAP_L3_Sea_Surface_Salinity_CAP_8Day_RunningMean', 'Sea surface salinity · SMAP', 6, 4],
        ['VIIRS_NOAA20_Photosynthetically_Available_Radiation', 'Sunlight for photosynthesis (PAR)', 7, 1]]],
      ['Water & climate', [
        ['IMERG_Precipitation_Rate', 'Rainfall (GPM IMERG)', 6, 2],
        ['SMAP_L4_Analyzed_Root_Zone_Soil_Moisture', 'Soil moisture', 6, 4],
        ['MODIS_Terra_NDSI_Snow_Cover', 'Snow & glaciers', 8, 1]]],
      ['Land', [
        ['VIIRS_NOAA20_CorrectedReflectance_TrueColor', 'True color', 9, 1, 'jpg'],
        ['MODIS_Terra_NDVI_8Day', 'Vegetation (NDVI)', 9, 2],
        ['MODIS_Terra_Land_Surface_Temp_Day', 'Land surface temperature', 7, 1]]],
      ['Air & fire', [
        ['MODIS_Combined_MAIAC_L2G_AerosolOpticalDepth', 'Aerosols (smoke & dust)', 7, 2],
        ['VIIRS_NOAA21_Thermal_Anomalies_375m_All', 'Active fires (VIIRS)', 0, 1, 'wms']]],
      ['Biodiversity', [
        ['inat', 'Biodiversity observations · iNaturalist', 0, 0, 'inat'],
        ['gbif', 'Biodiversity records · GBIF', 0, 0, 'gbif']]]];
    var OCEAN = [];
    GROUPS.forEach(function (g) { g[1].forEach(function (o) { o.group = g[0]; OCEAN.push(o); }); });
    var SRCNOTE = { inat: 'iNaturalist (research-grade observations)', gbif: 'GBIF occurrence density' };
    var ocLayer = null;
    var head = document.querySelector('.env-float-head');
    var ocBox = document.createElement('div'); ocBox.className = 'env-ocean';
    var gibsOnly = OCEAN.filter(function (o) { return !o[4] || o[4] === 'jpg' || o[4] === 'wms'; });
    ocBox.innerHTML = '<label class="env-lbl" for="env-ocean">' + esc(t('Open data layer on the map')) + '</label>' +
      '<select id="env-ocean"><option value="">' + esc(t('No layer')) + '</option>' + GROUPS.map(function (g) {
        return '<optgroup label="' + esc(t(g[0])) + '">' + g[1].map(function (o) { return '<option value="' + OCEAN.indexOf(o) + '">' + esc(t(o[1])) + '</option>'; }).join('') + '</optgroup>';
      }).join('') + '</select>' +
      '<p class="env-layer-src" id="env-layer-src" hidden></p>' +
      '<details class="env-services"><summary>' + esc(t('Services for ArcGIS and other viewers')) + '</summary>' +
      '<p>' + esc(t('Add this WMTS service in ArcGIS (Add layer › From the web › WMTS) and choose the layer by its name:')) + '</p>' +
      '<div class="svc-url"><code>' + esc(WMTS) + '</code><button type="button" class="svc-copy" data-copy="' + esc(WMTS) + '">' + esc(t('Copy')) + '</button></div>' +
      '<ul>' + gibsOnly.map(function (o) { return '<li><b>' + esc(t(o[1])) + '</b><code>' + esc(o[0]) + '</code><button type="button" class="svc-copy" data-copy="' + esc(o[0]) + '">' + esc(t('Copy')) + '</button></li>'; }).join('') + '</ul>' +
      '<p class="src-line"><b>' + esc(t('Source:')) + '</b> NASA Global Imagery Browse Services (GIBS), NASA EOSDIS.</p></details>';
    head.insertBefore(ocBox, head.querySelector('label[for="env-place"]'));
    $('env-ocean').addEventListener('change', function () {
      if (ocLayer) { map.removeLayer(ocLayer); ocLayer = null; }
      var o = OCEAN[+this.value], src = $('env-layer-src');
      if (!this.value || !o) { src.hidden = true; return; }
      var d = new Date(Date.now() - o[3] * 864e5).toISOString().slice(0, 10), kind = o[4];
      if (kind === 'inat') ocLayer = L.tileLayer('https://api.inaturalist.org/v1/heatmap/{z}/{x}/{y}.png?quality_grade=research', { maxZoom: 13, opacity: .9, attribution: 'iNaturalist' });
      else if (kind === 'gbif') ocLayer = L.tileLayer('https://api.gbif.org/v2/map/occurrence/density/{z}/{x}/{y}@1x.png?style=classic.poly&bin=hex&hexPerTile=40', { maxZoom: 13, opacity: .85, attribution: 'GBIF' });
      else if (kind === 'wms') ocLayer = L.tileLayer.wms('https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi', { layers: o[0], format: 'image/png', transparent: true, time: d, maxZoom: 13, attribution: 'NASA GIBS' });
      else ocLayer = L.tileLayer('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/' + o[0] + '/default/' + d + '/GoogleMapsCompatible_Level' + o[2] + '/{z}/{y}/{x}.' + (kind === 'jpg' ? 'jpg' : 'png'),
        { maxNativeZoom: o[2], maxZoom: 13, opacity: kind === 'jpg' ? 1 : .85, attribution: 'NASA GIBS' });
      ocLayer.addTo(map);
      src.hidden = false;
      src.textContent = t('Source:') + ' ' + (SRCNOTE[kind] ? t(SRCNOTE[kind]) : 'NASA GIBS · ' + t('Image date: {0}', d));
      if (!kind && map.getZoom() > o[2]) map.setZoom(Math.min(o[2], 6));
    });
    ocBox.addEventListener('click', function (e) {
      var b = e.target.closest('.svc-copy'); if (!b) return;
      var v = b.getAttribute('data-copy');
      (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () {
        if (window.gdToast) window.gdToast(t('Copied'));
      }, function () { window.prompt(t('Copy this link'), v); });
    });
    marker = L.circleMarker([state.lat, state.lon], { radius: 11, weight: 3, color: '#ffffff', fillColor: '#b6e34f', fillOpacity: .35, interactive: false }).addTo(map);
    map.on('click', function (e) { setPoint(+e.latlng.lat.toFixed(4), +e.latlng.lng.toFixed(4), null); });
    map.once('focus', function () { map.scrollWheelZoom.enable(); });

    // search any place in the world (Open-Meteo geocoding, free and open)
    var inp = $('env-search'), list = $('env-results'), timerS = 0, found = [], act = -1;
    function closeList() { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); act = -1; }
    function choose(r) {
      inp.value = r.name; closeList();
      var sub = [r.admin1, r.country].filter(Boolean).join(', ');
      setPoint(+r.latitude.toFixed(4), +r.longitude.toFixed(4), null, { name: r.name, sub: sub }, 9);
    }
    function paint() {
      list.innerHTML = found.length ? found.map(function (r, i) {
        return '<li role="option" id="envr-' + i + '" aria-selected="' + (i === act) + '"><b>' + esc(r.name) + '</b><span>' + esc([r.admin1, r.country].filter(Boolean).join(', ')) + '</span></li>';
      }).join('') : '<li class="env-none">' + esc(t('No places found')) + '</li>';
      list.hidden = false; inp.setAttribute('aria-expanded', 'true');
      if (act > -1) inp.setAttribute('aria-activedescendant', 'envr-' + act); else inp.removeAttribute('aria-activedescendant');
    }
    inp.addEventListener('input', function () {
      clearTimeout(timerS); var q = inp.value.trim();
      if (q.length < 2) { closeList(); return; }
      timerS = setTimeout(function () {
        getJSON('https://geocoding-api.open-meteo.com/v1/search?count=8&language=' + (LANG === 'zh' ? 'zh' : LANG) + '&name=' + encodeURIComponent(q), 1)
          .then(function (d) { found = d.results || []; act = -1; paint(); }).catch(function () { found = []; paint(); });
      }, 300);
    });
    inp.addEventListener('keydown', function (e) {
      if (list.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(found.length - 1, act + 1); paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, act - 1); paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (found[act > -1 ? act : 0]) choose(found[act > -1 ? act : 0]); }
      else if (e.key === 'Escape') closeList();
    });
    list.addEventListener('mousedown', function (e) { var li = e.target.closest('li[role="option"]'); if (li) { e.preventDefault(); choose(found[+li.id.split('-')[1]]); } });
    inp.addEventListener('blur', function () { setTimeout(closeList, 150); });

    buildBoxes();
    $('comp-detail').addEventListener('click', function (e) { if (e.target.closest('.env-retry')) { delete cache[key(state.tab)]; show(); } });
    var h = (location.hash || '').slice(1); if (TABS.indexOf(h) > -1) state.tab = h;
    var Q = new URLSearchParams(location.search), qlat = parseFloat(Q.get('lat')), qlon = parseFloat(Q.get('lon'));
    if (!isNaN(qlat) && !isNaN(qlon)) {
      state.lat = qlat; state.lon = qlon; state.placeId = null; state.label = Q.get('name') || ''; state.sub = Q.get('sub') || '';
      sel.value = 'custom'; marker.setLatLng([qlat, qlon]); map.setView([qlat, qlon], 8);
    }
    getJSON('../data/soil.json', 1).then(function (d) { soilFile = d; }).catch(function () {}).then(show);
  }
  init();
})();
