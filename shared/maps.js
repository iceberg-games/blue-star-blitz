// Arena maps. Pure data + helpers, shared by client (rendering) and server/sim (collision, bots).
// A map is built from axis-aligned boxes: [cx, cy, cz, w, h, d, color]. Floor top is y = 0.
// The bot nav grid is generated automatically from the boxes (see nav.js).

function walls(size, h, color) {
  const s = size / 2, t = 1;
  return [
    [0, h / 2, -s - t / 2, size + 2 * t, h, t, color],
    [0, h / 2, s + t / 2, size + 2 * t, h, t, color],
    [-s - t / 2, h / 2, 0, t, h, size, color],
    [s + t / 2, h / 2, 0, t, h, size, color],
  ];
}

const crate = (x, z, s = 2, c = '#c98a4b', y = 0) => [x, y + s / 2, z, s, s, s, c];

export const MAPS = {
  frost_yard: {
    id: 'frost_yard',
    name: 'Frost Yard',
    blurb: 'Snowy shipping yard with crates and containers',
    size: 64,
    sky: '#9fd3ff', fog: '#cfe8ff', ground: '#eef6fb', light: '#ffffff',
    boxes: [
      ...walls(64, 4, '#7d93a8'),
      // shipping containers
      [-14, 1.4, -10, 12, 2.8, 3, '#d9534f'], [14, 1.4, 10, 12, 2.8, 3, '#2f7fd8'],
      [-14, 1.4, 14, 3, 2.8, 10, '#3fa34d'], [14, 1.4, -14, 3, 2.8, 10, '#f0ad4e'],
      [0, 1.4, -22, 10, 2.8, 3, '#8e5ad8'], [0, 1.4, 22, 10, 2.8, 3, '#d85a9e'],
      // center tower (climbable via crates)
      [0, 1.5, 0, 6, 3, 6, '#9aa9b7'],
      crate(4, 3.5, 2), crate(5.5, 5.2, 1.4, '#b87a3e'),
      // crate clusters
      crate(-6, 6), crate(-8, 6, 2, '#b07240'), crate(-7, 8, 2), crate(6, -6), crate(8, -6, 2, '#b07240'), crate(7, -8),
      crate(-22, -2), crate(-22, 0.4, 2, '#b07240'), crate(22, 2), crate(22, -0.4, 2, '#b07240'),
      crate(-24, -22, 3, '#a4683a'), crate(24, 22, 3, '#a4683a'), crate(-24, 22), crate(24, -22),
      // low snow walls (cover)
      [-6, 0.6, -14, 6, 1.2, 1, '#ffffff'], [6, 0.6, 14, 6, 1.2, 1, '#ffffff'],
      [-26, 0.6, 10, 1, 1.2, 6, '#ffffff'], [26, 0.6, -10, 1, 1.2, 6, '#ffffff'],
    ],
    spawns: [[-26, -26], [26, 26], [-26, 26], [26, -26], [0, -27], [0, 27], [-27, 0], [27, 0], [-18, -18], [18, 18]],
    coinSpots: [[0, -16], [0, 16], [-16, 0], [16, 0], [-20, -20], [20, 20], [-20, 20], [20, -20], [3, 3]],
  },
  sun_plaza: {
    id: 'sun_plaza',
    name: 'Sun Plaza',
    blurb: 'Sunny town square with shops, a fountain and alleys',
    size: 60,
    sky: '#ffd9a0', fog: '#ffe9c9', ground: '#e8cf9e', light: '#fff2d6',
    boxes: [
      ...walls(60, 5, '#c8875a'),
      // shops (buildings)
      [-20, 3, -20, 10, 6, 10, '#e07a5f'], [20, 3, -20, 10, 6, 10, '#81b29a'],
      [-20, 3, 20, 10, 6, 10, '#3d85c6'], [20, 3, 20, 10, 6, 10, '#f2cc8f'],
      // fountain
      [0, 0.5, 0, 7, 1, 7, '#c9c9c9'], [0, 1.4, 0, 1.4, 1.8, 1.4, '#a0a0a0'],
      // market stalls
      [-8, 0.7, -12, 4, 1.4, 2, '#b5651d'], [8, 0.7, 12, 4, 1.4, 2, '#b5651d'],
      [12, 0.7, -6, 2, 1.4, 4, '#b5651d'], [-12, 0.7, 6, 2, 1.4, 4, '#b5651d'],
      // alley walls
      [-8, 1.5, -24, 1, 3, 8, '#d9a066'], [8, 1.5, 24, 1, 3, 8, '#d9a066'],
      [-26, 1.5, 0, 6, 3, 1, '#d9a066'], [26, 1.5, 0, 6, 3, 1, '#d9a066'],
      // planters / barrels
      crate(-4, 18, 1.4, '#6b8e23'), crate(4, -18, 1.4, '#6b8e23'), crate(18, 4, 1.4, '#6b8e23'), crate(-18, -4, 1.4, '#6b8e23'),
      crate(10, 4, 1.6, '#8b5a2b'), crate(-10, -4, 1.6, '#8b5a2b'),
    ],
    spawns: [[-24, -8], [24, 8], [-8, 24], [8, -24], [-24, 10], [24, -10], [0, 25], [0, -25], [-12, -25], [12, 25]],
    coinSpots: [[0, -8], [0, 8], [-8, 0], [8, 0], [-14, -14], [14, 14], [-14, 14], [14, -14], [0, 24], [0, -24]],
  },
  neon_blocks: {
    id: 'neon_blocks',
    name: 'Block Park',
    blurb: 'Colorful toy-block playground with ramps and towers',
    size: 56,
    sky: '#b8b3ff', fog: '#d8d5ff', ground: '#7fcf7a', light: '#ffffff',
    boxes: [
      ...walls(56, 4, '#5b5fc7'),
      [-12, 2, -12, 4, 4, 4, '#ff5c8a'], [12, 2, 12, 4, 4, 4, '#ffb000'],
      [12, 2, -12, 4, 4, 4, '#00b4d8'], [-12, 2, 12, 4, 4, 4, '#8ac926'],
      [0, 1, 0, 8, 2, 2, '#ff924c'], [0, 1, 0, 2, 2, 8, '#ff924c'],
      crate(-20, 0, 2, '#c77dff'), crate(20, 0, 2, '#c77dff'), crate(0, -20, 2, '#4cc9f0'), crate(0, 20, 2, '#4cc9f0'),
      [-6, 0.75, 16, 5, 1.5, 1, '#ffffff'], [6, 0.75, -16, 5, 1.5, 1, '#ffffff'],
      [16, 0.75, 6, 1, 1.5, 5, '#ffffff'], [-16, 0.75, -6, 1, 1.5, 5, '#ffffff'],
      crate(-22, -22, 3, '#ff595e'), crate(22, 22, 3, '#1982c4'), crate(22, -22, 3, '#ffca3a'), crate(-22, 22, 3, '#6a4c93'),
    ],
    spawns: [[-23, -10], [23, 10], [-10, 23], [10, -23], [-23, 10], [23, -10], [10, 23], [-10, -23]],
    coinSpots: [[0, -8], [0, 8], [-8, 0], [8, 0], [-18, -18], [18, 18], [18, -18], [-18, 18], [-12, 0], [12, 0]],
  },
};

export const MAP_IDS = Object.keys(MAPS);

/** Convert a map's boxes to AABBs {minX,minY,minZ,maxX,maxY,maxZ}. Cached on the map object. */
export function mapAABBs(map) {
  if (map._aabbs) return map._aabbs;
  map._aabbs = map.boxes.map(([x, y, z, w, h, d]) => ({
    minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2,
  }));
  return map._aabbs;
}

// Sandbox test yard (not in the map vote): open floor, a back wall and two side walls for splatter decals.
MAPS.sandbox = {
  name: 'Sandbox', blurb: 'Test yard', size: 30,
  sky: '#c9dcf0', fog: '#e3edf7', ground: '#d9dee6', light: '#ffffff',
  boxes: [[0, 3, -9, 30, 6, 1, '#b9c4d3'], [-15, 3, 0, 1, 6, 18, '#b9c4d3'], [15, 3, 0, 1, 6, 18, '#b9c4d3']],
  spawns: [[0, 0, 4, 0]], coins: [],
};

// ---------- TRENCHES (war mode): two zigzag front-line trenches facing each other across no-man's-land, with
// communication trenches back to the dugouts. Built on a grid: plateau (parapet) cells are solid boxes 1.9 tall,
// trench cells are open floor (y = 0). Exits: stepped sally ports cut toward no-man's-land. Bots navigate the trenches.
export const TRENCH = { size: 104, cell: 1.3, H: 1.9 };
function buildTrenches() {
  const { size, cell, H } = TRENCH, n = Math.round(size / cell), half = size / 2;
  const open = new Uint8Array(n * n), stepH = new Float32Array(n * n);   // 1 = trench floor; stepH>0 = stair cell
  const cx = (i) => -half + (i + 0.5) * cell;
  const carve = (pts, w = 1.35) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [x1, z1] = pts[s], [x2, z2] = pts[s + 1];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const px = cx(i), pz = cx(j), dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / L2));
        if (Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t)) <= w) open[i * n + j] = 1;
      }
    }
  };
  const zig = (z0, dir) => { const p = []; for (let x = -44, k = 0; x <= 44; x += 8, k++) { const z = z0 + (k % 2 ? 2.6 : 0) * dir; p.push([x, z], [x + 5, z]); } return p; };
  carve(zig(24, 1)); carve(zig(-24, -1));                                    // front lines
  carve(zig(40, 1)); carve(zig(-40, -1));                                    // support lines
  for (const x of [-36, -6, 26]) { carve([[x, 25], [x + 3, 31], [x, 36], [x + 2, 41]]); carve([[-x, -25], [-x - 3, -31], [-x, -36], [-x - 2, -41]]); }  // communication trenches
  carve([[-46, 24], [-43, 12], [-47, 0], [-43, -12], [-46, -24]]);             // flanking sap across no-man's-land (west edge)
  // sally ports: 3 steps up toward no-man's-land
  const ports = [];
  for (const x of [-30, 0, 30]) for (const s of [1, -1]) {
    const zEdge = s > 0 ? 22.4 : -22.4;
    for (let k = 0; k < 3; k++) {
      const z = zEdge - s * (k + 0.5) * cell * 1.0;
      for (let dx = -1; dx <= 1; dx++) { const i = Math.floor((x + dx * cell + half) / cell), j = Math.floor((z + half) / cell); if (i >= 0 && j >= 0 && i < n && j < n && !open[i * n + j]) { stepH[i * n + j] = H * (k + 1) / 4; } }
    }
    ports.push([x, zEdge]);
  }
  // solid boxes: merge plateau runs along x per row; stairs as their own boxes
  const boxes = [];
  for (let j = 0; j < n; j++) {
    let i = 0;
    while (i < n) {
      if (open[i * n + j] || stepH[i * n + j]) { i++; continue; }
      let k = i; while (k < n && !open[k * n + j] && !stepH[k * n + j]) k++;
      boxes.push([(-half + i * cell + -half + k * cell) / 2, H / 2, cx(j), (k - i) * cell, H, cell, 'plateau']); i = k;
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (stepH[i * n + j]) boxes.push([cx(i), stepH[i * n + j] / 2, cx(j), cell, stepH[i * n + j], cell, 'step']);
  boxes.push(...walls(size, 6, 'edge'));
  const floor = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (open[i * n + j]) floor.push([cx(i), cx(j)]);
  const team = (zs) => floor.filter(([, z]) => zs(z)).filter((_, k) => k % 3 === 0).map(([x, z]) => [x, z]);
  return {
    id: 'trenches', name: 'The Trenches', blurb: 'Muddy zigzag trenches across no-man\'s-land', size, custom: 'trenches',
    sky: '#8f989c', fog: '#9aa2a5', ground: '#4a3b2c', light: '#d6dbe0',
    boxes, open, stepH, n, cell, H, ports, floor,
    spawns: floor.filter((_, k) => k % 9 === 0).map(([x, z]) => [x, z]),
    teamSpawns: [team(z => z > 26), team(z => z < -26)],
    coinSpots: [], navStep: 1.3, navR: 0.5, navOrigin: -size / 2 + cell / 2,
  };
}
MAPS.trenches = buildTrenches();

// ---------- SANDBOX MAP: a walkable industrial test yard (not in the map vote). Machines (src/sandbox.js) sit at SB.*.
// The shredder is a pit in the ground (map.holes) fenced by a guard rail too tall to jump; the crusher and the
// tentacle rig have solid posts; a viewing deck with steps overlooks the tentacle rig.
export const SB = { spawn: [0, 20], shred: [-15, -4], crush: [15, -4], tent: [0, -16], pit: { half: 1.7, depth: 3.2 },
  stab: [12, 24], saw: [-14, 24], cage: [25, -9], cageHalf: 3.6,
  // MEGA MACHINE zone: a second 64x64 yard east of the sandbox (x 32..96), reached through a gate in the east wall
  mega: { x0: 32, x1: 96, gate: 3.2, load: [35, -20], path: [[38, -20], [88, -20], [88, 0], [40, 0], [40, 20], [88, 20]],
    // 10 glass chambers: [cx, cz, axis, length, width, height, s] (s = hip distance along the path where the body stops)
    ch: [[48, -20, 'x', 7, 4.4, 3.6, 10], [62, -20, 'x', 7, 4.4, 3.6, 24], [76, -20, 'x', 7, 4.4, 3.6, 38], [88, -10, 'z', 7, 4.4, 3.6, 60],
      [78, 0, 'x', 7, 4.4, 3.6, 80], [64, 0, 'x', 7, 4.4, 3.6, 94], [50, 0, 'x', 7, 4.4, 3.6, 108], [40, 10, 'z', 7, 4.4, 3.6, 128],
      [54, 20, 'x', 7, 4.4, 3.8, 152], [72, 20, 'x', 9, 6, 4.6, 170]],
    candy: [72, 25] } };
function cageBars() {
  const [x, z] = SB.cage, h = SB.cageHalf, H = 4.2, t = 0.2;
  return [[x, H / 2, z - h, 2 * h, H, t, 'cage'], [x, H / 2, z + h, 2 * h, H, t, 'cage'], [x + h, H / 2, z, t, H, 2 * h, 'cage'],
    [x - h, H / 2, z - (h + 1.1) / 2, t, H, h - 1.1, 'cage'], [x - h, H / 2, z + (h + 1.1) / 2, t, H, h - 1.1, 'cage'], [x, H + 0.05, z, 2 * h, 0.1, 2 * h, 'cage']];
}
/** Mega machine zone walls, conveyor beds and the glass chamber walls (thin boxes so blood decals stick to them). */
function megaBoxes() {
  const M = SB.mega, h = 6, b = [];
  const zx = (M.x0 + M.x1) / 2, L = M.x1 - M.x0;
  b.push([zx, h / 2, -32.5, L + 2, h, 1, 'wall'], [zx, h / 2, 32.5, L + 2, h, 1, 'wall'], [M.x1 + 0.5, h / 2, 0, 1, h, 64, 'wall']);
  for (let i = 0; i < M.path.length - 1; i++) {
    const [ax, az] = M.path[i], [bx, bz] = M.path[i + 1], cx = (ax + bx) / 2, cz = (az + bz) / 2, along = Math.abs(bx - ax) > 0.1;
    b.push([cx, 0.45, cz, along ? Math.abs(bx - ax) + 1.6 : 1.6, 0.9, along ? 1.6 : Math.abs(bz - az) + 1.6, 'belt']);
  }
  b.push([M.path[0][0] - 0.6, 0.45, M.path[0][1], 1.6, 0.9, 2.4, 'belt']);   // loading deck at the start of the line
  for (const [cx, cz, ax, len, w, H] of M.ch) {
    const t = 0.08, X = ax === 'x', lw = X ? len : w, ld = X ? w : len;
    // long sides
    if (X) b.push([cx, H / 2, cz - w / 2, len, H, t, 'glass'], [cx, H / 2, cz + w / 2, len, H, t, 'glass']);
    else b.push([cx - w / 2, H / 2, cz, t, H, len, 'glass'], [cx + w / 2, H / 2, cz, t, H, len, 'glass']);
    // end walls: lintel above the belt opening, glass panes beside it
    for (const e of [-1, 1]) {
      const ex = X ? cx + e * len / 2 : cx, ez = X ? cz : cz + e * len / 2, side = (w - 2.2) / 2;
      b.push([ex, (H + 2.3) / 2, ez, X ? t : w, H - 2.3, X ? w : t, 'glass']);
      for (const s2 of [-1, 1]) b.push([X ? ex : ex + s2 * (1.1 + side / 2), 1.15, X ? ez + s2 * (1.1 + side / 2) : ez, X ? t : side, 2.3, X ? side : t, 'glass']);
    }
    b.push([cx, H + 0.04, cz, lw, 0.08, ld, 'glass']);   // roof
  }
  return b;
}
function buildSandboxMap() {
  const [sx, sz] = SB.shred, [cx, cz] = SB.crush, [tx, tz] = SB.tent, r = SB.pit.half + 0.35, rh = 1.45;
  const g = SB.mega.gate;
  const boxes = [
    ...walls(64, 6, 'wall').slice(0, 3),
    // east wall with the gate to the MEGA MACHINE zone
    [32.5, 3, -(32 + g) / 2, 1, 6, 32 - g, 'wall'], [32.5, 3, (32 + g) / 2, 1, 6, 32 - g, 'wall'], [32.5, 5.4, 0, 1, 1.2, 2 * g, 'wall'],
    ...megaBoxes(),
    // shredder guard rail (4 sides) + motor housing on the west side
    [sx, rh / 2, sz - r, 2 * r + 0.2, rh, 0.2, 'rail'], [sx, rh / 2, sz + r, 2 * r + 0.2, rh, 0.2, 'rail'],
    [sx - r, rh / 2, sz, 0.2, rh, 2 * r, 'rail'], [sx + r, rh / 2, sz, 0.2, rh, 2 * r, 'rail'],
    [sx - r - 1.0, 0.95, sz, 1.5, 1.9, 2.8, 'motor'],
    // crusher posts
    [cx - 1.6, 3, cz, 0.35, 6, 0.35, 'steel'], [cx + 1.6, 3, cz, 0.35, 6, 0.35, 'steel'],
    // tentacle rig: platform + 4 pillars
    [tx, 0.2, tz, 6.2, 0.4, 6.2, 'platform'],
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [tx + a * 2.75, 3.2, tz + b * 2.75, 0.5, 6.4, 0.5, 'pillar']),
    // viewing deck + steps (west of the rig)
    [-10, 0.9, -18, 4, 1.8, 4, 'deck'], [-10, 0.225, -14.75, 4, 0.45, 0.5, 'deck'], [-10, 0.45, -15.25, 4, 0.9, 0.5, 'deck'], [-10, 0.675, -15.75, 4, 1.35, 0.5, 'deck'],
    // props: crates, a container, concrete barriers, a control booth, barrels
    [-6, 0.6, 8, 1.2, 1.2, 1.2, 'crate'], [-7.3, 0.6, 8.3, 1.2, 1.2, 1.2, 'crate'], [-6.6, 1.8, 8.1, 1.2, 1.2, 1.2, 'crate'],
    [7, 0.6, 9, 1.2, 1.2, 1.2, 'crate'], [22, 1.3, 14, 7, 2.6, 2.6, 'container'], [-22, 1.3, 16, 2.6, 2.6, 7, 'container2'],
    [-22, 0.5, 4, 3, 1, 0.6, 'barrier'], [22, 0.5, 4, 3, 1, 0.6, 'barrier'], [24, 1.5, -22, 4, 3, 4, 'booth'],
    // stab rig base + pillars, blade saw conveyor bed + blade posts, monster cage bars (door gap on the west side)
    [SB.stab[0], 0.2, SB.stab[1], 3.6, 0.4, 2.6, 'stabbase'], [SB.stab[0] - 1.6, 2.3, SB.stab[1] + 0.4, 0.3, 4.2, 0.3, 'steel'], [SB.stab[0] + 1.6, 2.3, SB.stab[1] + 0.4, 0.3, 4.2, 0.3, 'steel'],
    [SB.saw[0], 0.45, SB.saw[1], 9, 0.9, 1.5, 'conveyor'],
    ...cageBars(),
    [-25, 0.6, -24, 1, 1.2, 1, 'barrel'], [-23.8, 0.6, -24.5, 1, 1.2, 1, 'barrel'], [9, 0.6, -24, 1, 1.2, 1, 'barrel'],
  ];
  return {
    id: 'sandbox_map', name: 'Sandbox', blurb: 'Machine test yard', size: 64, custom: 'sandboxmap', bounds: { minX: -32, maxX: 96, minZ: -32, maxZ: 32 },
    sky: '#aebdcc', fog: '#c4ced8', ground: '#8d9196', light: '#fff4e6',
    boxes, holes: [[sx, sz, SB.pit.half, SB.pit.half, SB.pit.depth]],
    spawns: [SB.spawn], coinSpots: [], coins: [],
  };
}
MAPS.sandbox_map = buildSandboxMap();

// ---------- SNOW BUNKER: "Lab 7", a research bunker dug into a snowy hillside. Soldiers spawn on the snowy surface
// yard (north, open sky, snowfall); Evil holds the generator hall deep inside (south). The bunker interior is roofed
// (roof slab at y 4) and the hill around it is solid. Rooms: entrance hall, main corridor, storage, garage (side hatch
// to the yard), the central rift lab, lockers/dorm, server room, south corridor and the generator hall.
export const BUNKER = { size: 80, wallH: 4, roofY: 4, north: 8, south: -36, west: -28, east: 28 };
function buildBunker() {
  const { size, wallH: H, roofY, north: N, south: S, west: W, east: E } = BUNKER, half = size / 2, t = 0.5, boxes = [];
  const box = (x, y, z, w, h, d, tag) => boxes.push([x, y, z, w, h, d, tag]);
  // axis-aligned wall from a to b along x (z fixed) or z (x fixed), with door gaps [[from, to], ...]
  const wallX = (z, x1, x2, gaps = [], tag = 'wall') => { let a = x1; for (const [g1, g2] of [...gaps, [x2, x2]]) { if (g1 - a > 0.05) box((a + g1) / 2, H / 2, z, g1 - a, H, t, tag); a = g2; } };
  const wallZ = (x, z1, z2, gaps = [], tag = 'wall') => { let a = z1; for (const [g1, g2] of [...gaps, [z2, z2]]) { if (g1 - a > 0.05) box(x, H / 2, (a + g1) / 2, t, H, g1 - a, tag); a = g2; } };
  // shell
  wallX(N, W, E, [[-3, 3], [18, 21]], 'outer'); wallX(S, W, E, [], 'outer'); wallZ(W, S, N, [], 'outer'); wallZ(E, S, N, [], 'outer');
  // hill: solid ground beside and behind the bunker (outside the shell), roof slab over the interior
  box((-half + W) / 2 - 0.25, 3, (-half + N) / 2, W + half - 0.5, 6, N + half, 'hill');
  box((half + E) / 2 + 0.25, 3, (-half + N) / 2, half - E - 0.5, 6, N + half, 'hill');
  box(0, 3, (-half + S) / 2 - 0.25, E - W, 6, S + half - 0.5, 'hill');
  box(0, roofY + 0.3, (N + S) / 2, E - W + 1, 0.6, N - S + 1, 'roof');
  // entrance hall (x -10..10, z -2..8) + storage (west) + garage (east)
  wallZ(-10, -2, N, [], 'wall'); wallZ(10, -2, N, [], 'wall');
  wallX(-2, W, E, [[-24, -20], [-8, -5], [5, 8], [20, 24]]);            // hall/storage/garage south walls -> main corridor
  // main corridor z -6..-2; labs south of it (z -22..-6)
  wallX(-6, W, E, [[-20, -16], [-2, 2], [16, 20]]);
  wallZ(-9, -22, -6, [[-16, -12]]); wallZ(9, -22, -6, [[-16, -12]]);
  wallX(-22, W, E, [[-20, -16], [-2, 2], [16, 20]]);
  // south corridor z -26..-22, generator hall z -36..-26
  wallX(-26, W, E, [[-24, -20], [-2, 2], [20, 24]]);
  // ---- cover / props (collision) ----
  for (const [x, z] of [[-24, 3], [-20.5, 5.5], [-15, 2], [-13, 5.6], [-22, -0.4]]) box(x, 0.6, z, 1.2, 1.2, 1.2, 'crate');     // storage crates
  box(-17, 1.1, 5.8, 1.2, 2.2, 1.2, 'crate');
  box(19, 0.8, 3.0, 4.2, 1.6, 2.0, 'truck'); box(14, 0.5, -0.6, 2.4, 1.0, 0.9, 'crate'); box(25, 1.0, 5.5, 1.0, 2.0, 3.0, 'shelf');   // garage
  box(-6.5, 0.55, 5.5, 3, 1.1, 0.8, 'desk'); box(6.5, 0.55, 5.5, 3, 1.1, 0.8, 'desk');                                     // checkpoint desks
  // rift lab: containment ring segments around the rift, consoles along the walls
  for (const [x, z, w, d] of [[-3.5, -11, 2.4, 0.6], [3.5, -11, 2.4, 0.6], [-3.5, -17, 2.4, 0.6], [3.5, -17, 2.4, 0.6], [-5, -14, 0.6, 2.2], [5, -14, 0.6, 2.2]]) box(x, 0.55, z, w, 1.1, d, 'barrier');
  box(0, 1.6, -14, 1.2, 3.2, 0.3, 'rift');
  for (const z of [-8, -20]) { box(-6.5, 0.6, z, 2.4, 1.2, 0.9, 'console'); box(6.5, 0.6, z, 2.4, 1.2, 0.9, 'console'); }
  // lockers / dorm (west lab)
  for (let z = -20; z <= -9; z += 2.2) box(-27.2, 1.1, z, 0.9, 2.2, 1.8, 'locker');
  for (const z of [-19, -15, -11]) box(-18, 0.5, z, 4.5, 1.0, 1.6, 'bunk');
  // server room (east lab): rack rows with aisles
  for (const x of [13, 17.5, 22]) for (const z of [-19.5, -12]) box(x, 1.1, z, 1.0, 2.2, 4.6, 'rack');
  // generator hall: generators + pipes, fuel drums
  for (const x of [-18, -6, 6, 18]) box(x, 1.2, -32.5, 3.2, 2.4, 3.6, 'gen');
  for (const [x, z] of [[-25, -28.5], [-24, -29.6], [25, -28.6], [12, -28.6], [-12, -28.8]]) box(x, 0.55, z, 0.9, 1.1, 0.9, 'drum');
  // ---- surface yard (z 8..40): containers, sandbag walls, jeep, guard tower legs ----
  for (const [x, z, r] of [[-22, 20, 0], [-14, 30, 1], [22, 22, 0], [12, 31, 1]]) r ? box(x, 1.3, z, 2.5, 2.6, 6, 'container') : box(x, 1.3, z, 6, 2.6, 2.5, 'container');
  for (const [x, z, w, d] of [[-6, 15, 4, 0.8], [6, 15, 4, 0.8], [0, 22, 5, 0.8], [-30, 13, 0.8, 4], [30, 14, 0.8, 4], [-8, 27, 0.8, 3.5], [8, 26, 0.8, 3.5]]) box(x, 0.55, z, w, 1.1, d, 'sandbag');
  box(-3, 0.8, 32, 2.0, 1.6, 4.0, 'jeep');
  for (const [x, z] of [[27, 30], [30, 30], [27, 33], [30, 33]]) box(x, 2.5, z, 0.35, 5, 0.35, 'tower');
  box(28.5, 5.1, 31.5, 4.2, 0.3, 4.2, 'tower');
  boxes.push(...walls(size, 8, 'edge'));
  // spawns: soldiers on the surface (north), evil in the generator hall (south)
  const grid = (x1, x2, z1, z2, st = 2.2) => { const o = []; for (let x = x1; x <= x2; x += st) for (let z = z1; z <= z2; z += st) o.push([x, z]); return o; };
  const free = (pts) => pts.filter(([x, z]) => !mapAABBs({ boxes }).some(b => b.minY < 1.8 && x > b.minX - 0.7 && x < b.maxX + 0.7 && z > b.minZ - 0.7 && z < b.maxZ + 0.7));
  const team0 = free(grid(-20, 20, 33, 37)), team1 = free(grid(-24, 24, -30, -27.5));
  return {
    id: 'bunker', name: 'Snow Bunker', blurb: 'Lab 7: a research bunker dug into a snowy hill', size, custom: 'bunker',
    sky: '#5d6b78', fog: '#7c8a96', ground: '#e8eef3', light: '#d7e2ec',
    boxes, ...BUNKER, spawns: [...team0, ...team1], teamSpawns: [team0, team1], coinSpots: [], navStep: 1.2, navR: 0.55,
    covered: (x, z) => x > W && x < E && z > S && z < N,
  };
}
MAPS.bunker = buildBunker();
