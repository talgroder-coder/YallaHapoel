// Streak celebrations for אחרייך הפועל: one scene per correct answer in a row.
// 1 confetti · 2 smoke · 3 smoke + flares · 4 shirtless fans storm the screen
// 5 masked ultra throws a flare at the camera (black-out) · 6 massive smoke + flares · 7 fireworks
// Everything is drawn live (canvas + one SVG), nothing to download.

const RED = [226, 0, 26];
const WHITE = [255, 255, 255];
const SKIN = ['#F1C7A5', '#E0AC82', '#C68A5E', '#A86B43', '#8A5434', '#F5D4B8'];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let layer = null;
let canvas = null;
let ctx = null;
let raf = 0;
let parts = [];
let emitters = [];
let actors = [];
let start = 0;
let length = 0;
let timers = [];
let W = 0;
let H = 0;
let tint = null;

// ---------- soft sprites (smoke puffs and glows) ----------
const spriteCache = new Map();
function sprite(rgb, kind = 'smoke') {
  const key = rgb.join() + kind;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  const [r, gg, b] = rgb;
  if (kind === 'glow') {
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, `rgba(${r},${gg},${b},0.95)`);
    grad.addColorStop(0.5, `rgba(${r},${gg},${b},0.35)`);
    grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  } else {
    grad.addColorStop(0, `rgba(${r},${gg},${b},0.85)`);
    grad.addColorStop(0.45, `rgba(${r},${gg},${b},0.5)`);
    grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  spriteCache.set(key, c);
  return c;
}

// ---------- particles ----------
function confetti(n, fromTop = true) {
  for (let i = 0; i < n; i++) {
    parts.push({
      type: 'confetti',
      x: fromTop ? rnd(0, W) : W / 2 + rnd(-60, 60),
      y: fromTop ? rnd(-H * 0.6, -10) : H * 0.55,
      vx: fromTop ? rnd(-60, 60) : rnd(-700, 700),
      vy: fromTop ? rnd(80, 260) : rnd(-1100, -450),
      w: rnd(7, 13), h: rnd(10, 20), rot: rnd(0, 6.28), vr: rnd(-9, 9), flip: rnd(0, 6.28),
      color: Math.random() < 0.55 ? '#E2001A' : '#FFFFFF', life: rnd(3.2, 4.6), age: 0,
    });
  }
}
function smokePuff(x, y, opts = {}) {
  const white = opts.white ?? Math.random() < 0.42;
  parts.push({
    type: 'smoke', x, y,
    vx: opts.vx ?? rnd(-30, 30), vy: opts.vy ?? rnd(-190, -90),
    r: opts.r ?? rnd(40, 80), grow: opts.grow ?? rnd(55, 110),
    rgb: white ? [236, 236, 236] : (Math.random() < 0.3 ? [180, 0, 20] : RED),
    a: opts.a ?? rnd(0.35, 0.6), life: opts.life ?? rnd(2.6, 4.2), age: 0, spin: rnd(-1, 1),
  });
}
function spark(x, y, vx, vy, rgb = [255, 120, 90], life = rnd(0.35, 0.8), size = rnd(1.5, 3.2)) {
  parts.push({ type: 'spark', x, y, vx, vy, rgb, life, age: 0, size, g: 520 });
}
function burst(x, y, rgb, n = 90) {
  const speed = rnd(260, 420);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.05, 0.05);
    const v = speed * rnd(0.55, 1);
    parts.push({
      type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rgb: Math.random() < 0.15 ? [255, 255, 255] : rgb,
      life: rnd(1.1, 1.8), age: 0, size: rnd(1.8, 3.2), g: 160, drag: 1.6, twinkle: Math.random() < 0.4,
    });
  }
  parts.push({ type: 'flash', x, y, r: 170, rgb, life: 0.35, age: 0 });
}

// A held flare: an arm comes up from the bottom edge, the flare burns red and throws sparks + smoke.
function flare(x, opts = {}) {
  const e = {
    type: 'flare', baseX: x, from: opts.from ?? 0, to: opts.to ?? length, phase: rnd(0, 6.28),
    reach: opts.reach ?? rnd(0.2, 0.42), skin: pick(SKIN), smoke: opts.smoke ?? 1, sway: rnd(18, 40),
    x: 0, y: 0,
  };
  emitters.push(e);
  return e;
}
function rocket(delay) {
  emitters.push({
    type: 'rocket', from: delay, x: rnd(W * 0.12, W * 0.88), y: H + 10,
    vx: rnd(-50, 50), vy: -rnd(H * 0.95, H * 1.25), apex: rnd(H * 0.12, H * 0.45),
    rgb: Math.random() < 0.6 ? RED : WHITE, done: false,
  });
}

// ---------- shirtless fans ----------
function fan(delay) {
  const side = pick(['left', 'right', 'bottom', 'bottom']);
  const s = rnd(0.7, 1.6);
  const y = rnd(H * 0.55, H * 1.05);
  let x;
  let vx;
  if (side === 'left') { x = -80; vx = rnd(260, 480); } else if (side === 'right') { x = W + 80; vx = -rnd(260, 480); } else { x = rnd(0, W); vx = rnd(-120, 120); }
  actors.push({
    type: 'fan', from: delay, x, y: side === 'bottom' ? H + 160 * s : y, ty: y, vx, s, grow: rnd(0.05, 0.35),
    skin: pick(SKIN), hair: pick(['#1b1410', '#2b1d12', '#4a3420', '#0e0e0e', 'none']),
    shorts: pick(['#111111', '#E2001A', '#1d1d1d', '#ffffff']), phase: rnd(0, 6.28),
    hold: pick(['scarf', 'shirt', 'fists', 'scarf', 'flag']), shout: rnd(0.6, 1),
  });
}

function drawFan(f, t) {
  const age = t - f.from;
  const s = f.s * (1 + f.grow * age);
  const run = Math.sin(age * 13 + f.phase);
  const bob = Math.abs(Math.sin(age * 13 + f.phase)) * 14 * s;
  const x = f.x;
  const y = f.y - bob;
  const dir = f.vx >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  // legs
  ctx.strokeStyle = f.skin;
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-8, -40); ctx.lineTo(-8 + run * 18 * dir, 18);
  ctx.moveTo(8, -40); ctx.lineTo(8 - run * 18 * dir, 18);
  ctx.stroke();
  // shorts
  ctx.fillStyle = f.shorts;
  ctx.beginPath();
  ctx.roundRect(-22, -62, 44, 30, 6);
  ctx.fill();
  if (f.shorts === '#ffffff') { ctx.fillStyle = '#E2001A'; ctx.fillRect(-22, -42, 44, 5); }
  // torso (no shirt!)
  ctx.fillStyle = f.skin;
  ctx.beginPath();
  ctx.moveTo(-26, -128); ctx.quadraticCurveTo(-30, -60, -20, -58); ctx.lineTo(20, -58); ctx.quadraticCurveTo(30, -60, 26, -128); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -118); ctx.lineTo(0, -78);
  ctx.moveTo(-14, -108); ctx.quadraticCurveTo(-6, -100, -1, -106);
  ctx.moveTo(14, -108); ctx.quadraticCurveTo(6, -100, 1, -106);
  ctx.stroke();
  // arms up, waving
  const wave = Math.sin(age * 9 + f.phase) * 10;
  ctx.strokeStyle = f.skin;
  ctx.lineWidth = 12;
  ctx.beginPath();
  const lh = { x: -40 + wave, y: -196 };
  const rh = { x: 40 + wave, y: -196 - Math.sin(age * 9 + f.phase) * 8 };
  ctx.moveTo(-22, -122); ctx.lineTo(-38, -160); ctx.lineTo(lh.x, lh.y);
  ctx.moveTo(22, -122); ctx.lineTo(38, -160); ctx.lineTo(rh.x, rh.y);
  ctx.stroke();
  ctx.fillStyle = f.skin;
  ctx.beginPath(); ctx.arc(lh.x, lh.y, 8, 0, 7); ctx.arc(rh.x, rh.y, 8, 0, 7); ctx.fill();
  // head + shouting mouth
  ctx.beginPath(); ctx.arc(0, -148, 19, 0, 7); ctx.fill();
  if (f.hair !== 'none') { ctx.fillStyle = f.hair; ctx.beginPath(); ctx.arc(0, -152, 19, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
  ctx.fillStyle = '#3a0a0a';
  ctx.beginPath(); ctx.ellipse(0, -139, 7, 6 + 4 * f.shout * Math.abs(run), 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(-7, -152, 2.4, 0, 7); ctx.arc(7, -152, 2.4, 0, 7); ctx.fill();
  // what they swing over their heads
  if (f.hold === 'scarf' || f.hold === 'flag') {
    const flagH = f.hold === 'flag' ? 46 : 18;
    const sag = Math.sin(age * 10 + f.phase) * 8;
    ctx.fillStyle = '#E2001A';
    ctx.beginPath();
    ctx.moveTo(lh.x, lh.y - 4); ctx.quadraticCurveTo(0, lh.y - 22 + sag, rh.x, rh.y - 4);
    ctx.lineTo(rh.x, rh.y - 4 + flagH); ctx.quadraticCurveTo(0, lh.y - 22 + sag + flagH, lh.x, lh.y - 4 + flagH);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = f.hold === 'flag' ? 8 : 4;
    ctx.beginPath();
    ctx.moveTo(lh.x + 6, lh.y - 4 + flagH / 2); ctx.quadraticCurveTo(0, lh.y - 22 + sag + flagH / 2, rh.x - 6, rh.y - 4 + flagH / 2);
    ctx.stroke();
  } else if (f.hold === 'shirt') {
    // the shirt they just tore off, spinning above the head
    ctx.save();
    ctx.translate(rh.x, rh.y);
    ctx.rotate(age * 12 + f.phase);
    ctx.fillStyle = '#E2001A';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(34, -10); ctx.lineTo(46, 8); ctx.lineTo(30, 14); ctx.lineTo(28, 40); ctx.lineTo(4, 34); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------- the masked ultra (stage 5) ----------
const ULTRA_SVG = `
<svg class="ultra" viewBox="0 0 400 600" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <defs>
    <radialGradient id="u-bg" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#3a0008"/><stop offset="1" stop-color="#050505"/></radialGradient>
    <radialGradient id="u-mask" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#F0142C"/><stop offset="0.6" stop-color="#C4001A"/><stop offset="1" stop-color="#7A000E"/></radialGradient>
    <pattern id="u-knit" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 L3 0 L6 3" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1"/></pattern>
    <filter id="u-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
    <clipPath id="u-slit"><rect x="128" y="212" width="144" height="46" rx="23"/></clipPath>
  </defs>
  <rect width="400" height="600" fill="url(#u-bg)"/>
  <g filter="url(#u-blur)" opacity="0.75">
    <circle class="u-smoke a" cx="60" cy="520" r="120" fill="#B80015"/>
    <circle class="u-smoke b" cx="340" cy="500" r="130" fill="#E2001A"/>
    <circle class="u-smoke c" cx="200" cy="600" r="150" fill="#ddd" opacity="0.45"/>
  </g>
  <g class="u-body">
    <!-- jacket -->
    <path d="M40 600 C50 470 110 420 200 418 C290 420 350 470 360 600 Z" fill="#0d0d0d"/>
    <path d="M200 418 L178 600 M200 418 L222 600" stroke="#1d1d1d" stroke-width="4"/>
    <!-- red and white scarf around the neck -->
    <path d="M128 414 C160 440 240 440 272 414 L280 444 C240 470 160 470 120 444 Z" fill="#E2001A"/>
    <path d="M124 430 C160 456 240 456 276 430" stroke="#fff" stroke-width="7" fill="none"/>
    <!-- left arm + flare -->
    <g class="u-arm-l">
      <path d="M110 470 C70 430 62 330 92 246" stroke="#0d0d0d" stroke-width="46" fill="none" stroke-linecap="round"/>
      <rect x="84" y="150" width="20" height="96" rx="6" fill="#B80015" transform="rotate(-8 94 200)"/>
      <rect x="84" y="196" width="20" height="10" fill="#fff" transform="rotate(-8 94 200)"/>
      <circle cx="94" cy="240" r="20" fill="#E0AC82"/>
      <circle class="u-tip-l" cx="88" cy="150" r="6" fill="#fff"/>
    </g>
    <!-- right arm + flare (this one gets thrown) -->
    <g class="u-arm-r">
      <path d="M290 470 C330 430 338 330 308 246" stroke="#0d0d0d" stroke-width="46" fill="none" stroke-linecap="round"/>
      <g class="u-flare-r">
        <rect x="296" y="150" width="20" height="96" rx="6" fill="#B80015" transform="rotate(8 306 200)"/>
        <rect x="296" y="196" width="20" height="10" fill="#fff" transform="rotate(8 306 200)"/>
        <circle class="u-tip-r" cx="312" cy="150" r="6" fill="#fff"/>
      </g>
      <circle cx="306" cy="240" r="20" fill="#E0AC82"/>
    </g>
    <!-- head in a red balaclava -->
    <g class="u-head">
      <path d="M200 120 C268 120 300 176 300 250 C300 330 262 404 200 412 C138 404 100 330 100 250 C100 176 132 120 200 120 Z" fill="url(#u-mask)"/>
      <path d="M200 120 C268 120 300 176 300 250 C300 330 262 404 200 412 C138 404 100 330 100 250 C100 176 132 120 200 120 Z" fill="url(#u-knit)"/>
      <path d="M150 140 C175 128 225 128 250 140" stroke="#fff" stroke-width="6" fill="none" opacity="0.85"/>
      <!-- the only skin we see: the eye slit -->
      <rect x="128" y="212" width="144" height="46" rx="23" fill="#C68A5E"/>
      <g clip-path="url(#u-slit)">
        <g class="u-brow"><path d="M138 220 Q162 208 186 218 M214 218 Q238 208 262 220" stroke="#2b1d12" stroke-width="6" fill="none" stroke-linecap="round"/></g>
        <ellipse cx="164" cy="236" rx="19" ry="12" fill="#fff"/>
        <ellipse cx="236" cy="236" rx="19" ry="12" fill="#fff"/>
        <g class="u-iris">
          <circle cx="164" cy="236" r="9" fill="#5a3a1c"/><circle cx="164" cy="236" r="4.5" fill="#0a0a0a"/><circle cx="161" cy="233" r="2" fill="#fff"/>
          <circle cx="236" cy="236" r="9" fill="#5a3a1c"/><circle cx="236" cy="236" r="4.5" fill="#0a0a0a"/><circle cx="233" cy="233" r="2" fill="#fff"/>
        </g>
        <!-- lower lids push up when he smiles under the mask -->
        <g class="u-smile"><path d="M140 262 Q164 236 188 262 Z M212 262 Q236 236 260 262 Z" fill="#C68A5E"/></g>
        <g class="u-blink"><rect x="128" y="200" width="144" height="36" fill="#B07850"/></g>
      </g>
      <rect x="128" y="212" width="144" height="46" rx="23" fill="none" stroke="#7A000E" stroke-width="4"/>
    </g>
  </g>
</svg>`;

function ultraScene() {
  const wrap = document.createElement('div');
  wrap.className = 'ultra-wrap';
  wrap.innerHTML = ULTRA_SVG;
  layer.insertBefore(wrap, canvas);
  const svg = wrap.querySelector('svg');
  const tipL = svg.querySelector('.u-tip-l');
  const tipR = svg.querySelector('.u-tip-r');
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  emitters.push({ type: 'tip', el: tipL, center, to: 3.35 });
  emitters.push({ type: 'tip', el: tipR, center, to: 2.6 });
  later(2.3, () => wrap.classList.add('throw'));
  later(2.6, () => {
    // the flare leaves his hand and flies straight at us
    const from = center(tipR);
    svg.querySelector('.u-flare-r').style.opacity = '0';
    emitters.push({ type: 'flyer', from: now(), x0: from.x, y0: from.y, dur: 0.6 });
  });
  later(3.2, () => {
    const flash = document.createElement('div');
    flash.className = 'cel-flash';
    layer.appendChild(flash);
    const black = document.createElement('div');
    black.className = 'cel-black';
    layer.appendChild(black);
    wrap.remove();
    emitters = [];
    parts = [];
  });
}

// ---------- loop ----------
const now = () => (performance.now() - start) / 1000;
function later(sec, fn) { timers.push(setTimeout(fn, sec * 1000)); }

function step(dt, t) {
  // emitters
  for (const e of emitters) {
    if (e.type === 'bottomSmoke' && t >= e.from && t <= e.to) {
      e.acc = (e.acc || 0) + dt * e.rate;
      while (e.acc >= 1) {
        e.acc -= 1;
        const x = e.sides && Math.random() < 0.35 ? (Math.random() < 0.5 ? rnd(-40, W * 0.12) : rnd(W * 0.88, W + 40)) : rnd(-40, W + 40);
        smokePuff(x, H + rnd(10, 60), { r: rnd(60, 120) * e.size, grow: rnd(80, 150) * e.size, vy: -rnd(140, 280) * e.speed, life: rnd(3, 4.6), a: rnd(0.4, 0.7) });
      }
    } else if (e.type === 'flare' && t >= e.from && t <= e.to) {
      const sway = Math.sin(t * 3.2 + e.phase) * e.sway;
      const rise = Math.min(1, (t - e.from) / 0.5);
      e.x = e.baseX + sway;
      e.y = H - H * e.reach * rise - Math.abs(Math.sin(t * 6 + e.phase)) * 12;
      for (let i = 0; i < 4; i++) spark(e.x, e.y, rnd(-160, 160), rnd(-420, -120));
      if (Math.random() < 0.5 * e.smoke) smokePuff(e.x + rnd(-8, 8), e.y - 10, { r: rnd(20, 40), grow: rnd(70, 130), vy: -rnd(120, 220), white: false, life: rnd(2, 3.2), a: rnd(0.35, 0.55) });
    } else if (e.type === 'rocket' && t >= e.from && !e.done) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 380 * dt;
      spark(e.x, e.y, rnd(-20, 20), rnd(20, 80), [255, 210, 160], rnd(0.25, 0.45), 2);
      if (e.y <= e.apex || e.vy >= -60) { e.done = true; burst(e.x, e.y, e.rgb, Math.round(rnd(70, 110))); }
    } else if (e.type === 'tip' && t <= e.to) {
      const c = e.center(e.el);
      e.x = c.x; e.y = c.y;
      for (let i = 0; i < 4; i++) spark(c.x, c.y, rnd(-180, 180), rnd(-440, -120));
      if (Math.random() < 0.45) smokePuff(c.x, c.y - 8, { r: rnd(18, 34), grow: rnd(60, 110), vy: -rnd(100, 200), white: false, life: rnd(1.8, 2.8) });
    } else if (e.type === 'flyer') {
      const k = Math.min(1, (t - e.from) / e.dur);
      const ease = k * k;
      e.x = e.x0 + (W / 2 - e.x0) * ease;
      e.y = e.y0 + (H / 2 - e.y0) * ease;
      e.scale = 1 + ease * 26;
      e.rot = k * 9;
      for (let i = 0; i < 6; i++) spark(e.x, e.y, rnd(-300, 300) * e.scale * 0.2, rnd(-300, 300) * e.scale * 0.2, [255, 140, 110], rnd(0.2, 0.4), 2 + e.scale * 0.15);
    }
  }
  // actors
  for (const a of actors) {
    if (t < a.from) continue;
    a.x += a.vx * dt;
    if (a.y > a.ty) a.y = Math.max(a.ty, a.y - 620 * dt);
  }
  // particles
  for (const p of parts) {
    p.age += dt;
    if (p.type === 'confetti') {
      p.vy += 300 * dt; p.vx *= 1 - 0.9 * dt; p.vy = Math.min(p.vy, 240 + Math.abs(Math.sin(p.flip)) * 60);
      p.x += (p.vx + Math.sin(p.age * 3 + p.flip) * 40) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += 7 * dt;
    } else if (p.type === 'smoke') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - 0.25 * dt; p.r += p.grow * dt;
    } else if (p.type === 'spark') {
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  parts = parts.filter((p) => p.age < p.life && p.y < H + 400);
  if (parts.length > 2600) parts.splice(0, parts.length - 2600);
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }
  // smoke first (behind), then fans, then sparks/glows (additive), then confetti on top
  for (const p of parts) {
    if (p.type !== 'smoke') continue;
    const k = p.age / p.life;
    ctx.globalAlpha = p.a * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
    ctx.drawImage(sprite(p.rgb), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;
  const live = actors.filter((a) => t >= a.from && a.x > -260 && a.x < W + 260).sort((a, b) => a.y - b.y);
  for (const a of live) drawFan(a, t);
  for (const e of emitters) {
    if (e.type === 'flare' && t >= e.from && t <= e.to) {
      // the arm holding it, from the bottom edge
      ctx.strokeStyle = '#0d0d0d';
      ctx.lineCap = 'round';
      ctx.lineWidth = 34;
      ctx.beginPath(); ctx.moveTo(e.x - 20, H + 60); ctx.lineTo(e.x, e.y + 74); ctx.stroke();
      ctx.fillStyle = e.skin;
      ctx.beginPath(); ctx.arc(e.x, e.y + 70, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#B80015';
      ctx.fillRect(e.x - 7, e.y, 14, 66);
      ctx.fillStyle = '#fff';
      ctx.fillRect(e.x - 7, e.y + 30, 14, 7);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const e of emitters) {
    const glowAt = (x, y, r) => ctx.drawImage(sprite(RED, 'glow'), x - r, y - r, r * 2, r * 2);
    if ((e.type === 'flare' && t >= e.from && t <= e.to) || (e.type === 'tip' && t <= e.to && e.x != null)) glowAt(e.x, e.y, rnd(60, 80));
    if (e.type === 'flyer' && e.x != null) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rot);
      ctx.scale(e.scale, e.scale);
      ctx.fillStyle = '#B80015';
      ctx.fillRect(-5, 0, 10, 46);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-5, 20, 10, 5);
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      glowAt(e.x, e.y, 70 * e.scale);
    }
  }
  for (const p of parts) {
    if (p.type === 'spark') {
      const k = 1 - p.age / p.life;
      ctx.globalAlpha = p.twinkle ? k * (0.5 + 0.5 * Math.sin(p.age * 40)) : k;
      ctx.fillStyle = `rgb(${p.rgb[0]},${p.rgb[1]},${p.rgb[2]})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    } else if (p.type === 'flash') {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.drawImage(sprite(p.rgb, 'glow'), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (const p of parts) {
    if (p.type !== 'confetti') continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, Math.cos(p.flip));
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.min(1, (p.life - p.age) * 2);
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    if (p.color === '#FFFFFF') { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1; ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

let last = 0;
function frame(ts) {
  const t = now();
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  step(dt, t);
  draw(t);
  if (t < length) raf = requestAnimationFrame(frame);
  else stopCelebration();
}

function banner(text, at = 0.15) {
  later(at, () => {
    const b = document.createElement('div');
    b.className = 'cel-banner';
    b.textContent = text;
    layer.appendChild(b);
  });
}

// ---------- the seven scenes ----------
const SCENES = {
  2() { length = 4.2; confetti(170); confetti(90, false); },
  3() {
    length = 5.2;
    emitters.push({ type: 'bottomSmoke', from: 0, to: 3.2, rate: 34, size: 1, speed: 1 });
  },
  4() {
    length = 5.6;
    emitters.push({ type: 'bottomSmoke', from: 0, to: 3.6, rate: 22, size: 0.9, speed: 0.9 });
    [0.18, 0.42, 0.62, 0.84].forEach((k, i) => flare(W * k, { from: 0.15 + i * 0.2, to: 4.2 }));
  },
  5() {
    length = 5.6;
    tint = 'rgba(120,0,14,0.18)';
    const n = W < 600 ? 34 : 56;
    for (let i = 0; i < n; i++) fan(rnd(0, 2.8));
    confetti(80);
    later(1.2, () => confetti(80));
  },
  1() { length = 5.2; ultraScene(); },
  6() {
    length = 6.6;
    tint = 'rgba(80,0,10,0.15)';
    emitters.push({ type: 'bottomSmoke', from: 0, to: 4.8, rate: 55, size: 1.25, speed: 1.1, sides: true });
    const n = W < 600 ? 6 : 10;
    for (let i = 0; i < n; i++) flare(W * ((i + 0.5) / n) + rnd(-20, 20), { from: rnd(0, 0.9), to: rnd(4.6, 5.4), reach: rnd(0.15, 0.5) });
  },
  7() {
    length = 7;
    tint = 'rgba(0,0,0,0.55)';
    for (let i = 0; i < 16; i++) rocket(i * 0.32 + rnd(0, 0.2));
    confetti(60);
  },
};

// streak → scene: 1 masked ultra · 2 confetti · 3 smoke · 4 smoke + flares · 5 shirtless fans · 6 massive smoke + flares · 7–10 fireworks
const BANNERS = { 2: '2 ברצף!', 3: '3 ברצף! 🔥', 4: '4 ברצף! טירוף!', 5: '5 ברצף! משוגעים!', 6: '6 ברצף! 🔥🔥', 7: '7 ברצף! 🔥🔥🔥', 8: '8 ברצף! מטורף!', 9: '9 ברצף! עוד אחד!', 10: '10 מתוך 10! אלופים!' };

/** Play the scene for `streak` correct answers in a row (1–7). */
export function celebrate(streak) {
  stopCelebration();
  const level = Math.max(1, Math.min(7, streak));
  if (!SCENES[level]) return;
  layer = document.createElement('div');
  layer.className = `celebrate cel-${level}${level === 1 ? ' cel-ultra' : ''}`;
  layer.setAttribute('aria-hidden', 'true');
  canvas = document.createElement('canvas');
  layer.appendChild(canvas);
  document.body.appendChild(layer);
  W = innerWidth;
  H = innerHeight;
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  parts = []; emitters = []; actors = []; tint = null;
  start = performance.now();
  last = start;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { length = 2.4; confetti(40); } else SCENES[level]();
  if (BANNERS[streak]) banner(BANNERS[streak]);
  raf = requestAnimationFrame(frame);
}

export function stopCelebration() {
  cancelAnimationFrame(raf);
  timers.forEach(clearTimeout);
  timers = [];
  parts = []; emitters = []; actors = [];
  layer?.remove();
  layer = null;
}
