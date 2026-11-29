// Local persistence (v1): coins, owned weapons, equipped weapon, settings. localStorage only for now.
import { WEAPONS } from '../shared/weapons.js';
const KEY = 'bsb:v1:save';
const DEFAULT = { coins: 0, owned: ['pistol'], equipped: 'pistol',
  settings: { name: '', sens: 1, touchSens: 1, volume: 0.7, quality: 'auto', invertY: false, showFps: false } };
let state = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return { ...DEFAULT, ...s, settings: { ...DEFAULT.settings, ...(s.settings || {}) } }; } catch {}
  return structuredClone(DEFAULT);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
const subs = new Set();
const changed = () => { save(); subs.forEach(f => f(state)); };
export const store = {
  get: () => state,
  onChange(f) { subs.add(f); return () => subs.delete(f); },
  addCoins(n) { state.coins = Math.max(0, Math.floor(state.coins + n)); changed(); },
  owns: (id) => state.owned.includes(id),
  buy(id) {
    const w = WEAPONS[id]; if (!w || state.owned.includes(id) || state.coins < w.price) return false;
    state.coins -= w.price; state.owned.push(id); state.equipped = id; changed(); return true;
  },
  equip(id) { if (state.owned.includes(id)) { state.equipped = id; changed(); } },
  setSetting(k, v) { state.settings[k] = v; changed(); },
};
