// Verlet ragdoll for the Soldier model: point masses at the joints, rigid-length bones, a rigid torso box, soft joint
// limits (knees/elbows can't fold flat, neck stays stiff), ground + world-box contact with friction. Each frame the
// skeleton's bone rotations are solved from the points, so the body collapses naturally instead of tipping like a plank.
// Severed parts (bone.userData.severed) drop out of the simulation.
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
export class SoldierRagdoll {
  constructor(av, floorY, impulse) {
    this.av = av; this.floorY = floorY; const B = av.bones; av.root.updateMatrixWorld(true);
    const wp = (o, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z));
    const P = this.P = {
      pelvis: wp(B.hips), neck: wp(B.head), head: wp(av.headGroup),
      shL: wp(B.armL), elL: wp(B.foreL), haL: wp(B.foreL, 0, -0.3, 0), shR: wp(B.armR), elR: wp(B.foreR), haR: wp(B.foreR, 0, -0.3, 0),
      hiL: wp(B.legL), knL: wp(B.shinL), ftL: wp(B.shinL, 0, -0.44, 0), hiR: wp(B.legR), knR: wp(B.shinR), ftR: wp(B.shinR, 0, -0.44, 0),
    };
    this.mass = { pelvis: 4, neck: 3, head: 1.5, shL: 2, shR: 2, hiL: 2.5, hiR: 2.5, elL: 0.8, elR: 0.8, haL: 0.4, haR: 0.4, knL: 1.4, knR: 1.4, ftL: 0.8, ftR: 0.8 };
    this.prev = {}; this.r = { head: 0.16, haL: 0.07, haR: 0.07, ftL: 0.09, ftR: 0.09, pelvis: 0.18, neck: 0.16, shL: 0.12, shR: 0.12 };
    for (const k in P) { const v = impulse.clone().multiplyScalar(k === 'pelvis' || k.startsWith('hi') || k.startsWith('kn') || k.startsWith('ft') ? 0.45 : 1).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)); this.prev[k] = P[k].clone().addScaledVector(v, -1 / 60); }
    const L = (a, b) => P[a].distanceTo(P[b]);
    // [a, b, rest, stiffness, group]  group = bone name that must stay attached for the stick to exist
    this.sticks = [];
    const st = (a, b, k = 1, g = null) => this.sticks.push([a, b, L(a, b), k, g]);
    for (const [a, b] of [['pelvis', 'neck'], ['shL', 'shR'], ['hiL', 'hiR'], ['shL', 'hiL'], ['shR', 'hiR'], ['shL', 'hiR'], ['shR', 'hiL'], ['neck', 'shL'], ['neck', 'shR'], ['pelvis', 'hiL'], ['pelvis', 'hiR'], ['pelvis', 'shL'], ['pelvis', 'shR']]) st(a, b, 1);
    st('neck', 'head', 1, 'head'); st('shL', 'head', 0.35, 'head'); st('shR', 'head', 0.35, 'head'); st('pelvis', 'head', 0.25, 'head');
    for (const s of ['L', 'R']) {
      st('sh' + s, 'el' + s, 1, 'arm' + s); st('el' + s, 'ha' + s, 1, 'fore' + s);
      st('hi' + s, 'kn' + s, 1, 'leg' + s); st('kn' + s, 'ft' + s, 1, 'shin' + s);
    }
    // soft joint limits (min distance across the joint): knees/elbows can bend but not fold flat or hyper-extend sideways
    this.mins = [];
    for (const s of ['L', 'R']) { this.mins.push(['sh' + s, 'ha' + s, (L('sh' + s, 'el' + s) + L('el' + s, 'ha' + s)) * 0.45, 'fore' + s]); this.mins.push(['hi' + s, 'ft' + s, (L('hi' + s, 'kn' + s) + L('kn' + s, 'ft' + s)) * 0.55, 'shin' + s]); this.mins.push(['neck', 'el' + s, L('neck', 'sh' + s) * 0.9, 'arm' + s]); }
    this.rest = 0;
  }
  alive(g) {
    if (!g) return true; const B = this.av.bones, up = { foreL: 'armL', foreR: 'armR', shinL: 'legL', shinR: 'legR' };
    return !!B[g] && !B[g].userData.severed && (!up[g] || this.alive(up[g]));
  }
  step(dt) {
    const P = this.P, prev = this.prev, g = 20 * dt * dt;
    let moving = 0;
    for (const k in P) {
      const p = P[k], q = prev[k]; _v.subVectors(p, q).multiplyScalar(0.992); q.copy(p); p.add(_v); p.y -= g;
      moving += _v.lengthSq();
    }
    for (let it = 0; it < 10; it++) {
      for (const [a, b, rest, k, grp] of this.sticks) { if (!this.alive(grp)) continue; this._solve(a, b, rest, k, false); }
      for (const [a, b, min, grp] of this.mins) { if (!this.alive(grp)) continue; this._solve(a, b, min, 1, true); }
      for (const k in P) {                          // ground contact + friction
        const p = P[k], r = this.r[k] || 0.08, fy = this.floorY(p.x, p.y + 0.5, p.z) + r;
        if (p.y < fy) { p.y = fy; const q = prev[k]; q.x += (p.x - q.x) * 0.25; q.z += (p.z - q.z) * 0.25; if (q.y < p.y - 0.001) q.y = p.y - (q.y - p.y) * 0 ; }
      }
    }
    this.rest = moving < 1e-6 ? this.rest + dt : 0;
    this.apply();
  }
  _solve(a, b, rest, k, minOnly) {
    const pa = this.P[a], pb = this.P[b]; _v.subVectors(pb, pa); const d = _v.length() || 1e-6;
    if (minOnly && d >= rest) return;
    const ma = 1 / this.mass[a], mb = 1 / this.mass[b], diff = (d - rest) / d / (ma + mb) * k;
    pa.addScaledVector(_v, diff * ma); pb.addScaledVector(_v, -diff * mb);
  }
  /** Solve bone rotations from the points. Root is reset to the world origin; hips placed at the pelvis point. */
  apply() {
    const av = this.av, B = av.bones, P = this.P, root = av.root, body = av.body;
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.set(1, 1, 1);
    const S = body.scale.x;
    // torso frame: up = pelvis->neck, right = shL->shR (orthonormalized), forward = right x up
    const up = _v.subVectors(P.neck, P.pelvis).normalize(), right = new THREE.Vector3().subVectors(P.shR, P.shL); right.addScaledVector(up, -right.dot(up)).normalize();
    const fwd = new THREE.Vector3().crossVectors(right, up).normalize();
    // soldier local axes: +x = left? (arm L is at -x) -> local x axis points toward R side; local z forward
    _m.makeBasis(right, up, fwd); const torsoQ = new THREE.Quaternion().setFromRotationMatrix(_m);
    const hr = new THREE.Vector3().subVectors(P.hiR, P.hiL); hr.addScaledVector(up, -hr.dot(up)).normalize(); const hf = new THREE.Vector3().crossVectors(hr, up).normalize();
    _m.makeBasis(hr, up, hf); const hipsQ = new THREE.Quaternion().setFromRotationMatrix(_m);
    B.hips.position.copy(P.pelvis).divideScalar(S); B.hips.quaternion.copy(hipsQ);
    B.torso.quaternion.copy(hipsQ.clone().invert().multiply(torsoQ));
    const setDir = (bone, parentQ, from, to) => {         // bone rest axis is -y in its parent's frame
      if (!bone || !this.alive(bone.name)) return null;
      if (!parentQ) return null;
      _w.subVectors(to, from).normalize().applyQuaternion(_q2.copy(parentQ).invert());
      bone.quaternion.setFromUnitVectors(DOWN, _w); return parentQ.clone().multiply(bone.quaternion);
    };
    if (this.alive('head')) { _w.subVectors(P.head, P.neck).normalize().applyQuaternion(_q2.copy(torsoQ).invert()); B.head.quaternion.setFromUnitVectors(UP, _w); }
    for (const s of ['L', 'R']) {
      const aq = setDir(B['arm' + s], torsoQ, P['sh' + s], P['el' + s]); setDir(B['fore' + s], aq, P['el' + s], P['ha' + s]);
      const lq = setDir(B['leg' + s], hipsQ, P['hi' + s], P['kn' + s]); setDir(B['shin' + s], lq, P['kn' + s], P['ft' + s]);
    }
  }
  chest() { return this.P.neck.clone().lerp(this.P.pelvis, 0.4); }
}
