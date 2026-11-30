// Avatar look storage + change notifications. The avatar changer (src/editor.js) writes looks here;
// the game sends getAvatarLook() to the server ('hello' and 'look' messages) so other players see it (snapshot `lk`).
import { cleanLook } from '../shared/cosmetics.js';
const KEY = 'bsb:v1:look';
const subs = new Set();
// looks saved before the realistic soldier (old blocky defaults) move to the soldier defaults
function migrate(l) { if (l && l.torso === '#3d7bd9' && l.legs === '#4a9e4a') { l.torso = l.legs = '#5b5a3c'; if (l.shirt === 'shirt_plain') l.shirt = 'shirt_star'; if (l.skin === '#f5cd30') l.skin = '#c99a78'; } return l; }
export function getAvatarLook() { try { return cleanLook(migrate(JSON.parse(localStorage.getItem(KEY)))); } catch { return cleanLook(null); } }
export function setAvatarLook(look) { const l = cleanLook(look); try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} subs.forEach(f => f(l)); return l; }
export function onLookChange(f) { subs.add(f); return () => subs.delete(f); }
