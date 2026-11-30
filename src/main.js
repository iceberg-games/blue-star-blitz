// Blue Star Blitz — client entry: menu / shop / settings, then the game loop (offline or online host).
import * as THREE from 'three';
import { MAPS } from '../shared/maps.js';
import { WEAPONS, WEAPON_IDS } from '../shared/weapons.js';
import { PLAYER, moveBody, rayWorld, rayAABB, playerBox, spreadDir, los } from '../shared/physics.js';
import { Avatar, lookForId } from './avatar.js';
import { getAvatarLook, setAvatarLook, onLookChange } from './avatarHook.js';
import { renderEditor } from './editor.js';
import { Sandbox } from './sandbox.js';
import { MAP_IDS, SB } from '../shared/maps.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ITEMS } from '../shared/cosmetics.js';
import { checkName } from '../shared/names.js';
import { buildCharm } from './cosmeticsModels.js';
import { MODES } from '../shared/sim.js';
import { buildGun, buildTool } from './guns.js';
import { Soldier } from './soldier.js';
import { Viewmodel } from './viewmodel.js';
import { LIMB_OF } from '../shared/sim.js';
import { buildWorld, buildCoin } from './world.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { LocalHost, NetHost, Conn, serverUrl } from './net.js';
import { store, priceOf } from './store.js';
import * as sfx from './audio.js';
import { $, show, toast, esc, refreshCoins, renderShop, bindSettings, renderVote, renderResults, fmtTime, coinPopup, killFeed } from './ui.js';

const params = new URLSearchParams(location.search);
const MOBILE = params.has('mobile') || (matchMedia('(pointer: coarse)').matches && !params.has('desktop'));
const AUTO_WEAPONS = new Set(['smg', 'minigun', 'rifle']);

// ---------- renderer / scene ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;          // shredder: the body is clipped at the rollers' nip
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 300);
scene.add(camera);                     // the first-person viewmodel hangs off the camera
const vm = new Viewmodel(camera);
let quality = 'high';
function applySettings() {
  const s = store.get().settings;
  quality = s.quality === 'auto' ? (MOBILE ? 'low' : 'high') : s.quality;
  if (params.get('quality')) quality = params.get('quality');   // test / perf override
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'low' ? 1 : 2));
  renderer.shadowMap.enabled = quality !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sfx.setVolume(s.volume); fx.gore = s.gore !== false;
  $('fps').classList.toggle('hidden', !s.showFps);
  resize();
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

let world = null, worldId = null;
function setWorld(id) {
  if (worldId === id) return;
  if (world) scene.remove(world.group);
  world = buildWorld(id, { shadows: quality !== 'low' }); worldId = id;
  scene.add(world.group); scene.background = world.sky; scene.fog = world.fog;
}
const fx = new FX(scene, () => MAPS[worldId] || MAPS.frost_yard);
fx.sound = (kind, pos) => sfx.playGore(kind, pos);
sfx.initGoreSounds(import.meta.env.BASE_URL, () => fx.gore);
const input = new Input(canvas, { mobile: MOBILE });
// HEADSHOT swap hook: Colin's custom head (public/models/head-gore.glb) if it exists; otherwise the stylized cut.
let goreHead = null;
fetch(import.meta.env.BASE_URL + 'models/models.json').then(r => r.ok ? r.json() : null).then(cfg => {
  if (!cfg?.headGore) return;   // models.json lists which custom models exist (avoids a 404 probe)
  new GLTFLoader().load(import.meta.env.BASE_URL + 'models/head-gore.glb', (g) => { goreHead = g.scene; }, undefined, () => {});
}).catch(() => {});

// ---------- gun thumbnails for the shop ----------
const thumbs = {};
function makeThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(320, 200); r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#8899bb', 1.6)); const dl = new THREE.DirectionalLight('#fff', 2); dl.position.set(2, 3, 2); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 50);
  for (const id of WEAPON_IDS) {
    const g = buildGun(id); const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
    g.position.sub(c); g.rotation.y = -Math.PI / 2; const holder = new THREE.Group(); holder.add(g); holder.rotation.y = 0.35; holder.rotation.x = 0.15; sc.add(holder);
    cam.position.set(0, 0, size * 2.0); cam.lookAt(0, 0, 0);
    r.render(sc, cam); thumbs[id] = r.domElement.toDataURL(); sc.remove(holder);
  }
  // cosmetics: render an avatar wearing the item (head/torso/legs framing) or the charm alone
  for (const [id, it] of Object.entries(ITEMS)) {
    let obj, target, dist;
    if (it.slot === 'charm') { obj = buildCharm(id); obj.scale.setScalar(5); obj.rotation.y = Math.PI / 2 + 0.4; target = new THREE.Vector3(0, -0.8, 0); dist = 2.6; }
    else { const av = new Soldier({ ...getAvatarLook(), team: 0, [it.slot]: id, hat: it.slot === 'hat' ? id : 'none', acc: it.slot === 'acc' ? id : 'none' }); av.pose(0, {}); obj = av.root; obj.rotation.y = it.slot === 'acc' && id === 'acc_backpack' ? Math.PI * 0.8 : 0.5;
      target = it.slot === 'hat' || id === 'acc_shades' || id === 'acc_visor' ? new THREE.Vector3(0, 2.4, 0) : it.slot === 'pants' ? new THREE.Vector3(0, 0.8, 0) : new THREE.Vector3(0, 1.7, 0); dist = it.slot === 'hat' || id === 'acc_shades' || id === 'acc_visor' ? 1.3 : 3.2; }
    sc.add(obj); cam.position.set(0, target.y + 0.4, dist); cam.lookAt(target); r.render(sc, cam); thumbs[id] = r.domElement.toDataURL(); sc.remove(obj);
  }
  r.dispose(); r.forceContextLoss?.();
}

// ---------- menu scene ----------
let menuAvatar = null, menuT = 0; const MENU_AT = [0, 1.9, 32];
function enterMenu() {
  setWorld('trenches');                // the main game's map is the menu backdrop
  if (!menuAvatar) { menuAvatar = new Soldier({ ...getAvatarLook(), team: 0 }); scene.add(menuAvatar.root); }
  menuAvatar.root.visible = true; menuAvatar.root.position.set(MENU_AT[0], MENU_AT[1], MENU_AT[2]); // on the parapet behind the front line
  menuAvatar.setGun(buildGun(store.get().equipped));
  $('hud').classList.add('hidden'); input.showTouch(false); input.enabled = false;
  show('menu'); refreshCoins();
  $('menu-net').textContent = serverUrl() ? 'Global public server' : 'Offline mode: bots only';
  // no server (GitHub Pages build): hide online-only UI (matchmaking bar, private servers)
  const online = !!serverUrl(); $('mm-bar').classList.toggle('hidden', !online); $('btn-private').classList.toggle('hidden', !online);
  $('btn-sandbox').parentElement.classList.toggle('solo', !online);
  if (serverUrl()) ensureConn(false);
}
function menuFrame(dt) {
  if (!menuAvatar) return;
  menuT += dt;
  const a = menuT * 0.15;
  camera.fov = 50; camera.updateProjectionMatrix();
  camera.position.set(MENU_AT[0] + Math.sin(a) * 6, MENU_AT[1] + 2.9, MENU_AT[2] + Math.cos(a) * 6);
  camera.lookAt(MENU_AT[0], MENU_AT[1] + 1.55, MENU_AT[2]);
  // frame the soldier beside the menu card (right), or beside the avatar panel (left) while editing
  const ed = !$('editor').classList.contains('hidden') || !$('shop').classList.contains('hidden'), W = innerWidth, H = innerHeight;
  camera.setViewOffset(W, H, (ed ? 0.22 : -0.2) * W, 0, W, H);
  menuAvatar.root.rotation.y = a + Math.PI * 0.15;
  menuAvatar.pose(dt, { speed: 0, pitch: Math.sin(menuT) * 0.1 });
}

// ---------- game state ----------
let host = null, mode = 'menu', snap = null, lastSnapAt = 0;
const avatars = new Map();     // id -> { av, gunId, buf:[], kick, spin, tag, lastPos }
const coinMeshes = new Map();
const nadeMeshes = new Map();
const local = { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, push: { x: 0, z: 0 }, yaw: 0, pitch: 0, seq: -1, alive: false, grounded: true,
  weapon: 'pistol', lastShot: -9, spin: 0, kick: 0, recoil: 0, zoomed: false, now: 0, deathUntil: 0,
  view: params.get('view') === 'tp' ? 'tp' : 'fp', held: 'gun', slot: 0, guns: [], wounds: {}, nades: 2, sprint: false, speedNow: 0, lastMelee: -9, lastNade: -9, eyeH: PLAYER.eye, crouch: false, crouchK: 0, airTop: null, med: 0, crutch: 0, crutchN: 0, crawl: false, healK: null, crawlK: 0 };

function nameTag(name, color = '#fff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = 'bold 30px Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, 128, 42); g.fillStyle = color; g.fillText(name, 128, 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true })); s.scale.set(2.4, 0.6, 1); s.position.y = 3.3; return s;
}
function ensureAvatar(pl) {
  let a = avatars.get(pl.id);
  if (!a) {
    const look = pl.lk || (pl.id === host.myId ? getAvatarLook() : {});   // bots wear their team's uniform
    const team = snap?.ts ? (pl.tm ?? 0) : (pl.id === host.myId ? 0 : 1);     // soldiers (team 0) vs evil (team 1); FFA: everyone else is evil
    const av = new Soldier({ ...look, team }); scene.add(av.root);
    a = { av, gunId: null, buf: [], kick: 0, spin: 0, lastPos: null, speed: 0 };
    avatars.set(pl.id, a);
  }
  const itemKey = pl.h === 'knife' ? 'knife' : pl.h === 'nade' ? 'grenade' : pl.h === 'grab' ? 'grab' : pl.w;
  if (a.gunId !== itemKey) { a.gunId = itemKey; a.av.setGun(WEAPONS[itemKey] ? buildGun(itemKey) : buildTool(itemKey)); }
  // carried weapons -> gait weight; wounds -> dangling arm / limp; grenades left on the hip
  const carried = [pl.w, pl.sc].filter(Boolean); a.av.carry = 1 + carried.reduce((t, id) => t + (WEAPONS[id]?.weight || 0), 0);
  const wd = pl.wd || {}; for (const l of ['armL', 'armR', 'legL', 'legR']) a.av.disabled[l] = !!wd[l];
  a.av.setAids({ crutch: pl.cn || 0, side: wd.legL ? 'L' : 'R', crawl: !!pl.cw });
  a.av.grenades?.forEach((g, i) => { g.visible = i < (pl.gn ?? 2) && !(pl.h === 'nade' && i === (pl.gn ?? 2) - 1); });
  const lk = pl.lk ? JSON.stringify(pl.lk) : null;
  if (lk && lk !== a.lk) { a.lk = lk; if (a.lkSet) a.av.setLook(pl.lk); }
  a.lkSet = true;
  const myTeam = snap?.pl.find(p => p.id === host.myId)?.tm;
  const tagKey = pl.n + '|' + (snap?.ts ? pl.tm : '');
  if (pl.id !== host.myId && a.tagKey !== tagKey) {
    if (a.tag) a.av.root.remove(a.tag);
    a.tag = nameTag(pl.n, snap?.ts ? (pl.tm === 0 ? '#7fb2ff' : '#ff8080') : '#fff'); a.av.root.add(a.tag); a.tagKey = tagKey;
  }
  a.team = pl.tm; a.ally = snap?.ts && pl.tm === myTeam;
  return a;
}
function dropAvatar(id) { const a = avatars.get(id); if (a) { scene.remove(a.av.root); a.av.dispose(); avatars.delete(id); } }
function clearGame() { for (const m of itemMeshes.values()) scene.remove(m); itemMeshes.clear(); for (const m of nadeMeshes.values()) scene.remove(m); nadeMeshes.clear(); for (const id of [...avatars.keys()]) dropAvatar(id); for (const m of coinMeshes.values()) scene.remove(m); coinMeshes.clear(); }

// ---------- server connection (one per app; rooms come and go on it) ----------
let conn = null, connP = null, searching = null;
const helloNow = () => { const st = store.get(); return { name: st.settings.name || 'Player', look: getAvatarLook(), weapon: st.equipped, ...store.helloPayload() }; };
function ensureConn(loud = true) {
  const url = serverUrl(); if (!url) return Promise.resolve(null);
  if (conn?.ready) return Promise.resolve(conn);
  if (connP) return connP;
  const c = new Conn(url);
  c.on('wallet', (m) => { store.applyWallet(m.wallet); refreshCoins(); });
  c.on('online', (m) => { $('mm-online').textContent = `${m.n} online now`; });
  c.on('name', (m) => { store.setSetting('name', m.name); $('name-err').textContent = ''; $('set-name').value = m.name; toast(`You are now ${m.name}`); });
  c.on('err', (m) => { if (m.for === 'join') $('pv-err').textContent = m.msg; else if (m.for === 'rename') $('name-err').textContent = m.msg; else toast(m.msg); });
  c.on('queue', (m) => { $('search-info').textContent = `${m.n} of ${m.need} players found · bots fill in ${Math.max(0, m.fallback - m.waited)}s`; });
  c.on('welcome', (m) => enterNetGame(c, m));
  c.on('close', () => { conn = null; $('mm-online').textContent = ''; });
  connP = c.connect(helloNow, { attempts: loud ? 8 : 2, onStatus: (i, n) => { if (loud) $('conn-text').textContent = i === 1 ? 'Connecting to the public server…' : `Waking up the server… (try ${i} of ${n})`; } })
    .then((hi) => { conn = c; store.applyWallet(hi.wallet); refreshCoins(); $('mm-online').textContent = `${hi.online} online now`; return c; })
    .catch(() => null).finally(() => { connP = null; });
  return connP;
}
function beginGame(h) {
  host = h; local.weapon = store.get().equipped; local.seq = -1; local.alive = false; snap = null;
  if (menuAvatar) menuAvatar.root.visible = false;
  mode = 'game'; show(null); $('hud').classList.remove('hidden'); input.enabled = true;
  $('hud-code').textContent = h.code ? `Private server · code ${h.code}` : '';
  $('hud-code').classList.toggle('hidden', !h.code);
  renderGunsBar();
}
function enterNetGame(c, welcome) {
  if (mode === 'game' && host?.online) host.close();
  searching = null;
  const h = new NetHost(c, welcome);
  h.onClose = () => { if (mode === 'game' && host === h) { toast('Lost connection to the server'); leaveGame(); } };
  beginGame(h);
}
function offlineGame(gameMode = 'ffa') {
  const cfg = { mode: gameMode };
  for (const [q, k] of [['round', 'roundTime'], ['vote', 'voteTime'], ['results', 'resultsTime'], ['bots', 'botFill']]) if (params.has(q)) cfg[k] = Number(params.get(q));
  beginGame(new LocalHost(cfg, helloNow()));
}
/** Matchmaking bar: queue for a mode online; fall back to an offline bot match. */
async function startGame(gameMode = 'ffa') {
  sfx.unlockAudio();
  if (serverUrl()) {
    show('connecting');
    const c = await ensureConn(true);
    if (c) {
      if (gameMode === 'ffa') { $('conn-text').textContent = 'Joining a Free-for-all…'; }
      else { show('searching'); $('search-title').textContent = `Finding a ${MODES[gameMode]?.label || gameMode} match…`; $('search-info').textContent = 'Looking for players…'; }
      searching = gameMode; c.send({ t: 'play', mode: gameMode }); return;
    }
    toast('Could not reach the server, playing offline with bots', 3500);
  }
  offlineGame(gameMode);
}
async function createPrivate() {
  $('pv-err').textContent = '';
  const c = await ensureConn(true); show('private');
  if (!c) { $('pv-err').textContent = 'Private servers need the online server. It is not reachable right now.'; return; }
  c.send({ t: 'create', mode: $('pv-mode').value, map: $('pv-map').value, bots: $('pv-bots').checked });
}
async function joinPrivate() {
  const code = $('pv-code').value.trim().toUpperCase(); $('pv-err').textContent = '';
  if (!/^[A-Z0-9]{4,6}$/.test(code)) { $('pv-err').textContent = 'Codes are 4 to 6 letters or numbers'; return; }
  const c = await ensureConn(true); show('private');
  if (!c) { $('pv-err').textContent = 'Private servers need the online server. It is not reachable right now.'; return; }
  c.send({ t: 'join', code });
}
function leaveGame() {
  if (sandboxOn) { sandboxOn = false; sbHeld = null; sbOrgan = null; sandbox.exit(); $('sandbox-hud').classList.add('hidden'); setSubtitle(null); document.body.classList.remove('cutscene'); $('sb-skip').classList.add('hidden'); local.view = local.prevView || local.view; }
  if (host) host.close(); host = null; mode = 'menu'; clearGame(); sfx.minigunMotor(0);
  fx.cleanUp(); for (const d of dropped) scene.remove(d.g); dropped.length = 0;   // corpses, blood and dropped guns stay in the match
  document.exitPointerLock?.(); enterMenu();
}
/** Buying: through the server when connected (signed wallet), else locally. */
async function buyItem(id) {
  if (conn?.ready) {
    return new Promise((res) => {
      const off1 = conn.on('bought', (m) => { if (m.item === id) { off1(); off2(); res(true); } });
      const off2 = conn.on('err', (m) => { if (m.for === 'buy' && m.item === id) { off1(); off2(); res(false); } });
      conn.send({ t: 'buy', item: id }); setTimeout(() => { off1(); off2(); res(false); }, 5000);
    });
  }
  return store.buy(id);
}

// ---------- events from host ----------
function vec(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
function handleEvent(e) {
  const me = host.myId;
  if (e.t === 'shot' && e.id !== me) {
    const a = avatars.get(e.id); if (!a) return;
    a.kick = 1;
    const from = new THREE.Vector3(); (a.av.gun?.userData.muzzle || a.av.root).getWorldPosition(from);
    const dir = vec(e.ends[0]).sub(from).normalize();
    fx.muzzle(from, dir, e.w === 'shotgun' || e.w === 'sniper' ? 1.3 : 1);
    fx.barrelSmoke(a.av.gun?.userData.muzzle, e.w === 'shotgun' || e.w === 'sniper' ? 1.2 : e.w === 'minigun' ? 0.12 : 0.3);
    for (const end of e.ends) { const p = vec(end); fx.tracer(from, p); if (!end[3]) fx.impact(p, dir.clone().negate()); }
    const d = camera.position.distanceTo(from);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    sfx.playShot(WEAPONS[e.w]?.sound, d, from.clone().sub(camera.position).normalize().dot(right));
  } else if (e.t === 'kill') {
    const victim = snap?.pl.find(p => p.id === e.v), killer = snap?.pl.find(p => p.id === e.k);
    const a = avatars.get(e.v);
    const dir = new THREE.Vector3(...(e.dir || [0, 0, 1]));
    if (e.v === me && !a) {                    // our own body: build one where we stood so everyone (incl. us) sees the fall
      const pl = snap?.pl.find(p => p.id === me);
      if (pl) { const m = ensureAvatar({ ...pl, w: local.weapon }); m.av.root.position.set(local.p.x, local.p.y, local.p.z); m.av.root.rotation.y = local.yaw + Math.PI; }
    }
    const body = avatars.get(e.v);
    if (body) {
      body.av.root.visible = true; body.av.root.traverse(o => { if (o.isMesh) o.visible = true; });
      const chest = new THREE.Vector3(); body.av.bones.torso.getWorldPosition(chest);
      if (fx.gore) { fx.splatter(chest, dir, e.hs ? 14 : 10, 1.2); fx.decals(chest, dir, e.hs ? 5 : 3); }
      if (body.tag) body.av.root.remove(body.tag);
      avatars.delete(e.v);                       // ragdoll owns the old model; a fresh one appears on respawn
      let zone = e.z || (e.hs ? 'top' : 'body');
      if (e.hs && goreHead && fx.gore && body.av.swapHead(goreHead)) zone = 'body';
      if (fx.gore && (zone === 'top' || zone === 'head')) fx.sound('pop', body.av.root.position.clone().setY(body.av.root.position.y + 2.3));
      if (!fx.gore) { fx.poof(body.av.root.position); scene.remove(body.av.root); }
      else fx.ragdoll(body.av, e.dir, null, { zone });
    }
    if (e.v === me) { local.alive = false; local.killer = killer?.n || 'someone'; local.deathAt = local.now; $('death').classList.remove('hidden'); $('death-by').textContent = `Eliminated by ${killer?.n || '???'}`; sfx.playHit(); }
    if (e.k === me) { sfx.playKill(); const h = $('hitmarker'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 120); }
    killFeed(killer?.n || '?', victim?.n || '?', e.w, e.k === me || e.v === me, !!e.hs);
    if (e.k === me && e.hs) toast('🎯 HEADSHOT!', 1200);
  } else if (e.t === 'wound' || e.t === 'sever') {
    const limb = LIMB_OF[e.z], a = avatars.get(e.v), dir = new THREE.Vector3(...(e.dir || [0, 0, 1]));
    if (a) {
      a.av.disabled[limb] = true;
      if (e.fall) {} else if (fx.gore) { if (e.t === 'sever') fx.damageSoldier(a.av, e.z, dir); else fx.woundMark(a.av, e.z, e.dir || [0, 0, 1]); }
      else fx.poof?.(a.av.root.position.clone().setY(a.av.root.position.y + 1.2));
    }
    if (e.v === me) {
      local.wounds[limb] = e.t === 'sever' ? 2 : 1; sfx.playHit(); flashPain(e.t === 'sever' ? 1 : 0.6);
      if (e.fall) toast(`${limb === 'legL' ? 'Left' : 'Right'} leg broken in the fall: limping`, 2400);
      const part = { armL: 'Left arm', armR: 'Right arm', legL: 'Left leg', legR: 'Right leg' }[limb];
      if (limb.startsWith('arm')) { dropExtraGun(); toast(`${part} ${e.t === 'sever' ? 'blown off' : 'hit'}: you can only carry one item now`, 2600); }
      else toast(`${part} ${e.t === 'sever' ? 'blown off' : 'hit'}: you're limping`, 2200);
      if (e.t === 'sever') toast('🩸 Bleeding out!', 2500);
    }
    if (e.k === me) { const h = $('hitmarker'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 90); }
  } else if (e.t === 'slice') {
    const a = avatars.get(e.v);
    if (a && fx.gore) fx.sliceMark(a.av, e.z, e.at, e.dir);
    sfx.playHit();
    if (e.v === me) flashPain(0.5);
    if (e.k === me) { const h = $('hitmarker'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 90); }
  } else if (e.t === 'swing') {
    const a = avatars.get(e.id); if (a) a.swingT = 0.35;
  } else if (e.t === 'boom') {
    const p = vec(e.at); fx.explosion(p); if (sandboxOn) sandbox.blast(p);
    const d = camera.position.distanceTo(p); sfx.playShot('shotgun', d * 0.5); sfx.playShot('sniper', d * 0.5);
    if (d < 14) local.shake = Math.max(local.shake || 0, 1 - d / 14);
    const m = nadeMeshes.get(e.id); if (m) { scene.remove(m); nadeMeshes.delete(e.id); }
  } else if (e.t === 'coins' && e.id === me) {
    if (!host.online) store.addCoins(e.n);      // online: the server's signed wallet update brings the coins
    refreshCoins(); coinPopup(e.n); sfx.playCoin();
  } else if (e.t === 'item' && e.id === me) {
    sfx.playCoin(); toast(e.kind === 'med' ? `Med kit picked up (${MOBILE ? 'tap the 🩹 slot' : 'press H'} to heal)` : 'Crutches: you can walk upright again', 2200);
  } else if (e.t === 'heal' && e.id === me) { sfx.playClick();
  } else if (e.t === 'healed' && e.id === me) { toast('Patched up: bleeding stopped', 1800); flashPain(0);
  } else if (e.t === 'pickup') {
    const m = coinMeshes.get(e.cid); if (m) { if (e.id) fx.coinSparkle(m.position); scene.remove(m); coinMeshes.delete(e.cid); }
  } else if (e.t === 'phase' && e.phase === 'round') {
    toast(`Map: ${MAPS[e.map].name} — go!`);
  }
}

// ---------- snapshot application ----------
function applySnap(s, isNet) {
  const now = performance.now();
  snap = s; lastSnapAt = now;
  if (s.phase === 'round' || s.phase === 'results') setWorld(s.map);
  const seen = new Set();
  for (const pl of s.pl) {
    seen.add(pl.id);
    if (pl.id === host.myId) {
      if (pl.w !== local.weapon && !store.owns(local.weapon)) local.weapon = 'pistol';
      if (pl.a && pl.s !== local.seq) {           // (re)spawn: server picked our spawn point
        local.seq = pl.s; local.alive = true; local.p = { x: pl.x, y: pl.y, z: pl.z }; local.v = { x: 0, y: 0, z: 0 }; local.push = { x: 0, z: 0 };
        local.yaw = pl.yw; local.pitch = 0; local.recoil = 0; $('death').classList.add('hidden');
        local.wounds = {}; resetLoadout();
      }
      if (!pl.a) local.alive = false;
      local.wounds = pl.wd ? { ...pl.wd } : {}; local.nades = pl.gn ?? 2; local.bleeding = !!pl.bl;
      local.med = pl.mk || 0; local.crutch = pl.cu || 0; local.crutchN = pl.a ? pl.cn || 0 : 0; local.crawl = !!(pl.a && pl.cw); local.healK = pl.a && pl.hl != null ? pl.hl : null;
      continue;
    }
    if (!pl.a) { const a = avatars.get(pl.id); if (a) dropAvatar(pl.id); continue; }
    const a = ensureAvatar(pl);
    a.buf.push({ t: now, x: pl.x, y: pl.y, z: pl.z, yw: pl.yw, pt: pl.pt });
    if (a.buf.length > 30) a.buf.shift();
    a.pr = pl.pr; a.net = isNet; a.bl = pl.bl;
  }
  for (const id of [...avatars.keys()]) if (!seen.has(id)) dropAvatar(id);
  // live grenades
  const nids = new Set();
  for (const [nid, x, y, z] of s.nd || []) {
    nids.add(nid); let m = nadeMeshes.get(nid);
    if (!m) { m = buildTool('grenade'); scene.add(m); nadeMeshes.set(nid, m); }
    m.userData.to = [x, y, z]; if (!m.userData.placed) { m.position.set(x, y, z); m.userData.placed = true; }
  }
  for (const [nid, m] of nadeMeshes) if (!nids.has(nid)) { scene.remove(m); nadeMeshes.delete(nid); }
  // coins
  const cids = new Set();
  for (const [cid, x, y, z] of s.coins || []) {
    cids.add(cid);
    if (!coinMeshes.has(cid)) { const m = buildCoin(1); m.position.set(x, y, z); m.userData.baseY = y; scene.add(m); coinMeshes.set(cid, m); }
  }
  for (const [cid, m] of coinMeshes) if (!cids.has(cid)) { scene.remove(m); coinMeshes.delete(cid); }
  // med kit + crutch pickups
  const iids = new Set();
  for (const [iid, kind, x, z] of s.it || []) {
    iids.add(iid);
    if (!itemMeshes.has(iid)) { const m = kind === 0 ? buildMedKit() : buildCrutchPickup(); const y = fx.floorY(x, 3.4, z); m.position.set(x, y, z); m.userData.baseY = y; m.userData.kind = kind; scene.add(m); itemMeshes.set(iid, m); }
  }
  for (const [iid, m] of itemMeshes) if (!iids.has(iid)) { scene.remove(m); itemMeshes.delete(iid); }
}
const itemMeshes = new Map();
let _medTex = null;
function buildMedKit() {
  if (!_medTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d61f1f'; g.fillRect(25, 10, 14, 44); g.fillRect(10, 25, 44, 14); _medTex = new THREE.CanvasTexture(c); }
  const grp = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: _medTex, roughness: 0.5 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.44), m); box.position.y = 0.3; box.castShadow = true; grp.add(box);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12, Math.PI), new THREE.MeshStandardMaterial({ color: '#333' })); handle.position.y = 0.48; grp.add(handle);
  const glow = new THREE.PointLight('#ff6060', 0.6, 3); glow.position.y = 0.8; grp.add(glow);
  grp.name = 'medkit'; return grp;
}
function buildCrutchPickup() {
  const grp = new THREE.Group(), alu = new THREE.MeshStandardMaterial({ color: '#c3cad0', metalness: 0.7, roughness: 0.35 }), rub = new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.9 });
  for (const s of [-1, 1]) {
    const c = new THREE.Group(); c.position.set(s * 0.18, 0.12, 0); c.rotation.set(0, s * 0.25, Math.PI / 2); grp.add(c);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), alu); c.add(shaft);
    const pad = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.2, 4, 8), rub); pad.position.y = 0.78; pad.rotation.x = Math.PI / 2; c.add(pad);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6), rub); grip.position.y = 0.3; grip.rotation.x = Math.PI / 2; c.add(grip);
  }
  grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const glow = new THREE.PointLight('#9fd0ff', 0.5, 3); glow.position.y = 0.7; grp.add(glow);
  grp.name = 'crutches'; return grp;
}

function sampleRemote(a, delay) {
  const T = performance.now() - delay, b = a.buf;
  if (!b.length) return null;
  if (delay <= 0 || b.length === 1) return b[b.length - 1];
  let i = b.length - 1; while (i > 0 && b[i - 1].t > T) i--;
  const p1 = b[i], p0 = b[i - 1] || p1;
  if (T >= p1.t) return p1;
  const k = p1.t === p0.t ? 1 : Math.max(0, Math.min(1, (T - p0.t) / (p1.t - p0.t)));
  let dy = p1.yw - p0.yw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  return { x: p0.x + (p1.x - p0.x) * k, y: p0.y + (p1.y - p0.y) * k, z: p0.z + (p1.z - p0.z) * k, yw: p0.yw + dy * k, pt: p0.pt + (p1.pt - p0.pt) * k };
}

// ---------- local player ----------
function ownedList() { return WEAPON_IDS.filter(id => store.owns(id)); }
// ---- hotbar (Roblox-style): hand items = up to 2 guns (two hands; one if an arm is hit), then knife, frag grenade, grab tool ----
const SLOT_ICON = { knife: '🔪', nade: '💣', grab: '✋', scalpel: '🩺', med: '🩹' };
function capacity() { return local.wounds.armL || local.wounds.armR ? 1 : 2; }
function hotbar() { return [...local.guns.map(id => ({ k: 'gun', id })), { k: 'knife' }, { k: 'nade' }, { k: 'grab' }, ...(local.med > 0 ? [{ k: 'med' }] : []), ...(sandboxOn && SURGERY_ON ? [{ k: 'scalpel' }] : [])]; }
function resetLoadout() {
  const eq = store.owns(store.get().equipped) ? store.get().equipped : 'pistol';
  local.guns = eq === 'pistol' ? ['rifle', 'pistol'] : [eq, eq === 'rifle' ? 'pistol' : 'rifle'];
  local.guns = local.guns.slice(0, capacity());
  selectSlot(0, true);
}
function otherGun() { return local.guns.find(g => g !== local.weapon) || ''; }
function carryWeight() { return local.guns.reduce((t, id) => t + (WEAPONS[id]?.weight || 0), 0); }
function renderGunsBar() {
  const bar = hotbar();
  $('guns-bar').innerHTML = bar.map((it, i) => {
    const on = i === local.slot, name = it.k === 'gun' ? WEAPONS[it.id].name : it.k === 'knife' ? 'Knife' : it.k === 'nade' ? `Frag ×${local.nades}` : it.k === 'scalpel' ? 'Scalpel' : it.k === 'med' ? `Med Kit ×${local.med}` : 'Grab';
    const dis = it.k === 'nade' && local.nades <= 0;
    return `<div class="slot ${on ? 'on' : ''} ${dis ? 'dis' : ''}" data-i="${i}"><b>${i + 1}</b><span class="ic">${it.k === 'gun' ? gunIcon(it.id) : SLOT_ICON[it.k]}</span><span class="nm">${esc(name)}</span></div>`;
  }).join('');
  local.barKey = barKey();
}
function barKey() { return local.slot + '|' + local.guns.join() + '|' + local.nades + '|' + local.med; }
function gunIcon(id) { return thumbs[id] ? `<img src="${thumbs[id]}" alt="">` : '🔫'; }
function selectSlot(i, quiet = false) {
  const bar = hotbar(), it = bar[i]; if (!it) return;
  if (it.k === 'nade' && local.nades <= 0) return;
  local.slot = i; local.held = it.k;
  if (it.k === 'gun') { if (it.id !== local.weapon) { local.weapon = it.id; local.spin = 0; local.lastShot = local.now - 0.2; } }
  if (!quiet) sfx.playClick();
  renderGunsBar();
}
/** Use a med kit (hotbar slot or H): the server times the heal; progress shows in the HUD. */
function useMed() {
  if (!local.alive || snap?.phase !== 'round') return false;
  if (local.healK != null) return false;
  if (!(local.med > 0)) { toast('No med kit: find one (red cross boxes)', 1400); return false; }
  const hurt = local.bleeding || Object.values(local.wounds).some(v => v === 1);
  if (!hurt) { toast(Object.values(local.wounds).length ? 'Severed limbs can\'t be healed' : 'You are not hurt', 1400); return false; }
  const okH = host.heal?.(); if (okH) { local.healK = 0; toast('Healing… hold still', 1200); }
  return okH;
}
function switchWeapon(id) { const i = local.guns.indexOf(id); if (i >= 0) selectSlot(i); }
$('guns-bar').addEventListener('pointerdown', (e) => { const el = e.target.closest('.slot'); if (!el || mode !== 'game') return; e.preventDefault(); e.stopPropagation(); selectSlot(Number(el.dataset.i)); });
// dropped guns lying in the world (from a wounded arm); the grab tool picks them up
const dropped = [];
function dropGun(id, at) {
  const g = buildGun(id); g.position.set(at.x, at.y + 1.4, at.z); g.rotation.set(0, Math.random() * 6, Math.PI / 2); scene.add(g);
  const v = new THREE.Vector3(Math.random() - 0.5, 2, Math.random() - 0.5), fy = fx.floorY(at.x, at.y + 1, at.z) + 0.06;
  const d = { id, g, v, fy }; dropped.push(d); return d;
}
function dropExtraGun() {
  while (local.guns.length > capacity()) {
    const keep = local.held === 'gun' ? local.weapon : local.guns[0], lose = local.guns.find(g => g !== keep) || local.guns[local.guns.length - 1];
    local.guns.splice(local.guns.indexOf(lose), 1); dropGun(lose, local.p);
    toast(`Dropped ${WEAPONS[lose].name}`, 1800);
  }
  if (local.held === 'gun' && !local.guns.includes(local.weapon)) local.weapon = local.guns[0];
  const i = hotbar().findIndex(it => it.k === local.held && (it.k !== 'gun' || it.id === local.weapon)); selectSlot(Math.max(0, i), true);
}
function grabAction() {
  if (sandboxOn) {                                   // sandbox: pick up / throw soldier dummies; pull organs on the surgery table
    const eyeV = new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z);
    if (sbOrgan) { sandbox.surgery.drop(sbOrgan, camForward().multiplyScalar(5).add(new THREE.Vector3(0, 2, 0))); sbOrgan = null; sfx.playClick(); return; }
    if (!sbHeld && SURGERY_ON) { sbOrgan = sandbox.surgery.grab(eyeV, camForward()); if (sbOrgan) { toast(`Pulled out the ${sbOrgan.userData.organ}: click again to drop it`, 1500); return; } }
    if (sbHeld) { const v = camForward().multiplyScalar(17).add(new THREE.Vector3(local.v.x * 0.6, 4, local.v.z * 0.6)); sandbox.throwIt(sbHeld, v); sbHeld = null; sfx.playClick(); return; }
    sbHeld = sandbox.grabNear(new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z), camForward());
    if (sbHeld) { sfx.playClick(); toast('Click again to throw · Q/1-5 to drop', 1400); return; }
  }
  const eye = new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z), f = camForward();
  let best = null, bd = 3.8;
  for (const d of dropped) { const to = d.g.position.clone().sub(eye), dist = to.length(); if (dist < bd && to.normalize().dot(f) > 0.55) { bd = dist; best = d; } }
  if (!best) { toast('Nothing to grab here', 900); return; }
  if (local.guns.includes(best.id)) { toast(`You already carry a ${WEAPONS[best.id].name}`, 1200); return; }
  if (local.guns.length >= capacity()) { const lose = local.guns.includes(local.weapon) ? local.weapon : local.guns[0]; local.guns.splice(local.guns.indexOf(lose), 1, best.id); dropGun(lose, local.p); }
  else local.guns.push(best.id);
  scene.remove(best.g); dropped.splice(dropped.indexOf(best), 1); sfx.playClick();
  local.weapon = best.id; selectSlot(local.guns.indexOf(best.id));
  toast(`Picked up ${WEAPONS[best.id].name}`, 1200);
}
function knifeAction() {
  if (local.now - local.lastMelee < 0.45) return; local.lastMelee = local.now;
  const eye = [local.p.x, local.p.y + local.eyeH, local.p.z]; host.melee?.(eye, camForward().toArray());
  if (sandboxOn) sandbox.melee(new THREE.Vector3(...eye), camForward());
  vm.slash(); const me = avatars.get(host.myId); if (me) me.swingT = 0.35; sfx.playShot('pistol', 40);
}
function throwNade() {
  if (local.nades <= 0 || local.now - local.lastNade < 1) return; local.lastNade = local.now;
  const f = camForward(), o = new THREE.Vector3(local.p.x, local.p.y + local.eyeH - 0.1, local.p.z).addScaledVector(f, 0.6);
  const v = f.clone().multiplyScalar(15).add(new THREE.Vector3(local.v.x * 0.5, 4.5, local.v.z * 0.5));
  host.grenade?.(o.toArray(), v.toArray()); vm.toss(); local.nades--; sfx.playClick();
  if (local.held === 'nade' && local.nades <= 0) setTimeout(() => selectSlot(0, true), 400);
  renderGunsBar();
}
function flashPain(k) { const p = $('pain'); if (!p) return; p.style.transition = 'none'; p.style.opacity = String(0.35 + k * 0.5); requestAnimationFrame(() => { p.style.transition = 'opacity 1.2s'; p.style.opacity = local.bleeding ? '0.25' : '0'; }); }
/** gait: speed in units/s -> Soldier.pose speed (<=1 walk, >1 run up to 1.6) */
const WALK = PLAYER.speed * 0.78, RUN_MAX = PLAYER.speed * 1.32;
function gait(sp) { return sp <= WALK ? sp / WALK : 1 + 0.6 * Math.min(1, (sp - WALK) / (RUN_MAX - WALK)); }

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
function camForward() { return new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); }

function aimPoint(range) {
  const o = camera.position.toArray(), d = camForward().toArray();
  let best = rayWorld(MAPS[worldId], o, d, range);
  for (const [id, a] of avatars) {
    if (id === host.myId) continue;
    const t = rayAABB(o, d, playerBox(a.av.root.position), best); if (t < best) best = t;
  }
  return [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
}

function tryShoot(dt) {
  const w = WEAPONS[local.weapon];
  const tapped = input.takeFirePressed();
  const wants = AUTO_WEAPONS.has(w.id) ? (input.firing || tapped) : tapped;   // a quick click still fires one round on auto guns
  if (w.spinUp) { local.spin = input.firing ? Math.min(w.spinUp, local.spin + dt) : Math.max(0, local.spin - dt * 0.8); sfx.minigunMotor(local.spin / w.spinUp); }
  else if (local.spin) { local.spin = 0; sfx.minigunMotor(0); }
  if (!wants || !local.alive || snap?.phase !== 'round') return;
  if (local.now - local.lastShot < w.rate) return;
  if (w.spinUp && local.spin < w.spinUp) return;
  local.lastShot = local.now;
  const eye = [local.p.x, local.p.y + local.eyeH, local.p.z];
  const target = aimPoint(w.range * 1.5);
  let d = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]; const L = Math.hypot(...d) || 1; d = d.map(x => x / L);
  const oneHand = local.wounds.armL || local.wounds.armR;
  const spread = (w.zoom ? (local.zoomed ? w.spread : w.hipSpread) : w.spread) * (oneHand ? 1.8 : 1);
  const ds = []; for (let i = 0; i < w.pellets; i++) ds.push(spreadDir(d, spread));
  // lag compensation: tell the server what time we were SEEING (remote avatars are drawn ~110 ms in the past)
  const vt = snap ? snap.tm + (performance.now() - lastSnapAt) - (host.online ? 110 : 0) : null;
  host.shoot(eye, ds, w.id, vt);
  // local feel: muzzle flash, tracers, impacts, recoil (camera kick + arm/gun kick), sound
  const me = avatars.get(host.myId);
  const fp = local.view === 'fp' && !local.zoomed, muzzleObj = fp ? vm.muzzle : me?.av.gun?.userData.muzzle;
  const from = new THREE.Vector3(); if (muzzleObj && !local.zoomed) { (fp ? camera : muzzleObj).updateMatrixWorld(true); muzzleObj.getWorldPosition(from); } else from.set(eye[0], eye[1] - 0.25, eye[2]).addScaledVector(camForward(), 0.6);
  fx.barrelSmoke(muzzleObj, w.id === 'shotgun' || w.id === 'sniper' ? 1.2 : w.id === 'minigun' ? 0.12 : w.id === 'pistol' ? 0.45 : 0.3);
  fx.muzzle(from, vec(d), w.id === 'shotgun' || w.id === 'sniper' ? 1.4 : w.id === 'minigun' ? 0.8 : 1);
  for (const dd of ds) {
    let t = rayWorld(MAPS[worldId], eye, dd, w.range), hitPlayer = false;
    for (const [id, a] of avatars) { if (id === host.myId || a.ally) continue; const tt = rayAABB(eye, dd, playerBox(a.av.root.position), t); if (tt < t) { t = tt; hitPlayer = true; } }
    if (sandboxOn) { const tt = sandbox.shoot(eye, dd, w.id, t); if (tt < t) { t = tt; hitPlayer = true; const h = $('hitmarker'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 90); } }
    const end = new THREE.Vector3(eye[0] + dd[0] * t, eye[1] + dd[1] * t, eye[2] + dd[2] * t);
    fx.tracer(from, end); if (!hitPlayer && t < w.range) fx.impact(end, vec(dd).negate());
  }
  const rk = oneHand ? 1.5 : 1; local.pitch += w.recoil * rk; local.recoil += w.recoil * 0.6 * rk; local.yaw += (Math.random() - 0.5) * w.recoil * 0.6; local.kick = Math.min(1.2, local.kick + w.kick * 2);
  if (w.pushBack) { local.push.x += Math.sin(local.yaw) * w.pushBack; local.push.z += Math.cos(local.yaw) * w.pushBack; }
  sfx.playShot(w.sound);
  if (me) me.kick = Math.min(1.2, (me.kick || 0) + w.kick * 2);
}

function updateLocal(dt) {
  const s = store.get().settings, w = WEAPONS[local.weapon];
  // look
  const look = input.takeLook(); local.lastLook = look;
  const zoomMul = local.zoomed ? 1 / w.zoom : 1;
  const sens = (MOBILE ? 0.0018 * s.touchSens : 0.0022 * s.sens) * zoomMul;
  local.yaw -= look.dx * sens; local.pitch += (s.invertY ? 1 : -1) * look.dy * sens;
  // recoil recovery: ~60% of each kick settles back smoothly
  if (local.recoil > 0) { const r = Math.min(local.recoil, dt * (local.recoil * 10 + 0.05)); local.pitch -= r; local.recoil -= r; }
  local.pitch = Math.max(-1.35, Math.min(1.35, local.pitch));
  local.kick = Math.max(0, local.kick - dt * 7);
  // hotbar switching (1-n keys, wheel / Q cycles, taps on the bar)
  if (input.switchTo != null) { selectSlot(input.switchTo); input.switchTo = null; }
  if (input.cycle) { const n = hotbar().length; let i = local.slot; for (let k = 0; k < n; k++) { i = (i + (input.cycle > 0 ? 1 : n - 1)) % n; if (hotbar()[i].k !== 'nade' || local.nades > 0) break; } selectSlot(i); input.cycle = 0; }
  if (input.viewToggle) { input.viewToggle = false; local.view = local.view === 'fp' ? 'tp' : 'fp'; toast(local.view === 'fp' ? 'First person' : 'Third person', 900); }
  if (barKey() !== local.barKey) renderGunsBar();
  local.zoomed = !!(local.held === 'gun' && w.zoom && input.zoom && local.alive && snap?.phase === 'round');
  if (!local.alive || snap?.phase !== 'round') { sfx.minigunMotor(0); local.spin = 0; input.nade = false; return; }
  if (input.nade) { input.nade = false; throwNade(); }
  // movement: walk, or sprint (Shift / RUN). Run speed and gait depend on how many / how heavy the carried guns are; leg wounds limp.
  const m = input.readMove();
  local.crouch = !local.crawl && (input.crouching && local.grounded || (local.crouch && input.crouching));
  local.crawlK += ((local.crawl ? 1 : 0) - local.crawlK) * Math.min(1, dt * 6);
  local.crouchK += ((local.crouch ? 1 : 0) - local.crouchK) * Math.min(1, dt * 12);
  local.eyeH = PLAYER.eye + (PLAYER.crouchEye - PLAYER.eye) * local.crouchK; local.eyeH += (PLAYER.crawlEye - local.eyeH) * local.crawlK;
  const healing = local.healK != null, busyHands = healing || local.crutchN === 2;
  local.sprint = !local.crouch && !local.crawl && !local.crutchN && !healing && input.sprinting && m.y > 0.3 && !local.zoomed && !(local.held === 'gun' && input.firing);
  const legs = (local.crawl ? 0.28 : local.crutchN === 1 ? (local.wounds.legL === 2 || local.wounds.legR === 2 ? 0.5 : 0.62) : local.crutchN === 2 ? 0.42 : (local.wounds.legL ? 0.6 : 1) * (local.wounds.legR ? 0.6 : 1)) * (healing ? 0.35 : 1) * (local.candyUntil > performance.now() ? 1.5 : 1);
  const heavy = Math.max(0.6, 1 - 0.22 * carryWeight());
  const base = local.sprint ? Math.max(WALK * 1.08, RUN_MAX * heavy) : WALK * (1 - 0.08 * Math.max(0, carryWeight() - 1));
  const sp = base * (local.held === 'gun' ? (w.moveMul || 1) : 1) * (local.zoomed ? 0.6 : 1) * legs * (local.crouch ? 0.45 : 1);
  const fx_ = -Math.sin(local.yaw), fz = -Math.cos(local.yaw), rx = Math.cos(local.yaw), rz = -Math.sin(local.yaw);
  local.v.x = (fx_ * m.y + rx * m.x) * sp + local.push.x; local.v.z = (fz * m.y + rz * m.x) * sp + local.push.z;
  local.push.x *= Math.max(0, 1 - dt * 6); local.push.z *= Math.max(0, 1 - dt * 6);
  if (input.wantsJump() && local.grounded && !local.crawl && !local.crutchN) local.v.y = PLAYER.jump;
  local.grounded = moveBody(MAPS[worldId], local.p, local.v, dt);
  // fall damage: track the highest point while airborne, report the drop on landing (server decides the injury)
  if (!local.grounded) local.airTop = Math.max(local.airTop ?? local.p.y, local.p.y);
  else if (local.airTop != null) { const h = local.airTop - local.p.y; local.airTop = null; if (h > 4.5) { host.fall?.(h); sfx.playHit(); flashPain(Math.min(1, h / 9)); } }
  local.moving = Math.hypot(m.x, m.y); local.speedNow = local.moving * sp;
  host.sendState({ p: [local.p.x, local.p.y, local.p.z], yaw: local.yaw, pitch: local.pitch, w: local.weapon, seq: local.seq, h: local.held, sec: otherGun(), cr: local.crouch ? 1 : 0 });
  if (local.held === 'med') { if (input.takeFirePressed()) useMed(); if (local.med <= 0 && !healing) selectSlot(0, true); }
  else if (busyHands) { input.takeFirePressed(); if (local.spin) { local.spin = 0; sfx.minigunMotor(0); } }
  else if (local.held === 'gun') { if (!local.sprint) tryShoot(dt); else { input.takeFirePressed(); if (local.spin) { local.spin = 0; sfx.minigunMotor(0); } } }
  else {
    if (local.spin) { local.spin = 0; sfx.minigunMotor(0); }
    if (input.takeFirePressed() || (local.held === 'knife' && input.firing)) { if (local.held === 'knife') knifeAction(); else if (local.held === 'nade') throwNade(); else if (local.held === 'grab') grabAction(); }
  }
}

function updateCamera(dt) {
  const w = WEAPONS[local.weapon];
  const targetFov = local.zoomed ? 70 / w.zoom : 70;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 18); camera.updateProjectionMatrix();
  _e.set(local.pitch + local.kick * 0.015, local.yaw, 0); camera.quaternion.setFromEuler(_e);
  const eye = new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z);
  if (!local.alive) {
    // spectate where we fell
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion).multiplyScalar(6);
    camera.position.copy(eye).add(back).add(new THREE.Vector3(0, 1.5, 0)); camera.lookAt(eye.x, eye.y - 1.5, eye.z); return;
  }
  local.shake = Math.max(0, (local.shake || 0) - dt * 1.5);
  if (local.shake) { camera.rotation.x += (Math.random() - 0.5) * local.shake * 0.05; camera.rotation.y += (Math.random() - 0.5) * local.shake * 0.05; }
  if (local.zoomed) { camera.position.copy(eye).addScaledVector(camForward(), 0.3); return; }
  if (local.view === 'fp') {                 // first person: eye height with a gentle walk/run head bob
    local.bobT = (local.bobT || 0) + dt * (local.speedNow || 0) * 1.25;
    const bob = Math.min(1, (local.speedNow || 0) / WALK);
    camera.position.copy(eye).add(new THREE.Vector3(Math.cos(local.bobT) * 0.035 * bob, Math.abs(Math.sin(local.bobT)) * 0.06 * bob - 0.03 * bob, 0).applyQuaternion(camera.quaternion));
    camera.position.addScaledVector(camForward().setY(0).normalize(), 0.12);
    return;
  }
  const off = new THREE.Vector3(1.45, 0.6, 4.6).applyQuaternion(camera.quaternion);
  const dist = off.length(), dir = off.clone().normalize();
  const t = rayWorld(MAPS[worldId], eye.toArray(), dir.toArray(), dist + 0.3);
  camera.position.copy(eye).addScaledVector(dir, Math.max(0.4, Math.min(dist, t - 0.3)));
}

function updateAvatars(dt) {
  const delay = host.online ? 110 : 0;
  // me
  const meSnap = snap?.pl.find(p => p.id === host.myId);
  if (meSnap && local.alive) {
    const a = ensureAvatar({ ...meSnap, w: local.weapon, h: local.held === 'gun' ? undefined : local.held === 'scalpel' ? 'knife' : local.held === 'med' ? 'grab' : local.held, sc: otherGun(), gn: local.nades, wd: local.wounds, cn: local.crutchN, cw: local.crawl ? 1 : 0 });
    a.av.root.position.set(local.p.x, local.p.y, local.p.z); a.av.root.rotation.y = local.yaw + Math.PI;
    a.av.root.visible = !local.zoomed && local.view !== 'fp';
    a.av.pose(dt, { speed: gait(local.speedNow || 0), pitch: local.pitch, air: !local.grounded, kick: local.kick, crouch: local.crouchK });
    knifeSwing(a, dt);
    if (a.av.gun?.userData.spinner) a.av.gun.userData.spinner.rotation.z += dt * 40 * (local.spin / (WEAPONS[local.weapon].spinUp || 1));
    blink(a, meSnap.pr);
  }
  for (const [id, a] of avatars) {
    if (id === host.myId) continue;
    const s = sampleRemote(a, delay); if (!s) continue;
    const r = a.av.root, prev = r.position.clone();
    r.position.set(s.x, s.y, s.z); r.rotation.y = s.yw + Math.PI;
    const sp = Math.hypot(r.position.x - prev.x, r.position.z - prev.z) / Math.max(dt, 1e-3);
    a.speed += (gait(Math.min(RUN_MAX, sp)) - a.speed) * Math.min(1, dt * 8);
    a.kick = Math.max(0, (a.kick || 0) - dt * 7);
    a.crK = (a.crK || 0) + ((s.cr ? 1 : 0) - (a.crK || 0)) * Math.min(1, dt * 10);
    a.av.pose(dt, { speed: a.speed, pitch: s.pt, air: s.y > 0.05 && Math.abs(r.position.y - prev.y) > 0.001, kick: a.kick, crouch: a.crK });
    knifeSwing(a, dt);
    if (a.bl && fx.gore) { a.dripT = (a.dripT || 0) - dt; if (a.dripT <= 0) { a.dripT = 0.28; fx.drip(r.position.x + (Math.random() - 0.5) * 0.4, fx.floorY(r.position.x, r.position.y + 1, r.position.z), r.position.z + (Math.random() - 0.5) * 0.4, 0.06 + Math.random() * 0.12); } }
    if (a.av.gun?.userData.spinner) a.av.gun.userData.spinner.rotation.z += dt * 30;
    blink(a, a.pr);
  }
  for (const a of avatars.values()) a.av.updateCharm?.(dt);
  // grenades in flight (smoothed toward the latest snapshot), dropped guns settling
  for (const m of nadeMeshes.values()) { const t = m.userData.to; if (t) { m.position.x += (t[0] - m.position.x) * Math.min(1, dt * 18); m.position.y += (t[1] - m.position.y) * Math.min(1, dt * 18); m.position.z += (t[2] - m.position.z) * Math.min(1, dt * 18); m.rotation.x += dt * 8; } }
  for (const d of dropped) { if (d.v) { d.v.y -= 20 * dt; d.g.position.addScaledVector(d.v, dt); if (d.g.position.y <= d.fy) { d.g.position.y = d.fy; d.v = null; } } }
  // my own blood trail while bleeding / wounded
  if (local.alive && local.bleeding && fx.gore) { local.dripT = (local.dripT || 0) - dt; if (local.dripT <= 0) { local.dripT = 0.3; fx.drip(local.p.x + (Math.random() - 0.5) * 0.4, fx.floorY(local.p.x, local.p.y + 1, local.p.z), local.p.z + (Math.random() - 0.5) * 0.4, 0.06 + Math.random() * 0.12); } }
  // first-person hands + item
  const inRound = mode === 'game' && snap?.phase === 'round';
  vm.setItem(local.held === 'scalpel' ? 'knife' : local.held === 'med' ? 'grab' : local.held, local.weapon);
  vm.update(dt, { kick: local.kick, moving: Math.min(1, (local.speedNow || 0) / WALK), sprint: local.sprint ? 1 : 0, look: local.lastLook || { dx: 0, dy: 0 }, disabled: { armL: !!local.wounds.armL, armR: !!local.wounds.armR },
    visible: inRound && local.alive && local.view === 'fp' && !local.zoomed && local.healK == null && local.crutchN !== 2 });
  if (vm.item?.userData.spinner) vm.item.userData.spinner.rotation.z += dt * 40 * (local.spin / (WEAPONS[local.weapon].spinUp || 1));
}
function knifeSwing(a, dt) {
  if (!a.swingT) return; a.swingT = Math.max(0, a.swingT - dt);
  const k = Math.sin((1 - a.swingT / 0.35) * Math.PI); a.av.bones.armR.rotateX(-1.5 * k); a.av.bones.armR.rotateZ(0.6 * k);
}
function blink(a, on) { a.av.root.traverse(o => { if (o.isMesh) o.visible = !on || Math.floor(performance.now() / 120) % 2 === 0; }); }

// ---------- HUD ----------
let hudT = 0;
function updateHud(dt) {
  hudT -= dt; if (hudT > 0 || !snap) return; hudT = 0.1;
  const s = snap, me = s.pl.find(p => p.id === host.myId);
  if (s.phase === 'vote') { show('vote'); renderVote(s, host.myId, (m) => host.vote(m)); }
  else if (s.phase === 'results') { show('results'); renderResults(s, host.myId); }
  else if (!$('pause').classList.contains('hidden')) { /* keep pause */ }
  else show(null);
  const inRound = s.phase === 'round';
  for (const id of ['hud-timer', 'hud-map', 'hud-kills', 'mini-board', 'guns-bar', 'crosshair', 'hud-limbs']) $(id).style.visibility = inRound ? '' : 'hidden';
  for (const id of ['hud-timer', 'hud-kills', 'mini-board']) if (sandboxOn) $(id).style.visibility = 'hidden';
  const W = local.wounds, lab = (l, n) => W[l] ? `<span class="${W[l] === 2 ? 'gone' : 'hurt'}">${n} ${W[l] === 2 ? 'LOST' : 'HIT'}</span>` : '';
  $('hud-limbs').innerHTML = local.alive ? [lab('armL', 'L arm'), lab('armR', 'R arm'), lab('legL', 'L leg'), lab('legR', 'R leg'), local.bleeding ? '<span class="gone">🩸 BLEEDING OUT</span>' : '', local.med ? `<span class="med">🩹 ×${local.med}</span>` : '', local.crawl ? '<span class="hurt">CRAWLING</span>' : local.crutchN ? '<span class="run">CRUTCHES</span>' : '', local.sprint ? '<span class="run">RUNNING</span>' : ''].join('') : '';
  const hb = $('heal-bar'); hb.classList.toggle('hidden', !(local.alive && local.healK != null)); if (local.healK != null) hb.firstElementChild.style.width = Math.round(local.healK * 100) + '%';
  $('hud-timer').textContent = fmtTime(s.left);
  $('hud-map').textContent = MAPS[s.map]?.name || '';
  $('hud-kills').textContent = `${me?.k || 0} kills`;
  $('hud-team').classList.toggle('hidden', !s.ts);
  if (s.ts) { $('ts0').textContent = s.ts[0]; $('ts1').textContent = s.ts[1]; $('hud-team').dataset.mine = me?.tm ?? ''; }
  const ranked = s.pl.slice().sort((a, b) => b.k - a.k || a.d - b.d);
  $('mini-board').innerHTML = ranked.slice(0, 5).map((p, i) => `<div class="${p.id === host.myId ? 'me' : ''}"><span>${i + 1}. ${s.ts ? `<i class="tdot t${p.tm}"></i>` : ''}${esc(p.n)}</span><span>${p.k}</span></div>`).join('');
  const sb = $('scoreboard'); sb.classList.toggle('hidden', !input.scoreboard);
  if (input.scoreboard) sb.innerHTML = `<div class="srow"><span>Player</span><span>Kills</span><span>Falls</span></div>` + ranked.map(p => `<div class="srow ${p.id === host.myId ? 'me' : ''}"><span>${esc(p.n)}${p.b ? '' : ' ★'}</span><span>${p.k}</span><span>${p.d}</span></div>`).join('');
  $('crosshair').classList.toggle('hidden', !inRound || local.zoomed || !local.alive);
  $('scope').classList.toggle('hidden', !local.zoomed);
  $('death').classList.toggle('hidden', !inRound || local.alive);
  if (!local.alive && inRound) $('death-timer').textContent = 'Respawning soon…';
  $('lock-hint').classList.toggle('hidden', MOBILE || CAPTURE || input.locked || !inRound || !$('pause').classList.contains('hidden'));
  const w = WEAPONS[local.weapon]; $('crosshair').style.setProperty('--gap', `${Math.round((w.zoom ? w.hipSpread : w.spread) * 140)}px`);
  input.showTouch(MOBILE && inRound && $('pause').classList.contains('hidden'), { sniper: !!w.zoom });
  if (MOBILE && !w.zoom) input.zoom = false;
}

// ---------- main loop ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0;
// ?capture: frames are stepped by the demo recorder (__game.step) at a fixed dt, for smooth videos on slow machines
const CAPTURE = params.has('capture'); let capDt = 1 / 30;
function frame() {
  if (mode !== 'menu' && camera.view?.enabled) camera.clearViewOffset();
  const now = performance.now(), dt = CAPTURE ? capDt : Math.min(0.05, (now - last) / 1000); last = now;
  local.now += dt;
  if (mode !== 'game') vm.group.visible = false;
  if (mode === 'menu') menuFrame(dt);
  world?.update?.(dt, camera.position);
  // rain ambience on the trench map: open sky = full hiss, anything overhead (bunker/roof) = muffled
  if (world?.rain && mode === 'game') { const c = camera.position, cov = rayWorld(MAPS[worldId], [c.x, c.y, c.z], [0, 1, 0], 12) < 12; sfx.setRain(1, cov); window.__rain = { covered: cov, ...(sfx.rainState() || {}) }; }
  else sfx.setRain(0);
  if (mode === 'menu') {}
  else if (host) {
    const { snaps, events } = host.update(dt);
    for (const e of events) handleEvent(e);    // events first: a kill must ragdoll the body before the snapshot drops it
    for (const s of snaps) applySnap(s, host.online);
    if (snap && snap.phase !== 'round') { menuT += dt; const a = menuT * 0.12, R = (MAPS[worldId]?.size || 60) * 0.45; camera.fov = 60; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * R, 22, Math.cos(a) * R); camera.lookAt(0, 0, 0); updateAvatars(dt); }
    else if (worldId && snap) {
      updateLocal(dt); updateAvatars(dt); updateCamera(dt); if (sandboxOn) sandboxFrame(dt);
      for (const m of itemMeshes.values()) { m.rotation.y += dt * 1.2; m.position.y = m.userData.baseY + 0.08 + Math.sin(now / 400 + m.position.x) * 0.06; }
      for (const m of coinMeshes.values()) { m.rotation.y += dt * 2.5; m.position.y = m.userData.baseY + Math.sin(now / 300 + m.position.x) * 0.12; }
    }
    updateHud(dt);
  }
  fx.update(dt);
  sfx.setListener(camera.position, camForward(), new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion));
  if (NO_VM) vm.group.visible = false;   // ?novm: clean camera for demo recordings
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { $('fps').textContent = Math.round(fpsN / fpsAcc) + ' fps'; fpsAcc = 0; fpsN = 0; }
  if (!CAPTURE) requestAnimationFrame(frame);
}

// ---------- wiring ----------
$('btn-play').onclick = () => { sfx.unlockAudio(); sfx.playClick(); startGame('war'); };
$('btn-bunker').onclick = () => { sfx.unlockAudio(); sfx.playClick(); startGame('bunker'); };   // Soldiers vs Evil on the Snow Bunker   // PLAY = Soldiers vs Evil on The Trenches
document.querySelectorAll('#mm-bar .mm').forEach(b => b.onclick = () => { sfx.unlockAudio(); sfx.playClick(); startGame(b.dataset.mode); });
$('btn-search-cancel').onclick = () => { sfx.playClick(); searching = null; conn?.send({ t: 'cancel' }); enterMenu(); };
$('btn-conn-offline').onclick = () => { sfx.playClick(); offlineGame('war'); };
$('btn-private').onclick = () => { sfx.unlockAudio(); sfx.playClick(); $('pv-err').textContent = serverUrl() ? '' : 'Private servers need the online server (offline mode right now).'; show('private'); };
$('btn-pv-create').onclick = () => { sfx.playClick(); createPrivate(); };
$('btn-pv-join').onclick = () => { sfx.playClick(); joinPrivate(); };
$('pv-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinPrivate(); });
for (const id of MAP_IDS) { const o = document.createElement('option'); o.value = id; o.textContent = MAPS[id].name; $('pv-map').append(o); }
$('btn-avatar').onclick = () => { sfx.unlockAudio(); sfx.playClick(); renderEditor(thumbs); refreshCoins(); show('editor'); };
$('btn-name-save').onclick = () => {
  const n = $('set-name').value.trim(), err = checkName(n);
  if (err) { $('name-err').textContent = err; return; }
  $('name-err').textContent = '';
  if (conn?.ready) { conn.send({ t: 'rename', name: n }); host?.rename && !host.online && host.rename(n); }
  else { store.setSetting('name', n); host?.rename?.(n); toast(`You are now ${n}`); }
};
$('btn-warn-ok').onclick = () => { sfx.unlockAudio(); sfx.playClick(); store.set('warned', true); store.setSetting('gore', store.get().settings.gore !== false); $('set-gore').checked = fx.gore = store.get().settings.gore !== false; enterMenu(); };
// ---------- SANDBOX: a walkable machine map (normal game loop, LocalHost 'sandbox' mode, no bots) ----------
let voiceBuf = null;
const VOICE_URL = import.meta.env.BASE_URL + 'sounds/tentacle-voice.mp3';   // Colin's voice line (tentacle machine)
let voice2Buf = null;
const VOICE2_URL = import.meta.env.BASE_URL + 'sounds/stab-voice.mp3';      // Colin's voice line 2 (stab rig)
function setSubtitle(text) { const el = $('subtitle'); if (!el) return; el.textContent = text || ''; el.classList.toggle('hidden', !text); }
const sandbox = new Sandbox(scene, fx, {
  onSubtitle: setSubtitle,
  playVoice: (pos) => (voiceBuf ? sfx.playBufferAt(voiceBuf, pos, { gain: 1.4, refDistance: 6 }) : null),
  playVoice2: (pos) => { window.__voice2 = (window.__voice2 || 0) + 1; return voice2Buf ? sfx.playBufferAt(voice2Buf, pos, { gain: 1.4, refDistance: 6 }) : null; },
  sound: (kind, pos) => { if (kind === 'clamp' || kind === 'strain' || kind === 'saw' || kind === 'press') sfx.playMachine(kind); else if (kind === 'grind' && !fx.gore) sfx.playMachine('grind'); else fx.sound(kind, pos); },
});
let sandboxOn = false, sbHeld = null;
const SURGERY_ON = !params.has('nosurgery');
const NO_VM = params.has('novm');   // surgery table (kill switch: ?nosurgery)
function enterSandbox() {
  sfx.unlockAudio(); sfx.preloadGore(); sfx.loadSound(VOICE_URL).then(b => { voiceBuf = b; }); sfx.loadSound(VOICE2_URL).then(b => { voice2Buf = b; });
  const h = new LocalHost({ mode: 'sandbox' }, helloNow());
  beginGame(h); sandboxOn = true; local.prevView = local.view; local.view = params.get('view') === 'fp' ? 'fp' : 'tp';   // third person by default
  $('sandbox-hud').classList.remove('hidden'); sandbox.enter(new THREE.Vector3(SB.spawn[0], 0, SB.spawn[1] - 5));
}
function exitSandbox() { leaveGame(); }
let sbOrgan = null;
function sandboxFrame(dt) {
  if (sbHeld) {
    if (local.held !== 'grab' || !local.alive) { sandbox.drop(sbHeld); sbHeld = null; }
    else sandbox.carry(sbHeld, new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z), camForward(), local.yaw, dt);
  }
  if (sbOrgan) { if (local.held !== 'grab') { sandbox.surgery.drop(sbOrgan, new THREE.Vector3()); sbOrgan = null; } else sandbox.surgery.carry(sbOrgan, new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z), camForward()); }
  sandbox.update(dt);
  // Monster Cage cutscene: the camera is taken over (skip: button / Enter / Space / Esc)
  const mg = sandbox.mega, cs = sandbox.devices.cutscene || mg.cutscene;
  if (cs) { const p = mg.cutscene ? mg.camPose(dt) : sandbox.devices.camPose(); camera.position.copy(p.pos); camera.lookAt(p.look); }
  // simulation chamber: dreamy haze, then a glitch; brain candy: pink tint while the sugar rush lasts
  const candy = local.candyUntil > performance.now();
  const filt = mg.glitch > 0 ? `hue-rotate(${Math.floor(Math.random() * 360)}deg) saturate(${2 + Math.random() * 3}) contrast(${1.2 + Math.random()}) blur(${Math.random() < 0.5 ? 0 : 2}px)` : mg.dream ? 'blur(1.6px) saturate(1.5) sepia(0.35) brightness(1.18)' : candy ? 'hue-rotate(-25deg) saturate(1.6) brightness(1.08)' : '';
  if (canvas.style.filter !== filt) canvas.style.filter = filt;
  canvas.style.transform = mg.glitch > 0 && Math.random() < 0.5 * mg.glitch ? `translate(${(Math.random() - 0.5) * 30}px, ${(Math.random() - 0.5) * 8}px)` : '';
  if (!cs && local.alive && mg.eatNear(local.p)) { sfx.playEat(); local.candyUntil = performance.now() + 10000; host.snack?.(); toast('🍬 BRAIN CANDY! Wounds mended + sugar rush: +50% speed for 10 s', 2600); }
  if (!!cs !== document.body.classList.contains('cutscene')) { document.body.classList.toggle('cutscene', !!cs); $('sb-skip').classList.toggle('hidden', !cs); }
  if (SURGERY_ON) sandbox.surgery.update(dt, { firing: input.firing && local.held === 'scalpel', scalpel: local.held === 'scalpel', eye: new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z), fwd: camForward() });
}
$('btn-sandbox').onclick = () => { sfx.playClick(); enterSandbox(); };
const sbSpawn = (moving) => { if (sandbox.dummies.length >= 10) { toast('Max 10 dummies, use Clean Up or the machines', 1500); return; } const f = camForward().setY(0).normalize(); sandbox.spawn(moving, new THREE.Vector3(local.p.x + f.x * 4, 0, local.p.z + f.z * 4)); };
$('sb-spawn').onclick = () => { sfx.playClick(); sbSpawn(false); };
$('sb-spawn-move').onclick = () => { sfx.playClick(); sbSpawn(true); };
$('sb-shred').onclick = () => { sfx.playClick(); if (!sandbox.shred()) toast('Shredder is busy', 900); };
$('sb-crush').onclick = () => { sfx.playClick(); if (!sandbox.crush()) toast('Crusher is busy', 900); };
$('sb-surg').onclick = () => { sfx.playClick(); if (!sandbox.surg()) toast('Surgery table is taken: Clean Up first', 1200); else { toast('Strapped down. Select the Scalpel (slot 6) and drag across his torso', 2600); } };
sandbox.surgery.onToast = (m) => toast(m, 1800);
sandbox.surgery.enabled = SURGERY_ON; if (!SURGERY_ON) $('sb-surg').classList.add('hidden');
$('sb-tent').onclick = () => { sfx.playClick(); if (!sandbox.tentacle()) toast('Tentacle machine is busy', 900); };
$('sb-stab').onclick = () => { sfx.playClick(); if (!sandbox.stab()) toast('Stab rig is busy', 900); };
$('sb-saw').onclick = () => { sfx.playClick(); if (!sandbox.saw()) toast('Blade saw is busy', 900); };
$('sb-cage').onclick = () => { sfx.playClick(); if (!sandbox.cage()) toast('The monsters are busy', 900); };
$('sb-skip').onclick = () => { sfx.playClick(); if (sandbox.mega.cutscene) sandbox.mega.skip(); else sandbox.devices.skip(); };
$('sb-mega').onclick = () => { sfx.playClick(); if (!sandbox.megaRun()) toast('The Mega Machine is busy', 900); };
$('sb-clean').onclick = () => { sfx.playClick(); sbHeld = null; sbOrgan = null; sandbox.cleanUp(); setSubtitle(null); toast('All clean!', 1200); };
$('sb-exit').onclick = () => { sfx.playClick(); exitSandbox(); };
addEventListener('keydown', (e) => { if (e.code === 'KeyH' && mode === 'game' && e.target.tagName !== 'INPUT') useMed(); });
addEventListener('keydown', (e) => {
  if (!sandboxOn || e.target.tagName === 'INPUT') return;
  if ((sandbox.devices.cutscene || sandbox.mega.cutscene) && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) { e.preventDefault(); if (sandbox.mega.cutscene) sandbox.mega.skip(); else sandbox.devices.skip(); return; }
  if (e.code === 'KeyB') $('sb-spawn').onclick(); else if (e.code === 'KeyN') $('sb-spawn-move').onclick(); else if (e.code === 'KeyX') $('sb-clean').onclick();
});
$('btn-shop').onclick = () => { sfx.unlockAudio(); sfx.playClick(); renderShop(thumbs, buyItem); refreshCoins(); show('shop'); };
$('btn-settings').onclick = () => { sfx.unlockAudio(); sfx.playClick(); $('set-name').value = store.get().settings.name || ''; $('name-err').textContent = ''; show('settings'); };
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { sfx.playClick(); enterMenu(); });
$('btn-pause').onclick = () => { document.exitPointerLock?.(); show('pause'); };
$('btn-resume').onclick = () => { show(null); if (!MOBILE) canvas.requestPointerLock?.(); };
$('btn-leave').onclick = () => leaveGame();
input.onLockChange = (locked) => { if (!locked && mode === 'game' && snap?.phase === 'round' && !MOBILE && !sandboxOn) show('pause'); };
store.onChange(() => { refreshCoins(); if (menuAvatar && mode === 'menu') menuAvatar.setGun(buildGun(store.get().equipped)); });
onLookChange((l) => { menuAvatar?.setLook(l); if (host) host.setLook?.(l); else conn?.send({ t: 'look', look: l }); });
bindSettings(applySettings);
applySettings();
makeThumbs();
if (!store.get().warned && !params.has('nowarn')) show('warning'); else enterMenu();
if (!CAPTURE) requestAnimationFrame(frame);

// ---------- test hooks (used by scripts/smoke.mjs) ----------
window.__game = {
  get mode() { return mode; }, get phase() { return snap?.phase; }, get myId() { return host?.myId; }, get online() { return !!host?.online; },
  get local() { return local; }, get snap() { return snap; }, store,
  /** Point the camera at a living enemy (closest) so a real click/shot can hit it. Returns its id. */
  aimAtNearest() {
    if (!snap) return null;
    let best = null, bd = Infinity;
    for (const [id, a] of avatars) { if (id === host.myId) continue; const tp = a.av.root.position; if (!los(MAPS[worldId], [local.p.x, local.p.y + local.eyeH, local.p.z], [tp.x, tp.y + 1.5, tp.z])) continue; const d = a.av.root.position.distanceTo(new THREE.Vector3(local.p.x, local.p.y, local.p.z)); if (d < bd) { bd = d; best = [id, a]; } }
    if (!best) return null;
    const t = best[1].av.root.position, eye = new THREE.Vector3(local.p.x, local.p.y + local.eyeH, local.p.z);
    local.yaw = Math.atan2(-(t.x - eye.x), -(t.z - eye.z)); local.pitch = Math.atan2(t.y + (this.aimY ?? 1.4) - eye.y, Math.hypot(t.x - eye.x, t.z - eye.z));
    // the crosshair is the over-the-shoulder camera's center: refine so the camera ray passes through the target
    for (let i = 0; i < 4; i++) { local.kick = 0; updateCamera(1); const c = camera.position; local.yaw = Math.atan2(-(t.x - c.x), -(t.z - c.z)); local.pitch = Math.atan2(t.y + (this.aimY ?? 1.4) - c.y, Math.hypot(t.x - c.x, t.z - c.z)); }
    return best[0];
  },
  /** test-only: nudge local player position (server still applies its anti-teleport check) */
  setPos(x, y, z) { local.p.x = x; local.p.y = y; local.p.z = z; },
  input, step(n = 1, dt = 1 / 30) { capDt = dt; for (let i = 0; i < n; i++) frame(); }, vm, selectSlot, throwNade, knifeAction,
  avatarIds() { return [...avatars.keys()]; }, get items() { return itemMeshes; }, useMed,
  avatarOf(id) { return avatars.get(id)?.av; }, get conn() { return conn; }, get host() { return host; }, fx, sandbox,
  enterSandbox, exitSandbox, project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, startGame, createPrivate, joinPrivate, setLook: setAvatarLook,
};
