// Sandbox devices (added on top of the grinder / crusher / tentacle rig):
//  * STAB RIG (machine): the soldier is lifted onto an X-frame, two robot arms rip his vest, gear and shirt off
//    (underwear rule: boxer shorts stay on), Colin's voice line 2 plays, then a steel spike piston drives through his
//    chest and retracts, leaving a see-through wound hole that keeps bleeding.
//  * BLADE SAW (machine): he is laid on a conveyor and fed feet-first into a spinning circular saw; every joint that
//    passes the blade is cut (knees, hips, waist, elbows, shoulders, neck) and the pieces ride off the end.
//  * MONSTER CAGE: two big lobster-like monsters. A cutscene camera takes over (skip: SKIP button / Enter / Space):
//    A grabs both arms, B both legs, they pull him apart at the waist, A stomps the head flat, B eats the organs out of
//    the bottom half and A out of the top half.
// Gore off: the soldier poofs instead (no stripping/stabbing/cutting). Clean Up resets everything.
import * as THREE from 'three';
import { S as BODY } from './soldier.js';
import { buildOrgan, buildGutStrand } from './organs.js';
import { SB } from '../shared/maps.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), clamp01 = (k) => Math.max(0, Math.min(1, k));
export const STAB = V(SB.stab[0], 0, SB.stab[1]), SAW = V(SB.saw[0], 0, SB.saw[1]), CAGE = V(SB.cage[0], 0, SB.cage[1]);
export const STAB_CUES = [[0.0, 2.36, 'Wait a second. Why am I up here?'], [2.98, 4.88, "Please don't tell me you're gonna do it!"]];
const VOICE_AT = 0.5, STAB_AT = VOICE_AT + 5.25;
const steel = () => new THREE.MeshStandardMaterial({ color: '#9aa3ab', metalness: 0.85, roughness: 0.3 });
const dark = () => new THREE.MeshStandardMaterial({ color: '#2b3036', metalness: 0.6, roughness: 0.45 });
const hazard = () => new THREE.MeshStandardMaterial({ color: '#d9a21b', roughness: 0.6 });

/** Split a soldier at the waist: returns { top, bottom } world groups with flesh caps, spine stubs, guts and blood. */
export function splitWaist(fx, scene, av, { organs = true } = {}) {
  const B = av.bones, R = av.root; R.updateMatrixWorld(true);
  const wp = V(), wq = new THREE.Quaternion(), ws = V(); B.torso.matrixWorld.decompose(wp, wq, ws);
  B.hips.remove(B.torso); const top = new THREE.Group(); top.position.copy(wp); top.quaternion.copy(wq); top.scale.copy(ws); B.torso.position.set(0, 0, 0); B.torso.rotation.set(0, 0, 0); top.add(B.torso); scene.add(top); fx.mess.add(top);
  const bottom = new THREE.Group(); R.matrixWorld.decompose(wp, wq, ws); bottom.position.copy(wp); bottom.quaternion.copy(wq); scene.remove(R); bottom.add(R); R.position.set(0, 0, 0); R.rotation.set(0, 0, 0); scene.add(bottom); fx.mess.add(bottom);
  fx.woundCap(B.torso, 0.3, 0.19, -0.01, -1, 0.14); fx.woundCap(B.hips, 0.3, 0.19, 0.02, 1, 0.1);
  fx.boneStub(B.torso, 0.12, -1, true); fx.boneStub(B.hips, 0.12, 1);
  for (const x of [-0.06, 0.05]) { const gut = buildGutStrand(rand(0.45, 0.7)); gut.position.set(x, 0, 0.02); B.torso.add(gut); }
  const gut2 = buildGutStrand(0.25); gut2.rotation.x = Math.PI; gut2.position.set(0.02, 0.03, 0.03); B.hips.add(gut2);
  top.updateMatrixWorld(true); bottom.updateMatrixWorld(true);
  const waist = B.hips.localToWorld(V(0, 0.05, 0));
  fx.spray(waist, V(0, 1, 0.3).normalize(), 40); fx.spray(waist, V(0, -1, 0), 25); fx.splatter(waist, V(0, 0.4, 1).normalize(), 22, 1.5); fx.splatter(waist, V(0, 0.4, -1).normalize(), 14, 1.3);
  for (let i = 0; i < 5; i++) fx.decals(waist, V(rand(-1, 1), rand(-0.6, 0.3), rand(-1, 1)).normalize(), 2);
  if (organs) for (const kind of ['intestines', 'stomach']) { const o = buildOrgan(kind); o.scale.setScalar(BODY * 0.7); o.position.copy(waist); fx.chunk(o, V(rand(-1.5, 1.5), rand(0.5, 2), rand(-1.5, 1.5)), { bleed: true, half: 0.08 }); }
  for (let i = 1; i <= 16; i++) fx.later(i * 0.15, () => { if (!top.parent) return; const w = B.hips.localToWorld(V(0, 0.04, 0)), w2 = B.torso.localToWorld(V(0, -0.02, 0)); fx.spray(w, V(0, -1, 0), 4); fx.spray(w2, V(0, -1, 0), 5); });
  const capT = new THREE.Object3D(); B.torso.add(capT); capT.position.y = -0.05; const capB = new THREE.Object3D(); B.hips.add(capB); capB.position.y = 0.05;
  fx.bleed(capT, 60, 0.12); fx.bleed(capB, 60, 0.14);
  return { top, bottom };
}

/** Big lobster-like monster (procedural): segmented carapace + tail, two huge pincers, 6 legs, eye stalks, antennae. */
function buildMonster(color = '#b5381f') {
  const g = new THREE.Group(), shell = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.1 }), belly = new THREE.MeshStandardMaterial({ color: '#e0a070', roughness: 0.6 });
  const eyeM = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.1, metalness: 0.4 }), mouthM = new THREE.MeshStandardMaterial({ color: '#3a0808', roughness: 0.4 });
  const mk = (geo, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const body = new THREE.Group(); body.position.y = 1.55; g.add(body); g.userData.body = body;
  // upright carapace (it stands on its legs, rearing up like a mantis-lobster)
  const cara = mk(new THREE.SphereGeometry(0.62, 22, 16), shell, body); cara.scale.set(1, 1.35, 0.85);
  mk(new THREE.SphereGeometry(0.5, 16, 12), belly, body, 0, -0.1, 0.18).scale.set(0.9, 1.2, 0.6);
  for (let i = 0; i < 4; i++) { const r = mk(new THREE.TorusGeometry(0.6 - i * 0.04, 0.035, 6, 24), shell, body, 0, 0.45 - i * 0.28, 0); r.rotation.x = Math.PI / 2; r.scale.set(1, 0.85, 1); }
  // head + mouth (mandibles) + eye stalks + antennae
  const head = new THREE.Group(); head.position.set(0, 0.92, 0.22); body.add(head); g.userData.head = head;
  mk(new THREE.SphereGeometry(0.33, 18, 12), shell, head).scale.set(1.1, 0.8, 1.2);
  const mouth = mk(new THREE.SphereGeometry(0.13, 12, 8), mouthM, head, 0, -0.12, 0.33); mouth.scale.set(1.2, 0.6, 0.5); g.userData.mouth = mouth;
  const mand = []; for (const s of [-1, 1]) { const m = mk(new THREE.ConeGeometry(0.05, 0.22, 6), belly, head, s * 0.1, -0.2, 0.36); m.rotation.set(Math.PI * 0.8, 0, s * 0.4); mand.push(m); } g.userData.mand = mand;
  for (const s of [-1, 1]) { const st = mk(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 6), shell, head, s * 0.14, 0.22, 0.2); st.rotation.z = -s * 0.35; mk(new THREE.SphereGeometry(0.06, 10, 8), eyeM, head, s * 0.2, 0.38, 0.22); }
  for (const s of [-1, 1]) { const a = mk(new THREE.CylinderGeometry(0.012, 0.022, 1.6, 5), shell, head, s * 0.16, 0.55, 0.6); a.rotation.set(1.0, 0, -s * 0.5); }
  // tail curling down behind
  let tp = body; for (let i = 0; i < 5; i++) { const seg = new THREE.Group(); seg.position.set(0, i ? -0.24 : -0.75, i ? -0.06 : -0.2); seg.rotation.x = -0.32; tp.add(seg); mk(new THREE.SphereGeometry(0.38 - i * 0.05, 14, 10), shell, seg).scale.set(1, 0.55, 0.9); tp = seg; }
  const fan = mk(new THREE.ConeGeometry(0.4, 0.3, 5), shell, tp, 0, -0.2, 0); fan.scale.z = 0.3;
  // legs (3 pairs)
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const L = new THREE.Group(); L.position.set(s * 0.45, -0.6 - i * 0.12, 0.1 - i * 0.2); body.add(L); const u = mk(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), shell, L, s * 0.3, -0.1, 0); u.rotation.z = s * 1.1; const lo = mk(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 6), shell, L, s * 0.62, -0.55, 0); lo.rotation.z = -s * 0.25; }
  // pincers: shoulder -> upper arm -> forearm -> claw (fixed jaw + moving jaw)
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.55, 0.55, 0.15); body.add(sh);
    mk(new THREE.CylinderGeometry(0.09, 0.11, 0.8, 8), shell, sh, 0, 0, 0.4).rotation.x = Math.PI / 2;
    const el = new THREE.Group(); el.position.z = 0.8; sh.add(el);
    mk(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 8), shell, el, 0, 0, 0.35).rotation.x = Math.PI / 2;
    const claw = new THREE.Group(); claw.position.z = 0.72; el.add(claw);
    const palm = mk(new THREE.SphereGeometry(0.22, 14, 10), shell, claw, 0, 0, 0.12); palm.scale.set(0.8, 0.7, 1.2);
    const fixed = mk(new THREE.ConeGeometry(0.1, 0.55, 8), shell, claw, 0, 0.06, 0.5); fixed.rotation.x = Math.PI / 2; fixed.scale.y = 1;
    const jawP = new THREE.Group(); jawP.position.set(0, -0.04, 0.28); claw.add(jawP);
    const jaw = mk(new THREE.ConeGeometry(0.085, 0.5, 8), shell, jawP, 0, 0, 0.24); jaw.rotation.x = Math.PI / 2;
    sh.rotation.set(-0.2, s * 0.25, 0); el.rotation.set(0.9, 0, 0);
    arms.push({ sh, el, claw, jawP });
  }
  g.userData.arms = arms;
  return g;
}

export class Devices {
  constructor(sb) { this.sb = sb; this.scene = sb.scene; this.fx = sb.fx; this.active = {}; this.cut = null; this.t = 0; this.voice2 = null; this.stats = {}; }
  sound(k, p) { this.sb.sound(k, p); }
  build() {
    const g = this.group = new THREE.Group(); g.name = 'devices'; this.scene.add(g);
    this.buildStab(); this.buildSaw(); this.buildCage();
  }
  label(text, p) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#ffd23c'; x.font = '900 64px Trebuchet MS'; x.textAlign = 'center'; x.strokeStyle = '#1b1b1b'; x.lineWidth = 8; x.strokeText(text, 256, 70); x.fillText(text, 256, 70);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); sp.scale.set(4, 0.75, 1); sp.position.copy(p); this.group.add(sp);
  }
  // ---------------- STAB RIG ----------------
  buildStab() {
    const g = new THREE.Group(); g.position.copy(STAB); this.group.add(g); const st = steel(), dk = dark(), hz = hazard();
    const box = (w, h, d, m, x, y, z, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    box(3.6, 0.4, 2.6, dk, 0, 0.2, 0); box(3.6, 0.06, 0.25, hz, 0, 0.42, -1.18);
    for (const x of [-1.6, 1.6]) box(0.3, 4.2, 0.3, st, x, 2.3, 0.4);
    box(3.5, 0.35, 0.35, st, 0, 4.3, 0.4);
    // X restraint board behind him
    const board = new THREE.Group(); board.position.set(0, 0.4, 0.55); g.add(board);
    for (const s of [-1, 1]) { const b = box(0.22, 4.0, 0.08, dk, 0, 1.2, 0, board); b.rotation.z = s * 0.42; }   // crossing low: the chest wound is see-through
    box(1.2, 0.25, 0.4, st, 0, 0.12, 0.2, board);              // foot step ("up here")
    // robot arms (left/right): base on the pillar, 2 segments, gripper
    this.stabArms = [-1, 1].map((s) => {
      const base = new THREE.Group(); base.position.set(s * 1.45, 2.6, 0.2); g.add(base);
      box(0.35, 0.35, 0.35, hz, 0, 0, 0, base);
      const a1 = new THREE.Group(); base.add(a1); box(0.16, 0.16, 0.8, st, 0, 0, -0.4, a1);
      const a2 = new THREE.Group(); a2.position.z = -0.8; a1.add(a2); box(0.13, 0.13, 0.7, st, 0, 0, -0.35, a2);
      const grip = new THREE.Group(); grip.position.z = -0.72; a2.add(grip); box(0.2, 0.05, 0.14, dk, 0, 0.06, -0.05, grip); box(0.2, 0.05, 0.14, dk, 0, -0.06, -0.05, grip);
      a1.rotation.set(1.25, s * 0.9, 0); a2.rotation.y = s * 0.6;
      return { s, base, a1, a2, grip };
    });
    // spike piston in front, pointing at the chest (+z = toward the board)
    const piston = new THREE.Group(); piston.position.set(0, 0.4 + 2.08, -3.5); g.add(piston); this.piston = piston;
    box(0.32, 0.32, 0.8, dk, 0, 0, -0.3, piston); box(0.1, 0.1, 0.8, st, 0, 0, 0.3, piston); box(0.36, 0.08, 0.36, hz, 0, 0.2, -0.3, piston);
    const spike = new THREE.Group(); spike.position.z = 0.7; piston.add(spike); this.spike = spike;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.6, 12), st); rod.rotation.x = Math.PI / 2; rod.position.z = 0.8; spike.add(rod);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.45, 12), st); tip.rotation.x = Math.PI / 2; tip.position.z = 1.82; spike.add(tip);
    this.spikeBlood = new THREE.MeshStandardMaterial({ color: '#6d0707', roughness: 0.25, transparent: true, opacity: 0 });
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 1.0, 12), this.spikeBlood); coat.rotation.x = Math.PI / 2; coat.position.z = 1.3; spike.add(coat);
    box(0.16, 1.7, 0.16, dk, 0, 1.0, -0.45, piston); box(0.16, 0.16, 4.3, dk, 0, 1.82, 1.7, piston);   // hangs from the top beam
    this.label('STAB RIG', STAB.clone().add(V(0, 5.0, 0.4)));
  }
  // ---------------- BLADE SAW ----------------
  buildSaw() {
    const g = new THREE.Group(); g.position.copy(SAW); this.group.add(g); const st = steel(), dk = dark(), hz = hazard();
    const box = (w, h, d, m, x, y, z, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#26292c'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#3a3e42'; for (let y = 0; y < 256; y += 16) x.fillRect(0, y, 64, 6);   // cleats across the belt
    const belt = new THREE.CanvasTexture(c); belt.wrapS = belt.wrapT = THREE.RepeatWrapping; belt.repeat.set(1, 7); belt.center.set(0.5, 0.5); belt.rotation = Math.PI / 2; this.beltTex = belt;
    box(9, 0.9, 1.5, dk, 0, 0.45, 0); const top = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshStandardMaterial({ map: belt, roughness: 0.7 })); top.rotation.x = -Math.PI / 2; top.position.set(0, 0.91, 0); g.add(top);
    for (const z of [-0.78, 0.78]) box(9, 0.12, 0.08, hz, 0, 0.96, z);
    // blade: disk with teeth in the yz plane at x = 0, half above the belt, inside a hood
    const blade = new THREE.Group(); blade.position.set(0, 0.95, 0); g.add(blade); this.blade = blade;
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 48), new THREE.MeshStandardMaterial({ color: '#c9d0d6', metalness: 0.95, roughness: 0.18 })); disk.rotation.z = Math.PI / 2; blade.add(disk);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), st); t.position.set(0, Math.cos(a) * 1.04, Math.sin(a) * 1.04); t.rotation.x = a; blade.add(t); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 16), dk); hub.rotation.z = Math.PI / 2; blade.add(hub);
    this.bladeBlood = new THREE.MeshStandardMaterial({ color: '#6a0606', roughness: 0.3, transparent: true, opacity: 0 });
    const bb = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.0, 40), this.bladeBlood); bb.rotation.y = Math.PI / 2; bb.position.x = 0.025; blade.add(bb);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.5, 32, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#d9a21b', side: THREE.DoubleSide, roughness: 0.6 })); hood.rotation.set(0, 0, Math.PI / 2); hood.position.set(0, 0.95, 0); g.add(hood);
    box(0.3, 2.6, 0.3, dk, 0, 1.3, -1.0); box(0.3, 2.6, 0.3, dk, 0, 1.3, 1.0); box(0.4, 0.3, 2.3, dk, 0, 2.6, 0);
    this.label('BLADE SAW', SAW.clone().add(V(0, 3.6, 0)));
  }
  // ---------------- MONSTER CAGE ----------------
  buildCage() {
    const g = new THREE.Group(); g.position.copy(CAGE); this.group.add(g); const st = dark(), bar = steel();
    const hw = SB.cageHalf, H = 4.2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.1, hw * 2), new THREE.MeshStandardMaterial({ color: '#3d3a33', roughness: 0.9 })); floor.position.y = 0.05; floor.receiveShadow = true; g.add(floor);
    const bars = [];
    for (let i = 0; i <= 24; i++) { const k = -hw + (i / 24) * hw * 2; bars.push([k, -hw], [k, hw], [hw, k]); if (Math.abs(k) > 1.1) bars.push([-hw, k]); }   // door gap on the -x side
    const barGeo = new THREE.CylinderGeometry(0.035, 0.035, H, 6), bm = new THREE.InstancedMesh(barGeo, bar, bars.length), m4 = new THREE.Matrix4();
    bars.forEach(([x, z], i) => bm.setMatrixAt(i, m4.makeTranslation(x, H / 2, z))); bm.castShadow = true; g.add(bm);
    for (const y of [0.1, H]) for (const [x, z, w, d] of [[0, -hw, hw * 2, 0.12], [0, hw, hw * 2, 0.12], [hw, 0, 0.12, hw * 2], [-hw, 0, 0.12, hw * 2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), st); b.position.set(x, y, z); g.add(b); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.06, hw * 2), new THREE.MeshStandardMaterial({ color: '#2c2f33', transparent: true, opacity: 0.35 })); roof.position.y = H; g.add(roof);
    this.monA = buildMonster('#b5381f'); this.monB = buildMonster('#8f2a1a');
    this.homeA = V(CAGE.x + 1.2, 0, CAGE.z - hw + 1.3); this.homeB = V(CAGE.x + 1.2, 0, CAGE.z + hw - 1.3);
    this.monA.position.copy(this.homeA); this.monB.position.copy(this.homeB); this.monA.rotation.y = 0; this.monB.rotation.y = Math.PI;
    this.group.add(this.monA, this.monB); this.monA.userData.idle = this.monB.userData.idle = true;
    this.label('MONSTER CAGE', CAGE.clone().add(V(0, H + 0.8, 0)));
  }

  /** Which device (if any) a world point is inside. */
  zoneAt(p) {
    if (Math.abs(p.x - STAB.x) < 1.9 && Math.abs(p.z - STAB.z) < 1.4) return 'stab';
    if (Math.abs(p.x - SAW.x) < 4.6 && Math.abs(p.z - SAW.z) < 0.9) return 'saw';
    if (Math.abs(p.x - CAGE.x) < SB.cageHalf - 0.2 && Math.abs(p.z - CAGE.z) < SB.cageHalf - 0.2) return 'cage';
    return null;
  }
  busy(which) { return !!this.active[which]; }
  start(which, d) {
    if (this.active[which]) return false;
    this.sb.take(d); d.state = 'device';
    const R = d.av.root, run = { d, t: 0, from: R.position.clone() };
    this.active[which] = run; this.stats[which] = run.stats = { n: (this.stats[which]?.n || 0) + 1 };
    if (which === 'cage') this.cut = { t: 0 };
    return true;
  }
  skip() { if (!this.cut || !this.active.cage) return false; let n = 0; while (this.active.cage && n++ < 30 * 25) this.updateCage(1 / 30); this.cut = null; return true; }
  get cutscene() { return this.cut && this.active.cage ? this.cut : null; }
  /** Cutscene camera pose for main.js: { pos, look } */
  camPose() {
    // camera inside the cage (west side, up under the roof), drifting along it; the focus follows the action
    const t = this.active.cage?.t || 0, run = this.active.cage, C = CAGE.clone().add(V(0.6, 0, 0)), k = clamp01(t / 15);
    let look = V(C.x, 1.6, C.z), pos = V(CAGE.x - 3.0, 3.35, C.z + 1.0 - 2.2 * ease(k));
    if (t < 1.1) look = run?.d?.av?.root?.position.clone().add(V(0, 1.2, 0)) || look;
    else if (t < 4.6) look = V(C.x, 2.2, C.z - 0.2);
    else if (t < 6.0) look = V(C.x, 1.6, C.z);
    else if (t < 7.8) { const h = this.headAt || V(C.x, 0.3, C.z - 1.5); look = h.clone().add(V(0, 0.4, 0)); pos = pos.lerp(V(C.x - 1.9, 2.0, h.z + 1.6), ease(clamp01((t - 6.0) / 0.6)) * (1 - ease(clamp01((t - 7.5) / 0.3)))); }
    else if (t < 11.2) look = V(C.x, 1.2, C.z + 2.0);
    else look = V(C.x, 1.2, C.z - 1.8);
    if (!this._camLook || t < 0.05) this._camLook = look.clone(); else this._camLook.lerp(look, 0.12);
    if (!this._camPos || t < 0.05) this._camPos = pos.clone(); else this._camPos.lerp(pos, 0.12);
    return { pos: this._camPos.clone(), look: this._camLook.clone() };
  }
  reset() {
    for (const k of Object.keys(this.active)) { const r = this.active[k]; if (r?.d?.av?.root) this.scene.remove(r.d.av.root); for (const o of r?.extra || []) { o.parent?.remove(o); this.fx.mess.delete(o); } }
    this.active = {}; this.cut = null; this.sb.onSubtitle(null); this.voice2?.stop?.(); this.voice2 = null;
    if (this.spike) this.spike.position.z = 0.7; if (this.spikeBlood) this.spikeBlood.opacity = 0; if (this.bladeBlood) this.bladeBlood.opacity = 0;
    for (const A of this.stabArms || []) { A.a1.rotation.set(1.25, A.s * 0.9, 0); A.a2.rotation.set(0, A.s * 0.6, 0); }
    for (const [M, h, ry] of [[this.monA, this.homeA, 0], [this.monB, this.homeB, Math.PI]]) if (M) { M.position.copy(h); M.rotation.set(0, ry, 0); this.poseMonster(M, 0, 0.4, 0); }
  }
  update(dt) {
    this.t += dt;
    if (this.blade) this.blade.rotation.x -= dt * (this.active.saw ? 26 : 8);
    if (this.beltTex && this.active.saw) this.beltTex.offset.y -= dt * 0.25;
    if (this.active.stab) this.updateStab(dt);
    if (this.active.saw) this.updateSaw(dt);
    if (this.active.cage) this.updateCage(dt); else { this.idleMonster(this.monA, dt); this.idleMonster(this.monB, dt); }
  }
  flyIn(run, to, k) { const R = run.d.av.root; R.position.lerpVectors(run.from, to, ease(k)); R.position.y += Math.sin(Math.PI * clamp01(k)) * 2.5; }

  // ---------------- stab rig sequence ----------------
  updateStab(dt) {
    const run = this.active.stab, d = run.d, av = d.av, R = av.root, B = av.bones, fx = this.fx; run.t += dt; const t = run.t;
    const spot = STAB.clone().add(V(0, 0.65, 0.35));
    if (t < VOICE_AT) { this.flyIn(run, spot, t / VOICE_AT); R.rotation.set(0, Math.PI, 0); av.pose(dt, { speed: 0.8, air: true }); this.sb.flail(av, 1); return; }
    if (!fx.gore && !run.poofed) { run.poofed = run.stats.poof = true; fx.poof(R.position.clone().setY(R.position.y + 1)); this.scene.remove(R); delete this.active.stab; return; }
    R.position.copy(spot); R.rotation.set(0, Math.PI, 0);
    if (!run.voiced) { run.voiced = run.stats.voiced = true; this.voice2 = this.sb.playVoice2?.(R.position.clone().setY(2.6)); }
    // subtitles (timed to the audio)
    const vt = t - VOICE_AT; let cue = -1; STAB_CUES.forEach(([a, e], i) => { if (vt >= a && vt < e + 0.35) cue = i; });
    if (cue !== run.cue) { run.cue = cue; this.sb.onSubtitle(cue >= 0 ? STAB_CUES[cue][2] : null); }
    // restraint pose: spread on the X-frame, struggling until the stab
    const alive = t < STAB_AT + 0.4, wig = alive ? Math.sin(t * 9) * 0.12 : 0;
    av.pose(dt, { speed: 0 });
    B.armL.rotation.set(-0.15, 0, -1.05 + wig); B.armR.rotation.set(-0.15, 0, 1.05 - wig); B.foreL.rotation.set(-0.2, 0, -0.2); B.foreR.rotation.set(-0.2, 0, 0.2);
    B.legL.rotation.set(0, 0, -0.22); B.legR.rotation.set(0, 0, 0.22); B.shinL.rotation.set(0.05, 0, 0); B.shinR.rotation.set(0.05, 0, 0);
    B.head.rotation.set(alive ? -0.1 : 0.55, alive ? Math.sin(t * 4) * 0.45 : 0.2, 0); B.torso.rotation.set(alive ? 0 : 0.18, 0, wig * 0.3);
    // robot arms reach in and rip the gear off (VOICE_AT + 1.0 .. + 2.6)
    const s0 = VOICE_AT + 1.0, reach = ease(clamp01((t - s0) / 0.8)) * (1 - ease(clamp01((t - s0 - 1.4) / 0.6)));
    for (const A of this.stabArms) { A.a1.rotation.set(1.25 * (1 - reach), A.s * (0.9 - reach * 0.95), 0); A.a2.rotation.set(0, A.s * (0.6 - reach * 1.2), 0); A.grip.rotation.z = reach > 0.9 ? 0 : 0.3; }
    if (t > s0 + 0.85 && !run.stripped) {
      run.stripped = run.stats.stripped = true; this.sound('tear', R.position);
      av.strip(); R.updateMatrixWorld(true);
      const chest = B.torso.localToWorld(V(0, 0.35, 0));
      for (const [col, w, h, dd, n] of [['#4b4a36', 0.36, 0.33, 0.07, 2], ['#3b3a2c', 0.1, 0.13, 0.05, 4], ['#2f3a2a', 0.13, 0.12, 0.13, 1], ['#5b5a3c', 0.3, 0.4, 0.02, 2]]) for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(w * BODY, h * BODY, dd * BODY), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })); m.position.copy(chest).add(V(rand(-0.3, 0.3), rand(-0.2, 0.3), rand(-0.3, 0))); this.fx.chunk(m, V(rand(-4, 4), rand(2, 5), rand(-4, -1)), { bleed: false, half: 0.1, life: 30 }); }
      const hel = new THREE.Mesh(new THREE.SphereGeometry(0.13 * BODY, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#4a4a3a', roughness: 0.7 })); hel.position.copy(B.head.localToWorld(V(0, 0.2, 0))); this.fx.chunk(hel, V(rand(-2, 2), 5, -2), { bleed: false, half: 0.12, life: 30 });
    }
    // the stab: piston drives the spike through the chest, holds, retracts
    const sk = t - STAB_AT;
    const ext = sk < 0 ? -0.15 * ease(clamp01((sk + 0.6) / 0.6)) : sk < 0.12 ? ease(sk / 0.12) : sk < 1.6 ? 1 : 1 - ease(clamp01((sk - 1.6) / 0.5));
    this.spike.position.z = 0.7 + ext * 1.45;
    if (sk >= 0.1 && !run.stabbed) { run.stabbed = run.stats.stabbed = true; this.hole(av); this.spikeBlood.opacity = 1; }
    if (run.stabbed && !run.dropped && sk > 2.6) {
      run.dropped = true; delete this.active.stab; this.sb.onSubtitle(null);
      R.rotation.set(0, Math.PI, 0); fx.ragdoll(av, [0, 0, -1], null, { zone: 'none' });
    }
  }
  /** See-through chest wound: alpha-cut holes front and back in the torso skin + a flesh tunnel + torn rims, heavy blood. */
  hole(av) {
    const fx = this.fx, B = av.bones, torso = av.meshes.torso; this.sound('sever', B.torso.getWorldPosition(V()));
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#000';
    for (const u of [0, 1, 0.5]) { g.beginPath(); g.ellipse(u * 256, 0.5 * 256, 0.065 * 256, 0.12 * 256, 0, 0, Math.PI * 2); g.fill(); }
    const alpha = new THREE.CanvasTexture(c); const m = av.mats.skin.clone(); m.alphaMap = alpha; m.alphaTest = 0.5; m.side = THREE.DoubleSide; torso.material = m; av.allMats.push(m);
    if (av.meshes.abdomen) { /* abdomen stays */ }
    // tunnel through the chest (front to back) + torn rims
    const flesh = new THREE.MeshStandardMaterial({ color: '#7a0c0c', roughness: 0.3, side: THREE.DoubleSide }), rim = new THREE.MeshStandardMaterial({ color: '#a3343a', roughness: 0.5 });
    const tun = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.26, 16, 1, true), flesh); tun.rotation.x = Math.PI / 2; tun.position.set(0, 0.36, 0); B.torso.add(tun);
    for (const z of [0.118, -0.118]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 18), rim); r.position.set(0, 0.36, z); B.torso.add(r); }
    const front = B.torso.localToWorld(V(0, 0.36, 0.13)), back = B.torso.localToWorld(V(0, 0.36, -0.13));
    const dirOut = back.clone().sub(front).normalize();
    fx.spray(back, dirOut.clone().add(V(0, 0.3, 0)).normalize(), 40); fx.splatter(back, dirOut, 24, 1.5); fx.decals(back, dirOut, 6);
    fx.spray(front, dirOut.clone().negate().add(V(0, 0.4, 0)).normalize(), 18); fx.splatter(front, dirOut.clone().negate(), 10, 1.1);
    for (let i = 1; i <= 18; i++) fx.later(i * 0.2, () => { if (!tun.parent) return; const f = B.torso.localToWorld(V(0, 0.33, 0.13)), b = B.torso.localToWorld(V(0, 0.33, -0.13)); fx.spray(f, V(0, -1, 0), i % 2 ? 5 : 2); fx.spray(b, V(0, -1, 0), 3); });
    const cap = new THREE.Object3D(); cap.position.set(0, 0.32, 0.12); B.torso.add(cap); fx.bleed(cap, 60, 0.12);
    const cap2 = new THREE.Object3D(); cap2.position.set(0, 0.32, -0.12); B.torso.add(cap2); fx.bleed(cap2, 60, 0.16);
    fx.pool(STAB.x, 0.42, STAB.z - 0.4, 1.4, 120);
  }

  // ---------------- blade saw sequence ----------------
  updateSaw(dt) {
    const run = this.active.saw, d = run.d, av = d.av, R = av.root, B = av.bones, fx = this.fx; run.t += dt; const t = run.t;
    const startX = SAW.x - 1.4, y = 0.93 + 0.17 * BODY;
    if (t < 0.9) { this.flyIn(run, V(startX, y, SAW.z), t / 0.9); av.pose(dt, { speed: 0.8, air: true }); this.sb.flail(av, 1); return; }
    if (!fx.gore) { run.stats.poof = true; fx.poof(R.position.clone().setY(R.position.y + 0.5)); this.scene.remove(R); delete this.active.saw; return; }
    if (!run.laid) {
      run.laid = true; run.pieces = [R]; run.cuts = new Set(); run.x = startX;
      run.basis = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0));
    }
    // ride the belt feet first into the blade
    run.x += dt * 0.55; const dx = dt * 0.55;
    if (!run.split) { R.position.set(run.x, y, SAW.z); R.quaternion.setFromRotationMatrix(run.basis); av.pose(dt, { speed: 0 }); const w = Math.sin(t * 10) * 0.15; B.armL.rotation.set(w, 0, -0.08); B.armR.rotation.set(-w, 0, 0.08); B.legL.rotation.set(w * 0.6, 0, 0); B.legR.rotation.set(-w * 0.6, 0, 0); B.head.rotation.set(0, Math.sin(t * 6) * 0.5, 0); }
    else for (const p of run.pieces) if (p.parent) p.position.x += dx;
    R.updateMatrixWorld(true);
    const bx = SAW.x, cut = (name, w) => { if (run.cuts.has(name)) return; const b = B[name]; if (!b || !b.parent || b.userData.severed) return; const wp = b.getWorldPosition(V()); if (wp.x < bx) return; run.cuts.add(name); run.stats.cuts = run.cuts.size; const piece = fx.sever(av, name, V(1, 0.6, rand(-0.4, 0.4)).normalize(), { w, d: w, facing: name === 'head' ? 1 : -1, force: 0.6 }); this.sound('sever', wp); this.bladeBlood.opacity = Math.min(1, this.bladeBlood.opacity + 0.25); fx.spray(V(bx, 1.4, SAW.z), V(0.4, 1, 0).normalize(), 24); fx.splatter(V(bx, 1.2, SAW.z), V(1, 0.5, 0).normalize(), 14, 1.3); fx.decals(V(bx, 1.2, SAW.z), V(rand(-1, 1), 0.2, rand(-1, 1)).normalize(), 3); };
    for (const n of ['shinL', 'shinR']) cut(n, 0.11); for (const n of ['legL', 'legR']) cut(n, 0.14);
    if (!run.split) { const wp = B.hips.localToWorld(V(0, 0.12, 0)); if (wp.x >= bx) { run.split = run.stats.split = true; this.sound('tear', wp); const { top, bottom } = splitWaist(fx, this.scene, av); run.pieces = [top, bottom]; run.extra = [top, bottom]; this.bladeBlood.opacity = 1; } }
    if (run.split) { for (const n of ['foreL', 'foreR']) cut(n, 0.085); for (const n of ['armL', 'armR']) cut(n, 0.1); cut('head', 0.11); }
    run.gt = (run.gt || 0) - dt; if (run.gt <= 0 && run.x > SAW.x - 0.2 && run.x < SAW.x + 2.7) { run.gt = 0.75; this.sound('grind', V(SAW.x, 1.2, SAW.z)); }
    if (Math.random() < dt * 8 && run.split) fx.spray(V(bx, 1.3, SAW.z), V(0.3, 1, 0).normalize(), 4);
    // end of belt: pieces tumble off onto the floor; machine free again
    if (run.x > SAW.x + 3.2) {
      for (const p of run.pieces) if (p.parent) { const v = V(1.5, 0.5, rand(-0.5, 0.5)); this.scene.attach(p); fx.chunk(p, v, { bleed: true, half: 0.15, life: 60 }); }
      fx.pool(SAW.x + 4.6, 0, SAW.z, 1.4, 120); delete this.active.saw;
    }
  }

  // ---------------- monster cage cutscene ----------------
  poseMonster(M, reach, open, lean) {
    const A = M.userData.arms; if (!A) return;
    for (const [i, a] of A.entries()) { const s = i ? 1 : -1; a.sh.rotation.set(-0.2 - reach * 0.5, s * (0.25 - reach * 0.15), 0); a.el.rotation.set(0.9 - reach * 0.7, 0, 0); a.jawP.rotation.x = open * 0.6; }
    M.userData.body.rotation.x = lean;
  }
  /** Two-bone IK: point pincer i of monster M so its claw tip lands on `target` (world). */
  ik(M, i, target, open = 0.05) {
    const a = M.userData.arms[i], L1 = 0.8, L2 = 1.32; M.updateMatrixWorld(true);
    a.sh.rotation.set(0, 0, 0); a.sh.updateMatrixWorld(true);
    const o = a.sh.getWorldPosition(V()), d = Math.min(L1 + L2 - 0.01, Math.max(0.6, o.distanceTo(target)));
    const parentInv = new THREE.Matrix4().copy(a.sh.parent.matrixWorld).invert(), lt = target.clone().applyMatrix4(parentInv);
    a.sh.lookAt(target);   // Object3D.lookAt points +z at the target (world space)
    const th = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), inner = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    a.sh.rotateX(-th); a.el.rotation.set(Math.PI - inner, 0, 0); a.jawP.rotation.x = open * 0.6; void lt;
  }
  idleMonster(M, dt) { if (!M) return; const t = this.t + M.id; M.userData.body.position.y = 1.55 + Math.sin(t * 1.6) * 0.04; for (const [i, a] of M.userData.arms.entries()) a.jawP.rotation.x = 0.25 + Math.sin(t * 2 + i) * 0.2; M.userData.mand.forEach((m, i) => m.rotation.z = (i ? 1 : -1) * (0.4 + Math.sin(t * 7) * 0.15)); }
  chew(M, t) { M.userData.mand.forEach((m, i) => m.rotation.z = (i ? 1 : -1) * (0.4 + Math.abs(Math.sin(t * 14)) * 0.5)); }
  updateCage(dt) {
    const run = this.active.cage, d = run.d, av = d.av, R = av.root, B = av.bones, fx = this.fx; run.t += dt; const t = run.t;
    const A = this.monA, Bm = this.monB, C = CAGE.clone().add(V(0.6, 0, 0));
    run.extra ||= [];
    if (t < 1.0) { this.flyIn(run, C, t); R.rotation.set(0, -Math.PI / 2, 0); av.pose(dt, { speed: 0.8, air: true }); this.sb.flail(av, 1); this.idleMonster(A, dt); this.idleMonster(Bm, dt); return; }
    if (!fx.gore) { if (!run.poofed) { run.poofed = run.stats.poof = true; fx.poof(R.position.clone().setY(1.2)); this.scene.remove(R); this.sound('clamp', C); } this.idleMonster(A, dt); this.idleMonster(Bm, dt); if (t > 1.8) { delete this.active.cage; this.cut = null; } return; }
    const close = ease(clamp01((t - 1.0) / 1.0)), pull = ease(clamp01((t - 3.0) / 1.6));
    A.rotation.y = 0; Bm.rotation.y = Math.PI;
    const tgtA = V(C.x, 0, C.z - 2.5 - (run.split ? 0 : pull * 0.25) + (t > 5.6 ? ease(clamp01((t - 5.6) / 0.6)) * 0.45 : 0)), tgtB = V(C.x, 0, C.z + 2.85 + (run.split ? 0 : pull * 0.25));
    A.position.copy(this.homeA.clone().lerp(tgtA, close)); Bm.position.copy(this.homeB.clone().lerp(tgtB, close));
    if (run.split) { A.position.copy(tgtA); Bm.position.copy(tgtB); }
    for (const M of [A, Bm]) M.userData.body.position.y = 1.55 + Math.sin(t * 3 + M.id) * 0.03;
    if (!run.split) {
      const lift = ease(clamp01((t - 2.0) / 1.0)), strain = pull;
      // body: horizontal along z, head toward A (-z), face up; waist centred between the monsters
      const qUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)), qFlat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)));
      R.quaternion.slerpQuaternions(qUp, qFlat, lift); R.position.set(C.x, lift * 2.3, C.z + lift * 1.38);
      av.pose(dt, { speed: 0 });
      const w = Math.sin(t * 11) * 0.2 * (1 - strain * 0.5), spread = t < 2 ? 0.4 : 1.25;
      B.armL.rotation.set(w, 0, -spread); B.armR.rotation.set(-w, 0, spread); B.foreL.rotation.set(0, 0, 0); B.foreR.rotation.set(0, 0, 0);
      B.legL.rotation.set(w * 0.5, 0, -0.25 * lift); B.legR.rotation.set(-w * 0.5, 0, 0.25 * lift); B.shinL.rotation.set(0, 0, 0); B.shinR.rotation.set(0, 0, 0);
      B.head.rotation.set(-0.3 - strain * 0.4, Math.sin(t * 5) * 0.6 * (1 - strain), 0);
      B.torso.position.y = strain * 0.09; B.armL.scale.y = B.armR.scale.y = 1 + strain * 0.14; B.legL.scale.y = B.legR.scale.y = 1 + strain * 0.08;
      R.updateMatrixWorld(true);
      if (t < 1.9) { this.poseMonster(A, close, 0.9, 0); this.poseMonster(Bm, close, 0.9, 0); }
      else {
        const k = ease(clamp01((t - 1.9) / 0.25)), hold = (M, i, p) => { const a = M.userData.arms[i]; if (k < 1) { this.poseMonster(M, 1, 0.9, 0); } this.ik(M, i, p, 0.05); };
        void k;
        hold(A, 0, this.sb.limbPoint(av, 'handR')); hold(A, 1, this.sb.limbPoint(av, 'handL'));
        hold(Bm, 0, this.sb.limbPoint(av, 'footL')); hold(Bm, 1, this.sb.limbPoint(av, 'footR'));
        A.userData.body.rotation.x = -strain * 0.25; Bm.userData.body.rotation.x = -strain * 0.25;
      }
      if (t > 2.0 && !run.grabbed) { run.grabbed = true; this.sound('clamp', R.position); this.sound('hit', R.position); }
      if (t > 3.0 && !run.creak) { run.creak = true; this.sound('strain', R.position); }
      if (t > 3.6 && Math.random() < dt * 6) fx.droplet(B.hips.localToWorld(V(0, 0.1, 0.1)));
      if (t >= 4.6) {
        run.split = run.stats.split = true; this.sound('tear', R.position); this.sound('explode', R.position);
        B.torso.position.y = 0; R.updateMatrixWorld(true);
        const halves = splitWaist(fx, this.scene, av, { organs: true }); run.top = halves.top; run.bottom = halves.bottom; run.extra.push(run.top, run.bottom);
        run.topOff = A.worldToLocal(run.top.position.clone()); run.botOff = Bm.worldToLocal(run.bottom.position.clone());
        fx.pool(C.x, 0.1, C.z, 2.4, 120);
      }
      return;
    }
    // after the split: each monster carries its half apart; A drops the top half and stomps the head; then both eat
    const sep = ease(clamp01((t - 4.6) / 0.6));
    if (!run.topDown) { A.updateMatrixWorld(true); run.top.position.copy(A.localToWorld(run.topOff.clone())); run.top.position.z -= sep * 0.35; }
    if (!run.botDown) { Bm.updateMatrixWorld(true); run.bottom.position.copy(Bm.localToWorld(run.botOff.clone())); run.bottom.position.z += sep * 0.35; }
    if (t >= 5.6 && !run.topDown) { run.topDown = true; run.topFall = { v: 0 }; this.sound('thud', run.top.position); }
    if (run.topFall && !run.topFall.done) { const f = run.topFall; f.v -= 20 * dt; run.top.position.y += f.v * dt; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); run.top.quaternion.slerp(q, Math.min(1, dt * 6)); if (run.top.position.y < 0.28) { run.top.position.y = 0.28; run.top.quaternion.copy(q); f.done = true; this.sound('splat', run.top.position); fx.pool(run.top.position.x, 0.1, run.top.position.z, 1.4, 120); } }
    if (t >= 7.6 && !run.botDown) { run.botDown = true; }
    if (run.botDown && run.bottom.position.y > 0.28) { run.bottom.position.y = Math.max(0.28, run.bottom.position.y - dt * 4); }
    const headW = B.head.parent ? B.head.getWorldPosition(V()) : null; this.headAt = headW;
    // claws: A holds the hands until the drop, B holds the feet until it lowers the legs
    if (!run.topDown) { this.ik(A, 0, this.sb.limbPoint(av, 'handR')); this.ik(A, 1, this.sb.limbPoint(av, 'handL')); }
    if (!run.botDown) { this.ik(Bm, 0, this.sb.limbPoint(av, 'footL')); this.ik(Bm, 1, this.sb.limbPoint(av, 'footR')); }
    // stomp: A raises its right pincer high over the head (6.2-7.0) and slams it down at 7.0
    if (t > 5.6 && t < 7.8 && headW) {
      const up = t < 7.0 ? ease(clamp01((t - 6.0) / 0.9)) * 1.4 : t < 7.08 ? 1.4 * (1 - (t - 7.0) / 0.08) : ease(clamp01((t - 7.25) / 0.5)) * 0.8;
      this.ik(A, 1, headW.clone().add(V(0.05, 0.06 + up, 0)), 0);
      A.userData.body.rotation.x = t < 7.0 ? -0.25 * up / 1.4 : 0.15;
      if (t >= 7.06 && !run.stomped) {
        run.stomped = run.stats.stomped = true; this.sound('pop', headW); this.sound('crush', headW); this.sound('splat', headW);
        B.head.scale.set(1.6, 0.2, 1.5);
        const pulp = new THREE.MeshStandardMaterial({ color: '#7a0d0d', roughness: 0.35 });
        av.headGroup?.traverse(c => { if (c.isMesh && !c.userData.gore) c.material = pulp; });
        fx.spray(headW, V(0, 1, 0), 40); fx.splatter(headW, V(0, 0.6, 0.5).normalize(), 26, 1.6); fx.splatter(headW, V(0, 0.6, -0.5).normalize(), 16, 1.4); fx.decals(headW, V(0, -1, 0), 3); fx.pool(headW.x, 0.1, headW.z, 1.1, 120);
        for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.03, 0.06), 0), new THREE.MeshStandardMaterial({ color: Math.random() < 0.4 ? '#c99a78' : Math.random() < 0.5 ? '#d8c9c0' : '#8a1010', roughness: 0.5 })); m.position.copy(headW).add(V(0, 0.1, 0)); fx.chunk(m, V(rand(-3, 3), rand(1, 4), rand(-3, 3)), { bleed: true, half: 0.04 }); }
      }
    } else if (run.topDown && t < 11) this.ik(A, 1, A.localToWorld(V(-0.9, 1.0, 1.0)), 0.3);
    if (run.topDown && t < 11) this.ik(A, 0, A.localToWorld(V(0.9, 1.0, 1.0)), 0.3);
    if (run.botDown && t < 7.8) { this.ik(Bm, 0, Bm.localToWorld(V(0.9, 1.0, 1.0)), 0.3); this.ik(Bm, 1, Bm.localToWorld(V(-0.9, 1.0, 1.0)), 0.3); }
    // eating: B eats the organs out of the bottom half (7.8-11.2), A out of the top half (11.2-14.8)
    const eat = (M, src, kinds, t0, dur, hand) => {
      if (t < t0) return;
      run.eat ||= {}; const st = run.eat[M.id] ||= { i: -1, cur: null };
      const per = dur / kinds.length, idx = Math.floor((t - t0) / per);
      if (idx >= kinds.length) { if (st.cur) { st.cur.parent?.remove(st.cur); st.cur = null; } this.ik(M, hand, M.localToWorld(V(hand ? -0.9 : 0.9, 1.0, 1.0)), 0.3); this.ik(M, 1 - hand, M.localToWorld(V(hand ? 0.9 : -0.9, 1.0, 1.0)), 0.3); return; }
      const k = ((t - t0) % per) / per, mouth = M.userData.mouth.getWorldPosition(V());
      if (idx !== st.i) {
        if (st.cur) st.cur.parent?.remove(st.cur);
        st.i = idx; run.stats.eaten = (run.stats.eaten || 0) + 1; const o = buildOrgan(kinds[idx]); o.scale.setScalar(BODY * 0.75); o.position.copy(src); this.scene.add(o); this.fx.mess.add(o); st.cur = o; run.extra.push(o); this.sound('hit', src); fx.splatter(src, V(0, 1, 0), 8, 1); fx.spray(src, V(0, 1, 0), 12);
      }
      const o = st.cur, p = k < 0.3 ? src.clone().add(V(0, k * 0.4, 0)) : src.clone().lerp(mouth.clone().add(V(0, -0.05, 0.08)), ease((k - 0.3) / 0.35));
      o.position.copy(p); o.rotation.y += dt * 3;
      this.ik(M, hand, k < 0.3 ? src.clone().add(V(0, 0.15, 0)) : p.clone().add(V(0, 0.05, 0)), k < 0.25 ? 0.8 : 0.05);
      this.ik(M, 1 - hand, src.clone().add(V(hand ? 0.3 : -0.3, 0.25, 0)), 0.05);   // the other pincer pins the body down
      M.userData.body.rotation.x = 0.45 * Math.sin(clamp01(k * 1.4) * Math.PI) + 0.25;
      if (k > 0.66) { o.scale.setScalar(BODY * 0.75 * Math.max(0.05, 1 - (k - 0.66) / 0.3)); this.chew(M, t); if (Math.random() < dt * 12) fx.droplet(mouth); if (Math.random() < dt * 3) this.sound('splat', mouth); }
    };
    if (run.botDown) eat(Bm, B.hips.localToWorld(V(0, 0.08, 0.1)), ['intestines', 'stomach', 'liver', 'intestines'], 7.8, 3.4, 0);
    if (run.topDown && t >= 11.2) eat(A, B.torso.localToWorld(V(0, 0.05, 0.1)), ['heart', 'lungs', 'liver'], 11.2, 3.6, 1);
    if (t > 15.2) { delete this.active.cage; this.cut = null; this.sb.onSubtitle(null); for (const M of [A, Bm]) { this.poseMonster(M, 0, 0.4, 0); M.userData.body.rotation.x = 0; } }
  }
}
