/* A hint for the hidden games on the home screen.
   5 seconds after the page opens, and once more 20 seconds after it opened, the screen goes dark for
   2 seconds and only the places that open a hidden game stay lit, each with a pulsing ring:
   the club logo (בעל הבית), the left black car (גלגל המזל נאחס), the red middle car (Derby Day)
   the big black car on the right (זריקת קרן) and the stadium on the horizon (להביא לך משהו?). Nothing more after that.
   It is skipped when the home screen is not the one showing (a game, a dialog or a table on top).
   Loaded from index.html with <script src="./spot-hint.js" defer></script> */
(function () {
  var TIMES = [5000, 20000];        // ms from when the page opened
  var SHOW = 2000;                  // how long the dark lasts
  var PAD = 10;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';

  function cars() {
    var out = [], arts = document.querySelectorAll('svg.drive-art');
    for (var i = 0; i < arts.length; i++) {
      var r = arts[i].getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var cs = arts[i].querySelectorAll('.fan-car');
      for (var j = 0; j < cs.length; j++) out.push(cs[j]);
    }
    return out;
  }
  function at(list, x, y) {
    for (var i = 0; i < list.length; i++) {
      var m = /translate\(\s*([\d.]+)[\s,]+([\d.]+)/.exec(list[i].getAttribute('transform') || '');
      if (m && Math.abs(parseFloat(m[1]) - x) < 2 && Math.abs(parseFloat(m[2]) - y) < 2) return list[i];
    }
    return null;
  }
  function derbyCar(list) {
    var best = null, bestScale = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].__egg) return list[i];
      var m = /translate\(\s*([\d.]+)[\s,]+([\d.]+)\s*\)\s*scale\(\s*([\d.]+)/.exec(list[i].getAttribute('transform') || '');
      if (m && Math.abs(parseFloat(m[1]) - 800) < 2 && parseFloat(m[3]) > bestScale) { bestScale = parseFloat(m[3]); best = list[i]; }
    }
    return best;
  }
  function homeShowing() {
    var home = document.getElementById('home');
    if (!home || home.classList.contains('hidden') || document.hidden) return false;
    var el = document.elementFromPoint(innerWidth / 2, innerHeight / 3);
    return !!(el && el.closest && el.closest('#home'));        // nothing on top of it
  }
  // a car's box: the car itself, so the ring is centred on it
  function boxOf(el) {
    if (!el.classList || !el.classList.contains('fan-car')) return el.getBoundingClientRect();
    var l = Infinity, t = Infinity, r = -Infinity, b = -Infinity, kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      // only the car itself (body, windows, wheels, plate): not its shadow, nor the fans' scarves hanging below
      if (!/^(path|rect)$/i.test(k.tagName) || !k.getAttribute('fill') || k.getAttribute('fill') === 'none') continue;
      var q = k.getBoundingClientRect();
      if (!q.width && !q.height) continue;
      l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    }
    if (l === Infinity) return el.getBoundingClientRect();
    return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t, car: true };  // wider ring: the fans' arms stick out
  }
  function farStadium() {           // the stadium on the horizon (להביא לך משהו?)
    var all = document.querySelectorAll('svg.drive-art .stadium-far');
    for (var i = 0; i < all.length; i++) { var r = all[i].getBoundingClientRect(); if (r.width && r.height) return all[i]; }
    return null;
  }
  function spots() {
    var list = cars(), els = [document.querySelector('.brand-logo'), at(list, 697.7, 487.1), derbyCar(list), at(list, 1074.4, 592.1), farStadium()];
    var out = [];
    for (var i = 0; i < els.length; i++) {
      if (!els[i]) continue;
      var r = boxOf(els[i]);
      if (r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight) out.push(r);
    }
    return out;
  }
  function show() {
    if (!homeShowing()) return;
    var rs = spots();
    if (!rs.length) return;
    var W = document.documentElement.clientWidth || innerWidth, H = innerHeight;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.style.cssText = 'position:fixed;left:0;top:0;width:' + W + 'px;height:' + H + 'px;z-index:40;pointer-events:none;opacity:0;transition:opacity .45s ease';
    var holes = '', rings = '';
    rs.forEach(function (r) {
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, rx = r.width / 2 + PAD + (r.car ? r.width * 0.18 : 0), ry = r.height / 2 + PAD;
      holes += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#000" filter="url(#yhSpotSoft)"/>';
      rings += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="none" stroke="#fff" stroke-width="2" opacity=".85">' +
        (reduce ? '' : '<animate attributeName="stroke-width" values="2;5;2" dur="1s" repeatCount="indefinite"/><animate attributeName="opacity" values=".85;.45;.85" dur="1s" repeatCount="indefinite"/>') + '</ellipse>';
    });
    svg.innerHTML = '<defs><filter id="yhSpotSoft"><feGaussianBlur stdDeviation="4"/></filter><mask id="yhSpotMask"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + holes + '</mask></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="rgba(5,5,10,.84)" mask="url(#yhSpotMask)"/>' + rings;
    document.body.appendChild(svg);
    requestAnimationFrame(function () { requestAnimationFrame(function () { svg.style.opacity = '1'; }); });
    setTimeout(function () { svg.style.opacity = '0'; setTimeout(function () { svg.remove(); }, 500); }, SHOW);
    try { if (window.gtag) gtag('event', 'hidden_games_hint'); } catch (e) { /* ignore */ }
  }
  var t0 = (window.performance && performance.timeOrigin) ? Date.now() - performance.now() : Date.now();
  TIMES.forEach(function (ms) { setTimeout(show, Math.max(0, ms - (Date.now() - t0))); });
})();
