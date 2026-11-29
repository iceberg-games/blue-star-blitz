// First-person viewmodel: the local soldier's gloved hands + sleeves holding the current hotbar item, attached to the
// camera. Two-bone-ish arms (forearm from an off-screen elbow to the hand), sway from look, walk/run bob, recoil kick,
// knife slash and grenade throw animations, sprint lowers the gun. A wounded arm drops out of view (one-handed hold).
import * as THREE from 'three';
import { buildGun, buildTool } from './guns.js';
import { Soldier } from './soldier.js';

const Y = new THREE.Vector3(0, 1, 0);
const BASE = {
  pistol: [0.19, -0.22, -0.5], rifle: [0.2, -0.27, -0.5], smg: [0.2, -0.26, -0.5], shotgun: [0.19, -0.26, -0.34], sniper: [0.19, -0.27, -0.3], minigun: [0.24, -0.38, -0.4],
  knife: [0.24, -0.22, -0.5], grenade: [0.24, -0.2, -0.5], grab: [0.24, -0.18, -0.5],
};
export class Viewmodel {
  constructor(camera) {
    this.group = new THREE.Group(); this.group.name = 'viewmodel'; camera.add(this.group);
    const ref = new Soldier({ team: 0 }); this.ref = ref;
    this.arms = {};
    for (const n of ['L', 'R']) {
      const g = new THREE.Group();
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1, 12), ref.mats.uniform);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.06, 12), ref.mats.gear); cuff.position.y = 0.48;
      const glove = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.055), ref.mats.glove); glove.add(palm);
      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.07, 0.05), ref.mats.glove); fingers.position.set(0, 0.09, 0.02); fingers.rotation.x = 0.7; glove.add(fingers);
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.035), ref.mats.glove); thumb.position.set(n === 'R' ? -0.055 : 0.055, 0.02, 0.03); thumb.rotation.z = n === 'R' ? 0.5 : -0.5; glove.add(thumb);
      g.add(sleeve, cuff); this.group.add(g, glove);
      for (const m of [sleeve, cuff, palm, fingers, thumb]) { m.castShadow = false; m.renderOrder = 2; }
      this.arms[n] = { g, sleeve, cuff, glove };
    }
    this.item = null; this.itemKey = null; this.t = 0; this.sway = new THREE.Vector2(); this.swing = 0; this.throwT = 0; this.drop = 0;
    this.pos = new THREE.Vector3(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }
  get muzzle() { return this.item?.userData.muzzle || null; }
  setItem(kind, id) {
    const key = kind === 'gun' ? id : kind === 'nade' ? 'grenade' : kind;
    if (key === this.itemKey) return;
    if (this.item) this.group.remove(this.item);
    this.itemKey = key; this.kind = kind;
    this.item = kind === 'gun' ? buildGun(id) : buildTool(key);
    this.item.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 2; } });
    if (kind === 'gun') this.item.scale.multiplyScalar(0.82);   // viewmodel scale (reads better at FOV 70)
    this.group.add(this.item); this.drop = 1;    // raise into view
  }
  slash() { this.swing = 1; }
  toss() { this.throwT = 1; }
  update(dt, { kick = 0, moving = 0, sprint = 0, look = { dx: 0, dy: 0 }, disabled = {}, visible = true, pitch = 0 } = {}) {
    this.group.visible = visible && !!this.item;
    if (!this.item) return;
    this.t += dt * (0.6 + moving * (sprint ? 2.1 : 1.35));
    this.sway.x += (-look.dx * 0.0009 - this.sway.x) * Math.min(1, dt * 10); this.sway.y += (look.dy * 0.0009 - this.sway.y) * Math.min(1, dt * 10);
    this.sway.clampScalar(-0.06, 0.06);
    this.drop = Math.max(0, this.drop - dt * 4); this.swing = Math.max(0, this.swing - dt * 3.2); this.throwT = Math.max(0, this.throwT - dt * 2.2);
    const b = BASE[this.itemKey] || BASE.rifle, A = moving * (sprint ? 1.8 : 1);
    const oneHand = disabled.armL || disabled.armR;
    const px = b[0] + this.sway.x + Math.sin(this.t * 5) * 0.012 * A - sprint * 0.06 + (oneHand ? 0.03 : 0);
    const py = b[1] + this.sway.y - Math.abs(Math.cos(this.t * 5)) * 0.016 * A - this.drop * 0.4 - sprint * 0.06 - (oneHand ? 0.05 : 0);
    const pz = b[2] + kick * 0.09 - sprint * 0.02;
    const it = this.item; it.position.set(px, py, pz);
    let rx = kick * 0.12 + this.drop * -0.5 - sprint * 0.35, ry = Math.PI + sprint * 0.75 + this.sway.x * 1.5, rz = sprint * 0.25 + (oneHand ? 0.15 : 0);
    if (this.kind === 'knife') {
      rx += 0.55; const s = this.swing, k = Math.sin(s * Math.PI);
      ry += 0.35 * k - 0.15; rz += -1.4 * k; it.position.x -= 0.28 * k; it.position.z -= 0.25 * k; it.position.y += 0.05 * k;
    } else if (this.kind === 'nade') {
      const s = this.throwT, k = Math.sin(s * Math.PI);
      it.position.y += 0.25 * k + (s > 0 ? 0 : 0); it.position.z += 0.25 * k - (s > 0.5 ? 0 : 0.3 * k); rx += -1.2 * k;
      it.visible = this.throwT < 0.35 || this.throwT > 0.9;
    } else it.visible = true;
    it.rotation.set(rx, ry, rz);
    it.updateMatrix();
    // hands
    const grip = this._a.set(0, -0.025, 0).applyMatrix4(it.matrix);
    const foreLocal = it.userData.fore ? it.userData.fore.clone() : new THREE.Vector3(0, 0, 0.2);
    const fore = this._b.copy(foreLocal).applyMatrix4(it.matrix);
    const twoHanded = this.kind === 'gun' && !oneHand && this.itemKey !== 'pistol' || (this.kind === 'gun' && this.itemKey === 'pistol' && !oneHand);
    const hands = { R: grip.clone(), L: twoHanded ? fore.clone() : new THREE.Vector3(-0.34, -0.62 - sprint * 0.1, -0.5) };
    if (disabled.armR && this.kind === 'gun') { hands.L = grip.clone(); hands.R = null; }
    if (disabled.armR && this.kind !== 'gun') { hands.L = grip.clone(); hands.R = null; }
    if (disabled.armL) hands.L = null;
    for (const n of ['L', 'R']) {
      const a = this.arms[n], h = hands[n];
      a.g.visible = a.glove.visible = !!h; if (!h) continue;
      const elbow = new THREE.Vector3(n === 'R' ? 0.4 : -0.38, -0.85, n === 'R' ? 0.05 : -0.1).add(new THREE.Vector3(this.sway.x, this.sway.y, 0));
      if (!twoHanded && n === 'L') elbow.set(-0.5, -1.1, -0.2);
      const dir = h.clone().sub(elbow), len = dir.length(); dir.normalize();
      a.g.position.copy(elbow).addScaledVector(dir, len / 2 - 0.05); a.g.quaternion.setFromUnitVectors(Y, dir);
      a.sleeve.scale.set(1, len - 0.05, 1); a.cuff.position.y = (len - 0.05) / 2;
      a.glove.position.copy(h); a.glove.quaternion.copy(a.g.quaternion);
    }
  }
}
