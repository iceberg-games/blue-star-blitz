// DOM helpers for menus, shop, settings, HUD bits.
import { WEAPONS, WEAPON_IDS } from '../shared/weapons.js';
import { MAPS } from '../shared/maps.js';
import { store, priceOf } from './store.js';
import { ITEMS } from '../shared/cosmetics.js';
import { playBuy, playClick } from './audio.js';

export const $ = (id) => document.getElementById(id);
const SCREENS = ['menu', 'shop', 'settings', 'connecting', 'vote', 'results', 'pause', 'warning', 'searching', 'private', 'editor', 'sandbox-menu'];
export function show(id) { for (const s of SCREENS) $(s)?.classList.toggle('hidden', s !== id); }
let toastT = 0;
export function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const coinHtml = '<span class="coin-icon"></span>';

export function refreshCoins() { const c = store.get().coins; for (const id of ['menu-coins', 'shop-coins', 'hud-coins', 'ed-coins']) $(id).textContent = c; }

let shopTab = 'guns';
/** Shop: guns + cosmetics tabs. buyFn(id) -> Promise<boolean> (server when online, local otherwise). */
export function renderShop(thumbs, buyFn, tab = shopTab) {
  shopTab = tab;
  for (const b of document.querySelectorAll('#shop-tabs button')) { b.classList.toggle('on', b.dataset.tab === tab); b.onclick = () => { playClick(); renderShop(thumbs, buyFn, b.dataset.tab); }; }
  const s = store.get(), grid = $('shop-grid'); grid.innerHTML = '';
  const ids = tab === 'guns' ? WEAPON_IDS : Object.keys(ITEMS).filter(id => ITEMS[id].slot === tab);
  for (const id of ids) {
    const gun = WEAPONS[id], it = ITEMS[id], name = gun ? gun.name : it.name, price = priceOf(id);
    const owned = store.owns(id), eq = gun ? s.equipped === id : false;
    const card = document.createElement('div'); card.className = 'gun-card' + (eq ? ' equipped' : ''); card.dataset.gun = id;
    card.innerHTML = `<img alt="" src="${thumbs[id] || ''}"><div class="gname">${esc(name)}</div><div class="gblurb">${esc(gun ? gun.blurb : price === 0 ? 'Free for everyone' : 'Wear it in Avatar')}</div>`;
    const btn = document.createElement('button');
    if (!owned) { btn.className = 'buy'; btn.innerHTML = `${coinHtml}${price} · Buy`; btn.disabled = s.coins < price; btn.dataset.action = 'buy'; }
    else if (!gun) { btn.className = 'on'; btn.textContent = 'Owned'; }
    else if (eq) { btn.className = 'on'; btn.textContent = 'Equipped'; }
    else { btn.className = 'equip'; btn.textContent = 'Equip'; btn.dataset.action = 'equip'; }
    btn.onclick = async () => {
      if (btn.dataset.action === 'buy') { btn.disabled = true; if (await buyFn(id)) { playBuy(); toast(`You got the ${name}!`); } }
      else if (btn.dataset.action === 'equip') { store.equip(id); playClick(); }
      renderShop(thumbs, buyFn); refreshCoins();
    };
    card.append(btn); grid.append(card);
  }
}

export function bindSettings(apply) {
  const s = store.get().settings;
  const bind = (id, key, get = (el) => el.value, set = (el, v) => { el.value = v; }) => {
    const el = $(id); set(el, s[key]);
    el.addEventListener('input', () => { store.setSetting(key, get(el)); apply(); });
  };
  bind('set-sens', 'sens', (el) => Number(el.value));
  bind('set-touch', 'touchSens', (el) => Number(el.value));
  bind('set-vol', 'volume', (el) => Number(el.value));
  bind('set-q', 'quality');
  bind('set-inv', 'invertY', (el) => el.checked, (el, v) => { el.checked = !!v; });
  bind('set-fps', 'showFps', (el) => el.checked, (el, v) => { el.checked = !!v; });
  bind('set-gore', 'gore', (el) => el.checked, (el, v) => { el.checked = v !== false; });
}

let voteKey = '';
export function renderVote(snap, myId, onVote) {
  const key = snap.choices.join();
  const counts = {}; for (const v of Object.values(snap.votes || {})) counts[v] = (counts[v] || 0) + 1;
  const mine = snap.votes?.[myId];
  if (key !== voteKey) {
    voteKey = key; const g = $('vote-grid'); g.innerHTML = '';
    for (const id of snap.choices) {
      const m = MAPS[id], b = document.createElement('button'); b.className = 'vote-card'; b.dataset.map = id;
      b.innerHTML = `<div class="vprev" style="background:linear-gradient(160deg, ${m.sky}, ${m.ground} 60%, ${m.boxes[6]?.[6] || '#888'})">${esc(m.name)}</div>
        <div class="vbody">${esc(m.blurb)}<div class="vcount">0 votes</div></div>`;
      b.onclick = () => { playClick(); onVote(id); };
      g.append(b);
    }
  }
  for (const b of $('vote-grid').children) {
    const n = counts[b.dataset.map] || 0;
    b.querySelector('.vcount').textContent = `${n} vote${n === 1 ? '' : 's'}`;
    b.classList.toggle('mine', mine === b.dataset.map);
  }
  $('vote-timer').textContent = Math.ceil(snap.left);
  $('vote-count').textContent = snap.pl.length;
}

export function renderResults(snap, myId) {
  $('res-timer').textContent = Math.ceil(snap.left);
  const team = snap.winTeam == null ? '' : `<div class="res-team">${snap.winTeam < 0 ? 'Draw!' : snap.winTeam === 0 ? '<span style="color:#2d6cdf">BLUE team wins!</span>' : '<span style="color:#d62828">RED team wins!</span>'}</div>`;
  $('res-list').innerHTML = team + (snap.results || []).map((r, i) => `<div class="rrow ${r.id === myId ? 'me' : ''}"><span>${i === 0 ? '🏆' : '#' + (i + 1)}</span><span>${esc(r.name)}</span><span>${r.kills} kills</span></div>`).join('');
}

export function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

export function coinPopup(n) {
  const el = document.createElement('div'); el.className = 'pop'; el.innerHTML = `${coinHtml}+${n}`;
  $('popups').append(el); setTimeout(() => el.remove(), 1300);
}
export function killFeed(killer, victim, weapon, mine, headshot = false) {
  const el = document.createElement('div'); if (mine) el.className = 'me';
  el.innerHTML = `${esc(killer)}  ⟶ ${esc(WEAPONS[weapon]?.name || ({ knife: 'Knife', grenade: 'Frag Grenade' })[weapon] || '')}${headshot ? ' <span class="hs" title="Headshot">🎯 HEADSHOT</span>' : ''} ⟶  ${esc(victim)}`;
  const f = $('killfeed'); f.prepend(el); while (f.children.length > 5) f.lastChild.remove();
  setTimeout(() => el.remove(), 5200);
}
