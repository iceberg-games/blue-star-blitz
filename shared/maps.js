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
export const SB = { spawn: [0, 20], shred: [-15, -4], crush: [15, -4], tent: [0, -16], pit: { half: 1.7, depth: 3.2 } };
function buildSandboxMap() {
  const [sx, sz] = SB.shred, [cx, cz] = SB.crush, [tx, tz] = SB.tent, r = SB.pit.half + 0.35, rh = 1.45;
  const boxes = [
    ...walls(64, 6, 'wall'),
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
    [-25, 0.6, -24, 1, 1.2, 1, 'barrel'], [-23.8, 0.6, -24.5, 1, 1.2, 1, 'barrel'], [9, 0.6, -24, 1, 1.2, 1, 'barrel'],
  ];
  return {
    id: 'sandbox_map', name: 'Sandbox', blurb: 'Machine test yard', size: 64, custom: 'sandboxmap',
    sky: '#aebdcc', fog: '#c4ced8', ground: '#8d9196', light: '#fff4e6',
    boxes, holes: [[sx, sz, SB.pit.half, SB.pit.half, SB.pit.depth]],
    spawns: [SB.spawn], coinSpots: [], coins: [],
  };
}
MAPS.sandbox_map = buildSandboxMap();
