/* True Friend (להביא לך משהו?): a hidden game on YallaHapoel.
   The small stadium on the horizon of the opening scene (Bloomfield, with the red flag) opens it.
   No label: only a pointer cursor over it on a computer. A tap fades the page and goes.
   Loaded from index.html with <script src="./true-friend-egg.js" defer></script> */
(function () {
  var GAME_URL = new URL('true-friend/', document.baseURI).href;
  var PAD = 14;                       // extra pixels around the stadium, so a finger can hit it

  function theStadium() {
    var all = document.querySelectorAll('svg.drive-art .stadium-far');
    for (var i = 0; i < all.length; i++) {
      var r = all[i].getBoundingClientRect();
      if (r.width && r.height) return all[i];
    }
    return null;
  }
  function onScreen(el) {
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (!r.width) return null;
    var x0 = Math.max(0, r.left), x1 = Math.min(innerWidth, r.right), y0 = Math.max(0, r.top), y1 = Math.min(innerHeight, r.bottom);
    if (x1 - x0 < 8 || y1 - y0 < 8) return null;
    var hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    if (!hit || !hit.closest || !hit.closest('#home')) return null;   // a dialog or another screen is on top
    return r;
  }
  function inRect(r, x, y) { return r && x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD; }
  function ignored(el) {
    return el && el.closest && el.closest('button, a, input, textarea, select, label, [role="button"], form, nav, dialog, .modal-card');
  }

  var going = false;
  function go(e) {
    if (going) return;
    going = true; if (e) { e.preventDefault(); e.stopPropagation(); }
    try { window.yhTrack && window.yhTrack('true_friend_stadium', {game: 'home'}); } catch (err) { /* ignore */ }
    var flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#D2161E;opacity:0;transition:opacity .35s;pointer-events:none';
    document.body.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '1'; });
    setTimeout(function () { location.href = GAME_URL; }, 380);
  }
  document.addEventListener('click', function (e) {
    if (going || ignored(e.target)) return;
    if (inRect(onScreen(theStadium()), e.clientX, e.clientY)) go(e);
  }, true);
  document.addEventListener('mousemove', function (e) {
    var r = !ignored(e.target) && onScreen(theStadium());
    if (inRect(r, e.clientX, e.clientY)) document.body.style.cursor = 'pointer';   // (corner-egg.js clears it elsewhere)
  }, {passive: true});
})();
