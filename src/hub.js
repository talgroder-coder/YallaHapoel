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
