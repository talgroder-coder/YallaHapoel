// YallaHapoel.com measurement: Google Analytics 4 + our own live event log (Supabase, for /stats/).
// Pages report game moments with window.yhTrack(name, params). Everything is anonymous:
// a random player id kept on this device and a random id for this visit. No names, no IPs.
//
// Events (params.game is 'acharaich', 'derby', 'corner', 'owner', 'true_friend' or 'home'):
//   visit          a page opened                     (sent here, automatically)
//   game_start     a game began
//   stage          a round / mission ended           stage: number, result
//   game_end       a game reached its end screen     duration_s, won, stopped_at, score
//   game_abandon   left the page in the middle of a game (sent here)    stage reached
//   play_again     the "play again" button
//   score_saved    a score went to the leaderboard
//   board_open, howto_open, support_click (ultras / wiki / amuta), share_click (share menu / copied link)   (sent here)
//   car_hint, car_caught                             the hidden Derby Day car
//   corner_car_hint, corner_car_caught               the black car that opens זריקת קרן (game 'corner')
//   owner_logo                                       the club logo that opens בעל הבית (game 'home')
//   owner_fake     a fake error on the good option   stage: number (game 'owner')
//   owner_suggest  a suggestion sent from בעל הבית's end screen
//   duel_create (from), duel_invite (method), duel_join, duel_again   ראש בראש at /duel/ (game 'duel')
(function () {
  var GA_ID = 'G-ZB0ECHPJ5P';
  var SB_URL = 'https://sphylbpcfxfiivzajpdu.supabase.co', SB_KEY = 'sb_publishable_mPRJs91szPHamdVLkOXajw_n5Ud4f9J';
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var page = /\/derby-day\//.test(location.pathname) ? 'derby' : /\/corner\//.test(location.pathname) ? 'corner' : /\/owner\//.test(location.pathname) ? 'owner' : /\/wheel\//.test(location.pathname) ? 'wheel' : /\/true-friend\//.test(location.pathname) ? 'true_friend' : /\/duel\//.test(location.pathname) ? 'duel' : 'home';

  function uuid() { try { return crypto.randomUUID(); } catch (e) { return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); }); } }
  function stored(store, key) { try { var v = store.getItem(key); if (!v) { v = uuid(); store.setItem(key, v); } return v; } catch (e) { return uuid(); } }
  var player = stored(localStorage, 'yhPlayer'), session = stored(sessionStorage, 'yhSession');
  var device = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop';
  function source() {
    var q = new URLSearchParams(location.search), s = q.get('utm_source') || q.get('src');
    if (s) return s.toLowerCase().slice(0, 20);
    var r = document.referrer;
    if (!r) return 'direct';
    try { var h = new URL(r).hostname; } catch (e) { return 'other'; }
    if (h === location.hostname) return 'internal';
    if (/whatsapp|wa\.me/.test(h)) return 'whatsapp';
    if (/instagram/.test(h)) return 'instagram';
    if (/facebook|fb\./.test(h)) return 'facebook';
    if (/t\.co$|twitter|x\.com/.test(h)) return 'x';
    if (/google\./.test(h)) return 'google';
    if (/tiktok/.test(h)) return 'tiktok';
    return h.replace(/^www\./, '').slice(0, 20);
  }
  var src = source();

  // ---------- Google Analytics ----------
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  if (!local) {
    window.gtag = window.gtag || gtag;
    gtag('js', new Date());
    gtag('config', GA_ID);
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  // ---------- our live log ----------
  function log(name, game, value, label) {
    if (local) return;
    try {
      fetch(SB_URL + '/rest/v1/rpc/log_event', {
        method: 'POST', keepalive: true,
        headers: {apikey: SB_KEY, 'Content-Type': 'application/json'},
        body: JSON.stringify({p_name: name, p_game: game, p_player: player, p_session: session,
          p_value: value == null || isNaN(value) ? null : Math.round(value), p_label: label == null ? null : String(label), p_source: src, p_device: device})
      }).catch(function () {});
    } catch (e) { /* never break a page */ }
  }

  // a game in progress, so leaving mid-game can be counted
  var live = null;
  window.yhTrack = function (name, params) {
    params = params || {};
    var game = params.game || page;
    try { if (!local) gtag('event', name, params); } catch (e) { /* ignore */ }
    if (name === 'game_start') { live = {game: game, stage: 0}; log('game_start', game); }
    else if (name === 'stage') { if (live) live.stage = params.stage; log('stage', game, params.stage, params.result); }
    else if (name === 'game_end') {
      live = null;
      log('game_end', game, params.duration_s, params.won === true ? 'won' : params.stopped_at != null ? 'caught@' + params.stopped_at : 'done');
    }
    else if (name === 'play_again' || name === 'score_saved' || name === 'car_hint') log(name, game);
    else if (name === 'car_caught') log('car_caught', 'home', null, params.hinted ? 'hinted' : 'early');
    else if (name === 'corner_car_hint') log('corner_car_hint', 'home');
    else if (name === 'corner_car_caught') log('corner_car_caught', 'home', null, params.hinted ? 'hinted' : 'early');
    else if (name === 'owner_logo') log('owner_logo', 'home');
    else if (name === 'owner_fake') log('owner_fake', 'owner', params.stage);
    else if (name === 'owner_suggest') log('owner_suggest', 'owner');
    else if (name === 'owner_share') log('share_click', 'owner', null, params.method);
    else if (name === 'wheel_share') log('share_click', 'wheel', null, params.method);
    else if (name === 'derby_share') log('share_click', 'derby', null, params.method);
    else if (name === 'true_friend_share') log('share_click', 'true_friend', null, params.method);
    else if (name === 'wheel_hint' || name === 'wheel_bone' || name === 'wheel_swap') log(name, 'wheel', params.stage);
    else if (name === 'wheel_double') log('wheel_double', 'wheel', params.stage, params.result);
    else if (name === 'wheel_suggest') log('wheel_suggest', 'wheel');
    else if (name === 'duel_create') log('duel_create', 'duel', null, params.from);
    else if (name === 'duel_invite') log('duel_invite', 'duel', null, params.method);
    else if (name === 'duel_join' || name === 'duel_again') log(name, 'duel', params.round);
    else if (name === 'promo_click') log('promo_click', page, null, params.where);
    else if (name === 'owner_news_shown') log('owner_news_shown', 'owner');
    else if (name === 'owner_news_close') log('owner_news_close', 'owner', null, params.how);
  };
  addEventListener('pagehide', function () { if (live) { log('game_abandon', live.game, live.stage); live = null; } });

  // clicks the site doesn't report itself
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var a = t.closest('a.btn-support');
    if (a) {
      var label = /grow\.link/.test(a.href) ? 'ultras' : /paypal|red-fans/.test(a.href) ? 'wiki' : /amuta/.test(a.href) ? 'amuta' : 'other';
      log('support_click', 'home', null, label);
      try { if (!local) gtag('event', 'support_click', {target: label}); } catch (err) { /* ignore */ }
      return;
    }
    var act = t.closest('[data-action]');
    if (act && act.dataset.action === 'leaderboard') log('board_open', page === 'derby' ? 'derby' : 'acharaich');
    if (act && act.dataset.action === 'howto') log('howto_open', 'acharaich');
  }, true);

  // the "שתפו בוואטסאפ" button: the phone's own share menu (any app), or copy the link where there is none
  function wireShare() {
    var b = document.getElementById('share-btn'); if (!b) return;
    var label = b.querySelector('span'), url = location.origin + '/?src=share';
    var msg = 'ראית את הדבר הזה כבר? גאוני.';
    var data = {title: 'אחרייך הפועל!', text: msg, url: url};
    function flash(t) { var old = label.textContent; label.textContent = t; b.classList.add('done'); setTimeout(function () { label.textContent = old; b.classList.remove('done'); }, 1800); }
    b.addEventListener('click', function () {
      // every tap on the button, whether or not the person then picks an app
      try { if (!local) gtag('event', 'share_button_click', {location: 'home', method: navigator.share ? 'menu' : 'copy'}); } catch (e) { /* ignore */ }
      if (navigator.share) {
        navigator.share(data).then(function () { log('share_click', 'home', null, 'menu'); try { if (!local) gtag('event', 'share', {method: 'menu'}); } catch (e) {} }).catch(function () {});
        return;
      }
      var full = msg + '\n' + url;
      var done = function () { flash('הקישור הועתק'); log('share_click', 'home', null, 'copy'); try { if (!local) gtag('event', 'share', {method: 'copy'}); } catch (e) {} };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(full).then(done, function () { prompt('העתיקו את הקישור:', url); });
      else prompt('העתיקו את הקישור:', url);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireShare); else wireShare();

  // the home page A/B test (index.html sets data-ab): the version rides on the visit, e.g. '/ ab:b'
  var ab = location.pathname === '/' && document.documentElement.getAttribute('data-ab');
  log('visit', page, null, location.pathname.slice(0, 30) + (ab ? ' ab:' + ab : ''));
})();
