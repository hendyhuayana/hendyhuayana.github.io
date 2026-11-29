/* Draggable divider between the map and the detail panel (Environmental data page).
   Drag with mouse/touch, arrow keys to nudge, double-click to reset. */
(function () {
  var bar = document.getElementById('env-resizer');
  if (!bar) return;
  var stage = bar.closest('.env-stage');
  var KEY = 'envSideW';
  var DEF = 420, MIN = 300;

  function maxW() { return Math.max(MIN, Math.round(stage.clientWidth * 0.7)); }
  function clamp(w) { return Math.min(maxW(), Math.max(MIN, Math.round(w))); }
  function refreshMap() { window.dispatchEvent(new Event('resize')); }
  function apply(w, save) {
    w = clamp(w);
    stage.style.setProperty('--side-w', w + 'px');
    bar.setAttribute('aria-valuenow', w);
    bar.setAttribute('aria-valuemin', MIN);
    bar.setAttribute('aria-valuemax', maxW());
    if (save) { try { localStorage.setItem(KEY, w); } catch (e) {} }
    refreshMap();
  }
  function current() {
    var s = document.querySelector('.env-resizable .env-side');
    return s ? s.getBoundingClientRect().width : DEF;
  }

  var saved = null;
  try { saved = parseInt(localStorage.getItem(KEY), 10); } catch (e) {}
  apply(saved > 0 ? saved : DEF, false);

  var dragging = false, raf = 0, lastX = 0;
  function onMove(e) {
    if (!dragging) return;
    lastX = e.clientX;
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var r = stage.getBoundingClientRect();
      apply(r.right - lastX, false);
    });
  }
  function onUp() {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove('env-resizing');
    bar.classList.remove('is-active');
    apply(current(), true);
  }
  bar.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    try { bar.setPointerCapture(e.pointerId); } catch (err) {}
    document.body.classList.add('env-resizing');
    bar.classList.add('is-active');
  });
  bar.addEventListener('pointermove', onMove);
  bar.addEventListener('pointerup', onUp);
  bar.addEventListener('pointercancel', onUp);
  bar.addEventListener('dblclick', function () { apply(DEF, true); });
  bar.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 80 : 24;
    if (e.key === 'ArrowLeft') { apply(current() + step, true); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { apply(current() - step, true); e.preventDefault(); }
    else if (e.key === 'Home') { apply(maxW(), true); e.preventDefault(); }
    else if (e.key === 'End') { apply(MIN, true); e.preventDefault(); }
  });
  window.addEventListener('resize', function () {
    var w = parseInt(stage.style.getPropertyValue('--side-w'), 10);
    if (w > maxW()) stage.style.setProperty('--side-w', maxW() + 'px');
  });
})();
