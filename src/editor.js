// Avatar changer: colors, shirts, pants, hats, accessories, gun charms. Saves via avatarHook (synced to the server).
import { COLORS, ITEMS, SLOTS } from '../shared/cosmetics.js';
import { getAvatarLook, setAvatarLook } from './avatarHook.js';
import { store } from './store.js';
import { $, esc, toast } from './ui.js';
import { playClick } from './audio.js';

const TABS = [['colors', 'Colors'], ['shirt', 'Uniforms'], ['pants', 'Pants'], ['hat', 'Headgear'], ['acc', 'Accessories'], ['charm', 'Gun charms']];
let tab = 'colors';
export function renderEditor(thumbs) {
  const look = getAvatarLook();
  $('ed-tabs').innerHTML = TABS.map(([id, label]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${label}</button>`).join('');
  for (const b of $('ed-tabs').children) b.onclick = () => { tab = b.dataset.tab; playClick(); renderEditor(thumbs); };
  const g = $('ed-grid'); g.innerHTML = '';
  const set = (k, v) => { setAvatarLook({ ...getAvatarLook(), [k]: v }); playClick(); renderEditor(thumbs); };
  if (tab === 'colors') {
    for (const [k, label, pal] of [['skin', 'Skin', COLORS.skin], ['torso', 'Uniform color (first = team camo)', COLORS.cloth], ['legs', 'Pants color', COLORS.cloth]]) {
      const l = document.createElement('div'); l.className = 'ed-label'; l.textContent = label; g.append(l);
      for (const c of pal) { const b = document.createElement('button'); b.className = 'ed-swatch' + (look[k] === c ? ' on' : ''); b.style.background = c; b.dataset.color = c; b.dataset.key = k; b.onclick = () => set(k, c); g.append(b); }
    }
    return;
  }
  const items = [['none', { name: 'None', price: 0 }], ...Object.entries(ITEMS).filter(([, it]) => it.slot === tab)];
  if (tab === 'shirt' || tab === 'pants') items.shift();
  for (const [id, it] of items) {
    const owned = id === 'none' || store.owns(id);
    const b = document.createElement('button'); b.className = 'ed-item' + (look[tab] === id ? ' on' : '') + (owned ? '' : ' locked'); b.dataset.item = id;
    b.innerHTML = `${thumbs[id] ? `<img src="${thumbs[id]}" style="width:100%;border-radius:8px">` : ''}<div>${esc(it.name)}</div>${owned ? '' : `<div>🔒 ${it.price}</div>`}`;
    b.onclick = () => { if (!owned) { toast(`Buy ${it.name} in the Shop first`); return; } set(tab, id); };
    g.append(b);
  }
}
export { SLOTS };
