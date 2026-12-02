/* בעל הבית: the club logo at the top right of the home page opens the owner game (/owner/).
   No label: only a pointer cursor and a small lift on hover. A tap fades the page and goes.
   Loaded from index.html with <script src="./owner-egg.js" defer></script> */
(function () {
  var GAME_URL = new URL('owner/', document.baseURI).href;
  var going = false;
  function hook(logo) {
    if (!logo || logo.dataset.ownerEgg) return;
    logo.dataset.ownerEgg = '1';
    logo.style.cursor = 'pointer';
    logo.style.transition = 'transform .15s ease';
    logo.addEventListener('mouseenter', function () { logo.style.transform = 'scale(1.08)'; });
    logo.addEventListener('mouseleave', function () { logo.style.transform = ''; });
    logo.addEventListener('click', function (e) {
      if (going) return;
      going = true; e.preventDefault(); e.stopPropagation();
      try { window.yhTrack && window.yhTrack('owner_logo', {game: 'home'}); } catch (err) { /* ignore */ }
      var flash = document.createElement('div');
      flash.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#05070b;opacity:0;transition:opacity .35s;pointer-events:none';
      document.body.appendChild(flash);
      requestAnimationFrame(function () { flash.style.opacity = '1'; });
      setTimeout(function () { location.href = GAME_URL; }, 380);
    });
  }
  function init() { document.querySelectorAll('.brand-logo').forEach(hook); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
