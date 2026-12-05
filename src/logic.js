// Pure game rules: no Google Maps, no DOM. Covered by tests/logic.test.js.

export const START_DISTANCE = 1000; // metres from the stadium
export const START_TOLERANCE = 200; // accept starts 0.8–1.2 km out
export const ARRIVED_DISTANCE = 150; // closer than this = you reached the ground
// Yalla Hapoel: 10 stages, mixed so no two of a kind come in a row; each worth up to 1,000.
//  walk  – Street View, 1 km from a Ligat HaAl ground (up to 1,000, less as you get closer)
//  sky   – a European ground from above, pick 1 of 6 in 20 s (50 per second left)
//  quiz  – a wiki question, 4 options (2 for "which came first") in 10 s (100 per second left)
//  speed – 3 true/false wiki facts in 15 s (300 each, +100 for all three)
export const STAGES = [
  // a quick, easy 2-option question first (many players left during the long walk when it came first)
  { mode: 'quiz', q: 'first', distance: 0, guide: 'first' },
  { pool: 'il', mode: 'walk', distance: 1000, guide: 'walk1' },
  { pool: 'eu', mode: 'sky', distance: 0, guide: 'sky1' },
  { mode: 'quiz', q: 'tifo', distance: 0, guide: 'tifo' },
  { mode: 'quiz', q: 'titles', distance: 0, guide: 'titles' },
  { mode: 'quiz', q: 'scorer', distance: 0, guide: 'scorer' },
  { pool: 'il', mode: 'walk', distance: 1000, guide: 'walk2' }, // another Ligat HaAl ground on foot (was a second European ground from above)
  { mode: 'quiz', q: 'squad', distance: 0, guide: 'squad' },
  { mode: 'quiz', q: 'europe', distance: 0, guide: 'europe' },
  { mode: 'speed', distance: 0, guide: 'speed' },
];
export const ROUNDS = STAGES.length;
export const stageFor = (round) => STAGES[Math.max(0, Math.min(ROUNDS, round) - 1)];
/** 1 = Israeli stage, 2 = European stage (kept for the score dots). */
export const tierFor = (round) => (stageFor(round).pool === 'eu' ? 2 : 1);
/** How far from the ground a stage starts, in metres (look stages count as a full-value guess). */
export const startDistanceFor = (round) => stageFor(round).distance || 1;
export const MAX_POINTS = 1000;
export const MIN_POINTS = 100;
export const COUNTRY_POINTS = 150;

/** Full value of a stage: 1,000 for the 1 km stages (and the one-look stage), 500 for the 500 m stages. */
export const maxPointsFor = (round) => (stageFor(round).distance === 500 ? 500 : MAX_POINTS);

/** Sky stages: 20 seconds on the clock, 50 points for every second left (answer at once = 1,000). */
export const SKY_SECONDS = 20;
export const SKY_OPTIONS = 6;
export function skyPoints(secondsLeft) {
  const s = Math.max(0, Math.min(SKY_SECONDS, secondsLeft));
  return Math.round((MAX_POINTS * s) / SKY_SECONDS);
}

/**
 * Points a correct guess is worth at `distance` metres from the ground.
 * `start` is where THIS round really started, so the first step is always worth the
 * stage's full value (1,000 or 500), even if the start point is not exactly 1 km / 500 m out.
 */
export function pointsAt(distance, start = START_DISTANCE, max = MAX_POINTS) {
  const raw = Math.round((max * distance) / (start || 1));
  return Math.max(Math.round(max * (MIN_POINTS / MAX_POINTS)), Math.min(max, raw));
}

/** Score a guess. Clubs in the same `group` (shared ground) all count as correct. */
/** The 3-club hint costs half of the points still on offer. */
export const HINT_FACTOR = 0.5;

export function scoreGuess(answer, guess, distance, { countryCredit = true, start = START_DISTANCE, max = MAX_POINTS, hint = false } = {}) {
  if (!guess) return { result: 'none', points: 0 };
  const sameClub = guess.id === answer.id || (answer.group && guess.group === answer.group);
  if (sameClub) {
    const full = pointsAt(distance, start, max);
    return { result: 'correct', points: hint ? Math.round(full * HINT_FACTOR) : full };
  }
  // Right country only earns points when there is more than one country to choose from.
  if (countryCredit && guess.league === answer.league) return { result: 'country', points: COUNTRY_POINTS };
  return { result: 'wrong', points: 0 };
}

/** 'warmer' | 'colder' | 'same', with a few metres of slack for GPS jitter. */
export function trend(prevDistance, distance, slack = 5) {
  if (prevDistance == null) return 'same';
  if (distance < prevDistance - slack) return 'warmer';
  if (distance > prevDistance + slack) return 'colder';
  return 'same';
}

/** How many of the 10 meter segments are lit: 0 far away … 10 at the ground. */
export function heatSegments(distance, range = START_DISTANCE * 1.25) {
  const heat = 1 - Math.min(distance, range) / range;
  return Math.max(1, Math.min(10, Math.ceil(heat * 10)));
}

/** Pick `n` clubs at random, never two from the same shared ground. */
export function pickClubs(clubs, n, rand = Math.random) {
  const pool = [...clubs];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out = [];
  const usedGroups = new Set();
  for (const club of pool) {
    if (club.group && usedGroups.has(club.group)) continue;
    if (club.group) usedGroups.add(club.group);
    out.push(club);
    if (out.length === n) break;
  }
  return out;
}

/**
 * Read a Google Maps Street View link.
 * Returns { lat, lng, heading, pitch, pano } or null.
 * In the URL "…,154.81h,80.74t" the tilt t is 90 = level, so pitch = t − 90.
 */
export function parseStreetViewUrl(url) {
  if (typeof url !== 'string') return null;
  let decoded = url;
  try { decoded = decodeURIComponent(url); } catch { /* keep raw */ }
  const at = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)((?:,[^/]*)?)/);
  if (!at) return null;
  const parts = at[3] || '';
  const h = parts.match(/,(-?\d+(?:\.\d+)?)h/);
  const t = parts.match(/,(-?\d+(?:\.\d+)?)t/);
  const pano = decoded.match(/!1s([A-Za-z0-9_-]{10,})!2e/);
  return {
    lat: Number(at[1]),
    lng: Number(at[2]),
    heading: h ? Number(h[1]) : 0,
    pitch: t ? Number(t[1]) - 90 : 0,
    pano: pano ? pano[1] : null,
  };
}

/** Great-circle distance in metres (used in tests and as a fallback). */
export function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatKm(m) {
  return (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km';
}

export const HINT_AFTER_COLD = 3; // colder steps in a row before the direction hint

/** Count colder steps in a row: warmer resets, 'same' keeps the count. */
export function nextColdStreak(streak, t) {
  if (t === 'colder') return streak + 1;
  if (t === 'warmer') return 0;
  return streak;
}

/** Where is the stadium relative to where you're looking? */
export function relativeDirection(headingToStadium, viewHeading) {
  const rel = (((headingToStadium - viewHeading) % 360) + 360) % 360;
  let words;
  if (rel < 45 || rel >= 315) words = 'straight ahead';
  else if (rel < 135) words = 'to your right';
  else if (rel < 225) words = 'behind you';
  else words = 'to your left';
  return { rel, words };
}

/** Hint: the right club plus two others from the same list, never from the same ground. */
export function hintChoices(answer, clubs, rand = Math.random, n = 3) {
  const same = (c) => c.id === answer.id || c.stadium === answer.stadium || (answer.group && c.group === answer.group);
  const others = pickClubs(clubs.filter((c) => !same(c)), n - 1, rand);
  return [answer, ...others];
}

/** Correct answers in a row at the end of the history (for the celebrations). */
export function streakOf(history) {
  let n = 0;
  for (let i = history.length - 1; i >= 0 && history[i].result === 'correct'; i--) n += 1;
  return n;
}

// ---------- bonus question from the wiki: "in which season did we win…?" ----------
const season = (y) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
/** 4 options: one season we won `list` in, three seasons we certainly did not (1950/51–2022/23). */
export function titleQuestion(list, rand = Math.random) {
  const pool = list.filter((s) => Number(s.slice(0, 4)) >= 1955);
  const answer = pool[Math.floor(rand() * pool.length)];
  const wrong = [];
  for (let y = 1950; y <= 2022; y++) if (!list.includes(season(y))) wrong.push(season(y));
  const picks = [];
  while (picks.length < 3) {
    const w = wrong[Math.floor(rand() * wrong.length)];
    if (!picks.includes(w)) picks.push(w);
  }
  const options = [answer, ...picks].sort(() => rand() - 0.5);
  return { answer, options };
}
export const BONUS_SECONDS = 10;
export const bonusPoints = (left) => Math.round((1000 * Math.max(0, Math.min(BONUS_SECONDS, left))) / BONUS_SECONDS);

/** Quiz points: 100 for every second left of 10 (halved after a 50:50). */
export const quizPoints = (left, seconds = 10, half = false) => {
  const p = Math.round((1000 * Math.max(0, Math.min(seconds, left))) / seconds);
  return half ? Math.round(p / 2) : p;
};
/** Speed round: 300 per right answer, +100 when all three are right. */
export const speedPoints = (right) => right * 300 + (right === 3 ? 100 : 0);

// One question per type per game, drawn from the bank without repeating on this device until a type runs out.
// `seen` is an array of "type:index" (and "speed:index") keys; returns the picks and the updated seen list.
export function drawQuestions(bank, speedBank, seen = [], rand = Math.random) {
  const used = new Set(seen);
  const pick = (type, list, n) => {
    let free = list.map((_, i) => i).filter((i) => !used.has(`${type}:${i}`));
    if (free.length < n) {
      for (const k of [...used]) if (k.startsWith(`${type}:`)) used.delete(k);
      free = list.map((_, i) => i);
    }
    const out = [];
    while (out.length < n) out.push(free.splice(Math.floor(rand() * free.length), 1)[0]);
    out.forEach((i) => used.add(`${type}:${i}`));
    return out;
  };
  const questions = {};
  for (const [type, list] of Object.entries(bank)) questions[type] = list[pick(type, list, 1)[0]];
  let speed = pick('speed', speedBank, 3).map((i) => speedBank[i]);
  // keep the speed round honest: at least one true and one false
  if (speed.every((s) => s.truth) || speed.every((s) => !s.truth)) {
    const need = !speed[0].truth;
    const swap = speedBank.findIndex((s) => s.truth === need && !speed.includes(s));
    used.add(`speed:${swap}`);
    speed[2] = speedBank[swap];
  }
  return { questions, speed, seen: [...used] };
}
