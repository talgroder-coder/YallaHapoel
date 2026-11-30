/* Derby Day: a hidden game on YallaHapoel.
   The red car in the middle lane of the opening scene opens it. The car keeps pulling away and
   dropping back, fast then slow, and after 15 seconds it gets a ring and "Catch Me If You Can".
   Loaded from index.html with <script src="./derby-egg.js" defer></script> */
(function () {
  var GAME_URL = new URL('derby-day/', document.baseURI).href;
  var PAD = 14;                        // extra pixels around the car, so a finger can hit it
  var HINT_AFTER = 15000;              // ms before the car is marked
  var LANE_X = 800, BASE_Y = 477, BASE_S = 0.2415, PER_Y = 0.0047;   // the car's place in the drawing
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the middle car: the biggest car in the centre lane of the drawing that is on screen
  function middleCar() {
    var best = null, bestScale = 0;
    var arts = document.querySelectorAll('svg.drive-art');
    for (var i = 0; i < arts.length; i++) {
      var r = arts[i].getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var cars = arts[i].querySelectorAll('.fan-car');
      for (var j = 0; j < cars.length; j++) {
        var c = cars[j];
        if (c.__egg) return c;                         // already taken over
        var m = /translate\(\s*([\d.]+)[\s,]+([\d.]+)\s*\)\s*scale\(\s*([\d.]+)/.exec(c.getAttribute('transform') || '');
        if (!m || Math.abs(parseFloat(m[1]) - LANE_X) > 2) continue;
        var sc = parseFloat(m[3]);
        if (sc > bestScale && Math.abs(parseFloat(m[2]) - BASE_Y) < 3) { bestScale = sc; best = c; }
      }
    }
    if (best) best.__egg = true;
    return best;
  }
  function onScreen(car) {
    var r = car.getBoundingClientRect();
    if (!r.width) return null;
    var el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!el || !el.closest || !el.closest('#home')) return null;     // a dialog or another screen is on top
    return r;
  }
  function inRect(r, x, y) { return r && x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD; }
  function ignored(el) {
    return el && el.closest && el.closest('button, a, input, textarea, select, label, [role="button"], form, nav, dialog, .modal-card');
  }

  // ---------- the hint: a ring around the car and a title above it ----------
  var css = document.createElement('style');
  css.textContent =
    '.egg-ring{position:fixed;z-index:40;pointer-events:none;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 3px #e2001a,0 0 18px 4px rgba(226,0,26,.75);animation:eggPulse 1.1s ease-in-out infinite;opacity:0;transition:opacity .4s}' +
    '.egg-tag{position:fixed;z-index:41;transform:translate(-50%,-100%);background:#fff;color:#e2001a;font:900 15px/1 "Barlow Condensed",Heebo,Arial,sans-serif;letter-spacing:.02em;padding:7px 12px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer;opacity:0;transition:opacity .4s;direction:ltr}' +
    '.egg-tag::after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#fff}' +
    '.egg-on{opacity:1}' +
    '@keyframes eggPulse{50%{transform:scale(1.12)}}' +
    '@media (prefers-reduced-motion: reduce){.egg-ring{animation:none}}';
  document.head.appendChild(css);
  var ring = document.createElement('div'); ring.className = 'egg-ring'; ring.setAttribute('aria-hidden', 'true');
  var tag = document.createElement('div'); tag.className = 'egg-tag'; tag.textContent = 'Catch Me If You Can';
  tag.setAttribute('role', 'link'); tag.tabIndex = -1;
  document.body.appendChild(ring); document.body.appendChild(tag);

  // ---------- the drive: pulls away, drops back, fast then slow ----------
  var car = null, t0 = performance.now(), last = t0, phase = 0, hinted = false;
  function frame(now) {
    if (!car || !car.isConnected) car = middleCar();
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (car) {
      var t = (now - t0) / 1000, y = BASE_Y;
      if (!reduce) {
        var surge = 0.5 + 0.5 * Math.sin(t * 0.45);
        phase += dt * (0.5 + 2.4 * surge * surge);
        y = BASE_Y + 3 + 13 * Math.sin(phase);
      }
      car.setAttribute('transform', 'translate(' + LANE_X + ' ' + y.toFixed(1) + ') scale(' + (BASE_S + (y - BASE_Y) * PER_Y).toFixed(4) + ')');
      var r = onScreen(car);
      if (r && now - t0 > HINT_AFTER && !hinted) { hinted = true; try { window.yhTrack && window.yhTrack('car_hint', {game: 'home'}); } catch (err) { /* ignore */ } }
      var show = !!(r && hinted);
      ring.classList.toggle('egg-on', show); tag.classList.toggle('egg-on', show);
      if (show) {
        var w = r.width + 22, h = r.height + 22;
        ring.style.left = (r.left - 11) + 'px'; ring.style.top = (r.top - 11) + 'px';
        ring.style.width = w + 'px'; ring.style.height = h + 'px';
        tag.style.left = (r.left + r.width / 2) + 'px'; tag.style.top = (r.top - 18) + 'px';
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- catching it ----------
  var going = false;
  function go(e) {
    if (going) return;
    going = true; if (e) { e.preventDefault(); e.stopPropagation(); }
    try { window.yhTrack && window.yhTrack('car_caught', {game: 'home', hinted: hinted}); } catch (err) { /* ignore */ }
    var flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#e30613;opacity:0;transition:opacity .35s;pointer-events:none';
    document.body.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '1'; });
    setTimeout(function () { location.href = GAME_URL; }, 380);
  }
  tag.addEventListener('click', go);
  document.addEventListener('click', function (e) {
    if (going || e.target === tag || ignored(e.target)) return;
    var c = car || middleCar(), r = c && onScreen(c);
    if (inRect(r, e.clientX, e.clientY)) go(e);
  }, true);
  // on a computer, the cursor turns into a hand over the car
  document.addEventListener('mousemove', function (e) {
    var c = car, r = c && !ignored(e.target) && onScreen(c);
    document.documentElement.style.cursor = inRect(r, e.clientX, e.clientY) ? 'pointer' : '';
  }, {passive: true});
})();
