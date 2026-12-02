// Shared leaderboard on Supabase (plain REST, no SDK).
// Turned on by two build settings: VITE_SUPABASE_URL and VITE_SUPABASE_KEY
// (the project's public "anon" / "publishable" key; it is meant to be public,
// the table's row level security decides what it may do: read and add only).

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

const ENV = import.meta.env || {}; // undefined outside Vite (unit tests)
// Accept the project URL with or without the /rest/v1/ ending.
const URL_ = (ENV.VITE_SUPABASE_URL || SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const KEY = ENV.VITE_SUPABASE_KEY || SUPABASE_PUBLISHABLE_KEY || '';
const PLAYER = 'yh:player';
const NICK = 'yh:nick';

export const leaderboardOn = () => Boolean(URL_ && KEY);

const headers = (extra = {}) => ({ apikey: KEY, ...extra });

/** Random id for this browser, so "you" can be highlighted in the table. */
export function playerId() {
  try {
    let id = localStorage.getItem(PLAYER);
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
        });
      localStorage.setItem(PLAYER, id);
    }
    return id;
  } catch {
    return '00000000-0000-4000-8000-000000000000';
  }
}

export function savedNickname() {
  try { return localStorage.getItem(NICK) || ''; } catch { return ''; }
}

/** Trim, collapse spaces, cut to 20 characters. Empty string if nothing usable. */
export function cleanNickname(raw) {
  return String(raw || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

/** Start of the period in ISO time: 'today' = local midnight, 'week' = 7 days ago, 'all' = null. */
export function periodStart(period, now = new Date()) {
  if (period === 'today') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }
  if (period === 'week') return new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
  return null;
}

// The fan_club column is newer than the table: if the database doesn't have it
// yet, save and read without it instead of failing.
let hasClubColumn = true;

// A one-time game ticket from the server (start_hapoel_game). Scores are only accepted with one.
let gameTicket = null;
export async function startGame() {
  gameTicket = null;
  try { window.yhTrack && window.yhTrack('game_start', { game: 'acharaich' }); } catch { /* ignore */ }
  if (!leaderboardOn()) return;
  try {
    const res = await fetch(`${URL_}/rest/v1/rpc/start_hapoel_game`, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ p_player: playerId() }),
    });
    if (res.ok) gameTicket = await res.json();
  } catch { /* offline: the score just won't be saved */ }
}

export async function submitScore({ nickname, points, correct, rounds, league, fanClub }) {
  try { window.yhTrack && window.yhTrack('score_saved', { game: 'acharaich', points, correct, rounds }); } catch { /* ignore */ }
  const nick0 = cleanNickname(nickname);
  if (nick0 && gameTicket) {
    const res = await fetch(`${URL_}/rest/v1/rpc/submit_hapoel_score`, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ p_game: gameTicket, p_nickname: nick0, p_points: points, p_correct: correct, p_rounds: rounds }),
    });
    gameTicket = null;
    try { localStorage.setItem(NICK, nick0); } catch { /* private mode */ }
    if (res.ok) return;
    throw new Error(`save ${res.status}`);
  }
  const nick = cleanNickname(nickname);
  if (!nick) throw new Error('nickname');
  try { localStorage.setItem(NICK, nick); } catch { /* private mode */ }
  const row = { player_id: playerId(), nickname: nick, points, correct, rounds, league };
  const post = (body) => fetch(`${URL_}/rest/v1/hapoel_scores`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify(body),
  });
  let res = await post(hasClubColumn && fanClub ? { ...row, fan_club: String(fanClub).slice(0, 30) } : row);
  if (!res.ok && hasClubColumn && fanClub && res.status === 400) { hasClubColumn = false; res = await post(row); }
  if (!res.ok) throw new Error(`save ${res.status}`);
}

/** Same name typed differently (spaces, capitals) counts as one name. */
export function nameKey(n) {
  return String(n || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Rows come sorted best-first: keep only the first (highest) row for each name. */
export function bestPerName(rows, field = 'nickname') {
  const seen = new Set();
  return rows.filter((r) => {
    const k = nameKey(r[field]);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export async function fetchTop(period, limit = 20) {
  const want = limit;
  limit = Math.max(300, want * 15); // fetch extra, then keep one row per name
  const since = periodStart(period);
  const load = (withClub) => {
    const q = new URLSearchParams({
      select: `nickname,points,correct,rounds,created_at,player_id${withClub ? ',fan_club' : ''}`,
      order: 'points.desc,created_at.asc',
      limit: String(limit),
    });
    if (since) q.append('created_at', `gte.${since}`);
    return fetch(`${URL_}/rest/v1/hapoel_scores?${q}`, { headers: headers() });
  };
  let res = await load(hasClubColumn);
  if (!res.ok && hasClubColumn && res.status === 400) { hasClubColumn = false; res = await load(false); }
  if (!res.ok) throw new Error(`load ${res.status}`);
  return bestPerName(await res.json()).slice(0, want);
}

/** Where would `points` rank in the period? 1 + number of higher scores. */
export async function rankFor(points, period) {
  const since = periodStart(period);
  // Count distinct names above this score, the same way the table shows them.
  const q = new URLSearchParams({ select: 'nickname', points: `gt.${points}`, limit: '5000' });
  if (since) q.append('created_at', `gte.${since}`);
  const res = await fetch(`${URL_}/rest/v1/hapoel_scores?${q}`, { headers: headers() });
  if (!res.ok) throw new Error(`rank ${res.status}`);
  const names = new Set((await res.json()).map((r) => nameKey(r.nickname)));
  return names.size + 1;
}

/** Suggestion box: add only (nobody can read them with the public key). */
export async function submitSuggestion({ message, stage, name, lang, countries, fanClub }) {
  const text = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  if (text.length < 2) throw new Error('empty');
  const res = await fetch(`${URL_}/rest/v1/hapoel_suggestions`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({
      player_id: playerId(), message: text, stage,
      name: name ? String(name).slice(0, 20) : null,
      lang: lang || null, countries: countries || null, fan_club: fanClub ? String(fanClub).slice(0, 30) : null,
    }),
  });
  if (!res.ok) throw new Error(`save ${res.status}`);
}
