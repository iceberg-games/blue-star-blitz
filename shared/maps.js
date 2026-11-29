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
