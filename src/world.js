// Builds a map's Three.js scene graph and gold coin meshes.
import * as THREE from 'three';
import { buildTrenchWorld } from './trenches.js';
import { buildSandboxWorld } from './sandboxWorld.js';
import { buildBunkerWorld } from './bunker.js';
import { MAPS } from '../shared/maps.js';

function gridTexture(base) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildWorld(mapId, { shadows = true } = {}) {
  if (MAPS[mapId]?.custom === 'trenches') return buildTrenchWorld(MAPS[mapId], { shadows });
  if (MAPS[mapId]?.custom === 'bunker') return buildBunkerWorld(MAPS[mapId], { shadows });
  if (MAPS[mapId]?.custom === 'sandboxmap') return buildSandboxWorld(MAPS[mapId], { shadows });
  const map = MAPS[mapId], group = new THREE.Group(); group.name = 'world:' + mapId;
  const tex = gridTexture(map.ground); tex.repeat.set(map.size / 4, map.size / 4);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(map.size + 40, map.size + 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);
  const geo = new THREE.BoxGeometry(1, 1, 1), mats = new Map();
  for (const [x, y, z, w, h, d, color] of map.boxes) {
    if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
    const m = new THREE.Mesh(geo, mats.get(color)); m.position.set(x, y, z); m.scale.set(w, h, d);
    m.castShadow = shadows; m.receiveShadow = true; group.add(m);
    // subtle dark edge outline for a toy look
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
    e.position.copy(m.position); e.scale.copy(m.scale); group.add(e);
  }
  const hemi = new THREE.HemisphereLight(map.sky, map.ground, 0.9); group.add(hemi);
  const sun = new THREE.DirectionalLight(map.light, 1.6); sun.position.set(25, 45, 18);
  if (shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const s = map.size / 2 + 4; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 120 });
    sun.shadow.bias = -0.0005;
  }
  group.add(sun, sun.target);
  return { group, map, sky: new THREE.Color(map.sky), fog: new THREE.Fog(map.fog, 45, 130) };
}

// ---------- gold coins ----------
let coinParts = null;
function starShape(r1, r2, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? r2 : r1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  return s;
}
export function buildCoin(scale = 1) {
  if (!coinParts) {
    const gold = new THREE.MeshStandardMaterial({ color: '#ffc81a', metalness: 0.95, roughness: 0.22, emissive: '#5a3a00', emissiveIntensity: 0.35 });
    const goldDark = new THREE.MeshStandardMaterial({ color: '#d99a00', metalness: 0.95, roughness: 0.3, emissive: '#3a2400', emissiveIntensity: 0.3 });
    coinParts = {
      gold, goldDark,
      disc: new THREE.CylinderGeometry(0.42, 0.42, 0.09, 32),
      rim: new THREE.TorusGeometry(0.42, 0.035, 8, 32),
      star: new THREE.ExtrudeGeometry(starShape(0.24, 0.1), { depth: 0.03, bevelEnabled: false }),
    };
  }
  const g = new THREE.Group(), P = coinParts;
  const disc = new THREE.Mesh(P.disc, P.goldDark); disc.rotation.x = Math.PI / 2; g.add(disc);
  for (const sgn of [1, -1]) {
    const rim = new THREE.Mesh(P.rim, P.gold); rim.position.z = 0.045 * sgn; g.add(rim);
    const st = new THREE.Mesh(P.star, P.gold); st.position.z = sgn > 0 ? 0.04 : -0.04; if (sgn < 0) st.rotation.y = Math.PI; g.add(st);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(scale);
  return g;
}
