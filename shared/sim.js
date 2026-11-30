// Authoritative game simulation. Runs on the Node server (online) or in the browser (offline bots-only).
// Free-for-all: map vote -> timed round -> results -> vote ...
// Hosts call tick(dt), feed player input via setState/shoot/vote, read snapshot() and drain events.
import { MAPS, MAP_IDS } from './maps.js';
import { WEAPONS, KILL_COINS, PICKUP_COINS } from './weapons.js';
import { PLAYER, moveBody, rayWorld, rayAABB, playerBox, spreadDir } from './physics.js';
import { BotBrain, BOT_NAMES } from './bots.js';
import { randomCell } from './nav.js';
import { cleanLook } from './cosmetics.js';

export const MODES = {
  // every match is soldiers on The Trenches (the old blocky arenas are retired from play)
  war: { label: 'Soldiers vs Evil', teams: 2, teamSize: 6, botFill: 12, maxPlayers: 12, killLimit: 40, roundTime: 300, fixedMap: 'trenches', maxCoins: 0, coinEvery: 9999 },
  ffa: { label: 'Free-for-all', teams: 0, botFill: 6, maxPlayers: 10, killLimit: 25, roundTime: 180, fixedMap: 'trenches', maxCoins: 0, coinEvery: 9999 },
  '1v1': { label: '1v1', teams: 2, teamSize: 1, botFill: 2, maxPlayers: 2, killLimit: 10, roundTime: 150, fixedMap: 'trenches', maxCoins: 0, coinEvery: 9999 },
  '2v2': { label: '2v2', teams: 2, teamSize: 2, botFill: 4, maxPlayers: 4, killLimit: 15, roundTime: 180, fixedMap: 'trenches', maxCoins: 0, coinEvery: 9999 },
  // walkable machine sandbox: just you (dummies are client-side), endless round
  bunker: { label: 'Snow Bunker', teams: 2, teamSize: 6, botFill: 12, maxPlayers: 12, killLimit: 40, roundTime: 300, fixedMap: 'bunker', maxCoins: 0, coinEvery: 9999 },
  sandbox: { label: 'Sandbox', teams: 0, botFill: 0, maxPlayers: 1, killLimit: 1e9, roundTime: 1e7, voteTime: 0.05, fixedMap: 'sandbox_map', maxCoins: 0, coinEvery: 9999, bots: false },
};
export const DEFAULTS = { mode: 'ffa', voteTime: 12, resultsTime: 7, respawn: 3, protect: 1.5, maxCoins: 6, coinEvery: 6, fixedMap: null, maxRewind: 0.3 };
export const HEAD_Y = 2.0;   // hits above this height (from the feet) are headshots
/** Stylized hit zones (synced in kill events): top | head | armL | armR | legL | legR | body */
export function hitZone(victim, pos, hit) {
  // soldier proportions (game units, 2.62 tall): head top ~2.58, neck ~2.17, shoulders ~2.15, hips ~1.38, knees ~0.72
  const hy = (hit[1] - pos.y) * (victim.crawl ? PLAYER.height / PLAYER.crawlHeight : victim.crouch ? PLAYER.height / PLAYER.crouchHeight : 1);   // crouched: same zones, squashed
  const lx = (hit[0] - pos.x) * -Math.cos(victim.yaw) + (hit[2] - pos.z) * Math.sin(victim.yaw);
  const side = lx > 0 ? 'R' : 'L';
  if (hy >= 2.42) return 'top';
  if (hy >= 2.16) return 'head';
  if (hy >= 1.3 && Math.abs(lx) > 0.29) return (hy >= 1.85 ? 'uarm' : 'arm') + side;
  if (hy < 1.36) return (hy < 0.72 ? 'leg' : 'thigh') + side;
  return 'body';
}
export const LIMB_OF = { armL: 'armL', uarmL: 'armL', armR: 'armR', uarmR: 'armR', legL: 'legL', thighL: 'legL', legR: 'legR', thighR: 'legR' };
const HEAVY = new Set(['sniper', 'shotgun', 'minigun']);
// Med kits + crutches (pickups on every map). A med kit stops bleeding and restores wounded limbs (severed limbs stay
// gone, their bleeding stops); the heal takes longer the worse the wounds. Crutches: one bad leg -> slow upright walk
// with one hand free (one-handed aim); two bad legs -> both hands on the crutches (no shooting). Both legs severed, or a
// severed leg without crutches -> crawl.
export const MED = { max: 2, base: 2.0, hit: 0.8, sever: 1.4, bleed: 1.0, respawn: 25, nMed: 7, nCrutch: 4, reach: 1.6 };
export function healTime(p) {
  let t = MED.base; for (const v of Object.values(p.wounds || {})) t += v === 2 ? MED.sever : MED.hit;
  return t + (p.bleedOutAt ? MED.bleed : 0);
}
export function needsHeal(p) { return !!p.bleedOutAt || Object.values(p.wounds || {}).some(v => v === 1); }

let _uid = 1;
export class Sim {
  constructor(cfg = {}) {
    const mode = MODES[cfg.mode] ? cfg.mode : 'ffa';
    this.cfg = { ...DEFAULTS, ...MODES[mode], ...Object.fromEntries(Object.entries(cfg).filter(([, v]) => v !== undefined && v !== null)), mode };
    this.modeInfo = MODES[mode];
    this.time = 0;
    this.players = new Map();
    this.coins = new Map();     // cid -> {id,x,y,z,drop}
    this.nades = [];
    this.events = [];
    this.mapId = MAP_IDS[0];
    this._coinTimer = 0;
    this._startVote();
  }
  get map() { return MAPS[this.mapId]; }
  emit(e) { this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }
  humans() { return [...this.players.values()].filter(p => !p.bot); }

  // ---------- players ----------
  addPlayer(id, { name = 'Player', bot = false, look = null, weapon = 'pistol' } = {}) {
    const pl = { id, name: String(name).slice(0, 16), bot, look: look ? cleanLook(look) : null, weapon: WEAPONS[weapon] ? weapon : 'pistol', team: this._pickTeam(), hist: [],
      p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, alive: false, respawnAt: 0,
      seq: 0, kills: 0, deaths: 0, protectUntil: 0, lastShot: -9, spin: 0, grounded: true };
    if (bot) pl.brain = new BotBrain(this, pl);
    this.players.set(id, pl);
    if (this.phase === 'round') this._spawn(pl);
    this._balanceBots();
    return pl;
  }
  removePlayer(id) { this.players.delete(id); this._balanceBots(); }
  _pickTeam() {
    if (!this.cfg.teams) return -1;
    const n = [0, 0]; for (const p of this.players.values()) if (p.team >= 0) n[p.team] += p.bot ? 0.9 : 1;  // humans spread across teams first
    return n[0] <= n[1] ? 0 : 1;
  }
  enemies(a, b) { return a !== b && (a.team < 0 || a.team !== b.team); }
  setLook(id, look) { const p = this.players.get(id); if (p && !p.bot) p.look = cleanLook(look); }
  rename(id, name) { const p = this.players.get(id); if (p && !p.bot) p.name = String(name).slice(0, 16); }
  teamScores() { const t = [0, 0]; for (const p of this.players.values()) if (p.team >= 0) t[p.team] += p.kills; return t; }
  _balanceBots() {
    const all = [...this.players.values()], bots = all.filter(p => p.bot), humans = all.length - bots.length;
    const want = this.cfg.bots === false ? 0 : Math.max(0, Math.min(this.cfg.botFill, this.cfg.maxPlayers) - humans);
    while (bots.length < want) {
      const used = new Set(all.map(p => p.name));
      const name = BOT_NAMES.find(n => !used.has(n)) || ('Player' + Math.floor(Math.random() * 999));
      const wpool = ['trenches', 'bunker'].includes(this.map?.custom) || ['trenches', 'bunker'].includes(this.cfg.fixedMap) ? ['rifle', 'rifle', 'rifle', 'rifle', 'smg', 'shotgun', 'sniper'] : ['pistol', 'rifle', 'smg', 'smg', 'shotgun', 'sniper', 'pistol', 'minigun'];
      const b = this.addPlayerRaw('b' + (_uid++), { name, bot: true, weapon: wpool[Math.floor(Math.random() * wpool.length)] });
      bots.push(b); all.push(b);
    }
    while (bots.length > want) {
      // in team modes drop a bot from the team that has more players
      let b = bots[bots.length - 1];
      if (this.cfg.teams) { const n = [0, 0]; for (const p of this.players.values()) if (p.team >= 0) n[p.team]++; const big = n[0] >= n[1] ? 0 : 1; b = bots.filter(x => x.team === big).pop() || b; }
      bots.splice(bots.indexOf(b), 1); this.players.delete(b.id);
    }
    if (this.cfg.teams) this._rebalanceTeams();
  }
  _rebalanceTeams() {
    const all = [...this.players.values()], n = [0, 0]; all.forEach(p => n[p.team]++);
    while (Math.abs(n[0] - n[1]) > 1) { const big = n[0] > n[1] ? 0 : 1; const b = all.find(p => p.bot && p.team === big) || all.find(p => p.team === big); b.team = 1 - big; n[big]--; n[1 - big]++; }
  }
  addPlayerRaw(id, o) { // add without rebalancing (used by balance itself)
    const pl = { id, name: o.name, bot: !!o.bot, look: null, weapon: o.weapon, team: this._pickTeam(), hist: [], p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
      alive: false, respawnAt: 0, seq: 0, kills: 0, deaths: 0, protectUntil: 0, lastShot: -9, spin: 0, grounded: true };
    if (pl.bot) pl.brain = new BotBrain(this, pl);
    this.players.set(id, pl);
    if (this.phase === 'round') this._spawn(pl);
    return pl;
  }

  _spawn(pl) {
    const m = this.map, others = [...this.players.values()].filter(o => o.alive && o !== pl && this.enemies(o, pl));
    let best = null, bestD = -1;
    const spawns = pl.team >= 0 && m.teamSpawns ? m.teamSpawns[pl.team] : pl.team >= 0 ? m.spawns.filter(([x, z]) => (pl.team === 0 ? x + z * 0.3 < 0 : x + z * 0.3 >= 0)) : m.spawns;
    for (const [x, z] of (spawns.length ? spawns : m.spawns)) {
      const d = others.length ? Math.min(...others.map(o => Math.hypot(o.p.x - x, o.p.z - z))) : Math.random() * 10;
      const score = d + Math.random() * 4;
      if (score > bestD) { bestD = score; best = [x, z]; }
    }
    pl.p = { x: best[0], y: 0, z: best[1] }; pl.v = { x: 0, y: 0, z: 0 };
    pl.yaw = m.teamSpawns && pl.team >= 0 ? (pl.team === 0 ? 0 : Math.PI) : Math.atan2(best[0], best[1]); pl.pitch = 0; // face map center (yaw 0 looks toward -z)
    pl.alive = true; pl.seq++; pl.protectUntil = this.time + this.cfg.protect; pl.spin = 0;
    pl.wounds = {}; pl.slices = {}; pl.bleedOutAt = 0; pl.speedMul = 1; pl.nades = 2; pl.med = 0; pl.crutch = 0; pl.healAt = 0; pl.healDur = 0; pl.crawl = false; pl.crutchN = 0;
    pl.brain?.reset();
    this.emit({ t: 'spawn', id: pl.id, p: [pl.p.x, pl.p.y, pl.p.z], seq: pl.seq });
  }

  /** Client-reported movement for humans. Ignored while dead or when seq is stale (after respawn). */
  setState(id, s) {
    const pl = this.players.get(id); if (!pl || pl.bot) return;
    if (s.w && WEAPONS[s.w]) pl.weapon = s.w;
    if (['gun', 'knife', 'nade', 'grab'].includes(s.h)) pl.held = s.h;
    if (typeof s.sec === 'string' && (WEAPONS[s.sec] || s.sec === '')) pl.sec = s.sec;
    if (typeof s.yaw === 'number') pl.yaw = s.yaw;
    if (typeof s.pitch === 'number') pl.pitch = Math.max(-1.5, Math.min(1.5, s.pitch));
    pl.crouch = !!s.cr && !pl.crawl;
    if (!pl.alive || s.seq !== pl.seq || !Array.isArray(s.p)) return;
    const [x, y, z] = s.p.map(Number);
    if (![x, y, z].every(Number.isFinite)) return;
    if (Math.hypot(x - pl.p.x, z - pl.p.z) > 12) return;                  // anti-teleport
    const h = this.map.size / 2, B = this.map.bounds || { minX: -h, maxX: h, minZ: -h, maxZ: h };
    pl.p.x = Math.max(B.minX, Math.min(B.maxX, x)); pl.p.y = Math.max(0, Math.min(20, y)); pl.p.z = Math.max(B.minZ, Math.min(B.maxZ, z));
  }
  _record() { for (const p of this.players.values()) { if (!p.alive) { p.hist.length = 0; continue; } p.hist.push([this.time, p.p.x, p.p.y, p.p.z]); while (p.hist.length && p.hist[0][0] < this.time - 1) p.hist.shift(); } }
  /** Lag compensation: where was player p at sim time t (interpolated from history)? */
  posAt(p, t) {
    const h = p.hist; if (!h.length || t >= h[h.length - 1][0]) return p.p;
    for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= t) { const a = h[i - 1], b = h[i], k = (t - a[0]) / ((b[0] - a[0]) || 1); return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, z: a[3] + (b[3] - a[3]) * k }; }
    return { x: h[0][1], y: h[0][2], z: h[0][3] };
  }

  vote(id, mapId) { if (this.phase === 'vote' && this.voteChoices.includes(mapId) && this.players.has(id)) { this.votes[id] = mapId; this.emit({ t: 'votes' }); } }

  /**
   * Fire. o = muzzle/eye origin [x,y,z]; ds = pellet directions (already spread by the shooter).
   * Server-side checks: alive, round running, fire rate, origin near the shooter, pellet count, then raycasts.
   */
  shoot(id, o, ds, wid, viewTime = null) {
    const pl = this.players.get(id);
    if (!pl || !pl.alive || this.phase !== 'round') return false;
    const w = WEAPONS[wid] || WEAPONS[pl.weapon]; pl.weapon = w.id;
    if (!this.canFire(pl)) return false;
    if (this.time - pl.lastShot < w.rate * 0.75) return false;
    if (!Array.isArray(o) || o.length !== 3 || !o.every(Number.isFinite)) return false;
    const eye = [pl.p.x, pl.p.y + PLAYER.eye, pl.p.z];
    if (Math.hypot(o[0] - eye[0], o[1] - eye[1], o[2] - eye[2]) > 5) return false;
    if (!Array.isArray(ds)) return false;
    ds = ds.slice(0, w.pellets).filter(d => Array.isArray(d) && d.length === 3 && d.every(Number.isFinite));
    pl.lastShot = this.time;
    const ends = []; let victim = null, vDir = null, vHead = false, vZone = 'body';
    // lag compensation: test against where targets were on the shooter's screen (clamped to maxRewind)
    const rt = Number.isFinite(viewTime) ? Math.max(this.time - this.cfg.maxRewind, Math.min(this.time, viewTime / 1000)) : this.time;
    const posOf = (p) => (rt < this.time ? this.posAt(p, rt) : p.p);
    for (let d of ds) {
      const L = Math.hypot(...d); if (L < 1e-6) continue; d = d.map(x => x / L);
      const wallT = rayWorld(this.map, o, d, w.range);
      let hitT = wallT, hitP = null, hitPos = null;
      for (const other of this.players.values()) {
        if (!other.alive || !this.enemies(pl, other)) continue;
        const op = posOf(other), b = playerBox(op, other.crawl ? 2 : other.crouch); b.minX -= 0.1; b.maxX += 0.1; b.minZ -= 0.1; b.maxZ += 0.1; // small lag allowance
        const t = rayAABB(o, d, b, hitT);
        if (t < hitT) { hitT = t; hitP = other; hitPos = op; }
      }
      ends.push([o[0] + d[0] * hitT, o[1] + d[1] * hitT, o[2] + d[2] * hitT, hitP ? 1 : 0]);
      if (hitP && !victim && this.time >= hitP.protectUntil) {
        victim = hitP; vDir = d;
        vZone = hitZone(hitP, hitPos, [o[0] + d[0] * hitT, o[1] + d[1] * hitT, o[2] + d[2] * hitT]);
        vHead = vZone === 'top' || vZone === 'head';
      }
    }
    this.emit({ t: 'shot', id, o, ends, w: w.id });
    for (const b of this.players.values()) if (b.brain) b.brain.heardShot(pl);
    if (victim) this._hit(pl, victim, w, vDir, vZone);
    return true;
  }

  /** Locational damage: head/torso lethal; limbs wound (arm unusable / limp), heavy guns or a second hit sever the limb -> bleed out. */
  _hit(killer, victim, w, dir, zone) {
    const limb = LIMB_OF[zone];
    if (!limb) return this._kill(killer, victim, w, dir, zone === 'top' || zone === 'head', zone);
    victim.wounds ||= {};
    if (HEAVY.has(w.id) || victim.wounds[limb]) this._sever(killer, victim, w, dir, zone, limb, 5);
    else { victim.wounds[limb] = 1; this._mobility(victim); this.emit({ t: 'wound', k: killer.id, v: victim.id, z: zone, w: w.id, dir }); victim.brain?.heardShot?.(killer); }
  }
  _sever(killer, victim, w, dir, zone, limb, bleedSecs) {
    victim.wounds ||= {}; victim.wounds[limb] = 2; this._mobility(victim);
    const at = this.time + bleedSecs; if (!victim.bleedOutAt || at < victim.bleedOutAt) { victim.bleedOutAt = at; victim.bleedBy = killer.id; victim.bleedW = w.id; victim.bleedDir = dir; }
    this.emit({ t: 'sever', k: killer.id, v: victim.id, z: zone, w: w.id, dir });
  }
  _mobility(p) {
    const L = p.wounds?.legL || 0, R = p.wounds?.legR || 0, bad = (L ? 1 : 0) + (R ? 1 : 0), cut = (L === 2 ? 1 : 0) + (R === 2 ? 1 : 0);
    p.crawl = cut === 2 || (cut === 1 && !p.crutch);
    p.crutchN = p.crawl || !p.crutch ? 0 : bad;
    if (p.crawl) p.speedMul = 0.28;
    else if (p.crutchN === 1) p.speedMul = cut ? 0.5 : 0.62;
    else if (p.crutchN === 2) p.speedMul = 0.42;
    else { let m = 1; for (const v of [L, R]) m *= v ? 0.6 : 1; p.speedMul = m; }
    if (p.crawl) p.crouch = false;
  }
  /** Can this player fire right now? (not mid-heal, not with both hands on crutches) */
  canFire(p) { return !(p.healAt && this.time < p.healAt) && p.crutchN !== 2; }
  /** Start using a med kit. */
  heal(id) {
    const p = this.players.get(id); if (!p || !p.alive || this.phase !== 'round') return false;
    if (!(p.med > 0) || (p.healAt && this.time < p.healAt) || !needsHeal(p)) return false;
    p.healDur = healTime(p); p.healAt = this.time + p.healDur;
    this.emit({ t: 'heal', id, dur: p.healDur }); return true;
  }
  /** Brain candy (sandbox Mega Machine): a small heal - stops bleeding and mends wounded (not severed) limbs. */
  snack(id) { const p = this.players.get(id); if (!p || !p.alive) return false; for (const [l, v] of Object.entries(p.wounds || {})) if (v === 1) delete p.wounds[l]; p.slices = {}; p.bleedOutAt = 0; this._mobility(p); this.emit({ t: 'snack', id }); return true; }
  _finishHeal(p) {
    p.healAt = 0; p.med = Math.max(0, (p.med || 0) - 1);
    for (const [l, v] of Object.entries(p.wounds || {})) if (v === 1) delete p.wounds[l];   // severed (2) limbs don't grow back
    p.slices = {}; p.bleedOutAt = 0; this._mobility(p);
    this.emit({ t: 'healed', id: p.id });
  }
  _placeItems() {
    this.items = new Map(); if (!this.map || this.cfg.mode === 'sandbox') return;
    const spots = this.map.itemSpots || [];
    for (let i = 0; i < MED.nMed + MED.nCrutch; i++) {
      let pos = spots[i]; if (!pos) { try { pos = randomCell(this.map); } catch { pos = null; } }
      if (!pos) continue;
      const iid = 'i' + (_uid++); this.items.set(iid, { id: iid, kind: i < MED.nMed ? 'med' : 'crutch', x: pos[0], z: pos[1], at: 0 });
    }
  }
  _tickItems(dt) {
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (p.healAt && this.time >= p.healAt) this._finishHeal(p);
      for (const it of this.items?.values() || []) {
        if (it.at > this.time || Math.hypot(p.p.x - it.x, p.p.z - it.z) > MED.reach) continue;
        const legHurt = !!(p.wounds?.legL || p.wounds?.legR);
        if (it.kind === 'med' && (p.med || 0) < MED.max) p.med = (p.med || 0) + 1;
        else if (it.kind === 'crutch' && !p.crutch && legHurt) { p.crutch = 1; this._mobility(p); }
        else continue;
        it.at = this.time + MED.respawn; this.emit({ t: 'item', iid: it.id, id: p.id, kind: it.kind });
      }
    }
  }
  /**
   * Fall damage from a landing (client reports the drop height in game units, server clamps). Trench drops (~2) are free;
   * 4.5+ wounds a leg (limp), 7+ breaks both legs.
   */
  fall(id, h) {
    const pl = this.players.get(id); if (!pl || !pl.alive || this.phase !== 'round' || !Number.isFinite(h)) return false;
    return this._fall(pl, Math.min(30, Math.max(0, h)));
  }
  _fall(pl, h) {
    if (h < 4.5) return false;
    const W = { id: 'fall' }, dir = [0, -1, 0];
    pl.wounds ||= {};
    const legs = h >= 7 ? ['legL', 'legR'] : [Math.random() < 0.5 ? 'legL' : 'legR'];
    for (const l of legs) if (!pl.wounds[l]) { pl.wounds[l] = 1; this.emit({ t: 'wound', k: pl.id, v: pl.id, z: l, w: 'fall', dir, fall: 1 }); }
    this._mobility(pl); return true;
  }
  /** Knife: short-range slice. Each slice leaves a cut; 3 on a limb/head severs it, 4 on the torso kills. */
  melee(id, o, d) {
    const pl = this.players.get(id); if (!pl || !pl.alive || this.phase !== 'round') return false;
    if (!this.canFire(pl)) return false;
    if (this.time - (pl.lastMelee || -9) < 0.42) return false; pl.lastMelee = this.time;
    if (!Array.isArray(o) || !Array.isArray(d) || ![...o, ...d].every(Number.isFinite)) return false;
    const L = Math.hypot(...d) || 1; d = d.map(x => x / L);
    const wallT = rayWorld(this.map, o, d, 2.6); let hitT = wallT, hitP = null;
    for (const other of this.players.values()) { if (!other.alive || !this.enemies(pl, other)) continue; const b = playerBox(other.p, other.crawl ? 2 : other.crouch); b.minX -= 0.2; b.maxX += 0.2; b.minZ -= 0.2; b.maxZ += 0.2; const t = rayAABB(o, d, b, hitT); if (t < hitT) { hitT = t; hitP = other; } }
    this.emit({ t: 'swing', id });
    if (!hitP || this.time < hitP.protectUntil) return true;
    const at = [o[0] + d[0] * hitT, o[1] + d[1] * hitT, o[2] + d[2] * hitT];
    const zone = hitZone(hitP, hitP.p, at), part = LIMB_OF[zone] || (zone === 'top' || zone === 'head' ? 'head' : 'torso');
    hitP.slices ||= {}; const n = (hitP.slices[part] = (hitP.slices[part] || 0) + 1);
    const W = WEAPONS.knife || { id: 'knife' };
    this.emit({ t: 'slice', k: id, v: hitP.id, z: zone, part, n, at, dir: d });
    if (part === 'head' && n >= 3) this._kill(pl, hitP, W, d, true, 'head');
    else if (part === 'torso' && n >= 4) this._kill(pl, hitP, W, d, false, 'body');
    else if (LIMB_OF[zone] && n >= 3 && hitP.wounds?.[part] !== 2) this._sever(pl, hitP, W, d, zone, part, 6);
    else if (LIMB_OF[zone] && n >= 2 && !hitP.wounds?.[part]) { hitP.wounds ||= {}; hitP.wounds[part] = 1; this._mobility(hitP); }
    return true;
  }
  /** Frag grenade: thrown from o with velocity v; bounces, explodes after the fuse. */
  grenade(id, o, v) {
    const pl = this.players.get(id); if (!pl || !pl.alive || this.phase !== 'round') return false;
    if (!this.canFire(pl)) return false;
    if ((pl.nades ?? 2) <= 0 || this.time - (pl.lastNade || -9) < 1) return false;
    if (![...o, ...v].every(Number.isFinite)) return false;
    pl.nades = (pl.nades ?? 2) - 1; pl.lastNade = this.time;
    const sp = Math.hypot(...v), k = sp > 30 ? 30 / sp : 1;
    this.nades.push({ id: 'n' + (_uid++), by: id, p: { x: o[0], y: o[1], z: o[2] }, v: { x: v[0] * k, y: v[1] * k, z: v[2] * k }, fuse: this.time + 2.6 });
    this.emit({ t: 'throw', id });
    return true;
  }
  _tickNades(dt) {
    for (const n of [...this.nades]) {
      n.v.y -= 20 * dt;
      const step = [n.v.x * dt, n.v.y * dt, n.v.z * dt], L = Math.hypot(...step);
      if (L > 1e-6) {
        const d = step.map(x => x / L), t = rayWorld(this.map, [n.p.x, n.p.y, n.p.z], d, L + 0.15);
        if (t < L + 0.15) {                                  // bounce: reflect the dominant axis, lose energy
          const ax = Math.abs(d[1]) > 0.6 ? 'y' : Math.abs(d[0]) > Math.abs(d[2]) ? 'x' : 'z';
          n.v[ax] *= -0.35; n.v.x *= 0.7; n.v.z *= 0.7; if (ax === 'y' && Math.abs(n.v.y) < 1.5) n.v.y = 0;
        } else { n.p.x += step[0]; n.p.y += step[1]; n.p.z += step[2]; }
      }
      if (n.p.y < 0.12) { n.p.y = 0.12; n.v.y = Math.abs(n.v.y) * 0.3; n.v.x *= 0.8; n.v.z *= 0.8; }
      if (this.time >= n.fuse) {
        this.nades.splice(this.nades.indexOf(n), 1);
        const at = [n.p.x, n.p.y, n.p.z], by = this.players.get(n.by), W = WEAPONS.grenade || { id: 'grenade' };
        this.emit({ t: 'boom', at, id: n.id });
        if (!by) continue;
        for (const p of this.players.values()) {
          if (!p.alive || (p !== by && !this.enemies(by, p))) continue;
          const c = [p.p.x, p.p.y + 1.3, p.p.z], dist = Math.hypot(c[0] - at[0], c[1] - at[1], c[2] - at[2]);
          if (dist > 8) continue;
          const dd = [c[0] - at[0], c[1] - at[1] + 0.5, c[2] - at[2]].map(x => x / (dist || 1));
          if (rayWorld(this.map, at, dd, dist) < dist - 0.6) continue;    // cover blocks the blast
          if (dist < 3.2) { const z = ['armL', 'armR', 'legL', 'legR', 'uarmL', 'thighR'][Math.floor(Math.random() * 6)]; this._sever(by, p, W, dd, z, LIMB_OF[z], 0); this._kill(by, p, W, dd, false, z); }
          else if (dist < 8) { const z = ['armL', 'armR', 'legL', 'legR'][Math.floor(Math.random() * 4)]; if (Math.random() < 0.6) this._sever(by, p, W, dd, z, LIMB_OF[z], 4); else this._hit(by, p, W, dd, z); }
        }
      }
    }
  }
  _kill(killer, victim, w, dir, head = false, zone = 'body') {
    if (!victim.alive) return;
    victim.alive = false; victim.deaths++; victim.respawnAt = this.time + this.cfg.respawn;
    killer.kills++;
    victim.brain?.onDeath(killer);
    this.emit({ t: 'kill', k: killer.id, v: victim.id, w: w.id, dir, hs: head ? 1 : 0, z: zone, at: [victim.p.x, victim.p.y, victim.p.z] });
    this.emit({ t: 'coins', id: killer.id, n: KILL_COINS, why: 'kill' });
    const cid = 'c' + (_uid++);
    this.coins.set(cid, { id: cid, x: victim.p.x, y: victim.p.y + 0.6, z: victim.p.z, drop: true, born: this.time });
    const score = this.cfg.teams ? this.teamScores()[killer.team] : killer.kills;
    if (score >= this.cfg.killLimit) this._endRound();
  }

  // ---------- phases ----------
  _startVote() {
    this.phase = 'vote';
    const pool = MAP_IDS.slice().sort(() => Math.random() - 0.5);
    this.voteChoices = this.cfg.fixedMap && MAPS[this.cfg.fixedMap] ? [this.cfg.fixedMap] : pool.slice(0, 2);
    this.votes = {};
    const fixed = this.voteChoices.length === 1;          // one map (e.g. PLAY = The Trenches): no real vote, go straight in
    if (fixed) this.mapId = this.voteChoices[0];
    this.phaseEnds = this.time + (fixed ? Math.min(this.cfg.voteTime, 1.5) : this.cfg.voteTime);
    for (const p of this.players.values()) p.alive = false;
    this.coins.clear();
    this.emit({ t: 'phase', phase: 'vote' });
  }
  _startRound() {
    const tally = {}; for (const m of this.voteChoices) tally[m] = 0;
    // humans decide; bot votes only count when no human voted (or to break a human tie)
    const humanVotes = Object.entries(this.votes).filter(([id]) => !this.players.get(id)?.bot);
    for (const [, v] of humanVotes) tally[v] = (tally[v] || 0) + 100;
    for (const [id, v] of Object.entries(this.votes)) if (this.players.get(id)?.bot) tally[v] = (tally[v] || 0) + 1;
    const max = Math.max(...this.voteChoices.map(m => tally[m] || 0));
    const top = this.voteChoices.filter(m => (tally[m] || 0) === max);
    this.mapId = top[Math.floor(Math.random() * top.length)] || this.voteChoices[0] || MAP_IDS[0];
    this.phase = 'round';
    this.phaseEnds = this.time + this.cfg.roundTime;
    this.coins.clear(); this._coinTimer = 0;
    for (const p of this.players.values()) { p.kills = 0; p.deaths = 0; p.alive = false; }
    for (const p of this.players.values()) this._spawn(p);
    for (let i = 0; i < 3; i++) this._spawnCoin();
    this._placeItems();
    this.emit({ t: 'phase', phase: 'round', map: this.mapId });
  }
  _endRound() {
    if (this.phase !== 'round') return;
    const ranked = [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    this.phase = 'results';
    this.results = ranked.slice(0, 10).map(p => ({ id: p.id, name: p.name, kills: p.kills, deaths: p.deaths, bot: p.bot, team: p.team }));
    if (this.cfg.teams) { const t = this.teamScores(); this.winTeam = t[0] === t[1] ? -1 : t[0] > t[1] ? 0 : 1; } else this.winTeam = null;
    this.phaseEnds = this.time + this.cfg.resultsTime;
    for (const p of this.players.values()) p.alive = false;
    this.emit({ t: 'phase', phase: 'results', results: this.results, winTeam: this.winTeam });
  }
  _spawnCoin() {
    const spots = this.map.coinSpots.filter(([x, z]) => ![...this.coins.values()].some(c => Math.hypot(c.x - x, c.z - z) < 1));
    if (!spots.length || this.coins.size >= this.cfg.maxCoins) return;
    const [x, z] = spots[Math.floor(Math.random() * spots.length)];
    const cid = 'c' + (_uid++);
    this.coins.set(cid, { id: cid, x, y: 0.6, z, drop: false, born: this.time });
  }

  tick(dt) {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    if (this.phase === 'vote') {
      // bots cast a vote partway through so the tally looks alive
      for (const p of this.players.values()) if (p.bot && !this.votes[p.id] && Math.random() < dt * 0.5) this.votes[p.id] = this.voteChoices[Math.floor(Math.random() * 2)];
      if (this.time >= this.phaseEnds) this._startRound();
      return;
    }
    if (this.phase === 'results') { if (this.time >= this.phaseEnds) this._startVote(); return; }
    this._tickNades(dt);
    for (const p of this.players.values()) if (p.alive && p.bleedOutAt && this.time >= p.bleedOutAt) {
      const k = this.players.get(p.bleedBy) || p; p.bleedOutAt = 0; this._kill(k, p, WEAPONS[p.bleedW] || { id: p.bleedW || 'grenade' }, p.bleedDir || [0, 0, 1], false, 'bleed');
    }
    // round
    for (const p of this.players.values()) {
      if (!p.alive) { if (this.time >= p.respawnAt) this._spawn(p); continue; }
      if (p.bot) {
        p.brain.update(dt); p.grounded = moveBody(this.map, p.p, p.v, dt);
        if (!p.grounded) p.airTop = Math.max(p.airTop ?? p.p.y, p.p.y); else if (p.airTop != null) { this._fall(p, p.airTop - p.p.y); p.airTop = null; }
      }
      if (p.p.y < -5) this._spawn(p);
    }
    this._record();
    this._tickItems(dt);
    // coins
    this._coinTimer += dt;
    if (this._coinTimer >= this.cfg.coinEvery) { this._coinTimer = 0; this._spawnCoin(); }
    for (const c of [...this.coins.values()]) {
      if (c.drop && this.time - c.born > 25) { this.coins.delete(c.id); this.emit({ t: 'pickup', cid: c.id }); continue; }
      for (const p of this.players.values()) {
        if (!p.alive) continue;
        if (Math.hypot(p.p.x - c.x, p.p.z - c.z) < 1.3 && Math.abs(p.p.y + 0.6 - c.y) < 2) {
          this.coins.delete(c.id);
          this.emit({ t: 'pickup', cid: c.id, id: p.id });
          this.emit({ t: 'coins', id: p.id, n: PICKUP_COINS, why: 'pickup' });
          break;
        }
      }
    }
    if (this.time >= this.phaseEnds) this._endRound();
  }

  snapshot() {
    const r = (v) => Math.round(v * 100) / 100;
    const s = {
      tm: Math.round(this.time * 1000), phase: this.phase, left: Math.max(0, Math.round((this.phaseEnds - this.time) * 10) / 10),
      map: this.mapId,
      pl: [...this.players.values()].map(p => ({ id: p.id, n: p.name, b: p.bot ? 1 : 0, x: r(p.p.x), y: r(p.p.y), z: r(p.p.z),
        yw: r(p.yaw), pt: r(p.pitch), w: p.weapon, a: p.alive ? 1 : 0, k: p.kills, d: p.deaths, s: p.seq, pr: this.time < p.protectUntil ? 1 : 0, lk: p.look, tm: p.team, wd: p.wounds && Object.keys(p.wounds).length ? p.wounds : undefined, bl: p.bleedOutAt ? 1 : 0, gn: p.nades ?? 2, h: p.held && p.held !== 'gun' ? p.held : undefined, sc: p.sec || undefined, cr: p.crouch ? 1 : undefined, mk: p.med || undefined, cu: p.crutch || undefined, cn: p.crutchN || undefined, cw: p.crawl ? 1 : undefined, hl: p.healAt && this.time < p.healAt ? Math.round((1 - (p.healAt - this.time) / p.healDur) * 100) / 100 : undefined })),
      it: [...(this.items?.values() || [])].filter(i => i.at <= this.time).map(i => [i.id, i.kind === 'med' ? 0 : 1, r(i.x), r(i.z)]),
      nd: this.nades.map(n => [n.id, r(n.p.x), r(n.p.y), r(n.p.z)]),
      mode: this.cfg.mode, ts: this.cfg.teams ? this.teamScores() : null, kl: this.cfg.killLimit,
      coins: [...this.coins.values()].map(c => [c.id, r(c.x), r(c.y), r(c.z)]),
    };
    if (this.phase === 'vote') { s.choices = this.voteChoices; s.votes = this.votes; }
    if (this.phase === 'results') { s.results = this.results; s.winTeam = this.winTeam; }
    return s;
  }
}
