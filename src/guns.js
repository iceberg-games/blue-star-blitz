// Low-poly toy-style gun models. Grip at origin, barrel along +Z, muzzle marker = userData.muzzle.
import * as THREE from 'three';
import { WEAPONS } from '../shared/weapons.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.35, ...o });
function box(g, m, w, h, d, x, y, z) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; }
function cyl(g, m, r, len, x, y, z, seg = 10) { const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m); me.rotation.x = Math.PI / 2; me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; }

export function buildGun(id) {
  const w = WEAPONS[id] || WEAPONS.pistol, g = new THREE.Group(); g.name = 'gun:' + w.id;
  const body = mat(w.color), dark = mat('#1d1f23'), wood = mat('#7a4a24', { metalness: 0.05, roughness: 0.7 }), accent = mat('#f5c542', { metalness: 0.6, roughness: 0.3 });
  let muzzleZ = 0.5;
  if (w.id === 'pistol') {
    box(g, dark, 0.12, 0.26, 0.14, 0, -0.08, -0.02);          // grip
    box(g, body, 0.14, 0.14, 0.52, 0, 0.1, 0.14);             // slide
    box(g, accent, 0.145, 0.03, 0.2, 0, 0.18, 0.05);          // star stripe
    muzzleZ = 0.42;
  } else if (w.id === 'smg') {
    box(g, dark, 0.12, 0.24, 0.13, 0, -0.08, 0);
    box(g, body, 0.16, 0.2, 0.7, 0, 0.1, 0.18);
    box(g, dark, 0.1, 0.32, 0.12, 0, -0.12, 0.26);            // magazine
    box(g, dark, 0.1, 0.12, 0.3, 0, 0.08, -0.22);             // stock
    cyl(g, dark, 0.035, 0.22, 0, 0.12, 0.62);
    box(g, accent, 0.165, 0.04, 0.3, 0, 0.21, 0.2);
    muzzleZ = 0.74;
  } else if (w.id === 'shotgun') {
    box(g, wood, 0.12, 0.24, 0.13, 0, -0.08, 0);
    box(g, wood, 0.13, 0.17, 0.45, 0, 0.04, -0.3);            // stock
    box(g, body, 0.15, 0.16, 0.5, 0, 0.1, 0.2);               // receiver
    cyl(g, dark, 0.055, 0.8, 0, 0.14, 0.75);                  // barrel
    cyl(g, wood, 0.065, 0.3, 0, 0.04, 0.6);                   // pump
    muzzleZ = 1.15;
  } else if (w.id === 'sniper') {
    box(g, dark, 0.12, 0.24, 0.13, 0, -0.08, 0);
    box(g, body, 0.14, 0.18, 0.9, 0, 0.08, 0.15);
    box(g, body, 0.12, 0.2, 0.42, 0, 0.02, -0.5);             // stock
    cyl(g, dark, 0.035, 1.0, 0, 0.12, 1.05);                  // long barrel
    cyl(g, dark, 0.07, 0.5, 0, 0.3, 0.18, 14);                // scope
    const lens = cyl(g, mat('#6fd3ff', { emissive: '#1a6f9a', emissiveIntensity: 0.6 }), 0.06, 0.02, 0, 0.3, 0.44, 14);
    lens.material.metalness = 0.9;
    box(g, accent, 0.145, 0.04, 0.3, 0, 0.19, -0.1);
    muzzleZ = 1.56;
  } else if (w.id === 'minigun') {
    box(g, dark, 0.14, 0.26, 0.14, 0, -0.1, -0.05);
    box(g, body, 0.32, 0.3, 0.55, 0, 0.08, 0.1);              // motor housing
    box(g, accent, 0.33, 0.06, 0.2, 0, 0.25, 0.0);
    box(g, dark, 0.22, 0.26, 0.22, -0.26, -0.02, 0.05);       // ammo box
    const spinner = new THREE.Group(); spinner.position.set(0, 0.1, 0.4); g.add(spinner);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; cyl(spinner, dark, 0.03, 0.85, Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.42, 8); }
    cyl(spinner, body, 0.13, 0.06, 0, 0, 0.75, 14); cyl(spinner, body, 0.13, 0.06, 0, 0, 0.2, 14);
    g.userData.spinner = spinner;
    muzzleZ = 1.25;
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, w.id === 'minigun' ? 0.1 : 0.12, muzzleZ); g.add(muzzle);
  // charm anchor: left side of the receiver, just ahead of the grip (Rivals-style)
  const charmAnchor = new THREE.Object3D(); charmAnchor.position.set(w.id === 'minigun' ? -0.17 : -0.085, 0.02, w.id === 'pistol' ? 0.12 : 0.18); g.add(charmAnchor);
  g.userData.muzzle = muzzle; g.userData.id = w.id; g.userData.charmAnchor = charmAnchor;
  return g;
}
