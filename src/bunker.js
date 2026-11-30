// Visuals for the SNOW BUNKER map ("Lab 7"): a snowy surface yard under a dark snowstorm (containers, sandbags, a
// jeep, a guard tower, floodlights), a concrete portal cut into a snow-covered hill, and the roofed research bunker
// inside: stained concrete walls with a painted lab stripe, buzzing fluorescent panels, red emergency beacons in the
// generator hall, server racks with blinking LEDs, lockers and bunks, and the rift lab: a glowing red fissure inside
// a containment ring. Collision comes from map.boxes (shared/maps.js); this only renders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const R = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function tex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(rep, rep); return t;
}
function speckle(g, w, h, cols, n, r0, r1, a, rnd) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.globalAlpha = a * rnd(); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r0 + rnd() * (r1 - r0), (r0 + rnd() * (r1 - r0)) * 0.7, rnd() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1; }
/** Box with world-scaled UVs (1 texture tile = `s` units on every face). */
function uvBox(w, h, d, x, y, z, s = 2) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); }
  g.translate(x, y, z); return g;
}

export function buildBunkerWorld(map, { shadows = true } = {}) {
  const rnd = R(4242), group = new THREE.Group(); group.name = 'world:bunker';
  const T = {
    concrete: tex(512, 512, (g, w, h) => {
      g.fillStyle = '#8a8d8c'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#7a7d7c', '#9a9c9a', '#6e7170', '#a3a5a2'], 900, 2, 22, 0.35, rnd);
      g.strokeStyle = 'rgba(40,42,42,0.35)'; g.lineWidth = 3; for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } // form-panel seams
      for (let i = 0; i < 10; i++) { const x = rnd() * w; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,50,40,0.25)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(x, 0, 8 + rnd() * 20, h * (0.3 + rnd() * 0.6)); }  // water stains
    }),
    floor: tex(512, 512, (g, w, h) => { g.fillStyle = '#5d6260'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#4f5452', '#6b706d', '#474b49'], 1200, 2, 18, 0.4, rnd); g.strokeStyle = 'rgba(25,28,28,0.5)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 256) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }),
    snow: tex(512, 512, (g, w, h) => { g.fillStyle = '#e6edf2'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#d3dde5', '#f6f9fb', '#c9d4dd', '#ffffff'], 1600, 3, 30, 0.4, rnd); }),
    rock: tex(256, 256, (g, w, h) => { g.fillStyle = '#d9e2e8'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#6b6f72', '#888c8e', '#b5bec4', '#f2f6f8'], 500, 3, 24, 0.55, rnd); }),
    metal: tex(256, 256, (g, w, h) => { g.fillStyle = '#5a6066'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#4a4f55', '#6b7178', '#3e4247'], 300, 1, 10, 0.4, rnd); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 2); }),
    container: tex(256, 256, (g, w, h) => { g.fillStyle = '#5f2a22'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)'; g.fillRect(x, 0, 8, h); } speckle(g, w, h, ['#3d1a15', '#7a3a2c'], 120, 2, 12, 0.5, rnd); g.fillStyle = 'rgba(240,245,250,0.85)'; g.fillRect(0, 0, w, 18); }),
    sandbag: tex(128, 128, (g, w, h) => { g.fillStyle = '#a7a08c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 24; x < w; x += 48) { g.fillStyle = 'rgba(60,55,40,0.35)'; g.fillRect(x, y, 3, 32); g.fillRect(0, y, w, 3); } g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, w, 10); }),
  };
  const M = {
    wall: new THREE.MeshStandardMaterial({ map: T.concrete, roughness: 0.85, color: '#b5b8b6' }),
    outer: new THREE.MeshStandardMaterial({ map: T.concrete, roughness: 0.9, color: '#9da19f' }),
    floor: new THREE.MeshStandardMaterial({ map: T.floor, roughness: 0.55, metalness: 0.05 }),
    snow: new THREE.MeshStandardMaterial({ map: T.snow, roughness: 0.92, color: '#f4f7fa' }),
    hill: new THREE.MeshStandardMaterial({ map: T.rock, roughness: 0.95 }),
    ceiling: new THREE.MeshStandardMaterial({ map: T.concrete, roughness: 0.95, color: '#6c706e' }),
    metal: new THREE.MeshStandardMaterial({ map: T.metal, roughness: 0.45, metalness: 0.6 }),
    crate: new THREE.MeshStandardMaterial({ color: '#56603f', roughness: 0.8 }),
    container: new THREE.MeshStandardMaterial({ map: T.container, roughness: 0.7, metalness: 0.3 }),
    sandbag: new THREE.MeshStandardMaterial({ map: T.sandbag, roughness: 0.95 }),
    jeep: new THREE.MeshStandardMaterial({ color: '#4b5340', roughness: 0.6, metalness: 0.2 }),
    stripe: new THREE.MeshStandardMaterial({ color: '#c9a227', roughness: 0.6 }),
    stripe2: new THREE.MeshStandardMaterial({ color: '#2f4f6b', roughness: 0.6 }),
    rack: new THREE.MeshStandardMaterial({ color: '#1c2024', roughness: 0.4, metalness: 0.5 }),
    gen: new THREE.MeshStandardMaterial({ color: '#4d5a3f', roughness: 0.55, metalness: 0.4 }),
    drum: new THREE.MeshStandardMaterial({ color: '#2f5a8a', roughness: 0.5, metalness: 0.3 }),
    barrier: new THREE.MeshStandardMaterial({ color: '#c8c9c4', roughness: 0.5, metalness: 0.3 }),
    console: new THREE.MeshStandardMaterial({ color: '#3b4148', roughness: 0.5, metalness: 0.4 }),
    locker: new THREE.MeshStandardMaterial({ color: '#4f6b5e', roughness: 0.5, metalness: 0.5 }),
    bunk: new THREE.MeshStandardMaterial({ color: '#3e4a3a', roughness: 0.8 }),
    panel: new THREE.MeshStandardMaterial({ color: '#eef6ff', emissive: '#e8f3ff', emissiveIntensity: 1.4 }),
    red: new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2010', emissiveIntensity: 1.5 }),
    led: new THREE.MeshBasicMaterial({ color: '#5cff8a' }),
    screen: new THREE.MeshStandardMaterial({ color: '#0c2a22', emissive: '#29d38a', emissiveIntensity: 0.9 }),
  };
  M.edge = M.hill; M.truck = M.jeep; M.shelf = M.metal; M.desk = M.console; M.tower = M.metal;
  const { size, north: N, south: S, west: W, east: E, roofY } = map, half = size / 2;
  // ---- ground: snow outside, concrete floor inside ----
  const snowG = new THREE.Mesh(new THREE.PlaneGeometry(size + 60, size + 60), M.snow); snowG.rotation.x = -Math.PI / 2; snowG.receiveShadow = true; T.snow.repeat.set(20, 20); group.add(snowG);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(E - W, N - S), M.floor); fl.rotation.x = -Math.PI / 2; fl.position.set((W + E) / 2, 0.01, (N + S) / 2); fl.receiveShadow = true; T.floor.repeat.set((E - W) / 4, (N - S) / 4); group.add(fl);
  // ---- boxes merged per material ----
  const by = new Map(), add = (k, g) => { if (!by.has(k)) by.set(k, []); by.get(k).push(g); };
  for (const [x, y, z, w, h, d, tag] of map.boxes) {
    if (tag === 'rift') continue;
    if (tag === 'roof') { add('ceiling', uvBox(w, h, d, x, y, z, 4)); continue; }
    if (tag === 'edge') continue;
    add(tag in M ? tag : 'wall', uvBox(w, h, d, x, y, z, tag === 'hill' ? 6 : 2.4));
    if (tag === 'wall' || tag === 'outer') { add(tag === 'wall' ? 'stripe2' : 'stripe', uvBox(w + 0.02, 0.18, d + 0.02, x, 1.05, z)); }   // painted lab stripe
    if (tag === 'sandbag' || tag === 'container' || tag === 'jeep') add('snow', uvBox(w + 0.04, 0.08, d + 0.04, x, y + h / 2 + 0.03, z));   // snow caps
  }
  for (const [k, list] of by) { const m = new THREE.Mesh(mergeGeometries(list), M[k]); m.castShadow = k !== 'ceiling' && k !== 'hill'; m.receiveShadow = true; group.add(m); }
  // snow mound over the roof + snowy hill tops (the bunker reads as dug into the hill)
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.snow);
  mound.scale.set((E - W) / 2 + 8, 3.2, (N - S) / 2 + 6); mound.position.set(0, roofY + 0.55, (N + S) / 2 - 2); group.add(mound);
  for (const [x, z, sx, sz] of [[-34, -16, 8, 26], [34, -16, 8, 26], [0, -38.5, 36, 4]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.snow); m.scale.set(sx, 2.2, sz); m.position.set(x, 6, z); group.add(m); }
  // entrance portal: concrete frame, half-open blast door, sign, warning beacon
  const frame = [uvBox(1.2, 4.6, 1.4, -3.6, 2.3, N + 0.4), uvBox(1.2, 4.6, 1.4, 3.6, 2.3, N + 0.4), uvBox(8.4, 1.0, 1.4, 0, 4.4, N + 0.4)];
  const fm = new THREE.Mesh(mergeGeometries(frame), M.outer); fm.castShadow = true; group.add(fm);
  const door = new THREE.Mesh(new THREE.BoxGeometry(6, 1.3, 0.3), M.metal); door.position.set(0, 3.25, N + 0.2); group.add(door);
  const hz = new THREE.Mesh(new THREE.BoxGeometry(6, 0.18, 0.32), M.stripe); hz.position.set(0, 2.62, N + 0.2); group.add(hz);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128; const sg = sc.getContext('2d'); sg.fillStyle = '#20262b'; sg.fillRect(0, 0, 512, 128); sg.fillStyle = '#e8edf0'; sg.font = '900 64px Trebuchet MS'; sg.textAlign = 'center'; sg.fillText('LAB 7', 256, 70); sg.font = '700 24px Trebuchet MS'; sg.fillStyle = '#ffcf3a'; sg.fillText('RESTRICTED · AUTHORIZED PERSONNEL ONLY', 256, 110);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(sc), roughness: 0.6 })); sign.material.map.colorSpace = THREE.SRGBColorSpace; sign.position.set(0, 5.4, N + 1.15); group.add(sign);
  const beacons = [];
  const beacon = (x, y, z) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), M.red.clone()); b.position.set(x, y, z); group.add(b); const L = new THREE.PointLight('#ff2a14', 3, 9, 1.6); L.position.set(x, y - 0.2, z); group.add(L); beacons.push([b, L, rnd() * 6]); };
  beacon(-3.6, 4.9, N + 1.2); beacon(19.5, 3.8, N + 0.5);
  // ---- interior lighting: fluorescent panels (emissive) + a few cool point lights; red beacons in the generator hall ----
  const panels = [];
  for (const [x, z] of [[0, 3], [0, -4], [-16, -4], [16, -4], [-24, -4], [24, -4], [0, -10], [0, -18], [-18, -14], [18, -16], [-18, 3], [18, 3], [-12, -24], [12, -24], [-12, -31], [12, -31], [0, -31]]) panels.push([x, z]);
  const pg = mergeGeometries(panels.map(([x, z]) => new THREE.BoxGeometry(1.6, 0.06, 0.32).translate(x, roofY - 0.04, z)));
  const panelMesh = new THREE.Mesh(pg, M.panel); group.add(panelMesh);
  const lights = [];
  for (const [x, z] of [[0, 2], [-16, -4], [16, -4], [-18, -14], [18, -15], [0, -24], [-12, 3], [12, 3]]) { const L = new THREE.PointLight('#d8e8ff', 5.5, 15, 1.5); L.position.set(x, roofY - 0.4, z); group.add(L); lights.push(L); }
  for (const x of [-22, 0, 22]) beacon(x, roofY - 0.3, -29.5);
  // rift: glowing red fissure + pulsing light in the containment ring
  const rc = document.createElement('canvas'); rc.width = 128; rc.height = 256; const rg = rc.getContext('2d');
  const grd = rg.createRadialGradient(64, 128, 4, 64, 128, 120); grd.addColorStop(0, 'rgba(255,240,220,1)'); grd.addColorStop(0.2, 'rgba(255,90,40,0.95)'); grd.addColorStop(0.6, 'rgba(160,10,10,0.6)'); grd.addColorStop(1, 'rgba(60,0,0,0)');
  rg.fillStyle = grd; rg.beginPath(); rg.moveTo(64, 0); for (let y = 0; y <= 256; y += 16) rg.lineTo(64 + Math.sin(y * 0.15) * 22 + (rnd() - 0.5) * 20, y); for (let y = 256; y >= 0; y -= 16) rg.lineTo(64 - Math.sin(y * 0.13) * 22 - 18 + (rnd() - 0.5) * 16, y); rg.fill();
  const riftT = new THREE.CanvasTexture(rc); riftT.colorSpace = THREE.SRGBColorSpace;
  const rift = new THREE.Group(); rift.position.set(0, 1.6, -14); group.add(rift);
  for (const ry of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.4), new THREE.MeshBasicMaterial({ map: riftT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); p.rotation.y = ry; rift.add(p); }
  const riftL = new THREE.PointLight('#ff3a1a', 9, 14, 1.4); riftL.position.set(0, 1.8, -14); group.add(riftL);
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 8, 40), M.metal); ringM.rotation.x = Math.PI / 2; ringM.position.set(0, 0.05, -14); group.add(ringM);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 3.2 : (Math.random() - 0.5) * 3)), 3)), new THREE.PointsMaterial({ color: '#ffb08a', size: 0.06, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.position.set(0, 0, -14); group.add(motes);
  // server LEDs + console screens
  const leds = [];
  for (const [x, y, z, w, h, d, tag] of map.boxes) {
    if (tag === 'rack') for (let k = 0; k < 14; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), M.led.clone()); const side = k % 2 ? 1 : -1; l.position.set(x + side * (w / 2 + 0.01), 0.3 + (k % 7) * 0.28, z - d / 2 + 0.4 + Math.floor(k / 2) * 0.6); l.rotation.y = Math.PI / 2; group.add(l); leds.push(l); }
    if (tag === 'console') { const s_ = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 0.5), M.screen); s_.position.set(x, y + h / 2 + 0.25, z); s_.rotation.x = -0.5; group.add(s_); }
  }
  // ---- surface: night storm light + floodlights on the tower ----
  const hemi = new THREE.HemisphereLight('#8b9aa8', '#3c4248', 0.55); group.add(hemi);
  const moon = new THREE.DirectionalLight('#b8c8da', 0.85); moon.position.set(25, 50, 40);
  if (shadows) { moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; moon.shadow.radius = 4; }
  group.add(moon, moon.target);
  const flood = new THREE.SpotLight('#fff1d6', 40, 45, 0.55, 0.5, 1.3); flood.position.set(28.5, 5.6, 31.5); flood.target.position.set(4, 0, 14); group.add(flood, flood.target);
  const fh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.4), M.panel); fh.position.set(28.2, 5.5, 31.2); group.add(fh);
  // ---- snowfall over the yard only (none inside the bunker) ----
  const NF = shadows ? 2600 : 1100, fp = new Float32Array(NF * 3), fv = new Float32Array(NF);
  const reset = (i, top) => { fp[i * 3] = (rnd() - 0.5) * size; fp[i * 3 + 1] = top ? 14 + rnd() * 2 : rnd() * 16; fp[i * 3 + 2] = N + 0.5 + rnd() * (half - N); fv[i] = 1.2 + rnd() * 1.3; };
  for (let i = 0; i < NF; i++) reset(i, false);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.9, depthWrite: false })); flakes.frustumCulled = false; group.add(flakes);
  let tm = 0;
  const update = (dt) => {
    tm += dt;
    for (let i = 0; i < NF; i++) { const o = i * 3; fp[o + 1] -= fv[i] * dt; fp[o] += Math.sin(tm * 0.7 + i) * dt * 0.6 + dt * 0.9; if (fp[o + 1] < 0 || fp[o] > half) reset(i, true); }
    fg.attributes.position.needsUpdate = true;
    for (const [b, L, ph] of beacons) { const k = Math.max(0, Math.sin(tm * 4 + ph)); L.intensity = 0.4 + k * 3.2; b.material.emissiveIntensity = 0.4 + k * 1.6; }
    const fl_ = Math.random() < 0.015 ? 0.35 : 1; M.panel.emissiveIntensity = 1.4 * fl_; lights[1].intensity = 5.5 * fl_;          // one buzzing tube
    const rk = 0.8 + Math.sin(tm * 3.1) * 0.15 + Math.sin(tm * 11.7) * 0.08; riftL.intensity = 9 * rk; rift.scale.set(1 + Math.sin(tm * 2) * 0.05, rk, 1); rift.rotation.y += dt * 0.3;
    motes.rotation.y += dt * 0.5; const mp = motes.geometry.attributes.position; for (let i = 0; i < mp.count; i++) { let y = mp.getY(i) + dt * 0.4; if (y > 3.2) y = 0; mp.setY(i, y); } mp.needsUpdate = true;
    for (let i = 0; i < leds.length; i++) if (Math.random() < 0.04) leds[i].material.color.set(Math.random() < 0.8 ? '#5cff8a' : '#ffb03a');
  };
  return { group, map, sky: new THREE.Color('#2c3640'), fog: new THREE.Fog('#5d6a76', 12, 85), update, rain: true };
}
