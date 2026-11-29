// Detailed procedural gun models (built in meters at real-world size, scaled to game units by S).
// Grip at origin, barrel along +Z. userData: muzzle (Object3D at the barrel end), fore (support-hand point, in gun units),
// charmAnchor (side of receiver), spinner (minigun barrels). Materials: parkerized steel, polymer, anodized aluminum, wood.
import * as THREE from 'three';
import { WEAPONS } from '../shared/weapons.js';
import { S } from './soldier.js';

const M = {};
function mats() {
  if (M.steel) return M;
  M.steel = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.38, metalness: 0.85 });
  M.blued = new THREE.MeshStandardMaterial({ color: '#1b1d21', roughness: 0.3, metalness: 0.9 });
  M.poly = new THREE.MeshStandardMaterial({ color: '#1e1f21', roughness: 0.75, metalness: 0.05 });
  M.alu = new THREE.MeshStandardMaterial({ color: '#25272a', roughness: 0.5, metalness: 0.7 });
  M.fde = new THREE.MeshStandardMaterial({ color: '#7d6b4f', roughness: 0.7, metalness: 0.05 });
  M.od = new THREE.MeshStandardMaterial({ color: '#4c4f36', roughness: 0.75, metalness: 0.05 });
  M.glass = new THREE.MeshStandardMaterial({ color: '#16331f', roughness: 0.05, metalness: 0.9, emissive: '#061008' });
  M.red = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 256, 0); grd.addColorStop(0, '#5a3418'); grd.addColorStop(1, '#7b4a24'); g.fillStyle = grd; g.fillRect(0, 0, 256, 32);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(30,15,5,${0.15 + Math.random() * 0.25})`; g.lineWidth = 1 + Math.random(); g.beginPath(); const y = Math.random() * 32; g.moveTo(0, y); g.bezierCurveTo(80, y + Math.random() * 6 - 3, 170, y + Math.random() * 6 - 3, 256, y + Math.random() * 4 - 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  M.wood = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.02 });
  return M;
}
function box(g, m, w, h, d, x, y, z, rx = 0) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.rotation.x = rx; me.castShadow = true; g.add(me); return me; }
function cyl(g, m, r, len, x, y, z, seg = 14, r2 = r) { const me = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), m); me.rotation.x = Math.PI / 2; me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; }
/** Side-profile extrusion: pts [[z,y],...] extruded along x (width w). */
function prof(g, m, pts, w, x = 0) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  geo.translate(0, 0, -w / 2); geo.rotateY(-Math.PI / 2);   // shape x -> world z, extrude -> world x
  const me = new THREE.Mesh(geo, m); me.position.x = x; me.castShadow = true; g.add(me); return me;
}
function rail(g, len, y, z) { box(g, M.alu, 0.022, 0.008, len, 0, y, z); for (let i = 0; i < Math.floor(len / 0.01); i += 2) box(g, M.alu, 0.024, 0.006, 0.005, 0, y + 0.006, z - len / 2 + i * 0.01); }
function redDot(g, y, z) { box(g, M.alu, 0.03, 0.012, 0.05, 0, y + 0.006, z); cyl(g, M.alu, 0.019, 0.06, 0, y + 0.035, z); const lens = cyl(g, M.glass, 0.015, 0.002, 0, y + 0.035, z + 0.031); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0015, 6, 4), M.red); dot.position.set(0, y + 0.035, z + 0.02); g.add(dot); return lens; }
function curvedMag(g, m, x, y, z, len = 0.2, w = 0.024, d = 0.06, curve = 0.35, segs = 5) {
  for (let i = 0; i < segs; i++) { const k = i / segs, a = curve * k; box(g, m, w, len / segs + 0.002, d, x, y - Math.cos(a) * len * k, z + Math.sin(a) * len * k * 0.9, a); }
}

export function buildGun(id) {
  mats(); const w = WEAPONS[id] || WEAPONS.pistol, g = new THREE.Group(); g.name = 'gun:' + w.id;
  let muzzle = 0.2, by = 0.045, fore = new THREE.Vector3(0, 0.02, 0.2), spinner = null;
  if (w.id === 'pistol') {                       // M9-style service pistol
    prof(g, M.poly, [[-0.03, 0.02], [0.13, 0.02], [0.13, 0.04], [-0.03, 0.04]], 0.028);              // frame
    prof(g, M.poly, [[-0.035, 0.025], [-0.005, 0.025], [-0.03, -0.095], [-0.065, -0.09]], 0.032);   // grip (raked)
    prof(g, M.steel, [[-0.04, 0.038], [0.155, 0.038], [0.155, 0.068], [-0.035, 0.07]], 0.03);        // slide
    for (let i = 0; i < 6; i++) box(g, M.blued, 0.031, 0.022, 0.002, 0, 0.053, -0.025 + i * 0.006);  // serrations
    cyl(g, M.blued, 0.007, 0.01, 0, 0.052, 0.158); box(g, M.blued, 0.004, 0.006, 0.006, 0, 0.073, 0.145); box(g, M.blued, 0.012, 0.006, 0.006, 0, 0.073, -0.03);
    const tg = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 14, Math.PI), M.poly); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, 0.02, 0.025); g.add(tg);
    muzzle = 0.162; by = 0.052; fore = new THREE.Vector3(0, -0.04, -0.01);
  } else if (w.id === 'rifle') {                 // M4-style carbine
    prof(g, M.alu, [[-0.07, 0.03], [0.12, 0.03], [0.12, 0.075], [-0.07, 0.075]], 0.026);              // upper
    prof(g, M.alu, [[-0.06, 0.0], [0.07, 0.0], [0.08, 0.03], [-0.07, 0.03]], 0.024);                  // lower
    prof(g, M.poly, [[-0.03, 0.005], [-0.005, 0.005], [-0.03, -0.085], [-0.06, -0.08]], 0.03);        // pistol grip
    curvedMag(g, M.poly, 0, 0.0, 0.035, 0.19, 0.022, 0.06, 0.32);
    box(g, M.poly, 0.05, 0.065, 0.3, 0, 0.05, 0.27); for (let i = 0; i < 9; i++) box(g, M.blued, 0.052, 0.012, 0.012, 0, 0.05, 0.14 + i * 0.03);   // handguard + vents
    rail(g, 0.48, 0.08, 0.16);
    cyl(g, M.blued, 0.008, 0.24, 0, 0.052, 0.53); box(g, M.blued, 0.012, 0.045, 0.012, 0, 0.08, 0.43); box(g, M.blued, 0.006, 0.02, 0.006, 0, 0.098, 0.43);  // barrel + FSB
    cyl(g, M.blued, 0.012, 0.05, 0, 0.052, 0.66, 8);                                                  // flash hider
    cyl(g, M.poly, 0.016, 0.16, 0, 0.05, -0.15); prof(g, M.poly, [[-0.22, 0.02], [-0.14, 0.035], [-0.14, 0.075], [-0.31, 0.085], [-0.31, -0.01]], 0.04);   // buffer tube + stock
    box(g, M.blued, 0.03, 0.01, 0.02, 0.012, 0.07, -0.05);                                            // charging handle
    redDot(g, 0.088, 0.02);
    box(g, M.poly, 0.025, 0.06, 0.03, 0, 0.0, 0.3);                                                   // vertical grip
    muzzle = 0.69; by = 0.052; fore = new THREE.Vector3(0, -0.02, 0.3);
  } else if (w.id === 'smg') {                   // MP5-style SMG
    cyl(g, M.steel, 0.025, 0.3, 0, 0.055, 0.08, 16); box(g, M.steel, 0.034, 0.03, 0.26, 0, 0.035, 0.06);
    prof(g, M.poly, [[-0.03, 0.02], [-0.005, 0.02], [-0.03, -0.08], [-0.06, -0.075]], 0.03);
    curvedMag(g, M.steel, 0, 0.02, 0.11, 0.18, 0.02, 0.035, 0.5, 6);
    box(g, M.poly, 0.05, 0.05, 0.14, 0, 0.045, 0.27); cyl(g, M.blued, 0.009, 0.08, 0, 0.055, 0.37); cyl(g, M.blued, 0.013, 0.03, 0, 0.055, 0.42, 3);
    cyl(g, M.steel, 0.007, 0.15, 0, 0.088, 0.16); box(g, M.blued, 0.03, 0.02, 0.02, 0, 0.09, 0.3); box(g, M.blued, 0.03, 0.025, 0.025, 0, 0.09, -0.04);   // cocking tube, sights
    prof(g, M.poly, [[-0.07, 0.04], [-0.07, 0.07], [-0.27, 0.06], [-0.27, -0.01], [-0.24, -0.01], [-0.1, 0.035]], 0.035);   // fixed stock
    muzzle = 0.435; by = 0.055; fore = new THREE.Vector3(0, -0.005, 0.26);
  } else if (w.id === 'shotgun') {               // 870-style pump
    prof(g, M.steel, [[-0.05, 0.02], [0.14, 0.02], [0.14, 0.08], [-0.05, 0.08]], 0.032);
    cyl(g, M.blued, 0.012, 0.52, 0, 0.07, 0.4); cyl(g, M.blued, 0.012, 0.42, 0, 0.042, 0.35);           // barrel + tube mag
    const pump = cyl(g, M.wood, 0.022, 0.15, 0, 0.045, 0.32, 14); pump.scale.set(1, 1, 1.15);
    for (let i = 0; i < 6; i++) cyl(g, M.blued, 0.0225, 0.004, 0, 0.045, 0.26 + i * 0.022, 14);
    box(g, M.blued, 0.004, 0.008, 0.006, 0, 0.085, 0.65);
    prof(g, M.wood, [[-0.03, 0.03], [-0.05, 0.08], [-0.37, 0.07], [-0.37, -0.04], [-0.33, -0.05], [-0.09, -0.02], [-0.05, -0.06], [-0.02, -0.05], [-0.01, 0.02]], 0.04);  // stock + wrist
    box(g, M.poly, 0.042, 0.012, 0.11, 0, -0.04, -0.37);                                               // recoil pad
    muzzle = 0.66; by = 0.07; fore = new THREE.Vector3(0, -0.005, 0.32);
  } else if (w.id === 'sniper') {                // bolt-action, OD stock, scope, bipod
    prof(g, M.od, [[-0.05, 0.035], [0.32, 0.035], [0.32, 0.005], [0.06, -0.01], [0.02, -0.02], [-0.02, -0.08], [-0.06, -0.07], [-0.08, 0.0], [-0.42, -0.01], [-0.44, -0.07], [-0.47, -0.07], [-0.46, 0.06], [-0.1, 0.07], [-0.05, 0.06]], 0.045);
    cyl(g, M.steel, 0.016, 0.24, 0, 0.055, 0.08, 16);                                                   // receiver
    cyl(g, M.blued, 0.011, 0.66, 0, 0.055, 0.53, 14, 0.008);                                          // barrel (tapered)
    cyl(g, M.blued, 0.015, 0.06, 0, 0.055, 0.88, 10);                                                 // brake
    const bolt = cyl(g, M.steel, 0.005, 0.05, 0.025, 0.055, -0.02); bolt.rotation.set(0, 0, Math.PI / 2.4); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), M.steel); knob.position.set(0.05, 0.045, -0.02); g.add(knob);
    cyl(g, M.blued, 0.016, 0.25, 0, 0.11, 0.05, 18); cyl(g, M.blued, 0.025, 0.07, 0, 0.11, 0.2, 18, 0.017); cyl(g, M.blued, 0.021, 0.06, 0, 0.11, -0.1, 18, 0.016);  // scope tube + bells
    cyl(g, M.glass, 0.022, 0.003, 0, 0.11, 0.236); box(g, M.blued, 0.012, 0.03, 0.02, 0, 0.09, 0.0); box(g, M.blued, 0.012, 0.03, 0.02, 0, 0.09, 0.12);
    cyl(g, M.blued, 0.012, 0.02, 0, 0.135, 0.05, 10).rotation.x = 0; const turret = cyl(g, M.blued, 0.011, 0.02, 0.022, 0.11, 0.05, 10); turret.rotation.set(0, 0, Math.PI / 2);
    for (const s of [-1, 1]) { const leg = cyl(g, M.alu, 0.005, 0.16, s * 0.02, -0.04, 0.3); leg.rotation.set(0.2, 0, s * 0.25); }
    muzzle = 0.91; by = 0.055; fore = new THREE.Vector3(0, -0.01, 0.2);
  } else if (w.id === 'minigun') {               // M134-style: 6 rotating barrels, motor, feed chute, carry handle
    box(g, M.steel, 0.1, 0.1, 0.22, 0, 0.06, 0.02); cyl(g, M.steel, 0.045, 0.1, 0.07, 0.06, 0.0, 14);   // housing + motor
    spinner = new THREE.Group(); spinner.position.set(0, 0.06, 0.13); g.add(spinner);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl(spinner, M.blued, 0.009, 0.62, Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0.31, 10); }
    for (const z of [0.05, 0.3, 0.58]) cyl(spinner, M.steel, 0.042, 0.018, 0, 0, z, 16);
    box(g, M.poly, 0.03, 0.09, 0.03, 0, -0.03, 0.0); box(g, M.alu, 0.02, 0.02, 0.2, 0, 0.14, 0.05); box(g, M.alu, 0.02, 0.06, 0.02, 0, 0.11, 0.14); box(g, M.alu, 0.02, 0.06, 0.02, 0, 0.11, -0.04);
    box(g, M.od, 0.06, 0.05, 0.14, -0.08, 0.03, -0.02, 0.3);                                            // feed chute
    muzzle = 0.76; by = 0.06; fore = new THREE.Vector3(0, 0.14, 0.05);
  }
  const mz = new THREE.Object3D(); mz.position.set(0, by, muzzle); g.add(mz); g.userData.muzzle = mz;
  const ca = new THREE.Object3D(); ca.position.set(0.03, by - 0.01, Math.max(0.0, muzzle * 0.25)); g.add(ca); g.userData.charmAnchor = ca;
  if (spinner) g.userData.spinner = spinner;
  g.scale.setScalar(S); g.userData.fore = fore;   // fore is in meters (gun-local before scale)
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** Hand tools for the hotbar, same conventions as guns (grip at origin, blade/front along +Z, built in meters, scaled S). */
export function buildTool(id) {
  mats(); const g = new THREE.Group(); g.name = 'tool:' + id;
  let fore = new THREE.Vector3(0, -0.05, -0.02);
  if (id === 'knife') {                            // combat knife: black grip, guard, clip-point steel blade
    const blade = new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.22, metalness: 0.95 });
    cyl(g, M.poly, 0.014, 0.12, 0, 0, -0.01, 10, 0.016);
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.002, 4, 12), M.poly); r.position.set(0, 0, -0.06 + i * 0.022); g.add(r); }
    box(g, M.steel, 0.012, 0.05, 0.008, 0, 0, 0.055);
    prof(g, blade, [[0.06, -0.012], [0.2, -0.01], [0.235, 0.012], [0.2, 0.008], [0.16, 0.016], [0.06, 0.018]], 0.004);
    box(g, M.blued, 0.0045, 0.004, 0.13, 0, 0.012, 0.13);
    const m = new THREE.Object3D(); m.position.set(0, 0, 0.23); g.add(m); g.userData.muzzle = m;
  } else if (id === 'grenade') {                   // M67-style frag
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), M.od); body.scale.set(1, 1.08, 1); body.castShadow = true; g.add(body);
    cyl(g, M.steel, 0.012, 0.025, 0, 0.036, 0, 10).rotation.x = 0;
    box(g, M.steel, 0.008, 0.06, 0.012, 0.03, 0.02, 0);
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0018, 5, 12), M.steel); pin.position.set(-0.018, 0.045, 0); pin.rotation.y = Math.PI / 2; g.add(pin);
    const m = new THREE.Object3D(); g.add(m); g.userData.muzzle = m;
  } else {                                          // grab tool: empty gloved hand (nothing in it)
    const m = new THREE.Object3D(); g.add(m); g.userData.muzzle = m;
  }
  g.userData.fore = fore; g.userData.tool = id; g.scale.setScalar(S);
  return g;
}
