// Weapon table. Every hit is a one-shot kill; weapons differ by fire rate, spread, range,
// pellets, zoom, recoil and price. Shared by client (shop, feel) and sim (hit checks).
export const WEAPONS = {
  pistol:  { id: 'pistol',  name: 'Starter Pistol', price: 0,   rate: 0.38, spread: 0.010, range: 60,  pellets: 1, zoom: 0,   recoil: 0.035, kick: 0.25, sound: 'pistol',  color: '#3a3f47', blurb: 'Free. Reliable and quick to aim.' },
  smg:     { id: 'smg',     name: 'Blaster SMG',    price: 150, rate: 0.10, spread: 0.028, range: 45,  pellets: 1, zoom: 0,   recoil: 0.018, kick: 0.12, sound: 'smg',     color: '#2d6cdf', blurb: 'Sprays fast, less accurate.' },
  shotgun: { id: 'shotgun', name: 'Boom Shotgun',   price: 300, rate: 0.85, spread: 0.075, range: 22,  pellets: 7, zoom: 0,   recoil: 0.09,  kick: 0.5,  sound: 'shotgun', color: '#8a4b22', blurb: 'Wide spread, short range.' },
  sniper:  { id: 'sniper',  name: 'Star Sniper',    price: 500, rate: 1.25, spread: 0.0015, range: 160, pellets: 1, zoom: 3.2, recoil: 0.12, kick: 0.6,  sound: 'sniper',  color: '#2f3b2f', blurb: 'Right click to scope. Pinpoint far shots.', hipSpread: 0.05 },
  minigun: { id: 'minigun', name: 'Mega Minigun',   price: 900, rate: 0.055, spread: 0.04, range: 50,  pellets: 1, zoom: 0,   recoil: 0.012, kick: 0.08, sound: 'minigun', color: '#55595f', blurb: 'Spins up, then shreds. Pushes you back a little.', spinUp: 0.45, pushBack: 0.9, moveMul: 0.75 },
};
export const WEAPON_IDS = Object.keys(WEAPONS);
export const KILL_COINS = 10;     // coins to the shooter per kill
export const PICKUP_COINS = 5;    // coins per gold coin picked up
export const DROP_COINS = 2;      // coins dropped where a player falls
