// Avatar look storage + change notifications. The avatar changer (src/editor.js) writes looks here;
// the game sends getAvatarLook() to the server ('hello' and 'look' messages) so other players see it (snapshot `lk`).
import { cleanLook } from '../shared/cosmetics.js';
const KEY = 'bsb:v1:look';
const subs = new Set();
export function getAvatarLook() { try { return cleanLook(JSON.parse(localStorage.getItem(KEY))); } catch { return cleanLook(null); } }
export function setAvatarLook(look) { const l = cleanLook(look); try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} subs.forEach(f => f(l)); return l; }
export function onLookChange(f) { subs.add(f); return () => subs.delete(f); }
