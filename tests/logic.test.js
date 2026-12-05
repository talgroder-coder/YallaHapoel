import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pointsAt, scoreGuess, hintChoices, streakOf, trend, heatSegments, pickClubs, parseStreetViewUrl, haversine, COUNTRY_POINTS,
} from '../src/logic.js';
import { CLUBS, LEAGUES } from '../src/data/clubs.js';

const club = (id) => CLUBS.find((c) => c.id === id);

test('points shrink with distance, capped 100..1000', () => {
  assert.equal(pointsAt(1000), 1000);
  assert.equal(pointsAt(700), 700);
  assert.equal(pointsAt(1300), 1000);
  assert.equal(pointsAt(50), 100);
});

test('scoring: right club, shared ground, right country, wrong', () => {
  assert.deepEqual(scoreGuess(club('chelsea'), club('chelsea'), 700), { result: 'correct', points: 700 });
  assert.equal(scoreGuess(club('inter'), club('milan'), 2000).result, 'correct');
  assert.equal(scoreGuess(club('maccabi-ta'), club('hapoel-ta'), 2000).result, 'correct');
  assert.deepEqual(scoreGuess(club('chelsea'), club('arsenal'), 1000), { result: 'country', points: COUNTRY_POINTS });
  assert.deepEqual(scoreGuess(club('chelsea'), club('barcelona'), 1000), { result: 'wrong', points: 0 });
});

test('trend with slack', () => {
  assert.equal(trend(null, 2000), 'same');
  assert.equal(trend(2000, 1980), 'warmer');
  assert.equal(trend(1980, 2000), 'colder');
  assert.equal(trend(2000, 1998), 'same');
});

test('heat segments', () => {
  assert.equal(heatSegments(1250), 1);
  assert.equal(heatSegments(0), 10);
  assert.ok(heatSegments(500) > heatSegments(1000));
});

test('pickClubs never takes two clubs from one shared ground', () => {
  for (let s = 0; s < 200; s++) {
    let seed = s + 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const picked = pickClubs(CLUBS, 11, rand);
    assert.equal(picked.length, 11);
    const groups = picked.filter((c) => c.group).map((c) => c.group);
    assert.equal(new Set(groups).size, groups.length);
  }
});

test('parses the Stamford Bridge Street View link', () => {
  const url = 'https://www.google.com/maps/place/Stamford+Bridge/@51.4849804,-0.1968389,6a,75y,154.81h,80.74t/data=!3m7!1e1!3m5!1sJny-_x8RKtsJaNKbx4roQw!2e0!6shttps:%2F%2Fstreetviewpixels-pa.clients6.google.com%2Fv1%2Fthumbnail!7i16384!8i8192';
  const p = parseStreetViewUrl(url);
  assert.equal(p.pano, 'Jny-_x8RKtsJaNKbx4roQw');
  assert.equal(p.lat, 51.4849804);
  assert.equal(p.lng, -0.1968389);
  assert.equal(p.heading, 154.81);
  assert.ok(Math.abs(p.pitch - -9.26) < 0.01);
  const d = haversine(p, club('chelsea'));
  assert.ok(d > 450 && d < 650, `distance ${d}`);
});

test('club data is complete', () => {
  const ids = new Set();
  for (const c of CLUBS) {
    assert.ok(!ids.has(c.id), `duplicate ${c.id}`);
    ids.add(c.id);
    assert.ok(LEAGUES.some((l) => l.id === c.league), c.id);
    assert.ok(Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180, c.id);
  }
  const counts = Object.fromEntries(LEAGUES.map((l) => [l.id, CLUBS.filter((c) => c.league === l.id).length]));
  assert.deepEqual(counts, { en: 20, es: 20, it: 20, de: 18, ar: 30, fr: 18, il: 14, il2: 16, en2: 24, es2: 22, it2: 20, de2: 18, fr2: 18, ar2: 36 });
});

test('starts must be Google street imagery with arrows', async () => {
  const { isWalkableStreet } = await import('../src/maps.js');
  assert.equal(isWalkableStreet({ links: [{}], copyright: '© 2025 Google' }), true);
  assert.equal(isWalkableStreet({ links: [], copyright: '© 2025 Google' }), false);
  assert.equal(isWalkableStreet(null), false);
});

test('direction hint helpers', async () => {
  const { nextColdStreak, relativeDirection } = await import('../src/logic.js');
  let s = 0;
  for (const t of ['colder', 'same', 'colder', 'colder']) s = nextColdStreak(s, t);
  assert.equal(s, 3);
  assert.equal(nextColdStreak(3, 'warmer'), 0);
  assert.equal(relativeDirection(10, 350).words, 'straight ahead');
  assert.equal(relativeDirection(90, 0).words, 'to your right');
  assert.equal(relativeDirection(180, 0).words, 'behind you');
  assert.equal(relativeDirection(0, 90).words, 'to your left');
});

test('no country credit when only one league is active', () => {
  assert.deepEqual(scoreGuess(club('beitar'), club('netanya'), 1000, { countryCredit: false }), { result: 'wrong', points: 0 });
  assert.equal(scoreGuess(club('beitar'), club('hapoel-jlm'), 1000, { countryCredit: false }).result, 'correct');
});

test('every playable stadium has facts for the result screen', async () => {
  const { STADIUM_INFO } = await import('../src/data/stadiums.js');
  for (const c of CLUBS.filter((x) => !x.league.endsWith('2'))) {
    const info = STADIUM_INFO[c.stadium];
    assert.ok(info, `no info for ${c.stadium}`);
    assert.ok(info.facts.length >= 2, c.stadium);
  }
});

test('every English string has a Hebrew translation, and every active club a Hebrew name', async () => {
  const { _test } = await import('../src/i18n.js');
  const { STRINGS, CLUB_HE } = _test;
  const missing = Object.keys(STRINGS.en).filter((k) => !(k in STRINGS.he));
  assert.deepEqual(missing, []);
  for (const c of CLUBS) assert.ok(CLUB_HE[c.id], c.id);
  const { STADIUM_INFO } = await import('../src/data/stadiums.js');
  for (const c of CLUBS.filter((x) => !x.league.endsWith('2'))) {
    const he = STADIUM_INFO[c.stadium].he;
    assert.ok(he?.name && he?.city && he?.facts?.length >= 2, c.stadium);
  }
});

test('leaderboard helpers', async () => {
  const { cleanNickname, periodStart } = await import('../src/leaderboard.js');
  assert.equal(cleanNickname('  Tal   G  '), 'Tal G');
  assert.equal(cleanNickname('<script>x'), 'scriptx');
  assert.equal(cleanNickname('a'.repeat(40)).length, 20);
  assert.equal(cleanNickname('   '), '');
  const now = new Date('2026-11-29T15:30:00');
  assert.equal(new Date(periodStart('today', now)).getHours(), 0);
  assert.equal(new Date(now) - new Date(periodStart('week', now)), 7 * 24 * 3600 * 1000);
  assert.equal(periodStart('all', now), null);
});

test('every playable country has a league, a Hebrew name and unique club ids', async () => {
  const { PLAYABLE, LEAGUES } = await import('../src/data/clubs.js');
  const { _test } = await import('../src/i18n.js');
  assert.deepEqual(PLAYABLE, ['il', 'en', 'es', 'it', 'de', 'fr', 'ar']);
  for (const id of PLAYABLE) assert.ok(LEAGUES.find((l) => l.id === `${id}2`), `${id}2`);
  for (const id of PLAYABLE) assert.ok(LEAGUES.find((l) => l.id === id) && _test.LEAGUE_HE[id], id);
  const ids = CLUBS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('every club sharing a stadium counts as a correct answer', () => {
  const byStadium = {};
  for (const c of CLUBS) (byStadium[`${c.league}|${c.stadium}`] ||= []).push(c);
  for (const clubs of Object.values(byStadium)) {
    for (const answer of clubs) for (const guess of clubs) {
      assert.equal(scoreGuess(answer, guess, 900).result, 'correct', `${answer.id} / ${guess.id}`);
    }
  }
  assert.equal(scoreGuess(club('inter'), club('milan'), 900).result, 'correct');
  assert.equal(scoreGuess(club('hapoel-ta'), club('maccabi-ta'), 900).result, 'correct');
});

test('start arrows: one must point roughly towards the ground', async () => {
  const { pointsToward } = await import('../src/maps.js');
  assert.equal(pointsToward([{ heading: 10 }], 60), true);
  assert.equal(pointsToward([{ heading: 350 }], 40), true); // wraps past north
  assert.equal(pointsToward([{ heading: 200 }], 20), false); // only away from it
  assert.equal(pointsToward([{ heading: 200 }, { heading: 95 }], 30), true);
  assert.equal(pointsToward([], 0), false);
});

test('Yalla Hapoel: 10 mixed stages, never two of a kind in a row', async () => {
  const { STAGES, ROUNDS, skyPoints, quizPoints, speedPoints } = await import('../src/logic.js');
  const { QUESTIONS, SPEED } = await import('../src/data/questions.js');
  const { GUIDES } = await import('../src/data/guides.js');
  assert.equal(ROUNDS, 10);
  assert.deepEqual(STAGES.map((x) => x.mode), ['quiz', 'walk', 'sky', 'quiz', 'quiz', 'quiz', 'walk', 'quiz', 'quiz', 'speed']);
  const { BANK } = await import('../src/data/bank.js');
  const kinds = STAGES.map((x) => x.q || x.mode);
  assert.equal(new Set(kinds.filter((k) => k !== 'walk')).size, kinds.length - 2, 'every stage but the two walk stages is its own kind');
  for (const st of STAGES) {
    assert.ok(GUIDES[st.guide], st.guide);
    if (st.mode === 'quiz') {
      const q = BANK[st.q][0] || QUESTIONS[st.q];
      assert.ok(q && q.options[q.answer], st.q);
      assert.equal(new Set(q.options).size, q.options.length);
      assert.ok(q.source.length);
    }
  }
  assert.equal(SPEED.statements.length, 3);
  assert.deepEqual([20, 14, 0].map(skyPoints), [1000, 700, 0]);
  assert.deepEqual([quizPoints(10), quizPoints(7.25), quizPoints(0), quizPoints(10, 10, true)], [1000, 725, 0, 500]);
  assert.deepEqual([0, 1, 2, 3].map(speedPoints), [0, 300, 600, 1000]);
});

test('sky stage: 6 choices, the right one and 5 from other grounds', async () => {
  const { EUROPE } = await import('../src/data/europe.js');
  for (const a of EUROPE) {
    const h = hintChoices(a, EUROPE, Math.random, 6);
    assert.equal(h.length, 6);
    assert.equal(new Set(h.map((c) => c.id)).size, 6);
    assert.ok(h.slice(1).every((c) => c.stadium !== a.stadium));
  }
});

test('Europe: every opponent has a Hebrew name, a location and our results', async () => {
  const { EUROPE, MEETINGS } = await import('../src/data/europe.js');
  assert.equal(EUROPE.length, 46);
  assert.equal(EUROPE.filter((c) => c.homeAbroad).length, 5);
  const ids = EUROPE.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of EUROPE) {
    assert.ok(/[\u0590-\u05FF]/.test(c.he), c.id);
    assert.ok(c.country && c.city && c.stadium, c.id);
    assert.ok(Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180 && c.lat !== 0, c.id);
    assert.ok(MEETINGS[c.id]?.length, `results for ${c.id}`);
  }
  for (const id of ['chelsea', 'milan', 'home-gsp', 'home-miskolc', 'atalanta']) assert.ok(ids.includes(id), id);
});

test('hint halves the points still on offer, only for a right answer', () => {
  const a = club('hapoel-tlv') || CLUBS.find((c) => c.league === 'il');
  const full = scoreGuess(a, a, 700, { start: 1000 }).points;
  assert.equal(scoreGuess(a, a, 700, { start: 1000, hint: true }).points, Math.round(full / 2));
  const wrong = CLUBS.find((c) => c.league === 'il' && c.stadium !== a.stadium);
  assert.equal(scoreGuess(a, wrong, 700, { start: 1000, hint: true, countryCredit: false }).points, 0);
});

test('hint keeps 3 clubs: the answer and two from other grounds', () => {
  const il = CLUBS.filter((c) => c.league === 'il');
  for (const a of il) {
    const h = hintChoices(a, il);
    assert.equal(h.length, 3);
    assert.equal(h[0].id, a.id);
    assert.equal(new Set(h.map((c) => c.id)).size, 3);
    assert.ok(h.slice(1).every((c) => c.stadium !== a.stadium));
  }
});

test('streak counts correct answers in a row at the end', () => {
  const r = (x) => ({ result: x });
  assert.equal(streakOf([]), 0);
  assert.equal(streakOf([r('correct'), r('wrong'), r('correct'), r('correct')]), 2);
  assert.equal(streakOf([r('correct'), r('wrong')]), 0);
});

test('every stage starts at full value: 1,000 for 1 km, 500 for 500 m', async () => {
  const { maxPointsFor } = await import('../src/logic.js');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(maxPointsFor), [1000, 1000, 1000, 1000, 1000, 1000]);
  // start point 930 m out: still 1,000 at the start, half way = 500
  assert.equal(pointsAt(930, 930, 1000), 1000);
  assert.equal(pointsAt(465, 930, 1000), 500);
  // 500 m stage that starts 470 m out
  assert.equal(pointsAt(470, 470, 500), 500);
  assert.equal(pointsAt(235, 470, 500), 250);
  assert.equal(pointsAt(5, 470, 500), 50);
});


test('question bank: one per type, no repeats until a type runs out, speed mixes true and false', async () => {
  const { BANK, SPEED_BANK } = await import('../src/data/bank.js');
  const { drawQuestions } = await import('../src/logic.js');
  let seen = [];
  const got = new Set();
  for (let g = 0; g < 11; g++) {
    const d = drawQuestions(BANK, SPEED_BANK, seen);
    seen = d.seen;
    for (const type of Object.keys(BANK)) assert.ok(d.questions[type]);
    assert.equal(d.speed.length, 3);
    assert.ok(d.speed.some((s) => s.truth) && d.speed.some((s) => !s.truth));
    assert.equal(new Set(d.speed).size, 3);
    got.add(BANK.first.indexOf(d.questions.first));
  }
  assert.equal(got.size, 11);
  for (const [type, list] of Object.entries(BANK)) for (const q of list) assert.ok(q.answer >= 0 && q.answer < q.options.length, type);
});

test('tifo stage: 19 picked tifos, each a unique answer with a gallery photo and a wiki-checked note', async () => {
  const { TIFOS, TIFO_QUESTIONS } = await import('../src/data/tifos.js');
  assert.equal(TIFOS.length, 19);
  assert.equal(new Set(TIFOS.map((t) => t.opp + t.home + t.season)).size, 19);
  for (const q of TIFO_QUESTIONS) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.img.startsWith('https://www.ultrashapoel.com/gallery/'));
    assert.ok(q.note.includes('·'));
  }
});
