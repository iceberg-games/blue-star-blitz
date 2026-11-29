// Realistic-proportioned soldier (procedural Three.js), matching tactical-concept.jpg (left): multicam olive uniform,
// plate carrier with pouches, helmet with goggles + ear pro, neck gaiter, gloves, tan boots, blue star shoulder patch,
// frag grenades on the left hip, pistol holster on the right thigh. Hands are free; any gun attaches via setGun().
// Same public interface as Avatar (root, bones, meshes, mats, allMats, handR, gun, setGun, setLook, pose, updateCharm,
// swapHead, dispose) so fx/sandbox/main keep working.  Units: the inner body is built in meters and scaled to the
// game's 2.62-unit player height; root stays at scale 1 (fx crush scales root).
import * as THREE from 'three';
import { buildCharm } from './cosmeticsModels.js';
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
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 12);

export class Soldier {
  constructor(look = {}) {
    this.isSoldier = true;
    const team = look.team === 1 ? 1 : 0; this.team = team; const T = TEAM[team];
    this.root = new THREE.Group(); this.root.name = 'soldier';
    this.body = new THREE.Group(); this.body.scale.setScalar(S); this.root.add(this.body);
    const camo = camoTexture(team);
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
    this.mats = {
      uniform: M({ map: camo }), gear: M({ color: T.gear, roughness: 0.9 }), gear2: M({ color: T.gear2, roughness: 0.9 }),
      helmet: M({ color: T.helmet, roughness: 0.75 }), boot: M({ color: T.boot, roughness: 0.8 }), glove: M({ color: T.glove, roughness: 0.8 }),
      skin: M({ color: '#c99a78', roughness: 0.6 }), lens: M({ color: '#3a2a12', roughness: 0.08, metalness: 0.7 }), metal: M({ color: '#3c3e38', roughness: 0.45, metalness: 0.6 }),
      patch: M({ map: patchTexture(T.patch), roughness: 0.8 }),
    };
    this.mats.torso = this.mats.uniform; this.mats.legs = this.mats.uniform;   // fx/shred compat
    this.allMats = Object.values(this.mats);
    this.bones = {}; this.meshes = {};
    const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const bone = (name, parent, x, y, z) => { const b = new THREE.Group(); b.name = name; b.position.set(x, y, z); parent.add(b); this.bones[name] = b; return b; };
    const hips = bone('hips', this.body, 0, 0.95, 0);
    // ---- legs (hip -> knee -> foot) ----
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      const leg = bone('leg' + n, hips, s * 0.1, 0, 0);
      this.meshes['leg' + n] = mesh(cap(0.078, 0.3), this.mats.uniform, leg, 0, -0.22, 0);
      mesh(new THREE.BoxGeometry(0.11, 0.1, 0.06), this.mats.gear2, leg, 0, -0.43, 0.06);          // knee pad
      const shin = bone('shin' + n, leg, 0, -0.45, 0);
      this.meshes['shin' + n] = mesh(cap(0.062, 0.3), this.mats.uniform, shin, 0, -0.2, 0);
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
    this.meshes.abdomen = mesh(new THREE.BoxGeometry(0.3, 0.26, 0.19), this.mats.uniform, torso, 0, 0.12, 0);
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
    const gog = new THREE.Group(); gog.position.set(0, 0.015, 0.085); headG.add(gog);
    mesh(new THREE.BoxGeometry(0.17, 0.055, 0.035), this.mats.gear2, gog);
    for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.036, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.lens, gog, s * 0.041, 0, 0.014); l.rotation.x = Math.PI / 2; l.scale.set(1.1, 0.35, 0.7); }
    mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 24), this.mats.gear2, headG, 0, 0.015, 0).rotation.x = Math.PI / 2;   // goggle strap
    // ---- arms (shoulder -> elbow -> hand) ----
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      const arm = bone('arm' + n, torso, s * 0.215, 0.49, 0); arm.rotation.order = 'YXZ';
      this.meshes['arm' + n] = mesh(cap(0.055, 0.2), this.mats.uniform, arm, 0, -0.14, 0);
      const p = mesh(new THREE.CircleGeometry(0.038, 20), this.mats.patch, arm, s * 0.057, -0.08, 0); p.rotation.y = s * Math.PI / 2;
      const fore = bone('fore' + n, arm, 0, -0.29, 0);
      this.meshes['fore' + n] = mesh(cap(0.046, 0.19), this.mats.uniform, fore, 0, -0.12, 0);
      mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.04, 10), this.mats.glove, fore, 0, -0.235, 0);   // glove cuff
      mesh(new THREE.BoxGeometry(0.075, 0.1, 0.045), this.mats.glove, fore, 0, -0.3, 0.005);           // hand
      const hand = new THREE.Group(); hand.position.set(0, -0.3, 0); fore.add(hand); this['hand' + n] = hand;
    }
    this.walk = 0; this.gun = null; this.recoil = 0; this.cos = {}; this.look = look; this.charm = null;
    this.gunMount = new THREE.Group(); torso.add(this.gunMount);
    this._mergeStatic();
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
  setLook(look) { this.look = { ...this.look, ...look }; this._applyCharm(); }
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
  pose(dt, { speed = 0, pitch = 0, air = false, kick = 0, crouch = 0 } = {}) {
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
      const knee = (swing * (0.55 + run * 0.75) + 0.08) * A + crouch * 1.2;
      B['leg' + n].rotation.set(air ? -0.5 : -thigh - crouch * 0.9, 0, 0);
      B['shin' + n].rotation.set(air ? 0.8 : knee, 0, 0);
      B['foot' + n].rotation.x = air ? 0.2 : -Math.max(0, Math.cos(p)) * 0.25 * A;
    }
    const bob = Math.abs(Math.cos(ph)) * (0.018 + walk * 0.012 + run * 0.035) * A;
    const hitch = (this.disabled.legL ? Math.max(0, Math.sin(ph)) : 0) + (this.disabled.legR ? Math.max(0, -Math.sin(ph)) : 0);   // limp: hip drops on the hurt leg
    B.hips.position.y = 0.95 - 0.03 * A - run * 0.04 + bob - crouch * 0.28 - heavy * 0.02 - hitch * 0.05 * A;
    B.hips.position.x = Math.sin(ph) * 0.018 * A * (1 - run * 0.5);           // weight shift over the stance leg
    B.hips.rotation.y = Math.sin(ph) * 0.12 * A;
    B.torso.rotation.set(0.04 + run * 0.18 + crouch * 0.25, -Math.sin(ph) * 0.14 * A, 0);
    B.head.rotation.set(-pitch * 0.6 - run * 0.12, Math.sin(ph) * 0.05 * A, 0);
    // arms
    const gm = this.gunMount, V = this._v;
    if (this.gun && !this.lowered) {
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
  }
  dispose() { this.allMats.forEach(m => { if (!m.map) m.dispose(); }); }
}
