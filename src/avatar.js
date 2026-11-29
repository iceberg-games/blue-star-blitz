// R6 avatar rig, copied and slimmed from Iceberg (blockworld/src/game/avatar.js + bodyTypes.js 'classic').
// Same proportions, bone names, pivots and face as Iceberg so models/cosmetics can be shared later.
//   bones: legL legR torso armL armR head (pivot groups; meshes hang below arm/leg pivots)
// Local forward is +Z (face side). Root yaw = gameYaw + PI (game yaw 0 looks toward -Z).
import * as THREE from 'three';

// classic body (Iceberg bodyTypes.js: arm/leg [0.5,1,0.5], torso [1,1,0.5], head 0.62)
export const R6 = {
  height: 2.62,
  bones: { legL: [-0.25, 1, 0], legR: [0.25, 1, 0], torso: [0, 1.5, 0], armL: [-0.75, 2, 0], armR: [0.75, 2, 0], head: [0, 2, 0] },
};
export const DEFAULT_LOOK = { skin: '#f5cd30', torso: '#3d7bd9', legs: '#4a9e4a' }; // Iceberg defaults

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
    mk('legL', this.mats.legs, [0.5, 1, 0.5], -0.5); mk('legR', this.mats.legs, [0.5, 1, 0.5], -0.5);
    mk('torso', this.mats.torso, [1, 1, 0.5], 0);
    mk('armL', this.mats.skin, [0.5, 1, 0.5], -0.5); mk('armR', this.mats.skin, [0.5, 1, 0.5], -0.5);
    const hm = this.mats.skin;
    mk('head', [hm, hm, hm, hm, this.faceMat, hm], [0.62, 0.62, 0.62], 0.31);
    // hand anchor at the end of the right arm (Iceberg 'handR' anchor = arm end, y=-1)
    this.handR = new THREE.Group(); this.handR.position.set(0, -1, 0); this.bones.armR.add(this.handR);
    for (const n of ['armL', 'armR']) this.bones[n].rotation.order = 'YXZ';
    this.walk = 0; this.gun = null; this.recoil = 0;
  }
  setLook(look) {
    this.mats.skin.color.set(look.skin); this.faceMat.color.set(look.skin);
    this.mats.torso.color.set(look.torso); this.mats.legs.color.set(look.legs);
  }
  /** Attach a gun model (from guns.js). Gun forward +Z, grip at origin. */
  setGun(gun) {
    if (this.gun) this.handR.remove(this.gun);
    this.gun = gun;
    if (gun) { gun.rotation.set(Math.PI / 2, 0, 0); gun.position.set(0, 0.05, 0); this.handR.add(gun); }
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
  return { torso: shirts[h % shirts.length], legs: pants[(h >> 4) % pants.length], skin: skins[(h >> 8) % skins.length] };
}
