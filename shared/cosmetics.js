// Avatar + charm catalog. Shared by client (editor, shop, rendering) and server (validation, prices).
// look = { skin, torso, legs, shirt, pants, hat, acc, charm }  (colors are hex; others are item ids or 'none')
export const COLORS = {
  skin: ['#c99a78', '#ffcc99', '#f1c27d', '#d9a066', '#a0673a', '#8d5524', '#5c3a1e', '#f5cd30', '#e8e8e8', '#7fd3ff', '#9be37a'],
  // first: team camo (default), then military colors, then fun colors
  cloth: ['#5b5a3c', '#a38f68', '#3a3d40', '#6c7378', '#2f3b52', '#55613f', '#c2b280', '#3d7bd9', '#d9534f', '#3fa34d', '#f0ad4e', '#8e5ad8', '#e8579b', '#20b2aa', '#ff7f27', '#222222', '#ffffff', '#6b6b6b', '#2f4f8f', '#7a5230', '#ffd23f', '#14244a', '#b22222'],
};
// price 0 = free for everyone
export const ITEMS = {
  // shirts (torso pattern)
  shirt_plain:  { slot: 'shirt', name: 'Fatigues (solid)', price: 0 },
  shirt_stripe: { slot: 'shirt', name: 'Tiger Stripe', price: 0 },
  shirt_star:   { slot: 'shirt', name: 'Multicam', price: 0 },
  shirt_hoodie: { slot: 'shirt', name: 'Hooded Combat Shirt', price: 120 },
  shirt_camo:   { slot: 'shirt', name: 'Woodland Camo', price: 200 },
  shirt_suit:   { slot: 'shirt', name: 'Digital Camo', price: 300 },
  // pants
  pants_plain:  { slot: 'pants', name: 'Matching Pants', price: 0 },
  pants_jeans:  { slot: 'pants', name: 'Denim Cargo', price: 0 },
  pants_camo:   { slot: 'pants', name: 'Woodland Pants', price: 150 },
  pants_shorts: { slot: 'pants', name: 'Combat Shorts', price: 80 },
  // hats
  hat_cap:      { slot: 'hat', name: 'Patrol Cap', price: 0 },
  hat_beanie:   { slot: 'hat', name: 'Watch Cap', price: 100 },
  hat_party:    { slot: 'hat', name: 'Party Hat', price: 150 },
  hat_tophat:   { slot: 'hat', name: 'Top Hat', price: 250 },
  hat_headset:  { slot: 'hat', name: 'Comms Headset', price: 300 },
  hat_crown:    { slot: 'hat', name: 'Gold Crown', price: 800 },
  // accessories
  acc_shades:   { slot: 'acc', name: 'Ballistic Shades', price: 0 },
  acc_scarf:    { slot: 'acc', name: 'Shemagh', price: 120 },
  acc_backpack: { slot: 'acc', name: 'Rucksack', price: 200 },
  acc_visor:    { slot: 'acc', name: 'Face Shield', price: 350 },
  // gun charms (dangle on the side of the gun, Rivals-style)
  charm_star:   { slot: 'charm', name: 'Star Charm', price: 0 },
  charm_coin:   { slot: 'charm', name: 'Coin Charm', price: 100 },
  charm_duck:   { slot: 'charm', name: 'Rubber Duck', price: 200 },
  charm_dice:   { slot: 'charm', name: 'Lucky Dice', price: 250 },
  charm_skull:  { slot: 'charm', name: 'Skull Charm', price: 300 },
  charm_heart:  { slot: 'charm', name: 'Heart Charm', price: 150 },
  charm_peanut: { slot: 'charm', name: 'Peanut the Hamster', price: 500 },
};
export const SLOTS = ['shirt', 'pants', 'hat', 'acc', 'charm'];
export const DEFAULT_TORSO = '#5b5a3c';   // = team camo colors
export const DEFAULT_LOOK = { skin: '#c99a78', torso: '#5b5a3c', legs: '#5b5a3c', shirt: 'shirt_star', pants: 'pants_plain', hat: 'none', acc: 'none', charm: 'none' };
const HEX = /^#[0-9a-f]{6}$/i;
/** Sanitize a look from the network. owned (optional Set) restricts paid items. */
export function cleanLook(l, owned = null) {
  const out = { ...DEFAULT_LOOK };
  if (!l || typeof l !== 'object') return out;
  for (const k of ['skin', 'torso', 'legs']) if (HEX.test(l[k] || '')) out[k] = l[k].toLowerCase();
  for (const s of SLOTS) {
    const id = l[s];
    if (id === 'none') { out[s] = 'none'; continue; }
    const it = ITEMS[id];
    if (it && it.slot === s && (!owned || it.price === 0 || owned.has(id))) out[s] = id;
  }
  return out;
}
