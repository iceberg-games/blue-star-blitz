// Visual effects: animated muzzle flash particles, tracers, wall impact dust, hit "splatter" bursts
// (small spiky deep-crimson particles modeled on Colin's Roblox 'Blood Effect Particle Splatter' reference),
// dark red floor drip cylinders, ragdolls, coin sparkles. Everything is small and fades in a few seconds.
import * as THREE from 'three';
import { rayWorld, rayWorldHit } from '../shared/physics.js';
import { SoldierRagdoll } from './ragdoll.js';

const rand = (a, b) => a + Math.random() * (b - a);

function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Realistic irregular blood splat: lumpy main pool (smooth low-frequency outline), satellite droplets, a few
// directional streaks ending in teardrops, darker clotted core and a soft wet sheen. Several random variants.
function splatTexture(seed, pool = false) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const blob = (cx, cy, R, k = 1, ph = r() * 6) => {
    const h = [2 + Math.floor(r() * 2), 4 + Math.floor(r() * 3), 7 + Math.floor(r() * 4)], amp = [0.18 * k, 0.1 * k, 0.05 * k];
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2; let rad = 1;
      for (let j = 0; j < 3; j++) rad += amp[j] * Math.sin(a * h[j] + ph * (j + 1));
      const x = cx + Math.cos(a) * R * rad, y = cy + Math.sin(a) * R * rad; i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.fill();
  };
  const C = N / 2, R = N * (pool ? 0.17 + r() * 0.04 : 0.2 + r() * 0.06);
  g.fillStyle = '#6e0707';
  // streaks (thrown blood) with teardrop heads
  const ns = pool ? 0 : 2 + Math.floor(r() * 4);
  for (let i = 0; i < ns; i++) {
    const a = r() * Math.PI * 2, len = R * (0.9 + r() * 1.2), w = R * (0.08 + r() * 0.1);
    const x1 = C + Math.cos(a) * (R * 0.6), y1 = C + Math.sin(a) * (R * 0.6), x2 = C + Math.cos(a) * (R * 0.6 + len), y2 = C + Math.sin(a) * (R * 0.6 + len);
    g.lineCap = 'round'; g.strokeStyle = '#6e0707';
    for (let k = 0; k < 6; k++) { g.lineWidth = w * (1 - k / 7); g.beginPath(); g.moveTo(x1 + (x2 - x1) * k / 6, y1 + (y2 - y1) * k / 6); g.lineTo(x1 + (x2 - x1) * (k + 1) / 6, y1 + (y2 - y1) * (k + 1) / 6); g.stroke(); }
    g.beginPath(); g.ellipse(x2, y2, w * 0.9, w * 1.25, a + Math.PI / 2, 0, Math.PI * 2); g.fill();
  }
  blob(C, C, R, 1.3);
  // satellite droplets, denser near the pool
  for (let i = 0; i < (pool ? 9 : 26); i++) { const a = r() * Math.PI * 2, d = R * (1.05 + Math.pow(r(), 1.6) * 1.7), q = Math.max(1.2, R * 0.13 * (1 - (d / R - 1) / 2) * (0.4 + r())); g.beginPath(); g.ellipse(C + Math.cos(a) * d, C + Math.sin(a) * d, q, q * (0.7 + r() * 0.5), a, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(58,3,3,0.75)'; blob(C + R * 0.08, C + R * 0.05, R * 0.62, 1.1);          // clotted core
  g.fillStyle = 'rgba(40,2,2,0.5)'; blob(C + R * 0.05, C, R * 0.3, 0.8);
  const sh = g.createRadialGradient(C - R * 0.3, C - R * 0.35, 0, C - R * 0.3, C - R * 0.35, R * 0.55);
  sh.addColorStop(0, 'rgba(200,60,60,0.35)'); sh.addColorStop(1, 'rgba(200,60,60,0)'); g.fillStyle = sh; g.fillRect(0, 0, N, N);   // wet sheen
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function spikyGeometry() {
  const geo = new THREE.IcosahedronGeometry(0.5, 1), p = geo.attributes.position, v = new THREE.Vector3();
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = v.toArray().map(x => x.toFixed(3)).join();
    if (!seen.has(k)) seen.set(k, rand(0.82, 1.18));
    v.multiplyScalar(seen.get(k)); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}

export class FX {
  constructor(scene, getMap) {
    this.scene = scene; this.getMap = getMap; this.items = []; this.gore = true; this.mess = new Set();   // mess = long-lived blood/chunks (Clean Up)
    this.flashTex = radialTexture([[0, 'rgba(255,255,230,1)'], [0.25, 'rgba(255,220,90,0.95)'], [0.6, 'rgba(255,120,20,0.45)'], [1, 'rgba(255,80,0,0)']]);
    this.smokeTex = radialTexture([[0, 'rgba(200,200,200,0.6)'], [1, 'rgba(200,200,200,0)']]);
    this.splatTex = [1, 2, 3, 4, 5].map(splatTexture);
    this.mistTex = radialTexture([[0, 'rgba(120,8,8,0.95)'], [0.35, 'rgba(105,6,6,0.7)'], [0.7, 'rgba(90,5,5,0.25)'], [1, 'rgba(80,4,4,0)']]);
    this.spikyGeos = [0, 1, 2].map(spikyGeometry);
    this.bloodMat = new THREE.MeshStandardMaterial({ color: '#7a0a0a', roughness: 0.25, metalness: 0.1, emissive: '#200000', transparent: true });
    this.dripGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    this.poolTex = [11, 12, 13, 14].map(k => splatTexture(k, true));
    this.flatGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.tracerGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1, true); this.tracerGeo.rotateX(Math.PI / 2); this.tracerGeo.translate(0, 0, 0.5);
    this.sparkGeo = new THREE.BoxGeometry(0.03, 0.03, 0.22);
  }
  later(sec, fn) { const g = this.gen | 0; this.add(new THREE.Object3D(), sec, null, () => { if ((this.gen | 0) === g) fn(); }); }
  add(obj, life, update, onEnd) { this.scene.add(obj); this.items.push({ obj, life, max: life, update, onEnd }); }

  floorY(x, y, z) { const m = this.getMap(), t = rayWorld(m, [x, y + 0.3, z], [0, -1, 0], 40); return y + 0.3 - Math.min(t, y + 0.3 + (m.holes ? 6 : 0)); }   // pits (map.holes) go below 0

  // ---------- muzzle flash: animated sprites + forward sparks + light ----------
  muzzle(pos, dir, big = 1) {
    const g = new THREE.Group(); g.position.copy(pos);
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.position.copy(dir).multiplyScalar(0.12 * i); sp.material.rotation = Math.random() * 6.28;
      sp.userData.s = (0.45 - i * 0.1) * big; g.add(sp);
    }
    const sparks = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.sparkGeo, new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const v = dir.clone().multiplyScalar(rand(6, 11)).add(new THREE.Vector3(rand(-2, 2), rand(-1.5, 2.5), rand(-2, 2)));
      m.lookAt(v); m.userData.v = v; g.add(m); sparks.push(m);
    }
    const light = new THREE.PointLight('#ffb347', 6 * big, 6); g.add(light);
    this.add(g, 0.09, (it, dt, k) => {
      g.children.forEach(c => { if (c.isSprite) { c.scale.setScalar(c.userData.s * (0.6 + (1 - k) * 0.9)); c.material.opacity = k; c.material.rotation += dt * 8; } });
      sparks.forEach(s => { s.position.addScaledVector(s.userData.v, dt); s.material.opacity = k; });
      light.intensity = 6 * big * k;
    });
    // little smoke puff that drifts up
    const smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, opacity: 0.35 }));
    smoke.position.copy(pos).addScaledVector(dir, 0.2);
    this.add(smoke, 0.6, (it, dt, k) => { smoke.position.y += dt * 0.6; smoke.scale.setScalar(0.25 + (1 - k) * 0.6); smoke.material.opacity = 0.3 * k; });
  }

  tracer(from, to) {
    const len = from.distanceTo(to); if (len < 0.5) return;
    const m = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(from); m.lookAt(to);
    const seg = Math.min(6, len * 0.4), dur = Math.min(0.18, len / 220 + 0.05);
    m.scale.set(1, 1, seg);
    const dir = to.clone().sub(from).normalize();
    this.add(m, dur, (it, dt, k) => {
      const t = 1 - k, head = Math.min(len, t * len * 1.1);
      m.position.copy(from).addScaledVector(dir, Math.max(0, head - seg)); m.scale.z = Math.min(seg, head) || 0.01;
      m.material.opacity = 0.85 * Math.min(1, k * 2);
    });
  }

  impact(p, normalish) {
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, color: '#d8d0c0' }));
      s.position.copy(p); const v = new THREE.Vector3(rand(-1, 1), rand(0.3, 1.6), rand(-1, 1)).addScaledVector(normalish, 1.2);
      this.add(s, 0.45, (it, dt, k) => { s.position.addScaledVector(v, dt); s.scale.setScalar(0.12 + (1 - k) * 0.25); s.material.opacity = 0.7 * k; });
    }
  }

  // ---------- hit splatter: blood mist puffs + round droplets that move, spread, spin and shrink ----------
  splatter(p, dir, count = 6, size = 1) {
    if (!this.gore) return;
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.mistTex, transparent: true, depthWrite: false }));
      const s0 = rand(0.22, 0.42) * size; sp.scale.setScalar(s0 * 0.4); sp.position.copy(p);
      sp.material.rotation = Math.random() * 6.28;
      const v = (dir ? dir.clone().multiplyScalar(rand(1.2, 3)) : new THREE.Vector3()).add(new THREE.Vector3(rand(-1.4, 1.4), rand(0, 2), rand(-1.4, 1.4)));
      const spin = rand(-6, 6), life = rand(0.45, 0.8);
      this.add(sp, life, (it, dt, k) => {
        v.y -= 7 * dt; v.multiplyScalar(1 - dt * 2.5); sp.position.addScaledVector(v, dt);
        const t = 1 - k, grow = t < 0.18 ? t / 0.18 : 1;          // pop out, then shrink away
        sp.scale.setScalar(s0 * (0.4 + 0.6 * grow) * (0.25 + 0.75 * k));
        sp.material.rotation += spin * dt; sp.material.opacity = Math.min(1, k * 2.2);
      });
    }
    // a few 3D spiky bits for depth
    for (let i = 0; i < Math.ceil(count / 2); i++) {
      const m = new THREE.Mesh(this.spikyGeos[i % 3], this.bloodMat.clone());
      const s0 = rand(0.07, 0.13) * size; m.scale.setScalar(s0); m.position.copy(p);
      const v = (dir ? dir.clone().multiplyScalar(rand(1.5, 3.5)) : new THREE.Vector3()).add(new THREE.Vector3(rand(-1.6, 1.6), rand(0.4, 2.4), rand(-1.6, 1.6)));
      const av = new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9));
      this.add(m, rand(0.5, 0.8), (it, dt, k) => {
        v.y -= 9 * dt; m.position.addScaledVector(v, dt);
        m.rotation.x += av.x * dt; m.rotation.y += av.y * dt; m.rotation.z += av.z * dt;
        m.scale.setScalar(s0 * (0.3 + 0.7 * k)); m.material.opacity = Math.min(1, k * 2);
      });
    }
  }

  // ---------- floor drips: flat dark red cylinders on the ground that fade after a few seconds ----------
  drip(x, y, z, r = rand(0.08, 0.28)) {
    if (!this.gore) return;
    const fy = this.floorY(x, y, z);
    const m = new THREE.Mesh(this.flatGeo, this.flatBlood(Math.random() < 0.5 ? this.splatTex : this.poolTex));
    m.position.set(x, fy + 0.012 + Math.random() * 0.004, z); m.rotation.y = Math.random() * 6.28; m.scale.set(r * 0.3, 1, r * 0.3); m.receiveShadow = true;
    const life = rand(4.5, 6);
    this.add(m, life, (it, dt, k) => {
      const t = it.max - it.life;
      const spread = Math.min(1, 0.3 + t * 2.5);             // splat out quickly
      m.scale.x = m.scale.z = r * spread * 1.9;
      m.material.opacity = Math.min(0.92, k * 3);            // fade over the last third
    });
  }
  /** Drop of liquid that falls from p and leaves a drip cylinder where it lands. */
  droplet(p) {
    if (!this.gore) return;
    const m = new THREE.Mesh(this.spikyGeos[0], this.bloodMat.clone()); m.scale.setScalar(0.035); m.position.copy(p);
    const v = new THREE.Vector3(rand(-0.6, 0.6), rand(-0.5, 0.6), rand(-0.6, 0.6)), floor = this.floorY(p.x, p.y, p.z);
    this.add(m, 2, (it, dt) => {
      v.y -= 14 * dt; m.position.addScaledVector(v, dt);
      if (m.position.y <= floor + 0.02) { it.life = 0; this.drip(m.position.x, m.position.y + 0.05, m.position.z, rand(0.04, 0.12)); }
    });
  }

  // ---------- ragdoll ----------
  /**
   * Turn an avatar into a falling ragdoll. The body tips over along the shot direction, bounces,
   * and its limbs flop with damped springs. Spawns splatter bursts + drips in sequence along the fall.
   */
  ragdoll(avatar, dir, onDone, { zone = 'body', heavy = false } = {}) {
    if (avatar.isSoldier) return this.ragdollSoldier(avatar, dir, onDone, { zone, heavy });
    const root = avatar.root;
    const d = new THREE.Vector3(dir?.[0] || 0, 0, dir?.[2] || 1); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize();
    const vel = d.clone().multiplyScalar(rand(2.5, 4)).setY(rand(1.5, 2.6));
    const axis = new THREE.Vector3(0, 1, 0).cross(d).normalize();   // tip over around this axis
    let angle = 0, angVel = rand(5, 7), landed = false;
    const baseQ = root.quaternion.clone();
    const limbs = ['armL', 'armR', 'legL', 'legR', 'head'].map(n => ({ b: avatar.bones[n], v: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), rest: new THREE.Euler(rand(-1.4, 0.8), rand(-0.6, 0.6), rand(-1.2, 1.2)) }));
    let dripT = 0, burstT = 0.05, bursts = 0, pooled = false;
    this.damage(avatar, zone, d);
    const tmpQ = new THREE.Quaternion(), chest = new THREE.Vector3();
    const groundY = this.floorY(root.position.x, root.position.y + 1, root.position.z);
    this.mess.add(root);
    this.add(new THREE.Object3D(), avatar.isSoldier ? 40 : 6, (it, dt, k) => {
      const t = it.max - it.life;
      vel.y -= 20 * dt; root.position.addScaledVector(vel, dt);
      // lying-down pivot: body falls to ~90deg; root origin is at feet so lift slightly when flat
      if (!landed) { angVel += 6 * dt; angle += angVel * dt; if (angle >= Math.PI / 2) { angle = Math.PI / 2; angVel = -angVel * 0.25; landed = true; } }
      else { angVel += (Math.PI / 2 - angle) * 60 * dt; angVel *= 1 - dt * 8; angle += angVel * dt; }
      const floor = groundY + Math.sin(angle) * 0.25;
      if (root.position.y < floor) { root.position.y = floor; vel.y = Math.abs(vel.y) > 2 ? -vel.y * 0.25 : 0; vel.x *= 0.6; vel.z *= 0.6; }
      if (landed && root.position.y <= floor + 0.01) { vel.x *= 1 - dt * 6; vel.z *= 1 - dt * 6; }
      root.quaternion.copy(tmpQ.setFromAxisAngle(axis, angle).multiply(baseQ));
      for (const l of limbs) {   // floppy limbs: damped spring toward a random slack pose
        for (const a of ['x', 'y', 'z']) { l.v[a] += (l.rest[a] - l.b.rotation[a]) * 30 * dt; l.v[a] *= 1 - dt * 5; l.b.rotation[a] += l.v[a] * dt; }
      }
      // spiky splatter bursts in sequence along the fall + light drip trail
      root.updateMatrixWorld(true); avatar.bones.torso.getWorldPosition(chest);
      burstT -= dt;
      if (bursts < 5 && burstT <= 0) { bursts++; burstT = rand(0.12, 0.22); this.splatter(chest, d, bursts === 1 ? 12 : 4, bursts === 1 ? 1.3 : 0.8); }
      if (landed && !pooled && t > 0.6) { pooled = true; this.pool(chest.x, chest.y, chest.z, heavy ? 1.6 : 0.9, avatar.isSoldier ? 60 : 9); }
      dripT -= dt;
      if (t < 1.6 && dripT <= 0) { dripT = rand(0.07, 0.13); this.droplet(chest); }
      // fade out/sink at the end
      if (k < 0.25) { root.position.y -= dt * 0.4; avatar.allMats.forEach(m => { m.transparent = true; m.opacity = k / 0.25; }); }
    }, () => { this.scene.remove(root); this.mess.delete(root); avatar.dispose(); onDone?.(); });
    // floor drips under and around where they fall (staggered so it looks like dripping)
    const base = root.position.clone().addScaledVector(d, 1.3);
    for (let i = 0; i < 7; i++) this.later((150 + i * rand(120, 260)) / 1000, () => this.drip(base.x + rand(-0.8, 0.8), base.y + 0.5, base.z + rand(-0.8, 0.8)));
  }

  /** Soldier ragdoll: jointed verlet skeleton (src/ragdoll.js) collapses naturally; blood bursts, pool, drips. */
  ragdollSoldier(av, dir, onDone, { zone = 'body', heavy = false } = {}) {
    const d = new THREE.Vector3(dir?.[0] || 0, 0, dir?.[2] || 1); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize();
    this.damage(av, zone, d);
    const rd = new SoldierRagdoll(av, (x, y, z) => this.floorY(x, y, z), d.clone().multiplyScalar(heavy ? 4 : 2.2).setY(heavy ? 2 : 0.6));
    av.ragdoll = rd; this.mess.add(av.root);
    let burstT = 0.05, bursts = 0, pooled = false, dripT = 0, t = 0;
    this.add(new THREE.Object3D(), 40, (it, dt, k) => {
      t += dt; const sub = Math.max(1, Math.ceil(dt / (1 / 60)));
      if (rd.rest < 1.5) for (let i = 0; i < sub; i++) rd.step(dt / sub);
      const chest = rd.chest();
      burstT -= dt; if (bursts < 5 && burstT <= 0) { bursts++; burstT = rand(0.12, 0.22); this.splatter(chest, d, bursts === 1 ? 12 : 4, bursts === 1 ? 1.3 : 0.8); }
      if (!pooled && t > 1.0) { pooled = true; this.pool(chest.x, chest.y, chest.z, heavy ? 1.6 : 1.1, 60); }
      dripT -= dt; if (t < 2 && dripT <= 0) { dripT = rand(0.07, 0.13); this.droplet(chest); }
      if (k < 0.15) av.allMats.forEach(m => { m.transparent = true; m.opacity = k / 0.15; });
    }, () => { this.scene.remove(av.root); this.mess.delete(av.root); av.dispose(); onDone?.(); });
  }

  // ---------- stylized blocky damage (approved look: half-head-ref.jpg) ----------
  // Flat-colored, Roblox-like: the block is shortened, the cut face gets a pale pink flesh cap with a dark red
  // border rim, dark red drips run down the sides, and small droplets spray from the cut. No wounds/bones/organs.
  /**
   * Build a wound cap on `parent` at local height y for a block w x d.
   * facing +1: cap faces up (head), drips run DOWN the sides over the block (length up to `side`).
   * facing -1: cap faces down (limb end), drips hang down off the end edge.
   */
  woundCap(parent, w, d, y, facing = 1, side = 0.4) {
    const g = new THREE.Group(); g.position.y = y; parent.add(g);
    const rimMat = new THREE.MeshStandardMaterial({ color: '#9b1010', roughness: 0.45 });
    const fleshMat = new THREE.MeshStandardMaterial({ color: '#f0a99a', roughness: 0.7 });
    const dripMat = new THREE.MeshStandardMaterial({ color: '#8e0d0d', roughness: 0.35, metalness: 0.05 });
    // thin inset rim + flesh plate on the cut face, a small block-colored margin left around it (like the reference)
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.93, 0.012, d * 0.93), rimMat); rim.position.y = facing * 0.006; g.add(rim);
    const flesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.014, d * 0.8), fleshMat); flesh.position.y = facing * 0.0075; g.add(flesh);
    // drips: flat rounded streaks that start at the rim and run along the side faces, ending in a teardrop blob
    const drips = [], sides = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    const k = Math.max(w, d) / 0.62;
    for (const [sx, sz] of sides) {
      const n = Math.random() < 0.2 ? 0 : 1 + (Math.random() < 0.55 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const along = n === 2 ? (i ? rand(0.12, 0.34) : rand(-0.34, -0.12)) : rand(-0.3, 0.3);
        const len = rand(0.35, 1) * side, r = rand(0.022, 0.032) * k;
        const drip = new THREE.Group();
        drip.position.set(sx ? sx * (w / 2 + 0.004) : along * w, 0, sz ? sz * (d / 2 + 0.004) : along * d);
        drip.rotation.y = sx ? Math.PI / 2 : 0;                     // local z = face normal -> flatten along it
        const streak = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, 1, 10), dripMat); streak.scale.z = 0.45; drip.add(streak);
        const blob = new THREE.Mesh(new THREE.SphereGeometry(r * 1.35, 12, 8), dripMat); blob.scale.set(1, 1.25, 0.5); drip.add(blob);
        // a short run over the top edge so the drip connects to the rim
        const lip = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.012, 0.06 * k), dripMat); lip.position.set(0, facing * 0.004, -0.03 * k * (sx || sz) * (sx ? 1 : 1)); drip.add(lip);
        lip.position.z = -0.03 * k; drip.scale.set(1, 1, sx ? (sx > 0 ? 1 : -1) : (sz > 0 ? 1 : -1));
        g.add(drip);
        drips.push({ drip, streak, blob, len, r, speed: rand(0.6, 1.2) });
        streak.scale.y = 0.001; blob.position.y = 0;
      }
    }
    // grow the drips over ~1.5 s (frame-driven, follows ragdoll since it's parented)
    this.add(new THREE.Object3D(), 1.6, (it, dt) => {
      for (const D of drips) {
        const L = Math.min(D.len, (D.drip.userData.l || 0) + dt * D.speed * D.len * 1.3); D.drip.userData.l = L;
        D.streak.scale.y = Math.max(0.001, L); D.streak.position.y = -facing * L / 2;
        D.blob.position.y = -facing * L;
      }
    });
    return g;
  }
  /** Small droplets spraying up/out from a point (the reference's droplets above the cut). */
  spray(p, up, n = 8) {
    if (!this.gore) return;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.dropGeo || (this.dropGeo = new THREE.SphereGeometry(1, 8, 6)), this.bloodMat.clone());
      const r = rand(0.025, 0.06) * (this.dropScale || 1); m.scale.set(r, r * 1.5, r); m.position.copy(p).add(new THREE.Vector3(rand(-0.2, 0.2), 0, rand(-0.2, 0.2)));
      const v = up.clone().multiplyScalar(rand(1.5, 3.6)).add(new THREE.Vector3(rand(-0.8, 0.8), 0, rand(-0.8, 0.8)));
      const floor = this.floorY(p.x, p.y, p.z);
      this.add(m, 2.5, (it, dt) => {
        v.y -= 12 * dt; m.position.addScaledVector(v, dt);
        m.lookAt(m.position.clone().add(v)); m.rotateX(Math.PI / 2);   // stretch along motion (teardrop)
        if (m.position.y <= floor + 0.02) { it.life = 0; this.drip(m.position.x, floor + 0.05, m.position.z, rand(0.04, 0.1)); }
      });
    }
  }

  /** Apply a hit-zone effect to an avatar about to ragdoll: top | head | armL | armR | legL | legR | body */
  /** Persistent bleeding from a stump/wound object: drips + droplets for `secs`, leaving drops/pools that stay. */
  bleed(obj, secs = 25, rate = 0.22) {
    if (!this.gore) return;
    let t = 0, acc = 0; const wp = new THREE.Vector3();
    this.add(new THREE.Object3D(), secs, (it, dt) => {
      t += dt; acc += dt; if (acc < rate * (1 + t / 12)) return; acc = 0;
      if (!obj.parent) { it.life = 0; return; }
      obj.getWorldPosition(wp); this.droplet(wp);
    });
  }
  /** Sever a soldier part at its joint: the part (bone group + children) flies off with physics, both cut faces get the
   *  approved flesh cap (pale pink, dark red rim, drips), heavy spray, persistent bleeding from the stump. */
  sever(av, boneName, dir, { w = 0.1, d = 0.1, facing = -1, force = 1 } = {}) {
    const bone = av.bones[boneName]; if (!bone || !bone.parent || bone.userData.severed) return null;
    bone.userData.severed = true;
    const parent = bone.parent; parent.updateMatrixWorld(true);
    const stump = this.woundCap(parent, w, d, bone.position.y, facing, 0.12); stump.position.x = bone.position.x; stump.position.z = bone.position.z;
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
    bone.matrixWorld.decompose(wp, wq, ws);
    parent.remove(bone);
    const piece = new THREE.Group(); piece.position.copy(wp); piece.quaternion.copy(wq); piece.scale.copy(ws);
    bone.position.set(0, 0, 0); bone.quaternion.identity(); piece.add(bone);
    this.woundCap(bone, w, d, 0, -facing, 0.1);
    if (boneName === 'head') this.spine(bone);                       // the spinal cord comes off with the head
    else { this.boneStub(stump, w, facing); this.boneStub(bone, w, -facing, true); }
    const out = dir.clone().setY(0).normalize();
    const v = out.multiplyScalar(rand(3, 5) * force).add(new THREE.Vector3(rand(-1, 1), rand(3, 5.5) * force, rand(-1, 1)));
    this.chunk(piece, v, { bleed: true, half: 0.08 });
    stump.getWorldPosition(wp);
    const up = new THREE.Vector3(0, facing, 0).applyQuaternion(stump.getWorldQuaternion(wq)).add(new THREE.Vector3(0, 0.5, 0)).normalize();
    this.spray(wp, up, 16); this.splatter(wp, dir, 14, 1.3); this.decals(wp, dir, 4);
    for (let i = 1; i <= 14; i++) this.later(i * 0.16, () => { if (stump.parent) { stump.getWorldPosition(wp); up.set(0, facing, 0).applyQuaternion(stump.getWorldQuaternion(wq)).add(new THREE.Vector3(0, 0.5, 0)).normalize(); this.spray(wp, up, i % 2 ? 6 : 2); } });   // arterial pulses
    this.bleed(stump, 40, 0.16); this.bleed(bone, 20, 0.3);
    this.sound?.('sever', wp);
    return piece;
  }
  /** Bone end sticking out of a cut face (pale bone with a red marrow core). `piece`: on the flying part. */
  boneStub(parent, w, facing, piece = false) {
    this._boneM ||= new THREE.MeshStandardMaterial({ color: '#e8e0c8', roughness: 0.55 });
    this._marrowM ||= new THREE.MeshStandardMaterial({ color: '#7d0c0c', roughness: 0.4 });
    const len = piece ? 0.035 : 0.05, r = w * 0.22;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, len, 10), this._boneM); b.position.y = facing * len / 2; parent.add(b);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 10, 6), this._boneM); knob.position.y = facing * len; knob.scale.y = 0.5; parent.add(knob);
    const mar = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 10), this._marrowM); mar.position.y = facing * (len + r * 0.5 + 0.001); mar.rotation.x = facing > 0 ? -Math.PI / 2 : Math.PI / 2; parent.add(mar);
    return b;
  }
  /** Spinal cord: a bloody chain of vertebrae hanging from a severed head (in the head bone's space, meters). */
  spine(headBone) {
    this._boneM ||= new THREE.MeshStandardMaterial({ color: '#e8e0c8', roughness: 0.55 });
    const disc = new THREE.MeshStandardMaterial({ color: '#a0121a', roughness: 0.35, emissive: '#2a0000' }), cord = new THREE.MeshStandardMaterial({ color: '#c9a0a0', roughness: 0.4 });
    let parent = headBone, y = 0.0; const chain = [];
    for (let i = 0; i < 9; i++) {
      const seg = new THREE.Group(); seg.position.set(0, y, i === 0 ? -0.01 : 0); seg.rotation.x = 0.12 + Math.random() * 0.1; seg.rotation.z = (Math.random() - 0.5) * 0.15; parent.add(seg);
      const r = 0.024 - i * 0.0012;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.026, 10), this._boneM); body.position.y = -0.016; seg.add(body);
      const proc = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.03), this._boneM); proc.position.set(0, -0.016, -r - 0.01); seg.add(proc);   // spinous process
      for (const s of [-1, 1]) { const tp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.01), this._boneM); tp.position.set(s * (r + 0.008), -0.016, -0.004); seg.add(tp); }
      const d = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.007, 10), disc); d.position.y = -0.032; seg.add(d);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.036, 6), cord); c.position.set(0, -0.016, -r * 0.55); seg.add(c);
      if (Math.random() < 0.6) { const streak = new THREE.Mesh(new THREE.BoxGeometry(r * 0.8, 0.03, 0.004), disc); streak.position.set((Math.random() - 0.5) * r, -0.016, r + 0.001); seg.add(streak); }
      chain.push(seg); parent = seg; y = -0.036;
    }
    // flesh tatters + blood at the top of the cord, and the cord swings as the head tumbles
    const tatter = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), disc); tatter.scale.set(1.3, 0.6, 1); tatter.position.y = -0.01; headBone.add(tatter);
    let t = 0; this.add(new THREE.Object3D(), 25, (it, dt) => { t += dt; chain.forEach((sg, i) => { sg.rotation.x = 0.12 + Math.sin(t * 9 - i * 0.8) * 0.12 * Math.exp(-t * 0.5); }); });
    const tip = new THREE.Object3D(); chain[chain.length - 1].add(tip); tip.position.y = -0.036; this.bleed(tip, 15, 0.2);
    return chain;
  }
  /** Soldier hit-zone damage. */
  damageSoldier(av, zone, dir) {
    const wp = new THREE.Vector3();
    if (zone === 'top') {                                   // approved half-head look: helmet knocked off, head cut flat, flesh cap
      if (av.helmet?.parent) { av.helmet.getWorldPosition(wp); const hq = av.helmet.getWorldQuaternion(new THREE.Quaternion()); const hs = av.helmet.getWorldScale(new THREE.Vector3());
        av.helmet.userData.knocked = true; av.helmet.parent.remove(av.helmet); const h = new THREE.Group(); h.position.copy(wp); h.quaternion.copy(hq); h.scale.copy(hs); h.add(av.helmet); av.helmet.position.set(0, 0, 0);
        this.chunk(h, dir.clone().multiplyScalar(4).add(new THREE.Vector3(0, 5, 0)), { bleed: false, half: 0.1 }); }
      const hg = av.headGroup; for (const c of [...hg.children]) if (c !== av.meshes.head) c.visible = c.geometry?.type === 'CylinderGeometry' && c.position.y < 0;
      const head = av.meshes.head; head.scale.y *= 0.62; head.position.y -= 0.03;
      const cap = this.woundCap(hg, 0.17, 0.18, 0.035, 1, 0.09);
      hg.updateMatrixWorld(true); cap.getWorldPosition(wp);
      this.spray(wp, new THREE.Vector3(0, 1, 0), 18); this.splatter(wp, new THREE.Vector3(0, 1, 0).add(dir.clone().multiplyScalar(0.4)), 14, 1.2);
      for (let i = 1; i <= 6; i++) this.later(i * 0.15, () => { if (cap.parent) { cap.getWorldPosition(wp); this.spray(wp, new THREE.Vector3(0, 1, 0), 4); } });
      this.bleed(cap, 30, 0.2); return;
    }
    if (zone === 'body' || zone === 'torso') return this.torsoShot(av, dir);
    if (zone === 'head') return this.sever(av, 'head', dir, { w: 0.11, d: 0.11, facing: 1, force: 1.3 });
    if (zone === 'armL' || zone === 'armR') return this.sever(av, 'fore' + zone[3], dir, { w: 0.085, d: 0.085 });
    if (zone === 'uarmL' || zone === 'uarmR') return this.sever(av, 'arm' + zone[4], dir, { w: 0.1, d: 0.1 });
    if (zone === 'legL' || zone === 'legR') return this.sever(av, 'shin' + zone[3], dir, { w: 0.11, d: 0.11 });
    if (zone === 'thighL' || zone === 'thighR') return this.sever(av, 'leg' + zone[5], dir, { w: 0.14, d: 0.14 });
  }
  /** Torso hit on a soldier: entry wound with a soaked stain, exit spray out the back and heavy splatter on walls behind. */
  torsoShot(av, dir, { at = null } = {}) {
    if (!this.gore) return;
    const d = dir.clone().normalize(), torso = av.bones.torso; torso.updateMatrixWorld(true);
    const hole = this.stain(torso, new THREE.Vector3(rand(-0.06, 0.06), rand(0.22, 0.42), 0.13), 0.05);
    const wp = new THREE.Vector3(); hole.getWorldPosition(wp);
    const back = wp.clone().addScaledVector(d, 0.35);
    this.spray(back, d.clone().setY(0.25).normalize(), 22); this.splatter(back, d, 16, 1.4); this.spray(wp, d.clone().negate().setY(0.4).normalize(), 6);
    this.decals(back, d, 9); this.decals(back, d.clone().setY(-0.5).normalize(), 3);
    this.bleed(hole, 40, 0.2); this.sound?.('hit', wp);
    return hole;
  }
  /** Blood-soaked entry wound on a part (local position, meters): dark hole + spreading stain on the uniform. */
  stain(bone, lp, size = 0.04) {
    const g = new THREE.Group(); g.position.copy(lp); g.lookAt(new THREE.Vector3(lp.x * 3, lp.y, lp.z * 3)); bone.add(g);
    const st = new THREE.Mesh(new THREE.CircleGeometry(size, 14), new THREE.MeshStandardMaterial({ color: '#4a0606', roughness: 0.3, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    st.position.z = 0.004; st.scale.setScalar(0.3); g.add(st);
    const hole = new THREE.Mesh(new THREE.SphereGeometry(size * 0.35, 8, 6), new THREE.MeshStandardMaterial({ color: '#1a0000', roughness: 0.2 })); hole.position.z = 0.002; hole.scale.z = 0.4; g.add(hole);
    this.add(new THREE.Object3D(), 3, (it, dt, k) => { st.scale.setScalar(0.3 + (1 - k) * 0.9); });
    return g;
  }
  damage(av, zone, dir) {
    if (av.isSoldier) { if (this.gore && zone) this.damageSoldier(av, zone, dir); return; }
    if (!this.gore || !zone || zone === 'body' || zone === 'head') return;
    const wp = new THREE.Vector3(), up = new THREE.Vector3();
    if (zone === 'top') {
      const m = av.meshes.head, full = 0.62, h = full * 0.78;
      m.scale.y = h; m.position.y = h / 2;                                // shortened from the top, bottom anchored
      const skin = av.mats.skin; m.material = [skin, skin, skin, skin, skin, skin];   // face removed
      if (av.cos.hat) av.cos.hat.visible = false;
      if (av.cos.acc && av.cos.acc.parent === av.bones.head) av.cos.acc.visible = false;
      const cap = this.woundCap(av.bones.head, 0.62, 0.62, h, 1, h * 0.6);
      av.bones.head.updateMatrixWorld(true); cap.getWorldPosition(wp); up.set(0, 1, 0).applyQuaternion(cap.getWorldQuaternion(new THREE.Quaternion()));
      this.spray(wp, up, 10); this.splatter(wp, up.clone().add(dir.clone().multiplyScalar(0.4)), 10, 1);
      for (let i = 1; i <= 5; i++) this.later(i * 0.16, () => { cap.getWorldPosition(wp); up.set(0, 1, 0).applyQuaternion(cap.getWorldQuaternion(new THREE.Quaternion())); this.spray(wp, up, 3); });
      return;
    }
    const bone = av.bones[zone], m = av.meshes[zone]; if (!bone || !m) return;
    const L = 0.55; m.scale.y = L; m.position.y = -L / 2;                 // shortened from the end (pivot at shoulder/hip)
    const cap = this.woundCap(bone, 0.5, 0.5, -L, -1, L * 0.5);
    if (zone === 'armR') av.handR.position.y = -L;
    bone.updateMatrixWorld(true); cap.getWorldPosition(wp);
    const out = new THREE.Vector3(0, -1, 0).applyQuaternion(cap.getWorldQuaternion(new THREE.Quaternion()));
    this.spray(wp, out.clone().add(new THREE.Vector3(0, 0.6, 0)).normalize(), 8); this.splatter(wp, dir, 10, 1);
    // the cut-off end of the block tumbles away, capped the same way on its cut face
    const piece = new THREE.Group(); const pm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1 - L, 0.5), m.material); pm.castShadow = true; piece.add(pm);
    this.woundCap(piece, 0.5, 0.5, (1 - L) / 2, 1, (1 - L) * 0.5);
    piece.position.copy(wp); piece.quaternion.copy(bone.getWorldQuaternion(new THREE.Quaternion()));
    this.chunk(piece, dir.clone().multiplyScalar(3).add(new THREE.Vector3(0, 2.5, 0)));
    for (let i = 1; i <= 5; i++) this.later(i * 0.15, () => { cap.getWorldPosition(wp); this.droplet(wp); });
  }

  /** A loose blocky chunk with simple physics; stays until Clean Up (or 25 s). Leaves blood where it lands. */
  chunk(mesh, vel, { bleed = true, half = 0.12, life = 25 } = {}) {
    const av = new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    let rest = false;
    this.scene.add(mesh); this.mess.add(mesh);
    this.add(new THREE.Object3D(), life, (it, dt, k) => {
      if (!rest) {
        vel.y -= 20 * dt; mesh.position.addScaledVector(vel, dt);
        mesh.rotation.x += av.x * dt; mesh.rotation.y += av.y * dt; mesh.rotation.z += av.z * dt;
        const floor = this.floorY(mesh.position.x, mesh.position.y + 0.5, mesh.position.z) + half;
        if (mesh.position.y < floor) {
          mesh.position.y = floor;
          if (Math.abs(vel.y) > 2.5) { vel.y *= -0.3; vel.x *= 0.6; vel.z *= 0.6; av.multiplyScalar(0.5); if (bleed && this.gore) this.drip(mesh.position.x, floor, mesh.position.z, rand(0.1, 0.25)); }
          else { rest = true; mesh.rotation.x = Math.round(mesh.rotation.x / (Math.PI / 2)) * (Math.PI / 2); mesh.rotation.z = Math.round(mesh.rotation.z / (Math.PI / 2)) * (Math.PI / 2); if (bleed && this.gore) this.pool(mesh.position.x, floor, mesh.position.z, rand(0.25, 0.5), 25); }
        }
      }
      if (k < 0.1) mesh.scale.multiplyScalar(0.92);
    }, () => { this.scene.remove(mesh); this.mess.delete(mesh); });
  }

  /** Spreading dark red pool on the floor under a body. */
  pool(x, y, z, size = 1, life = 9) {
    if (!this.gore) return;
    const fy = this.floorY(x, y + 0.5, z);
    const m = new THREE.Mesh(this.flatGeo, this.flatBlood(this.poolTex)); m.rotation.y = Math.random() * 6.28; m.receiveShadow = true;
    m.position.set(x + rand(-0.2, 0.2), fy + 0.015, z + rand(-0.2, 0.2)); m.scale.set(0.05, 1, 0.05); this.mess.add(m);
    this.add(m, life, (it, dt, k) => {
      const t = it.max - it.life, g = Math.min(1, t / 3.5), r = size * (1 - Math.pow(1 - g, 2));
      m.scale.x = r * 2; m.scale.z = r * 1.8; m.material.opacity = Math.min(0.95, k * 4);
    }, () => this.mess.delete(m));
  }

  /** Wet, irregular blood material for floor drips/pools (random texture variant). */
  flatBlood(set) { return new THREE.MeshStandardMaterial({ map: set[Math.floor(Math.random() * set.length)], transparent: true, depthWrite: false, roughness: 0.18, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }); }
  /** Splat decals on walls/floor behind a hit (raycast along the shot). */
  decals(p, dir, count = 3) {
    if (!this.gore) return;
    const map = this.getMap();
    for (let i = 0; i < count; i++) {
      const d = dir.clone().add(new THREE.Vector3(rand(-0.35, 0.35), rand(-0.5, 0.2), rand(-0.35, 0.35))).normalize();
      const h = rayWorldHit(map, p.toArray(), d.toArray(), 8); if (!h) continue;
      const n = new THREE.Vector3(...h.n), at = p.clone().addScaledVector(d, h.t).addScaledVector(n, 0.012);
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: this.splatTex[i % 5], transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3 }));
      sp.position.copy(at); sp.lookAt(at.clone().add(n)); sp.rotateZ(Math.random() * 6.28);
      const s = rand(0.4, 0.95) * (1 - h.t / 10); sp.scale.setScalar(0.01); this.mess.add(sp);
      this.add(sp, 14, (it, dt, k) => { const t = it.max - it.life; sp.scale.setScalar(s * Math.min(1, t * 8)); sp.material.opacity = Math.min(1, k * 4); }, () => this.mess.delete(sp));
    }
  }

  /** Cut-face plate for a chunk: pale pink flesh with a dark red rim (same look as the wound cap), on +y. */
  _chunkCap(m, sx, sy, sz) {
    this._rimM ||= new THREE.MeshStandardMaterial({ color: '#9b1010', roughness: 0.45 });
    this._fleshM ||= new THREE.MeshStandardMaterial({ color: '#f0a99a', roughness: 0.7 });
    const rim = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.94, 0.01, sz * 0.94), this._rimM); rim.position.y = sy / 2 + 0.004; m.add(rim);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.78, 0.012, sz * 0.78), this._fleshM); fl.position.y = sy / 2 + 0.006; m.add(fl);
  }
  /** SHREDDER: every R6 part is subdivided into small blocky chunks thrown out of `out` direction. */
  shred(av, out = new THREE.Vector3(0, 1, 0), { origin = null } = {}) {
    av.root.updateMatrixWorld(true);
    const c = new THREE.Vector3(); av.bones.torso.getWorldPosition(c);
    if (!this.gore) { this.poof(av.root.position); av.root.parent?.remove(av.root); return; }
    const parts = av.isSoldier ? ['head', 'torso', 'abdomen', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'] : ['head', 'torso', 'armL', 'armR', 'legL', 'legR'];
    for (const k of parts) {
      const mesh = av.meshes[k]; if (!mesh) continue;
      const geo = mesh.geometry; geo.computeBoundingBox(); const bb = geo.boundingBox, size = new THREE.Vector3(); bb.getSize(size); size.multiply(mesh.getWorldScale(new THREE.Vector3()));
      const n = [size.x, size.y, size.z].map(v => Math.max(1, Math.min(4, Math.round(v / 0.3))));
      const cell = new THREE.Vector3(size.x / n[0], size.y / n[1], size.z / n[2]);
      const q = mesh.getWorldQuaternion(new THREE.Quaternion()), center = mesh.getWorldPosition(new THREE.Vector3());
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const mat = mats.length > 4 && k !== 'head' ? mats[4] : mats[0];
      for (let ix = 0; ix < n[0]; ix++) for (let iy = 0; iy < n[1]; iy++) for (let iz = 0; iz < n[2]; iz++) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(cell.x * 0.98, cell.y * 0.98, cell.z * 0.98), mat); g.castShadow = true;
        if (Math.random() < 0.55) this._chunkCap(g, cell.x, cell.y, cell.z);
        const local = new THREE.Vector3((ix + 0.5) / n[0] - 0.5, (iy + 0.5) / n[1] - 0.5, (iz + 0.5) / n[2] - 0.5).multiply(size).applyQuaternion(q);
        g.position.copy(center).add(local); g.quaternion.copy(q);
        const v = out.clone().multiplyScalar(rand(3, 7)).add(new THREE.Vector3(rand(-3, 3), rand(1, 4), rand(-3, 3)));
        this.chunk(g, v, { bleed: Math.random() < 0.5 });
      }
    }
    av.root.parent?.remove(av.root);
    const o = origin || c;
    this.splatter(o, out, 30, 1.4); this.spray(o, out, 30);
    for (let i = 1; i <= 8; i++) this.later(i * 0.1, () => { this.spray(o, out, 8); this.splatter(o, out, 6, 1.2); });
    this.decals(o, out.clone().add(new THREE.Vector3(0, 0, -1)), 8); this.decals(o, new THREE.Vector3(0, -1, 0), 4);
    this.later(0.5, () => this.pool(o.x, o.y, o.z, 2.2, 30));
  }
  /** CRUSHER: the body compresses and flattens (bottom anchored), with heavy bleeding and a big pool. */
  crush(av, { dur = 0.35 } = {}) {
    const root = av.root, base = root.position.clone();
    if (!this.gore) { this.poof(base); root.parent?.remove(root); return; }
    this.mess.add(root);
    let t = 0, burst = false;
    this.add(new THREE.Object3D(), 30, (it, dt) => {
      t += dt; const k = Math.min(1, t / dur), e = k * k;
      root.scale.set(1 + e * 0.45, 1 - e * 0.86, 1 + e * 0.45);
      if (k >= 1 && !burst) {
        burst = true; const p = base.clone().add(new THREE.Vector3(0, 0.25, 0));
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, d = new THREE.Vector3(Math.cos(a), 0.15, Math.sin(a)); this.splatter(p, d, 6, 1.3); this.spray(p, d.clone().setY(0.6).normalize(), 4); }
        for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, d = new THREE.Vector3(Math.cos(a), -0.3, Math.sin(a)); this.decals(p, d, 1); }
        this.pool(base.x, base.y, base.z, 2.8, 30);
        for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, r = rand(0.5, 1.6); this.drip(base.x + Math.cos(a) * r, base.y, base.z + Math.sin(a) * r, rand(0.1, 0.3)); }
        for (let i = 1; i <= 10; i++) this.later(i * 0.25, () => { const a = Math.random() * 6.28; this.droplet(base.clone().add(new THREE.Vector3(Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9))); });
      }
    }, () => { root.parent?.remove(root); this.mess.delete(root); });
  }

  /** Poof (gore off): a white smoke puff instead of blood. */
  poof(p) {
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, color: '#ffffff' }));
      s.position.copy(p).add(new THREE.Vector3(rand(-0.5, 0.5), rand(0, 2), rand(-0.5, 0.5))); const v = new THREE.Vector3(rand(-2, 2), rand(0.5, 2.5), rand(-2, 2));
      this.add(s, 0.8, (it, dt, k) => { s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 3); s.scale.setScalar(0.6 + (1 - k) * 1.4); s.material.opacity = k; });
    }
  }

  /** Remove every chunk, pool, decal and drip (sandbox Clean Up). */
  cleanUp() {
    this.gen = (this.gen | 0) + 1;              // cancels pending delayed blood (later)
    const items = this.items; this.items = [];
    for (const it of items) { this.scene.remove(it.obj); try { it.onEnd?.(); } catch {} }
    this.items.length = 0;                       // anything an onEnd queued
    for (const m of this.mess) { this.scene.remove(m); m.parent?.remove(m); }
    this.mess.clear();
  }

  coinSparkle(p) {
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, color: '#ffe066', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.position.copy(p); const v = new THREE.Vector3(rand(-2, 2), rand(1, 3.5), rand(-2, 2));
      this.add(s, 0.5, (it, dt, k) => { v.y -= 6 * dt; s.position.addScaledVector(v, dt); s.scale.setScalar(0.25 * k); s.material.opacity = k; });
    }
  }

  // ---------- barrel smoke / steam wisps: thin curling grey wisps rise from the muzzle for a while after firing ----------
  barrelSmoke(muzzleObj, heat = 1) {
    if (!muzzleObj) return;
    const st = muzzleObj.userData.smoke || (muzzleObj.userData.smoke = { heat: 0, acc: 0, active: false });
    st.heat = Math.min(3, st.heat + heat);
    if (st.active) return; st.active = true;
    const wp = new THREE.Vector3();
    this.add(new THREE.Object3D(), 60, (it, dt) => {
      st.heat = Math.max(0, st.heat - dt * 0.55); st.acc += dt;
      if (!muzzleObj.parent || st.heat <= 0.02) { it.life = 0; return; }
      const every = 0.07 / Math.min(1, st.heat + 0.2);
      if (st.acc < every) return; st.acc = 0;
      muzzleObj.getWorldPosition(wp);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: '#d8dadc', transparent: true, depthWrite: false, opacity: 0 }));
      s.position.copy(wp); const v = new THREE.Vector3(rand(-0.08, 0.08), rand(0.35, 0.6), rand(-0.08, 0.08)), ph = rand(0, 6), a0 = Math.min(0.32, 0.1 + st.heat * 0.1);
      this.add(s, rand(1.6, 2.4), (it2, dt2, k) => {
        const t = it2.max - it2.life; v.x += Math.sin(t * 3 + ph) * dt2 * 0.25; v.z += Math.cos(t * 2.4 + ph) * dt2 * 0.25; v.y *= 1 - dt2 * 0.25;
        s.position.addScaledVector(v, dt2); s.scale.setScalar(0.06 + t * 0.22); s.material.opacity = a0 * Math.min(1, t * 6) * k; s.material.rotation += dt2 * 0.6;
      });
    }, () => { st.active = false; });
  }
  /** Frag grenade explosion: flash, fireball, dust + smoke column, debris, scorch. */
  explosion(p) {
    const light = new THREE.PointLight('#ffb060', 30, 18, 2); light.position.copy(p).add(new THREE.Vector3(0, 0.6, 0));
    this.add(light, 0.35, (it, dt, k) => { light.intensity = 30 * k; });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.position.copy(p); const v = new THREE.Vector3(rand(-1, 1), rand(0.3, 1.4), rand(-1, 1)).multiplyScalar(rand(2, 5));
      this.add(s, rand(0.25, 0.45), (it, dt, k) => { s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 4); s.scale.setScalar(1.2 + (1 - k) * 2.6); s.material.opacity = k; });
    }
    for (let i = 0; i < 22; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: i % 3 ? '#5b5148' : '#3a342e', transparent: true, depthWrite: false }));
      s.position.copy(p); const v = new THREE.Vector3(rand(-1, 1), rand(0.4, 1.6), rand(-1, 1)).multiplyScalar(rand(1.5, 4));
      this.add(s, rand(2.5, 4.5), (it, dt, k) => { s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 1.6); v.y += dt * 0.4; s.scale.setScalar(1 + (1 - k) * 5); s.material.opacity = 0.75 * k; });
    }
    const dm = new THREE.MeshStandardMaterial({ color: '#3a2c20', roughness: 1 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(rand(0.05, 0.16), rand(0.05, 0.12), rand(0.05, 0.16)), dm); m.position.copy(p);
      const v = new THREE.Vector3(rand(-1, 1), rand(0.8, 2), rand(-1, 1)).multiplyScalar(rand(3, 8)), fy = this.floorY(p.x, p.y + 0.5, p.z);
      this.add(m, rand(1.2, 2.2), (it, dt, k) => { v.y -= 20 * dt; m.position.addScaledVector(v, dt); if (m.position.y < fy) { m.position.y = fy; v.set(0, 0, 0); } m.rotation.x += dt * 9; });
    }
    const sc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20), new THREE.MeshBasicMaterial({ color: '#15110d', transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    sc.rotation.x = -Math.PI / 2; sc.position.set(p.x, this.floorY(p.x, p.y + 0.5, p.z) + 0.02, p.z); this.add(sc, 60, (it, dt, k) => { sc.material.opacity = 0.7 * Math.min(1, k * 4); });
  }
  _partBone(av, zone) { const B = av.bones; return ({ armL: B.foreL, armR: B.foreR, uarmL: B.armL, uarmR: B.armR, legL: B.shinL, legR: B.shinR, thighL: B.legL, thighR: B.legR, head: B.head, top: B.head })[zone] || B.torso; }
  /** Knife slice: a visible open cut on the struck body part (stays on the body), plus a spurt. */
  sliceMark(av, zone, at, dir) {
    if (!this.gore || !av?.bones) return;
    const bone = this._partBone(av, zone); if (!bone || bone.userData.severed && !bone.parent) return;
    bone.updateMatrixWorld(true);
    const lp = bone.worldToLocal(new THREE.Vector3(...at));
    // push the cut onto the part's surface (parts are ~0.05-0.17 m in radius around the bone axis)
    const rad = bone === av.bones.torso ? 0.15 : bone === av.bones.head ? 0.1 : 0.065, hz = Math.hypot(lp.x, lp.z) || 1;
    lp.x = lp.x / hz * rad; lp.z = lp.z / hz * rad;
    if (bone === av.bones.torso) lp.y = Math.max(0.05, Math.min(0.45, lp.y)); else if (bone === av.bones.head) lp.y = Math.max(0.04, Math.min(0.2, lp.y)); else lp.y = Math.max(-0.28, Math.min(-0.03, lp.y));
    const g = new THREE.Group(); g.position.copy(lp); g.lookAt(lp.clone().multiplyScalar(2)); g.rotateZ(rand(-0.9, 0.9));
    const cut = new THREE.Mesh(new THREE.BoxGeometry(rand(0.07, 0.11), 0.014, 0.012), this.bloodMat); g.add(cut);
    const flesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.005, 0.014), new THREE.MeshStandardMaterial({ color: '#e7a4a0', roughness: 0.5 })); flesh.position.z = 0.002; g.add(flesh);
    bone.add(g);
    const wp = new THREE.Vector3(); g.getWorldPosition(wp);
    this.spray(wp, new THREE.Vector3(...dir).negate().setY(0.4).normalize(), 7); this.splatter(wp, new THREE.Vector3(...dir), 5, 0.7);
    this.bleed(g, 14, 0.5);
    return g;
  }
  /** Gunshot wound on a limb (not severed): bullet hole + persistent drip. */
  woundMark(av, zone, dir) {
    if (!this.gore || !av?.bones) return;
    const bone = this._partBone(av, zone); bone.updateMatrixWorld(true);
    const torso = bone === av.bones.torso, head = bone === av.bones.head;
    const hole = this.stain(bone, torso ? new THREE.Vector3(rand(-0.08, 0.08), rand(0.15, 0.42), 0.14) : head ? new THREE.Vector3(0.05, 0.15, 0.08) : new THREE.Vector3(rand(-0.02, 0.02), -0.12, 0.06), torso ? 0.05 : 0.035);
    const wp = new THREE.Vector3(); hole.getWorldPosition(wp);
    this.spray(wp, new THREE.Vector3(...dir).setY(0.3).normalize(), 14); this.splatter(wp, new THREE.Vector3(...dir), 10, 1.1); this.decals(wp, new THREE.Vector3(...dir), 4);
    this.sound?.('hit', wp);
    this.bleed(hole, 40, 0.3);
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.life -= dt;
      const k = Math.max(0, it.life / it.max);
      it.update?.(it, dt, k);
      if (it.life <= 0) {
        this.scene.remove(it.obj); it.onEnd?.();
        it.obj.traverse?.(o => { if (o.material && o.material !== this.bloodMat) o.material.dispose?.(); });
        this.items.splice(i, 1);
      }
    }
  }
}
