// Effects demo scene (used to record effects-demo.mp4): shooter fires each gun, then kills a target -> splatter + ragdoll + drips.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Avatar, lookForId } from './avatar.js';
import { buildGun } from './guns.js';
import { FX } from './fx.js';
import { MAPS } from '../shared/maps.js';
import { WEAPONS } from '../shared/weapons.js';

const Z0 = -17;
const canvas = document.getElementById('c'), cap = document.getElementById('cap');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.shadowMap.enabled = true;
renderer.setSize(innerWidth, innerHeight, false);
const scene = new THREE.Scene(), w = buildWorld('frost_yard'); scene.add(w.group); scene.background = w.sky; scene.fog = w.fog;
const cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 200);
const fx = new FX(scene, () => MAPS.frost_yard);
const shooter = new Avatar(); shooter.root.position.set(-8, 0, 30 - 30); scene.add(shooter.root);
shooter.root.position.set(-4, 0, Z0); shooter.root.rotation.y = Math.PI / 2; // faces +x
let target = new Avatar(lookForId('bot7')); target.root.position.set(4, 0, Z0); target.root.rotation.y = -Math.PI / 2; scene.add(target.root); target.setGun(buildGun('smg'));
const guns = ['pistol', 'smg', 'shotgun', 'minigun', 'sniper'];
let gi = 0, gun = buildGun(guns[0]); shooter.setGun(gun);
let t = 0, kick = 0, nextShot = 0.6, targetDead = false, phaseStart = 0;
const timeline = [ // [start, gun, shots]
  [0, 'pistol'], [2.0, 'smg'], [3.8, 'shotgun'], [5.6, 'minigun'], [7.6, 'sniper'],
];
function fire(hitTarget) {
  const wpn = WEAPONS[guns[gi]];
  shooter.root.updateMatrixWorld(true);
  const m = new THREE.Vector3(); gun.userData.muzzle.getWorldPosition(m);
  const dir = new THREE.Vector3(1, 0, 0);
  fx.muzzle(m, dir, wpn.id === 'shotgun' || wpn.id === 'sniper' ? 1.4 : wpn.id === 'minigun' ? 0.8 : 1);
  for (let i = 0; i < wpn.pellets; i++) {
    const d = dir.clone().add(new THREE.Vector3(0, (Math.random() - 0.5) * wpn.spread * 2, (Math.random() - 0.5) * wpn.spread * 2 + (hitTarget ? 0 : 0.35))).normalize();
    fx.tracer(m, m.clone().addScaledVector(d, 14));
  }
  kick = 1;
  if (hitTarget && !targetDead) {
    targetDead = true;
    const hit = target.root.position.clone().setY(1.7);
    fx.splatter(hit, dir, 8, 1);
    fx.ragdoll(target, [1, 0, 0]);
  }
}
let last = performance.now();
const CAPTURE = new URLSearchParams(location.search).has('capture');
function loop() {
  const now = performance.now(), dt = CAPTURE ? 1 / 30 : Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  // advance gun per timeline
  for (let i = timeline.length - 1; i >= 0; i--) if (t >= timeline[i][0]) { if (gi !== i) { gi = i; gun = buildGun(guns[i]); shooter.setGun(gun); nextShot = t + 0.3; } break; }
  const wpn = WEAPONS[guns[gi]];
  cap.textContent = wpn.name + (targetDead ? ' — hit!' : '');
  if (t >= nextShot && t < 11) {
    const sniperShot = guns[gi] === 'sniper';
    fire(sniperShot);
    nextShot = t + (sniperShot ? 99 : Math.max(wpn.rate, guns[gi] === 'minigun' ? 0.06 : 0.25));
  }
  if (gun.userData.spinner) gun.userData.spinner.rotation.z += dt * 30;
  kick = Math.max(0, kick - dt * 8);
  if (!targetDead) target.pose(dt, { speed: 0, pitch: 0 });
  shooter.pose(dt, { speed: 0, pitch: 0, kick });
  shooter.root.position.x = -4 - kick * (guns[gi] === 'minigun' ? 0.05 : 0.02);
  // camera: over-shoulder, then swing to watch the ragdoll
  const k = Math.min(1, Math.max(0, (t - 7.4) / 1.2));
  const a = new THREE.Vector3(-3.2, 2.6, Z0 + 5.5), b = new THREE.Vector3(2.0, 2.2, Z0 + 4.6);
  cam.position.lerpVectors(a, b, k * k * (3 - 2 * k));
  const la = new THREE.Vector3(0, 1.5, Z0), lb = new THREE.Vector3(5.5, 0.5, Z0);
  cam.lookAt(new THREE.Vector3().lerpVectors(la, lb, k));
  fx.update(dt);
  renderer.render(scene, cam);
  window.__t = t;
  if (!CAPTURE) requestAnimationFrame(loop);
}
window.__step = loop;
loop();
