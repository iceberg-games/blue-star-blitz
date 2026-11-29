// Auto-generated ground nav grid for bots: walkable cells at floor level, 8-connected, A* paths.
import { mapAABBs } from './maps.js';

const STEP = 2;

export function buildNav(map) {
  if (map._nav) return map._nav;
  const STEP = map.navStep || 2, half = map.size / 2 - 1.2, boxes = mapAABBs(map), r = map.navR || 0.75;
  const origin = map.navOrigin ?? -half, n = Math.floor((-origin * 2) / STEP) + 1;
  const walk = new Uint8Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = origin + i * STEP, z = origin + j * STEP;
    let ok = true;
    for (const b of boxes) {
      if (b.minY > 1.8 || b.maxY < 0.4) continue;
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) { ok = false; break; }
    }
    walk[i * n + j] = ok ? 1 : 0;
  }
  const nav = { n, origin, step: STEP, walk,
    cellOf(x, z) { const i = Math.round((x - origin) / STEP), j = Math.round((z - origin) / STEP); return [Math.max(0, Math.min(n - 1, i)), Math.max(0, Math.min(n - 1, j))]; },
    pos(i, j) { return [origin + i * STEP, origin + j * STEP]; },
    ok(i, j) { return i >= 0 && j >= 0 && i < n && j < n && walk[i * n + j] === 1; },
  };
  nav.cells = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (walk[i * n + j]) nav.cells.push([i, j]);
  map._nav = nav;
  return nav;
}

function nearestOk(nav, i, j) {
  if (nav.ok(i, j)) return [i, j];
  for (let r = 1; r < 6; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (nav.ok(i + di, j + dj)) return [i + di, j + dj];
  return null;
}

/** A* from world (x,z) to world (x,z). Returns array of [x,z] waypoints (excluding start) or null. */
export function findPath(map, sx, sz, tx, tz) {
  const nav = buildNav(map), n = nav.n;
  const s = nearestOk(nav, ...nav.cellOf(sx, sz)), t = nearestOk(nav, ...nav.cellOf(tx, tz));
  if (!s || !t) return null;
  const key = (i, j) => i * n + j, goal = key(t[0], t[1]);
  const g = new Map([[key(s[0], s[1]), 0]]), from = new Map(), closed = new Set();
  const open = [[0, s[0], s[1]]];
  const hfn = (i, j) => Math.hypot(i - t[0], j - t[1]);
  let iter = 0;
  while (open.length && iter++ < 4000) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, i, j] = open.splice(bi, 1)[0], ck = key(i, j);
    if (closed.has(ck)) continue; closed.add(ck);
    if (ck === goal) {
      const out = []; let c = ck;
      while (from.has(c)) { out.push(nav.pos(Math.floor(c / n), c % n)); c = from.get(c); }
      out.reverse(); if (out.length) out[out.length - 1] = [tx, tz]; else out.push([tx, tz]);
      return out;
    }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const a = i + di, b = j + dj;
      if (!nav.ok(a, b)) continue;
      if (di && dj && (!nav.ok(i + di, j) || !nav.ok(i, j + dj))) continue;
      const nk = key(a, b), ng = g.get(ck) + (di && dj ? 1.414 : 1);
      if (ng < (g.get(nk) ?? Infinity)) { g.set(nk, ng); from.set(nk, ck); open.push([ng + hfn(a, b), a, b]); }
    }
  }
  return null;
}

export function randomCell(map, rnd = Math.random) {
  const nav = buildNav(map); const c = nav.cells[Math.floor(rnd() * nav.cells.length)];
  return nav.pos(c[0], c[1]);
}
