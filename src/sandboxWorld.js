// Visuals for the walkable SANDBOX map (shared/maps.js buildSandboxMap): a concrete industrial test yard with a
// pit cut into the ground for the shredder, hazard paint, walls, crates, containers, barrels, lamps, a viewing deck.
// Collision comes from map.boxes; this only renders. The machines themselves are built by src/sandbox.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SB } from '../shared/maps.js';

const R = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function tex(w, h, draw, rx = 1, ry = rx) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(rx, ry); return t;
}
function speckle(g, w, h, cols, n, r0, r1, a, rnd) { for (let i = 0; i < n; i++) { g.globalAlpha = a * rnd(); g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.beginPath(); g.arc(rnd() * w, rnd() * h, r0 + rnd() * (r1 - r0), 0, 7); g.fill(); } g.globalAlpha = 1; }
export function hazardTexture(rep = 4) {
  return tex(128, 32, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); } }, rep, 1);
}
/** Box geometry with world-scaled UVs. */
function box(w, h, d, x, y, z, s = 2) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); }
  g.translate(x, y, z); return g;
}

export function buildSandboxWorld(map, { shadows = true } = {}) {
  const group = new THREE.Group(); group.name = 'world:sandbox_map';
  const rnd = R(777);
  const concrete = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#8b8f93'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, ['#7a7e82', '#9a9ea2', '#6f7377', '#a6a8aa'], 2600, 1, 5, 0.5, rnd);
    speckle(g, w, h, ['#5e6266', '#74706a'], 60, 10, 40, 0.15, rnd);          // stains
    g.strokeStyle = 'rgba(40,42,45,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);   // slab joints
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(50,52,55,0.35)'; g.lineWidth = 1; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  }, 16, 16);
  const wallTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#878d93', '#aab0b5'], 900, 1, 4, 0.5, rnd); g.fillStyle = 'rgba(60,64,70,0.6)'; for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 3); for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 3, h); });
  const crateTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#8a6a40'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 21) { g.fillStyle = `rgba(40,25,10,${0.3 + rnd() * 0.3})`; g.fillRect(0, y, w, 2); } g.strokeStyle = '#4a3418'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.beginPath(); g.moveTo(8, 8); g.lineTo(w - 8, h - 8); g.stroke(); });
  const corrugated = (col) => tex(128, 64, (g, w, h) => { for (let x = 0; x < w; x += 8) { const gr = g.createLinearGradient(x, 0, x + 8, 0); gr.addColorStop(0, col); gr.addColorStop(0.5, '#ffffff22'); gr.addColorStop(1, col); g.fillStyle = col; g.fillRect(x, 0, 8, h); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 6, 0, 2, h); } speckle(g, w, h, ['#5a3a20'], 60, 1, 4, 0.4, rnd); }, 2, 1);
  const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const mats = {
    wall: M({ map: wallTex }), rail: M({ map: hazardTexture(2), roughness: 0.6, metalness: 0.3 }), motor: M({ color: '#3f6f9e', roughness: 0.5, metalness: 0.5 }),
    steel: M({ color: '#7d8794', roughness: 0.45, metalness: 0.6 }), platform: M({ color: '#3b3f45', roughness: 0.6, metalness: 0.5 }), pillar: M({ color: '#4a4f57', roughness: 0.5, metalness: 0.6 }),
    deck: M({ color: '#5b6068', roughness: 0.6, metalness: 0.5 }), crate: M({ map: crateTex }), container: M({ map: corrugated('#9e3b2a'), roughness: 0.7, metalness: 0.3 }), container2: M({ map: corrugated('#2f6d8e'), roughness: 0.7, metalness: 0.3 }),
    glass: M({ color: '#cfeeff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }),
    barrier: M({ color: '#b8b6b0' }), booth: M({ color: '#d9d4c8' }), barrel: M({ color: '#2f5f3a', roughness: 0.5, metalness: 0.4 }),
  };
  // ground with a square hole for the shredder pit
  const S = map.size / 2 + 20, [px, pz] = SB.shred, ph = SB.pit.half, X1 = (map.bounds?.maxX ?? map.size / 2) + 20;
  const shape = new THREE.Shape([new THREE.Vector2(-S, -S), new THREE.Vector2(X1, -S), new THREE.Vector2(X1, S), new THREE.Vector2(-S, S)]);
  shape.holes.push(new THREE.Path([new THREE.Vector2(px - ph, -pz - ph), new THREE.Vector2(px - ph, -pz + ph), new THREE.Vector2(px + ph, -pz + ph), new THREE.Vector2(px + ph, -pz - ph)]));
  const gg = new THREE.ShapeGeometry(shape); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  concrete.repeat.set(1, 1);
  const ground = new THREE.Mesh(gg, M({ map: concrete, roughness: 0.92 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);
  // painted walkways + hazard borders around the machines (flat decals just above the floor)
  const paint = (w, d, x, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); m.receiveShadow = true; group.add(m); };
  const yellow = M({ color: '#d9b02a', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 });
  for (const [x, z, r] of [[...SB.crush, 2.2], [...SB.tent, 3.6]]) { const hz = M({ map: hazardTexture(6), polygonOffset: true, polygonOffsetFactor: -1 }); for (const [w, d, dx, dz] of [[2 * r, 0.3, 0, -r], [2 * r, 0.3, 0, r], [0.3, 2 * r, -r, 0], [0.3, 2 * r, r, 0]]) paint(w, d, x + dx, z + dz, hz); }
  for (const z of [12, 4, -4, -10]) paint(0.25, 3, 0, z, yellow);   // center line toward the rig
  // solid boxes from the map, grouped by material and merged
  const byMat = new Map();
  for (const [x, y, z, w, h, d, kind] of map.boxes) {
    if (kind === 'rail' || kind === 'pillar' || kind === 'platform' || kind === 'steel' || kind === 'motor' || kind === 'stabbase' || kind === 'conveyor' || kind === 'cage' || kind === 'belt') continue;   // machines build their own detailed meshes
    if (kind === 'barrel') { const b = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 16), mats.barrel); b.position.set(x, y, z); b.castShadow = shadows; b.receiveShadow = true; group.add(b); const ring = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.03, 6, 20), mats.steel); ring.rotation.x = Math.PI / 2; ring.position.set(x, y + h * 0.25, z); group.add(ring); continue; }
    (byMat.get(kind) || byMat.set(kind, []).get(kind)).push(box(w, h, d, x, y, z, kind === 'crate' ? w : 2.5));
  }
  for (const [kind, geos] of byMat) { const m = new THREE.Mesh(mergeGeometries(geos), mats[kind] || mats.wall); m.castShadow = shadows && kind !== 'glass'; m.receiveShadow = kind !== 'glass'; if (kind === 'glass') m.renderOrder = 2; group.add(m); }
  // booth window + door, deck railings
  const glass = M({ color: '#9fc6e0', roughness: 0.1, metalness: 0.6, emissive: '#1a2a35' });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1), glass); win.position.set(24, 2, -19.99); group.add(win);
  for (const x of [-12, -8]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), mats.steel); post.position.set(x, 2.3, -16.1); group.add(post); }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4, 6), mats.steel); top.rotation.z = Math.PI / 2; top.position.set(-10, 2.8, -20); group.add(top);
  // lamp posts
  const lampMat = M({ color: '#fff6d8', emissive: '#ffe9b0', emissiveIntensity: 1.5 });
  for (const [x, z] of [[-28, -28], [28, -28], [-28, 28], [28, 28], [0, -28], [60, -28], [92, -28], [60, 28], [92, 28]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 8), mats.steel); pole.position.set(x, 3.5, z); pole.castShadow = shadows; group.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.4), lampMat); head.position.set(x, 7, z); group.add(head);
  }
  // signs
  const sign = (text, x, y, z, ry = 0) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#1b1b1b'; g.fillRect(8, 8, 496, 112); g.fillStyle = '#f2c230'; g.font = '900 60px Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 86);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), M({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m);
  };
  sign('⚠ DANGER ZONE', 0, 4.5, -31.4);
  sign('TEST YARD 7', 0, 4.5, 31.4, Math.PI);
  sign('MEGA MACHINE ▶', 31.9, 5.2, 0, -Math.PI / 2); sign('◀ SANDBOX', 33.1, 5.2, 0, Math.PI / 2);
  // lighting: warm sun + sky fill
  const hemi = new THREE.HemisphereLight('#dfe8f2', '#6d6a64', 1.0); group.add(hemi);
  const sun = new THREE.DirectionalLight(map.light, 1.7); sun.position.set(12, 40, 22); sun.target.position.set(32, 0, 0);
  if (shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 180 }); sun.shadow.bias = -0.0005; }
  group.add(sun, sun.target);
  return { group, map, sky: new THREE.Color(map.sky), fog: new THREE.Fog(map.fog, 50, 140) };
}
