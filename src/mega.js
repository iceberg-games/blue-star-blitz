// MEGA MACHINE: a second sandbox yard (east of the gate) with 10 glass chambers linked by conveyors. A soldier put on
// the LOAD deck is carried station to station (forced follow-camera cutscene, SKIP, HUD hidden) and killed slowly:
//  1 NEEDLE PRESS   2 SCALPEL SPIDER   3 HAMMER MILL   4 DRILL RIG   5 BONE BREAKER   6 GUT REEL
//  7 SIMULATION (headset: dream montage of his son growing up, then the ADULT son is killed; the sim glitches out)
//  8 LIMB RIPPER (both arms, both legs)   9 STRIP + SCALP + SKULL SAW (shirt off - boxers stay, hair ripped, skull cap off)
// 10 BRAIN CLAW + CANDY MAKER (claw squishes the brain, the press turns it into a candy that drops out to eat).
// Gore off: the soldier poofs on the deck. Clean Up resets everything.
import * as THREE from 'three';
import { Soldier, S as BODY } from './soldier.js';
import { buildOrgan } from './organs.js';
import { SB } from '../shared/maps.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), c01 = (k) => Math.max(0, Math.min(1, k));
const M = SB.mega, BELT_Y = 0.9, ROOT_Y = BELT_Y + 0.12 * BODY;
export const MEGA_NAMES = ['NEEDLE PRESS', 'SCALPEL SPIDER', 'HAMMER MILL', 'DRILL RIG', 'BONE BREAKER', 'GUT REEL', 'SIMULATION', 'LIMB RIPPER', 'STRIP · SCALP · SKULL', 'BRAIN CLAW · CANDY'];
const DUR = [6, 6, 6, 6, 6, 6, 13, 8, 9, 11];
const SPEED = 7, DREAM = V(64, 0, -150), LOAD = V(M.load[0], 0, M.load[1]);
const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.5, ...o });

// ---- path (polyline) ----
const PTS = M.path.map(([x, z]) => V(x, 0, z)), SEG = [];
let TOTAL = 0; for (let i = 0; i < PTS.length - 1; i++) { const L = PTS[i].distanceTo(PTS[i + 1]); SEG.push({ a: PTS[i], b: PTS[i + 1], s0: TOTAL, L, d: PTS[i + 1].clone().sub(PTS[i]).normalize() }); TOTAL += L; }
export function pathAt(s) {
  s = Math.max(0, Math.min(TOTAL, s)); let g = SEG[SEG.length - 1]; for (const x of SEG) if (s <= x.s0 + x.L) { g = x; break; }
  return { p: g.a.clone().addScaledVector(g.d, s - g.s0), d: g.d.clone() };
}
const side = (d) => V(d.z, 0, -d.x);         // camera side of the line (outside the chambers, inside the yard)

export class Mega {
  constructor(sb) { this.sb = sb; this.scene = sb.scene; this.fx = sb.fx; this.run = null; this.candies = []; this.stats = {}; this.dream = 0; this.glitch = 0; this.t = 0; }
  sound(k, p) { this.sb.sound(k, p); }
  // =====================================================================================================
  build() {
    const g = this.group = new THREE.Group(); g.name = 'mega'; this.scene.add(g);
    const steel = mat({ color: '#7d8794' }), dark = mat({ color: '#2f3338' }), hz = mat({ color: '#d9a21b', metalness: 0.2, roughness: 0.6 });
    this.m = { steel, dark, hz, blade: mat({ color: '#d5dbe0', metalness: 0.95, roughness: 0.15 }), red: mat({ color: '#a51b1b', metalness: 0.2 }), glow: new THREE.MeshBasicMaterial({ color: '#7ff7ff' }) };
    const box = (w, h, d, m, x, y, z, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    this.box = box;
    // conveyor belts (animated texture) on the belt boxes
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x2 = c.getContext('2d'); x2.fillStyle = '#25282b'; x2.fillRect(0, 0, 64, 64); x2.fillStyle = '#3b3f43'; for (let y = 0; y < 64; y += 16) x2.fillRect(0, y, 64, 5);
    const belt = new THREE.CanvasTexture(c); belt.wrapS = belt.wrapT = THREE.RepeatWrapping; this.beltTex = [];
    for (const s of SEG) {
      const t = belt.clone(); t.needsUpdate = true; t.repeat.set(1, s.L / 1.2); t.center.set(0.5, 0.5); this.beltTex.push(t);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.4, s.L + 1.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
      top.rotation.x = -Math.PI / 2; top.rotation.z = Math.atan2(s.d.x, s.d.z) + Math.PI; const mid = s.a.clone().lerp(s.b, 0.5); top.position.set(mid.x, BELT_Y + 0.01, mid.z); top.receiveShadow = true; g.add(top);
      const along = Math.abs(s.d.x) > 0.5;
      box(along ? s.L + 1.6 : 1.6, 0.86, along ? 1.6 : s.L + 1.6, dark, mid.x, 0.43, mid.z);
      for (const e of [-0.78, 0.78]) box(along ? s.L + 1.6 : 0.08, 0.1, along ? 0.08 : s.L + 1.6, hz, mid.x + (along ? 0 : e), BELT_Y + 0.05, mid.z + (along ? e : 0));
    }
    box(1.6, 0.86, 2.4, dark, M.path[0][0] - 0.6, 0.43, M.path[0][1]);
    // LOAD pad + sign
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat({ color: '#d9a21b', metalness: 0, roughness: 0.7 })); pad.rotation.x = -Math.PI / 2; pad.position.set(LOAD.x, 0.01, LOAD.z); g.add(pad);
    this.label('LOAD ▶', V(LOAD.x, 2.4, LOAD.z), 3); this.label('MEGA MACHINE', V(60, 7.5, -26), 12, 2.2);
    // chambers: steel frame edges + number plates + per-station machines
    this.st = [];
    M.ch.forEach(([cx, cz, ax, len, w, H], i) => {
      const X = ax === 'x', lw = X ? len : w, ld = X ? w : len;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(lw, H, ld)), new THREE.LineBasicMaterial({ color: '#8fa2b0' })); edges.position.set(cx, H / 2, cz); g.add(edges);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.14, H, 0.14, steel, cx + dx * lw / 2, H / 2, cz + dz * ld / 2);
      this.label(`${i + 1} · ${MEGA_NAMES[i]}`, V(cx, H + 0.75, cz), Math.max(4, MEGA_NAMES[i].length * 0.32), 0.8);
      const sg = new THREE.Group(); sg.position.set(cx, 0, cz); sg.rotation.y = X ? 0 : Math.PI / 2; g.add(sg);   // station local frame: belt along local x
      this.st.push({ g: sg, c: V(cx, 0, cz), H, w, len });
    });
    this.buildStations(); this.dress(); this.buildDream();
    g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  }
  label(text, p, w = 4, h = 0.75) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d'); x.font = '900 96px Trebuchet MS'; x.textAlign = 'center'; x.strokeStyle = '#111'; x.lineWidth = 12; x.strokeText(text, 512, 115); x.fillStyle = '#ffd23c'; x.fillText(text, 512, 115);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); sp.scale.set(w, w * 0.156, 1); sp.position.copy(p); this.group.add(sp); return sp;
  }
  buildStations() {
    const { steel, dark, hz, blade, red, glow } = this.m, B = this.box, S = this.st;
    // 1 NEEDLE PRESS: a spiked plate on a piston
    { const g = S[0].g, plate = new THREE.Group(); plate.position.y = 3.0; g.add(plate); B(4.4, 0.18, 1.5, dark, 0, 0, 0, plate);
      const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.32, 6), blade, 60), m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0));
      for (let i = 0; i < 60; i++) spikes.setMatrixAt(i, m4.compose(V(-2 + (i % 15) * 0.285, -0.25, -0.55 + Math.floor(i / 15) * 0.37), q, V(1, 1, 1))); plate.add(spikes);
      B(0.25, 1.4, 0.25, steel, 0, 0.75, 0, plate); S[0].plate = plate; }
    // 2 SCALPEL SPIDER: a hub with 4 jointed blade arms
    { const g = S[1].g, hub = new THREE.Group(); hub.position.y = 3.1; g.add(hub); B(0.5, 0.4, 0.5, hz, 0, 0, 0, hub); S[1].arms = [];
      for (let i = 0; i < 6; i++) { const a = new THREE.Group(); a.rotation.y = i * Math.PI / 3; hub.add(a); const up = new THREE.Group(); up.position.x = 0.25; a.add(up); B(1.0, 0.07, 0.07, steel, 0.5, 0, 0, up); const lo = new THREE.Group(); lo.position.x = 1.0; up.add(lo); B(0.06, 0.9, 0.06, steel, 0, -0.45, 0, lo); const bl = B(0.02, 0.28, 0.12, blade, 0, -0.98, 0, lo); void bl; S[1].arms.push({ up, lo }); } S[1].hub = hub; }
    // 3 HAMMER MILL: two big hammers on pivots
    { const g = S[2].g; S[2].ham = [-0.9, 0.9].map((x) => { const p = new THREE.Group(); p.position.set(x, 3.1, -1.6); g.add(p); B(0.12, 0.12, 1.7, steel, 0, 0, 0.85, p); B(0.8, 0.7, 0.7, dark, 0, 0, 1.75, p); for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 6), blade); sp.position.set(-0.27 + (k % 3) * 0.27, -0.45, 1.6 + Math.floor(k / 3) * 0.3); sp.rotation.x = Math.PI; p.add(sp); } B(0.3, 0.3, 0.3, hz, 0, 0, 0, p); return p; }); }
    // 4 DRILL RIG: two drills on rails
    { const g = S[3].g; S[3].drills = [-1, 1].map((s) => { const d = new THREE.Group(); d.position.set(s * 0.8, 2.9, 0); g.add(d); B(0.45, 0.8, 0.45, hz, 0, 0.4, 0, d); B(0.3, 0.2, 0.3, dark, 0, 0.9, 0, d); const bit = new THREE.Group(); d.add(bit); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.95, 10), blade); cone.rotation.x = Math.PI; cone.position.y = -0.47; bit.add(cone); const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 4, 12), blade); spiral.rotation.x = Math.PI / 2; spiral.position.y = -0.2; bit.add(spiral); return { d, bit }; }); B(2.6, 0.12, 0.2, steel, 0, 3.4, 0, g); }
    // 5 BONE BREAKER: four clamp arms that grab wrists/ankles and twist
    { const g = S[4].g; S[4].clamps = [[1.1, 1], [1.1, -1], [-1.1, 1], [-1.1, -1]].map(([x, s]) => { const c = new THREE.Group(); c.position.set(x, 2.6, s * 1.4); g.add(c); B(0.12, 0.12, 0.9, steel, 0, 0, -s * 0.45, c); B(0.34, 0.34, 0.34, red, 0, -0.1, -s * 0.95, c); B(0.3, 0.4, 0.3, hz, 0, 0.2, 0, c); return c; }); }
    // 6 GUT REEL: a spool beside the belt + a chain of gut beads
    { const g = S[5].g, sp = new THREE.Group(); sp.position.set(0, 1.9, -1.55); g.add(sp); const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 20), steel); drum.rotation.x = Math.PI / 2; sp.add(drum); B(0.1, 1.9, 0.1, dark, 0, -0.95, 0, sp); S[5].spool = sp;
      const gut = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), mat({ color: '#d98a8a', roughness: 0.35, metalness: 0 }), 40); gut.count = 0; gut.frustumCulled = false; this.group.add(gut); S[5].gut = gut; }
    // 7 SIMULATION: VR headset on cables
    { const g = S[6].g, hs = new THREE.Group(); hs.position.y = 3.2; g.add(hs); const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat({ color: '#e8ecef', metalness: 0.3 })); hs.add(shell);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.08), glow); visor.position.set(0, -0.07, 0.17); hs.add(visor); S[6].visor = visor;
      for (const s of [-1, 1]) { const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 6), dark); cab.position.set(s * 0.12, 0.8, 0); hs.add(cab); }
      S[6].headset = hs; }
    // 8 LIMB RIPPER: four claws on the roof
    { const g = S[7].g; S[7].claws = [[0.9, 0.7], [0.9, -0.7], [-0.9, 0.7], [-0.9, -0.7]].map(([x, z]) => this.claw(g, V(x, 3.2, z))); }
    // 9 STRIP · SCALP · SKULL: two grabber claws + a ring saw for the skull
    { const g = S[8].g; S[8].claws = [this.claw(g, V(0.3, 3.3, 0.6)), this.claw(g, V(0.3, 3.3, -0.6))];
      const ring = new THREE.Group(); ring.position.y = 3.2; g.add(ring); const disc = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 28), blade); disc.rotation.x = Math.PI / 2; ring.add(disc);
      for (let i = 0; i < 16; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.05, 4), blade); const a = i / 16 * Math.PI * 2; t.position.set(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22); t.rotation.z = -Math.PI / 2; t.rotation.y = -a; ring.add(t); }
      S[8].ring = ring; }
    // 10 BRAIN CLAW + CANDY MAKER: one claw + a press box on the roof with a chute out the side
    { const g = S[9].g; S[9].bclaw = this.claw(g, V(-1.2, 4.3, 0));
      const press = new THREE.Group(); press.position.set(2.6, 4.0, 1.6); g.add(press); B(1.3, 1.0, 1.3, mat({ color: '#e04f9a', metalness: 0.3 }), 0, 0, 0, press); B(0.9, 0.14, 0.9, steel, 0, 0.6, 0, press); S[9].press = press;
      const chute = B(0.6, 0.12, 2.4, steel, 2.6, 2.8, 3.6, g); chute.rotation.x = 0.55; this.label('CANDY', V(S[9].c.x + 2.6, 5.0, S[9].c.z + 1.6), 2.2, 0.6); }
  }
  /** Heavy machine dressing on the far side of stations 1-6: gantry, hazard back panel, hydraulic rams, warning lamp. */
  dress() {
    const { steel, dark } = this.m, B = this.box;
    const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, 128, 32); x.fillStyle = '#e3b11f'; for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 16, 32); x.lineTo(i * 16 + 8, 32); x.lineTo(i * 16 + 24, 0); x.lineTo(i * 16 + 16, 0); x.fill(); }
    const hzT = new THREE.CanvasTexture(c); hzT.wrapS = THREE.RepeatWrapping; hzT.repeat.set(3, 1);
    const panel = new THREE.MeshStandardMaterial({ map: hzT, roughness: 0.7 }), grime = mat({ color: '#3c4148', metalness: 0.6, roughness: 0.6 });
    this.lamps = [];
    this.st.slice(0, 6).forEach((S, i) => {
      const { d } = pathAt(M.ch[i][6]), sw = side(d), loc = S.g.worldToLocal(S.c.clone().add(sw)), f = loc.z > 0 ? -1 : 1, g = S.g, H = S.H;
      for (const px of [-2.7, 2.7]) { B(0.3, H + 0.6, 0.3, dark, px, (H + 0.6) / 2, f * 1.85, g); B(0.5, 0.2, 0.5, steel, px, 0.1, f * 1.85, g); }
      B(5.7, 0.35, 0.35, dark, 0, H + 0.45, f * 1.85, g); B(5.7, 0.3, 3.9, grime, 0, H + 0.2, 0, g);
      const pn = B(4.8, 1.1, 0.08, panel, 0, 1.75, f * 1.95, g); pn.castShadow = false;
      for (const px of [-1.7, 1.7]) { const ram = B(0.16, 1.5, 0.16, steel, px, 2.6, f * 1.6, g); ram.rotation.x = f * 0.35; B(0.24, 0.7, 0.24, dark, px, 3.2, f * 1.75, g).rotation.x = f * 0.35; }
      for (let k = 0; k < 3; k++) { const cab = new THREE.Mesh(new THREE.TorusGeometry(0.5 + k * 0.12, 0.025, 4, 12, Math.PI), dark); cab.position.set(-1 + k * 0.9, H + 0.35, f * 1.6); cab.rotation.x = Math.PI; g.add(cab); }
      const lm = new THREE.MeshBasicMaterial({ color: '#5a1010' }), lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12), lm); lamp.position.set(2.7, H + 0.8, f * 1.85); g.add(lamp); this.lamps.push({ m: lm, i });
    });
  }
  /** A roof claw: telescoping rod + 3 fingers; returns { root, rod, hand, fingers, home }. */
  claw(parent, at) {
    const { steel, dark } = this.m, root = new THREE.Group(); root.position.copy(at); parent.add(root);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), steel); rod.position.y = -0.5; root.add(rod);
    const hand = new THREE.Group(); hand.position.y = -1; root.add(hand); const palm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.12, 10), dark); hand.add(palm);
    const fingers = []; for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.rotation.y = i * Math.PI * 2 / 3; hand.add(f); const k = new THREE.Group(); k.position.set(0.09, -0.04, 0); f.add(k); const seg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.04), steel); seg.position.y = -0.1; k.add(seg); fingers.push(k); }
    const c = { root, rod, hand, fingers, home: at.clone(), ext: 1 }; this.setClaw(c, 1, 0.6); return c;
  }
  setClaw(c, ext, open) { c.ext = ext; c.rod.scale.y = ext; c.rod.position.y = -ext / 2; c.hand.position.y = -ext; for (const f of c.fingers) f.rotation.z = 0.2 + open * 0.7; }
  /** Point a claw (in station-local space) at a world target: extend to it; returns the hand world pos. */
  reach(c, world, k = 1, open = 0.1) {
    const loc = c.root.parent.worldToLocal(world.clone()); const top = c.home.clone();
    const tgt = V(loc.x, loc.y + 0.12, loc.z); const pos = top.clone().lerp(V(tgt.x, top.y, tgt.z), k); c.root.position.copy(pos);
    this.setClaw(c, Math.max(0.3, (top.y - tgt.y) * k + 0.3 * (1 - k)), open); return c.hand.getWorldPosition(V());
  }
  // ---------------- dream set (simulation chamber) ----------------
  buildDream() {
    const g = this.dreamG = new THREE.Group(); g.position.copy(DREAM); g.visible = false; this.scene.add(g);
    const grass = new THREE.Mesh(new THREE.CircleGeometry(9, 32), mat({ color: '#9bd17a', metalness: 0, roughness: 0.9 })); grass.rotation.x = -Math.PI / 2; g.add(grass);
    const tree = new THREE.Group(); tree.position.set(-3, 0, -3); g.add(tree); const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2, 8), mat({ color: '#7a5233', metalness: 0 })); trunk.position.y = 1; tree.add(trunk);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10), mat({ color: '#5fae4c', metalness: 0 })); leaf.position.y = 2.6; tree.add(leaf);
    const house = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 0.3), mat({ color: '#f1e3c8', metalness: 0 })); house.position.set(1.5, 1.3, -4); g.add(house);
    const light = new THREE.PointLight('#ffe7c0', 2.2, 16); light.position.set(0, 4, 2); g.add(light);
    // the son: baby (bundle in a crib), kid, adult - separate figures, only one shown at a time
    const baby = this.baby = new THREE.Group(); baby.position.set(0, 0, 0); g.add(baby);
    const crib = mat({ color: '#f5f5f5', metalness: 0 }); for (const [w, h, d, x, y, z] of [[1.2, 0.08, 0.7, 0, 0.55, 0], [1.2, 0.5, 0.04, 0, 0.8, 0.35], [1.2, 0.5, 0.04, 0, 0.8, -0.35], [0.04, 0.5, 0.7, 0.6, 0.8, 0], [0.04, 0.5, 0.7, -0.6, 0.8, 0]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crib); o.position.set(x, y, z); baby.add(o); }
    for (let i = 0; i < 4; i++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), crib); leg.position.set(i % 2 ? 0.55 : -0.55, 0.27, i < 2 ? 0.3 : -0.3); baby.add(leg); }
    const blanket = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.3, 4, 10), mat({ color: '#9fd0ff', metalness: 0 })); blanket.rotation.z = Math.PI / 2; blanket.position.set(0.05, 0.7, 0); baby.add(blanket);
    const bh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), mat({ color: '#e8b996', metalness: 0 })); bh.position.set(-0.3, 0.72, 0); baby.add(bh); this.babyHead = bh;
    this.kid = new Soldier({ team: 0 }); this.kid.root.scale.setScalar(0.6); this.kid.strip(); this.kid.root.position.set(0, 0, 0); g.add(this.kid.root);
    this.adult = null;
    for (const f of [this.baby, this.kid.root]) f.visible = false;
  }
  newAdult() {
    if (this.adult) { this.adult.root.parent?.remove(this.adult.root); }
    const a = this.adult = new Soldier({ team: 0 }); a.root.position.copy(DREAM); a.root.rotation.y = 0; this.scene.add(a.root); this.fx.mess.add(a.root); return a;
  }
  // =====================================================================================================
  zoneAt(p) { return Math.abs(p.x - LOAD.x) < 1.4 && Math.abs(p.z - LOAD.z) < 1.4 ? 'load' : null; }
  get busy() { return !!this.run; }
  get cutscene() { return this.run ? this.run : null; }
  start(d) {
    if (this.run) return false;
    this.sb.take(d); d.state = 'mega';
    this.run = { d, t: 0, phase: 'fly', pt: 0, s: 0, idx: -1, from: d.av.root.position.clone(), extra: [], stats: { n: (this.stats.n || 0) + 1, stations: [] } };
    this.stats = this.run.stats; this.cam = null; return true;
  }
  reset() {
    const r = this.run; if (r) { r.d.av.root.parent?.remove(r.d.av.root); for (const o of r.extra) o.parent?.remove(o); }
    this.run = null; this.dream = 0; this.glitch = 0; this.sb.onSubtitle(null);
    for (const c of this.candies) c.mesh.parent?.remove(c.mesh); this.candies = [];
    if (this.adult) { this.adult.root.parent?.remove(this.adult.root); this.adult = null; }
    if (!this.group) return;
    this.dreamG.visible = false; this.baby.visible = false; this.kid.root.visible = false;
    const S = this.st; S[0].plate.position.y = 3.0; S[5].gut.count = 0; S[6].headset.position.y = 3.2; S[8].ring.position.y = 3.2; S[9].press.scale.set(1, 1, 1);
    for (const c of [...S[7].claws, ...S[8].claws, S[9].bclaw]) { c.root.position.copy(c.home); this.setClaw(c, 1, 0.6); }
    for (const s of S) s.brainHeld = null;
  }
  skip() { if (!this.run) return false; let n = 0; while (this.run && n++ < 30 * 160) this.update(1 / 30, true); return true; }
  // ---------------- per frame ----------------
  update(dt, fast = false) {
    this.t += dt; if (!this.group) return;
    const moving = this.run && this.run.phase === 'move';
    for (const t of this.beltTex) t.offset.y -= dt * (moving ? SPEED / 1.2 : 0.15);
    for (const L of this.lamps || []) { const on = this.run?.idx === L.i && this.run.phase === 'station'; L.m.color.set(on && Math.sin(this.t * 14) > 0 ? '#ff2a1a' : '#5a1010'); }
    this.st[1].hub.rotation.y += dt * (this.run?.idx === 1 && this.run.phase === 'station' ? 2.4 : 0.3);
    for (const c of this.candies) this.updateCandy(c, dt);
    if (this.run) this.updateRun(dt, fast);
  }
  /** Lay the body on the belt with its hips at path distance s (feet first). */
  layBody(av, s) {
    const { p, d } = pathAt(s), y = d.clone().negate(), z = V(0, 1, 0), x = y.clone().cross(z);
    av.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    av.root.position.copy(p).addScaledVector(d, 0.95 * BODY).setY(ROOT_Y);
  }
  struggle(av, k, t) {
    const B = av.bones, w = Math.sin(t * 9) * 0.25 * k;
    const set = (n, x, y, z) => { if (B[n]?.parent && !B[n].userData.severed) B[n].rotation.set(x, y, z); };
    set('armL', w, 0, -0.25 - Math.abs(w) * 0.5); set('armR', -w, 0, 0.25 + Math.abs(w) * 0.5); set('foreL', -0.3, 0, 0); set('foreR', -0.3, 0, 0);
    set('legL', w * 0.6, 0, -0.06); set('legR', -w * 0.6, 0, 0.06); set('shinL', 0.1, 0, 0); set('shinR', 0.1, 0, 0);
    set('head', -0.2 * k, Math.sin(t * 5) * 0.6 * k, 0);
  }
  updateRun(dt, fast) {
    const r = this.run, av = r.d.av, R = av.root, fx = this.fx; r.t += dt; r.pt += dt;
    if (r.phase === 'fly') {
      const k = c01(r.pt / 1.1); const { p } = pathAt(0); R.position.lerpVectors(r.from, p.clone().setY(ROOT_Y), ease(k)); R.position.y += Math.sin(Math.PI * k) * 3; av.pose(dt, { speed: 0.8, air: true }); this.sb.flail(av, 1);
      this.focus = R.position.clone().setY(R.position.y + 1);
      if (k >= 1) {
        if (!fx.gore) { fx.poof(R.position.clone().setY(1.5)); R.parent?.remove(R); r.stats.poof = true; r.phase = 'poofed'; r.pt = 0; return; }
        r.phase = 'move'; r.pt = 0; r.idx = -1; this.sound('clamp', R.position); this.sb.onSubtitle(null);
      }
      return;
    }
    if (r.phase === 'poofed') { if (r.pt > 1.2) this.finish(); return; }
    const alive = !r.dead;
    if (r.phase === 'move') {
      const next = r.idx + 1, target = next < M.ch.length ? M.ch[next][6] : TOTAL;
      r.s = Math.min(target, r.s + SPEED * dt);
      if (r.s >= target) { if (next >= M.ch.length) { this.finish(); return; } r.idx = next; r.phase = 'station'; r.pt = 0; r.stats.stations.push(next + 1); this.sb.onSubtitle(`${next + 1} · ${MEGA_NAMES[next]}`); this.subT = 2; }
    }
    if (!r.lifted) { this.layBody(av, r.s); av.pose(dt, { speed: 0 }); if (alive) this.struggle(av, r.phase === 'station' ? 1 : 0.5, r.t); else { const B = av.bones; if (B.head?.parent) B.head.rotation.set(0.3, 0.8, 0); } }
    R.updateMatrixWorld(true);
    this.focus = av.bones.hips.getWorldPosition(V());
    if (this.subT != null) { this.subT -= dt; if (this.subT <= 0) { this.subT = null; if (!this.dream) this.sb.onSubtitle(null); } }
    if (r.phase === 'station') {
      const fn = this['st' + (r.idx + 1)]; fn?.call(this, r, r.pt, dt, this.st[r.idx], fast);
      if (r.pt >= DUR[r.idx]) { r.phase = 'move'; r.pt = 0; if (r.idx === M.ch.length - 1) this.finish(); }
    }
  }
  finish() {
    const r = this.run; if (!r) return;
    this.lastStats = r.stats; this.run = null; this.dream = 0; this.glitch = 0; this.sb.onSubtitle(null);
    this.onEnd?.(r);
  }
  // helpers
  wp(av, bone, y = 0) { const b = av.bones[bone]; return b?.parent ? b.localToWorld(V(0, y, 0)) : null; }
  smear(p, n = 2) { const fx = this.fx; for (let i = 0; i < n; i++) fx.decals(p, V(rand(-1, 1), rand(-0.2, 0.9), rand(-1, 1)).normalize(), 2); }
  ev(r, key, t, at) { if (r.pt >= at && !r[key + at]) { r[key + at] = true; return true; } return false; }
  // ---------------- stations ----------------
  st1(r, t, dt, S) {      // NEEDLE PRESS: the spiked plate slams down three times
    const av = r.d.av, fx = this.fx, hits = [1.0, 2.6, 4.2];
    let y = 3.0; for (const h of hits) { const k = t - h; if (k > -0.35 && k < 0) y = 3.0 - ease((k + 0.35) / 0.35) * 1.45; else if (k >= 0 && k < 0.8) y = 1.55 + ease(k / 0.8) * 1.45; }
    S.plate.position.y = y;
    for (const h of hits) if (this.ev(r, 'n', t, h)) {
      this.sound('press', S.c); for (let i = 0; i < 3; i++) fx.woundMark(av, ['armL', 'armR', 'legL', 'legR', 'body', 'thighL', 'thighR', 'uarmL', 'uarmR'][Math.floor(Math.random() * 9)], [0, -1, 0]);
      const c = this.wp(av, 'torso', 0.3); if (c) { fx.spray(c, V(0, 1, 0), 16); this.smear(c, 3); }
    }
  }
  st2(r, t, dt, S) {      // SCALPEL SPIDER: blade arms slash every 0.4 s
    const av = r.d.av, fx = this.fx;
    S.arms.forEach((a, i) => { const k = Math.sin(t * 7 + i * 1.6); a.up.rotation.z = -0.5 - 0.4 * Math.max(0, k); a.lo.rotation.z = 0.3 * k; });
    const n = Math.floor(t / 0.4);
    if (t > 0.6 && t < 5.4 && n !== r.slash) {
      r.slash = n; const zone = ['body', 'armL', 'armR', 'thighL', 'thighR', 'uarmL', 'uarmR', 'legL', 'legR'][n % 9], bone = fx._partBone(av, zone);
      if (bone?.parent) { const at = bone.localToWorld(V(0, -0.1, 0)); fx.sliceMark(av, zone, at.toArray(), [rand(-1, 1), -0.5, rand(-1, 1)]); this.sound('slice', at); if (n % 3 === 0) this.smear(at, 1); }
    }
  }
  st3(r, t, dt, S) {      // HAMMER MILL: alternating hammers on chest and belly, organs burst out
    const av = r.d.av, fx = this.fx, hits = [0.8, 1.6, 2.4, 3.2, 4.0, 4.8];
    S.ham.forEach((h, i) => { let a = -0.9; for (let k = i; k < hits.length; k += 2) { const d = t - hits[k]; if (d > -0.3 && d < 0) a = -0.9 + ease((d + 0.3) / 0.3) * 0.95; else if (d >= 0 && d < 0.4) a = 0.05 - ease(d / 0.4) * 0.95; } h.rotation.x = a; });
    hits.forEach((h, i) => { if (this.ev(r, 'h', t, h)) {
      const c = this.wp(av, 'torso', i % 2 ? 0.1 : 0.32); if (!c) return; this.sound(i % 2 ? 'crush' : 'hit', c); fx.spray(c, V(0, 1, 0), 22); this.smear(c, 3);
      if (i % 2) fx.torsoShot(av, V(rand(-0.3, 0.3), -1, rand(-0.3, 0.3)));
      if (i >= 3) { const o = buildOrgan(['liver', 'stomach', 'intestines'][i - 3]); o.scale.setScalar(BODY * 0.7); o.position.copy(c); fx.chunk(o, V(rand(-1.2, 1.2), rand(3, 5), rand(-1.2, 1.2)), { bleed: true, half: 0.08 }); this.sound('explode', c); }
    } });
  }
  st4(r, t, dt, S) {      // DRILL RIG: two drills bore into shoulder and thigh, slowly
    const av = r.d.av, fx = this.fx;
    const tg = [this.wp(av, 'armL', -0.05) || this.wp(av, 'torso', 0.4), this.wp(av, 'legR', -0.15) || this.wp(av, 'hips', 0)];
    S.drills.forEach((D, i) => { D.bit.rotation.y += dt * 30; const k = ease(c01((t - 0.5 - i * 0.4) / 1.2)) * (1 - ease(c01((t - 5.0) / 0.6))); const loc = S.g.worldToLocal(tg[i].clone()); D.d.position.set(loc.x, 2.9 - k * (2.9 - loc.y - 0.75), loc.z); });
    if (t > 1.5 && t < 5.0) { r.drT = (r.drT || 0) - dt; if (r.drT <= 0) { r.drT = 0.5; this.sound('grind', S.c); this.sound('saw', S.c); for (const p of tg) { fx.spray(p, V(rand(-1, 1), 1, rand(-1, 1)).normalize(), 6); } this.smear(tg[0], 1); } }
    if (this.ev(r, 'd', t, 1.8)) fx.woundMark(av, 'uarmL', [0, -1, 0]);
    if (this.ev(r, 'd', t, 2.4)) fx.woundMark(av, 'thighR', [0, -1, 0]);
  }
  st5(r, t, dt, S) {      // BONE BREAKER: clamps grab wrists/ankles and bend the limbs the wrong way, crack by crack
    const av = r.d.av, fx = this.fx, B = av.bones;
    const parts = [['foreL', 'armL', 1], ['foreR', 'armR', -1], ['shinL', 'legL', 1], ['shinR', 'legR', -1]];
    parts.forEach(([lo, up, s], i) => {
      const k = ease(c01((t - 0.8 - i * 1.1) / 0.5));
      if (B[lo]?.parent) { r.broken ||= {}; if (k > 0) { r.broken[lo] = k; } }
      if (this.ev(r, 'b', t, 0.8 + i * 1.1 + 0.4)) { const p = this.wp(av, lo, -0.05); if (p) { this.sound('crush', p); this.sound('pop', p); fx.spray(p, V(0, 1, 0), 12); fx.woundMark(av, lo === 'foreL' ? 'armL' : lo === 'foreR' ? 'armR' : lo === 'shinL' ? 'legL' : 'legR', [0, 1, 0]); } }
    });
    S.clamps.forEach((c, i) => { c.rotation.x = Math.sin(t * 3 + i) * 0.1; });
    this.brokenPose(av, r);
  }
  brokenPose(av, r) { const B = av.bones; for (const [n, k] of Object.entries(r.broken || {})) if (B[n]?.parent) { const s = n.endsWith('L') ? 1 : -1; B[n].rotation.set(n.startsWith('fore') ? 1.6 * k : -1.4 * k, 0.5 * k * s, 0.6 * k * s); } }
  st6(r, t, dt, S) {      // GUT REEL: belly opened, intestines wound out onto the spool; organs flung at the glass
    const av = r.d.av, fx = this.fx; this.brokenPose(av, r);
    if (this.ev(r, 'g', t, 0.6)) { fx.torsoShot(av, V(0, -1, 0)); const p = this.wp(av, 'torso', 0.08); if (p) { this.sound('tear', p); fx.spray(p, V(0, 1, 0), 26); } }
    S.spool.rotation.z -= dt * (t > 0.8 ? 5 : 0.3);
    const belly = this.wp(av, 'torso', 0.08), spool = S.spool.localToWorld(V(0, 0, 0));
    if (belly && t > 0.8) {
      const n = Math.min(40, Math.floor((t - 0.8) * 9)), m4 = new THREE.Matrix4(); S.gut.count = n;
      for (let i = 0; i < n; i++) { const k = i / 39, p = belly.clone().lerp(spool, k); p.y += Math.sin(k * Math.PI) * 0.5 - k * 0.0 + Math.sin(t * 8 + i) * 0.03; S.gut.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); }
      S.gut.instanceMatrix.needsUpdate = true;
      r.gT = (r.gT || 0) - dt; if (r.gT <= 0) { r.gT = 0.9; this.sound('tear', belly); fx.spray(belly, V(0, 1, 0), 8); fx.droplet(belly); }
    }
    for (const at of [1.6, 3.0, 4.4]) if (this.ev(r, 'o', t, at) && belly) { const o = buildOrgan(['kidneys', 'stomach', 'liver'][Math.round(at) % 3] === 'kidneys' ? 'heart' : ['stomach', 'liver', 'lungs'][Math.round(at) % 3]); o.scale.setScalar(BODY * 0.7); o.position.copy(belly); fx.chunk(o, V(rand(-1.5, 1.5), rand(3, 5), rand(-1.5, 1.5)), { bleed: true, half: 0.08 }); this.sound('explode', belly); this.smear(belly, 2); }
    if (t > DUR[5] - 0.2) { S.gut.count = 0; }
  }
  st7(r, t, dt, S, fast) {   // SIMULATION: headset, dream montage of his son growing up, the ADULT son is killed, glitch out
    const av = r.d.av, fx = this.fx; this.brokenPose(av, r);
    const head = this.wp(av, 'head', 0.08) || this.focus, loc = S.g.worldToLocal(head.clone());
    const down = ease(c01(t / 1.0)) * (1 - ease(c01((t - 12.0) / 0.8)));
    S.headset.position.set(loc.x * down, 3.2 - (3.2 - loc.y - 0.06) * down, loc.z * down); S.visor.material.color.setHSL((t * 0.4) % 1, 0.9, 0.6);
    const D = this.dreamG, sub = (txt) => { if (r.simSub !== txt) { r.simSub = txt; this.sb.onSubtitle(txt); } };
    this.dream = t > 1.2 && t < 11.4 ? 1 : 0;
    this.glitch = t > 9.6 && t < 11.6 ? c01((t - 9.6) / 0.6) : t > 1.0 && t < 1.5 ? 0.6 : 0;
    D.visible = this.dream === 1;
    this.baby.visible = t > 1.2 && t < 3.8; this.kid.root.visible = t > 3.8 && t < 6.0;
    if (this.baby.visible) { sub('SIMULATION · your son · day 1'); this.babyHead.position.y = 0.72 + Math.sin(t * 3) * 0.01; }
    if (this.kid.root.visible) { sub('SIMULATION · your son · age 8'); this.kid.pose(dt, { speed: 0.9 }); this.kid.root.position.set(Math.sin(t) * 0.8, 0, 0.5); this.kid.root.rotation.y = 0.4; const B = this.kid.bones; B.armR.rotation.set(-2.6 + Math.sin(t * 8) * 0.3, 0, 0.3); }
    if (t > 6.0 && !r.adult) { r.adult = this.newAdult(); r.extra.push(r.adult.root); r.adult.root.position.copy(DREAM).add(V(0, 0, 0.5)); r.adult.root.rotation.y = 0.2; r.adultSet = true; }
    if (r.adult && t < 7.9) { sub('SIMULATION · your son · age 25'); r.adult.pose(dt, { speed: 0 }); const B = r.adult.bones; B.armR.rotation.set(-2.5 + Math.sin(t * 6) * 0.3, 0, 0.35); }
    // a steel ram drops out of the sky onto the adult son's head
    if (r.adult && t > 7.3) {
      if (!r.ram) { r.ram = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.4, 14), this.m.dark); this.scene.add(r.ram); r.extra.push(r.ram); }
      const k = c01((t - 7.3) / 0.6); r.ram.position.copy(DREAM).add(V(0, 9 - k * 6.0, 0.5));
      if (t > 7.9 && !r.struck) {
        r.struck = true; r.stats.sim = true; const hp = r.adult.bones.head.getWorldPosition(V());
        if (fx.gore) { this.sound('pop', hp); this.sound('crush', hp); fx.sever(r.adult, 'head', V(0, -1, 0.3), { w: 0.1, d: 0.1, facing: 1, force: 0.4 }); fx.spray(hp, V(0, 1, 0), 40); fx.splatter(hp, V(0, 0.4, 1).normalize(), 26, 1.6); fx.splatter(hp, V(0, 0.4, -1).normalize(), 18, 1.4); fx.pool(hp.x, 0.02, hp.z, 1.6, 30); r.adult.root.rotation.set(0, r.adult.root.rotation.y, 0); fx.ragdoll(r.adult, [0, 0, 1], null, { zone: 'head' }); }
        else { fx.poof(hp); r.adult.root.parent?.remove(r.adult.root); }
        sub('');
      }
    }
    if (t > 9.6 && t < 11.4) sub('S1MULAT10N ERR0R');
    if (t > 11.4 && r.simSub) { r.simSub = null; this.sb.onSubtitle(null); D.visible = false; if (r.adult) { r.adult.root.parent?.remove(r.adult.root); } if (r.ram) r.ram.parent?.remove(r.ram); }
    if (this.ev(r, 's', t, 9.7)) this.sound('strain', S.c);
    if (this.ev(r, 's', t, 1.0)) this.sound('clamp', S.c);
  }
  st8(r, t, dt, S) {      // LIMB RIPPER: claws grab and rip both arms and both legs, one by one
    const av = r.d.av, fx = this.fx, order = [['armL', 'handL', 0], ['armR', 'handR', 1], ['legL', 'footL', 2], ['legR', 'footR', 3]];
    order.forEach(([bone, pt, ci], i) => {
      const c = S.claws[ci], t0 = 0.4 + i * 1.7;
      const B = av.bones[bone];
      if (t < t0 || !B) return;
      const attached = B.parent && !B.userData.severed;
      if (attached) {
        const hand = this.sb.limbPoint(av, pt), k = ease(c01((t - t0) / 0.5));
        const pull = ease(c01((t - t0 - 0.6) / 0.6)), d = hand.clone().sub(this.focus).setY(0).normalize();
        this.reach(c, hand.clone().addScaledVector(d, pull * 0.25).add(V(0, pull * 0.3, 0)), k, k > 0.9 ? 0 : 0.7);
        if (pull > 0.3 && !r['strain' + i]) { r['strain' + i] = true; this.sound('strain', hand); }
        if (t > t0 + 1.25) { this.sound('sever', hand); this.sound('tear', hand); const piece = fx.sever(av, bone, d.clone().add(V(0, 0.6, 0)).normalize(), { w: bone.startsWith('arm') ? 0.1 : 0.14, d: 0.1, force: 0.8 }); if (piece) r.extra.push(piece); fx.spray(hand, V(0, 1, 0), 18); this.smear(this.focus, 3); r.stats.limbs = (r.stats.limbs || 0) + 1; }
      } else { this.setClaw(c, Math.max(0.3, c.ext - dt * 2), 0.6); c.root.position.lerp(c.home, dt * 2); }
    });
  }
  st9(r, t, dt, S) {      // STRIP (shirt off, boxers stay) · SCALP (hair ripped) · SKULL SAW (skull cap off)
    const av = r.d.av, fx = this.fx, B = av.bones, head = this.wp(av, 'head', 0.1) || this.focus;
    // shirt: both claws grab the chest and rip (0.3-2.0)
    const chest = this.wp(av, 'torso', 0.3) || this.focus;
    if (t < 2.4) { const k = ease(c01((t - 0.3) / 0.6)), up = ease(c01((t - 1.2) / 0.5)); S.claws.forEach((c, i) => this.reach(c, chest.clone().add(V(0, up * 0.8, (i ? -1 : 1) * 0.15)), k, k > 0.9 ? 0 : 0.7)); }
    if (this.ev(r, 'x', t, 1.4)) {
      this.sound('tear', chest); av.strip(); r.stats.shirt = true;
      for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3 * BODY, 0.25 * BODY, 0.02 * BODY), new THREE.MeshStandardMaterial({ map: av.mats.uniform.map || null, color: av.mats.uniform.map ? '#ffffff' : '#4b5a3a', roughness: 0.9 })); m.position.copy(chest); fx.chunk(m, V(rand(-2, 2), rand(3, 5), rand(-2, 2)), { bleed: false, half: 0.1, life: 40 }); r.extra.push(m); }
    }
    // hair: claw 0 grabs the head top and rips the scalp (2.6-4.2)
    if (t > 2.4 && t < 4.6) { const k = ease(c01((t - 2.6) / 0.5)), up = ease(c01((t - 3.5) / 0.4)); this.reach(S.claws[0], head.clone().add(V(0, 0.12 + up * 0.9, 0)), k, k > 0.9 ? 0 : 0.7); this.setClaw(S.claws[1], Math.max(0.3, S.claws[1].ext - dt * 2), 0.6); S.claws[1].root.position.lerp(S.claws[1].home, dt * 3); }
    if (this.ev(r, 'x', t, 3.6) && av.hair) {
      this.sound('tear', head); this.sound('slice', head); r.stats.hair = true;
      const hp = av.hair.getWorldPosition(V()); av.hair.parent.remove(av.hair);
      const flying = new THREE.Mesh(av.hair.geometry, av.hair.material); flying.scale.copy(av.hair.scale).multiplyScalar(BODY); flying.position.copy(hp); fx.chunk(flying, V(rand(-1, 1), 4, rand(-1, 1)), { bleed: true, half: 0.06 }); r.extra.push(flying);
      const scalp = new THREE.Mesh(new THREE.SphereGeometry(0.106, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color: '#8c1414', roughness: 0.35 })); scalp.scale.set(0.93, 1.1, 1.04); scalp.position.set(0, 0.012, -0.004); av.headGroup.add(scalp); r.scalp = scalp;
      fx.spray(head, V(0, 1, 0), 20); fx.bleed(scalp, 30, 0.2);
    }
    if (t > 4.6 && t < 5.4) { S.claws[0].root.position.lerp(S.claws[0].home, dt * 4); this.setClaw(S.claws[0], Math.max(0.3, S.claws[0].ext - dt * 3), 0.6); }
    // skull saw: the ring drops around the head and spins (5.0-7.6), the skull cap flies off at 7.6
    const hl = S.g.worldToLocal(head.clone()), k = ease(c01((t - 5.0) / 0.6)) * (1 - ease(c01((t - 8.0) / 0.6)));
    S.ring.position.set(hl.x * k, 3.2 - (3.2 - hl.y + 0.02) * k, hl.z * k); S.ring.rotation.y += dt * (t > 5.6 && t < 7.6 ? 40 : 2);
    S.ring.rotation.x = Math.PI / 2 * k * 0.0;
    if (t > 5.6 && t < 7.6) { r.sawT = (r.sawT || 0) - dt; if (r.sawT <= 0) { r.sawT = 0.35; this.sound('saw', head); this.sound('grind', head); fx.spray(head, V(rand(-1, 1), 0.6, rand(-1, 1)).normalize(), 6); } }
    if (this.ev(r, 'x', t, 7.6)) this.openSkull(r, av, head);
  }
  /** Replace the head with an open bowl (bone rim, red inside) holding a brain; the skull cap (scalp) flies off. */
  openSkull(r, av, head) {
    const fx = this.fx, hm = av.meshes.head; r.stats.skull = true; this.sound('pop', head); this.sound('crush', head);
    const cut = 0.8;
    hm.geometry = new THREE.SphereGeometry(0.1, 20, 16, 0, Math.PI * 2, cut, Math.PI - cut);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.094, 18, 12, 0, Math.PI * 2, cut, Math.PI - cut), new THREE.MeshStandardMaterial({ color: '#6e0b0b', roughness: 0.4, side: THREE.BackSide })); hm.add(inner);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(Math.sin(cut) * 0.098, 0.006, 6, 24), new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.5 })); rim.rotation.x = Math.PI / 2; rim.position.y = Math.cos(cut) * 0.098; hm.add(rim);
    const brain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 2), new THREE.MeshStandardMaterial({ color: '#e7a3b0', roughness: 0.45 }));
    const pos = brain.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const v = V(pos.getX(i), pos.getY(i), pos.getZ(i)); v.multiplyScalar(1 + Math.sin(v.x * 90) * 0.05 + Math.sin(v.z * 110 + v.y * 70) * 0.05); pos.setXYZ(i, v.x, v.y, v.z); } brain.geometry.computeVertexNormals();
    brain.scale.set(0.95, 0.75, 1.1); brain.position.y = 0.03; hm.add(brain); r.brain = brain;
    if (av.face) for (const c of [...av.face.children]) if (c.position.y > 0.075) c.visible = false;
    if (r.scalp) { r.scalp.parent.remove(r.scalp); }
    const cap = new THREE.Group(); const sk = new THREE.Mesh(new THREE.SphereGeometry(0.1 * BODY, 16, 6, 0, Math.PI * 2, 0, cut), new THREE.MeshStandardMaterial({ color: '#8c1414', roughness: 0.4, side: THREE.DoubleSide })); cap.add(sk); cap.position.copy(head);
    fx.chunk(cap, V(rand(-1, 1), 4.5, rand(-1, 1)), { bleed: true, half: 0.07 }); r.extra.push(cap);
    fx.spray(head, V(0, 1, 0), 34); fx.splatter(head, V(0, 1, 0), 20, 1.4); this.smear(head, 4);
  }
  st10(r, t, dt, S) {     // BRAIN CLAW + CANDY MAKER
    const av = r.d.av, fx = this.fx, head = this.wp(av, 'head', 0.1) || this.focus, c = S.bclaw;
    if (!r.brain) { if (t > 1) { r.stats.brain = true; r.stats.candy = true; if (!r.candyMade) { r.candyMade = true; this.dropCandy(); } } return; }
    const bw = r.brain.getWorldPosition(V());
    if (t < 2.0) { const k = ease(c01((t - 0.3) / 1.2)); this.reach(c, bw, k, k > 0.95 ? 0.2 : 0.9); }
    if (this.ev(r, 'c', t, 1.6)) { this.sound('clamp', bw); this.sound('hit', bw); r.dead = true; r.stats.dead = true; }
    if (t >= 1.6 && !r.brainHeld) { r.brainHeld = true; r.grabAt = bw.clone(); this.scene.attach(r.brain); c.hand.attach(r.brain); r.extra.push(r.brain); fx.spray(head, V(0, 1, 0), 20); }
    if (t >= 1.6 && t < 4.8) { const up = ease(c01((t - 1.8) / 0.9)); this.reach(c, r.grabAt.clone().add(V(0, up * 1.1, 0)), 1, 0.1); }
    // squish (3.2-4.6)
    if (t >= 3.2 && t < 4.8) {
      const k = ease(c01((t - 3.2) / 1.2)); r.brain.scale.set(0.95 + k * 0.6, 0.75 * (1 - k * 0.8), 1.1 + k * 0.5); this.setClaw(c, c.ext, -0.2 * k);
      r.sqT = (r.sqT || 0) - dt; if (r.sqT <= 0) { r.sqT = 0.25; const p = r.brain.getWorldPosition(V()); this.sound('crush', p); fx.spray(p, V(rand(-1, 1), 0.3, rand(-1, 1)).normalize(), 10); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.03, 0.06), 0), new THREE.MeshStandardMaterial({ color: '#e7a3b0', roughness: 0.4 })); m.position.copy(p); fx.chunk(m, V(rand(-2, 2), rand(1, 3), rand(-2, 2)), { bleed: true, half: 0.04 }); r.extra.push(m); } }
      if (this.ev(r, 'c', t, 4.0)) { this.sound('pop', r.brain.getWorldPosition(V())); r.stats.brain = true; }
    }
    // carry the squished brain to the candy press (4.8-6.4), press (6.4-7.6), candy out (7.8)
    if (t >= 4.8 && t < 6.6) { const k = ease(c01((t - 4.8) / 1.4)), pw = S.press.getWorldPosition(V()).add(V(0, 0.8, 0)); const loc = S.g.worldToLocal(pw.clone()); c.root.position.lerpVectors(c.home, V(loc.x, c.home.y, loc.z), k); this.setClaw(c, 1 - k * 0.6, 0); }
    if (this.ev(r, 'c', t, 6.6)) { r.brain.visible = false; this.sound('clamp', S.c); }
    if (t >= 6.6 && t < 7.8) { const k = Math.abs(Math.sin((t - 6.6) * 8)); S.press.scale.set(1 + k * 0.08, 1 - k * 0.15, 1 + k * 0.08); r.prT = (r.prT || 0) - dt; if (r.prT <= 0) { r.prT = 0.3; this.sound('press', S.c); } }
    if (t >= 7.8) { S.press.scale.set(1, 1, 1); c.root.position.lerp(c.home, dt * 3); this.setClaw(c, 1, 0.6); }
    if (this.ev(r, 'c', t, 7.8)) { this.dropCandy(); r.stats.candy = true; }
  }
  // ---------------- candy ----------------
  dropCandy() {
    const g = new THREE.Group(); g.name = 'brain-candy';
    const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#ff4fa8'; x.fillRect(i * 8, 0, 8, 16); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, emissive: '#5a1033' })); g.add(ball);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 8), new THREE.MeshStandardMaterial({ color: '#ffd1ea', roughness: 0.4, transparent: true, opacity: 0.85 })); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.27; g.add(w); }
    const light = new THREE.PointLight('#ff5fb0', 1.2, 4); g.add(light);
    const S = this.st[9], start = S.g.localToWorld(V(2.6, 3.0, 2.6));
    g.position.copy(start); this.scene.add(g);
    this.candies.push({ mesh: g, v: V(0, 1.5, 3.6), rest: false, at: this.t });
    this.sound('clamp', start);
  }
  updateCandy(c, dt) {
    const m = c.mesh; m.rotation.y += dt * 2;
    if (!c.rest) { c.v.y -= 20 * dt; m.position.addScaledVector(c.v, dt); if (m.position.y <= 0.25) { m.position.y = 0.25; if (Math.abs(c.v.y) > 2) { c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; } else { c.rest = true; m.position.z = Math.max(m.position.z, M.candy[1] - 0.3); } } }
    else m.position.y = 0.3 + Math.sin(this.t * 3) * 0.06;
  }
  /** Player at p: eat a candy within reach. Returns true if one was eaten. */
  eatNear(p) {
    const i = this.candies.findIndex(c => c.rest && Math.hypot(c.mesh.position.x - p.x, c.mesh.position.z - p.z) < 1.5);
    if (i < 0) return false; const c = this.candies.splice(i, 1)[0]; c.mesh.parent?.remove(c.mesh); this.stats.eaten = (this.stats.eaten || 0) + 1; return true;
  }
  // ---------------- cutscene camera ----------------
  camPose(dt = 1 / 30) {
    const r = this.run, f = this.focus || pathAt(0).p.setY(1.5);
    let pos, look;
    if (this.dream) {          // simulation: watch the son in the dream set
      const t = r.pt, D = DREAM; look = D.clone().add(V(0, t < 3.8 ? 0.8 : t < 6 ? 0.8 : 1.6, 0.4));
      pos = D.clone().add(V(Math.sin(t * 0.25) * 1.2 + 0.6, t < 3.8 ? 1.6 : 2.0, t < 3.8 ? 2.4 : 4.2));
    } else if (!r || r.phase === 'fly' || r.phase === 'poofed') { look = f.clone(); pos = f.clone().add(V(-4, 3, 4)); }
    else {
      const { d } = pathAt(r.s), sd = side(d), st = r.phase === 'station', idx = r.idx;
      const close = st && idx >= 7 ? 1 : 0, dist = st ? (idx >= 7 ? 2.7 : 3.5) : 5.6;
      look = f.clone(); if (st && idx >= 8) look = (this.wp(r.d.av, 'head', 0.05) || f).clone();
      pos = f.clone().addScaledVector(sd, dist).add(V(0, st ? 1.9 - close * 0.2 : 3.0, 0)).addScaledVector(d, st ? -1.2 : -3.5);
      if (st && idx >= 8 && !(idx === 9 && r.pt > 4.8)) { const hd = this.wp(r.d.av, 'head', 0.05) || f; look = hd.clone().add(V(0, idx === 9 && r.pt > 1.6 ? Math.min(1, (r.pt - 1.6) / 1.5) * 0.7 : 0, 0)); pos = hd.clone().addScaledVector(sd, 1.6).add(V(0, 1.25, 0)).addScaledVector(d, -0.9); }
      if (st && idx === 9 && r.pt > 4.8) look = this.st[9].press.getWorldPosition(V()).add(V(0, -1.5, 1.5));
      if (st && idx === 9 && r.pt > 7.6) look = this.candies.length ? this.candies[this.candies.length - 1].mesh.position.clone() : look;
      if (st && idx === 9 && r.pt > 7.0) pos = V(this.st[9].c.x - 1.5, 2.6, this.st[9].c.z + 8);
    }
    const a = 1 - Math.pow(0.02, dt);
    if (!this.cam) this.cam = { pos: pos.clone(), look: look.clone() };
    const jump = this.cam.pos.distanceTo(pos) > 40;   // cut (dream <-> chamber) instead of a long pan
    if (jump) { this.cam.pos.copy(pos); this.cam.look.copy(look); } else { this.cam.pos.lerp(pos, a); this.cam.look.lerp(look, a * 1.4 > 1 ? 1 : a * 1.4); }
    return { pos: this.cam.pos.clone(), look: this.cam.look.clone() };
  }
}
