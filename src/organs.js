// Stylized (but recognizable) organs as simple meshes, in game units (a soldier is 2.62 tall):
// heart, lungs, stomach, intestines, liver. Used by the shredder and the tentacle machine (gore on only).
import * as THREE from 'three';

const M = {};
const mat = (k, color, rough = 0.35) => M[k] || (M[k] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05, emissive: '#1a0000' }));
const rnd = (a, b) => a + Math.random() * (b - a);

export function buildOrgan(kind) {
  const g = new THREE.Group(); g.name = 'organ:' + kind; g.userData.organ = kind;
  if (kind === 'heart') {
    const m = mat('heart', '#8e1b1f', 0.3);
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), m); a.scale.set(1, 1.15, 0.85); a.position.set(-0.035, 0.02, 0); g.add(a);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), m); b.scale.set(1, 1.1, 0.85); b.position.set(0.04, 0.025, 0); g.add(b);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 14), m); tip.rotation.z = Math.PI; tip.position.y = -0.075; tip.rotation.x = 0.15; g.add(tip);
    const ao = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.02, 8, 12, Math.PI), mat('vessel', '#b8343a')); ao.position.set(0.0, 0.11, 0); g.add(ao);
    for (const x of [-0.05, 0.03]) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.07, 8), mat('vein', '#4d3a7a')); v.position.set(x, 0.12, -0.02); g.add(v); }
  } else if (kind === 'lungs') {
    const m = mat('lung', '#d98a8f', 0.55);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), m); l.scale.set(0.75, 1.45, 0.7); l.position.set(s * 0.085, 0, 0); g.add(l); }
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), mat('trachea', '#e8c0b8', 0.6)); tr.position.y = 0.19; g.add(tr);
    for (const s of [-1, 1]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.09, 8), mat('trachea', '#e8c0b8', 0.6)); br.position.set(s * 0.03, 0.11, 0); br.rotation.z = s * 0.7; g.add(br); }
  } else if (kind === 'stomach') {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.05, 0.12, 0), new THREE.Vector3(-0.02, 0.05, 0), new THREE.Vector3(0.06, -0.03, 0), new THREE.Vector3(0.02, -0.1, 0), new THREE.Vector3(-0.08, -0.09, 0)]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.06, 12), mat('stomach', '#c86f6f', 0.45));
    const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), mat('stomach', '#c86f6f', 0.45)); bulge.position.set(0.04, -0.03, 0); bulge.scale.set(1, 0.9, 0.8); g.add(tube, bulge);
  } else if (kind === 'liver') {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), mat('liver', '#5e1914', 0.3)); l.scale.set(1.4, 0.55, 0.8); g.add(l);
  } else {   // intestines: a coiled pink tube (and a loose trailing end)
    const pts = []; const turns = 4.5, n = 60;
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2, r = 0.05 + 0.09 * Math.sin(t * Math.PI); pts.push(new THREE.Vector3(Math.cos(a) * r + rnd(-0.01, 0.01), (t - 0.5) * 0.16 + Math.sin(a * 2) * 0.02, Math.sin(a) * r)); }
    pts.push(new THREE.Vector3(0.18, -0.1, 0.05), new THREE.Vector3(0.3, -0.16, 0.02));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.03, 8), mat('gut', '#d79a8e', 0.4)); g.add(tube);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** A long dangling intestine strand (for a torn torso): a tube hanging down from the origin, length L. */
export function buildGutStrand(L = 0.9) {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(Math.sin(t * 9) * 0.07, -t * L, Math.cos(t * 7) * 0.06)); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.03, 8), mat('gut', '#d79a8e', 0.4)); m.castShadow = true; return m;
}
export const ORGANS = ['heart', 'lungs', 'stomach', 'intestines', 'liver'];
