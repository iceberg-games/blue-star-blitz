// Weapon table. Every hit is a one-shot kill; weapons differ by fire rate, spread, range,
// pellets, zoom, recoil and price. Shared by client (shop, feel) and sim (hit checks).
export const WEAPONS = {
  pistol:  { id: 'pistol',  name: 'M9 Pistol', weight: 0.2, price: 0,   rate: 0.38, spread: 0.010, range: 60,  pellets: 1, zoom: 0,   recoil: 0.035, kick: 0.25, sound: 'pistol',  color: '#3a3f47', blurb: 'Free. Reliable and quick to aim.' },
  rifle:   { id: 'rifle',   name: 'M4 Carbine', weight: 0.7, price: 0, rate: 0.11, spread: 0.012, range: 90, pellets: 1, zoom: 1.6, recoil: 0.022, kick: 0.14, sound: 'smg', color: '#25272a', blurb: 'Standard issue. Accurate, steady auto fire.', hipSpread: 0.02 },
  smg:     { id: 'smg',     name: 'MP5 SMG', weight: 0.6,    price: 150, rate: 0.10, spread: 0.028, range: 45,  pellets: 1, zoom: 0,   recoil: 0.018, kick: 0.12, sound: 'smg',     color: '#2d6cdf', blurb: 'Sprays fast, less accurate.' },
  shotgun: { id: 'shotgun', name: 'M870 Shotgun', weight: 0.8,   price: 300, rate: 0.85, spread: 0.075, range: 22,  pellets: 7, zoom: 0,   recoil: 0.09,  kick: 0.5,  sound: 'shotgun', color: '#8a4b22', blurb: 'Wide spread, short range.' },
  sniper:  { id: 'sniper',  name: 'M24 Sniper', weight: 1.0,    price: 500, rate: 1.25, spread: 0.0015, range: 160, pellets: 1, zoom: 3.2, recoil: 0.12, kick: 0.6,  sound: 'sniper',  color: '#2f3b2f', blurb: 'Right click to scope. Pinpoint far shots.', hipSpread: 0.05 },
  minigun: { id: 'minigun', name: 'M134 Minigun', weight: 2.2,   price: 900, rate: 0.055, spread: 0.04, range: 50,  pellets: 1, zoom: 0,   recoil: 0.012, kick: 0.08, sound: 'minigun', color: '#55595f', blurb: 'Spins up, then shreds. Pushes you back a little.', spinUp: 0.45, pushBack: 0.9, moveMul: 0.75 },
};
export const WEAPON_IDS = Object.keys(WEAPONS);
export const KILL_COINS = 10;     // coins to the shooter per kill
export const PICKUP_COINS = 5;    // coins per gold coin picked up
export const DROP_COINS = 2;      // coins dropped where a player falls
