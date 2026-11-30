// Sandbox surgery table: lay a dummy on the table, straps swing closed, draw incisions on the torso with the scalpel
// (each stroke opens into a gaping cut), and once the torso is opened pull the organs out one at a time with the grab
// tool (heart, lungs, stomach, intestines, liver, kidneys). Pulled organs are loose meshes you can carry and drop
// anywhere; they bleed and stay until Clean Up. Gore off: the scalpel does nothing and no organs are shown.
import * as THREE from 'three';
import { buildOrgan } from './organs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
export const SURG = V(-10, 0, 8);
const TOP = 1.25;                     // table top height (game units)
const ORGANS = [                       // [kind, local position on the torso bone (soldier units), scale]
  ['heart', [0.03, 0.38, 0.06], 0.9], ['lungs', [0, 0.4, 0.04], 0.85], ['liver', [-0.07, 0.24, 0.07], 0.85],
  ['stomach', [0.06, 0.2, 0.07], 0.85], ['kidneys', [0, 0.14, 0.0], 0.8], ['intestines', [0, 0.08, 0.07], 0.8]];

function kidneys() {
  const g = new THREE.Group(); g.name = 'organ:kidneys'; g.userData.organ = 'kidneys';
  const m = new THREE.MeshStandardMaterial({ color: '#6b1d1a', roughness: 0.35 });
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), m); k.scale.set(0.7, 1.2, 0.55); k.position.x = s * 0.055; g.add(k); }
  return g;
}

export class Surgery {
  constructor(scene, fx, sound = () => {}) { this.scene = scene; this.fx = fx; this.sound = sound; this.group = null; this.patient = null; this.loose = []; this.cuts = []; this.stroke = null; }
  build() {
    const g = this.group = new THREE.Group(); g.name = 'surgery'; g.position.copy(SURG); this.scene.add(g);
    const steel = new THREE.MeshStandardMaterial({ color: '#b9c0c6', metalness: 0.85, roughness: 0.28 });
    const pad = new THREE.MeshStandardMaterial({ color: '#3d5b5a', roughness: 0.6 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2f33', metalness: 0.5, roughness: 0.5 });
    const box = (w, h, d, m, x, y, z, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    box(1.15, 0.08, 3.2, steel, 0, TOP - 0.04, 0); box(1.05, 0.06, 3.1, pad, 0, TOP + 0.03, 0);
    for (const x of [-0.45, 0.45]) for (const z of [-1.4, 1.4]) box(0.08, TOP - 0.08, 0.08, steel, x, (TOP - 0.08) / 2, z);
    box(0.9, 0.05, 2.9, dark, 0, 0.35, 0);                                     // lower shelf
    // instrument tray + overhead surgical lamp
    box(0.7, 0.04, 0.45, steel, 1.05, 1.35, 0.6); box(0.04, 1.33, 0.04, steel, 1.05, 0.67, 0.6);
    for (let i = 0; i < 5; i++) box(0.02, 0.012, 0.22, steel, 0.85 + i * 0.09, 1.38, 0.6);
    box(0.06, 3.6, 0.06, dark, -0.85, 1.8, -1.7); box(0.06, 0.06, 1.7, dark, -0.85, 3.6, -0.85);
    const lampM = new THREE.MeshStandardMaterial({ color: '#f6f4e8', emissive: '#fff6d8', emissiveIntensity: 0.9 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.18, 20), lampM); lamp.position.set(-0.5, 3.45, 0); g.add(lamp);
    const spot = new THREE.SpotLight('#fff3dc', 6, 7, 0.6, 0.5, 1.2); spot.position.set(-0.5, 3.35, 0); spot.target.position.set(0, TOP, 0); g.add(spot, spot.target);
    // three straps (chest, hips, knees): hinged on the -x edge, swing over the body when closed
    const strapM = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.7 }), buckleM = steel;
    this.straps = [-0.75, 0.05, 0.85].map((z) => {
      const hinge = new THREE.Group(); hinge.position.set(-0.55, TOP + 0.06, z); g.add(hinge);
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.02, 0.13), strapM); s.position.set(0.56, 0.0, 0); hinge.add(s);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.15), buckleM); b.position.set(1.1, 0, 0); hinge.add(b);
      hinge.rotation.z = 1.6; hinge.userData.k = 0; return hinge;
    });
    const label = document.createElement('canvas'); label.width = 256; label.height = 64; const c = label.getContext('2d'); c.fillStyle = '#e9f2f0'; c.font = '900 34px Trebuchet MS'; c.textAlign = 'center'; c.fillText('SURGERY', 128, 44);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(label), transparent: true })); sp.scale.set(2.2, 0.55, 1); sp.position.set(0, 4.1, 0); g.add(sp);
  }
  get busy() { return !!this.patient; }
  near(p) { return Math.hypot(p.x - SURG.x, p.z - SURG.z) < 2.2; }
  /** Lay dummy record d (from Sandbox) on the table and strap him down. */
  place(d) {
    if (!this.group) this.build(); if (this.patient) return false;
    const R = d.av.root; d.state = 'table'; d.av.strip?.(); d.v?.set?.(0, 0, 0);
    R.position.set(SURG.x, TOP + 0.24, SURG.z + 1.35); R.rotation.set(-Math.PI / 2, 0, 0);
    this.patient = { d, t: 0, len: 0, opened: false, organs: [] }; this.sound('clamp', R.position);
    return true;
  }
  update(dt, { firing, scalpel, eye, fwd }) {
    if (!this.group) return;
    const P = this.patient;
    for (const s of this.straps) { const want = P ? 1 : 0; s.userData.k += (want - s.userData.k) * Math.min(1, dt * (P ? 3.2 : 6)); s.rotation.z = 1.6 * (1 - s.userData.k); }
    if (P) {
      P.t += dt; const av = P.d.av, B = av.bones;
      av.pose(dt, { speed: 0, pitch: 0 });
      const st = Math.max(0, Math.sin(P.t * 7)) * (P.opened ? 0.05 : 0.18) * Math.min(1, P.t);   // struggles against the straps
      B.armL.rotation.set(-0.1 + st, 0, -0.12); B.armR.rotation.set(-0.1 - st * 0.7, 0, 0.12); B.foreL.rotation.set(-0.2 - st, 0, 0); B.foreR.rotation.set(-0.2, 0, 0);
      B.legL.rotation.set(st * 0.4, 0, 0); B.legR.rotation.set(-st * 0.3, 0, 0); B.shinL.rotation.set(0.05, 0, 0); B.shinR.rotation.set(0.05, 0, 0); B.head.rotation.set(0.1, Math.sin(P.t * 5) * 0.4 * (P.opened ? 0.2 : 1), 0);
      B.hips.position.y = 0.95; B.torso.rotation.set(0, 0, 0);
      if (scalpel) { if (firing) this._cut(eye, fwd, dt); else this.stroke = null; }
      // opened cuts widen over time
      for (const c of this.cuts) { if (!c.userData.w) continue; c.userData.k = Math.min(1, c.userData.k + dt * 1.6); c.scale.x = c.userData.w * (0.3 + c.userData.k * 0.7); }
    }
    for (const o of this.loose) this._physics(o, dt);
  }
  _hitTorso(eye, fwd) {
    const av = this.patient.d.av, rc = new THREE.Raycaster(eye, fwd.clone().normalize(), 0, 3.2);
    const hits = rc.intersectObjects([av.meshes.torso, av.meshes.abdomen].filter(Boolean), false);
    return hits[0] || null;
  }
  _cut(eye, fwd, dt) {
    if (!this.fx.gore) { if (!this._warned) { this._warned = true; this.onToast?.('Gore is off: the scalpel is disabled'); } return; }
    const h = this._hitTorso(eye, fwd); if (!h) { this.stroke = null; return; }
    const torso = this.patient.d.av.bones.torso, lp = torso.worldToLocal(h.point.clone());
    lp.z = Math.max(lp.z, 0.12);                        // keep cuts on the front of the chest/belly
    if (lp.y < 0.09) { if (lp.y < 0.03) { this.stroke = null; return; } lp.y = 0.09; }   // shorts are permanent: cuts stop at the waistband
    const s = this.stroke;
    if (s && s.distanceTo(lp) < 0.012) return;
    if (s && s.distanceTo(lp) < 0.25) {
      const mid = s.clone().add(lp).multiplyScalar(0.5), len = s.distanceTo(lp);
      const m = new THREE.Mesh(this._cutGeo ||= new THREE.BoxGeometry(1, 1, 1), this._cutM ||= new THREE.MeshStandardMaterial({ color: '#3a0303', roughness: 0.25, emissive: '#200000' }));
      m.position.copy(mid).setZ(mid.z + 0.012); m.lookAt(torso.localToWorld(lp.clone()).sub(torso.getWorldPosition(V())).add(torso.getWorldPosition(V())));
      m.quaternion.setFromUnitVectors(V(0, 1, 0), lp.clone().sub(s).normalize());
      m.scale.set(0.022, len + 0.01, 0.01); m.userData.k = 0; m.userData.w = 0.022;
      // gaping edges: two pink-red flesh lips either side
      const lipM = this._lipM ||= new THREE.MeshStandardMaterial({ color: '#a8333a', roughness: 0.4 });
      for (const sx of [-1, 1]) { const l = new THREE.Mesh(this._cutGeo, lipM); l.position.set(sx * 0.7, 0, 0.3); l.scale.set(0.45, 1, 0.9); m.add(l); }
      torso.add(m); this.cuts.push(m); this.patient.len += len;
      const wp = h.point; this.fx.spray?.(wp, V(0, 1, 0), 3); if (Math.random() < 0.3) this.fx.droplet?.(wp);
      if (!this.patient.opened && this.patient.len > 0.32) this._open();
    }
    if (!s || s.distanceTo(lp) >= 0.012) { this.stroke = lp; if (!this._sliceT || performance.now() - this._sliceT > 260) { this._sliceT = performance.now(); this.sound('slice', h.point); } }
  }
  _open() {
    const P = this.patient, torso = P.d.av.bones.torso; P.opened = true;
    // body cavity: dark wet opening over the front, organs nested inside it
    const cav = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a0606', roughness: 0.2, side: THREE.DoubleSide }));
    cav.rotation.x = Math.PI / 2; cav.scale.set(0.95, 0.35, 1.7); cav.position.set(0, 0.25, 0.135); torso.add(cav); this.cuts.push(cav);
    for (const [kind, p, s] of ORGANS) {
      const o = kind === 'kidneys' ? kidneys() : buildOrgan(kind); o.scale.multiplyScalar(s * 0.75); o.position.set(p[0], p[1], 0.13 + (p[2] - 0.04) * 0.5); torso.add(o); o.userData.organ = kind; P.organs.push(o);
    }
    const w = torso.getWorldPosition(V()); this.fx.pool?.(w.x, TOP + 0.3, w.z, 0.7, 120); this.fx.splatter?.(w.clone().setY(w.y + 0.2), V(0, 1, 0), 8, 1);
    this.onToast?.('Torso opened: use the Grab tool to pull organs out');
    this.sound('sever', w);
  }
  /** Grab tool: pull the organ nearest the crosshair out of an opened patient, or pick a loose one up. */
  grab(eye, fwd) {
    let best = null, bd = 0.97, from = null;
    const consider = (o, list) => { const w = o.getWorldPosition(V()), to = w.sub(eye), d = to.length(); if (d > 3.4) return; const dot = to.normalize().dot(fwd); if (dot > bd) { bd = dot; best = o; from = list; } };
    if (this.patient?.opened) for (const o of this.patient.organs) consider(o, 'body');
    for (const o of this.loose) consider(o, 'loose');
    if (!best) return null;
    if (from === 'body') {
      this.patient.organs.splice(this.patient.organs.indexOf(best), 1);
      this.scene.attach(best); this.fx.mess?.add(best); this.loose.push(best);
      const w = best.getWorldPosition(V()); this.fx.splatter?.(w, V(0, 1, 0), 6, 0.9); this.fx.spray?.(w, V(0, 1, 0), 8); this.sound('hit', w);
      best.userData.drip = 4;
    }
    best.userData.held = true; best.userData.v = V(); return best;
  }
  carry(o, eye, fwd) { o.position.copy(eye).addScaledVector(fwd, 1.1).add(V(0, -0.35, 0)); o.rotation.y += 0.02; }
  drop(o, v) { o.userData.held = false; o.userData.v = v.clone(); o.userData.rest = false; }
  _physics(o, dt) {
    const u = o.userData; if (u.held) { if (u.drip > 0 && Math.random() < dt * 6) this.fx.droplet?.(o.getWorldPosition(V())); return; }
    if (u.rest) return;
    u.v.y -= 20 * dt; o.position.addScaledVector(u.v, dt); o.rotation.x += u.v.z * dt * 2; o.rotation.z -= u.v.x * dt * 2;
    const fy = this.fx.floorY(o.position.x, o.position.y + 0.3, o.position.z) + 0.05;
    if (o.position.y < fy) { o.position.y = fy; if (Math.abs(u.v.y) > 3) { this.sound('squish', o.position); this.fx.pool?.(o.position.x, fy, o.position.z, 0.35, 120); } u.v.y = -u.v.y * 0.15; u.v.x *= 0.5; u.v.z *= 0.5; if (u.v.length() < 0.4) u.rest = true; }
    if (u.drip > 0) { u.drip -= dt; if (Math.random() < dt * 5) this.fx.droplet?.(o.getWorldPosition(V())); }
  }
  /** Release the patient (dies/removed) and clear cuts; loose organs too when `all`. */
  clear(all = true) {
    for (const c of this.cuts) c.parent?.remove(c); this.cuts = []; this.stroke = null;
    if (this.patient) { for (const o of this.patient.organs) o.parent?.remove(o); this.patient = null; }
    if (all) { for (const o of this.loose) { this.scene.remove(o); this.fx.mess?.delete(o); } this.loose = []; }
  }
  release() { const d = this.patient?.d; this.clear(false); return d; }
}
