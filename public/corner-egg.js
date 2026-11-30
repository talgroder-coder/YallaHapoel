/* זריקת קרן: a hidden game on YallaHapoel.
   The big black car in the right lane of the opening scene (the closest one) opens it.
   After 30 seconds on the page it gets a ring and the game's name.
   Loaded from index.html with <script src="./corner-egg.js" defer></script> */
(function () {
  var GAME_URL = new URL('corner/', document.baseURI).href;
  var PAD = 10;
  var HINT_AFTER = 30000;
  var CAR_X = 1074.4, CAR_Y = 592.1;            // where gen/drive.py puts that car (lane 2, ground y 640)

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

  var css = document.createElement('style');
  css.textContent =
    '.corner-ring{position:fixed;z-index:40;pointer-events:none;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 3px #e2001a,0 0 18px 4px rgba(226,0,26,.75);animation:cornerPulse 1.1s ease-in-out infinite;opacity:0;transition:opacity .4s}' +
    '.corner-tag{position:fixed;z-index:41;transform:translate(-50%,-100%);background:#fff;color:#e2001a;font:900 15px/1 Heebo,Arial,sans-serif;padding:7px 12px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer;opacity:0;transition:opacity .4s}' +
    '.corner-tag::after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#fff}' +
    '.corner-on{opacity:1}' +
    '@keyframes cornerPulse{50%{transform:scale(1.1)}}' +
    '@media (prefers-reduced-motion: reduce){.corner-ring{animation:none}}';
  document.head.appendChild(css);
  var ring = document.createElement('div'); ring.className = 'corner-ring'; ring.setAttribute('aria-hidden', 'true');
  var tag = document.createElement('div'); tag.className = 'corner-tag'; tag.textContent = 'זריקת קרן 💦';
  tag.setAttribute('role', 'link'); tag.tabIndex = -1;
  document.body.appendChild(ring); document.body.appendChild(tag);

  var t0 = performance.now(), hinted = false, car = null;
  function frame(now) {
    if (!car || !car.isConnected) car = theCar();
    var r = onScreen(car);
    if (r && now - t0 > HINT_AFTER && !hinted) { hinted = true; try { window.yhTrack && window.yhTrack('corner_car_hint', {game: 'home'}); } catch (err) { /* ignore */ } }
    var show = !!(r && hinted);
    ring.classList.toggle('corner-on', show); tag.classList.toggle('corner-on', show);
    if (show) {
      ring.style.left = (r.left - 10) + 'px'; ring.style.top = (r.top - 10) + 'px';
      ring.style.width = (r.width + 20) + 'px'; ring.style.height = (r.height + 20) + 'px';
      tag.style.left = Math.max(70, Math.min(innerWidth - 70, r.left + r.width / 2)) + 'px'; tag.style.top = (r.top - 16) + 'px';
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  var going = false;
  function go(e) {
    if (going) return;
    going = true; if (e) { e.preventDefault(); e.stopPropagation(); }
    try { window.yhTrack && window.yhTrack('corner_car_caught', {game: 'home', hinted: hinted}); } catch (err) { /* ignore */ }
    var flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1020;opacity:0;transition:opacity .35s;pointer-events:none';
    document.body.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '1'; });
    setTimeout(function () { location.href = GAME_URL; }, 380);
  }
  tag.addEventListener('click', go);
  document.addEventListener('click', function (e) {
    if (going || e.target === tag || ignored(e.target)) return;
    var r = onScreen(car || theCar());
    if (inRect(r, e.clientX, e.clientY)) go(e);
  }, true);
  document.addEventListener('mousemove', function (e) {
    var r = !ignored(e.target) && onScreen(car);
    document.body.style.cursor = inRect(r, e.clientX, e.clientY) ? 'pointer' : '';
  }, {passive: true});
})();
