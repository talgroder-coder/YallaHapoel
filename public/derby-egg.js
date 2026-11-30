/* Derby Day: a hidden game on YallaHapoel.
   Tap the red car driving in the middle lane on the opening screen, and the game opens.
   Loaded from index.html with <script src="./derby-egg.js" defer></script> */
(function () {
  var GAME_URL = new URL('derby-day/', document.baseURI).href;
  var PAD = 14;                       // extra pixels around the car, so a finger can hit it

  // the middle car: the biggest of the cars driving in the centre lane (x = 800 in the drawing)
  function middleCar() {
    var best = null, bestScale = 0;
    var arts = document.querySelectorAll('svg.drive-art');
    for (var i = 0; i < arts.length; i++) {
      var r = arts[i].getBoundingClientRect();
      if (!r.width || !r.height) continue;            // this drawing is not on screen
      var cars = arts[i].querySelectorAll('.fan-car');
      for (var j = 0; j < cars.length; j++) {
        var m = /translate\(\s*([\d.]+)[\s,]+[\d.]+\s*\)\s*scale\(\s*([\d.]+)/.exec(cars[j].getAttribute('transform') || '');
        if (!m || Math.abs(parseFloat(m[1]) - 800) > 2) continue;
        var sc = parseFloat(m[2]);
        if (sc > bestScale) { bestScale = sc; best = cars[j]; }
      }
    }
    return best;
  }
  function hit(x, y) {
    var car = middleCar(); if (!car) return false;
    var r = car.getBoundingClientRect();
    if (!r.width) return false;
    return x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD;
  }
  function ignored(el) {
    return el && el.closest && el.closest('button, a, input, textarea, select, label, [role="button"], form, nav, dialog, .modal-card');
  }
  var going = false;
  document.addEventListener('click', function (e) {
    if (going || ignored(e.target) || !hit(e.clientX, e.clientY)) return;
    going = true; e.preventDefault(); e.stopPropagation();
    var flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#e30613;opacity:0;transition:opacity .35s;pointer-events:none';
    document.body.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '1'; });
    setTimeout(function () { location.href = GAME_URL; }, 380);
  }, true);
  // on a computer, the cursor turns into a hand over the car, the only hint there is
  document.addEventListener('mousemove', function (e) {
    var on = !ignored(e.target) && hit(e.clientX, e.clientY);
    document.documentElement.style.cursor = on ? 'pointer' : '';
  }, {passive: true});
})();
