// A banner that invites players to גלגל המזל נאחס. Put <a class="wpromo" data-promo="WHERE" href="…/wheel/?src=promo_WHERE"></a>
// anywhere; this fills it in, adds its style once, and counts the clicks (promo_click, label WHERE).
(function () {
  var css = '.wpromo{display:flex;align-items:center;gap:12px;width:100%;max-width:440px;box-sizing:border-box;text-decoration:none;color:#fff;' +
    'background:linear-gradient(120deg,#3a0d16,#14070b 70%);border:1.5px solid rgba(226,0,26,.75);border-radius:16px;padding:10px 12px;text-align:right;' +
    'box-shadow:0 8px 22px rgba(0,0,0,.35);font-family:Heebo,system-ui,sans-serif;direction:rtl;-webkit-tap-highlight-color:transparent}' +
    '.wpromo:hover{border-color:#ff3b48}.wpromo:active{transform:scale(.98)}' +
    '.wpromo .wpw{flex:none;width:52px;height:52px;display:block;background:none;overflow:visible;animation:wpspin 9s linear infinite}' +
    '.wpromo .wpt{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.2}' +
    'a.wpromo.wpromo small{font-size:12px;font-weight:800;color:#ff8a94}a.wpromo.wpromo b{font-size:18px;font-weight:900;color:#fff;white-space:nowrap}' +
    'a.wpromo.wpromo em{font-style:normal;font-size:13px;color:#e3cfd3;margin-top:2px}' +
    '.wpromo .wpgo{flex:none;background:#E2001A;color:#fff;border-radius:999px;padding:8px 14px;font-weight:900;font-size:15px}' +
    '@keyframes wpspin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.wpromo .wpw{animation:none}}';
  var cols = ['#E2001A', '#fff', '#111', '#B80015', '#000', '#fff', '#E2001A', '#111', '#fff', '#6b7280', '#B80015', '#fff'];
  var wheel = '<svg class="wpw" viewBox="-50 -50 100 100" aria-hidden="true">';
  cols.forEach(function (c, i) {
    var a0 = (i * 30 - 90) * Math.PI / 180, a1 = ((i + 1) * 30 - 90) * Math.PI / 180;
    wheel += '<path d="M0 0L' + (49 * Math.cos(a0)).toFixed(1) + ' ' + (49 * Math.sin(a0)).toFixed(1) + 'A49 49 0 0 1 ' + (49 * Math.cos(a1)).toFixed(1) + ' ' + (49 * Math.sin(a1)).toFixed(1) + 'Z" fill="' + c + '" stroke="#3a0d16" stroke-width=".8"/>';
  });
  wheel += '<circle r="48" fill="none" stroke="#E2001A" stroke-width="2.5"/><circle r="12" fill="#fff" stroke="#E2001A" stroke-width="2"/><circle r="5" fill="#E2001A"/></svg>';
  function fill() {
    var list = document.querySelectorAll('a.wpromo:not([data-done])');
    if (list.length && !document.getElementById('wpromo-css')) { var st = document.createElement('style'); st.id = 'wpromo-css'; st.textContent = css; document.head.appendChild(st); }
    Array.prototype.forEach.call(list, function (a) {
      a.setAttribute('data-done', '1');
      a.innerHTML = wheel + '<span class="wpt"><small>משחק חדש</small><b>גלגל המזל נאחס</b><em>שמות שכל אוהד מכיר. אפשר גם מול חבר.</em></span><span class="wpgo">לשחק ←</span>';
      a.setAttribute('aria-label', 'משחק חדש: גלגל המזל נאחס');
      a.addEventListener('click', function () { try { window.yhTrack && window.yhTrack('promo_click', {where: a.getAttribute('data-promo')}); } catch (e) { /* ignore */ } });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();
