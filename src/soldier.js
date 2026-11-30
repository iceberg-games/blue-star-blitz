// Realistic-proportioned soldier (procedural Three.js), matching tactical-concept.jpg (left): multicam olive uniform,
// plate carrier with pouches, helmet with goggles + ear pro, neck gaiter, gloves, tan boots, blue star shoulder patch,
// frag grenades on the left hip, pistol holster on the right thigh. Hands are free; any gun attaches via setGun().
// Same public interface as Avatar (root, bones, meshes, mats, allMats, handR, gun, setGun, setLook, pose, updateCharm,
// swapHead, dispose) so fx/sandbox/main keep working.  Units: the inner body is built in meters and scaled to the
// game's 2.62-unit player height; root stays at scale 1 (fx crush scales root).
import * as THREE from 'three';
import { buildCharm } from './cosmeticsModels.js';
import { DEFAULT_TORSO } from '../shared/cosmetics.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const S = 2.62 / 1.8;           // meters -> game units
const TEAM = {
  0: { camo: ['#57573b', '#6e6646', '#3f412b', '#857b58', '#4a3c2a'], gear: '#4f5135', gear2: '#3d3f2a', helmet: '#5c5a3e', boot: '#76603f', glove: '#5f5440', patch: 'star' },
  1: { camo: ['#2a2b2d', '#3b3c3f', '#1c1d1f', '#4a4a4c', '#26282a'], gear: '#232426', gear2: '#1a1b1c', helmet: '#2b2c2e', boot: '#1e1e1e', glove: '#151515', patch: 'evil' },
};
const texCache = new Map();
function camoTexture(team) {
  const key = 'camo' + team; if (texCache.has(key)) return texCache.get(key);
  const pal = TEAM[team].camo, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = pal[0]; g.fillRect(0, 0, 256, 256);
  let s = 7 + team * 13; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let layer = 1; layer < pal.length; layer++) for (let i = 0; i < 26; i++) {
    g.fillStyle = pal[layer]; g.beginPath(); const x = r() * 256, y = r() * 256, n = 7;
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, rad = (6 + r() * 16) * (layer === pal.length - 1 ? 0.6 : 1); const px = x + Math.cos(a) * rad * 1.4, py = y + Math.sin(a) * rad; k ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.fill();
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 1.5, 1.5); }   // fabric speckle
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, 1.5); t.anisotropy = 4;
  texCache.set(key, t); return t;
}
function patchTexture(kind) {
  if (texCache.has(kind)) return texCache.get(kind);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = kind === 'star' ? '#1d4fa8' : '#8f1010'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.strokeStyle = kind === 'star' ? '#c9d6ee' : '#2a0505'; g.lineWidth = 6; g.stroke();
  g.fillStyle = kind === 'star' ? '#ffffff' : '#111';
  if (kind === 'star') { g.beginPath(); for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 18 : 44; const x = 64 + Math.cos(a) * rr, y = 64 + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.fill(); }
  else { g.beginPath(); g.moveTo(28, 40); g.lineTo(64, 100); g.lineTo(100, 40); g.lineTo(84, 40); g.lineTo(64, 74); g.lineTo(44, 40); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(kind, t); return t;
}
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
// Tapered limb: capsule wider at the top (muscle) and narrower at the bottom (joint), slightly flattened front-back.
const limb = (r, len, top = 1.15, bot = 0.8, flat = 0.9) => {
  const g = new THREE.CapsuleGeometry(r, len, 6, 16), p = g.attributes.position, h = len / 2 + r;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (y + h) / (2 * h), sc = bot + (top - bot) * k; const bulge = 1 + 0.06 * Math.sin(k * Math.PI); p.setX(i, p.getX(i) * sc * bulge); p.setZ(i, p.getZ(i) * sc * bulge * flat); }
  g.computeVertexNormals(); return g;
};
// avatar items -> uniform patterns (item ids kept so purchases carry over)
const SHIRT_PATTERN = { shirt_plain: 'solid', shirt_stripe: 'tiger', shirt_star: 'multicam', shirt_hoodie: 'solid', shirt_camo: 'woodland', shirt_suit: 'digital' };
const PANTS_PATTERN = { pants_plain: 'match', pants_jeans: 'denim', pants_camo: 'woodland', pants_shorts: 'match' };
const shade = (hex, k) => { const c = new THREE.Color(hex); if (k > 1) c.lerp(new THREE.Color('#ffffff'), k - 1); else c.multiplyScalar(k); return '#' + c.getHexString(); };
/** Uniform fabric texture: pattern over a palette derived from the chosen color (team default when no color). */
function uniformTexture(pattern, color, team) {
  const key = `u:${pattern}:${color}:${team}`; if (texCache.has(key)) return texCache.get(key);
  const pal = color ? [color, shade(color, 0.72), shade(color, 1.25), shade(color, 0.85), shade(color, 0.5)] : TEAM[team].camo;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  let sd = 11; const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = pattern === 'denim' ? '#3b5b8a' : pal[0]; g.fillRect(0, 0, 256, 256);
  if (pattern === 'multicam' || pattern === 'woodland') {
    const big = pattern === 'woodland' ? 1.8 : 1;
    for (let layer = 1; layer < pal.length; layer++) for (let i = 0; i < (pattern === 'woodland' ? 14 : 26); i++) { g.fillStyle = pal[layer]; g.beginPath(); const x = r() * 256, y = r() * 256, n = 7; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, rad = (6 + r() * 16) * big * (layer === pal.length - 1 ? 0.6 : 1); const px = x + Math.cos(a) * rad * 1.4, py = y + Math.sin(a) * rad; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.fill(); }
  } else if (pattern === 'tiger') {
    for (let i = 0; i < 22; i++) { g.fillStyle = pal[1 + (i % 3 === 0 ? 3 : 0)]; const y = r() * 256, x = r() * 256, w = 40 + r() * 70; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y - 6, x + w * 0.7, y + 8, x + w, y); g.bezierCurveTo(x + w * 0.7, y + 5, x + w * 0.3, y + 10, x, y); g.fill(); }
  } else if (pattern === 'digital') {
    for (let i = 0; i < 900; i++) { g.fillStyle = pal[1 + Math.floor(r() * 4)]; g.fillRect(Math.floor(r() * 64) * 4, Math.floor(r() * 64) * 4, 4 * (1 + Math.floor(r() * 2)), 4); }
  } else if (pattern === 'denim') {
    for (let y = 0; y < 256; y += 2) { g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.05})`; g.fillRect(0, y, 256, 1); }
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 1.5, 1.5); }   // fabric speckle
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, 1.5); t.anisotropy = 4;
  texCache.set(key, t); return t;
}
function shemagh() {
  if (texCache.has('shemagh')) return texCache.get('shemagh');
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#4a4636';
  for (let i = 0; i < 64; i += 8) { g.fillRect(i, 0, 2, 64); g.fillRect(0, i, 64, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); texCache.set('shemagh', t); return t;
}

export class Soldier {
  constructor(look = {}) {
    this.isSoldier = true;
    const team = look.team === 1 ? 1 : 0; this.team = team; const T = TEAM[team];
    this.root = new THREE.Group(); this.root.name = 'soldier';
    this.body = new THREE.Group(); this.body.scale.setScalar(S); this.root.add(this.body);
    const camo = camoTexture(team);
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
    this.mats = {
      uniform: M({ map: camo }), pants: M({ map: camo }), gear: M({ color: T.gear, roughness: 0.9 }), gear2: M({ color: T.gear2, roughness: 0.9 }),
      helmet: M({ color: T.helmet, roughness: 0.75 }), boot: M({ color: T.boot, roughness: 0.8 }), glove: M({ color: T.glove, roughness: 0.8 }),
      skin: M({ color: '#c99a78', roughness: 0.6 }), lens: M({ color: '#3a2a12', roughness: 0.08, metalness: 0.7 }), metal: M({ color: '#3c3e38', roughness: 0.45, metalness: 0.6 }),
      patch: M({ map: patchTexture(T.patch), roughness: 0.8 }),
    };
    this.mats.torso = this.mats.uniform; this.mats.legs = this.mats.pants;   // fx/shred compat
    this.allMats = Object.values(this.mats);
    this.bones = {}; this.meshes = {};
    const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const bone = (name, parent, x, y, z) => { const b = new THREE.Group(); b.name = name; b.position.set(x, y, z); parent.add(b); this.bones[name] = b; return b; };
    const hips = bone('hips', this.body, 0, 0.95, 0);
    // ---- legs (hip -> knee -> foot) ----
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      const leg = bone('leg' + n, hips, s * 0.1, 0, 0);
      this.meshes['leg' + n] = mesh(limb(0.078, 0.3, 1.2, 0.82), this.mats.pants, leg, 0, -0.22, 0);
      mesh(new THREE.BoxGeometry(0.11, 0.1, 0.06), this.mats.gear2, leg, 0, -0.43, 0.06);          // knee pad
      const shin = bone('shin' + n, leg, 0, -0.45, 0);
      this.meshes['shin' + n] = mesh(limb(0.062, 0.3, 1.18, 0.78), this.mats.pants, shin, 0, -0.2, 0);
      mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.13, 12), this.mats.boot, shin, 0, -0.37, 0);    // boot shaft
      const foot = mesh(new THREE.BoxGeometry(0.11, 0.08, 0.27), this.mats.boot, shin, 0, -0.44, 0.05);
      mesh(new THREE.BoxGeometry(0.115, 0.025, 0.28), this.mats.gear2, shin, 0, -0.475, 0.05);        // sole
      this.bones['foot' + n] = foot;
    }
    // pistol holster (right thigh) + grenade pouch (left hip)
    mesh(new THREE.BoxGeometry(0.05, 0.2, 0.1), this.mats.gear2, this.bones.legR, 0.085, -0.15, 0.0);
    mesh(new THREE.BoxGeometry(0.035, 0.08, 0.06), this.mats.metal, this.bones.legR, 0.09, -0.04, 0.0);
    // ---- torso ----
    const torso = bone('torso', hips, 0, 0, 0);
    this.meshes.abdomen = mesh(new THREE.CylinderGeometry(0.15, 0.135, 0.26, 18), this.mats.uniform, torso, 0, 0.12, 0); this.meshes.abdomen.scale.z = 0.68;
    this.meshes.torso = mesh(cap(0.13, 0.12), this.mats.uniform, torso, 0, 0.36, 0); this.meshes.torso.scale.set(1.45, 1.2, 0.9);
    const belt = mesh(new THREE.CylinderGeometry(0.175, 0.17, 0.06, 16), this.mats.gear2, torso, 0, 0.02, 0); belt.scale.z = 0.66;
    // plate carrier + pouches
    mesh(new THREE.BoxGeometry(0.36, 0.33, 0.07), this.mats.gear, torso, 0, 0.36, 0.1);
    mesh(new THREE.BoxGeometry(0.36, 0.33, 0.06), this.mats.gear, torso, 0, 0.36, -0.1);
    for (const x of [-0.11, 0, 0.11]) { mesh(new THREE.BoxGeometry(0.095, 0.13, 0.05), this.mats.gear2, torso, x, 0.27, 0.155); mesh(new THREE.BoxGeometry(0.095, 0.02, 0.055), this.mats.gear, torso, x, 0.34, 0.158); }
    mesh(new THREE.BoxGeometry(0.2, 0.07, 0.03), this.mats.gear2, torso, -0.05, 0.45, 0.145);          // admin pouch
    for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.07, 0.04, 0.24), this.mats.gear, torso, s * 0.13, 0.535, 0); mesh(new THREE.BoxGeometry(0.03, 0.22, 0.2), this.mats.gear, torso, s * 0.185, 0.33, 0); }
    mesh(new THREE.BoxGeometry(0.26, 0.24, 0.1), this.mats.gear2, torso, 0, 0.33, -0.17);               // small back pack
    // grenades on the left hip: pouch + 2 frags with spoon/pin
    this.grenades = [];
    for (let i = 0; i < 2; i++) {
      const gz = 0.04 - i * 0.075;
      mesh(new THREE.BoxGeometry(0.05, 0.07, 0.065), this.mats.gear2, torso, -0.195, -0.01, gz);
      const g = new THREE.Group(); g.position.set(-0.2, 0.055, gz); torso.add(g);
      mesh(new THREE.SphereGeometry(0.03, 12, 10), this.mats.gear2, g).scale.y = 1.15;
      mesh(new THREE.BoxGeometry(0.012, 0.05, 0.012), this.mats.metal, g, 0.022, 0.015, 0);
      mesh(new THREE.TorusGeometry(0.011, 0.003, 6, 12), this.mats.metal, g, -0.012, 0.035, 0);
      this.grenades.push(g);
    }
    // ---- neck + head ----
    const neck = bone('head', torso, 0, 0.54, 0);
    mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.09, 12), this.mats.gear2, neck, 0, 0.03, 0);           // neck gaiter
    const headG = new THREE.Group(); headG.position.y = 0.15; neck.add(headG); this.headGroup = headG;
    this.meshes.head = mesh(new THREE.SphereGeometry(0.1, 20, 16), this.mats.skin, headG); this.meshes.head.scale.set(0.92, 1.12, 1.02);
    const gaiter = mesh(new THREE.CylinderGeometry(0.096, 0.085, 0.1, 16, 1, true), this.mats.gear2, headG, 0, -0.055, 0.005);
    gaiter.material = this.mats.gear2; gaiter.material.side = THREE.DoubleSide;
    mesh(new THREE.SphereGeometry(0.093, 16, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), this.mats.gear2, headG, 0, 0.0, 0.004).scale.set(1, 1.1, 1.08);
    // helmet (high-cut), goggles on the front, ear pro on the sides, NVG mount
    const helmet = new THREE.Group(); headG.add(helmet); this.helmet = helmet;
    mesh(new THREE.SphereGeometry(0.128, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mats.helmet, helmet, 0, 0.012, -0.005).scale.set(1, 0.95, 1.08);
    mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), this.mats.metal, helmet, 0, 0.065, 0.125);
    for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 14), this.mats.gear2, helmet, s * 0.105, -0.015, -0.005).rotation.z = Math.PI / 2; mesh(new THREE.BoxGeometry(0.02, 0.06, 0.05), this.mats.gear, helmet, s * 0.11, 0.06, 0); }
    const gog = new THREE.Group(); gog.position.set(0, 0.015, 0.085); headG.add(gog); this.goggles = gog;
    mesh(new THREE.BoxGeometry(0.17, 0.055, 0.035), this.mats.gear2, gog);
    for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.036, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.lens, gog, s * 0.041, 0, 0.014); l.rotation.x = Math.PI / 2; l.scale.set(1.1, 0.35, 0.7); }
    mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 24), this.mats.gear2, headG, 0, 0.015, 0).rotation.x = Math.PI / 2;   // goggle strap
    // ---- arms (shoulder -> elbow -> hand) ----
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      const arm = bone('arm' + n, torso, s * 0.215, 0.49, 0); arm.rotation.order = 'YXZ';
      this.meshes['arm' + n] = mesh(limb(0.055, 0.2, 1.18, 0.85), this.mats.uniform, arm, 0, -0.14, 0);
      const p = mesh(new THREE.CircleGeometry(0.038, 20), this.mats.patch, arm, s * 0.057, -0.08, 0); p.rotation.y = s * Math.PI / 2;
      const fore = bone('fore' + n, arm, 0, -0.29, 0);
      this.meshes['fore' + n] = mesh(limb(0.046, 0.19, 1.15, 0.8), this.mats.uniform, fore, 0, -0.12, 0);
      mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.04, 10), this.mats.glove, fore, 0, -0.235, 0);   // glove cuff
      mesh(new THREE.BoxGeometry(0.075, 0.1, 0.045), this.mats.glove, fore, 0, -0.3, 0.005);           // hand
      const hand = new THREE.Group(); hand.position.set(0, -0.3, 0); fore.add(hand); this['hand' + n] = hand;
    }
    this.walk = 0; this.gun = null; this.recoil = 0; this.cos = {}; this.look = look; this.charm = null;
    this.gunMount = new THREE.Group(); torso.add(this.gunMount);
    this._mergeStatic();
    this.cosHead = new THREE.Group(); headG.add(this.cosHead); this.cosTorso = new THREE.Group(); torso.add(this.cosTorso);
    this._applyLook();
    this.carry = 1; this.disabled = {};   // carry = weapons carried (gait weight), disabled.armL etc.
    this._v = { t: new THREE.Vector3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), u: new THREE.Vector3(), e: new THREE.Vector3(), f: new THREE.Vector3(), n: new THREE.Vector3(), down: new THREE.Vector3(0, -1, 0) };
    this.pose(0, {});
  }
  /** Performance: merge each node's decorative leaf meshes (pouches, straps, buckles...) per material into one mesh,
   *  cutting ~118 draw calls per soldier to ~35. Keeps named parts (this.meshes), the head group, grenades, charm. */
  _mergeStatic() {
    const keep = new Set(Object.values(this.meshes));
    const skip = new Set([this.headGroup, this.gunMount, this.charmHolder].filter(Boolean));
    const nodes = []; this.body.traverse(o => nodes.push(o));
    for (const node of nodes) {
      if (skip.has(node)) continue;
      let up = node, inSkip = false; while (up) { if (skip.has(up)) { inSkip = true; break; } up = up.parent; } if (inSkip) continue;
      const byMat = new Map();
      for (const c of node.children) if (c.isMesh && !keep.has(c) && !c.children.length && c.visible && !Array.isArray(c.material)) (byMat.get(c.material) || byMat.set(c.material, []).get(c.material)).push(c);
      for (const [mat, list] of byMat) {
        if (list.length < 2) continue;
        const geos = list.map(m => { m.updateMatrix(); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g = g.applyMatrix4(m.matrix); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.clearGroups(); return g; });
        const merged = mergeGeometries(geos, false); if (!merged) continue;
        for (const m of list) node.remove(m);
        const mm = new THREE.Mesh(merged, mat); mm.castShadow = true; mm.receiveShadow = true; mm.name = 'merged'; node.add(mm);
      }
    }
  }
  setLook(look) { this.look = { ...this.look, ...look }; this._applyLook(); this._applyCharm(); }
  /** Avatar items on the soldier: uniform pattern + colors (shirt/pants), skin, headgear (hats), accessories. */
  _applyLook() {
    const L = this.look || {}, T = TEAM[this.team];
    if (L.shirt) {
      const top = SHIRT_PATTERN[L.shirt] || 'multicam', bottom = PANTS_PATTERN[L.pants] || 'match';
      const col = (c) => (!c || c === DEFAULT_TORSO ? null : c);
      this.mats.uniform.map = uniformTexture(top, col(L.torso), this.team); this.mats.uniform.needsUpdate = true;
      this.mats.pants.map = uniformTexture(bottom === 'match' ? top : bottom, col(L.legs || L.torso), this.team); this.mats.pants.needsUpdate = true;
      if (L.skin) this.mats.skin.color.set(L.skin);
    }
    const shorts = L.pants === 'pants_shorts';
    for (const n of ['L', 'R']) { const sh = this.meshes['shin' + n]; if (sh) sh.material = shorts ? this.mats.skin : this.mats.pants; }
    // headgear + accessories (rebuilt)
    for (const g of [this.cosHead, this.cosTorso]) for (const c of [...g.children]) g.remove(c);
    const hat = L.hat && L.hat !== 'none' ? L.hat : null, acc = L.acc && L.acc !== 'none' ? L.acc : null;
    const keepHelmet = !hat || hat === 'hat_party' || hat === 'hat_crown' || hat === 'hat_headset';
    this.helmet.visible = keepHelmet && !this.helmet.userData.knocked; this.goggles.visible = acc !== 'acc_shades' && acc !== 'acc_visor';
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o });
    const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const H = this.cosHead, tex = this.mats.uniform.map;
    if (hat === 'hat_cap') { const c = M({ map: tex }); add(H, new THREE.CylinderGeometry(0.1, 0.108, 0.07, 16), c, 0, 0.085, -0.005); add(H, new THREE.BoxGeometry(0.17, 0.012, 0.08), c, 0, 0.055, 0.1).rotation.x = 0.15; }
    else if (hat === 'hat_beanie') { const w = M({ color: L.torso && L.torso !== '#5b5a3c' ? L.torso : '#2b2b2b', roughness: 0.95 }); add(H, new THREE.SphereGeometry(0.108, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), w, 0, 0.035, -0.004).scale.set(1, 1.05, 1.08); add(H, new THREE.TorusGeometry(0.1, 0.018, 8, 20), w, 0, 0.045, -0.004).rotation.x = Math.PI / 2; }
    else if (hat === 'hat_party') { const c = add(H, new THREE.ConeGeometry(0.06, 0.18, 14), M({ color: '#e8579b' }), 0, 0.22, 0); add(H, new THREE.SphereGeometry(0.02, 8, 6), M({ color: '#ffd23f' }), 0, 0.32, 0); c.rotation.z = 0.1; }
    else if (hat === 'hat_tophat') { const b = M({ color: '#151515', roughness: 0.5 }); add(H, new THREE.CylinderGeometry(0.155, 0.155, 0.012, 20), b, 0, 0.075, 0); add(H, new THREE.CylinderGeometry(0.085, 0.09, 0.17, 18), b, 0, 0.165, 0); add(H, new THREE.CylinderGeometry(0.091, 0.091, 0.025, 18), M({ color: '#7a1010' }), 0, 0.095, 0); }
    else if (hat === 'hat_headset') { const b = M({ color: '#1d1f22', roughness: 0.4, metalness: 0.3 }); for (const sx of [-1, 1]) add(H, new THREE.CylinderGeometry(0.052, 0.052, 0.045, 16), b, sx * 0.118, -0.01, 0).rotation.z = Math.PI / 2; add(H, new THREE.TorusGeometry(0.125, 0.012, 6, 20, Math.PI), b, 0, 0.0, 0); const boom = add(H, new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), b, -0.1, -0.06, 0.07); boom.rotation.set(Math.PI / 2, 0, 0.9); add(H, new THREE.SphereGeometry(0.014, 8, 6), M({ color: '#3a3a3a' }), -0.055, -0.07, 0.115); }
    else if (hat === 'hat_crown') { const gd = M({ color: '#f2c230', metalness: 0.9, roughness: 0.25 }); add(H, new THREE.CylinderGeometry(0.08, 0.085, 0.05, 10, 1, true), gd, 0, 0.16, 0).material.side = THREE.DoubleSide; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(H, new THREE.ConeGeometry(0.018, 0.05, 6), gd, Math.cos(a) * 0.075, 0.205, Math.sin(a) * 0.075); } add(H, new THREE.SphereGeometry(0.016, 8, 6), M({ color: '#d9534f', metalness: 0.5, roughness: 0.2 }), 0, 0.16, 0.085); }
    if (acc === 'acc_shades') { const b = M({ color: '#0d0d0d', roughness: 0.1, metalness: 0.8 }); for (const sx of [-1, 1]) add(H, new THREE.BoxGeometry(0.06, 0.03, 0.01), b, sx * 0.037, 0.02, 0.097); add(H, new THREE.BoxGeometry(0.17, 0.008, 0.008), b, 0, 0.032, 0.098); }
    else if (acc === 'acc_visor') { const v = M({ color: '#9fd0ff', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide }); add(H, new THREE.SphereGeometry(0.135, 20, 10, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.32), v, 0, 0.02, 0.0).rotation.y = Math.PI / 2 * 0; }
    else if (acc === 'acc_scarf') { const sc = M({ map: shemagh(), roughness: 0.95 }); add(this.cosTorso, new THREE.TorusGeometry(0.075, 0.035, 8, 18), sc, 0, 0.54, 0.0).rotation.x = Math.PI / 2; add(this.cosTorso, new THREE.BoxGeometry(0.12, 0.14, 0.02), sc, 0, 0.45, 0.165).rotation.x = -0.15; }
    else if (acc === 'acc_backpack') { const pk = M({ color: T.gear, roughness: 0.9 }), st = M({ color: T.gear2 }); add(this.cosTorso, new THREE.BoxGeometry(0.32, 0.42, 0.18), pk, 0, 0.32, -0.28); add(this.cosTorso, new THREE.BoxGeometry(0.28, 0.1, 0.08), st, 0, 0.12, -0.36); add(this.cosTorso, new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10).rotateZ(Math.PI / 2), st, 0, 0.56, -0.26); }
  }
  _applyCharm() {
    if (this.charm) { this.charm.parent?.remove(this.charm); this.charm = null; }
    const id = this.look?.charm, anchor = this.gun?.userData.charmAnchor;
    if (!anchor || !id || id === 'none') return;
    this.charm = buildCharm(id); this.charm.scale.setScalar(0.45); anchor.add(this.charm); this.charm.userData.swing = { a: 0, b: 0, va: 0, vb: 0, prev: null };
  }
  updateCharm(dt) {
    const c = this.charm; if (!c || dt <= 0) return;
    const s = c.userData.swing; s.va += (-s.a * 40 - s.va * 4) * dt + (Math.random() - 0.5) * dt * 3; s.a += s.va * dt;
    const wq = new THREE.Quaternion(); c.parent.getWorldQuaternion(wq);
    c.quaternion.copy(wq.invert()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(s.a, 0, s.a * 0.5)));
  }
  swapHead(model) {
    if (!model) return false;
    this.headGroup.visible = false; const m = model.clone(true); m.scale.setScalar(1 / S); this.bones.head.add(m); this.headSwap = m; return true;
  }
  /** Gun forward +Z, grip at origin (game-unit sized from guns.js; scaled into body meters). */
  setGun(gun) {
    if (this.gun) this.gunMount.remove(this.gun);
    this.gun = gun;
    if (gun) { gun.scale.setScalar(1); gun.rotation.set(0, 0, 0); this.gunMount.add(gun); }
    this._applyCharm();
  }
  /** 2-bone IK: point bone chain (upper, lower) so the hand reaches target (in the upper bone's parent space). */
  _ik(upper, lower, target, pole, a = 0.29, b = 0.3) {
    const V = this._v, t = V.t.copy(target).sub(upper.position), d = Math.min(a + b - 1e-3, Math.max(0.05, t.length()));
    const dir = t.normalize();
    const cosA = (a * a + d * d - b * b) / (2 * a * d), A = Math.acos(Math.max(-1, Math.min(1, cosA)));
    const n = V.n.crossVectors(dir, pole).normalize();
    const u = V.u.copy(dir).applyAxisAngle(n, A);
    upper.quaternion.setFromUnitVectors(V.down, u);
    const e = V.e.copy(u).multiplyScalar(a), f = V.f.copy(dir).multiplyScalar(d).sub(e).normalize();
    V.qi.copy(upper.quaternion).invert(); f.applyQuaternion(V.qi);
    lower.quaternion.setFromUnitVectors(V.down, f);
  }
  /**
   * speed 0..1 walk, >1 run (up to ~1.6); pitch aim; kick recoil; air; carry (weapons carried: heavier = shorter, slower stride).
   * Gait: hip flex + knee bend in swing phase, heel strike, pelvis bob + sway (weight shift), counter-rotating torso, arm swing
   * when hands are free (gun arms stay on the weapon via IK).
   */
  /** Walking aids: crutches (0 none, 1 = one crutch on `side` 'L'|'R', 2 = a pair) and crawling (both legs gone). */
  setAids({ crutch = 0, side = 'L', crawl = false } = {}) {
    this.crutchN = crawl ? 0 : crutch; this.crutchSide = side; this.crawl = !!crawl;
    if (this.crutchN && !this.crutches) {
      const wood = new THREE.MeshStandardMaterial({ color: '#b08a5a', roughness: 0.6 }), rub = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.9 }), alu = new THREE.MeshStandardMaterial({ color: '#b9c0c6', metalness: 0.7, roughness: 0.35 });
      this.crutches = {};
      for (const [n, sx] of [['L', 1], ['R', -1]]) {
        const g = new THREE.Group(); g.name = 'crutch' + n; g.position.set(sx * 0.215, 0.43, 0.02); this.bones.torso.add(g);
        const pad = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.12, 4, 8), rub); pad.rotation.x = Math.PI / 2; g.add(pad);
        for (const z of [-0.035, 0.035]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.5, 6), alu); r.position.set(0, -0.25, z); g.add(r); }
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.09, 6), wood); grip.rotation.x = Math.PI / 2; grip.position.y = -0.33; g.add(grip);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 6), alu); shaft.position.y = -0.85; g.add(shaft);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.05, 8), rub); tip.position.y = -1.24; g.add(tip);
        g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.visible = false; this.crutches[n] = g;
      }
    }
    if (this.crutches) for (const n of ['L', 'R']) this.crutches[n].visible = this.crutchN === 2 || (this.crutchN === 1 && n === side);
  }
  pose(dt, opts = {}) {
    this._pose(dt, opts);
    const B = this.bones, ph = this.walk, A = this._amp ?? 0, pitch = opts.pitch || 0;
    if (this.crawl) {                     // prone, pulling along on the forearms
      B.hips.position.set(0, 0.2, 0); B.hips.rotation.set(1.48, Math.sin(ph) * 0.08 * A, 0);
      B.torso.rotation.set(0.04, Math.sin(ph) * 0.12 * A, 0); B.head.rotation.set(-1.05 - pitch * 0.3, 0, 0);
      for (const [n, s, off] of [['L', 1, 0], ['R', -1, Math.PI]]) {
        const k = Math.sin(ph + off) * A;
        B['arm' + n].quaternion.setFromEuler(new THREE.Euler(-2.35 + k * 0.45, 0, s * 0.35));
        B['fore' + n].quaternion.setFromEuler(new THREE.Euler(-0.9 - Math.max(0, k) * 0.5, 0, 0));
        B['leg' + n].rotation.set(0.05 + k * 0.12, 0, s * 0.12); B['shin' + n].rotation.set(0.15 + Math.max(0, -k) * 0.4, 0, 0);
      }
      if (this.gun) this.gun.visible = false;
    } else if (this.crutchN) {            // crutch arm(s) planted, crutch swings forward with the step
      for (const n of this.crutchN === 2 ? ['L', 'R'] : [this.crutchSide]) {
        const s = n === 'L' ? 1 : -1, sw = Math.sin(ph) * 0.32 * A * (this.crutchN === 2 ? 1 : s);
        if (this.crutches?.[n]) this.crutches[n].rotation.set(-0.08 - sw, 0, s * 0.06);
        B['arm' + n].quaternion.setFromEuler(new THREE.Euler(-0.32 - sw, 0, -s * 0.12));
        B['fore' + n].quaternion.setFromEuler(new THREE.Euler(-0.45, 0, 0));
      }
      if (this.crutchN === 2 && this.gun) this.gun.visible = false;
    }
  }
  _pose(dt, { speed = 0, pitch = 0, air = false, kick = 0, crouch = 0 } = {}) {
    const B = this.bones, k = Math.min(1, dt * 6);
    // smoothed gait inputs (remote speeds are noisy): walk 0..1, run 0..1 blend without popping
    this._spd = (this._spd ?? 0) + (Math.min(1.6, speed) - (this._spd ?? 0)) * k;
    const sp = this._spd, run = Math.max(0, Math.min(1, (sp - 1) / 0.6)), walk = Math.min(1, sp);
    const heavy = Math.max(0, (this.carry || 1) - 1) * 0.12 + (this.disabled.legL || this.disabled.legR ? 0.25 : 0);
    const cadence = (3.4 + walk * 2.4 + run * 3.2) * (1 - heavy * 0.4);      // steps speed up with ground speed (less foot slide)
    this._amp = (this._amp ?? 0) + ((walk > 0.05 ? 1 : 0) - (this._amp ?? 0)) * Math.min(1, dt * 5);
    this.walk += dt * cadence * this._amp;
    const A = this._amp, ph = this.walk;
    const stride = (0.2 + walk * 0.24 + run * 0.3) * (1 - heavy) * A;
    for (const [n, off] of [['L', 0], ['R', Math.PI]]) {
      let p = ph + off;
      const limp = this.disabled['leg' + n] ? 0.35 : 1;
      const thigh = Math.sin(p) * stride * limp;
      const swing = Math.max(0, Math.sin(p + 1.2));                // knee bends while the leg swings forward
      const knee = (swing * (0.55 + run * 0.75) + 0.08) * A + crouch * 2.1;
      B["leg" + n].rotation.set(air ? -0.5 : -thigh - crouch * 1.25, 0, 0);
      B['shin' + n].rotation.set(air ? 0.8 : knee, 0, 0);
      B['foot' + n].rotation.x = air ? 0.2 : -Math.max(0, Math.cos(p)) * 0.25 * A;
    }
    const bob = Math.abs(Math.cos(ph)) * (0.018 + walk * 0.012 + run * 0.035) * A;
    const hitch = (this.disabled.legL ? Math.max(0, Math.sin(ph)) : 0) + (this.disabled.legR ? Math.max(0, -Math.sin(ph)) : 0);   // limp: hip drops on the hurt leg
    B.hips.position.y = 0.95 - 0.03 * A - run * 0.04 + bob - crouch * 0.46 - heavy * 0.02 - hitch * 0.05 * A;
    B.hips.position.x = Math.sin(ph) * 0.018 * A * (1 - run * 0.5);           // weight shift over the stance leg
    B.hips.rotation.set(0, Math.sin(ph) * 0.12 * A, 0);
    B.torso.rotation.set(0.04 + run * 0.18 + crouch * 0.35, -Math.sin(ph) * 0.14 * A, 0);
    B.head.rotation.set(-pitch * 0.6 - run * 0.12, Math.sin(ph) * 0.05 * A, 0);
    // arms
    const gm = this.gunMount, V = this._v;
    const cArm = this.crutchN === 1 && !this.crawl ? this.crutchSide : null;
    if (cArm) { this._dis0 = this.disabled; this.disabled = { ...this.disabled, ['arm' + cArm]: true }; }
    if (this.gun && !this.lowered && this.crutchN !== 2) {
      gm.position.set(0.09, 0.37 - kick * 0.01, 0.2 - kick * 0.05 - run * 0.04);
      gm.rotation.set(-pitch * 0.9 + run * 0.5 - kick * 0.12, run * 0.6, run * 0.3);
      gm.updateMatrix();
      const grip = new THREE.Vector3(0, -0.02, 0).applyMatrix4(gm.matrix);
      const fore = (this.gun.userData.fore ? this.gun.userData.fore.clone().multiplyScalar(this.gun.scale.x) : new THREE.Vector3(0, 0.02, 0.28)).applyMatrix4(gm.matrix);
      if (!this.disabled.armR) this._ik(B.armR, B.foreR, grip, V.n.set(0.4, -1, -0.6).normalize().clone());
      if (!this.disabled.armL) this._ik(B.armL, B.foreL, fore, new THREE.Vector3(-0.8, -1, -0.2).normalize());
      if (this.disabled.armR && !this.disabled.armL) this._ik(B.armL, B.foreL, grip, new THREE.Vector3(-0.8, -1, -0.2).normalize());
    }
    for (const [n, s] of [['L', 1], ['R', -1]]) {                        // free arms swing opposite to legs
      const free = !this.gun || this.lowered || this.disabled['arm' + n] || (n === 'L' && this.disabled.armR && false);
      if (!free) continue;
      const dangle = this.disabled['arm' + n];
      const sw = dangle ? Math.sin(ph * 2) * 0.05 * A : Math.sin(ph) * (0.22 + walk * 0.23 + run * 0.5) * A * s;
      B['arm' + n].quaternion.setFromEuler(new THREE.Euler(sw - run * 0.2, 0, -s * (dangle ? 0.02 : 0.08)));
      B['fore' + n].quaternion.setFromEuler(new THREE.Euler(dangle ? 0.05 : -(0.25 + run * 1.1 + Math.max(0, sw * s) * 0.3), 0, 0));
    }
    if (this.gun) this.gun.visible = !this.lowered;
    if (cArm) this.disabled = this._dis0;
  }
  /** Underwear only (surgery table): no vest, uniform, helmet, gear or gun; bare skin with dark boxer shorts. */
  strip() {
    if (this.stripped) return; this.stripped = true;
    const hide = new Set([this.mats.gear, this.mats.gear2, this.mats.metal, this.mats.helmet, this.mats.lens, this.mats.patch]);
    const toSkin = new Set([this.mats.uniform, this.mats.pants, this.mats.boot, this.mats.glove]);
    for (const g of [this.gun, this.helmet, this.goggles, this.cosHead, this.cosTorso, this.gunMount, this.charmHolder, this.headSwap, ...(this.grenades || [])]) if (g) g.visible = false;
    this.root.traverse((o) => { if (!o.isMesh || o.userData.gore) return; if (hide.has(o.material)) o.visible = false; else if (toSkin.has(o.material)) o.material = this.mats.skin; });
    const shorts = new THREE.MeshStandardMaterial({ color: '#2b2f38', roughness: 0.85 });
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.17, 0.2, 18), shorts); sh.scale.z = 0.72; sh.position.y = -0.02; this.bones.hips.add(sh);
    for (const n of ['L', 'R']) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.092, 0.17, 14), shorts); c.position.y = -0.1; this.bones['leg' + n].add(c); }
    // bare face (mask, balaclava and goggles are off): eyes, brows, nose, mouth, ears, buzz cut
    const F = new THREE.Group(); this.headGroup.add(F); this.face = F;
    const m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); F.add(o); return o; };
    const white = new THREE.MeshStandardMaterial({ color: '#f1ede4', roughness: 0.3 }), iris = new THREE.MeshStandardMaterial({ color: '#3b2a1c', roughness: 0.2 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: 0.9 }), lip = new THREE.MeshStandardMaterial({ color: '#9a5a4c', roughness: 0.6 });
    for (const sx of [-1, 1]) {
      m(new THREE.SphereGeometry(0.016, 10, 8), white, sx * 0.034, 0.022, 0.088);
      m(new THREE.SphereGeometry(0.008, 8, 6), iris, sx * 0.034, 0.022, 0.102);
      m(new THREE.BoxGeometry(0.034, 0.008, 0.01), dark, sx * 0.034, 0.046, 0.094).rotation.z = sx * -0.12;
      const ear = m(new THREE.SphereGeometry(0.024, 10, 8), this.mats.skin, sx * 0.093, 0.01, 0.0); ear.scale.set(0.45, 1, 0.75);
    }
    const nose = m(new THREE.ConeGeometry(0.014, 0.04, 8), this.mats.skin, 0, -0.004, 0.106); nose.rotation.x = Math.PI / 2 + 0.35;
    m(new THREE.BoxGeometry(0.036, 0.008, 0.01), lip, 0, -0.045, 0.093);
    const hair = m(new THREE.SphereGeometry(0.104, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), dark, 0, 0.012, -0.004); hair.scale.set(0.93, 1.1, 1.04); this.hair = hair;
    this.allMats.push(shorts, white, iris, dark, lip);
  }
  dispose() { this.allMats.forEach(m => { if (!m.map) m.dispose(); }); }
}
