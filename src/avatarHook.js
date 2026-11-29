// AVATAR CHANGER HOOK (coming later). Today every player uses the Iceberg default R6 look.
// When the avatar changer is built, it should: save a look via setAvatarLook({skin, torso, legs, ...}),
// and the game already sends getAvatarLook() to the server in 'hello' and paints it on your R6 model
// (and other players see it via snapshot field `lk`). Cosmetics can attach to Avatar.bones / handR.
import { DEFAULT_LOOK } from './avatar.js';
const KEY = 'bsb:v1:look';
export function getAvatarLook() { try { return { ...DEFAULT_LOOK, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { return { ...DEFAULT_LOOK }; } }
export function setAvatarLook(look) { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch {} }
