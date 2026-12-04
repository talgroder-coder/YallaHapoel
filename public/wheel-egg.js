/* גלגל המזל של הפועל: a hidden game on YallaHapoel.
   The black car in the left lane of the opening scene opens it.
   No ring and no label: this one stays secret. Only a pointer cursor over the car on a computer.
   Loaded from index.html with <script src="./wheel-egg.js" defer></script> */
(function () {
  var GAME_URL = new URL('wheel/?src=home_car', document.baseURI).href;
  var PAD = 3;                                  // small: the red Derby car is right next to it
  var CAR_X = 697.7, CAR_Y = 487.1;             // where gen/drive.py puts that car (left lane)

  function theCar() {
    var arts = document.querySelectorAll('svg.drive-art'), best = null;
    for (var i = 0; i < arts.length; i++) {
      var r = arts[i].getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var cars = arts[i].querySelectorAll('.fan-car');
      for (var j = 0; j < cars.length; j++) {
        var m = /translate\(\s*([\d.]+)[\s,]+([\d.]+)/.exec(cars[j].getAttribute('transform') || '');
        if (m && Math.abs(parseFloat(m[1]) - CAR_X) < 2 && Math.abs(parseFloat(m[2]) - CAR_Y) < 2) best = cars[j];
      }
    }
    return best;
  }
  function onScreen(car) {
    if (!car) return null;
    var r = car.getBoundingClientRect();
    if (!r.width) return null;
    var x0 = Math.max(0, r.left), x1 = Math.min(innerWidth, r.right), y0 = Math.max(0, r.top), y1 = Math.min(innerHeight, r.bottom);
    if (x1 - x0 < 12 || y1 - y0 < 12) return null;                    // (on a phone the car is partly off screen)
    var el = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    if (!el || !el.closest || !el.closest('#home')) return null;      // a dialog or another screen is on top
    return r;
  }
  function inRect(r, x, y) { return r && x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD; }
  function ignored(el) {
    return el && el.closest && el.closest('button, a, input, textarea, select, label, [role="button"], form, nav, dialog, .modal-card');
  }

  var car = null, mine = false;
  var going = false;
  function go(e) {
    if (going) return;
    going = true; if (e) { e.preventDefault(); e.stopPropagation(); }
    try { window.gtag && gtag('event', 'wheel_car_caught'); } catch (err) { /* ignore */ }
    var flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1020;opacity:0;transition:opacity .35s;pointer-events:none';
    document.body.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '1'; });
    setTimeout(function () { location.href = GAME_URL; }, 380);
  }
  document.addEventListener('click', function (e) {
    if (going || ignored(e.target)) return;
    var r = onScreen(car || theCar());
    if (inRect(r, e.clientX, e.clientY)) go(e);
  }, true);
  document.addEventListener('mousemove', function (e) {
    if (!car || !car.isConnected) car = theCar();
    var r = !ignored(e.target) && onScreen(car), over = inRect(r, e.clientX, e.clientY);
    // the other hidden cars set the cursor too: only touch it when it is about this car
    if (over) { document.body.style.cursor = 'pointer'; mine = true; } else if (mine) { document.body.style.cursor = ''; mine = false; }
  }, {passive: true});
})();
