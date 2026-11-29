// Stateless signed wallets: the server HMAC-signs {coins, owned}. Clients store the signed blob in
// localStorage and present it when they connect, so coins are server-checked online without a database
// (works on free hosts with no persistent disk). Set WALLET_SECRET in production so wallets survive restarts.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPONS } from '../shared/weapons.js';
import { ITEMS } from '../shared/cosmetics.js';

const SECRET_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.wallet-secret');
function loadSecret() {
  if (process.env.WALLET_SECRET) return process.env.WALLET_SECRET;
  try { return fs.readFileSync(SECRET_FILE, 'utf8').trim(); } catch {}
  const s = crypto.randomBytes(32).toString('hex');
  try { fs.writeFileSync(SECRET_FILE, s, { mode: 0o600 }); } catch {}
  return s;
}
const SECRET = loadSecret();
export const priceOf = (id) => (WEAPONS[id] ? WEAPONS[id].price : ITEMS[id] ? ITEMS[id].price : null);
const FIRST_LINK_COINS = 500, FIRST_LINK_ITEMS_VALUE = 1500, OFFLINE_EARN_CAP = 300;

function sign(data) { return crypto.createHmac('sha256', SECRET).update(JSON.stringify(data)).digest('base64url'); }
export function pack(w) { const data = { coins: Math.max(0, Math.floor(w.coins)), owned: [...new Set(w.owned)].filter(id => priceOf(id) !== null), v: 1, ts: Date.now() }; return { data, sig: sign(data) }; }
export function verify(blob) {
  if (!blob || typeof blob !== 'object' || typeof blob.sig !== 'string' || !blob.data) return null;
  const good = sign(blob.data);
  if (good.length !== blob.sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(blob.sig))) return null;
  return { coins: blob.data.coins | 0, owned: Array.isArray(blob.data.owned) ? blob.data.owned.slice() : [] };
}
/**
 * Build the session wallet from what the client sent.
 * - valid signed wallet: use it, add offline earnings (capped), charge for items bought offline if affordable.
 * - no/invalid wallet (first link): import local coins up to 500 and local items up to 1500 coins of value.
 */
export function openWallet(blob, pending = {}) {
  const earned = Math.max(0, Math.min(OFFLINE_EARN_CAP, Number(pending.earned) | 0));
  const localOwned = Array.isArray(pending.owned) ? pending.owned.filter(id => priceOf(id) !== null) : [];
  const w = verify(blob);
  if (w) {
    w.coins += earned;
    for (const id of localOwned) if (!w.owned.includes(id)) { const p = priceOf(id); if (p <= w.coins) { w.coins -= p; w.owned.push(id); } }
    if (!w.owned.includes('pistol')) w.owned.push('pistol');
    return w;
  }
  const out = { coins: Math.max(0, Math.min(FIRST_LINK_COINS, Number(pending.coins) | 0)), owned: ['pistol'] };
  let value = 0;
  for (const id of localOwned) { const p = priceOf(id); if (!out.owned.includes(id) && value + p <= FIRST_LINK_ITEMS_VALUE) { value += p; out.owned.push(id); } }
  return out;
}
export function buy(w, id) {
  const p = priceOf(id); if (p === null) return 'Unknown item';
  if (w.owned.includes(id)) return 'Already owned';
  if (w.coins < p) return 'Not enough coins';
  w.coins -= p; w.owned.push(id); return null;
}
