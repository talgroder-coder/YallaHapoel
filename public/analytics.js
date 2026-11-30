// Google Analytics 4 for YallaHapoel.com and its games (property "YallaHapoel", stream yallahapoel.com).
// Pages call window.yhTrack('event_name', {params}) for game events; page views, scrolls and
// outbound clicks (the donate / join buttons) are measured automatically by GA4.
(function () {
  var ID = 'G-ZB0ECHPJ5P';
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { window.yhTrack = function () {}; return; }   // no test traffic
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag('js', new Date());
  gtag('config', ID);
  var s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);
  window.yhTrack = function (name, params) { try { gtag('event', name, params || {}); } catch (e) { /* never break a game */ } };
})();
