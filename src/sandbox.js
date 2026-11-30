// Walkable SANDBOX map machines + soldier dummies (client-side; the player walks the map through the normal game loop).
// Machines: CRUSHER (press), SHREDDER pit (two counter-rotating toothed rollers in a steel housing: grinds a soldier
// from the feet up, chunks/blood/organs spray out), TENTACLE rig (4 mechanical tentacles grab the arms, then the legs,
// lift him and stretch him until he tears in half at the waist). Gore off: poof, no tearing.
import * as THREE from 'three';
import { Surgery, SURG } from './surgery.js';
import { Devices, STAB, SAW, CAGE } from './devices.js';
import { Mega } from './mega.js';
import { Soldier, S as BODY } from './soldier.js';
import { SB, MAPS } from '../shared/maps.js';
import { rayAABB, playerBox } from '../shared/physics.js';
import { mapAABBs } from '../shared/maps.js';
import { hitZone, LIMB_OF } from '../shared/sim.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildOrgan, buildGutStrand } from './organs.js';
import { hazardTexture } from './sandboxWorld.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const SHRED = V(SB.shred[0], 0, SB.shred[1]), CRUSH = V(SB.crush[0], 0, SB.crush[1]), TENT = V(SB.tent[0], 0, SB.tent[1]);
const NIP = -1.3, PLAT = 0.4, PIT = SB.pit.half;
// Tentacle-machine beats, synced to Colin's voice line (public/sounds/tentacle-voice.mp3, 8.1 s; faster-whisper timings)
export const VOICE_CUES = [[0.0, 2.22, 'Wait, what are you doing with me in here?'], [2.86, 4.68, 'Wait, what? What am I doing?'], [5.14, 5.54, 'Stop!'], [6.56, 7.62, 'Ow, that hurts!']];
export const TENT_BEATS = { approach: 0.6, arms: 2.86, legs: 5.14, lift: 5.5, liftEnd: 6.6, strain: 6.56, tear: 11.2, drop: 12.4, done: 15.5 };
const MAT = (o) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.55, ...o });

/** One mechanical tentacle: base fixed, tip steered to a target; body = cubic Bezier sampled into instanced segments. */
class Tentacle {
  constructor(base, inward, segMesh, jointMesh, idx, nSeg) {
    this.base = base.clone(); this.inward = inward.clone().normalize(); this.idx = idx; this.n = nSeg; this.segMesh = segMesh; this.jointMesh = jointMesh;
    this.tip = base.clone().add(V(0, -2.2, 0)).addScaledVector(this.inward, 1.2); this.target = this.tip.clone(); this.grip = 0; this.wiggle = 1; this.speed = 3;
    this.claw = new THREE.Group(); this.fingers = [];
    const cm = MAT({ color: '#2b2e33', roughness: 0.4, metalness: 0.8 }), tipM = MAT({ color: '#b8bec6', roughness: 0.3, metalness: 0.9 });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.18, 12), cm); this.claw.add(hub);
    for (let k = 0; k < 3; k++) {
      const f = new THREE.Group(); f.rotation.y = k / 3 * Math.PI * 2; this.claw.add(f);
      const hinge = new THREE.Group(); hinge.position.set(0.09, -0.08, 0); f.add(hinge);
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.06), cm); a.position.y = -0.13; hinge.add(a);
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), tipM); b.position.set(-0.03, -0.3, 0); b.rotation.z = -0.6; hinge.add(b);
      this.fingers.push(hinge);
    }
    this.claw.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.pts = Array.from({ length: nSeg + 1 }, () => V());
  }
  update(dt, t) {
    const k = Math.min(1, dt * this.speed); this.tip.lerp(this.target, k);
    const B = this.base, T = this.tip, L = B.distanceTo(T);
    const c1 = B.clone().add(V(0, -1, 0).multiplyScalar(L * 0.45)).addScaledVector(this.inward, L * 0.15);
    const c2 = T.clone().add(V(0, 1, 0).multiplyScalar(L * 0.25)).addScaledVector(this.inward, -L * 0.25);
    const side = V().crossVectors(this.inward, V(0, 1, 0)).normalize();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(), up = V(0, 1, 0), dir = V(), mid = V();
    for (let i = 0; i <= this.n; i++) {
      const u = i / this.n, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
      const p = this.pts[i].set(0, 0, 0).addScaledVector(B, a).addScaledVector(c1, b).addScaledVector(c2, c).addScaledVector(T, d);
      const w = Math.sin(u * Math.PI) * this.wiggle * 0.35;   // living sway, zero at base and tip
      p.addScaledVector(side, Math.sin(t * 1.7 + u * 5 + this.idx * 1.9) * w).addScaledVector(this.inward, Math.cos(t * 1.3 + u * 4 + this.idx) * w * 0.6);
    }
    for (let i = 0; i < this.n; i++) {
      const p0 = this.pts[i], p1 = this.pts[i + 1]; dir.subVectors(p1, p0); const len = dir.length(); dir.normalize();
      mid.addVectors(p0, p1).multiplyScalar(0.5); q.setFromUnitVectors(up, dir); const r = 0.2 - 0.1 * (i / this.n);
      m.compose(mid, q, sc.set(r / 0.2, len, r / 0.2)); this.segMesh.setMatrixAt(this.idx * this.n + i, m);
      m.compose(p0, q, sc.set(r / 0.2 * 1.12, r / 0.2 * 1.12, r / 0.2 * 1.12)); this.jointMesh.setMatrixAt(this.idx * this.n + i, m);
    }
    const last = this.pts[this.n], prev = this.pts[this.n - 1];
    this.claw.position.copy(last); this.claw.quaternion.setFromUnitVectors(V(0, -1, 0), dir.subVectors(last, prev).normalize());
    for (const f of this.fingers) f.rotation.z = 0.7 - this.grip * 0.95;
  }
}

export class Sandbox {
  constructor(scene, fx, { onSubtitle = () => {}, playVoice = () => null, playVoice2 = () => null, sound = () => {} } = {}) {
    this.scene = scene; this.fx = fx; this.group = null; this.dummies = []; this.busy = { shred: false, crush: false, tent: false }; this.n = 0; this.t = 0;
    this.onSubtitle = onSubtitle; this.playVoice = playVoice; this.playVoice2 = playVoice2; this.devices = new Devices(this); this.mega = new Mega(this); this.sound = sound; this.surgery = new Surgery(scene, fx, (k, p) => this.sound(k, p)); this.clip = []; this.grind = null; this.rig = null;
  }
  get map() { return MAPS.sandbox_map; }
  // ---------------- build ----------------
  build() {
    const g = this.group = new THREE.Group(); g.name = 'sandbox-machines';
    const steel = MAT({ color: '#7d8794' }), dark = MAT({ color: '#33373d' }), warn = MAT({ map: hazardTexture(3), metalness: 0.2 }), blue = MAT({ color: '#3f6f9e', roughness: 0.45 });
    this.buildShredder(g, steel, dark, warn, blue);
    this.buildCrusher(g, steel, dark, warn);
    this.buildRig(g, steel, dark, warn);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(g);
  }
  buildShredder(g, steel, dark, warn, blue) {
    const sh = new THREE.Group(); sh.position.copy(SHRED); g.add(sh); this.shredder = sh;
    const D = SB.pit.depth, wallM = MAT({ color: '#7b828a', roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide, emissive: '#1a1c20' });
    for (const [x, z, ry] of [[0, -PIT, 0], [0, PIT, 0], [-PIT, 0, Math.PI / 2], [PIT, 0, Math.PI / 2]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * PIT, D), wallM); w.position.set(x, -D / 2, z); w.rotation.y = ry; sh.add(w); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * PIT, 2 * PIT), MAT({ color: '#2a2224', roughness: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -D + 0.01; sh.add(floor);
    // grate under the rollers
    for (let i = -6; i <= 6; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2 * PIT), dark); bar.position.set(i * 0.26, -2.35, 0); sh.add(bar); }
    for (const z of [-1, 0, 1]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * PIT, 0.08, 0.06), dark); bar.position.set(0, -2.35, z * 1.1); sh.add(bar); }
    // housing: hopper lip + side cheeks holding the roller axles
    for (const [x, z, w, d] of [[0, -PIT - 0.15, 2 * PIT + 0.6, 0.3], [0, PIT + 0.15, 2 * PIT + 0.6, 0.3], [-PIT - 0.15, 0, 0.3, 2 * PIT], [PIT + 0.15, 0, 0.3, 2 * PIT]]) { const lip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), warn); lip.position.set(x, 0.04, z); sh.add(lip); }
    for (const z of [-PIT + 0.12, PIT - 0.12]) { const cheek = new THREE.Mesh(new THREE.BoxGeometry(2 * PIT - 0.05, 1.3, 0.22), steel); cheek.position.set(0, NIP, z); sh.add(cheek); }
    // two counter-rotating toothed rollers (merged geometry each)
    this.rollers = [];
    for (const s of [-1, 1]) {
      const geos = [new THREE.CylinderGeometry(0.36, 0.36, 2 * PIT - 0.5, 18).rotateX(Math.PI / 2)];
      for (let disc = 0; disc < 9; disc++) {
        const z = -PIT + 0.4 + disc * ((2 * PIT - 0.8) / 8);
        geos.push(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16).rotateX(Math.PI / 2).translate(0, 0, z));
        for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + disc * 0.45; const tooth = new THREE.BoxGeometry(0.1, 0.2, 0.1); tooth.translate(0, 0.08, 0); tooth.rotateZ(a - Math.PI / 2 + 0.35); const t2 = tooth.translate(Math.cos(a) * 0.42, Math.sin(a) * 0.42, z); geos.push(t2); }
      }
      const r = new THREE.Mesh(mergeGeometries(geos.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k); return n; })), MAT({ color: '#8d959e', roughness: 0.35, metalness: 0.85 }));
      r.position.set(s * 0.5, NIP, 0); r.userData.dir = s; sh.add(r); this.rollers.push(r);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2 * PIT + 0.4, 10).rotateX(Math.PI / 2), dark); axle.position.set(s * 0.5, NIP, 0); sh.add(axle);
    }
    // motor housing (west, collides via map box) + drive shaft + vents + warning light
    const motor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 2.8), blue); motor.position.set(-PIT - 1.35, 0.95, 0); sh.add(motor);
    for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 1.8), dark); v.position.set(-PIT - 0.59, 0.6 + i * 0.18, 0); sh.add(v); }
    const fly = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 20).rotateZ(Math.PI / 2), dark); fly.position.set(-PIT - 1.35, 1.3, -1.5); sh.add(fly); this.fly = fly;
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff6a00', emissive: '#ff3a00', emissiveIntensity: 0.3 })); this.lamp.position.set(-PIT - 1.35, 2.0, 0); sh.add(this.lamp);
    // guard rail (posts + 2 rails + toe board), collides via map boxes
    const r = PIT + 0.35, railM = MAT({ color: '#f2c230', roughness: 0.5, metalness: 0.3 });
    for (const [x, z, w, d] of [[0, -r, 2 * r, 0.06], [0, r, 2 * r, 0.06], [-r, 0, 0.06, 2 * r], [r, 0, 0.06, 2 * r]]) {
      for (const y of [0.75, 1.42]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(w || 0.06, 0.06, d || 0.06), railM); bar.position.set(x, y, z); sh.add(bar); }
      const toe = new THREE.Mesh(new THREE.BoxGeometry(w > 0.1 ? w : 0.04, 0.18, d > 0.1 ? d : 0.04), warn); toe.position.set(x, 0.09, z); sh.add(toe);
    }
    for (const x of [-r, 0, r]) for (const z of [-r, 0, r]) if (Math.abs(x) === r || Math.abs(z) === r) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.45, 6), railM); post.position.set(x, 0.725, z); sh.add(post); }
    this.label(sh, 'SHREDDER', 3.0);
  }
  buildCrusher(g, steel, dark, warn) {
    const cr = new THREE.Group(); cr.position.copy(CRUSH); g.add(cr);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3), dark); base.position.y = 0.05; cr.add(base);
    for (const x of [-1.6, 1.6]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6, 0.35), steel); post.position.set(x, 3, 0); cr.add(post); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.6), steel); beam.position.y = 6.1; cr.add(beam);
    this.piston = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 10), MAT({ color: '#c9d1db', roughness: 0.2, metalness: 0.9 })); cr.add(this.piston);
    this.press = new THREE.Group(); cr.add(this.press);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.6, 2.9), MAT({ color: '#55606d' })); this.press.add(plate);
    const pw = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.14, 2.92), warn); pw.position.y = -0.24; this.press.add(pw);
    this.pressY = 5.2; this.setPress(this.pressY);
    this.label(cr, 'CRUSHER', 6.9);
  }
  buildRig(g, steel, dark, warn) {
    const rig = new THREE.Group(); rig.position.copy(TENT); g.add(rig); this.rigGroup = rig;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(6.2, PLAT, 6.2), MAT({ color: '#3b3f45', roughness: 0.55 })); plat.position.y = PLAT / 2; rig.add(plat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 40), MAT({ color: '#c21d1d', emissive: '#3a0000', roughness: 0.4 })); ring.rotation.x = -Math.PI / 2; ring.position.y = PLAT + 0.01; rig.add(ring);
    const grateM = MAT({ color: '#25282c' }); for (let i = -4; i <= 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 1.8), grateM); b.position.set(i * 0.2, PLAT + 0.012, 0); rig.add(b); }
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.4, 0.5), MAT({ color: '#4a4f57' })); p.position.set(a * 2.75, 3.2, b * 2.75); rig.add(p);
      const hz = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.52), warn); hz.position.set(a * 2.75, 0.65, b * 2.75); rig.add(hz);
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.7, 14), dark); housing.position.set(a * 2.45, 5.9, b * 2.45); rig.add(housing);
    }
    for (const [x, z, w, d] of [[0, -2.75, 6, 0.35], [0, 2.75, 6, 0.35], [-2.75, 0, 0.35, 6], [2.75, 0, 0.35, 6]]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), steel); beam.position.set(x, 6.45, z); rig.add(beam); }
    // tentacles (instanced segments + joint rings): 0,1 back pair grab the arms, 2,3 front pair grab the legs
    const N = 16, segGeo = new THREE.CylinderGeometry(0.2, 0.2, 1, 12, 1), jointGeo = new THREE.TorusGeometry(0.17, 0.05, 6, 14).rotateX(Math.PI / 2);
    const segM = MAT({ color: '#5d646d', roughness: 0.35, metalness: 0.8 }), jM = MAT({ color: '#22252a', roughness: 0.4, metalness: 0.7 });
    this.segMesh = new THREE.InstancedMesh(segGeo, segM, 4 * N); this.jointMesh = new THREE.InstancedMesh(jointGeo, jM, 4 * N);
    this.segMesh.castShadow = this.jointMesh.castShadow = true; this.segMesh.frustumCulled = this.jointMesh.frustumCulled = false;
    g.add(this.segMesh, this.jointMesh);
    this.tentacles = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => {
      const base = TENT.clone().add(V(a * 2.45, 5.55, b * 2.45)), t = new Tentacle(base, V(-a, 0, -b), this.segMesh, this.jointMesh, i, N);
      g.add(t.claw); return t;
    });
    this.label(rig, 'TENTACLE MACHINE', 7.3, 5);
  }
  label(parent, text, y, w = 3.6) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 96; const x = c.getContext('2d');
    x.font = '900 64px Trebuchet MS, sans-serif'; x.textAlign = 'center'; x.lineWidth = 10; x.strokeStyle = '#14244a'; x.strokeText(text, 384, 72); x.fillStyle = '#ffd34d'; x.fillText(text, 384, 72);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(w * 1.5, w * 1.5 / 8, 1); s.position.y = y; parent.add(s);
  }
  setPress(y) { this.press.position.y = y + 0.3; const top = 5.85; this.piston.scale.y = Math.max(0.01, top - (y + 0.6)); this.piston.position.y = (top + y + 0.6) / 2; }

  // ---------------- lifecycle ----------------
  enter(near = V(0, 0, 14)) { if (!this.group) { this.build(); if (this.surgery.enabled !== false) this.surgery.build(); this.devices.build(); this.mega.build(); } if (this.surgery.group) this.surgery.group.visible = true; this.group.visible = true; this.devices.group.visible = true; this.mega.group.visible = true; while (this.dummies.length < 3) this.spawn(false, near); }
  exit() { this.resetMachines(); if (this.devices.group) this.devices.group.visible = false; if (this.mega.group) this.mega.group.visible = false; this.surgery.clear(); if (this.surgery.group) this.surgery.group.visible = false; for (const d of this.dummies) this.scene.remove(d.av.root); this.dummies = []; this.fx.cleanUp(); if (this.group) this.group.visible = false; }
  free(d) { return d.state === 'idle' || d.state === 'wander'; }
  spawn(moving = false, near = null) {
    const av = new Soldier({ team: this.n++ % 2 }); const c = near || V(0, 0, 14);
    let p = null; for (let k = 0; k < 20 && !p; k++) { const a = Math.random() * Math.PI * 2, r = rand(2.5, 5), q = V(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r); if (this.clear(q)) p = q; }
    av.root.position.copy(p || V(0, 0, 10)); av.root.rotation.y = Math.random() * 6.28; this.scene.add(av.root);
    const d = { av, state: moving ? 'wander' : 'idle', moving, t: 0, goal: null }; this.dummies.push(d); return d;
  }
  /** true if a dummy could stand at p (inside the walls, not in a box, not near a machine). */
  clear(p, margin = 0.6) {
    if (p.x < -30 || p.x > 94 || Math.abs(p.z) > 30) return false;
    for (const b of mapAABBs(this.map)) if (p.x > b.minX - margin && p.x < b.maxX + margin && p.z > b.minZ - margin && p.z < b.maxZ + margin && b.maxY > 0.5 && b.minY < 2) return false;
    const dz = this.devices.zoneAt(p); if (dz === 'stab' || dz === 'saw') return false;
    if (Math.abs(p.x - STAB.x) < 2.6 && Math.abs(p.z - STAB.z) < 2.2) return false;
    if (p.distanceTo(SHRED) < 3.2 || p.distanceTo(CRUSH) < 2.4 || p.distanceTo(TENT) < 4) return false;
    return true;
  }
  /** Grab tool: nearest free dummy in front of the eye (within reach). */
  grabNear(eye, fwd, reach = 4.2) {
    let best = null, bd = reach; const f = fwd.clone().setY(0).normalize();
    for (const d of this.dummies) {
      if (!this.free(d) && d.state !== 'thrown') continue;
      const c = d.av.root.position.clone().setY(d.av.root.position.y + 1.3), to = c.clone().sub(eye), dist = to.length(), flat = to.setY(0).normalize();
      if (dist < bd && flat.dot(f) > 0.35) { bd = dist; best = d; }
    }
    if (best) { best.state = 'held'; best.vel = V(); best.av.root.rotation.set(0, best.av.root.rotation.y, 0); }
    return best;
  }
  /** Carry: the dummy dangles by the collar 1.7 units in front of the eye (follows where you look). */
  carry(d, eye, fwd, yaw, dt) {
    const R = d.av.root, hold = eye.clone().addScaledVector(fwd, 1.9).add(V(0, -1.95, 0));
    hold.y = Math.max(this.groundAt(hold) + 0.05, hold.y);
    const prev = R.position.clone(); R.position.lerp(hold, Math.min(1, dt * 14));
    d.vel = R.position.clone().sub(prev).divideScalar(Math.max(dt, 1 / 60));
    R.rotation.set(Math.sin(this.t * 5) * 0.08, yaw, Math.sin(this.t * 3.3) * 0.08);   // facing you, kicking
  }
  throwIt(d, vel) { if (d.state !== 'held') return; d.state = 'thrown'; d.vel = vel.clone(); d.spinV = V(rand(-5, 5), 0, rand(-5, 5)); }
  drop(d) { this.throwIt(d, V(0, 0.5, 0)); }
  groundAt(p) { return this.fx.floorY(p.x, Math.max(p.y, 0) + 1.5, p.z); }
  /** Quick buttons: send a free dummy straight into a machine. */
  feed(which) {
    if (this.busy[which === 'tent' ? 'tent' : which]) return false;
    const d = this.dummies.find(x => this.free(x)) || this.spawn(false);
    const to = which === 'shred' ? SHRED.clone().add(V(0, 0.2, 0)) : which === 'crush' ? CRUSH.clone().add(V(0, 0.1, 0)) : TENT.clone().add(V(0, PLAT, 0));
    d.state = 'flyTo'; d.t = 0; d.from = d.av.root.position.clone(); d.to = to; d.which = which; return true;
  }
  shred() { return this.feed('shred'); }
  crush() { return this.feed('crush'); }
  tentacle() { return this.feed('tent'); }
  /** Put a free dummy on the surgery table (strapped down). */
  /** New devices: STAB rig, BLADE SAW, MONSTER CAGE (src/devices.js). */
  device(which) { if (!this.devices.group || this.devices.busy(which)) return false; const d = this.dummies.find(x => this.free(x)) || this.spawn(false); return this.devices.start(which, d); }
  /** MEGA MACHINE: a free dummy goes onto the LOAD deck. */
  megaRun() { if (!this.mega.group || this.mega.busy) return false; const d = this.dummies.find(x => this.free(x)) || this.spawn(false); return this.mega.start(d); }
  stab() { return this.device('stab'); }
  saw() { return this.device('saw'); }
  cage() { return this.device('cage'); }
  surg() { if (this.surgery.busy) return false; const d = this.dummies.find(x => this.free(x)) || this.spawn(false); return this.surgery.place(d); }
  resetMachines() {
    this.devices.reset(); this.mega.reset();
    if (this.grind) { this.scene.remove(this.grind.d.av.root); this.grind = null; }
    if (this.rig) { for (const o of this.rig.extra || []) o.parent?.remove(o); this.scene.remove(this.rig.d.av.root); this.rig.top && this.scene.remove(this.rig.top); this.rig = null; this.onSubtitle(null); this.rigVoice?.stop?.(); }
    this.after = null; if (this.press) this.setPress(5.2);
    this.busy = { shred: false, crush: false, tent: false };
    for (const t of this.tentacles || []) { t.grip = 0; t.wiggle = 1; t.speed = 3; }
  }
  cleanUp() { this.resetMachines(); this.surgery.clear(); this.dummies = this.dummies.filter(d => { if (this.free(d) || d.state === 'held') return true; this.scene.remove(d.av.root); return false; }); this.fx.cleanUp(); }

  // ---------------- per-frame ----------------
  update(dt) {
    this.t += dt;
    const grinding = !!this.grind;
    for (const r of this.rollers || []) r.rotation.z += dt * (grinding ? 11 : 4) * r.userData.dir;
    if (this.fly) this.fly.rotation.x += dt * (grinding ? 14 : 5);
    if (this.lamp) this.lamp.material.emissiveIntensity = grinding || this.busy.tent ? 0.6 + 0.6 * Math.sin(this.t * 12) : 0.3;
    for (const d of [...this.dummies]) {
      // thrown or dropped onto the surgery table -> strapped down
      if (d.state === 'thrown' && this.surgery.group && !this.surgery.busy && this.surgery.near(d.av.root.position) && d.av.root.position.y < 2.6) { this.surgery.place(d); continue; }
      this.updateDummy(d, dt);
    }
    if (this.after) this.updatePress(dt);
    if (this.grind) this.updateGrind(dt);
    this.updateRig(dt);
    if (this.devices.group) this.devices.update(dt);
    if (this.mega.group) this.mega.update(dt);
  }
  updateDummy(d, dt) {
    const R = d.av.root; d.t += dt;
    if (d.state === 'table') return;                       // posed by the surgery table
    if (d.state === 'idle') { d.av.pose(dt, { speed: 0, pitch: 0 }); return; }
    if (d.state === 'wander') {
      if (!d.goal || R.position.distanceTo(d.goal) < 0.5 || d.t > 8) { d.t = 0; for (let k = 0; k < 10; k++) { const q = R.position.clone().add(V(rand(-8, 8), 0, rand(-8, 8))); if (this.clear(q)) { d.goal = q; break; } } }
      if (!d.goal) { d.av.pose(dt, { speed: 0 }); return; }
      const dir = d.goal.clone().sub(R.position).setY(0).normalize(), next = R.position.clone().addScaledVector(dir, dt * 3.2);
      if (!this.clear(next, 0.3)) { d.goal = null; d.av.pose(dt, { speed: 0 }); return; }
      R.position.copy(next); R.rotation.set(0, Math.atan2(dir.x, dir.z), 0); d.av.pose(dt, { speed: 1, pitch: 0 });
      if (this.devices.group && this.devices.zoneAt(R.position) === 'cage' && !this.devices.busy('cage')) this.devices.start('cage', d);
      else if (this.mega.group && this.mega.zoneAt(R.position) && !this.mega.busy) this.mega.start(d);
      return;
    }
    if (d.state === 'held') { d.av.pose(dt, { speed: 0.9, pitch: 0, air: true }); this.flail(d.av, 1); return; }
    if (d.state === 'thrown') {
      d.vel.y -= 20 * dt; const prev = R.position.clone(); R.position.addScaledVector(d.vel, dt); R.rotation.x += d.spinV.x * dt; R.rotation.z += d.spinV.z * dt;
      // walls / boxes: bounce back horizontally
      for (const b of mapAABBs(this.map)) if (R.position.x > b.minX - 0.3 && R.position.x < b.maxX + 0.3 && R.position.z > b.minZ - 0.3 && R.position.z < b.maxZ + 0.3 && R.position.y + 0.8 < b.maxY && R.position.y + 2 > b.minY && !(prev.y >= b.maxY - 0.05)) { R.position.x = prev.x; R.position.z = prev.z; d.vel.x *= -0.3; d.vel.z *= -0.3; }
      d.av.pose(dt, { speed: 0.8, air: true }); this.flail(d.av, 1);
      const inPit = Math.abs(R.position.x - SHRED.x) < PIT - 0.2 && Math.abs(R.position.z - SHRED.z) < PIT - 0.2;
      if (inPit && R.position.y < -0.3) return this.startGrind(d);
      const fy = this.groundAt(R.position);
      if (R.position.y <= fy && d.vel.y <= 0) {
        R.position.y = fy; R.rotation.set(0, R.rotation.y, 0);
        if (Math.abs(R.position.x - CRUSH.x) < 1.4 && Math.abs(R.position.z - CRUSH.z) < 1.4 && !this.busy.crush) return this.startPress(d);
        if (R.position.distanceTo(TENT.clone().setY(PLAT)) < 2.9 && fy > 0.3 && !this.busy.tent) return this.startRig(d);
        const dz = this.devices.group && this.devices.zoneAt(R.position); if (dz && !this.devices.busy(dz)) return void this.devices.start(dz, d);
        if (this.mega.group && this.mega.zoneAt(R.position) && !this.mega.busy) return void this.mega.start(d);
        const sp = d.vel.length();
        if (this.fx.gore && sp > 14) { this.fx.splatter(R.position.clone().setY(R.position.y + 0.5), d.vel.clone().setY(0.3).normalize(), 6, 1); this.sound('hit', R.position); }
        d.state = d.moving ? 'wander' : 'idle'; d.goal = null; d.t = 0;
      }
      return;
    }
    if (d.state === 'flyTo') {           // quick-button arc into a machine
      const k = Math.min(1, d.t / 1.0); R.position.lerpVectors(d.from, d.to, k); R.position.y += Math.sin(k * Math.PI) * 3.5; R.rotation.x = Math.sin(k * Math.PI) * 0.8;
      d.av.pose(dt, { speed: 0.8, air: true }); this.flail(d.av, 1);
      if (k >= 1) { R.rotation.set(0, R.rotation.y, 0); if (d.which === 'shred') this.startGrind(d); else if (d.which === 'crush') this.startPress(d); else this.startRig(d); }
    }
  }
  flail(av, k) { const B = av.bones, t = this.t * 9 + av.root.id; B.armL.rotation.set(-1.9 + Math.sin(t) * 0.6 * k, 0, -0.4); B.armR.rotation.set(-1.9 + Math.cos(t * 1.1) * 0.6 * k, 0, 0.4); B.foreL.rotation.set(-0.6, 0, 0); B.foreR.rotation.set(-0.6, 0, 0); }
  take(d) { const i = this.dummies.indexOf(d); if (i >= 0) this.dummies.splice(i, 1); }

  // ---------------- crusher ----------------
  startPress(d) { this.busy.crush = true; this.take(d); d.av.root.position.set(CRUSH.x, 0.1, CRUSH.z); d.av.root.rotation.set(0, d.av.root.rotation.y, 0); this.pressing = { d, t: 0 }; this.after = { t: -1 }; }
  updatePress(dt) {
    const a = this.after, P = this.pressing; a.t += dt;
    const top = 5.2, low = 0.1 + 3.2 * 0.14;
    if (P) { P.t += dt; P.d.av.pose(dt, { speed: 0 }); this.flail(P.d.av, 0.6); const k = Math.min(1, P.t / 0.45); this.setPress(top - (top - 3.3) * k * k); if (k >= 1) { this.fx.crush(P.d.av, { dur: 0.12 }); this.sound('squish', CRUSH); this.pressing = null; a.t = 0; } return; }
    if (a.t < 0.12) this.setPress(3.3 - (3.3 - low) * (a.t / 0.12));
    else if (a.t < 1.2) this.setPress(low);
    else if (a.t < 2.4) this.setPress(low + (5.2 - low) * ((a.t - 1.2) / 1.2));
    else { this.setPress(5.2); this.after = null; this.busy.crush = false; }
  }

  // ---------------- shredder: progressive grind from the feet up ----------------
  startGrind(d) {
    this.take(d);
    if (!this.fx.gore) { this.fx.poof(SHRED.clone().add(V(0, 0.5, 0))); this.scene.remove(d.av.root); return; }
    if (this.grind) { this.scene.remove(d.av.root); this.fx.shred(d.av, V(0, 1, 0), { origin: SHRED.clone() }); return; }   // already busy: classic burst
    this.busy.shred = true;
    const R = d.av.root; R.position.set(SHRED.x + rand(-0.1, 0.1), NIP + 0.55, SHRED.z + rand(-0.3, 0.3)); R.rotation.set(0, rand(0, 6.28), 0);
    const plane = new THREE.Plane(V(0, 1, 0), -NIP);
    R.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); for (const m of [].concat(o.material)) { m.clippingPlanes = [plane]; m.clipShadows = true; } } });
    const capM = new THREE.MeshStandardMaterial({ color: '#8a0e10', roughness: 0.35, emissive: '#2a0000' });
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), capM); cap.rotation.x = -Math.PI / 2; cap.position.set(R.position.x, NIP + 0.02, R.position.z); cap.scale.set(1, 0.55, 1); this.scene.add(cap); this.fx.mess.add(cap);
    this.grind = { d, t: 0, emit: 0, done: new Set(), cap, plane };
    this.sound('grind', SHRED);
  }
  updateGrind(dt) {
    const G = this.grind, R = G.d.av.root, fx = this.fx; G.t += dt;
    const eaten = Math.min(2.9, Math.max(0, G.t - 0.25) * 0.62);           // units of body below the nip
    R.position.y = NIP + 0.55 - Math.min(0.55, G.t * 2) - eaten + (Math.random() - 0.5) * 0.04;
    R.position.x += (Math.random() - 0.5) * 0.02;
    G.d.av.pose(dt, { speed: 0 }); this.flail(G.d.av, 1.6); G.d.av.bones.head.rotation.x = -0.5 + Math.sin(G.t * 11) * 0.3;
    const h = NIP - R.position.y;                                            // body height (from the feet) at the nip
    const nip = V(R.position.x, NIP + 0.1, R.position.z), out = () => V(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(rand(2.6, 4.2)).setY(rand(10.5, 13));
    G.emit -= dt;
    if (G.emit <= 0 && h > 0.05 && h < 2.75) {
      G.emit = 0.07;
      fx.spray(nip, V(rand(-0.3, 0.3), 1, rand(-0.3, 0.3)).normalize(), 5); if (Math.random() < 0.5) fx.splatter(nip.clone().setY(NIP + 0.6), V(0, 1, 0), 4, 1.2);
      const mats = [G.d.av.mats.uniform, G.d.av.mats.pants || G.d.av.mats.uniform, G.d.av.mats.boot, this.fleshMat || (this.fleshMat = new THREE.MeshStandardMaterial({ color: '#b5413e', roughness: 0.5 }))];
      const m = h < 0.35 ? G.d.av.mats.boot : Math.random() < 0.5 ? mats[3] : (h < 1.35 ? (G.d.av.mats.pants || mats[0]) : mats[0]);
      const s = rand(0.06, 0.14), c = new THREE.Mesh(new THREE.BoxGeometry(s, s * rand(0.6, 1.2), s * rand(0.6, 1.2)), m); c.material = m; c.castShadow = true;
      c.position.copy(nip); fx.chunk(c, out(), { bleed: Math.random() < 0.4, half: s / 2 });
    }
    const beat = (key, at, fn) => { if (h >= at && !G.done.has(key)) { G.done.add(key); fn(); } };
    const organ = (kind, n = 1) => { for (let i = 0; i < n; i++) { const o = buildOrgan(kind); o.scale.setScalar(BODY * 0.7); o.position.copy(nip).add(V(0, 0.3, 0)); fx.chunk(o, out().multiplyScalar(0.95), { bleed: true, half: 0.08 }); } };
    beat('feet', 0.2, () => { this.sound('grind', SHRED); fx.decals(nip, V(0, -1, 0), 4); });
    beat('knees', 0.8, () => { fx.splatter(nip, V(0, 1, 0), 18, 1.5); });
    beat('gut', 1.3, () => { organ('intestines', 2); organ('stomach'); this.sound('burst', SHRED); fx.spray(nip, V(0, 1, 0), 30); });
    beat('liver', 1.5, () => organ('liver'));
    beat('heart', 1.75, () => { organ('heart'); organ('lungs'); fx.spray(nip, V(0, 1, 0), 30); fx.splatter(nip, V(0, 1, 0), 20, 1.6); });
    beat('head', 2.25, () => { this.sound('pop', SHRED); fx.spray(nip, V(0, 1, 0), 24); if (G.d.av.helmet) { const hp = G.d.av.helmet.getWorldPosition(V()); const hg = new THREE.Group(); hg.position.copy(hp); G.d.av.helmet.parent.remove(G.d.av.helmet); hg.add(G.d.av.helmet); G.d.av.helmet.position.set(0, 0, 0); hg.scale.setScalar(BODY); fx.chunk(hg, out(), { bleed: false, half: 0.1 }); } });
    if (h >= 2.8) {
      this.scene.remove(R); fx.pool(SHRED.x, -SB.pit.depth, SHRED.z, 1.4, 40);
      for (let i = 0; i < 4; i++) fx.decals(V(SHRED.x, 0.5, SHRED.z), V(rand(-1, 1), rand(-0.2, 0.6), rand(-1, 1)).normalize(), 2);
      this.grind = null; setTimeout(() => { this.busy.shred = false; }, 400);
    }
  }

  // ---------------- tentacle machine ----------------
  startRig(d) {
    this.take(d); this.busy.tent = true;
    const R = d.av.root; R.position.set(TENT.x, PLAT, TENT.z); R.rotation.set(0, 0, 0);   // facing +z, toward the yard
    this.rig = { d, t: 0, cue: -1, extra: [] };
    this.rigVoice = this.playVoice(R.position.clone().setY(PLAT + 2.2));
  }
  limbPoint(av, part) {
    const B = av.bones; av.root.updateMatrixWorld(true);
    if (part === 'handL') return B.foreL.localToWorld(V(0, -0.3, 0)); if (part === 'handR') return B.foreR.localToWorld(V(0, -0.3, 0));
    if (part === 'footL') return B.shinL.localToWorld(V(0, -0.36, 0)); return B.shinR.localToWorld(V(0, -0.36, 0));
  }
  updateRig(dt) {
    const T = this.tentacles; if (!T) return;
    const t = this.t;
    if (!this.rig) {                       // idle: tentacles curl and sway above the platform
      T.forEach((tn, i) => { tn.target.copy(tn.base).add(V(0, -2.4 + Math.sin(t * 0.7 + i) * 0.4, 0)).addScaledVector(tn.inward, 1.3 + Math.sin(t * 0.5 + i * 2) * 0.3); tn.grip = Math.max(0, tn.grip - dt * 2); tn.wiggle = Math.min(1, tn.wiggle + dt); tn.speed = 2.5; tn.update(dt, t); });
      this.segMesh.instanceMatrix.needsUpdate = this.jointMesh.instanceMatrix.needsUpdate = true; return;
    }
    const Rg = this.rig, av = Rg.d.av, R = av.root, B = av.bones, b = TENT_BEATS, fx = this.fx; Rg.t += dt; const tt = Rg.t;
    // subtitles (timed to the voice line)
    let cue = -1; VOICE_CUES.forEach(([a, e], i) => { if (tt >= a && tt < e + 0.35) cue = i; });
    if (cue !== Rg.cue) { Rg.cue = cue; this.onSubtitle(cue >= 0 ? VOICE_CUES[cue][2] : null); }
    const parts = ['handL', 'handR', 'footL', 'footR'], grabAt = [b.arms, b.arms + 0.12, b.legs, b.legs + 0.1];
    const ease = (k) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
    // body: stand + struggle, then pose driven by the machine
    const lift = ease((tt - b.lift) / (b.liftEnd - b.lift)), gore = fx.gore, strain = ease((tt - b.strain) / (b.tear - b.strain)) * (gore ? 1 : 0.25);
    if (!Rg.torn) {
      av.pose(dt, { speed: 0, pitch: 0 });
      const shake = (tt > b.arms ? 0.06 : 0.02) + strain * 0.08;
      if (tt < b.arms) {                   // looks around, arms up defensively
        B.head.rotation.y = Math.sin(tt * 2.2) * 0.7; B.torso.rotation.y = Math.sin(tt * 2.2) * 0.25;
        B.armL.rotation.set(-1.3 + Math.sin(tt * 5) * 0.3, 0, -0.3); B.armR.rotation.set(-1.3 + Math.cos(tt * 5.5) * 0.3, 0, 0.3); B.foreL.rotation.set(-1.4, 0, 0); B.foreR.rotation.set(-1.4, 0, 0);
      } else {
        const ka = ease((tt - b.arms) / 0.5), spreadA = 1.25 + strain * 0.35;
        B.armL.rotation.set(-0.15 * (1 - ka) + Math.sin(tt * 13) * shake, 0, -spreadA * ka - 0.3 * (1 - ka)); B.armR.rotation.set(-0.15 * (1 - ka) + Math.cos(tt * 12) * shake, 0, spreadA * ka + 0.3 * (1 - ka));
        B.foreL.rotation.set(-0.2 * (1 - strain), 0, 0); B.foreR.rotation.set(-0.2 * (1 - strain), 0, 0);
        B.head.rotation.set(-0.3 - strain * 0.4 + Math.sin(tt * 9) * 0.15, Math.sin(tt * 4) * 0.4 * (1 - strain), 0);
        B.torso.rotation.set(Math.sin(tt * 8) * shake, Math.sin(tt * 6) * shake * 2, 0);
        if (tt > b.legs) { const kl = ease((tt - b.legs) / 0.5), sl = 0.35 + strain * 0.35; B.legL.rotation.set(Math.sin(tt * 11) * shake, 0, -sl * kl); B.legR.rotation.set(Math.cos(tt * 10) * shake, 0, sl * kl); B.shinL.rotation.set(0.1, 0, 0); B.shinR.rotation.set(0.1, 0, 0); }
        else { B.legL.rotation.x = Math.sin(tt * 9) * 0.4; B.legR.rotation.x = -Math.sin(tt * 9) * 0.4; }   // kicking
      }
      // visible strain: the waist pulls apart, arms and legs stretch
      B.torso.position.y = strain * 0.09; B.armL.scale.y = B.armR.scale.y = 1 + strain * 0.16; B.legL.scale.y = B.legR.scale.y = 1 + strain * 0.1;
      if (!Rg.sleeve) { Rg.sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1, 14), av.mats.uniform); Rg.sleeve.scale.z = 0.66; B.hips.add(Rg.sleeve); Rg.redM = new THREE.MeshStandardMaterial({ color: '#7a0a0a', roughness: 0.3, transparent: true, opacity: 0 }); Rg.ring = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1, 14, 1, true), Rg.redM); Rg.ring.scale.z = 0.68; B.hips.add(Rg.ring); }
      Rg.sleeve.scale.y = Math.max(0.001, strain * 0.09 + 0.02); Rg.sleeve.position.y = (strain * 0.09) / 2;
      Rg.ring.scale.y = Math.max(0.001, strain * 0.1); Rg.ring.position.y = strain * 0.045; Rg.redM.opacity = gore ? Math.min(0.9, strain * 1.2) : 0;
      R.position.set(TENT.x + Math.sin(tt * 17) * 0.02 * (tt > b.arms ? 1 : 0), PLAT + lift * 1.9, TENT.z);
      if (gore && strain > 0.55) { Rg.drip = (Rg.drip || 0) - dt; if (Rg.drip <= 0) { Rg.drip = 0.25 - strain * 0.15; const w = B.hips.localToWorld(V(0, 0.05, 0.1)); fx.droplet(w); if (strain > 0.8) fx.spray(w, V(0, 0.2, 1).normalize(), 2); } }
      if (gore && strain > 0.3 && !Rg.creak) { Rg.creak = true; this.sound('strain', R.position); }
    }
    // tentacles: approach, strike for the limbs, hold (targets follow the limb points)
    T.forEach((tn, i) => {
      const lp = this.limbPoint(av, parts[i]);
      if (Rg.released) { tn.grip = Math.max(0, tn.grip - dt * 3); tn.wiggle = Math.min(1, tn.wiggle + dt); tn.speed = 2; tn.target.copy(tn.base).add(V(0, -2.2, 0)).addScaledVector(tn.inward, 1.2); }
      else if (tt < b.approach) { tn.target.copy(tn.base).add(V(0, -2.4, 0)).addScaledVector(tn.inward, 1.3); }
      else if (tt < grabAt[i]) { const k = ease((tt - b.approach) / (grabAt[i] - b.approach)); tn.speed = 2.2; tn.wiggle = 1 - k * 0.6; tn.target.copy(tn.base).lerp(lp.clone().add(V(0, 0.55, 0)).addScaledVector(tn.inward, -0.9), 0.35 + k * 0.6); }
      else { tn.speed = tt < grabAt[i] + 0.25 ? 9 : 30; tn.wiggle = 0.12; tn.target.copy(Rg.torn && Rg.pieces ? (i < 2 ? Rg.pieces.top : Rg.pieces.bottom).localToWorld(Rg.pieces.local[i].clone()) : lp); tn.grip = Math.min(1, tn.grip + dt * 6); if (!tn.gripSnd) { tn.gripSnd = true; this.sound('clamp', lp); } }
      tn.update(dt, t);
    });
    this.segMesh.instanceMatrix.needsUpdate = this.jointMesh.instanceMatrix.needsUpdate = true;
    if (!gore && tt >= 8.2 && !Rg.released) { fx.poof(R.position.clone().add(V(0, 1.3, 0))); this.scene.remove(R); Rg.released = true; Rg.gone = true; this.onSubtitle(null); }
    if (gore && tt >= b.tear && !Rg.torn) this.tear(Rg);
    if (Rg.torn && !Rg.released) {          // pull the halves apart for a beat, then drop them
      const k = ease((tt - b.tear) / 0.6); Rg.pieces.top.position.y = Rg.pieces.topY + k * 0.45; Rg.pieces.bottom.position.y = Rg.pieces.botY - k * 0.25;
      if (tt >= b.drop) { Rg.released = true; fx.chunk(Rg.pieces.top, V(rand(-0.5, 0.5), 0.5, rand(0.5, 1.5)), { bleed: true, half: 0.35, life: 60 }); fx.chunk(Rg.pieces.bottom, V(rand(-0.5, 0.5), 0.3, rand(0.2, 1)), { bleed: true, half: 0.3, life: 60 }); this.sound('thud', R.position); }
    }
    if (tt >= b.done) { this.rig = null; this.busy.tent = false; this.onSubtitle(null); T.forEach(tn => { tn.gripSnd = false; }); }
  }
  /** Tear in half at the waist: torso (with arms + head) separates from the hips/legs. Heavy blood, organs, lasting bleeding. */
  tear(Rg) {
    const fx = this.fx, av = Rg.d.av, R = av.root, B = av.bones; Rg.torn = true; this.sound('tear', R.position);
    R.updateMatrixWorld(true);
    if (Rg.sleeve) { Rg.sleeve.parent.remove(Rg.sleeve); Rg.ring.parent.remove(Rg.ring); }
    // top half: re-parent the torso into its own group at its world transform
    const wp = V(), wq = new THREE.Quaternion(), ws = V(); B.torso.matrixWorld.decompose(wp, wq, ws);
    B.hips.remove(B.torso); const top = new THREE.Group(); top.position.copy(wp); top.quaternion.copy(wq); top.scale.copy(ws); B.torso.position.set(0, 0, 0); top.add(B.torso); this.scene.add(top); fx.mess.add(top);
    const bottom = new THREE.Group(); R.matrixWorld.decompose(wp, wq, ws); bottom.position.copy(wp); bottom.quaternion.copy(wq); this.scene.remove(R); bottom.add(R); R.position.set(0, 0, 0); R.rotation.set(0, 0, 0); this.scene.add(bottom); fx.mess.add(bottom);
    // flesh caps, bone (spine) stubs, dangling guts
    fx.woundCap(B.torso, 0.3, 0.19, -0.01, -1, 0.14); fx.woundCap(B.hips, 0.3, 0.19, 0.02, 1, 0.1);
    fx.boneStub(B.torso, 0.12, -1, true); fx.boneStub(B.hips, 0.12, 1);
    for (const x of [-0.06, 0.05]) { const gut = buildGutStrand(rand(0.45, 0.7)); gut.position.set(x, 0, 0.02); B.torso.add(gut); }
    const gut2 = buildGutStrand(0.25); gut2.rotation.x = Math.PI; gut2.position.set(0.02, 0.03, 0.03); B.hips.add(gut2);
    // local grab points (so the claws stay on the limbs of each half)
    top.updateMatrixWorld(true); bottom.updateMatrixWorld(true);
    const lp = ['handL', 'handR', 'footL', 'footR'].map(n => this.limbPoint(av, n));
    Rg.pieces = { top, bottom, topY: top.position.y, botY: bottom.position.y, local: lp.map((p, i) => (i < 2 ? top : bottom).worldToLocal(p.clone())) };
    // blood + organs
    const waist = B.hips.localToWorld(V(0, 0.05, 0));
    fx.spray(waist, V(0, 1, 0.3).normalize(), 40); fx.spray(waist, V(0, -1, 0), 25); fx.splatter(waist, V(0, 0.4, 1).normalize(), 26, 1.6); fx.splatter(waist, V(0, 0.4, -1).normalize(), 16, 1.4);
    for (let i = 0; i < 6; i++) fx.decals(waist, V(rand(-1, 1), rand(-0.6, 0.3), rand(-1, 1)).normalize(), 2);
    for (const [kind, n] of [['intestines', 2], ['stomach', 1], ['liver', 1], ['heart', 0]]) for (let i = 0; i < n; i++) { const o = buildOrgan(kind); o.scale.setScalar(BODY * 0.7); o.position.copy(waist); fx.chunk(o, V(rand(-1.5, 1.5), rand(0.5, 2.5), rand(0.5, 2.5)), { bleed: true, half: 0.08 }); }
    for (let i = 1; i <= 16; i++) fx.later(i * 0.15, () => { const w = B.hips.localToWorld(V(0, 0.04, 0)), w2 = B.torso.localToWorld(V(0, -0.02, 0)); fx.spray(w, V(0, -1, 0), 4); fx.spray(w2, V(0, -1, 0), 5); });
    const capT = new THREE.Object3D(); B.torso.add(capT); capT.position.y = -0.05; const capB = new THREE.Object3D(); B.hips.add(capB); capB.position.y = 0.05;
    fx.bleed(capT, 60, 0.12); fx.bleed(capB, 60, 0.14);
    fx.pool(TENT.x, PLAT, TENT.z, 2.4, 90); fx.later(1.5, () => fx.pool(TENT.x + 0.5, PLAT, TENT.z + 0.8, 1.6, 90));
  }

  // ---------------- weapons on dummies (guns, knife, grenades) ----------------
  targets() { return this.dummies.filter(d => this.free(d) || d.state === 'held' || d.state === 'thrown'); }
  /** Bullet ray (o, d arrays) vs dummies; returns distance hit (or Infinity) and applies locational damage. */
  shoot(o, d, weaponId, maxT = Infinity) {
    let best = maxT, hit = null;
    for (const x of this.targets()) { const t = rayAABB(o, d, playerBox(x.av.root.position), best); if (t < best) { best = t; hit = x; } }
    if (!hit) return Infinity;
    const at = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
    this.hurt(hit, hitZone({ yaw: hit.av.root.rotation.y + Math.PI }, hit.av.root.position, at), V(...d), ['sniper', 'shotgun', 'minigun'].includes(weaponId));
    return best;
  }
  hurt(x, zone, dir, heavy = false) {
    const fx = this.fx, limb = LIMB_OF[zone]; x.wounds ||= {};
    if (!limb) { this.kill(x, dir, zone); return; }
    if (heavy || x.wounds[limb]) { if (fx.gore) fx.damageSoldier(x.av, zone, dir); else fx.poof(x.av.root.position.clone().setY(x.av.root.position.y + 1.2)); x.wounds[limb] = 2; x.av.disabled[limb] = true; }
    else { if (fx.gore) fx.woundMark(x.av, zone, dir.toArray()); x.wounds[limb] = 1; x.av.disabled[limb] = true; }
  }
  kill(x, dir, zone = 'body') {
    this.take(x); const fx = this.fx;
    if (!fx.gore) { fx.poof(x.av.root.position.clone().setY(x.av.root.position.y + 1)); this.scene.remove(x.av.root); return; }
    if (zone === 'top' || zone === 'head') this.sound('pop', x.av.root.position);
    x.av.root.rotation.set(0, x.av.root.rotation.y, 0); fx.ragdoll(x.av, dir.toArray(), null, { zone });
  }
  /** Knife: slice the closest dummy in reach; 3 cuts on a part sever it (4 on the torso kill). */
  melee(eye, fwd) {
    let best = null, bd = 2.6;
    for (const x of this.targets()) { const c = x.av.root.position.clone().setY(x.av.root.position.y + 1.4), to = c.sub(eye), dist = to.length(); if (dist < bd && to.normalize().dot(fwd) > 0.5) { bd = dist; best = x; } }
    if (!best) return false;
    const R = best.av.root.position, at = eye.clone().addScaledVector(fwd, bd), y = Math.max(R.y + 0.3, Math.min(R.y + 2.5, at.y));
    const zone = hitZone({ yaw: best.av.root.rotation.y + Math.PI }, R, [at.x, y, at.z]), part = LIMB_OF[zone] || (zone === 'top' || zone === 'head' ? 'head' : 'torso');
    best.cuts ||= {}; const n = best.cuts[part] = (best.cuts[part] || 0) + 1;
    if (this.fx.gore) { this.fx.sliceMark(best.av, zone, [at.x, y, at.z], fwd.toArray()); this.sound('slice', at); }
    if (part === 'head' && n >= 3) this.kill(best, fwd, 'head');
    else if (part === 'torso' && n >= 4) this.kill(best, fwd, 'body');
    else if (LIMB_OF[zone] && n >= 3) this.hurt(best, zone, fwd, true);
    return true;
  }
  /** Grenade blast at p: close dummies lose limbs and die, farther ones get hurt. */
  blast(p) {
    for (const x of [...this.targets()]) {
      const c = x.av.root.position.clone().setY(x.av.root.position.y + 1), dist = c.distanceTo(p), dir = c.clone().sub(p).setY(0.3).normalize();
      if (dist < 3.2) { if (this.fx.gore) { for (const z of ['armL', 'legR', 'legL'].slice(0, 1 + Math.floor(Math.random() * 3))) this.fx.damageSoldier(x.av, z, dir); } this.kill(x, dir, 'body'); }
      else if (dist < 7) this.hurt(x, ['armL', 'armR', 'legL', 'legR'][Math.floor(Math.random() * 4)], dir, Math.random() < 0.5);
    }
    if (this.fx.gore) this.sound('explode', p);
  }
}
