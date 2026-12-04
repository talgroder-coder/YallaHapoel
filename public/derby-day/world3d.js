// Derby Day 3D: the stadium, the people and the smoke, drawn with three.js.
// The game itself still runs on the flat stadium map (x along the pitch, y across it).
// Here a map point (x, y) at height h becomes the 3D point (x - WW/2, h, y - WH/2).
import * as THREE from './three.module.min.js';

export function createWorld(C) {
  const {WW, WH, P, STANDS_X, FENCE_X, FENCE_W, GATES, RS, NET_X, NET_H, POLICE_X, B, SPONSORS, HOME, AWAY, crowd} = C;
  const OX = WW / 2, OY = WH / 2;
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const isTouch = matchMedia('(pointer:coarse)').matches;

  // ---------- renderer, scene, camera ----------
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({canvas, antialias: !isTouch, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a0f2e');
  scene.fog = new THREE.Fog('#24123a', 1900, 4200);
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 6000);

  scene.add(new THREE.HemisphereLight('#c9d6ff', '#3a2a40', 1.35));
  const sun = new THREE.DirectionalLight('#fff4e6', 1.9); sun.position.set(-500, 900, 400); scene.add(sun);
  const rim = new THREE.DirectionalLight('#ff6a7a', 0.55); rim.position.set(700, 300, -900); scene.add(rim);

  const loader = new THREE.TextureLoader();
  const tex = (url, rep, repV = 1) => { const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, repV); } return t; };
  const W = (x, h, y) => new THREE.Vector3(x - OX, h, y - OY);
  const lam = c => new THREE.MeshLambertMaterial({color: c});

  // ---------- canvas textures ----------
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const soft = canvasTex(64, 64, (g, w) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const adTex = SPONSORS.map(a => canvasTex(512, 64, (g, w, h) => {
    g.fillStyle = a[1]; g.fillRect(0, 0, w, h);
    g.fillStyle = a[2]; g.font = '800 40px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText(a[0], w / 2, h / 2 + 2);
  }));

  // ---------- the ground: pitch, track, home terrace, corridor ----------
  const GX0 = FENCE_X + FENCE_W, GX1 = B.R + 14, GY0 = B.T - 4, GY1 = B.Bt + 4, K = 1.6;
  const pitchTex = canvasTex(Math.round((GX1 - GX0) * K), Math.round((GY1 - GY0) * K), (g, w, h) => {
    g.scale(K, K); g.translate(-GX0, -GY0);
    g.fillStyle = '#226f30'; g.fillRect(GX0, GY0, GX1 - GX0, GY1 - GY0);
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2b8a3c' : '#319a44'; g.fillRect(P.x + i * 75, P.y, 75, P.h); }
    g.globalAlpha = 0.06; for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff'; g.fillRect(rnd(GX0, GX1), rnd(GY0, GY1), 2, 2); } g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 3;
    g.strokeRect(P.x, P.y, P.w, P.h);
    g.beginPath(); g.moveTo(P.x + P.w / 2, P.y); g.lineTo(P.x + P.w / 2, P.y + P.h); g.stroke();
    g.beginPath(); g.arc(P.x + P.w / 2, P.y + P.h / 2, 91, 0, TAU); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, TAU); g.fill();
    for (const side of [0, 1]) {
      const gx = side ? P.x + P.w : P.x, dir = side ? -1 : 1, cy = P.y + P.h / 2;
      g.strokeRect(side ? gx - 165 : gx, cy - 201, 165, 402);
      g.strokeRect(side ? gx - 55 : gx, cy - 92, 55, 184);
      g.beginPath(); g.arc(gx + dir * 110, cy, 4, 0, TAU); g.fill();
      g.beginPath(); g.arc(gx + dir * 110, cy, 91, side ? Math.PI - 0.93 : -0.93, side ? Math.PI + 0.93 : 0.93); g.stroke();
    }
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GX1 - GX0, GY1 - GY0), new THREE.MeshLambertMaterial({map: pitchTex}));
  ground.rotation.x = -Math.PI / 2; ground.position.copy(W((GX0 + GX1) / 2, 0, (GY0 + GY1) / 2)); scene.add(ground);
  if (C.logo) {
    const lt = loader.load(C.logo); lt.colorSpace = THREE.SRGBColorSpace;
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({map: lt, transparent: true, opacity: 0.22, depthWrite: false}));
    logo.rotation.x = -Math.PI / 2; logo.position.copy(W(P.x + P.w / 2, 0.4, P.y + P.h / 2)); scene.add(logo);
    const img = new Image(); img.onload = () => { const r = img.naturalWidth / img.naturalHeight; logo.scale.set(r, 1, 1); }; img.src = C.logo;
  }
  const terraceTex = canvasTex(256, 1024, (g, w, h) => {
    g.fillStyle = '#5b2a22'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 3, h); }
    g.globalAlpha = 0.08; for (let i = 0; i < 3000; i++) { g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  const slab = (x0, x1, y0, y1, mat, h = 0.2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat);
    m.rotation.x = -Math.PI / 2; m.position.copy(W((x0 + x1) / 2, h, (y0 + y1) / 2)); scene.add(m); return m;
  };
  slab(-3000, 3000, -3000, 3000, lam('#2a2430'), -0.5);
  slab(-20, STANDS_X, GY0 - 40, GY1 + 40, new THREE.MeshLambertMaterial({map: terraceTex}));
  slab(STANDS_X, FENCE_X, GY0 - 40, GY1 + 40, lam('#6e6a70'));
  slab(B.R + 14, RS.x, GY0 - 40, GY1 + 40, lam('#3b3d46'));
  slab(POLICE_X, B.R + 14, GY0, GY1, new THREE.MeshBasicMaterial({color: '#1e3a8a', transparent: true, opacity: 0.35, depthWrite: false}), 0.6);

  // ---------- stands, sloping away from the pitch on all four sides ----------
  const crowdHome = tex('img/crowd_home.jpg', 5, 2), crowdAway = tex('img/crowd_away.jpg', 5, 2);
  const crowdHomeSide = tex('img/crowd_home.jpg', 9, 2);
  function stand(a, b, h0, h1, map, depth) {   // a quad from the low edge a (two points) rising to the high edge b
    const g = new THREE.BufferGeometry();
    const v = [...a[0], ...a[1], ...b[1], ...b[0]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({map, side: THREE.DoubleSide, color: '#d8d0d8'}));
    scene.add(m); return m;
  }
  const P3 = (x, h, y) => [x - OX, h, y - OY];
  // home end: behind the terrace, up and away to the left
  stand([P3(-10, 0, GY1 + 60), P3(-10, 0, GY0 - 60)], [P3(-330, 300, GY1 + 60), P3(-330, 300, GY0 - 60)], 0, 300, crowdHome);
  // away end, behind the net
  stand([P3(RS.x, 6, GY0 - 60), P3(RS.x, 6, GY1 + 60)], [P3(RS.x + 420, 320, GY0 - 60), P3(RS.x + 420, 320, GY1 + 60)], 0, 300, crowdAway);
  // the long sides
  stand([P3(-10, 0, GY0 - 6), P3(RS.x + 2, 0, GY0 - 6)], [P3(-330, 300, GY0 - 360), P3(RS.x + 420, 320, GY0 - 360)], 0, 300, crowdHomeSide);
  stand([P3(RS.x + 2, 0, GY1 + 6), P3(-10, 0, GY1 + 6)], [P3(RS.x + 420, 320, GY1 + 360), P3(-330, 300, GY1 + 360)], 0, 300, crowdHomeSide);
  // roofs over the stands
  const roofMat = new THREE.MeshLambertMaterial({color: '#20202a', side: THREE.DoubleSide});
  for (const [x, y, w, d, ry] of [[-330, OY, 120, 1160, 0], [RS.x + 420, OY, 120, 1160, 0], [(RS.x - 330) / 2 + 40, GY0 - 360, 2260, 120, 0], [(RS.x - 330) / 2 + 40, GY1 + 360, 2260, 120, 0]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, 8, d), roofMat); r.position.copy(W(x, 330, y)); r.rotation.y = ry; scene.add(r);
  }

  // the city behind it all
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(3200, 3200, 1500, 48, 1, true), new THREE.MeshBasicMaterial({map: tex('img/skyline.jpg', 4), side: THREE.BackSide, fog: false}));
  sky.position.set(0, 560, 0); scene.add(sky);

  // floodlights
  const towerMat = lam('#2a2c36'), lampMat = new THREE.MeshBasicMaterial({color: '#fffbe8'});
  const glowMat = new THREE.SpriteMaterial({map: soft, color: '#fff6d8', blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9});
  for (const [x, y] of [[-260, -260], [WW + 260, -260], [-260, WH + 260], [WW + 260, WH + 260]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(6, 10, 620, 8), towerMat); t.position.copy(W(x, 310, y)); scene.add(t);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(90, 50, 8), lampMat); panel.position.copy(W(x, 640, y)); panel.lookAt(0, 0, 0); scene.add(panel);
    const gl = new THREE.Sprite(glowMat); gl.scale.set(420, 420, 1); gl.position.copy(W(x, 640, y)); scene.add(gl);
  }

  // ---------- fence with ads and gates, ad boards round the pitch, the net ----------
  const FH = 17;
  const edges = [B.T - 4, ...GATES.flat(), B.Bt + 4];
  let k = 0;
  for (let i = 0; i < edges.length; i += 2) {
    for (let y = edges[i]; y < edges[i + 1]; y += 120) {
      const h = Math.min(120, edges[i + 1] - y), t = adTex[k++ % adTex.length];
      const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set(h / 120, 1);
      const face = new THREE.MeshLambertMaterial({map: tt}), edge = lam('#30323a');
      const box = new THREE.Mesh(new THREE.BoxGeometry(FENCE_W, FH, h), [face, face, edge, edge, edge, edge]);
      box.position.copy(W(FENCE_X + FENCE_W / 2, FH / 2, y + h / 2)); scene.add(box);
    }
  }
  for (const g of GATES) {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(4, 9, g[1] - g[0]), lam('#4b5567')); gate.position.copy(W(FENCE_X + FENCE_W / 2, 4.5, (g[0] + g[1]) / 2)); scene.add(gate);
  }
  for (const by of [P.y - 26, P.y + P.h + 24]) {
    for (let x = P.x + 6, j = by > 400 ? 3 : 0; x < P.x + P.w - 6; x += 150, j++) {
      const w = Math.min(146, P.x + P.w - 6 - x), t = adTex[j % adTex.length];
      const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set(w / 146, 1);
      const face = new THREE.MeshLambertMaterial({map: tt}), edge = lam('#30323a');
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 13, 4), [edge, edge, edge, edge, face, face]);
      box.position.copy(W(x + w / 2, 7, by)); box.rotation.y = by > 400 ? Math.PI : 0; scene.add(box);
    }
  }
  const netTex = canvasTex(64, 64, (g, w) => { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, w, w); });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(RS.h / 10, NET_H / 10);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(RS.h, NET_H), new THREE.MeshBasicMaterial({map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false}));
  net.rotation.y = Math.PI / 2; net.position.copy(W(NET_X, NET_H / 2, RS.y + RS.h / 2)); scene.add(net);
  for (let y = RS.y; y <= RS.y + RS.h; y += RS.h / 6) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, NET_H, 6), lam('#cfd3da')); p.position.copy(W(NET_X, NET_H / 2, y)); scene.add(p); }
  // goals
  for (const side of [0, 1]) {
    const gx = side ? P.x + P.w : P.x, d = side ? 1 : -1, cy = P.y + P.h / 2, white = lam('#ffffff');
    for (const y of [cy - 37, cy + 37]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 26, 6), white); post.position.copy(W(gx, 13, y)); scene.add(post); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 74, 6), white); bar.rotation.x = Math.PI / 2; bar.position.copy(W(gx, 26, cy)); scene.add(bar);
    const gn = new THREE.Mesh(new THREE.BoxGeometry(20, 26, 74), new THREE.MeshBasicMaterial({map: netTex, transparent: true, depthWrite: false, side: THREE.DoubleSide}));
    gn.position.copy(W(gx + d * 10, 13, cy)); scene.add(gn);
  }

  // ---------- the crowd: little 3D fans on the terraces, bouncing ----------
  const standH = (x, y) => x > RS.x ? 6 + (x - RS.x) * 0.36 : (y < B.T ? (B.T - y) * 0.45 : y > B.Bt ? (y - B.Bt) * 0.45 : 0);
  const fanBody = new THREE.CapsuleGeometry(6.2, 22, 3, 8); fanBody.scale(1, 1, 0.7); fanBody.translate(0, 17, 0);
  const fanHead = new THREE.SphereGeometry(5.2, 10, 8); fanHead.translate(0, 37, 0);
  const fanArms = (() => {      // both arms up in a V
    const parts = [-1, 1].map(sd => { const g = new THREE.CapsuleGeometry(1.9, 15, 2, 6); g.rotateZ(sd * 0.45); g.translate(sd * 8.5, 38, 0); return g.toNonIndexed(); });
    const out = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) { const a = parts[0].attributes[k].array, b = parts[1].attributes[k].array, m = new Float32Array(a.length + b.length); m.set(a); m.set(b, a.length); out.setAttribute(k, new THREE.BufferAttribute(m, 3)); }
    return out;
  })();
  // thin the home terrace out a little so the runner can be seen among them
  for (let i = crowd.length - 1; i >= 0; i--) if (!crowd[i].away && crowd[i].x < 230 && i % 2) crowd.splice(i, 1);
  const nC = crowd.length;
  const iBody = new THREE.InstancedMesh(fanBody, new THREE.MeshLambertMaterial(), nC);
  const iHead = new THREE.InstancedMesh(fanHead, new THREE.MeshLambertMaterial(), nC);
  const iArms = new THREE.InstancedMesh(fanArms, new THREE.MeshLambertMaterial(), nC);
  const SK = ['#f1c8a6', '#e2b48c', '#d29c74', '#b97c56', '#8d5a3b'].map(c => new THREE.Color(c));
  const col = new THREE.Color();
  crowd.forEach((c, i) => {
    c.h = standH(c.x, c.y); c.s = rnd(0.85, 1.1); c.arms = Math.random() < 0.35;
    iBody.setColorAt(i, col.set(c.c)); iHead.setColorAt(i, SK[i % SK.length]);
    iArms.setColorAt(i, col.set(c.c === '#ffffff' || c.c === '#ffd400' ? c.c : SK[i % SK.length].getStyle()));
  });
  [iBody, iHead, iArms].forEach(m => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); });
  const dummy = new THREE.Object3D();
  function updateCrowd(now, cheer) {
    const hb = cheer > 0 ? 7 : 2;
    for (let i = 0; i < nC; i++) {
      const c = crowd[i], bob = Math.max(0, Math.sin(now * (c.away ? 5 : 6) + c.p)) * (c.away ? 2 : hb);
      dummy.position.set(c.x - OX, c.h + bob, c.y - OY); dummy.rotation.set(0, c.away ? -Math.PI / 2 : Math.PI / 2, 0); dummy.scale.setScalar(c.s * 0.82); dummy.updateMatrix();
      iBody.setMatrixAt(i, dummy.matrix); iHead.setMatrixAt(i, dummy.matrix);
      if (!c.arms && !(cheer > 0 && i % 3 === 0)) dummy.scale.setScalar(0.0001), dummy.updateMatrix();
      iArms.setMatrixAt(i, dummy.matrix);
    }
    iBody.instanceMatrix.needsUpdate = iHead.instanceMatrix.needsUpdate = iArms.instanceMatrix.needsUpdate = true;
  }

  // ---------- people: one skinned mesh each, coloured by vertex ----------
  const personMat = new THREE.MeshLambertMaterial({vertexColors: true});
  const LOOKS = {
    home: {shirt: HOME.c1, shorts: '#ffffff', sock: HOME.c1, shoe: '#111111', hair: '#1b1410'},
    homeGK: {shirt: '#0f5132', shorts: '#0f5132', sock: '#0f5132', shoe: '#111111', hair: '#2b1d14', gloves: '#e8e8e8'},
    away: {shirt: AWAY.c1, shorts: AWAY.c2, sock: AWAY.c1, shoe: '#111111', hair: '#3b2a1e', skin: '#c99272'},
    awayGK: {shirt: '#7c3aed', shorts: '#111111', sock: '#7c3aed', shoe: '#111111', hair: '#111111', skin: '#c99272', gloves: '#e8e8e8'},
    ref: {shirt: '#111111', shorts: '#111111', sock: '#111111', shoe: '#111111', hair: '#3b2a1e', trim: '#555555'},
    steward: {shirt: '#ff7a00', long: '#1c1c22', shorts: '#1c1c22', legs: '#1c1c22', sock: '#1c1c22', shoe: '#0c0c0c', hair: '#2b1d14', bands: '#e6e8ee', skin: '#d7a77f', cap: '#111111'},
    police: {shirt: '#1e3a8a', long: '#1e3a8a', shorts: '#1a2236', legs: '#1a2236', sock: '#111', shoe: '#0c0c0c', hair: '#111', skin: '#d7a77f', helmet: '#16213d', shield: true},
    runner: {shirt: '#141414', trim: '#ffffff', shorts: '#a7a9a6', sock: '#f4f4f4', shoe: '#f2f2f2', stripes: '#151515', hair: '#151110', buzz: true, scarf: true, skin: '#e2b48c'}
  };
  // Hapoel's starters whose look was checked on their Wikipedia photos (the rest keep the default look)
  const HOME_LOOKS = {
    97: {skin: '#5a3a26', hair: '#0d0d0d', buzz: true},   // Marcus Coco
    9: {skin: '#4a2f20', hair: '#0a0a0a', buzz: true},    // Emmanuel Boateng
    6: {skin: '#f0caa8', hair: '#d6ae62'},                // Andrian Kraev
    51: {skin: '#e0b08a', hair: '#7a5232'}                // Omri Altman: mid brown
  };
  const lookOf = kind => LOOKS[kind] || (kind.startsWith('home#') ? Object.assign({}, LOOKS.home, HOME_LOOKS[kind.slice(5)] || {}) : LOOKS.home);
  const geoCache = {};
  function partGeo(g, color, bone, mats) {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(mats[bone]);
    const n = g.attributes.position.count, c = new THREE.Color(color), cols = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; si[i * 4] = bone; sw[i * 4] = 1; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (g.attributes.uv) g.deleteAttribute('uv');
    return g;
  }
  function merge(list) {
    let n = 0; list.forEach(g => { n += g.attributes.position.count; });
    const out = new THREE.BufferGeometry();
    for (const [name, size, Ctor] of [['position', 3, Float32Array], ['normal', 3, Float32Array], ['color', 3, Float32Array], ['skinIndex', 4, Uint16Array], ['skinWeight', 4, Float32Array]]) {
      const arr = new Ctor(n * size); let o = 0;
      list.forEach(g => { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; });
      out.setAttribute(name, Ctor === Uint16Array ? new THREE.Uint16BufferAttribute(arr, size) : new THREE.BufferAttribute(arr, size));
    }
    return out;
  }
  // the skeleton, all in the stance it is built in
  const BONES = ['root', 'hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR', 'sc0', 'sc1', 'sc2', 'sc3', 'sc4', 'sc5', 'sc6', 'sc7', 'sd0', 'sd1', 'sd2', 'sd3', 'sd4', 'sd5', 'sd6'];
  const PARENT = {hips: 'root', spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', legL: 'hips', shinL: 'legL', legR: 'hips', shinR: 'legR', sc0: 'spine', sc1: 'sc0', sc2: 'sc1', sc3: 'sc2', sc4: 'sc3', sc5: 'sc4', sc6: 'sc5', sc7: 'sc6', sd0: 'spine', sd1: 'sd0', sd2: 'sd1', sd3: 'sd2', sd4: 'sd3', sd5: 'sd4', sd6: 'sd5'};
  const OFF = {root: [0, 0, 0], hips: [0, 27, 0], spine: [0, 0, 0], head: [0, 21, 0], armL: [10.5, 18, 0], foreL: [0, -10.5, 0], armR: [-10.5, 18, 0], foreR: [0, -10.5, 0],
    legL: [4.3, 0, 0], shinL: [0, -13.5, 0], legR: [-4.3, 0, 0], shinR: [0, -13.5, 0], sc0: [1.9, 20.2, -5.4], sc1: [0, -3.5, 0], sc2: [0, -3.5, 0], sc3: [0, -3.5, 0], sc4: [0, -3.5, 0], sc5: [0, -3.5, 0], sc6: [0, -3.5, 0], sc7: [0, -3.5, 0],
    sd0: [-1.9, 20.2, -5.4], sd1: [0, -3.5, 0], sd2: [0, -3.5, 0], sd3: [0, -3.5, 0], sd4: [0, -3.5, 0], sd5: [0, -3.5, 0], sd6: [0, -3.5, 0]};
  function makeBones() {
    const b = {}; BONES.forEach(n => { b[n] = new THREE.Bone(); b[n].position.set(...OFF[n]); });
    BONES.forEach(n => { if (PARENT[n]) b[PARENT[n]].add(b[n]); });
    return b;
  }
  const bindMats = (() => {
    const b = makeBones(); b.root.updateMatrixWorld(true);
    return BONES.map(n => b[n].matrixWorld.clone());
  })();
  const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
  const cap = (r, len) => { const g = new THREE.CapsuleGeometry(r, len, 3, 8); g.translate(0, -len / 2 - r * 0.3, 0); return g; };
  const cyl = (r0, r1, h, y, seg = 9) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(0, y, 0); return g; };
  function buildGeo(kind) {
    if (geoCache[kind]) return geoCache[kind];
    const L = lookOf(kind), skin = L.skin || '#e2b48c', parts = [], add = (g, c, b) => parts.push(partGeo(g, c, BI[b], bindMats));
    // torso, a little flattened front to back
    const torso = new THREE.CylinderGeometry(9.6, 7.6, 21, 10); torso.scale(1, 1, 0.62); torso.translate(0, 10.5, 0); add(torso, L.shirt, 'spine');
    const pelvis = new THREE.CylinderGeometry(7.8, 7.4, 6, 10); pelvis.scale(1, 1, 0.66); pelvis.translate(0, -1, 0); add(pelvis, L.shorts, 'hips');
    if (L.bands) for (const y of [7, 13]) { const b = new THREE.CylinderGeometry(9.0 - (13 - y) * 0.08 + 0.4, 9.0 - (13 - y) * 0.08 + 0.4, 1.6, 10); b.scale(1, 1, 0.66); b.translate(0, y, 0); add(b, L.bands, 'spine'); }
    if (L.trim) { const t = new THREE.CylinderGeometry(4.2, 4.2, 2.2, 8); t.translate(0, 19, 0); add(t, L.trim, 'spine'); }
    // head and hair
    add(cyl(2.6, 3, 4, 1), skin, 'head');
    const head = new THREE.SphereGeometry(6.6, 12, 10); head.scale(0.92, 1.05, 1); head.translate(0, 8.4, 0.4); add(head, skin, 'head');
    const nose = new THREE.SphereGeometry(1.2, 6, 5); nose.translate(0, 7.8, 6.6); add(nose, skin, 'head');
    for (const x of [-2.3, 2.3]) { const eye = new THREE.SphereGeometry(0.9, 6, 5); eye.translate(x, 9.6, 5.7); add(eye, '#111111', 'head'); }
    if (L.helmet) { const h = new THREE.SphereGeometry(7.6, 12, 8, 0, TAU, 0, Math.PI * 0.55); h.translate(0, 9.6, 0); add(h, L.helmet, 'head'); }
    else if (L.cap) { const h = new THREE.SphereGeometry(7.1, 12, 8, 0, TAU, 0, Math.PI * 0.45); h.translate(0, 9.6, -0.3); add(h, L.cap, 'head'); const v = new THREE.BoxGeometry(9, 0.8, 5); v.translate(0, 12, 6.5); add(v, L.cap, 'head'); }
    else if (L.buzz) { const h = new THREE.SphereGeometry(6.9, 12, 8, 0, TAU, 0, Math.PI * 0.5); h.scale(0.93, 1.02, 1.02); h.translate(0, 9.2, 0.1); add(h, L.hair, 'head'); }
    else { const h = new THREE.SphereGeometry(7.0, 12, 8, 0, TAU, 0, Math.PI * 0.5); h.scale(0.95, 1.05, 1.04); h.translate(0, 9.4, -0.4); add(h, L.hair, 'head'); }
    // arms
    for (const s of ['L', 'R']) {
      add(cap(2.5, 8), skin, 'arm' + s);
      add(cyl(3.5, 3.2, L.long ? 11 : 6.5, L.long ? -5 : -2.8), L.long || L.shirt, 'arm' + s);
      if (L.trim && !L.long) add(cyl(3.6, 3.6, 1.3, -6.2), L.trim, 'arm' + s);
      add(cap(2.2, 7.5), L.long || skin, 'fore' + s);
      const hand = new THREE.SphereGeometry(2.7, 8, 6); hand.translate(0, -10.6, 0); add(hand, L.gloves || skin, 'fore' + s);
    }
    if (L.shield) { const sh = new THREE.BoxGeometry(1.2, 30, 17); sh.translate(3, -6, 4); add(sh, '#9fb3d9', 'foreL'); }
    // legs
    for (const s of ['L', 'R']) {
      add(cap(3.3, 10), L.legs || skin, 'leg' + s);
      add(cyl(4.5, 4.1, L.legs ? 4 : 8.5, L.legs ? -2 : -3.8), L.shorts, 'leg' + s);
      add(cap(2.9, 9.5), L.legs || skin, 'shin' + s);
      add(cyl(3.1, 2.8, 5, -9.5), L.sock, 'shin' + s);
      const shoe = new THREE.BoxGeometry(5.4, 3.6, 10.5); shoe.translate(0, -12.4, 2); add(shoe, L.shoe, 'shin' + s);
      if (L.stripes) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        const st = new THREE.BoxGeometry(0.5, 3.3, 0.75); st.rotateX(-0.55); st.translate(side * 2.8, -12.3, 0.6 + k * 1.35); add(st, L.stripes, 'shin' + s);
      }
      if (L.stripes) { const sole = new THREE.BoxGeometry(5.8, 1.1, 11); sole.translate(0, -14.2, 2); add(sole, '#e9e9e9', 'shin' + s); }
    }
    // the runner's scarf: tied at the neck, two striped tails
    if (L.scarf) {
      // wrapped once round the neck, knotted at the back, two striped ends hanging behind
      for (let i = 0; i < 12; i++) {
        const t = i / 12 * TAU, seg = new THREE.BoxGeometry(2.9, 3.4, 1.6);
        seg.rotateY(-t); seg.translate(Math.sin(t) * 4.7, 20.6, Math.cos(t) * 4.1); add(seg, (i >> 1) % 2 ? '#ffffff' : '#e30613', 'spine');
      }
      const knot = new THREE.SphereGeometry(2.4, 8, 6); knot.scale(1.3, 1, 0.8); knot.translate(0, 20.2, -5.2); add(knot, '#e30613', 'spine');
      const tail = (pre, n) => {
        for (let i = 0; i < n; i++) {
          const seg = new THREE.BoxGeometry(3.7, 3.7, 0.8); seg.translate(0, -1.75, 0); add(seg, i % 2 ? '#ffffff' : '#e30613', pre + i);
          if (i === n - 1) for (let f = -1.5; f <= 1.5; f += 0.75) { const fr = new THREE.BoxGeometry(0.4, 2, 0.4); fr.translate(f, -4.4, 0); add(fr, i % 2 ? '#ffffff' : '#e30613', pre + i); }
        }
      };
      tail('sc', 8); tail('sd', 7);
    }
    return (geoCache[kind] = merge(parts));
  }
  const numTexCache = {};
  function numTex(num, color) {
    const key = num + color;
    return numTexCache[key] || (numTexCache[key] = canvasTex(64, 64, (g, w) => {
      g.fillStyle = color; g.font = '900 46px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), w / 2, w / 2 + 3);
    }));
  }
  const ringGeo = new THREE.RingGeometry(15, 19, 32); ringGeo.rotateX(-Math.PI / 2);
  function makePerson(kind, num, numColor) {
    const bones = makeBones(), mesh = new THREE.SkinnedMesh(buildGeo(kind), personMat);
    mesh.add(bones.root); mesh.bind(new THREE.Skeleton(BONES.map(n => bones[n])));
    mesh.frustumCulled = false;
    const g = new THREE.Group(); g.add(mesh); scene.add(g);
    if (num != null) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({map: numTex(num, numColor), transparent: true, depthWrite: false}));
      plate.position.set(0, 11, -6.3); plate.rotation.y = Math.PI; bones.spine.add(plate);
    }
    return {kind, numKey: num == null ? '' : String(num), g, b: bones, ph: Math.random() * TAU, speed: 0, px: null, py: null, ring: null, used: false};
  }
  const people = new Map(), pool = {};
  function personFor(ent, kind, num, numColor) {
    let p = people.get(ent);
    if (!p || p.kind !== kind) {
      if (p) release(ent, p);
      const list = pool[kind + (num == null ? '' : String(num))] || [];
      p = list.pop() || makePerson(kind, num, numColor);
      p.g.visible = true; p.px = null; people.set(ent, p);
    }
    p.used = true; return p;
  }
  function release(ent, p) { p.g.visible = false; if (p.ring) p.ring.visible = false; people.delete(ent); (pool[p.kind + (p.numKey || '')] = pool[p.kind + (p.numKey || '')] || []).push(p); }

  // blob shadows for everyone, one draw call
  const MAXS = 80, shadowGeo = new THREE.CircleGeometry(1, 16); shadowGeo.rotateX(-Math.PI / 2);
  const shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({color: '#000000', transparent: true, opacity: 0.35, depthWrite: false}), MAXS);
  shadows.renderOrder = 1; scene.add(shadows);
  let nShadow = 0;
  function shadowAt(x, y, r, lift = 0) {
    if (nShadow >= MAXS) return;
    dummy.position.set(x - OX + lift * 0.3, 0.7, y - OY + lift * 0.2); dummy.rotation.set(0, 0, 0); const s = r * (1 - Math.min(0.5, lift / 80)); dummy.scale.set(s, 1, s * 0.85); dummy.updateMatrix();
    shadows.setMatrixAt(nShadow++, dummy.matrix);
  }

  // poses. a = how much he is running (0 stand .. 1.4 sprint)
  function pose(p, o) {
    const b = p.b, a = o.a, ph = p.ph, s = Math.sin(ph), c = Math.cos(ph), idle = 1 - Math.min(1, a * 3);
    for (const n of BONES) if (n !== 'root') b[n].rotation.set(0, 0, 0);
    b.hips.position.y = 27 + Math.abs(Math.sin(ph)) * 2.6 * a - (o.style === 'runner' ? 1.5 * a : 0);
    if (o.style === 'runner') {
      // his run: chest forward, elbows up and out, both hands held at the chest, big knee drive
      b.spine.rotation.x = 0.12 + 0.36 * Math.min(1, a); b.spine.rotation.y = s * 0.16 * a; b.head.rotation.x = -0.25 * Math.min(1, a);
      const pump = s * 0.28 * a;
      b.armL.rotation.set(-0.95 * Math.min(1, a + 0.2) - pump, 0, 0.55 * Math.min(1, a + 0.3)); b.foreL.rotation.x = -1.85 * Math.min(1, a + 0.3); b.foreL.rotation.z = -0.5;
      b.armR.rotation.set(-0.95 * Math.min(1, a + 0.2) + pump, 0, -0.55 * Math.min(1, a + 0.3)); b.foreR.rotation.x = -1.85 * Math.min(1, a + 0.3); b.foreR.rotation.z = 0.5;
      b.legL.rotation.x = -s * 1.05 * a - 0.25 * a; b.legR.rotation.x = s * 1.05 * a - 0.25 * a;
      b.shinL.rotation.x = (0.25 + 1.45 * Math.max(0, Math.sin(ph + 1.3))) * a; b.shinR.rotation.x = (0.25 + 1.45 * Math.max(0, Math.sin(ph + 1.3 + Math.PI))) * a;
      const flow = Math.min(1.25, 0.12 + a * 0.95);
      for (let i = 0; i < 8; i++) { b['sc' + i].rotation.x = (i ? -0.07 * a + 0.05 : flow) + Math.sin(o.t * 15 - i * 0.9) * 0.24 * a; b['sc' + i].rotation.z = (i ? 0 : 0.12 * a) + Math.sin(o.t * 11 - i * 0.7) * 0.2 * a; }
      for (let i = 0; i < 7; i++) { b['sd' + i].rotation.x = (i ? -0.07 * a + 0.05 : flow * 0.9) + Math.sin(o.t * 14 - i * 0.9 + 1.7) * 0.24 * a; b['sd' + i].rotation.z = (i ? 0 : -0.12 * a) + Math.sin(o.t * 12 - i * 0.7 + 1) * 0.2 * a; }
      if (o.sign) { b.armR.rotation.set(-2.9, 0, -0.25); b.foreR.rotation.set(-0.2, 0, 0); }
      if (o.charge != null) { b.armR.rotation.set(1.2 + o.charge * 1.3, 0, -0.4); b.foreR.rotation.x = -1.6; b.spine.rotation.y = -0.4; }
      if (o.photo) { b.armR.rotation.set(-1.4, 0, -0.2); b.foreR.rotation.x = -0.3; }
      if (o.air) { b.legL.rotation.x = -1.3; b.shinL.rotation.x = 1.9; b.legR.rotation.x = 0.4; b.shinR.rotation.x = 1.2; b.armL.rotation.z = 1.2; b.armR.rotation.z = -1.2; }
    } else {
      b.spine.rotation.x = 0.1 * a; b.spine.rotation.y = s * 0.1 * a;
      b.armL.rotation.set(s * 0.85 * a, 0, 0.1); b.armR.rotation.set(-s * 0.85 * a, 0, -0.1);
      b.foreL.rotation.x = b.foreR.rotation.x = -(0.25 + 0.9 * a);
      b.legL.rotation.x = -s * 0.8 * a; b.legR.rotation.x = s * 0.8 * a;
      b.shinL.rotation.x = (0.1 + 1.1 * Math.max(0, Math.sin(ph + 1.2))) * a; b.shinR.rotation.x = (0.1 + 1.1 * Math.max(0, Math.sin(ph + 1.2 + Math.PI))) * a;
      b.armL.rotation.z += idle * Math.sin(o.t * 2 + ph) * 0.04;
      if (o.style === 'block') { b.armL.rotation.set(-0.2, 0, 1.35); b.armR.rotation.set(-0.2, 0, -1.35); b.foreL.rotation.x = b.foreR.rotation.x = -0.2; }
      if (o.style === 'police') { b.foreL.rotation.x = -1.4; b.armL.rotation.x = -0.3; }
      if (o.style === 'torch') { b.armR.rotation.set(-1.3, 0, 0); b.foreR.rotation.x = -0.2; }
      if (o.style === 'look') { b.head.rotation.y = o.look || 0; }
    }
  }
  function place(p, x, y, dir, h, dt, now, style, extra = {}) {
    // speed from how far he moved since the last frame, so stewards and players animate without extra state
    if (p.px != null && dt > 0) { const sp = Math.hypot(x - p.px, y - p.py) / dt; p.speed += (Math.min(400, sp) - p.speed) * Math.min(1, dt * 10); }
    p.px = x; p.py = y;
    const a = clamp(p.speed / 230, 0, 1.4);
    p.ph += dt * (2.2 + a * 9.5);
    p.g.position.set(x - OX, h, y - OY);
    p.g.rotation.y = Math.PI / 2 - dir;
    pose(p, Object.assign({a, t: now, style}, extra));
    shadowAt(x, y, 12, h);
    return p;
  }

  // ---------- smoke, flashes, the grenade ----------
  const MAXP = 900;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pSize = new Float32Array(MAXP), pAlpha = new Float32Array(MAXP);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('alpha', new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  const pMat = new THREE.ShaderMaterial({
    uniforms: {map: {value: soft}, scale: {value: 600}},
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA;
      uniform float scale; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
    transparent: true, depthWrite: false
  });
  const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  let puffs = [];
  const PAL = ['#e30613', '#e30613', '#ff3b3b', '#b0000a', '#d9d9d9'].map(c => new THREE.Color(c));
  const flashes = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: soft, color: '#ffffff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})); s.visible = false; scene.add(s); return s; });
  const nade = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 7, 8), lam('#2b2b2b')); nade.visible = false; scene.add(nade);
  const nadeCap = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1.6, 8), lam('#e30613')); nadeCap.position.y = 4; nade.add(nadeCap);

  function updateSmoke(G, dt) {
    let n = 0;
    const put = (x, h, y, size, alpha, color) => {
      if (n >= MAXP) return;
      pPos[n * 3] = x - OX; pPos[n * 3 + 1] = h; pPos[n * 3 + 2] = y - OY;
      pCol[n * 3] = color.r; pCol[n * 3 + 1] = color.g; pCol[n * 3 + 2] = color.b; pSize[n] = size; pAlpha[n] = alpha; n++;
    };
    if (G) {
      for (const s of G.smokes) {     // the slow lingering cloud
        s.t += dt; s.r = Math.min(s.max, s.r + dt * (s.big ? 140 : 70));
        const life = s.big ? 1 : Math.max(0, 1 - s.t / 9);
        for (let i = 0; i < 9; i++) {
          const a = i / 9 * TAU + s.t * 0.2, rr = s.r * (0.55 + 0.25 * Math.sin(s.t + i));
          const x = s.x + Math.cos(a) * s.r * (s.big ? 0.25 : 0.35), y = s.y + Math.sin(a) * s.r * (s.big ? 1.1 : 0.35);
          put(x, (s.big ? 70 : 14) + rr * 0.35, y, rr * 2.4, 0.42 * life, PAL[i % 2]);
        }
      }
      G.smokes = G.smokes.filter(s => s.big || s.t < 9);
      for (const e of G.emit) {      // spots that keep pouring out puffs
        e.t += dt;
        const rate = e.big ? (e.t < 7 ? 70 : 18) : (e.t < 2.5 ? 22 : 0);
        e.acc = (e.acc || 0) + rate * dt;
        while (e.acc >= 1) {
          e.acc--;
          const out = e.big ? rnd(40, 150) : 0, spread = e.big ? Math.min(150, 30 + e.t * 40) : 16;
          puffs.push({x: e.x + (e.big ? rnd(-20, 40) : rnd(-10, 10)), h: e.big ? rnd(20, 70) : 4, y: e.y + rnd(-spread, spread),
            vx: -out + rnd(-14, 14), vy: rnd(-18, 18), vh: rnd(22, e.big ? 60 : 38), r: rnd(16, 26), g: rnd(26, 46), t: 0, life: rnd(2.6, e.big ? 4.8 : 3.2), c: PAL[(Math.random() * PAL.length) | 0]});
        }
      }
      G.emit = G.emit.filter(e => e.big || e.t < 3);
      if (G.nade) {               // red trail behind the grenade
        const q = G.nade, x = q.x0 + (q.x1 - q.x0) * q.t, y = q.y0 + (q.y1 - q.y0) * q.t, h = 4 * q.H * q.t * (1 - q.t) + 6;
        puffs.push({x, h, y, vx: 0, vy: 0, vh: 6, r: 6, g: 18, t: 0, life: 0.9, c: PAL[0]});
      }
    }
    for (const q of puffs) {
      q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.vh * dt;
      q.vx *= Math.exp(-0.5 * dt); q.vy *= Math.exp(-0.5 * dt); q.vh *= Math.exp(-0.25 * dt); q.r += q.g * dt;
      const a = 0.7 * Math.min(1, q.t * 4) * Math.max(0, 1 - q.t / q.life);
      put(q.x, q.h, q.y, q.r * 2.2, a, q.c);
    }
    puffs = puffs.filter(q => q.t < q.life);
    if (puffs.length > 700) puffs.splice(0, puffs.length - 700);
    pGeo.setDrawRange(0, n);
    for (const k of ['position', 'color', 'size', 'alpha']) pGeo.attributes[k].needsUpdate = true;
  }

  // ---------- steward torches in the home end (stage 1) ----------
  const coneTex = canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(0, w / 2, 0, 0, w / 2, w);
    gr.addColorStop(0, 'rgba(255,250,220,.75)'); gr.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const coneGeo = new THREE.CircleGeometry(215, 20, -0.46, 0.92);
  { const uv = coneGeo.attributes.uv, pos = coneGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.hypot(pos.getX(i), pos.getY(i)) / 215, 0.5); }
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({map: coneTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  const cones = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(coneGeo, coneMat); m.visible = false; m.renderOrder = 2; scene.add(m); return m; });

  // a ground arrow that points the way
  const arrowShape = new THREE.Shape(); arrowShape.moveTo(14, 0); arrowShape.lineTo(-6, -10); arrowShape.lineTo(-2, 0); arrowShape.lineTo(-6, 10); arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape); arrowGeo.rotateX(Math.PI / 2);
  const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false}));
  arrow.renderOrder = 3; scene.add(arrow);
  // Altman's marker: a ring on the grass with his 51 round it, so you can always find him
  const starTex = canvasTex(256, 256, (g, w) => {
    g.translate(w / 2, w / 2);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 34; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 116, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 84, 0, TAU); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '900 34px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4); g.translate(0, -100); g.fillText('51', 0, 1); g.restore(); }
    g.fillStyle = '#e30613'; for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4; g.beginPath(); g.arc(Math.cos(a) * 100, Math.sin(a) * 100, 5, 0, TAU); g.fill(); }
  });
  const starGeo = new THREE.PlaneGeometry(60, 60); starGeo.rotateX(-Math.PI / 2);
  const starRing = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({map: starTex, transparent: true, depthWrite: false})); starRing.renderOrder = 3; scene.add(starRing);
  const meRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false})); meRing.renderOrder = 9; scene.add(meRing);
  const meMark = new THREE.Mesh(new THREE.ConeGeometry(5, 10, 4), new THREE.MeshBasicMaterial({color: '#ffffff', depthTest: false, transparent: true})); meMark.rotation.x = Math.PI; meMark.renderOrder = 9; scene.add(meMark);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), lam('#ffffff')); scene.add(ball);

  // ---------- camera ----------
  const cam = {x: OX, y: OY, rot: false, w: 1, h: 1};
  const look = new THREE.Vector3();
  function placeCamera(fx, fy, shx, shy, rot, menu, now) {
    const aspect = cam.w / cam.h;
    camera.aspect = aspect;
    camera.fov = rot ? 52 : 40;
    const across = rot ? 520 : 900;                     // world units to fit across the screen
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * aspect);
    let d = clamp(across / (2 * Math.tan(hf / 2)), 420, 1100);
    if (menu) d *= 1.25;
    const tilt = THREE.MathUtils.degToRad(menu ? 34 : (rot ? 46 : 40));
    const tx = rot ? clamp(fx, 200, WW - 60) : clamp(fx, 60, WW - 60), ty = rot ? clamp(fy, 60, WH - 60) : clamp(fy, 60, WH - 190);
    look.set(tx - OX + shx, 0, ty - OY + shy);
    if (rot) camera.position.set(look.x - Math.cos(tilt) * d, Math.sin(tilt) * d, look.z);
    else camera.position.set(look.x, Math.sin(tilt) * d, look.z + Math.cos(tilt) * d);
    if (menu) { const a = now * 0.08; camera.position.set(look.x + Math.sin(a) * Math.cos(tilt) * d, Math.sin(tilt) * d, look.z + Math.cos(a) * Math.cos(tilt) * d); }
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    pMat.uniforms.scale.value = cam.h * 0.9;
  }
  const v3 = new THREE.Vector3();
  function toScreen(x, y, h = 0) {
    v3.set(x - OX, h, y - OY).project(camera);
    return {x: (v3.x + 1) / 2 * cam.w, y: (1 - v3.y) / 2 * cam.h, ok: v3.z < 1};
  }

  // ---------- one frame ----------
  function render(o) {
    const {G, fx, fy, shx, shy, rot, dt, now, mission, star, nearAway, target, chargePow} = o;
    placeCamera(fx, fy, shx, shy, rot, !G, now);
    nShadow = 0;
    updateCrowd(now, G ? G.cheer : 0);
    for (const p of people.values()) p.used = false;
    let player3 = null;
    if (G) {
      const live = G.state === 'stage2';
      for (const h of G.home) { const p = personFor(h, h.gk ? 'homeGK' : (HOME_LOOKS[h.num] ? 'home#' + h.num : 'home'), h.num, '#ffffff'); place(p, h.x, h.y, h.dir, 0, dt, now, 'look'); }
      for (const a of G.away) { const p = personFor(a, a.gk ? 'awayGK' : 'away', a.num, a.gk ? '#ffffff' : AWAY.c2); place(p, a.x, a.y, a.dir, 0, dt, now, 'look'); }
      { const r = G.ref, p = personFor(r, 'ref'); place(p, r.x, r.y, r.dir, 0, dt, now); }
      for (const c of G.police) { const p = personFor(c, 'police'); place(p, c.x, c.y, Math.PI, 0, dt, now, 'police'); }
      let ci = 0;
      for (const s of G.stewards) {
        const p = personFor(s, 'steward');
        place(p, s.x, s.y, s.face, 0, dt, now, s.plantT > 0 ? 'block' : (G.state === 'stage1' && !s.alert ? 'torch' : null));
        if (G.state === 'stage1' && !s.alert && ci < cones.length) { const c = cones[ci++]; c.visible = true; c.position.set(s.x - OX, 1.2 + ci * 0.05, s.y - OY); c.rotation.y = -s.face; }
      }
      for (; ci < cones.length; ci++) cones[ci].visible = false;
      const pl = G.player, lift = pl.air > 0 ? Math.sin(Math.PI * (1 - pl.air / 0.42)) * 30 : 0;
      player3 = personFor(pl, 'runner');
      place(player3, pl.x, pl.y, pl.dir, lift, dt, now, 'runner', {
        sign: G.sign > 0, charge: G.charge ? chargePow : null, air: lift > 0, photo: mission === 'selfie' && star && Math.hypot(star.x - pl.x, star.y - pl.y) < 68
      });
      player3.g.visible = !(G.safeT > 0 && Math.floor(now * 12) % 2);
      meRing.visible = true; meRing.position.set(pl.x - OX, 0.9, pl.y - OY); meRing.scale.setScalar(0.9 + 0.08 * Math.sin(now * 5));
      meMark.visible = G.state === 'stage1'; meMark.position.set(pl.x - OX, lift + 84 + Math.sin(now * 5) * 3, pl.y - OY); meMark.rotation.y = now * 2;
      starRing.visible = !!star; if (star) { starRing.position.set(star.x - OX, 1.0, star.y - OY); starRing.rotation.y = now * 0.6; starRing.scale.setScalar(mission === 'selfie' ? 1.05 + 0.1 * Math.sin(now * 6) : 0.9); }
      ball.visible = true; ball.position.set(G.ball.x - OX, 3.2, G.ball.y - OY); shadowAt(G.ball.x, G.ball.y, 3.5);
      if (G.nade) { const q = G.nade, h = 4 * q.H * q.t * (1 - q.t) + 6; nade.visible = true; nade.position.set(q.x0 + (q.x1 - q.x0) * q.t - OX, h, q.y0 + (q.y1 - q.y0) * q.t - OY); nade.rotation.z += dt * 12; }
      else nade.visible = false;
      flashes.forEach((f, i) => { const e = G.fx[i]; f.visible = !!e; if (e) { f.position.set(e.x - OX, 30, e.y - OY); f.scale.setScalar(260); f.material.opacity = Math.max(0, e.t / 0.55); } });
      for (const f of G.fx) f.t -= dt;
      G.fx = G.fx.filter(f => f.t > 0);
      if (target && !G.charge && Math.hypot(target.x - pl.x, target.y - pl.y) > 60) {
        const a = Math.atan2(target.y - pl.y, target.x - pl.x);
        arrow.visible = true; arrow.position.set(pl.x - OX + Math.cos(a) * 40, 1.4, pl.y - OY + Math.sin(a) * 40); arrow.rotation.y = -a;
        arrow.material.opacity = 0.6 + 0.35 * Math.sin(now * 6);
      } else arrow.visible = false;
    } else {
      meRing.visible = meMark.visible = starRing.visible = ball.visible = nade.visible = arrow.visible = false;
      cones.forEach(c => { c.visible = false; }); flashes.forEach(f => { f.visible = false; });
    }
    for (const [ent, p] of people) if (!p.used) release(ent, p);
    shadows.count = nShadow; shadows.instanceMatrix.needsUpdate = true;
    updateSmoke(G, dt);
    renderer.render(scene, camera);
  }
  function resize(w, h, dpr) {
    cam.w = w; cam.h = h;
    renderer.setPixelRatio(Math.min(dpr, isTouch ? 1.5 : 2));
    renderer.setSize(w, h, false);
  }
  return {render, resize, toScreen};
}
