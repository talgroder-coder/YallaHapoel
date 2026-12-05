// Until midnight (Israel) on 2026-12-05: a visitor who opens a hidden game straight from an outside link goes to the
// home page first, so they discover all the games. Not for head-to-head links (?c=ROOM, src=duel_*), and not for moves
// inside the site (the cars, the logo, the banners), which come with this site as the referrer.
(function () {
  try {
    if (Date.now() >= Date.parse('2026-12-06T00:00:00+02:00')) return;
    var q = new URLSearchParams(location.search), src = q.get('src') || '';
    if (q.get('c') || /^duel_/.test(src)) return;
    var ref = ''; try { ref = document.referrer ? new URL(document.referrer).origin : ''; } catch (e) { /* ignore */ }
    if (ref === location.origin) return;
    var game = (location.pathname.split('/')[1] || '').replace('-day', '');
    location.replace('/?src=redirect_' + game);
  } catch (e) { /* never block the game */ }
})();
