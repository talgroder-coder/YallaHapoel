// ראש בראש in אחרייך הפועל: two fans play the same 10 stages (the room's seed decides every club and question).
// They don't see each other's game. After stages 2, 5 and 7 each waits for the other and both see the score so far;
// after stage 10, the result. Rooms live in Supabase (supabase/duel.sql, game 'acharaich'), shared with the wheel duel.
import './duel.css';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';
import { playerId, savedNickname } from './leaderboard.js';
import { duelImage } from './duelImage.js';

const ENV = import.meta.env || {};
const URL_ = (ENV.VITE_SUPABASE_URL || SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const KEY = ENV.VITE_SUPABASE_KEY || SUPABASE_PUBLISHABLE_KEY || '';
export const CHECKPOINTS = [2, 5, 7];
const STEPS = 10;
const INVITE = 'בוא לשחק מולי באחרייך הפועל. אותם 10 שלבים לשנינו, ונראה מי האוהד הגדול יותר';

const track = (name, params) => { try { window.yhTrack?.(name, params || {}); } catch { /* ignore */ } };
const num = (n) => Math.round(n || 0).toLocaleString('en-US');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } return null; };
const nameNow = () => { try { return savedNickname() || localStorage.getItem('derbyDayName') || ''; } catch { return ''; } };
const keepName = (n) => { try { localStorage.setItem('derbyDayName', n); } catch { /* ignore */ } };

async function rpc(fn, args) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); const d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error((d && d.message) || 'error');
  return d;
}

/** A small seeded random generator (the same numbers on both phones). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const HTML = `
<div class="dl-ov hidden" id="dl-ov" role="dialog" aria-modal="true" aria-labelledby="dl-title"><div class="dl-card">
  <button type="button" class="dl-x" id="dl-x" aria-label="סגירה"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
  <form data-v="create" id="dl-create" novalidate>
    <div class="dl-k">אחרייך הפועל · ראש בראש</div>
    <h2 id="dl-title">שחקו נגד חבר</h2>
    <p>אותם 10 שלבים לשניכם. אחרי שלב 2, שלב 5 ושלב 7 עוצרים ורואים מי מוביל. בסוף, מי שצבר יותר נקודות מנצח.</p>
    <label for="dl-n1">איך קוראים לך?</label>
    <input id="dl-n1" maxlength="16" autocomplete="nickname" spellcheck="false" placeholder="השם שלך">
    <p class="dl-err" id="dl-e1"></p>
    <button type="submit" class="dl-btn" id="dl-createB">הזמן חבר לשחק נגדו</button>
  </form>
  <div data-v="room">
    <div class="dl-k">אחרייך הפועל · ראש בראש</div>
    <h2>החדר שלך מוכן</h2>
    <p class="dl-s">הקוד של החדר</p>
    <div class="dl-code" id="dl-code">----</div>
    <button type="button" class="dl-btn wa" id="dl-invite">הזמן חבר לשחק נגדו</button>
    <button type="button" class="dl-btn ghost" id="dl-copy">העתקת קישור</button>
    <div class="dl-dots"><i></i><i></i><i></i></div>
    <p>מחכים שהחבר יצטרף…</p>
    <p class="dl-s">החדר פתוח 30 דקות. המשחק מתחיל ברגע שהחבר נכנס.</p>
  </div>
  <form data-v="join" id="dl-join" novalidate>
    <div class="dl-k">הוזמנת לראש בראש</div>
    <h2 id="dl-joinT">מחכים לך</h2>
    <p>אחרייך הפועל: אותם 10 שלבים לשניכם. מי שצובר יותר נקודות מנצח.</p>
    <label for="dl-n2">איך קוראים לך?</label>
    <input id="dl-n2" maxlength="16" autocomplete="nickname" spellcheck="false" placeholder="השם שלך">
    <p class="dl-err" id="dl-e2"></p>
    <button type="submit" class="dl-btn" id="dl-joinB">אני בפנים</button>
  </form>
  <div data-v="gone">
    <div class="dl-k">ראש בראש</div>
    <h2 id="dl-goneT">החדר כבר לא פתוח</h2>
    <p id="dl-goneP">אפשר לפתוח חדר חדש ולהזמין חבר.</p>
    <button type="button" class="dl-btn" id="dl-new1">פתיחת חדר חדש</button>
  </div>
  <div data-v="count">
    <div class="dl-k" id="dl-roundK">ראש בראש</div>
    <div class="dl-vs"><div class="me"><b id="dl-cMe"></b></div><div><b id="dl-cOp"></b></div></div>
    <div class="dl-cd" id="dl-cd">5</div>
    <p>מתחילים…</p>
  </div>
  <div data-v="wait">
    <div class="dl-k" id="dl-waitK">אחרי שלב 2 מתוך 10</div>
    <h2 id="dl-waitT">מחכים לחבר</h2>
    <p id="dl-waitP"></p>
    <div class="dl-dots"><i></i><i></i><i></i></div>
    <button type="button" class="dl-btn ghost" id="dl-nudge">תזרז אותו</button>
    <div id="dl-left" class="hidden"><p class="dl-s">נראה שהחבר יצא מהמשחק.</p><button type="button" class="dl-btn" id="dl-forfeit">לסיים בניצחון טכני</button></div>
  </div>
  <div data-v="sum">
    <div class="dl-k" id="dl-sumK">אחרי שלב 2 מתוך 10</div>
    <div class="dl-lead" id="dl-lead"></div>
    <div class="dl-vs"><div class="me"><b id="dl-sMe"></b><em id="dl-sMs"></em><span id="dl-sMc"></span></div><div><b id="dl-sOp"></b><em id="dl-sOs"></em><span id="dl-sOc"></span></div></div>
    <p class="dl-next" id="dl-next"></p>
  </div>
  <div data-v="end">
    <div class="dl-k">אחרייך הפועל · ראש בראש</div>
    <h2 id="dl-endT"></h2>
    <div class="dl-vs"><div class="me" id="dl-eMeBox"><b id="dl-eMe"></b><em id="dl-eMs"></em><span id="dl-eMc"></span></div><div id="dl-eOpBox"><b id="dl-eOp"></b><em id="dl-eOs"></em><span id="dl-eOc"></span></div></div>
    <div class="dl-series" id="dl-series"></div>
    <p class="dl-note hidden" id="dl-note"></p>
    <button type="button" class="dl-btn" id="dl-again">עוד סיבוב</button>
    <button type="button" class="dl-btn wa" id="dl-share">שתפו בוואטסאפ</button>
    <button type="button" class="dl-btn ghost" id="dl-new2">ראש בראש מול חבר אחר</button>
    <button type="button" class="dl-btn ghost" id="dl-home">חזרה למסך הראשי</button>
  </div>
</div></div>
<div class="dl-toast hidden" id="dl-toast" role="status"></div>`;

/**
 * hooks: start(seed, round) starts a fresh duel game; resume(step) continues after a checkpoint;
 * home() goes back to the home screen.
 */
export function setupDuel(hooks) {
  document.body.insertAdjacentHTML('beforeend', HTML);
  const $ = (id) => document.getElementById(id);
  let me = null, S = null, round = 0, poller = null, cd = null, t0 = 0, from = 'home', chain = Promise.resolve();
  let waitStep = 0, sumT = null, doneRound = 0, endedRound = 0, lastRes = 'draw', totals = [], corrects = [], nudges = 0, nudgeAt = 0, seenZ = {};

  const other = () => (me.role === 'host' ? 'guest' : 'host');
  const opName = () => (S && S[other()]) || 'החבר';
  const myName = () => (S && S[me.role]) || '';
  const link = (src) => `${location.origin}/?c=${me.code}&src=${src}`;
  const hide = (el, on = true) => el.classList.toggle('hidden', on);
  function view(v) { hooks.quiet?.(); $('dl-ov').querySelectorAll('[data-v]').forEach((x) => hide(x, x.dataset.v !== v)); hide($('dl-ov'), false); }
  const close = () => hide($('dl-ov'));
  let toastT = null;
  function toast(t) { const x = $('dl-toast'); x.textContent = t; hide(x, false); clearTimeout(toastT); toastT = setTimeout(() => hide(x), 2800); }

  function poll() { if (me) rpc('duel_state', { p_code: me.code, p_token: me.token }).then((v) => { if (v) update(v); }).catch(() => {}); }
  function startPolling() { if (!poller) { poll(); poller = setInterval(poll, 1500); } }
  function stopPolling() { clearInterval(poller); poller = null; }

  function update(v) {
    S = v;
    const L = v[other() + '_live'];
    if (L && typeof L.z === 'number') { if (seenZ[v.round] != null && L.z > seenZ[v.round]) { toast(`${opName()} אומר: תזרז!`); try { navigator.vibrate?.(200); } catch { /* ignore */ } } seenZ[v.round] = L.z; }
    if (v.state === 'waiting') { if (me.role === 'host') { $('dl-code').textContent = me.code; view('room'); } return; }
    if (v.state === 'playing' && v.round !== round) return begin(v);
    if (v.state === 'playing' && waitStep) return renderWait();
    if (v.state === 'done') {
      if (!round) { round = v.round; doneRound = round; }
      if (v.forfeit && doneRound !== round) { waitStep = 0; clearInterval(sumT); sumT = null; doneRound = round; }
      if (doneRound === round) showEnd();
    }
  }

  // ---- a round: countdown, then the game itself (main.js) ----
  function begin(v) {
    round = v.round; waitStep = 0; clearInterval(sumT); sumT = null; totals = []; corrects = []; nudges = 0;
    $('dl-cMe').textContent = myName(); $('dl-cOp').textContent = opName();
    $('dl-roundK').textContent = round > 1 ? `ראש בראש · סיבוב ${round}` : 'ראש בראש';
    const at = Date.now() + Math.max(0, v.starts_in_ms || 0);
    view('count'); clearInterval(cd);
    const tick = () => {
      const left = at - Date.now();
      if (left > 0) { $('dl-cd').textContent = Math.ceil(left / 1000); return; }
      clearInterval(cd); close(); t0 = Date.now();
      track('game_start', { game: 'duel_a' });
      hooks.start(v.seed, round);
    };
    tick(); cd = setInterval(tick, 100);
  }

  // what this player has done so far: totals after each stage (for the summaries) and the nudge count
  function pushLive() { if (me) return rpc('duel_live', { p_code: me.code, p_token: me.token, p_round: round, p_live: { t: totals, c: corrects, z: nudges } }).catch(() => {}); return Promise.resolve(); }
  function report(step, total, correct) {
    totals[step - 1] = Math.round(total); corrects[step - 1] = correct;
    const r = round;
    // the totals go out first: after the last stage the round closes and takes no more updates
    chain = chain.then(() => pushLive()).then(() => {
      let tries = 0;
      const go = () => rpc('duel_progress', { p_code: me.code, p_token: me.token, p_round: r, p_step: step, p_total: Math.round(total) })
        .then((v) => { if (v) update(v); })
        .catch(() => { if (++tries < 4) return new Promise((ok) => setTimeout(ok, 800 * tries)).then(go); return null; });
      return go();
    });
  }

  // ---- after stages 2, 5 and 7: wait for the friend, then the score so far for both ----
  function checkpoint(step) {
    waitStep = step; clearInterval(sumT); sumT = null;
    $('dl-waitK').textContent = $('dl-sumK').textContent = `אחרי שלב ${step} מתוך ${STEPS}`;
    view('wait'); renderWait(); poll();
  }
  function renderWait() {
    if (!S || !waitStep) return;
    const oq = S[other() + '_q'], L = S[other() + '_live'] || {}, idle = S[other() + '_idle'];
    const otherTotal = (L.t || [])[waitStep - 1];
    if (oq < waitStep || otherTotal == null) {
      $('dl-waitT').textContent = `מחכים ל${opName()}`;
      $('dl-waitP').textContent = `${opName()} עוד בשלב ${Math.min(oq + 1, STEPS)}`;
      hide($('dl-left'), !(idle != null && idle > 90));
      return;
    }
    if (sumT) return;
    // both got here: the score so far, and the next stage in 6 seconds
    const ms = totals[waitStep - 1] || 0, d = ms - otherTotal;
    const mc = corrects[waitStep - 1] || 0, oc = (L.c || [])[waitStep - 1] || 0;
    $('dl-lead').textContent = d > 0 ? `אתה מוביל ב־${num(d)}` : d < 0 ? `${opName()} מוביל ב־${num(-d)}` : 'שוויון!';
    $('dl-sMe').textContent = myName(); $('dl-sMs').textContent = num(ms); $('dl-sMc').textContent = `${mc} מתוך ${waitStep} נכון`;
    $('dl-sOp').textContent = opName(); $('dl-sOs').textContent = num(otherTotal); $('dl-sOc').textContent = `${oc} מתוך ${waitStep} נכון`;
    view('sum');
    const step = waitStep;
    let left = 6;
    const tick = () => {
      if (left <= 0) { clearInterval(sumT); sumT = null; waitStep = 0; close(); hooks.resume(step); return; }
      $('dl-next').textContent = `שלב ${step + 1} מתחיל בעוד ${left}…`; left -= 1;
    };
    tick(); sumT = setInterval(tick, 1000);
  }
  function finish() {
    doneRound = round; waitStep = 0;
    $('dl-waitK').textContent = 'סיימת את 10 השלבים'; $('dl-waitT').textContent = `מחכים ל${opName()}`; $('dl-waitP').textContent = '';
    view('wait');
    if (S) update(S);
    poll();
    // the friend is still playing: show how far they are
    const tick = setInterval(() => { if (doneRound !== round || !S || S.state !== 'playing') return clearInterval(tick);
      const oq = S[other() + '_q'], idle = S[other() + '_idle'];
      $('dl-waitP').textContent = `${opName()} עוד בשלב ${Math.min(oq + 1, STEPS)}`; hide($('dl-left'), !(idle != null && idle > 90)); }, 1000);
  }

  function showEnd() {
    const ms = S[me.role + '_score'], os = S[other() + '_score'], mw = S[me.role + '_wins'], ow = S[other() + '_wins'];
    const res = S.forfeit ? (S.forfeit === other() ? 'win' : 'lose') : ms > os ? 'win' : ms < os ? 'lose' : 'draw';
    lastRes = res;
    $('dl-endT').textContent = S.forfeit === other() ? `ניצחון טכני! ${opName()} יצא מהמשחק` : S.forfeit === me.role ? 'יצאת באמצע, אז זה הפסד טכני'
      : res === 'win' ? `ניצחת את ${opName()}!` : res === 'lose' ? `${opName()} ניצח הפעם` : 'תיקו!';
    const L = S[other() + '_live'] || {};
    $('dl-eMe').textContent = myName(); $('dl-eMs').textContent = num(ms); $('dl-eMc').textContent = `${corrects.length ? corrects[corrects.length - 1] || 0 : 0} מתוך ${STEPS} נכון`;
    $('dl-eOp').textContent = opName(); $('dl-eOs').textContent = num(os); $('dl-eOc').textContent = (L.c || []).length ? `${L.c[L.c.length - 1]} מתוך ${STEPS} נכון` : '';
    $('dl-eMeBox').classList.toggle('win', res === 'win'); $('dl-eOpBox').classList.toggle('win', res === 'lose');
    const rounds = mw + ow + S.draws;
    $('dl-series').innerHTML = rounds > 1 ? (mw === ow ? `שוויון ${mw}–${ow} בסדרה` : `${esc(mw > ow ? myName() : opName())} מוביל ${Math.max(mw, ow)}–${Math.min(mw, ow)}`)
      + `<small>אחרי ${rounds} סיבובים${S.draws ? ' · ' + S.draws + ' תיקו' : ''}</small>` : '';
    const mine = S[me.role + '_again'], his = S[other() + '_again'];
    $('dl-again').disabled = !!mine;
    $('dl-again').textContent = mine ? `מחכים ש${opName()} יסכים…` : res === 'lose' ? (his ? 'יאללה, סיבוב נקמה!' : 'נקמה! עוד סיבוב') : his ? 'יאללה, עוד סיבוב!' : 'עוד סיבוב';
    hide($('dl-note'), !his || !!mine); $('dl-note').textContent = res === 'win' ? `${opName()} רוצה סיבוב נקמה` : `${opName()} רוצה עוד סיבוב`;
    view('end');
    if (endedRound !== round && doneRound === round) {
      endedRound = round;
      track('game_end', { game: 'duel_a', duration_s: Math.round((Date.now() - t0) / 1000), won: res === 'win', score: ms });
    }
  }

  function gone(t, p) { if (t) $('dl-goneT').textContent = t; if (p) $('dl-goneP').textContent = p; view('gone'); }
  function share(text, url, method) {
    track('duel_invite', { method });
    if (navigator.share) { navigator.share({ title: 'אחרייך הפועל', text, url }).catch(() => {}); return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank', 'noopener');
  }
  function reset() { stopPolling(); me = null; S = null; round = 0; waitStep = 0; clearInterval(sumT); sumT = null; history.replaceState(null, '', location.pathname); }
  function open(src) { from = src || 'home'; $('dl-n1').value = nameNow(); $('dl-e1').textContent = ''; view('create'); $('dl-n1').focus(); }

  $('dl-create').onsubmit = (e) => {
    e.preventDefault();
    const n = $('dl-n1').value.trim().replace(/\s+/g, ' ');
    if (!n) { $('dl-e1').textContent = 'צריך שם, כדי שהחבר ידע נגד מי הוא משחק.'; $('dl-n1').focus(); return; }
    keepName(n); $('dl-createB').disabled = true;
    rpc('duel_create', { p_name: n, p_player: playerId(), p_game: 'acharaich' }).then((v) => {
      me = { code: v.code, token: v.token, role: 'host' }; ls('duelA:' + v.code, me);
      history.replaceState(null, '', `${location.pathname}?c=${v.code}`);
      track('duel_create', { from: 'acharaich_' + from });
      update(v); startPolling();
    }).catch(() => { $('dl-e1').textContent = 'לא הצלחנו לפתוח חדר. נסו שוב בעוד רגע.'; }).finally(() => { $('dl-createB').disabled = false; });
  };
  $('dl-invite').onclick = () => share(INVITE, link('duel_invite'), navigator.share ? 'acharaich_menu' : 'acharaich_wa');
  $('dl-copy').onclick = () => {
    const url = link('duel_invite'), b = $('dl-copy');
    const ok = () => { b.textContent = 'הקישור הועתק'; setTimeout(() => { b.textContent = 'העתקת קישור'; }, 1800); track('duel_invite', { method: 'acharaich_copy' }); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(`${INVITE}\n${url}`).then(ok, () => prompt('העתיקו את הקישור:', url));
    else prompt('העתיקו את הקישור:', url);
  };
  let code = '';
  $('dl-join').onsubmit = (e) => {
    e.preventDefault();
    const n = $('dl-n2').value.trim().replace(/\s+/g, ' ');
    if (!n) { $('dl-e2').textContent = 'צריך שם, כדי שהחבר ידע נגד מי הוא משחק.'; $('dl-n2').focus(); return; }
    keepName(n); $('dl-joinB').disabled = true;
    rpc('duel_join', { p_code: code, p_name: n, p_player: playerId() }).then((v) => {
      me = { code: v.code, token: v.token, role: 'guest' }; ls('duelA:' + v.code, me);
      track('duel_join', { round: 1 });
      update(v); startPolling();
    }).catch((err) => {
      if (/full/.test(err.message)) gone('מישהו כבר הצטרף לחדר הזה', 'בכל חדר משחקים רק שניים. אפשר לפתוח חדר חדש ולהזמין חבר.');
      else if (/expired|no room/.test(err.message)) gone();
      else $('dl-e2').textContent = 'משהו השתבש. נסו שוב.';
    }).finally(() => { $('dl-joinB').disabled = false; });
  };
  $('dl-nudge').onclick = () => {
    if (Date.now() - nudgeAt < 15000) { toast('שלחת כבר. עוד רגע אפשר שוב'); return; }
    nudgeAt = Date.now(); nudges += 1; pushLive();
    $('dl-nudge').textContent = 'נשלח!'; setTimeout(() => { $('dl-nudge').textContent = 'תזרז אותו'; }, 2000);
  };
  $('dl-forfeit').onclick = () => rpc('duel_forfeit', { p_code: me.code, p_token: me.token }).then((v) => {
    if (v && v.state === 'done') { waitStep = 0; doneRound = round; }
    if (v) update(v);
  }).catch(() => {});
  $('dl-again').onclick = () => {
    $('dl-again').disabled = true; track('duel_again', { round: round + 1 });
    rpc('duel_again', { p_code: me.code, p_token: me.token }).then(update).catch(() => { $('dl-again').disabled = false; });
  };
  // the result as a picture (phones that can share files), with the invitation and the link as the message
  $('dl-share').onclick = async () => {
    const ms = S[me.role + '_score'], os = S[other() + '_score'];
    const text = lastRes === 'win' ? `ניצחתי את ${opName()} ${num(ms)}–${num(os)} בראש בראש של אחרייך הפועל. ${INVITE}`
      : lastRes === 'lose' ? `הפסדתי ל${opName()} בראש בראש של אחרייך הפועל. ${INVITE}` : INVITE;
    const url = `${location.origin}/?src=duel_share`;
    try {
      const L = S[other() + '_live'] || {};
      const blob = await duelImage({ res: lastRes, me: myName(), op: opName(), ms, os, steps: STEPS,
        mc: corrects.length ? corrects[corrects.length - 1] || 0 : 0, oc: (L.c || []).length ? L.c[L.c.length - 1] || 0 : 0, logo: '/hapoel.png' });
      const file = blob && new File([blob], 'rosh-berosh.png', { type: 'image/png' });
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        track('duel_invite', { method: 'acharaich_result_image' });
        await navigator.share({ files: [file], text: `${text}\n${url}` });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    share(text, url, 'acharaich_result');
  };
  $('dl-new1').onclick = () => { reset(); open('duel_gone'); };
  $('dl-new2').onclick = () => { reset(); hooks.home(); open('duel_new'); };
  $('dl-home').onclick = () => { reset(); close(); hooks.home(); };
  $('dl-x').onclick = () => {
    if (!me) { close(); return; }
    if (confirm('לצאת מהראש בראש?')) { reset(); close(); hooks.home(); }
  };

  // a link with ?c=ROOM: join it (or carry on in it after a refresh)
  const q = new URLSearchParams(location.search);
  code = (q.get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (code) {
    const mine = ls('duelA:' + code);
    if (mine && mine.token) { me = mine; startPolling(); }
    else {
      rpc('duel_state', { p_code: code }).then((v) => {
        if (!v || v.expired) return gone();
        if (v.game && v.game !== 'acharaich') { location.replace(`/wheel/?c=${code}&src=${q.get('src') || 'duel_invite'}`); return; }
        if (v.guest) return gone('מישהו כבר הצטרף לחדר הזה', 'בכל חדר משחקים רק שניים. אפשר לפתוח חדר חדש ולהזמין חבר.');
        $('dl-joinT').textContent = `${v.host} מזמין אותך לשחק מולו`;
        $('dl-n2').value = nameNow(); view('join');
      }).catch(() => gone('לא הצלחנו לפתוח את החדר', 'בדקו את החיבור ונסו שוב, או פתחו חדר חדש.'));
    }
  }

  return { open, report, checkpoint, finish, get active() { return !!me && !!round; } };
}
