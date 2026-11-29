// Launch demo (recorded to launch-demo.mp4): headshot top-cut, arm + leg cuts, then the sandbox shredder, crusher and clean up.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Avatar } from './avatar.js';
import { buildGun } from './guns.js';
import { FX } from './fx.js';
import { Sandbox } from './sandbox.js';
import { MAPS } from '../shared/maps.js';
import { WEAPONS } from '../shared/weapons.js';

const canvas = document.getElementById('c'), cap = document.getElementById('cap');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.shadowMap.enabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setSize(innerWidth, innerHeight, false);
const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 200);
const look = (torso, extra = {}) => ({ skin: '#f5cd30', torso, legs: '#4a9e4a', shirt: 'shirt_plain', pants: 'pants_plain', hat: 'none', acc: 'none', charm: 'none', ...extra });
// --- arena scene ---
const A = new THREE.Scene(), wa = buildWorld('sandbox'); A.add(wa.group); A.background = wa.sky; A.fog = wa.fog;
const fxA = new FX(A, () => MAPS.sandbox);
const Z0 = 3;
const shooter = new Avatar(look('#3d7bd9', { charm: 'charm_star' })); shooter.root.position.set(-5, 0, Z0); shooter.root.rotation.y = Math.PI / 2; A.add(shooter.root);
let gun = buildGun('sniper'); shooter.setGun(gun);
const targets = [look('#d62828'), look('#f28c28'), look('#8e44ad')].map((l, i) => { const t = new Avatar(l); t.root.position.set(4, 0, Z0 + (i - 1) * 3.6); t.root.rotation.y = -Math.PI / 2; t.setGun(buildGun('smg')); A.add(t.root); return t; });
// --- sandbox scene ---
const S = new THREE.Scene(), ws = buildWorld('sandbox'); S.add(ws.group); S.background = ws.sky; S.fog = ws.fog;
const fxS = new FX(S, () => MAPS.sandbox);
const sb = new Sandbox(S, fxS); sb.enter();

let t = 0, kick = 0; const done = new Set();
const once = (k, f) => { if (!done.has(k)) { done.add(k); f(); } };
function fire(wid, target, zone, aimY) {
  shooter.root.updateMatrixWorld(true);
  const m = new THREE.Vector3(); gun.userData.muzzle.getWorldPosition(m);
  const end = target.root.position.clone().setY(aimY), dir = end.clone().sub(m).normalize();
  fxA.muzzle(m, dir, wid === 'sniper' ? 1.4 : 1); fxA.tracer(m, end); kick = 1;
  fxA.splatter(end, dir, 12, 1.2); fxA.decals(end, dir, 4);
  fxA.damage(target, zone, dir); target._dir = dir; return;   // hold standing so the cut reads; ragdoll comes after   // hold standing so the cut reads, ragdoll after
  target._dead = true; fxA.ragdoll(target, dir.toArray(), null, { zone });
}
const CAPTURE = new URLSearchParams(location.search).has('capture');
let last = performance.now();
function loop() {
  const now = performance.now(), dt = CAPTURE ? 1 / 30 : Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  let scene = A, fx = fxA;
  const hits = [1.0, 4.4, 6.4], slow = t < 9.5 && (t > 1.0 && t < 2.2 || hits.some(h => t > h && t < h + 0.9));
  const fdt = slow ? dt * 0.35 : dt;
  if (t < 9.5) {
    // 0-3.6 s: sniper HEADSHOT (top of head cut) on the middle target, camera close on it
    once('s1', () => {});
    if (t > 1.0) once('hs', () => fire('sniper', targets[1], 'top', 2.75));
    if (t > 2.7) once('fall', () => { targets[1]._dead = true; fxA.ragdoll(targets[1], targets[1]._dir.toArray(), null, { zone: 'body' }); });
    if (t > 3.8) once('smg', () => { gun = buildGun('smg'); shooter.setGun(gun); });
    if (t > 4.4) once('arm', () => fire('smg', targets[0], 'armL', 1.9));
    if (t > 5.7) once('fall0', () => { targets[0]._dead = true; fxA.ragdoll(targets[0], targets[0]._dir.toArray(), null, { zone: 'body' }); });
    if (t > 6.4) once('leg', () => fire('smg', targets[2], 'legR', 0.4));
    if (t > 7.7) once('fall2', () => { targets[2]._dead = true; fxA.ragdoll(targets[2], targets[2]._dir.toArray(), null, { zone: 'body' }); });
    kick = Math.max(0, kick - dt * 7);
    shooter.pose(fdt, { speed: 0, pitch: 0, kick }); shooter.updateCharm?.(fdt);
    for (const tg of targets) if (tg.root.parent === A && !tg._dead) tg.pose(dt, { speed: 0, pitch: 0 });
    let p, l; const z0 = Z0 - 3.6, z2 = Z0 + 3.6;
    if (t < 1.0) { p = new THREE.Vector3(-6.8, 3.5, Z0 + 2.8); l = new THREE.Vector3(4, 1.8, Z0); }
    else if (t < 3.8) { const k = Math.min(1, (t - 1.0) / 2.6); p = new THREE.Vector3(2.6 - k * 0.6, 3.75 + k * 0.2, Z0 + 1.7 - k * 0.6); l = new THREE.Vector3(4, t < 2.7 ? 2.45 : 1.2, Z0); }
    else if (t < 6.2) { p = new THREE.Vector3(1.5, 2.2, z0 - 1.9); l = new THREE.Vector3(3.6, 1.8, z0 - 0.1); }
    else { p = new THREE.Vector3(1.5, 2.1, z2 + 3.4); l = new THREE.Vector3(4.0, 0.7, z2); }
    cam.position.copy(p); cam.lookAt(l);
    cap.textContent = t < 3.8 ? 'Sniper headshot: top-of-head cut' : t < 6.2 ? 'SMG: lower arm cut' : 'SMG: lower leg cut';
  } else {
    scene = S; fx = fxS; const st = t - 9.5;
    if (st > 0.5) once('shred', () => sb.shred());
    if (st > 4.5) once('crush', () => sb.crush());
    if (st > 10.2) once('clean', () => sb.cleanUp());
    sb.update(dt);
    const yaw = st < 4.3 ? -0.35 : st < 10 ? 0.35 : 0;
    const cy = st < 4.3 ? -0.35 : st < 4.9 ? -0.35 + 0.7 * ((st - 4.3) / 0.6) : st < 10 ? 0.35 : 0.35 - 0.35 * Math.min(1, (st - 10) / 0.4);
    cam.position.set(Math.sin(cy) * 11, 5.2, 2.5 + Math.cos(cy) * 8.5); cam.lookAt(cy * 9, 1.3, -2);
    cap.textContent = st < 4.3 ? 'Sandbox: SHREDDER' : st < 10.2 ? 'Sandbox: CRUSHER' : 'Clean Up';
    void yaw;
  }
  fx.update(scene === A ? fdt : dt);
  renderer.render(scene, cam);
  window.__t = t;
  if (!CAPTURE) requestAnimationFrame(loop);
}
window.__step = loop;
loop();
