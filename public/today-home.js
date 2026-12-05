// Until midnight (Israel) on 2026-12-05: a visitor who opens a hidden game straight from an outside link goes to the
// home page first, so they discover all the games. Only a clean link (yallahapoel.com/owner/) is sent there: any link with
// something after the address (?share=…, ?c=ROOM, #…) opens the game itself, and so do moves inside the site.
(function () {
  try {
    if (Date.now() >= Date.parse('2026-12-06T00:00:00+02:00')) return;
    if (location.search.length > 1 || location.hash.length > 1) return;
    var ref = ''; try { ref = document.referrer ? new URL(document.referrer).origin : ''; } catch (e) { /* ignore */ }
    if (ref === location.origin) return;
    var game = (location.pathname.split('/')[1] || '').replace('-day', '');
    location.replace('/?src=redirect_' + game);
  } catch (e) { /* never block the game */ }
})();
