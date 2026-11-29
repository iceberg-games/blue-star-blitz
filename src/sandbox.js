// Sandbox yard: spawn R6 dummies and drop them in the SHREDDER or under the CRUSHER. Clean Up clears the mess.
import * as THREE from 'three';
import { Avatar, lookForId } from './avatar.js';

const SHRED = new THREE.Vector3(-5, 0, -2), CRUSH = new THREE.Vector3(5, 0, -2);
export class Sandbox {
  constructor(scene, fx) { this.scene = scene; this.fx = fx; this.group = null; this.dummies = []; this.busy = { shred: false, crush: false }; this.n = 0; this.t = 0; }
  build() {
    const g = this.group = new THREE.Group(); const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.2 });
    // shredder: a steel hopper on legs with two counter-rotating toothed rollers inside
    const sh = new THREE.Group(); sh.position.copy(SHRED); g.add(sh);
    const steel = M('#7d8794'), dark = M('#3a3f47'), warn = M('#f2c230');
    for (const [x, z, w, d] of [[0, -1.3, 2.8, 0.2], [0, 1.3, 2.8, 0.2], [-1.3, 0, 0.2, 2.8], [1.3, 0, 0.2, 2.8]]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), steel); wall.position.set(x, 1.9, z); wall.castShadow = true; sh.add(wall); }
    for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), dark); leg.position.set(x, 0.6, z); sh.add(leg); }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 2.85), warn); stripe.position.y = 2.62; sh.add(stripe);
    this.rollers = [];
    for (const s of [-1, 1]) {
      const r = new THREE.Group(); r.position.set(s * 0.42, 1.5, 0); sh.add(r);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.4, 12), dark); core.rotation.x = Math.PI / 2; r.add(core);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), steel); const a = i / 6 * Math.PI * 2 + j * 0.5; tooth.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, -1 + j * 0.5); tooth.rotation.z = a; r.add(tooth); }
      r.userData.dir = s; this.rollers.push(r);
    }
    this.label(sh, 'SHREDDER', 3.3);
    // crusher: two posts, a header beam and a heavy press plate on a piston, over a base plate
    const cr = new THREE.Group(); cr.position.copy(CRUSH); g.add(cr);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3), dark); base.position.y = 0.05; base.receiveShadow = true; cr.add(base);
    for (const x of [-1.6, 1.6]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6, 0.35), steel); post.position.set(x, 3, 0); post.castShadow = true; cr.add(post); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.6), steel); beam.position.y = 6.1; cr.add(beam);
    this.piston = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 10), M('#c9d1db')); cr.add(this.piston);
    this.press = new THREE.Group(); cr.add(this.press);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.6, 2.9), M('#55606d')); plate.castShadow = true; this.press.add(plate);
    const pw = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.14, 2.92), warn); pw.position.y = -0.24; this.press.add(pw);
    this.pressY = 5.2; this.setPress(this.pressY);
    this.label(cr, 'CRUSHER', 6.9);
    this.scene.add(g);
  }
  label(parent, text, y) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
    x.font = '900 64px Trebuchet MS, sans-serif'; x.textAlign = 'center'; x.lineWidth = 10; x.strokeStyle = '#14244a'; x.strokeText(text, 256, 72); x.fillStyle = '#ffd34d'; x.fillText(text, 256, 72);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(3.6, 0.68, 1); s.position.y = y; parent.add(s);
  }
  setPress(y) { this.press.position.y = y + 0.3; const top = 5.85; this.piston.scale.y = Math.max(0.01, top - (y + 0.6)); this.piston.position.y = (top + y + 0.6) / 2; }
  enter() { if (!this.group) this.build(); this.group.visible = true; while (this.dummies.length < 3) this.spawn(); }
  exit() { if (this.group) this.group.visible = false; for (const d of this.dummies) this.scene.remove(d.av.root); this.dummies = []; this.fx.cleanUp(); }
  spawn() {
    const TORSOS = ['#3d7bd9', '#d62828', '#2fb46c', '#f28c28', '#8e44ad', '#1abc9c'];
    const av = new Avatar({ skin: '#f5cd30', torso: TORSOS[this.n++ % TORSOS.length], legs: '#4a9e4a', shirt: 'shirt_plain', pants: 'pants_plain', hat: 'none', acc: 'none', charm: 'none' }); const i = this.dummies.length;
    av.root.position.set(-2 + i * 2, 0, 3); av.root.rotation.y = Math.PI; this.scene.add(av.root);
    const d = { av, state: 'idle', t: 0 }; this.dummies.push(d); return d;
  }
  next() { return this.dummies.find(d => d.state === 'idle') || this.spawn(); }
  /** Drop the next dummy into the shredder (it flies up and falls in). */
  shred() {
    if (this.busy.shred) return false; this.busy.shred = true;
    const d = this.next(); d.state = 'toShred'; d.t = 0; d.from = d.av.root.position.clone(); return true;
  }
  crush() {
    if (this.busy.crush) return false; this.busy.crush = true;
    const d = this.next(); d.state = 'toCrush'; d.t = 0; d.from = d.av.root.position.clone(); return true;
  }
  cleanUp() { this.fx.cleanUp(); }
  update(dt) {
    this.t += dt;
    for (const r of this.rollers || []) r.rotation.z += dt * 9 * r.userData.dir;
    for (const d of [...this.dummies]) {
      const R = d.av.root; d.t += dt;
      if (d.state === 'idle') { d.av.pose(dt, { speed: 0, pitch: 0 }); continue; }
      if (d.state === 'toShred') {          // arc into the hopper over 0.9 s, tumbling
        const k = Math.min(1, d.t / 0.9), to = SHRED.clone().add(new THREE.Vector3(0, 1.4, 0));
        R.position.lerpVectors(d.from, to, k); R.position.y += Math.sin(k * Math.PI) * 3.2; R.rotation.x = k * 2.2; R.rotation.z = k * 0.6;
        if (k >= 1) {
          this.dummies.splice(this.dummies.indexOf(d), 1);
          this.fx.shred(d.av, new THREE.Vector3(0, 1, 0.55).normalize(), { origin: SHRED.clone().add(new THREE.Vector3(0, 2.4, 0)) });
          setTimeout(() => { this.busy.shred = false; }, 600);
        }
      } else if (d.state === 'toCrush') {   // walk-slide onto the plate, then the press slams down
        const k = Math.min(1, d.t / 0.8);
        R.position.lerpVectors(d.from, CRUSH.clone().add(new THREE.Vector3(0, 0.1, 0)), k); d.av.pose(dt, { speed: 8, pitch: 0 });
        if (k >= 1) { d.state = 'pressing'; d.t = 0; }
      } else if (d.state === 'pressing') {
        const top = 5.2, low = 0.1 + 3.2 * 0.14;   // the plate stops on the flattened body
        if (d.t < 0.35) { const k = d.t / 0.35; this.setPress(top - (top - 3.3) * k * k); }
        else if (!d.crushed) { d.crushed = true; this.fx.crush(d.av, { dur: 0.12 }); this.dummies.splice(this.dummies.indexOf(d), 1); this.after = { t: 0, low }; }
      }
    }
    if (this.after) {                         // finish the stroke, hold, rise back up
      const a = this.after; a.t += dt;
      if (a.t < 0.12) this.setPress(3.3 - (3.3 - a.low) * (a.t / 0.12));
      else if (a.t < 1.2) this.setPress(a.low);
      else if (a.t < 2.4) this.setPress(a.low + (5.2 - a.low) * ((a.t - 1.2) / 1.2));
      else { this.setPress(5.2); this.after = null; this.busy.crush = false; }
    }
  }
}
