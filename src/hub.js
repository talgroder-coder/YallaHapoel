// The home page with every game (preview.html): live play counts and a suggestion box for the whole site.
import './hub.css';
import { submitSuggestion, savedNickname } from './leaderboard.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

const ENV = import.meta.env || {};
const URL_ = (ENV.VITE_SUPABASE_URL || SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const KEY = ENV.VITE_SUPABASE_KEY || SUPABASE_PUBLISHABLE_KEY || '';
const $ = (s) => document.querySelector(s);
const nf = (n) => Math.round(n).toLocaleString('he-IL');
const track = (name, params) => { try { if (window.yhTrack) window.yhTrack(name, params || {}); } catch (e) { /* never break the page */ } };

// ---- how many played: game_counts() in Supabase (supabase/counts.sql); the numbers in the page until it answers ----
const MONTHS = ['בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'];
function since(d) { const x = new Date(d + 'T00:00:00'); return isNaN(x) ? '' : `מאז ${x.getDate()} ${MONTHS[x.getMonth()]}`; }
function showCounts(c) {
  if (!c || !c.games) return;
  if (c.total) $('#hub-total').textContent = `${nf(c.total)} משחקים`;
  if (c.since || c.fans) $('#hub-since').textContent = ['שוחקו באתר', c.since ? since(c.since) : '', c.fans ? `· ${nf(c.fans)} אוהדים` : ''].filter(Boolean).join(' ');
  document.querySelectorAll('[data-count]').forEach((el) => {
    const n = c.games[el.dataset.count];
    if (n) el.textContent = `${nf(n)} משחקים`;
  });
}
async function loadCounts() {
  if (!URL_ || !KEY) return;
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/game_counts`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
    if (r.ok) showCounts(await r.json());
  } catch (e) { /* offline or not set up yet: the numbers already in the page stay */ }
}
// ---- A/B test: version b turns the games into a feed, one game open and the others as bars ----
// (the version is picked in index.html before the page draws; analytics.js adds it to the home visit: '/ ab:a' or '/ ab:b')
const AB = document.documentElement.getAttribute('data-ab') === 'b' ? 'b' : 'a';
function buildFeed() {
  const wrap = $('.hub-wrap'), support = $('.hub-support');
  if (!wrap || !support) return;
  const brandSub = $('.hub-brand span'); if (brandSub) brandSub.textContent = 'משחקי הפועל לכל המשפחה';
  // the suggestion button moves to the top, small and without its icon
  const sugg = $('#hub-suggest'), nav = $('.hub .nav');
  if (sugg && nav) { sugg.classList.add('top'); nav.appendChild(sugg); }
  const srcs = [$('.hub-main'), ...document.querySelectorAll('.hub-games .hub-card')].filter(Boolean);
  const feed = document.createElement('div'); feed.className = 'hub-feed';
  const items = srcs.map((src, i) => {
    const title = (src.querySelector('h1, h3') || {}).textContent || '';
    const img = src.querySelector('.pic img'), n = src.querySelector('[data-count]');
    const duel = !!src.querySelector('.pic .hub-chip.w');
    const item = document.createElement('article'); item.className = 'feed-item';
    const bar = document.createElement('button'); bar.type = 'button'; bar.className = 'feed-bar'; bar.setAttribute('aria-expanded', 'false');
    bar.innerHTML = `<img class="strip" alt="" src="${img ? img.getAttribute('src') : ''}"><span class="num">${String(i + 1).padStart(2, '0')}</span>` +
      `<span class="t"><strong></strong><small><span${n ? ` data-count="${n.dataset.count}"` : ''}></span>${duel ? ' · שחקו נגד חבר' : ''}</small></span>` +
      '<span class="chev" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4"><path d="M6 9l6 6 6-6"/></svg></span>';
    bar.querySelector('strong').textContent = title;
    bar.querySelector('small > span').textContent = n ? n.textContent : '';
    const body = document.createElement('div'); body.className = 'feed-body';
    body.appendChild(src);
    item.append(bar, body); feed.appendChild(item);
    bar.addEventListener('click', () => { open(i); track('feed_open', { game: (src.querySelector('[data-hub-game]') || {}).dataset?.hubGame || String(i + 1) }); });
    return item;
  });
  function open(k) {
    items.forEach((it, j) => { it.classList.toggle('open', j === k); it.querySelector('.feed-bar').setAttribute('aria-expanded', String(j === k)); });
    const it = items[k]; if (it && it.getBoundingClientRect().top < 0) it.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  wrap.insertBefore(feed, support);
  open(0);
}
if (AB === 'b') buildFeed();
track('ab_view', { variant: AB.toUpperCase() }); // Google Analytics only

loadCounts();

// ---- which game they picked ----
document.querySelectorAll('[data-hub-game]').forEach((a) => a.addEventListener('click', () => track('hub_play', { game: a.dataset.hubGame })));

// ---- the suggestion box ----
const dlg = $('#hub-sugg');
function openSugg() {
  $('#hub-sugg-text').value = ''; $('#hub-sugg-name').value = savedNickname() || '';
  $('#hub-sugg-msg').textContent = ''; $('#hub-sugg-msg').className = 'msg';
  $('#hub-sugg-send').disabled = false;
  dlg.hidden = false; $('#hub-sugg-text').focus();
  track('suggest_open', { from: 'home' });
}
function closeSugg() { dlg.hidden = true; $('#hub-suggest').focus(); }
async function sendSugg() {
  const message = $('#hub-sugg-text').value.trim(), msg = $('#hub-sugg-msg');
  if (message.length < 2) { msg.textContent = 'צריך לכתוב משהו'; msg.className = 'msg bad'; return; }
  $('#hub-sugg-send').disabled = true;
  try {
    await submitSuggestion({ message, stage: null, name: $('#hub-sugg-name').value.trim() || null, lang: 'he' });
    msg.textContent = 'תודה! קיבלנו. אנחנו קוראים הכל.'; msg.className = 'msg ok';
    track('suggest_sent', { from: 'home' });
    setTimeout(closeSugg, 1600);
  } catch (e) {
    msg.textContent = 'לא הצלחנו לשלוח. אפשר לנסות שוב'; msg.className = 'msg bad';
    $('#hub-sugg-send').disabled = false;
  }
}
$('#hub-suggest').addEventListener('click', openSugg);
$('#hub-sugg-send').addEventListener('click', sendSugg);
$('#hub-sugg-cancel').addEventListener('click', closeSugg);
dlg.addEventListener('click', (e) => { if (e.target === dlg) closeSugg(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlg.hidden) closeSugg(); });
