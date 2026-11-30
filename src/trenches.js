// Visuals for the TRENCHES map (tactical-concept.jpg, right): muddy zigzag trenches with wooden plank revetments and
// posts, sandbag parapets, duckboard floors with puddles, barbed wire, shell craters, tall pines fading into fog,
// overcast sky, optional rain. Collision comes from map.boxes (shared/maps.js); this only renders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const R = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function canvasTex(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(repeat, repeat); return t;
}
function noise(g, w, h, cols, n, rmin, rmax, a = 0.5, rnd = Math.random) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.globalAlpha = a * rnd(); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rmin + rnd() * (rmax - rmin), (rmin + rnd() * (rmax - rmin)) * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }
function textures() {
  const rnd = R(12345);
  const mud = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#4b3b2b'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#3a2c20', '#5a4734', '#2e231a', '#625040', '#433528'], 1400, 3, 26, 0.55, rnd); noise(g, w, h, ['#1f1813', '#6d5a46'], 2500, 0.5, 2.5, 0.6, rnd); });
  const wetMud = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3a2d21'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#2a2018', '#4a3a2b', '#22190f', '#55463a'], 1200, 4, 30, 0.6, rnd); });
  const planks = canvasTex(512, 512, (g, w, h) => {
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      const y = r * h / rows, base = ['#4a3a2a', '#3f3124', '#55432f', '#463627'][r % 4];
      g.fillStyle = base; g.fillRect(0, y, w, h / rows);
      for (let k = 0; k < 30; k++) { g.strokeStyle = `rgba(20,12,6,${0.15 + rnd() * 0.3})`; g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); const yy = y + rnd() * h / rows; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + rnd() * 6 - 3, w * 0.7, yy + rnd() * 6 - 3, w, yy + rnd() * 4 - 2); g.stroke(); }
      g.fillStyle = 'rgba(10,6,3,0.85)'; g.fillRect(0, y + h / rows - 4, w, 4);                       // gaps between boards
      noise(g, w, h / rows, ['#2b2116', '#6a5a46'], 40, 2, 10, 0.25, rnd);
      g.fillStyle = 'rgba(40,30,20,0.55)'; g.fillRect(0, y, w, 2);
    }
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.75, 'rgba(40,28,18,0.1)'); grd.addColorStop(1, 'rgba(45,32,22,0.75)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);  // mud splashed at the bottom
  });
  const burlap = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#7b6a4e'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { g.fillStyle = 'rgba(40,30,20,0.25)'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } noise(g, w, h, ['#4c3d2b', '#5c4a35', '#3b2e21'], 80, 4, 18, 0.5, rnd); });
  const bark = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#4a4038'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${20 + rnd() * 30},${18 + rnd() * 20},${15 + rnd() * 15},0.6)`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 10 + rnd() * 30); } });
  const crater = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(128, 128, 10, 128, 128, 126); gr.addColorStop(0, 'rgba(25,18,12,0.95)'); gr.addColorStop(0.55, 'rgba(40,30,20,0.8)'); gr.addColorStop(0.75, 'rgba(95,78,58,0.6)'); gr.addColorStop(1, 'rgba(75,59,43,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  return { mud, wetMud, planks, burlap, bark, crater };
}
/** Box geometry with world-scaled UVs (texture meters = texScale). */
function scaledBox(w, h, d, x, y, z, texScale = 2.2) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / texScale, uv.getY(i) * dims[f][1] / (f < 2 || f > 3 ? 1.9 : texScale)); }
  g.translate(x, y, z); return g;
}

export function buildTrenchWorld(map, { shadows = true } = {}) {
  const T = textures(), group = new THREE.Group(); group.name = 'world:trenches';
  const rnd = R(777);
  const mat = {
    mud: new THREE.MeshStandardMaterial({ map: T.mud, roughness: 0.62, metalness: 0.04, color: '#cfc4b6' }),   // rain-soaked
    wet: new THREE.MeshStandardMaterial({ map: T.wetMud, roughness: 0.2, metalness: 0.08, color: '#a89a8a' }),
    planks: new THREE.MeshStandardMaterial({ map: T.planks, roughness: 0.85 }),
    post: new THREE.MeshStandardMaterial({ color: '#5a4630', roughness: 0.9 }),
    duck: new THREE.MeshStandardMaterial({ color: '#45372a', roughness: 0.38 }),
    bag: new THREE.MeshStandardMaterial({ map: T.burlap, roughness: 0.7, color: '#c9c0b0' }),
    puddle: new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.04, metalness: 0.55, transparent: true, opacity: 0.85 }),
    wire: new THREE.LineBasicMaterial({ color: '#5b5650' }),
    bark: new THREE.MeshStandardMaterial({ map: T.bark, roughness: 1 }),
    pine: new THREE.MeshStandardMaterial({ color: '#2c3a2b', roughness: 1, flatShading: true }),
    pine2: new THREE.MeshStandardMaterial({ color: '#25311f', roughness: 1, flatShading: true }),
    crater: new THREE.MeshStandardMaterial({ map: T.crater, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
  const { n, cell, H, open, stepH } = map, half = map.size / 2, cx = (i) => -half + (i + 0.5) * cell;
  const isOpen = (i, j) => i >= 0 && j >= 0 && i < n && j < n && open[i * n + j] === 1;
  // ---- plateau: plank revetment sides + mud top, merged into one mesh with two materials ----
  const geos = [];
  for (const [x, y, z, w, h, d, kind] of map.boxes) { if (kind === 'edge') continue; geos.push(scaledBox(w, h, d, x, y, z)); }
  const merged = mergeGeometries(geos, false);
  // material per face: mud on top (+y) faces, planks on sides; split by normal into two index groups
  const nrm = merged.attributes.normal, idx = [], top = [];
  const tri = merged.index ? merged.index.array : null;
  for (let t = 0; t < tri.length; t += 3) { const ny = nrm.getY(tri[t]); (ny > 0.5 ? top : idx).push(tri[t], tri[t + 1], tri[t + 2]); }
  merged.setIndex([...idx, ...top]); merged.clearGroups(); merged.addGroup(0, idx.length, 0); merged.addGroup(idx.length, top.length, 1);
  const plateau = new THREE.Mesh(merged, [mat.planks, mat.mud]); plateau.receiveShadow = true; plateau.castShadow = shadows; group.add(plateau);
  // outer berms (edge walls) as earth
  for (const [x, y, z, w, h, d, kind] of map.boxes) if (kind === 'edge') { const m = new THREE.Mesh(scaledBox(w, h, d, x, y, z, 4), mat.mud); m.receiveShadow = true; group.add(m); }
  const puddles = [];
  // ---- trench floor: wet mud plane + duckboards + puddles ----
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(map.size, map.size), mat.wet); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; floor.receiveShadow = true;
  T.wetMud.repeat.set(map.size / 3, map.size / 3); group.add(floor);
  const slat = []; for (let k = 0; k < 6; k++) slat.push(new THREE.BoxGeometry(1.15, 0.05, 0.14).translate(0, 0.09, -0.5 + k * 0.2));
  slat.push(new THREE.BoxGeometry(0.1, 0.07, 1.25).translate(-0.4, 0.035, 0), new THREE.BoxGeometry(0.1, 0.07, 1.25).translate(0.4, 0.035, 0));
  const duckGeo = mergeGeometries(slat), floorCells = map.floor;
  const ducks = new THREE.InstancedMesh(duckGeo, mat.duck, floorCells.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  floorCells.forEach(([x, z], k) => {
    const i = Math.floor((x + half) / cell), j = Math.floor((z + half) / cell);
    const alongX = isOpen(i - 1, j) || isOpen(i + 1, j);   // orient slats across the trench direction
    e.set(rnd() * 0.04 - 0.02, (alongX ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.12, rnd() * 0.04 - 0.02); q.setFromEuler(e);
    pos.set(x + (rnd() - 0.5) * 0.1, -0.02 + rnd() * 0.03, z + (rnd() - 0.5) * 0.1); ducks.setMatrixAt(k, m4.compose(pos, q, sc));
  });
  ducks.receiveShadow = true; group.add(ducks);
  for (let k = 0; k < 70; k++) { const [x, z] = floorCells[Math.floor(rnd() * floorCells.length)]; const p = new THREE.Mesh(new THREE.CircleGeometry(0.5 + rnd() * 0.7, 18), mat.puddle); p.rotation.x = -Math.PI / 2; p.position.set(x + (rnd() - 0.5) * 0.6, 0.012, z + (rnd() - 0.5) * 0.6); p.scale.set(1, 0.6 + rnd() * 0.6, 1); p.userData.s0 = p.scale.clone(); puddles.push(p); group.add(p); }
  // ---- revetment posts + sandbags along the trench rims ----
  const posts = [], bags = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (!isOpen(i, j)) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (isOpen(a, b) || a < 0 || b < 0 || a >= n || b >= n || stepH[a * n + b]) continue;
      const wx = cx(i) + di * cell / 2, wz = cx(j) + dj * cell / 2;
      if ((i + j) % 2 === 0) posts.push([wx - di * 0.06, wz - dj * 0.06, rnd()]);
      const fx = cx(a) - di * 0.15, fz = cx(b) - dj * 0.15;   // sandbags sit on the plateau rim
      for (let s = -1; s <= 1; s += 2) bags.push([fx + (dj ? s * 0.33 : 0), H + 0.12, fz + (di ? s * 0.33 : 0), di ? Math.PI / 2 : 0, rnd()]);
      if (rnd() < 0.3) bags.push([fx + di * 0.25 + (dj ? (rnd() - 0.5) * 0.4 : 0), H + 0.3, fz + dj * 0.1 + (di ? (rnd() - 0.5) * 0.4 : 0), di ? Math.PI / 2 : 0, rnd()]);
    }
  }
  const postGeo = new THREE.CylinderGeometry(0.06, 0.07, H + 0.2, 6).translate(0, (H + 0.2) / 2 - 0.05, 0);
  const postIM = new THREE.InstancedMesh(postGeo, mat.post, posts.length);
  posts.forEach(([x, z, r], k) => { e.set((r - 0.5) * 0.08, r * 3, (r - 0.5) * 0.06); q.setFromEuler(e); sc.set(1, 0.85 + r * 0.3, 1); pos.set(x, 0, z); postIM.setMatrixAt(k, m4.compose(pos, q, sc)); });
  postIM.castShadow = shadows; postIM.receiveShadow = true; group.add(postIM);
  const bagGeo = new THREE.SphereGeometry(0.5, 9, 5); bagGeo.scale(0.62, 0.26, 0.36);
  const bagIM = new THREE.InstancedMesh(bagGeo, mat.bag, bags.length);
  bags.forEach(([x, y, z, ry, r], k) => { e.set((r - 0.5) * 0.15, ry + (r - 0.5) * 0.5, (r - 0.5) * 0.1); q.setFromEuler(e); sc.set(0.9 + r * 0.25, 0.85 + r * 0.3, 1); pos.set(x, y, z); bagIM.setMatrixAt(k, m4.compose(pos, q, sc)); });
  bagIM.castShadow = shadows; bagIM.receiveShadow = true; group.add(bagIM);
  sc.set(1, 1, 1);
  // ---- no-man's-land: shell craters + barbed wire (coils on X-frames) ----
  for (let k = 0; k < 26; k++) {
    const x = -45 + rnd() * 90, z = -18 + rnd() * 36; const s = 2 + rnd() * 4;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat.crater); c.rotation.x = -Math.PI / 2; c.rotation.z = rnd() * 6; c.position.set(x, H + 0.02, z); group.add(c);
  }
  const wirePts = [];
  for (const zLine of [18, -18, 30.5, -30.5]) {
    for (let x = -46; x < 46; x += 0.1) {                      // helix coil
      const a = x * 9, r = 0.42, y = H + 0.5 + Math.sin(a) * r, z = zLine + Math.cos(a) * r + Math.sin(x * 0.3) * 0.2;
      wirePts.push(x, y, z);
    }
  }
  const wg = new THREE.BufferGeometry(); const segs = [];
  for (let i = 0; i < wirePts.length / 3 - 1; i++) { if (Math.abs(wirePts[i * 3] - wirePts[i * 3 + 3]) > 0.5) continue; segs.push(...wirePts.slice(i * 3, i * 3 + 6)); }
  wg.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3)); group.add(new THREE.LineSegments(wg, mat.wire));
  const stakeGeo = new THREE.CylinderGeometry(0.035, 0.04, 1.4, 5).translate(0, 0.6, 0); const stakes = [];
  for (const zLine of [18, -18, 30.5, -30.5]) for (let x = -45; x < 46; x += 3) for (const s of [-1, 1]) stakes.push([x, zLine, s]);
  const stIM = new THREE.InstancedMesh(stakeGeo, mat.post, stakes.length);
  stakes.forEach(([x, z, s], k) => { e.set(0, 0, s * 0.45); q.setFromEuler(e); pos.set(x, H - 0.05, z); stIM.setMatrixAt(k, m4.compose(pos, q, sc)); }); group.add(stIM);
  // ---- pines: tall trunks, layered drooping foliage, fading into the fog ----
  const trees = [];
  for (let k = 0; k < (shadows ? 260 : 130); k++) {
    let x = (rnd() - 0.5) * 230, z = (rnd() - 0.5) * 230;
    const inside = Math.abs(x) < half - 2 && Math.abs(z) < half - 2;
    if (inside) { if (Math.abs(z) < 34 || rnd() < 0.6) continue; const i = Math.floor((x + half) / cell), j = Math.floor((z + half) / cell); if (isOpen(i, j) || isOpen(i + 1, j) || isOpen(i - 1, j) || isOpen(i, j + 1) || isOpen(i, j - 1)) continue; }
    trees.push([x, inside ? H : (Math.abs(x) > half || Math.abs(z) > half ? 0 : H), z, 13 + rnd() * 12, rnd()]);
  }
  for (let k = 0; k < 9; k++) trees.push([-44 + rnd() * 88, H, -14 + rnd() * 28, 7 + rnd() * 5, -1]);   // shattered dead trees in no-man's-land
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.32, 1, 7).translate(0, 0.5, 0);
  const trunkIM = new THREE.InstancedMesh(trunkGeo, mat.bark, trees.length);
  const coneGeo = new THREE.ConeGeometry(1, 1, 8, 1, true);
  const layers = []; trees.forEach(t => { if (t[4] < 0) return; const nL = 5; for (let L = 0; L < nL; L++) layers.push([t, L, nL]); });
  const coneIM = new THREE.InstancedMesh(coneGeo, mat.pine, layers.length);
  trees.forEach(([x, y, z, h, r], k) => { e.set((r < 0 ? 0.15 : 0.02) * (rnd() - 0.5), rnd() * 6, (r < 0 ? 0.15 : 0.02) * (rnd() - 0.5)); q.setFromEuler(e); sc.set(r < 0 ? 0.9 : 1, h, r < 0 ? 0.9 : 1); pos.set(x, y, z); trunkIM.setMatrixAt(k, m4.compose(pos, q, sc)); });
  layers.forEach(([[x, y, z, h, r], L, nL], k) => {
    const t = L / nL, rad = (2.2 - t * 1.5) * (0.8 + r * 0.4), yy = y + h * (0.55 + t * 0.4);   // pines here are bare low, foliage high (concept)
    e.set((rnd() - 0.5) * 0.1, rnd() * 6, (rnd() - 0.5) * 0.1); q.setFromEuler(e); sc.set(rad, 2.2 - t * 0.6, rad); pos.set(x + (rnd() - 0.5) * 0.3, yy, z + (rnd() - 0.5) * 0.3); coneIM.setMatrixAt(k, m4.compose(pos, q, sc));
  });
  trunkIM.castShadow = shadows; coneIM.castShadow = shadows; group.add(trunkIM, coneIM);
  // ---- lighting: overcast ----
  // dark storm: dim cool sky fill, weak diffuse key (soft shadows), occasional lightning; warm lanterns down in the trench
  const hemi = new THREE.HemisphereLight('#7f8a94', '#2a2219', 0.78); group.add(hemi);
  const sun = new THREE.DirectionalLight('#b4bec8', 0.72); sun.position.set(-30, 60, 25);
  const lanterns = [];
  for (let k = 0; k < 6 && floorCells.length; k++) {
    const [x, z] = floorCells[Math.floor(rnd() * floorCells.length)];
    const L = new THREE.PointLight('#ffb35a', 2.2, 9, 1.8); L.position.set(x, 1.45, z); group.add(L); lanterns.push(L);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8), new THREE.MeshBasicMaterial({ color: '#ffd08a' })); glass.position.copy(L.position); group.add(glass);
  }
  if (shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; const s = half + 6; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; }
  group.add(sun, sun.target);
  // ---- rain ----
  const N = shadows ? 3500 : 1200, rp = new Float32Array(N * 6), rv = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = (rnd() - 0.5) * 50, y = rnd() * 25, z = (rnd() - 0.5) * 50; rp.set([x, y, z, x + 0.05, y - 0.55, z], i * 6); rv[i] = 22 + rnd() * 8; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#b9c4cc', transparent: true, opacity: 0.42 })); rain.frustumCulled = false; group.add(rain);
  // splashes: tiny expanding rings where drops hit the ground/parapet tops (ground height from the map grid)
  const groundAt = (x, z) => { const i = Math.floor((x + half) / cell), j = Math.floor((z + half) / cell); return i < 0 || j < 0 || i >= n || j >= n ? H : isOpen(i, j) ? 0.02 : H + 0.02; };
  const SPL = shadows ? 260 : 120, splGeo = new THREE.RingGeometry(0.03, 0.06, 10).rotateX(-Math.PI / 2);
  const splM = new THREE.MeshBasicMaterial({ color: '#d5dde3', transparent: true, opacity: 0.5, depthWrite: false });
  const spl = new THREE.InstancedMesh(splGeo, splM, SPL); spl.frustumCulled = false; group.add(spl);
  const sp = Array.from({ length: SPL }, () => ({ x: 0, y: -99, z: 0, t: 1 })); let spI = 0, tm = 0, flash = 0, nextBolt = 8 + rnd() * 10;
  const m4s = new THREE.Matrix4(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), q0 = new THREE.Quaternion();
  const update = (dt, cam) => {
    tm += dt; rain.position.set(cam.x, 0, cam.z);
    for (let i = 0; i < N; i++) { const o = i * 6; let y = rp[o + 1] - rv[i] * dt; if (y < 0) y += 25; rp[o + 1] = y; rp[o + 4] = y - 0.55; }
    rg.attributes.position.needsUpdate = true;
    const spawn = Math.min(SPL, Math.round(dt * SPL * 3.5));
    for (let k = 0; k < spawn; k++) { const s_ = sp[spI = (spI + 1) % SPL]; s_.x = cam.x + (Math.random() - 0.5) * 30; s_.z = cam.z + (Math.random() - 0.5) * 30; s_.y = groundAt(s_.x, s_.z); s_.t = 0; }
    for (let k = 0; k < SPL; k++) { const s_ = sp[k]; s_.t += dt; const a = Math.min(1, s_.t / 0.28); s3.setScalar(a < 1 ? 0.4 + a * 2.2 : 0.0001); m4s.compose(v3.set(s_.x, s_.y, s_.z), q0, s3); spl.setMatrixAt(k, m4s); }
    spl.instanceMatrix.needsUpdate = true;
    // puddles grow as the storm goes on (up to +70% over ~4 minutes)
    const g = 1 + Math.min(0.7, tm / 340); for (const p of puddles) p.scale.set(p.userData.s0.x * g, p.userData.s0.y * g, 1);
    // lightning: brief double flash of the sky light every 10-25 s
    nextBolt -= dt; if (nextBolt <= 0) { nextBolt = 10 + Math.random() * 15; flash = 0.35; }
    if (flash > 0) { flash -= dt; const f = flash > 0.22 || (flash < 0.15 && flash > 0.08) ? 1 : 0; hemi.intensity = 0.78 + f * 1.6; } else hemi.intensity = 0.78;
    for (const L of lanterns) L.intensity = 2.0 + Math.sin(tm * 9 + L.position.x) * 0.15 + (Math.random() < 0.02 ? -0.6 : 0);
  };
  console.info('[trenches] bags', bags.length, 'posts', posts.length, 'trees', trees.length, 'ducks', floorCells.length);
  return { group, map, sky: new THREE.Color('#3f474e'), fog: new THREE.Fog('#4d555c', 10, 80), update, rain };
}
