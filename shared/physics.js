// Tiny AABB physics + ray tests shared by client and server.
import { mapAABBs } from './maps.js';

export const PLAYER = { radius: 0.55, height: 2.62, eye: 2.3, crouchHeight: 1.72, crouchEye: 1.45, crawlHeight: 0.9, crawlEye: 0.75, speed: 6.2, jump: 7.6, gravity: 22, stepUp: 0.55 };

/** Move a player (feet position p {x,y,z}, velocity v) by dt with collisions. Mutates p, v. Returns grounded. */
export function moveBody(map, p, v, dt) {
  const boxes = mapAABBs(map), r = PLAYER.radius, h = PLAYER.height;
  v.y -= PLAYER.gravity * dt;
  let grounded = false;
  // horizontal X then Z (with small auto step-up), then vertical
  for (const axis of ['x', 'z']) {
    const old = p[axis];
    p[axis] += v[axis] * dt;
    for (const b of boxes) {
      if (p.x + r <= b.minX || p.x - r >= b.maxX || p.z + r <= b.minZ || p.z - r >= b.maxZ) continue;
      if (p.y + h <= b.minY || p.y >= b.maxY) continue;
      if (b.maxY - p.y <= PLAYER.stepUp && v.y <= 0.5) { p.y = b.maxY; continue; }
      p[axis] = old; v[axis] = 0; break;
    }
  }
  p.y += v.y * dt;
  if (p.y <= 0) { p.y = 0; v.y = 0; grounded = true; }
  for (const b of boxes) {
    if (p.x + r <= b.minX || p.x - r >= b.maxX || p.z + r <= b.minZ || p.z - r >= b.maxZ) continue;
    if (p.y + h <= b.minY || p.y >= b.maxY) continue;
    if (v.y <= 0 && p.y > b.maxY - 0.6) { p.y = b.maxY; v.y = 0; grounded = true; }
    else if (v.y > 0) { p.y = b.minY - h; v.y = 0; }
  }
  return grounded;
}

/** Ray vs AABB slab test. o,d arrays [x,y,z], d normalized. Returns distance or Infinity. */
export function rayAABB(o, d, b, maxT = Infinity) {
  let tmin = 0, tmax = maxT;
  const mins = [b.minX, b.minY, b.minZ], maxs = [b.maxX, b.maxY, b.maxZ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < mins[i] || o[i] > maxs[i]) return Infinity; continue; }
    let t1 = (mins[i] - o[i]) / d[i], t2 = (maxs[i] - o[i]) / d[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }
  return tmin;
}

/** Nearest wall/floor hit distance along a ray. */
/** Ray vs the ground plane y=0, or the floor of a pit (map.holes: [x, z, halfW, halfD, depth]) where the ray goes in. */
function groundT(map, o, d) {
  const t = -o[1] / d[1];
  if (!map.holes) return t;
  const x = o[0] + d[0] * t, z = o[2] + d[2] * t;
  for (const [hx, hz, hw, hd, depth] of map.holes) if (Math.abs(x - hx) < hw && Math.abs(z - hz) < hd) return (-depth - o[1]) / d[1];
  return t;
}
export function rayWorld(map, o, d, maxT) {
  let best = maxT;
  if (d[1] < 0) { const t = groundT(map, o, d); if (t < best) best = t; }
  for (const b of mapAABBs(map)) { const t = rayAABB(o, d, b, best); if (t < best) best = t; }
  return best;
}

/** Player hitbox AABB from feet position. */
export function playerBox(p, crouch = false) {
  const r = 0.5;
  return { minX: p.x - r, maxX: p.x + r, minY: p.y, maxY: p.y + (crouch === 2 ? PLAYER.crawlHeight : crouch ? PLAYER.crouchHeight : PLAYER.height), minZ: p.z - r, maxZ: p.z + r };
}

/** Line of sight between two points (arrays). */
export function los(map, a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
  if (L < 1e-6) return true;
  const n = d.map(x => x / L);
  return rayWorld(map, a, n, L) >= L - 0.05;
}

/** Deterministic-ish spread: rotate direction by random cone. rnd: () => [0,1). */
export function spreadDir(d, spread, rnd = Math.random) {
  const out = [d[0] + (rnd() - 0.5) * 2 * spread, d[1] + (rnd() - 0.5) * 2 * spread, d[2] + (rnd() - 0.5) * 2 * spread];
  const L = Math.hypot(...out); return out.map(x => x / L);
}

/** Nearest wall/floor hit with surface normal: { t, n:[x,y,z] } or null. */
export function rayWorldHit(map, o, d, maxT) {
  let best = maxT, n = null;
  if (d[1] < 0) { const t = groundT(map, o, d); if (t < best) { best = t; n = [0, 1, 0]; } }
  for (const b of mapAABBs(map)) {
    const t = rayAABB(o, d, b, best);
    if (t < best) {
      best = t; const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], e = 1e-3;
      n = Math.abs(p[0] - b.minX) < e ? [-1, 0, 0] : Math.abs(p[0] - b.maxX) < e ? [1, 0, 0] : Math.abs(p[1] - b.maxY) < e ? [0, 1, 0] : Math.abs(p[1] - b.minY) < e ? [0, -1, 0] : Math.abs(p[2] - b.minZ) < e ? [0, 0, -1] : [0, 0, 1];
    }
  }
  return n ? { t: best, n } : null;
}
