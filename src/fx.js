// Visual effects: animated muzzle flash particles, tracers, wall impact dust, hit "splatter" bursts
// (small spiky deep-crimson particles modeled on Colin's Roblox 'Blood Effect Particle Splatter' reference),
// dark red floor drip cylinders, ragdolls, coin sparkles. Everything is small and fades in a few seconds.
import * as THREE from 'three';
import { rayWorld } from '../shared/physics.js';

const rand = (a, b) => a + Math.random() * (b - a);

function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Irregular multi-pointed splat sprite (deep crimson with darker core), a few random variants.
function splatTexture(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const spikes = 9 + Math.floor(r() * 6);
  const path = (scale) => {
    g.beginPath();
    for (let i = 0; i <= spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2, out = i % 2 === 0;
      const rad = (out ? 30 + r() * 30 : 12 + r() * 9) * scale;
      const x = 64 + Math.cos(a) * rad, y = 64 + Math.sin(a) * rad; i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
  };
  g.fillStyle = '#8a0c0c'; path(1); g.fill();
  g.fillStyle = '#5c0606'; path(0.6); g.fill();
  g.fillStyle = 'rgba(190,40,40,0.55)'; g.beginPath(); g.ellipse(56, 54, 8, 5, -0.6, 0, Math.PI * 2); g.fill(); // wet highlight
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function spikyGeometry() {
  const geo = new THREE.IcosahedronGeometry(0.5, 1), p = geo.attributes.position, v = new THREE.Vector3();
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = v.toArray().map(x => x.toFixed(3)).join();
    if (!seen.has(k)) seen.set(k, Math.random() < 0.45 ? rand(1.5, 2.3) : rand(0.55, 0.8));
    v.multiplyScalar(seen.get(k)); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}

export class FX {
  constructor(scene, getMap) {
    this.scene = scene; this.getMap = getMap; this.items = [];
    this.flashTex = radialTexture([[0, 'rgba(255,255,230,1)'], [0.25, 'rgba(255,220,90,0.95)'], [0.6, 'rgba(255,120,20,0.45)'], [1, 'rgba(255,80,0,0)']]);
    this.smokeTex = radialTexture([[0, 'rgba(200,200,200,0.6)'], [1, 'rgba(200,200,200,0)']]);
    this.splatTex = [1, 2, 3, 4, 5].map(splatTexture);
    this.spikyGeos = [0, 1, 2].map(spikyGeometry);
    this.bloodMat = new THREE.MeshStandardMaterial({ color: '#7a0a0a', roughness: 0.25, metalness: 0.1, emissive: '#200000', transparent: true });
    this.dripGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    this.tracerGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1, true); this.tracerGeo.rotateX(Math.PI / 2); this.tracerGeo.translate(0, 0, 0.5);
    this.sparkGeo = new THREE.BoxGeometry(0.03, 0.03, 0.22);
  }
  later(sec, fn) { this.add(new THREE.Object3D(), sec, null, fn); }
  add(obj, life, update, onEnd) { this.scene.add(obj); this.items.push({ obj, life, max: life, update, onEnd }); }

  floorY(x, y, z) { const t = rayWorld(this.getMap(), [x, y + 0.3, z], [0, -1, 0], 40); return y + 0.3 - Math.min(t, y + 0.3); }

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

  // ---------- hit splatter: small spiky crimson bursts that move, spread, spin and shrink ----------
  splatter(p, dir, count = 6, size = 1) {
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.splatTex[i % 5], transparent: true, depthWrite: false }));
      const s0 = rand(0.3, 0.55) * size; sp.scale.setScalar(s0 * 0.4); sp.position.copy(p);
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
    const fy = this.floorY(x, y, z);
    const m = new THREE.Mesh(this.dripGeo, this.bloodMat.clone());
    m.material.color.set(Math.random() < 0.5 ? '#5e0707' : '#741010');
    m.position.set(x, fy + 0.012 + Math.random() * 0.004, z); m.scale.set(r * 0.3, 0.012, r * 0.3); m.receiveShadow = true;
    const life = rand(4.5, 6);
    this.add(m, life, (it, dt, k) => {
      const t = it.max - it.life;
      const spread = Math.min(1, 0.3 + t * 2.5);             // splat out quickly
      m.scale.x = m.scale.z = r * spread;
      m.material.opacity = Math.min(0.92, k * 3);            // fade over the last third
    });
  }
  /** Drop of liquid that falls from p and leaves a drip cylinder where it lands. */
  droplet(p) {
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
  ragdoll(avatar, dir, onDone) {
    const root = avatar.root;
    const d = new THREE.Vector3(dir?.[0] || 0, 0, dir?.[2] || 1); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize();
    const vel = d.clone().multiplyScalar(rand(2.5, 4)).setY(rand(1.5, 2.6));
    const axis = new THREE.Vector3(0, 1, 0).cross(d).normalize();   // tip over around this axis
    let angle = 0, angVel = rand(5, 7), landed = false;
    const baseQ = root.quaternion.clone();
    const limbs = ['armL', 'armR', 'legL', 'legR', 'head'].map(n => ({ b: avatar.bones[n], v: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), rest: new THREE.Euler(rand(-1.4, 0.8), rand(-0.6, 0.6), rand(-1.2, 1.2)) }));
    let dripT = 0, burstT = 0.05, bursts = 0;
    const tmpQ = new THREE.Quaternion(), chest = new THREE.Vector3();
    const groundY = this.floorY(root.position.x, root.position.y + 1, root.position.z);
    this.add(new THREE.Object3D(), 6, (it, dt, k) => {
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
      if (bursts < 5 && burstT <= 0) { bursts++; burstT = rand(0.12, 0.22); this.splatter(chest, d, bursts === 1 ? 7 : 3, bursts === 1 ? 1 : 0.7); }
      dripT -= dt;
      if (t < 1.6 && dripT <= 0) { dripT = rand(0.07, 0.13); this.droplet(chest); }
      // fade out/sink at the end
      if (k < 0.25) { root.position.y -= dt * 0.4; avatar.allMats.forEach(m => { m.transparent = true; m.opacity = k / 0.25; }); }
    }, () => { this.scene.remove(root); avatar.dispose(); onDone?.(); });
    // floor drips under and around where they fall (staggered so it looks like dripping)
    const base = root.position.clone().addScaledVector(d, 1.3);
    for (let i = 0; i < 7; i++) this.later((150 + i * rand(120, 260)) / 1000, () => this.drip(base.x + rand(-0.8, 0.8), base.y + 0.5, base.z + rand(-0.8, 0.8)));
  }

  coinSparkle(p) {
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, color: '#ffe066', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.position.copy(p); const v = new THREE.Vector3(rand(-2, 2), rand(1, 3.5), rand(-2, 2));
      this.add(s, 0.5, (it, dt, k) => { v.y -= 6 * dt; s.position.addScaledVector(v, dt); s.scale.setScalar(0.25 * k); s.material.opacity = k; });
    }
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
