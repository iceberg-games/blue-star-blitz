// Local persistence: coins, owned items (guns + cosmetics), equipped gun, settings, and the server-signed wallet.
// Online, the server's signed wallet is the source of truth (applyWallet). Offline, coins/purchases are local and
// offline earnings are tracked in `pendingEarned` so the server can merge them (capped) on the next connect.
import { WEAPONS } from '../shared/weapons.js';
import { ITEMS } from '../shared/cosmetics.js';
const KEY = 'bsb:v1:save';
const DEFAULT = { coins: 0, owned: ['pistol'], equipped: 'pistol', signed: null, pendingEarned: 0, warned: false,
  settings: { name: '', sens: 1, touchSens: 1, volume: 0.7, quality: 'auto', invertY: false, showFps: false } };
let state = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return { ...structuredClone(DEFAULT), ...s, settings: { ...DEFAULT.settings, ...(s.settings || {}) } }; } catch {}
  return structuredClone(DEFAULT);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
const subs = new Set();
const changed = () => { save(); subs.forEach(f => f(state)); };
export const priceOf = (id) => (WEAPONS[id] ? WEAPONS[id].price : ITEMS[id] ? ITEMS[id].price : null);
export const store = {
  get: () => state,
  onChange(f) { subs.add(f); return () => subs.delete(f); },
  /** offline earnings (online coins arrive via applyWallet) */
  addCoins(n) { state.coins = Math.max(0, Math.floor(state.coins + n)); state.pendingEarned += n; changed(); },
  owns: (id) => priceOf(id) === 0 || state.owned.includes(id),
  /** local purchase (offline). Online purchases go through the server (main.js) and come back as a wallet. */
  buy(id) {
    const p = priceOf(id); if (p === null || store.owns(id) || state.coins < p) return false;
    state.coins -= p; state.owned.push(id); if (WEAPONS[id]) state.equipped = id; changed(); return true;
  },
  applyWallet(blob) {
    if (!blob?.data) return;
    state.signed = blob; state.coins = blob.data.coins; state.owned = [...new Set(['pistol', ...blob.data.owned])]; state.pendingEarned = 0;
    if (!store.owns(state.equipped)) state.equipped = 'pistol';
    changed();
  },
  helloPayload: () => ({ wallet: state.signed, pending: { earned: state.pendingEarned, coins: state.coins, owned: state.owned } }),
  equip(id) { if (store.owns(id) && WEAPONS[id]) { state.equipped = id; changed(); } },
  setSetting(k, v) { state.settings[k] = v; changed(); },
  set(k, v) { state[k] = v; changed(); },
};
