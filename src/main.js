import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './style.css';
import './heroFit.js';
import { CLUBS as BASE_CLUBS, HANDPICKED } from './data/clubs.js';
import { EUROPE, MEETINGS } from './data/europe.js';
import { STADIUM_INFO } from './data/stadiums.js';
import { flagSvg } from './flags.js';
import {
  ROUNDS, ARRIVED_DISTANCE, HINT_AFTER_COLD, pointsAt, scoreGuess, trend, heatSegments, pickClubs,
  tierFor, startDistanceFor, stageFor, hintChoices, streakOf, maxPointsFor, skyPoints, SKY_SECONDS, SKY_OPTIONS, quizPoints, speedPoints,
  nextColdStreak, relativeDirection,
  drawQuestions,
} from './logic.js';
import { celebrate, stopCelebration } from './celebrate.js';
import { BANK, SPEED_BANK } from './data/bank.js';

const SPEED_SECONDS = 15;
const SEEN_STORE = 'hapoel-seen-questions';

function drawForGame() {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN_STORE) || '[]'); } catch { /* fresh start */ }
  const draw = drawQuestions(BANK, SPEED_BANK, seen);
  try { localStorage.setItem(SEEN_STORE, JSON.stringify(draw.seen)); } catch { /* private mode */ }
  return draw;
}
import { GUIDES } from './data/guides.js';
import { setupDuel, CHECKPOINTS, rng } from './duel.js';
// ראש בראש: while a duel game runs, Math.random follows the room's seed (reset at each stage), so both phones
// get the same clubs, start points and questions.
const nativeRandom = Math.random;
let seededRandom = null;
Math.random = () => (seededRandom ? seededRandom() : nativeRandom());
import { loadGoogleMaps, stadiumLocation, findStart, handpickedStart, findStadiumView } from './maps.js';
import {
  t, tList, num, km, clubName, countryName, leagueName, getLang, setLang, initialLang,
} from './i18n.js';
import {
  leaderboardOn, submitScore, startGame, fetchTop, rankFor, savedNickname, cleanNickname, playerId, submitSuggestion,
} from './leaderboard.js';
// analytics (public/analytics.js): never let it break the game
const track = (name, params) => { try { window.yhTrack?.(name, params); } catch { /* ignore */ } };

const $ = (sel) => document.querySelector(sel);
const SEG_COLORS = ['#3A86FF', '#4DA3FF', '#73B7F0', '#A7CCEB', '#E0E0E0', '#FFD8A8', '#FFC078', '#FFA94D', '#FF922B', '#F76707'];
const KEY_STORE = 'rtts:key';

// ---------- Yalla Hapoel: two pools of grounds ----------
// 'il' = Ligat HaAl 2026/27, 'eu' = Hapoel's European nights 2000–2026 (+ "home" grounds abroad).
const LOGO = `${import.meta.env.BASE_URL || './'}hapoel.png`;
const ALL_LEAGUES = [
  { id: 'il', country: 'ישראל', name: 'ליגת העל', flag: 'il' },
  { id: 'eu', country: 'אירופה', name: 'הלילות האירופיים של הפועל', flag: 'eu' },
];
const ALL_CLUBS = [...BASE_CLUBS.filter((c) => c.league === 'il'), ...EUROPE];
let LEAGUES = [ALL_LEAGUES[0]];
let CLUBS = ALL_CLUBS.filter((c) => c.league === 'il');
const SINGLE_LEAGUE = true; // every stage has one list: no league to pick
function setPool(pool) {
  LEAGUES = [ALL_LEAGUES.find((l) => l.id === pool)];
  CLUBS = ALL_CLUBS.filter((c) => c.league === pool);
}
const poolIcon = (l, size) => (l.id === 'eu' ? `<img class="logo-icon" src="${LOGO}" width="${size}" height="${size}" alt="">` : flagSvg(l.flag, size));

// ---------- the player: just a first name (it's only Hapoel) ----------
const FAN_STORE = 'yh:fan';
let fan = null; // { name } | { skipped: true }
let fanThenPlay = false;
function loadFan() {
  try { fan = JSON.parse(localStorage.getItem(FAN_STORE) || 'null'); } catch { fan = null; }
}
function saveFan(value) {
  fan = value;
  try { localStorage.setItem(FAN_STORE, JSON.stringify(value)); } catch { /* private mode */ }
  if (value?.name) { try { if (!savedNickname()) localStorage.setItem('yh:nick', value.name); } catch { /* ignore */ } }
  renderFanPill();
}
function renderFanPill() {
  const pill = $('#fan-pill');
  if (!fan?.name) return show(pill, false);
  pill.innerHTML = `<span>${t('fanPillNoClub', { name: fan.name })}</span>
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  pill.setAttribute('aria-label', t('fanEditAria'));
  show(pill, true);
}
function openFan(thenPlay) {
  fanThenPlay = thenPlay;
  $('#fan-name').value = fan?.name || savedNickname() || '';
  show($('#fan-skip'), thenPlay);
  openModal('#fan');
  if (!$('#fan-name').value) $('#fan-name').focus();
}
const countriesCode = () => 'hapoel';

// ---------- state ----------
let google = null;
let panorama = null;
const game = {
  clubs: [], round: 0, total: 0, correct: 0, history: [],
  // per round
  club: null, stadium: null, start: null, path: [], walked: 0, coldStreak: 0, hint: false,
  prevDistance: null, distance: 0, over: true, trend: 'same',
  pickedLeague: null, pickedClub: null,
  hint3: false, hintIds: null, // the 3-club hint (half points)
};

// ---------- small UI helpers ----------
function show(el, on = true) { el.classList.toggle('hidden', !on); }
// Messages stay up long enough to read: at least 5 s, plus time for longer text.
function toast(msg, ms = Math.max(5000, 2500 + msg.length * 80)) {
  const el = $('#toast');
  el.textContent = msg;
  show(el, true);
  clearTimeout(toast._t);
  toast._t = setTimeout(() => show(el, false), ms);
}
function openModal(id) { show($(id), true); $(id).querySelector('button, input')?.focus(); }
function closeModals() { document.querySelectorAll('.modal').forEach((m) => show(m, false)); }

// ---------- language ----------
function applyLang() {
  setLang('he');
  renderFanPill();
}

// "Finish the pint & go": drain the glass, then kick off.
let kickingOff = false;
function kickOff() {
  if (kickingOff) return;
  if (!fan) return openFan(true);
  const home = $('#home');
  const homeVisible = !home.classList.contains('hidden');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!homeVisible || reduceMotion) return newGame();
  kickingOff = true;
  home.classList.add('drinking');
  setTimeout(() => {
    kickingOff = false;
    newGame();
    home.classList.remove('drinking');
  }, 1100);
}

// ---------- meter segments ----------
function renderSegments(lit) {
  $('#segments').innerHTML = SEG_COLORS.map((c, i) =>
    `<i style="background:${c};opacity:${i < lit ? 1 : 0.22}"></i>`).join('');
}

// ---------- guess panel ----------
function renderLeagues() {
  if (SINGLE_LEAGUE) return renderTeams(LEAGUES[0].id);
  game.pickedLeague = null;
  game.pickedClub = null;
  $('#guess-heading').textContent = t('whichLeague');
  show($('#league-grid'), true);
  show($('#team-view'), false);
  $('#league-grid').innerHTML = LEAGUES.map((l) => `
    <button type="button" class="league-btn" data-league="${l.id}">
      ${flagSvg(l.flag, 54)}<b>${countryName(l)}</b><span>${leagueName(l)}</span>
    </button>`).join('');
  updateGuessButton();
}

function renderTeams(leagueId) {
  const league = LEAGUES.find((l) => l.id === leagueId);
  game.pickedLeague = SINGLE_LEAGUE ? null : leagueId; // single league: panel may close again
  game.pickedClub = null;
  $('#guess-heading').textContent = t('pickClub');
  show($('#league-grid'), false);
  show($('#team-view'), true);
  $('#team-league').innerHTML = `${poolIcon(league, 32)} <span>${league.name}</span>`;
  show($('#back-leagues'), false);
  // Several countries: a row of flags so you can switch country at any time.
  $('#league-switch').innerHTML = SINGLE_LEAGUE ? '' : LEAGUES.map((l) =>
    `<button type="button" class="league-tab${l.id === leagueId ? ' on' : ''}" data-league="${l.id}" aria-pressed="${l.id === leagueId}" title="${countryName(l)}">${flagSvg(l.flag, 30)}<span>${countryName(l)}</span></button>`).join('');
  show($('#league-switch'), !SINGLE_LEAGUE);
  const locale = getLang() === 'he' ? 'he' : 'en';
  let clubs = CLUBS.filter((c) => c.league === leagueId)
    .sort((a, b) => (b.homeAbroad ? 1 : 0) - (a.homeAbroad ? 1 : 0) || clubName(a).localeCompare(clubName(b), locale));
  // After the hint only 3 clubs are left (in a random order, so the answer isn't always first).
  if (game.hintIds) clubs = game.hintIds.map((id) => clubs.find((c) => c.id === id)).filter(Boolean);
  const euro = leagueId === 'eu';
  renderHint3();
  $('#team-grid').classList.toggle('hinted', !!game.hintIds);
  show($('#team-search'), euro && !game.hintIds);
  $('#team-search').value = '';
  $('#team-grid').classList.toggle('euro', euro);
  $('#team-grid').innerHTML = clubs.map((c) =>
    `<button type="button" class="team-btn${c.homeAbroad ? ' home-abroad' : ''}" data-club="${c.id}" data-search="${(clubName(c) + ' ' + (c.country || '') + ' ' + c.name).toLowerCase()}">${c.homeAbroad ? '🏠 ' : ''}${clubName(c)}${euro && !c.homeAbroad ? `<small>${c.country}</small>` : ''}</button>`).join('');
  updateGuessButton();
}

// ---------- the 3-club hint ----------
function hintPoints() {
  const now = pointsAt(game.distance, game.startActual, game.maxPts);
  return { now, half: Math.round(now / 2) };
}
function renderHint3() {
  show($('#hint3-btn'), !game.hint3 && !game.over);
  show($('#hint3-used'), game.hint3);
  show($('#hint3-confirm'), false);
}
function askHint3() {
  const { now, half } = hintPoints();
  $('#hint3-ask').innerHTML = t('hint3Ask', { now: num(now), half: num(half) });
  show($('#hint3-btn'), false);
  show($('#hint3-confirm'), true);
  $('#hint3-yes').focus();
}
function useHint3() {
  if (game.over || game.hint3) return;
  game.hint3 = true;
  game.hintIds = pickClubs(hintChoices(game.club, CLUBS), 3).map((c) => c.id);
  const keep = game.pickedClub && game.hintIds.includes(game.pickedClub.id) ? game.pickedClub.id : null;
  renderTeams(LEAGUES[0].id);
  if (keep) pickTeam(keep);
}

function pickTeam(id) {
  game.pickedClub = CLUBS.find((c) => c.id === id) || null;
  document.querySelectorAll('.team-btn').forEach((b) => b.classList.toggle('selected', b.dataset.club === id));
  $('#guess-heading').textContent = game.pickedClub ? t('selected', { club: clubName(game.pickedClub) }) : t('pickClub');
  updateGuessButton();
}

function updateGuessButton() {
  const btn = $('#guess-btn');
  const ready = !!game.pickedClub && !game.over;
  btn.disabled = game.over;
  btn.classList.toggle('ready', ready);
  btn.innerHTML = ready
    ? `<span>${t('lockIn')}<span class="lock-club">: ${clubName(game.pickedClub)}</span></span>`
    : t('guessShort');
}

// Small "Ready to guess?" pill by default; the full panel opens on click
// and closes again if you move away before picking anything.
function setPanelOpen(open) {
  $('#guess-panel').classList.toggle('collapsed', !open);
  $('#guess-mini').setAttribute('aria-expanded', String(open));
}
function renderMiniFlags() { /* the Guess pill no longer shows flags */ }

// ---------- HUD ----------
// ---------- live score: 5 round dots, correct count, points ----------
const CHECK = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5 L5 9 L10 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS = '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2 L8 8 M8 2 L2 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
let lastScore = { correct: 0, total: 0 };
function bump(el) {
  el.classList.remove('bump');
  void el.offsetWidth; // restart the animation
  el.classList.add('bump');
}
function renderScorebug() {
  const dots = [];
  for (let i = 0; i < ROUNDS; i++) {
    const h = game.history[i];
    const t2 = tierFor(i + 1) === 2 ? ' t2' : '';
    if (h) dots.push(h.result === 'correct' ? `<i class="sb-dot ok${t2}">${CHECK}</i>` : `<i class="sb-dot miss${t2}">${CROSS}</i>`);
    else if (i === game.round - 1 && !game.over) dots.push(`<i class="sb-dot now${t2}"></i>`);
    else dots.push(`<i class="sb-dot${t2}"></i>`);
  }
  const rounds = $('#sb-rounds');
  rounds.innerHTML = dots.join('');
  rounds.setAttribute('aria-label', t('roundsAria', { r: Math.max(game.round, 1), n: ROUNDS, c: game.correct }));
  $('#total-chip').textContent = t('pts', { n: num(game.total) });
  if (game.correct !== lastScore.correct) bump(rounds);
  if (game.total !== lastScore.total) bump($('#total-chip'));
  lastScore = { correct: game.correct, total: game.total };
}

function updateHud() {
  renderScorebug();
  $('#worth-chip').textContent = t('guessNow', { n: num(pointsAt(game.distance, game.startActual, game.maxPts)) });
  $('#distance').textContent = game.look ? t('lookLabel') : t('fromStadium', { km: km(game.distance) });
  $('#walked').textContent = t('walked', { km: km(game.walked) });
  renderSegments(heatSegments(game.distance, (game.startDist || 1000) * 1.25));
}

function setTrend(tr) {
  game.trend = tr;
  const el = $('#trend');
  el.className = `trend ${tr}`;
  el.textContent = tr === 'warmer' ? t('warmer') : tr === 'colder' ? t('colder') : '';
}

// ---------- direction hint ----------
const DIR_KEY = { 'straight ahead': 'dirAhead', 'to your right': 'dirRight', 'behind you': 'dirBehind', 'to your left': 'dirLeft' };
function updateHint() {
  const el = $('#hint');
  if (!game.hint || game.over || !panorama) return show(el, false);
  const pos = panorama.getPosition();
  if (!pos) return;
  const to = google.maps.geometry.spherical.computeHeading(pos, game.stadium);
  const { rel, words } = relativeDirection(to, panorama.getPov().heading);
  $('#hint-arrow').style.transform = `rotate(${rel}deg)`;
  $('#hint-text').textContent = t(DIR_KEY[words]);
  show(el, true);
}

// ---------- Street View ----------
function ensurePanorama() {
  if (panorama) return panorama;
  panorama = new google.maps.StreetViewPanorama($('#pano'), {
    addressControl: false, // hides the street name and address box
    showRoadLabels: false, // hides street names painted on the road
    fullscreenControl: false,
    enableCloseButton: false,
    motionTracking: false,
    motionTrackingControl: false,
    imageDateControl: false,
    panControl: false,
    zoomControl: true,
    linksControl: true,
    clickToGo: true,
    visible: true,
  });
  panorama.addListener('position_changed', onMove);
  panorama.addListener('pov_changed', updateHint);
  return panorama;
}

function onMove() {
  if (game.over || !panorama || game.look) return;
  const pos = panorama.getPosition();
  if (!pos) return;
  const { computeDistanceBetween } = google.maps.geometry.spherical;
  const last = game.path[game.path.length - 1];
  if (last) {
    const step = computeDistanceBetween(last, pos);
    if (step < 0.5) return; // same spot
    game.walked += step;
  }
  game.path.push(pos);
  const d = computeDistanceBetween(pos, game.stadium);
  const tr = trend(game.prevDistance, d);
  setTrend(tr);
  game.coldStreak = nextColdStreak(game.coldStreak, tr);
  if (game.coldStreak >= HINT_AFTER_COLD) game.hint = true;
  if (tr === 'warmer') game.hint = false; // back on track: hint goes away
  updateHint();
  game.prevDistance = d;
  game.distance = d;
  updateHud();
  if (d < ARRIVED_DISTANCE) endRound(null, 'arrived');
}

// ---------- rounds ----------
// Stage 6: a street spot 120–250 m from a European ground, from a random side, facing it.
async function prepareLook(club) {
  const stadium = await stadiumLocation(google, club);
  const view = await findStadiumView(google, stadium, { dists: [130, 200, 260], offset: Math.floor(Math.random() * 360), needLinks: false });
  if (!view) return null;
  return { club, stadium, start: { pano: view.pano, heading: view.heading, pitch: 8, position: view.position } };
}

async function prepareRound(club, distance) {
  const stadium = await stadiumLocation(google, club);
  const hp = HANDPICKED.find((h) => h.club === club.id);
  let start = hp ? handpickedStart(google, hp) : null;
  if (!start) start = await findStart(google, stadium, { distance });
  return start ? { club, stadium, start } : null;
}

async function startRound() {
  stopCelebration();
  game.round += 1;
  if (game.duelSeed != null) seededRandom = rng(game.duelSeed + game.round * 7919);
  game.over = true;
  show($('#result'), false);
  show($('#loading'), true);
  const shownAt = performance.now();

  const stage = stageFor(game.round);
  if (stage.mode === 'quiz' || stage.mode === 'speed') {
    show($('#loading'), false);
    document.body.classList.remove('sky-stage');
    document.body.classList.add('quiz-stage');
    show($('#sky'), false);
    Object.assign(game, { club: null, sky: false, look: false, hint3: false, hintIds: null });
    renderScorebug();
    return stage.mode === 'quiz' ? (stage.q === 'tifo' ? startTifo(game.qs.questions.tifo) : startQuiz(game.qs.questions[stage.q])) : startSpeed();
  }
  const tier = tierFor(game.round);
  const startDist = startDistanceFor(game.round);
  setPool(stage.pool);
  const queue = stage.pool === 'eu' ? game.clubs2 : game.clubs;
  let prepared = null;
  let attempts = 0;
  // Try this round's club; if it has no walkable Street View start, try another club.
  while (!prepared && queue.length && attempts < 8) {
    attempts += 1;
    const club = queue.shift();
    $('#loading-text').textContent = attempts === 1 ? t(stage.mode === 'look' ? 'loadingLook' : tier === 2 ? 'loadingTier2' : 'loadingFirst') : t('loadingMore', { n: attempts });
    try {
      prepared = stage.mode === 'sky' ? prepareSky(club)
        : stage.mode === 'look' ? await prepareLook(club) : await prepareRound(club, startDist);
    } catch (err) {
      console.warn('Round setup failed for', club.id, err);
    }
    if (!prepared) console.info('No 1 km Street View start found for', club.name);
  }
  if (!prepared) {
    show($('#loading'), false);
    game.round -= 1;
    if (game.round === 0) {
      show($('#game'), false);
      show($('#home'), true);
      toast(t('noStreetFirst'), 8000);
      return;
    }
    toast(t('noStreetNext'), 8000);
    return showSummary();
  }

  Object.assign(game, {
    club: prepared.club, stadium: prepared.stadium, start: prepared.start, tier, startDist, look: stage.mode === 'look', sky: stage.mode === 'sky',
    skySwapped: false, path: [], walked: 0, prevDistance: null, coldStreak: 0, hint: false, hint3: false, hintIds: null,
    distance: stage.mode !== 'walk' ? startDist : google.maps.geometry.spherical.computeDistanceBetween(prepared.start.position, prepared.stadium),
    over: false,
  });
  // Points are measured from where this round really started: the first step is always full value.
  game.startActual = game.distance;
  game.maxPts = maxPointsFor(game.round);
  renderLeagues();
  setPanelOpen(false);
  setTrend('same');
  updateHud();

  // Keep the stage text up long enough to read it (longer text, longer wait).
  const readMs = Math.max(3200, 1400 + $('#loading-text').textContent.length * 55);
  const wait = readMs - (performance.now() - shownAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));

  document.body.classList.toggle('sky-stage', game.sky);
  document.body.classList.remove('quiz-stage');
  show($('#sky'), game.sky);
  if (game.sky) {
    show($('#loading'), false);
    return startSky();
  }
  const p = ensurePanorama();
  // One fixed look – no arrows, no clicking to move.
  p.setOptions({ linksControl: !game.look, clickToGo: !game.look, disableDoubleClickZoom: game.look, keyboardShortcuts: !game.look });
  document.body.classList.toggle('look-stage', game.look);
  p.setPano(prepared.start.pano);
  p.setPov({ heading: prepared.start.heading, pitch: prepared.start.pitch || 0 });
  p.setZoom(0);
  show($('#loading'), false);
}

const VERDICT_KEY = { correct: 'verdictCorrect', country: 'verdictCountry', wrong: 'verdictWrong', arrived: 'verdictArrived', timeout: 'verdictTimeout' };

function endRound(guess, reason) {
  if (game.over) return;
  game.over = true;
  updateGuessButton();
  updateHint();
  setPanelOpen(false);
  let { result, points } = reason === 'arrived'
    ? { result: 'arrived', points: 0 }
    : reason === 'timeout' ? { result: 'timeout', points: 0 }
    : scoreGuess(game.club, guess, game.distance, { countryCredit: !SINGLE_LEAGUE, start: game.startActual, max: game.maxPts, hint: game.hint3 });
  if (game.sky) {
    stopSkyClock();
    if (result === 'correct') points = skyPoints(game.skyLeft);
    show($('#sky'), false);
  }
  game.total += points;
  if (result === 'correct') game.correct += 1;
  game.history.push({ club: game.club, guess, result, points, distance: game.distance, walked: game.walked, hint: game.hint3 });
  track('stage', { game: game.duelSeed != null ? 'duel_a' : 'acharaich', stage: game.history.length, result });
  // A bigger party for every right answer in a row (1–7).
  if (result === 'correct') celebrate(streakOf(game.history));
  countStadiumDone();

  $('#result-verdict').textContent = t(VERDICT_KEY[result]);
  $('#result-verdict').className = `verdict ${result}`;
  // Clubs that play at this ground (the one you picked first when it was right).
  const home = ALL_CLUBS.filter((c) => c.stadium === game.club.stadium && c.league === game.club.league);
  if (result === 'correct' && guess) home.sort((a, b) => (b.id === guess.id) - (a.id === guess.id));
  $('#result-club').textContent = home.map(clubName).join(' · ');
  const notes = [];
  if (home.length > 1) notes.push(t('sharedBy'));
  if (fan?.name && fan.club && home.some((c) => c.id === fan.club)) notes.push(t('yourClub', { name: fan.name }));
  if (game.hint3 && result === 'correct') notes.push(t('hintUsedNote'));
  $('#result-detail').textContent = (reason === 'arrived'
    ? t('detailArrived', { walked: km(game.walked) })
    : reason === 'timeout' ? t('detailTimeout')
    : game.sky ? t('detailSky', { club: clubName(guess), s: Math.ceil(game.skyLeft) })
    : t('detailGuess', { club: clubName(guess), km: km(game.distance), walked: km(game.walked) }))
    + (notes.length ? ` ${notes.join(' ')}` : '');
  $('#result-points').textContent = `+${num(points)}`;
  $('#result-total').textContent = `${t('ptsTotal', { n: num(game.total) })} · ${t('liveScore', { c: game.correct, r: game.history.length })}`;
  $('#next-btn').textContent = game.round >= ROUNDS ? t('seeFullTime') : t('nextRound');
  renderStadiumInfo(game.club);
  show($('#result'), true);
  drawResultMap();
  showStadiumView();
  updateHud();
}

// ---------- wiki stages ----------
function afterRound() {
  const due = suggestionDue();
  if (due) openSuggest(due, nextStep);
  else nextStep();
}
function finishQuizRound(right, pts, message) {
  game.over = true;
  game.total += pts;
  if (right) game.correct += 1;
  game.history.push({ result: right ? 'correct' : 'wrong', points: pts, quiz: true });
  track('stage', { game: game.duelSeed != null ? 'duel_a' : 'acharaich', stage: game.history.length, result: right ? 'correct' : 'wrong' });
  renderScorebug();
  if (right) celebrate(streakOf(game.history));
  const fb = $('#bonus-feedback');
  fb.textContent = message;
  fb.className = `bonus-feedback ${right ? 'ok' : 'no'}`;
  // The player reads the answer and moves on when ready.
  const next = $('#quiz-next');
  show(next, true);
  next.focus({ preventScroll: true });
  next.onclick = () => { show(next, false); show($('#bonus'), false); afterRound(); };
}
function quizClock(seconds, onTick, onEnd) {
  let t0 = performance.now();
  let pausedAt = 0; // while the speed round shows right/wrong, the clock stands still
  const timer = setInterval(() => {
    if (pausedAt) return;
    const left = Math.max(0, seconds - (performance.now() - t0) / 1000);
    $('#bonus-clock').textContent = Math.ceil(left);
    $('#bonus-clock').classList.toggle('low', left <= 3);
    onTick(left);
    if (left <= 0) { clearInterval(timer); onEnd(); }
  }, 100);
  $('#bonus-clock').textContent = seconds;
  $('#bonus-clock').classList.remove('low');
  return {
    stop: () => clearInterval(timer),
    left: () => Math.max(0, seconds - ((pausedAt || performance.now()) - t0) / 1000),
    pause: () => { if (!pausedAt) pausedAt = performance.now(); },
    resume: () => { if (pausedAt) { t0 += performance.now() - pausedAt; pausedAt = 0; } },
  };
}
function startQuiz(q) {
  game.over = false;
  let half = false;
  let done = false;
  $('#quiz-stage').textContent = `שלב ${game.round} · ${q.img ? 'תפאורה' : 'ויקיפועל'}`;
  $('#bonus-q').textContent = q.question;
  const fig = $('#quiz-img');
  if (q.img) { fig.querySelector('img').src = q.img; $('#quiz-img-credit').textContent = q.credit || ''; }
  show(fig, Boolean(q.img));
  $('#bonus-source').textContent = q.img ? 'מקור: גלריית U.H99 · ויקיפועל' : 'מקור: ויקיפועל';
  $('#bonus-options').className = `bonus-options${q.options.length === 2 ? ' two' : ''}${q.img ? ' tifo' : q.options.some((o) => o.length > 22) ? ' long' : ''}`;
  $('#bonus-options').innerHTML = q.options.map((o, i) => { const [a, b] = o.split('\n'); return `<button type="button" class="sky-option" ${q.ltr ? 'dir="ltr"' : ''} data-i="${i}">${escapeHtml(a)}${b ? `<small>${escapeHtml(b)}</small>` : ''}</button>`; }).join('');
  show($('#bonus-feedback'), false);
  show($('#quiz-next'), false);
  show($('#fifty-btn'), !game.fiftyUsed && q.options.length === 4);
  show($('#bonus'), true);
  const worth = (left) => { $('#bonus-worth').textContent = t('skyWorth', { n: num(quizPoints(left, q.seconds, half)) }); };
  const clock = quizClock(q.seconds, worth, () => finish(null));
  worth(q.seconds);
  function finish(pick) {
    if (done) return;
    done = true;
    clock.stop();
    show($('#fifty-btn'), false);
    const right = pick === q.answer;
    const pts = right ? quizPoints(clock.left(), q.seconds, half) : 0;
    $('#bonus-options').querySelectorAll('button').forEach((b) => {
      b.disabled = true;
      if (Number(b.dataset.i) === q.answer) b.classList.add('right');
      else if (Number(b.dataset.i) === pick) b.classList.add('wrong');
    });
    const answerText = q.options[q.answer].replace(/\n/g, ', ');
    const tail = q.note ? '' : ` התשובה: ${answerText}`;
    const msg = right ? `נכון! +${num(pts)} נקודות` : pick === null ? `נגמר הזמן!${tail}` : `לא הפעם.${tail}`;
    finishQuizRound(right, pts, q.note ? `${msg}\n${q.note}` : msg);
  }
  $('#bonus-options').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => finish(Number(b.dataset.i))));
  $('#fifty-btn').onclick = () => {
    if (done || game.fiftyUsed) return;
    game.fiftyUsed = true;
    half = true;
    show($('#fifty-btn'), false);
    const wrong = q.options.map((_, i) => i).filter((i) => i !== q.answer).sort(() => Math.random() - 0.5).slice(0, 2);
    $('#bonus-options').querySelectorAll('button').forEach((b) => { if (wrong.includes(Number(b.dataset.i))) { b.disabled = true; b.classList.add('gone'); } });
    worth(clock.left());
  };
}
// The tifo photo loads before the clock starts. If it cannot load, try another tifo;
// if none loads, the stage becomes a titles question so the game never gets stuck.
function loadImage(src, ms = 8000) {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), ms);
    img.onload = () => { clearTimeout(timer); resolve(true); };
    img.onerror = () => { clearTimeout(timer); resolve(false); };
    img.src = src;
  });
}
async function startTifo(first) {
  show($('#loading'), true);
  $('#loading-text').textContent = 'פורשים את התפאורה…';
  const tries = [first, ...BANK.tifo.filter((q) => q !== first).sort(() => Math.random() - 0.5).slice(0, 3)];
  for (const q of tries) {
    if (await loadImage(q.img)) { show($('#loading'), false); return startQuiz(q); }
  }
  show($('#loading'), false);
  return startQuiz(BANK.titles[Math.floor(Math.random() * BANK.titles.length)]);
}
function startSpeed() {
  game.over = false;
  let i = 0;
  let right = 0;
  let done = false;
  $('#quiz-stage').textContent = `שלב ${game.round} · סיבוב מהיר`;
  show($('#fifty-btn'), false);
  show($('#bonus-feedback'), false);
  show($('#quiz-next'), false);
  show($('#bonus'), true);
  const showStatement = () => {
    const st = game.qs.speed[i];
    $('#bonus-q').textContent = `${i + 1}/3 · ${st.text}`;
    $('#bonus-options').className = 'bonus-options two';
    $('#bonus-options').innerHTML = '<button type="button" class="sky-option" data-v="1">נכון</button><button type="button" class="sky-option" data-v="0">לא נכון</button>';
    $('#bonus-options').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => answer(b.dataset.v === '1')));
  };
  const worth = () => { $('#bonus-worth').textContent = `${right}/3 נכונות`; };
  const clock = quizClock(SPEED_SECONDS, worth, () => end());
  let busy = false;
  function answer(v) {
    if (done || busy) return;
    busy = true;
    clock.pause();
    const st = game.qs.speed[i];
    const ok = v === st.truth;
    if (ok) right += 1;
    // show right/wrong on the buttons and in a line under them, then the next statement
    $('#bonus-options').querySelectorAll('button').forEach((b) => {
      b.disabled = true;
      const isTrue = b.dataset.v === '1';
      if (isTrue === st.truth) b.classList.add('right');
      else if (isTrue === v) b.classList.add('wrong');
    });
    const fb = $('#bonus-feedback');
    fb.textContent = ok ? 'נכון! ✓' : `טעות ✕ המשפט הזה ${st.truth ? 'נכון' : 'לא נכון'}`;
    fb.className = `bonus-feedback ${ok ? 'ok' : 'no'}`;
    show(fb, true);
    worth();
    setTimeout(() => {
      busy = false;
      i += 1;
      if (i >= game.qs.speed.length) { end(); return; }
      show(fb, false);
      clock.resume();
      showStatement();
    }, 1300);
  }
  function end() {
    if (done) return;
    done = true;
    clock.stop();
    $('#bonus-options').querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const pts = speedPoints(right);
    const ok = right >= 2;
    const facts = game.qs.speed.map((s) => `${s.truth ? '✓' : '✕'} ${s.text}`).join('\n');
    finishQuizRound(ok, pts, `${right} מתוך 3 נכונות · +${num(pts)} נקודות\n${facts}`);
  }
  worth();
  showStatement();
}

// ---------- stages 4–6: the ground from above ----------
let skyMap = null;
let skySwapTimer = 0;
let skyTimer = 0;
function prepareSky(club) {
  // European grounds use the checked coordinates directly (no geocoding guesswork).
  return { club, stadium: new google.maps.LatLng(club.lat, club.lng), start: null };
}
function startSky() {
  const at = game.stadium;
  const d = 0.007;
  const opts = {
    center: at, zoom: 17, mapTypeId: 'satellite', tilt: 0, heading: 0,
    disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy', clickableIcons: false, keyboardShortcuts: false,
    minZoom: 15, maxZoom: 19,
    restriction: { latLngBounds: { north: at.lat() + d, south: at.lat() - d, east: at.lng() + d * 1.4, west: at.lng() - d * 1.4 }, strictBounds: false },
  };
  if (!skyMap) skyMap = new google.maps.Map($('#sky-map'), opts);
  else skyMap.setOptions(opts);
  // 6 choices: the right one and 5 other European grounds (never one at the same stadium).
  const choices = pickClubs(hintChoices(game.club, CLUBS, Math.random, SKY_OPTIONS), SKY_OPTIONS);
  $('#sky-options').innerHTML = choices.map((c) =>
    `<button type="button" class="sky-option${c.homeAbroad ? ' home' : ''}" data-id="${c.id}">${escapeHtml(clubName(c))}</button>`).join('');
  $('#sky-options').querySelectorAll('.sky-option').forEach((b) => b.addEventListener('click', () => {
    if (game.over) return;
    b.classList.add('picked');
    endRound(CLUBS.find((c) => c.id === b.dataset.id));
  }));
  game.skyLeft = SKY_SECONDS;
  const t0 = performance.now();
  const tick = () => {
    game.skyLeft = Math.max(0, SKY_SECONDS - (performance.now() - t0) / 1000);
    const s = Math.ceil(game.skyLeft);
    $('#sky-clock').textContent = s;
    $('#sky-clock').classList.toggle('low', s <= 5);
    $('#sky-worth').textContent = t('skyWorth', { n: num(skyPoints(game.skyLeft)) });
    if (game.skyLeft <= 0) endRound(null, 'timeout');
  };
  stopSkyClock();
  tick();
  skyTimer = setInterval(tick, 100);
  // After 4 seconds: one chance per stage to swap to another European ground (clock starts over).
  show($('#sky-swap'), false);
  if (!game.skySwapped && game.clubs2.length) skySwapTimer = setTimeout(() => { if (!game.over) show($('#sky-swap'), true); }, 4000);
  $('#sky-options button')?.focus({ preventScroll: true });
}
function stopSkyClock() { clearInterval(skyTimer); skyTimer = 0; clearTimeout(skySwapTimer); skySwapTimer = 0; show($('#sky-swap'), false); }
function swapSky() {
  if (game.over || game.skySwapped || !game.clubs2.length) return;
  const next = prepareSky(game.clubs2.shift());
  Object.assign(game, { club: next.club, stadium: next.stadium, skySwapped: true });
  startSky();
}

// ---------- stadium reveal ----------
function stadiumLabel(club) {
  const he = getLang() === 'he' ? STADIUM_INFO[club.stadium]?.he : null;
  return { name: he?.name || club.stadium, city: he?.city || club.city };
}

function renderStadiumInfo(club) {
  if (club.league === 'eu') {
    $('#stadium-name').textContent = `${club.stadium}, ${club.city} · ${club.country}`;
    $('#stadium-chips').innerHTML = club.homeAbroad ? `<span>${t('homeAbroadChip')}</span>` : `<span>${t('euroChip')}</span>`;
    $('#stadium-facts').innerHTML = (MEETINGS[club.id] || []).map((f) => `<li>${f}</li>`).join('');
    return;
  }
  const info = STADIUM_INFO[club.stadium];
  const he = getLang() === 'he' ? info?.he : null;
  const { name, city } = stadiumLabel(club);
  $('#stadium-name').textContent = `${name}, ${city}`;
  const chips = [];
  if (info?.opened) chips.push(t('opened', { year: info.opened }));
  if (info?.seats) chips.push(t(info.approx ? 'seatsAbout' : 'seats', { n: num(info.seats) }));
  $('#stadium-chips').innerHTML = chips.map((c) => `<span>${c}</span>`).join('');
  const facts = he?.facts || info?.facts || [];
  $('#stadium-facts').innerHTML = facts.map((f) => `<li>${f}</li>`).join('');
}

let stadiumPano = null;
function setResultTab(tab) {
  const media = $('#result-media');
  media.classList.toggle('show-walk', tab === 'walk');
  $('#tab-stadium').setAttribute('aria-selected', String(tab === 'stadium'));
  $('#tab-walk').setAttribute('aria-selected', String(tab === 'walk'));
  setTimeout(refitResultMap, 30);
}

async function showStadiumView() {
  const round = game.round;
  const media = $('#result-media');
  show($('#result-stadium-missing'), false);
  media.classList.remove('no-stadium');
  show($('#tab-stadium'), true);
  setResultTab('stadium');
  let view = null;
  try { view = await findStadiumView(google, game.stadium); } catch { view = null; }
  if (round !== game.round) return; // player already moved on
  if (!view) {
    media.classList.add('no-stadium');
    show($('#result-stadium-missing'), true);
    show($('#tab-stadium'), false);
    setResultTab('walk');
    return;
  }
  if (!stadiumPano) {
    stadiumPano = new google.maps.StreetViewPanorama($('#result-stadium'), {
      addressControl: false, showRoadLabels: true, fullscreenControl: false, enableCloseButton: false,
      motionTracking: false, motionTrackingControl: false, panControl: false, zoomControl: true,
      linksControl: true, clickToGo: true,
    });
  }
  stadiumPano.setPano(view.pano);
  stadiumPano.setPov({ heading: view.heading, pitch: 8 });
  stadiumPano.setZoom(0);
}

let leafletMap = null;
let resultBounds = null;
function refitResultMap() {
  if (!leafletMap) return;
  leafletMap.invalidateSize();
  if (resultBounds) leafletMap.fitBounds(resultBounds);
}
function drawResultMap() {
  if (leafletMap) { leafletMap.remove(); leafletMap = null; }
  const toLL = (p) => [p.lat(), p.lng()];
  leafletMap = L.map('result-map', { zoomControl: false, attributionControl: true });
  L.control.zoom({ position: 'bottomright' }).addTo(leafletMap);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(leafletMap);
  if (!game.start) {
    // Sky stages: there was no walk, just show the ground.
    const at = toLL(game.stadium);
    L.circleMarker(at, { radius: 11, color: '#111111', weight: 3, fillColor: '#7FB069', fillOpacity: 1 })
      .bindTooltip(stadiumLabel(game.club).name, { permanent: true, direction: 'bottom' }).addTo(leafletMap);
    resultBounds = L.latLng(at[0], at[1]).toBounds(1500);
    leafletMap.fitBounds(resultBounds);
    setTimeout(refitResultMap, 50);
    return;
  }
  const start = toLL(game.start.position);
  const walked = game.path.length ? game.path.map(toLL) : [start];
  const here = walked[walked.length - 1];
  const stadium = toLL(game.stadium);
  L.polyline(walked, { color: '#F76707', weight: 5, dashArray: '2 10', lineCap: 'round' }).addTo(leafletMap);
  L.polyline([here, stadium], { color: '#111111', weight: 3, dashArray: '8 8' }).addTo(leafletMap);
  L.circleMarker(start, { radius: 8, color: '#FFFFFF', weight: 3, fillColor: '#111111', fillOpacity: 1 })
    .bindTooltip(t('mapStart'), { permanent: true, direction: 'top' }).addTo(leafletMap);
  L.circleMarker(here, { radius: 9, color: '#FFFFFF', weight: 3, fillColor: '#FF922B', fillOpacity: 1 })
    .bindTooltip(game.history.at(-1).result === 'arrived' ? t('mapArrived') : t('mapGuess'), { permanent: true, direction: 'top' }).addTo(leafletMap);
  L.circleMarker(stadium, { radius: 11, color: '#111111', weight: 3, fillColor: '#7FB069', fillOpacity: 1 })
    .bindTooltip(stadiumLabel(game.club).name, { permanent: true, direction: 'bottom' }).addTo(leafletMap);
  resultBounds = L.latLngBounds([start, here, stadium]).pad(0.25);
  leafletMap.fitBounds(resultBounds);
  setTimeout(refitResultMap, 50);
}

const SUM_KEY = { correct: 'sumCorrect', country: 'sumCountry', arrived: 'sumArrived', wrong: 'sumWrong', timeout: 'sumWrong' };
function showSummary() {
  track('game_end', { game: 'acharaich', duration_s: game.startedAt ? Math.round((Date.now() - game.startedAt) / 1000) : null, score: game.total, correct: game.correct, rounds: game.history.length });
  show($('#result'), false);
  $('#summary-total').textContent = t('points', { n: num(game.total) });
  $('#summary-sub').textContent = t('summarySub', { c: game.correct, n: game.history.length || ROUNDS });
  $('#summary-dots').innerHTML = game.history.map((h) =>
    (h.result === 'correct' ? `<i class="sb-dot ok">${CHECK}</i>` : `<i class="sb-dot miss">${CROSS}</i>`)).join('');
  resetSaveForm();
  show($('#summary'), true);
  if (leaderboardOn() && fan?.name) autoSave();
  else renderTop5();
  setTimeout(showMorePop, 1400);
}

// "Enjoyed it? More games hide on the home screen" – once per session, closed with the X (or Esc / a tap outside).
function showMorePop() {
  try { if (sessionStorage.getItem('yh:morePop')) return; sessionStorage.setItem('yh:morePop', '1'); } catch { /* private mode: still show */ }
  if ($('#summary').classList.contains('hidden')) return; // the player already left the summary
  const pop = $('#more-pop');
  const close = () => { show(pop, false); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  $('#more-x').onclick = close;
  pop.onclick = (e) => { if (e.target === pop) close(); };
  document.addEventListener('keydown', onKey);
  show(pop, true);
  $('#more-x').focus();
  track('more_pop', { game: 'acharaich' });
}

// ---------- full time: the top 5 Reds ----------
async function renderTop5() {
  const box = $('#top5');
  if (!leaderboardOn()) return show(box, false);
  show(box, true);
  const list = $('#top5-list');
  list.innerHTML = `<li class="top5-msg">${t('boardLoading')}</li>`;
  let rows;
  try { rows = await fetchTop('all', 5); } catch { list.innerHTML = `<li class="top5-msg">${t('boardError')}</li>`; return; }
  if (!rows.length) { list.innerHTML = `<li class="top5-msg">${t('boardEmpty')}</li>`; return; }
  const me = playerId();
  list.innerHTML = rows.map((r, i) => {
    const mine = r.player_id === me && game.saved && r.points === game.total;
    return `<li class="${mine ? 'me' : ''}"><i>${i + 1}</i><b>${escapeHtml(r.nickname)}</b><span class="top5-club"></span><em>${num(r.points)}</em></li>`;
  }).join('');
}
function escapeHtml(x) {
  return String(x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
async function autoSave() {
  $('#nick-input').value = fan.name;
  show($('#save-form'), false);
  const status = $('#auto-status');
  status.textContent = t('saving');
  try {
    await submitScore({ nickname: fan.name, points: game.total, correct: game.correct, rounds: game.history.length, league: countriesCode() });
    game.saved = true;
    let rank = null;
    try { rank = await rankFor(game.total, 'all'); } catch { rank = null; }
    status.textContent = rank ? t('savedAll', { rank: num(rank) }) : t('savedNoRank');
  } catch {
    status.textContent = '';
    show($('#save-form'), true);
  }
  renderTop5();
}

// ---------- shared leaderboard ----------
function resetSaveForm() {
  if (!leaderboardOn()) return;
  show($('#save-form'), true);
  $('#auto-status').textContent = '';
  game.saved = false;
  $('#nick-input').value = savedNickname();
  $('#nick-input').disabled = false;
  $('#save-btn').disabled = false;
  $('#save-status').textContent = '';
  $('#save-status').className = 'save-status';
}

async function saveScore(e) {
  e.preventDefault();
  if (game.saved) return;
  const nickname = cleanNickname($('#nick-input').value);
  const status = $('#save-status');
  if (!nickname) {
    status.textContent = t('nickNeeded');
    status.className = 'save-status error';
    $('#nick-input').focus();
    return;
  }
  $('#save-btn').disabled = true;
  status.textContent = t('saving');
  status.className = 'save-status';
  try {
    await submitScore({
      nickname, points: game.total, correct: game.correct, rounds: game.history.length, league: countriesCode(),
    });
    game.saved = true;
    renderTop5();
    $('#nick-input').disabled = true;
    let rank = null;
    try { rank = await rankFor(game.total, 'today'); } catch { rank = null; }
    status.textContent = rank ? t('saved', { rank: num(rank) }) : t('savedNoRank');
    status.className = 'save-status ok';
  } catch {
    $('#save-btn').disabled = false;
    status.textContent = t('saveError');
    status.className = 'save-status error';
  }
}

let boardPeriod = 'today';
async function openBoard(period = boardPeriod) {
  boardPeriod = period;
  openModal('#board');
  document.querySelectorAll('.board-tabs [data-period]').forEach((b) =>
    b.setAttribute('aria-selected', String(b.dataset.period === period)));
  const list = $('#board-list');
  const status = $('#board-status');
  list.innerHTML = '';
  status.textContent = t('boardLoading');
  try {
    const rows = await fetchTop(period, 20);
    if (period !== boardPeriod) return; // another tab was picked meanwhile
    const me = playerId();
    list.innerHTML = rows.map((r, i) => {
      const mine = r.player_id === me;
      const name = String(r.nickname).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      return `<li class="${mine ? 'mine' : ''}${i < 3 ? ' top' : ''}">
        <span class="b-rank">${i + 1}</span>
        <span class="b-name"><bdi>${name}</bdi>${mine ? ` <small>· ${t('you')}</small>` : ''}</span>
        <span class="b-correct">${t('correctOf', { c: r.correct, n: r.rounds })}</span>
        <span class="b-points">${num(r.points)}</span>
      </li>`;
    }).join('');
    status.textContent = rows.length ? '' : t('boardEmpty');
  } catch {
    status.textContent = t('boardError');
  }
}

async function newGame(opts = {}) {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || localStorage.getItem(KEY_STORE);
  if (!key) return openModal('#keygate');

  show($('#home'), false);
  show($('#game'), true);
  show($('#summary'), false);
  show($('#loading'), true);
  $('#loading-text').textContent = t('loadingPub');
  try {
    google = await loadGoogleMaps(key, getLang());
  } catch (err) {
    show($('#loading'), false);
    toast(err.message);
    return;
  }
  // The whole club list, shuffled: rounds take clubs from the front and skip
  // any club with no walkable Street View 1 km out.
  renderMiniFlags();
  const duelSeed = opts.duelSeed ?? null;
  seededRandom = duelSeed != null ? rng(duelSeed) : null;
  const pool = (id) => { setPool(id); return pickClubs(CLUBS.filter((c) => !c.noStart), CLUBS.length); };
  const clubs2 = pool('eu');
  // in a duel every question comes from the seed (not from what this phone has already seen)
  const qs = duelSeed != null ? drawQuestions(BANK, SPEED_BANK, []) : drawForGame();
  Object.assign(game, { qs, clubs: pool('il'), clubs2, round: 0, total: 0, correct: 0, history: [], suggestAsked: [], fiftyUsed: false, duelSeed });
  if (duelSeed == null) startGame(); // server ticket for this game's score (a duel's score stays in the duel)
  game.startedAt = Date.now();
  lastScore = { correct: 0, total: 0 };
  showGuide(stageFor(1));
}

// ---------- events ----------
$('#again-btn').addEventListener('click', () => track('play_again', { game: 'acharaich' }));
document.addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (action === 'play') kickOff();
  if (action === 'howto') openModal('#howto');
  if (action === 'leaderboard') openBoard();
  const period = e.target.closest('.board-tabs [data-period]')?.dataset.period;
  if (period) openBoard(period);
  if (e.target.closest('[data-close]')) closeModals();
  const league = e.target.closest('[data-league]')?.dataset.league;
  if (league) renderTeams(league);
  const club = e.target.closest('[data-club]')?.dataset.club;
  if (club) pickTeam(club);
});


$('#fan-pill').addEventListener('click', () => openFan(false));
$('#fan-skip').addEventListener('click', () => { saveFan({ skipped: true }); closeModals(); kickOff(); });
$('#fan-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#fan-name').value.replace(/\s+/g, ' ').trim().slice(0, 20);
  if (!name) { toast(t('fanNameMissing')); $('#fan-name').focus(); return; }
  saveFan({ name, club: 'hapoel-ta' });
  closeModals();
  if (fanThenPlay) { toast(t('letsGo', { name })); kickOff(); }
});
$('#back-leagues').addEventListener('click', renderLeagues);
$('#sky-swap').addEventListener('click', swapSky);
$('#guess-btn').addEventListener('click', () => {
  if (game.over) return;
  if (game.pickedClub) endRound(game.pickedClub, 'guess');
  else setPanelOpen(true);
});
$('#guess-mini').addEventListener('click', () => setPanelOpen(true));
$('#guess-close').addEventListener('click', () => { renderLeagues(); setPanelOpen(false); });
const canHover = window.matchMedia('(hover: hover)').matches;
if (canHover) {
  $('#guess-panel').addEventListener('mouseleave', () => { if (!game.pickedLeague && !game.pickedClub && !game.hint3 && $('#hint3-confirm').classList.contains('hidden')) setPanelOpen(false); });
}
$('#to-start').addEventListener('click', () => {
  if (!panorama || game.over) return;
  panorama.setPano(game.start.pano);
  panorama.setPov({ heading: game.start.heading, pitch: game.start.pitch || 0 });
});
// ---------- suggestion box: after a player's 1st, 3rd and 5th stadium (once each) ----------
const DONE_STORE = 'rtts:stadiums-done';
const ASKED_STORE = 'rtts:suggest-asked';
const SUGGEST_AT = [1, 3, 5];
const readNum = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
function countStadiumDone() {
  try { localStorage.setItem(DONE_STORE, String(readNum(DONE_STORE) + 1)); } catch { /* private mode */ }
}
// The suggestion box: at the end of stage 2 and at the end of the last stage, once each per game.
function suggestionDue() {
  if (!leaderboardOn() || game.duelSeed != null) return 0;
  const at = game.round === 2 || game.round === ROUNDS ? game.round : 0;
  if (!at || (game.suggestAsked || []).includes(at)) return 0;
  return at;
}
function markAsked(stage) {
  game.suggestAsked = [...(game.suggestAsked || []), stage];
  let asked = [];
  try { asked = JSON.parse(localStorage.getItem(ASKED_STORE) || '[]'); } catch { /* ignore */ }
  // Asking at 5 also covers any milestone that was skipped over.
  SUGGEST_AT.filter((n) => n <= stage).forEach((n) => { if (!asked.includes(n)) asked.push(n); });
  try { localStorage.setItem(ASKED_STORE, JSON.stringify(asked)); } catch { /* ignore */ }
}
let suggestStage = 0;
let afterSuggest = null;
function openSuggest(stage, then) {
  suggestStage = stage;
  afterSuggest = then;
  $('#suggest-title').textContent = t(stage === ROUNDS ? 'suggestTitleEnd' : 'suggestTitleMid');
  $('#suggest-text').value = '';
  $('#suggest-send').disabled = false;
  openModal('#suggest');
  $('#suggest-text').focus();
}
function closeSuggest() {
  markAsked(suggestStage);
  show($('#suggest'), false);
  const then = afterSuggest;
  afterSuggest = null;
  then?.();
}
$('#suggest-skip').addEventListener('click', closeSuggest);
$('#suggest-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = $('#suggest-text').value;
  if (message.trim().length < 2) { toast(t('suggestEmpty')); $('#suggest-text').focus(); return; }
  $('#suggest-send').disabled = true;
  try {
    await submitSuggestion({
      message, stage: suggestStage, name: fan?.name, lang: getLang(),
      countries: countriesCode(), fanClub: fan?.club,
    });
    toast(t('suggestThanks', { name: fan?.name ? ` ${fan.name}` : '' }));
    closeSuggest();
  } catch {
    $('#suggest-send').disabled = false;
    toast(t('suggestFailed'));
  }
});

function nextStep() {
  if (game.duelSeed != null) {
    duel.report(game.history.length, game.total, game.correct);
    if (game.round >= ROUNDS) { seededRandom = null; return duel.finish(); }
    if (CHECKPOINTS.includes(game.round)) return duel.checkpoint(game.round);
  }
  if (game.round >= ROUNDS) return showSummary();
  const next = stageFor(game.round + 1);
  showGuide(next);
}
// A quick guide before each kind of stage (1–3 walk, 4–6 from above): how it works + how to score.
function showGuide(next) {
  const n = game.round + 1;
  const g = GUIDES[next.guide];
  $('#guide-stage').textContent = `שלב ${n} מתוך ${ROUNDS}`;
  $('#tier2-badge').textContent = g.badge;
  $('#tier2-title').textContent = g.title;
  $('#guide-steps').textContent = g.text;
  // before the first stage: how the whole game scores
  const intro = n === 1 ? [`<b>${ROUNDS} שלבים</b>, בכל אחד עד <b>1,000</b> נקודות. ככל שעונים מהר יותר, מקבלים יותר.`] : [];
  $('#guide-points').innerHTML = intro.concat(g.points).map((x) => `<li>${x}</li>`).join('');
  show($('#result'), false);
  show($('#loading'), false);
  // stages 2 and 4: a banner for גלגל המזל נאחס under the button (opens in a new tab, the game here goes on)
  const promo = $('#guide-promo');
  if (promo) {
    promo.classList.toggle('hidden', n !== 2 && n !== 4);
    promo.dataset.promo = `acharaich_s${n}`; promo.href = `wheel/?src=promo_acharaich_s${n}`;
  }
  show($('#tier2'), true);
  $('#tier2-go').focus();
}
$('#tier2-go').addEventListener('click', () => { show($('#tier2'), false); startRound(); });

$('#next-btn').addEventListener('click', () => {
  const stage = suggestionDue();
  if (stage) openSuggest(stage, nextStep);
  else nextStep();
});
$('#again-btn').addEventListener('click', () => newGame());
// ראש בראש (src/duel.js)
const duel = setupDuel({
  start: (seed) => newGame({ duelSeed: seed }),
  quiet: () => stopCelebration(),
  resume: () => showGuide(stageFor(game.round + 1)),
  home: () => { seededRandom = null; game.duelSeed = null; show($('#game'), false); show($('#summary'), false); show($('#home'), true); },
});
document.getElementById('hub-duel')?.addEventListener('click', () => duel.open('home'));
// (while testing: the button shows only with ?duelpreview)
if (/[?&]duelpreview/.test(location.search)) document.getElementById('hub-duel')?.classList.remove('hidden');
window.__yhState = () => ({ round: game.round, club: game.club && game.club.id, total: game.total, history: game.history.length, duel: game.duelSeed != null });
$('#tab-stadium').addEventListener('click', () => setResultTab('stadium'));
$('#tab-walk').addEventListener('click', () => setResultTab('walk'));
window.addEventListener('resize', () => { if (!$('#result').classList.contains('hidden')) refitResultMap(); });
$('#home-btn').addEventListener('click', () => { show($('#game'), false); show($('#home'), true); });
$('#key-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#key-input').value.trim();
  if (!v) return;
  localStorage.setItem(KEY_STORE, v);
  closeModals();
  newGame();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#suggest').classList.contains('hidden')) closeSuggest();
  else closeModals();
});
window.addEventListener('rtts:auth-failure', () => {
  show($('#loading'), false);
  localStorage.removeItem(KEY_STORE);
  toast(t('keyRejected'), 12000);
});

$('#save-form').addEventListener('submit', saveScore);
if (!leaderboardOn()) document.querySelectorAll('.lb-only').forEach((el) => el.classList.add('hidden'));

loadFan();
applyLang();
$('#hint3-btn').addEventListener('click', askHint3);
$('#hint3-yes').addEventListener('click', useHint3);
$('#hint3-no').addEventListener('click', renderHint3);
$('#team-search').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll('#team-grid .team-btn').forEach((b) => { b.hidden = !!q && !b.dataset.search.includes(q); });
});
renderSegments(1);
