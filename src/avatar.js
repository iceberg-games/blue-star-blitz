// R6 avatar rig, copied and slimmed from Iceberg (blockworld/src/game/avatar.js + bodyTypes.js 'classic').
// Same proportions, bone names, pivots and face as Iceberg so models/cosmetics can be shared later.
//   bones: legL legR torso armL armR head (pivot groups; meshes hang below arm/leg pivots)
// Local forward is +Z (face side). Root yaw = gameYaw + PI (game yaw 0 looks toward -Z).
import * as THREE from 'three';
import { DEFAULT_LOOK as CAT_DEFAULT } from '../shared/cosmetics.js';
import { HATS, ACCS, clothTexture, LONG_SLEEVES, buildCharm } from './cosmeticsModels.js';

// classic body (Iceberg bodyTypes.js: arm/leg [0.5,1,0.5], torso [1,1,0.5], head 0.62)
export const R6 = {
  height: 2.62,
  bones: { legL: [-0.25, 1, 0], legR: [0.25, 1, 0], torso: [0, 1.5, 0], armL: [-0.75, 2, 0], armR: [0.75, 2, 0], head: [0, 2, 0] },
};
export const DEFAULT_LOOK = CAT_DEFAULT; // Iceberg default colors + no cosmetics

function drawFace(g) { // Iceberg neutral smile face
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1b1b1b';
  g.beginPath(); g.ellipse(42, 52, 7, 11, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(86, 52, 7, 11, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.arc(64, 70, 26, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
}
let faceTex = null;
function faceTexture() {
  if (faceTex) return faceTex;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.scale(4, 4); drawFace(g);   // Iceberg face drawn at 4x for crisp edges
  faceTex = new THREE.CanvasTexture(c); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  return faceTex;
}
const unit = new THREE.BoxGeometry(1, 1, 1);

export class Avatar {
  constructor(look = DEFAULT_LOOK) {
    this.root = new THREE.Group(); this.root.name = 'avatar';
    const std = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
    this.mats = { skin: std(look.skin), torso: std(look.torso), legs: std(look.legs) };
    this.faceMat = new THREE.MeshStandardMaterial({ map: faceTexture(), color: look.skin, roughness: 0.6 });
    this.allMats = [this.mats.skin, this.mats.torso, this.mats.legs, this.faceMat];
    this.bones = {}; this.meshes = {};
    const mk = (name, mat, scale, offY) => {
      const p = new THREE.Group(); p.name = name; p.position.set(...R6.bones[name]); this.root.add(p); this.bones[name] = p;
      const m = new THREE.Mesh(unit, mat); m.scale.set(...scale); m.position.y = offY; m.castShadow = true; p.add(m); this.meshes[name] = m;
    };
    this.mats.torsoFront = std(look.torso); this.mats.sleeve = std(look.skin);
    const T = this.mats.torso, F = this.mats.torsoFront;
    mk('legL', this.mats.legs, [0.5, 1, 0.5], -0.5); mk('legR', this.mats.legs, [0.5, 1, 0.5], -0.5);
    mk('torso', [T, T, T, T, F, T], [1, 1, 0.5], 0);
    mk('armL', this.mats.sleeve, [0.5, 1, 0.5], -0.5); mk('armR', this.mats.sleeve, [0.5, 1, 0.5], -0.5);
    this.allMats.push(F, this.mats.sleeve);
    const hm = this.mats.skin;
    mk('head', [hm, hm, hm, hm, this.faceMat, hm], [0.62, 0.62, 0.62], 0.31);
    // hand anchor at the end of the right arm (Iceberg 'handR' anchor = arm end, y=-1)
    this.handR = new THREE.Group(); this.handR.position.set(0, -1, 0); this.bones.armR.add(this.handR);
    for (const n of ['armL', 'armR']) this.bones[n].rotation.order = 'YXZ';
    this.walk = 0; this.gun = null; this.recoil = 0; this.cos = {}; this.look = null; this.charm = null;
    this.setLook(look);
  }
  /** Apply a full look: colors, shirt/pants patterns, hat, accessory, gun charm. */
  setLook(look) {
    look = { ...DEFAULT_LOOK, ...(look || {}) };
    const key = JSON.stringify(look); if (key === this._lookKey) return; this._lookKey = key; this.look = look;
    this.mats.skin.color.set(look.skin); this.faceMat.color.set(look.skin);
    const tex = (m, item, color, part) => { m.map = clothTexture(item, color, part, look.skin); m.color.set('#ffffff'); m.needsUpdate = true; };
    tex(this.mats.torso, look.shirt, look.torso, 'side'); tex(this.mats.torsoFront, look.shirt, look.torso, 'front');
    tex(this.mats.legs, look.pants, look.legs, 'leg');
    this.mats.sleeve.map = null; this.mats.sleeve.color.set(LONG_SLEEVES.has(look.shirt) ? (look.shirt === 'shirt_suit' ? '#1e1e24' : look.torso) : look.skin); this.mats.sleeve.needsUpdate = true;
    for (const slot of ['hat', 'acc']) {
      if (this.cos[slot]) { this.cos[slot].parent?.remove(this.cos[slot]); this.cos[slot] = null; }
      const id = look[slot];
      if (slot === 'hat' && HATS[id]) { const o = HATS[id](); this.bones.head.add(o); this.cos.hat = o; }
      if (slot === 'acc' && ACCS[id]) { const { bone, object } = ACCS[id](); this.bones[bone].add(object); this.cos.acc = object; }
    }
    this._applyCharm();
  }
  _applyCharm() {
    if (this.charm) { this.charm.parent?.remove(this.charm); this.charm = null; }
    const id = this.look?.charm, anchor = this.gun?.userData.charmAnchor;
    if (!anchor || !id || id === 'none') return;
    this.charm = buildCharm(id); anchor.add(this.charm); this.charm.userData.swing = { a: 0, b: 0, va: 0, vb: 0, prev: null };
  }
  /** Dangle the charm like a pendulum driven by the gun's motion. */
  updateCharm(dt) {
    const c = this.charm; if (!c || dt <= 0) return;
    const s = c.userData.swing, p = new THREE.Vector3(); c.parent.getWorldPosition(p);
    const inv = new THREE.Quaternion(); c.parent.getWorldQuaternion(inv); inv.invert();
    if (s.prev) {
      const acc = p.clone().sub(s.prev).divideScalar(dt).applyQuaternion(inv);
      s.va += -acc.z * 0.9 * dt * 60 * 0.02; s.vb += acc.x * 0.9 * dt * 60 * 0.02;
    }
    s.prev = p;
    // gravity pulls toward hanging straight down (in world): approximate with spring to 0 in local space
    s.va += (-s.a * 40 - s.va * 4) * dt; s.vb += (-s.b * 40 - s.vb * 4) * dt;
    s.a += s.va * dt; s.b += s.vb * dt;
    s.a = Math.max(-1.2, Math.min(1.2, s.a)); s.b = Math.max(-1.2, Math.min(1.2, s.b));
    // keep the charm hanging down in world space, then add swing
    const wq = new THREE.Quaternion(); c.parent.getWorldQuaternion(wq);
    c.quaternion.copy(wq.invert()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(s.a, 0, s.b)));
  }
  /** HEADSHOT swap hook: replace the head with a custom model (Colin's public/models/head-gore.glb). null = normal head. */
  swapHead(model) {
    if (!model) return false;
    this.meshes.head.visible = false; if (this.cos.hat) this.cos.hat.visible = false;
    const m = model.clone(true); m.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.bones.head.add(m); this.headSwap = m; return true;
  }
  /** Attach a gun model (from guns.js). Gun forward +Z, grip at origin. */
  setGun(gun) {
    if (this.gun) this.handR.remove(this.gun);
    this.gun = gun;
    if (gun) { gun.rotation.set(Math.PI / 2, 0, 0); gun.position.set(0, 0.05, 0); this.handR.add(gun); }
    this._applyCharm();
  }
  /**
   * Pose: arms raised holding the gun at aim pitch; legs walk-cycle.
   * speed 0..1, pitch radians (+ up), recoil 0..1 kick amount, air bool.
   */
  pose(dt, { speed = 0, pitch = 0, air = false, kick = 0 } = {}) {
    this.walk += dt * (3 + speed * 7);
    const swing = air ? 0 : Math.sin(this.walk) * 0.8 * speed;
    this.bones.legL.rotation.x = air ? 0.35 : swing;
    this.bones.legR.rotation.x = air ? -0.25 : -swing;
    const aim = -Math.PI / 2 - pitch;
    const k = kick * 0.35;  // recoil: arms flick up
    // right arm points along aim, slightly inward; left arm reaches across to support the gun
    this.bones.armR.rotation.set(aim - k, -0.04, 0);
    this.bones.armL.rotation.set(aim - k * 0.8 + 0.1, 0.75, 0);
    this.bones.armL.position.z = 0.08;
    this.bones.head.rotation.x = -pitch * 0.5;
    this.bones.torso.rotation.y = 0; 
    if (this.gun) this.gun.position.y = 0.05 + kick * 0.12;   // gun slides back into the hand on kick
  }
  dispose() { this.allMats.forEach(m => m.dispose()); }
}

/** Stable colorful look for bots/others with no look set (seeded by id). */
export function lookForId(id) {
  let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const shirts = ['#d9534f', '#3d7bd9', '#f0ad4e', '#8e5ad8', '#3fa34d', '#e8579b', '#20b2aa', '#ff7f27', '#4b4b9b', '#ffffff'];
  const pants = ['#4a9e4a', '#2b2b2b', '#2f4f8f', '#7a5230', '#555555', '#1f6f6f'];
  const skins = ['#f5cd30', '#f5cd30', '#ffcc99', '#d9a066', '#8d5524', '#f1c27d'];
  const shirtItems = ['shirt_plain', 'shirt_stripe', 'shirt_star', 'shirt_hoodie', 'shirt_camo'], hats = ['none', 'none', 'hat_cap', 'hat_beanie', 'hat_headset'];
  return { ...DEFAULT_LOOK, torso: shirts[h % shirts.length], legs: pants[(h >> 4) % pants.length], skin: skins[(h >> 8) % skins.length], shirt: shirtItems[(h >> 3) % 5], pants: (h >> 6) % 3 ? 'pants_plain' : 'pants_jeans', hat: hats[(h >> 10) % 5] };
}
