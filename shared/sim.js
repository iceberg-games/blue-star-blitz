// Authoritative game simulation. Runs on the Node server (online) or in the browser (offline bots-only).
// Free-for-all: map vote -> timed round -> results -> vote ...
// Hosts call tick(dt), feed player input via setState/shoot/vote, read snapshot() and drain events.
import { MAPS, MAP_IDS } from './maps.js';
import { WEAPONS, KILL_COINS, PICKUP_COINS } from './weapons.js';
import { PLAYER, moveBody, rayWorld, rayAABB, playerBox, spreadDir } from './physics.js';
import { BotBrain, BOT_NAMES } from './bots.js';

export const DEFAULTS = { voteTime: 12, roundTime: 180, resultsTime: 7, respawn: 3, botFill: 6, maxPlayers: 10, killLimit: 25, protect: 1.5, maxCoins: 6, coinEvery: 6 };

let _uid = 1;
export class Sim {
  constructor(cfg = {}) {
    this.cfg = { ...DEFAULTS, ...cfg };
    this.time = 0;
    this.players = new Map();
    this.coins = new Map();     // cid -> {id,x,y,z,drop}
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
    const pl = { id, name: String(name).slice(0, 16), bot, look, weapon: WEAPONS[weapon] ? weapon : 'pistol',
      p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, alive: false, respawnAt: 0,
      seq: 0, kills: 0, deaths: 0, protectUntil: 0, lastShot: -9, spin: 0, grounded: true };
    if (bot) pl.brain = new BotBrain(this, pl);
    this.players.set(id, pl);
    if (this.phase === 'round') this._spawn(pl);
    this._balanceBots();
    return pl;
  }
  removePlayer(id) { this.players.delete(id); this._balanceBots(); }
  _balanceBots() {
    const all = [...this.players.values()], bots = all.filter(p => p.bot), humans = all.length - bots.length;
    const want = Math.max(0, Math.min(this.cfg.botFill, this.cfg.maxPlayers) - humans);
    while (bots.length < want) {
      const used = new Set(all.map(p => p.name));
      const name = BOT_NAMES.find(n => !used.has(n)) || ('Player' + Math.floor(Math.random() * 999));
      const wpool = ['pistol', 'smg', 'smg', 'shotgun', 'sniper', 'pistol', 'minigun'];
      const b = this.addPlayerRaw('b' + (_uid++), { name, bot: true, weapon: wpool[Math.floor(Math.random() * wpool.length)] });
      bots.push(b); all.push(b);
    }
    while (bots.length > want) { const b = bots.pop(); this.players.delete(b.id); }
  }
  addPlayerRaw(id, o) { // add without rebalancing (used by balance itself)
    const pl = { id, name: o.name, bot: !!o.bot, look: null, weapon: o.weapon, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
      alive: false, respawnAt: 0, seq: 0, kills: 0, deaths: 0, protectUntil: 0, lastShot: -9, spin: 0, grounded: true };
    if (pl.bot) pl.brain = new BotBrain(this, pl);
    this.players.set(id, pl);
    if (this.phase === 'round') this._spawn(pl);
    return pl;
  }

  _spawn(pl) {
    const m = this.map, others = [...this.players.values()].filter(o => o.alive && o !== pl);
    let best = null, bestD = -1;
    for (const [x, z] of m.spawns) {
      const d = others.length ? Math.min(...others.map(o => Math.hypot(o.p.x - x, o.p.z - z))) : Math.random() * 10;
      const score = d + Math.random() * 4;
      if (score > bestD) { bestD = score; best = [x, z]; }
    }
    pl.p = { x: best[0], y: 0, z: best[1] }; pl.v = { x: 0, y: 0, z: 0 };
    pl.yaw = Math.atan2(-best[0], -best[1]); pl.pitch = 0; // face map center (yaw 0 looks toward -z)
    pl.alive = true; pl.seq++; pl.protectUntil = this.time + this.cfg.protect; pl.spin = 0;
    pl.brain?.reset();
    this.emit({ t: 'spawn', id: pl.id, p: [pl.p.x, pl.p.y, pl.p.z], seq: pl.seq });
  }

  /** Client-reported movement for humans. Ignored while dead or when seq is stale (after respawn). */
  setState(id, s) {
    const pl = this.players.get(id); if (!pl || pl.bot) return;
    if (s.w && WEAPONS[s.w]) pl.weapon = s.w;
    if (typeof s.yaw === 'number') pl.yaw = s.yaw;
    if (typeof s.pitch === 'number') pl.pitch = Math.max(-1.5, Math.min(1.5, s.pitch));
    if (!pl.alive || s.seq !== pl.seq || !Array.isArray(s.p)) return;
    const [x, y, z] = s.p.map(Number);
    if (![x, y, z].every(Number.isFinite)) return;
    if (Math.hypot(x - pl.p.x, z - pl.p.z) > 12) return;                  // anti-teleport
    const h = this.map.size / 2;
    pl.p.x = Math.max(-h, Math.min(h, x)); pl.p.y = Math.max(0, Math.min(20, y)); pl.p.z = Math.max(-h, Math.min(h, z));
  }

  vote(id, mapId) { if (this.phase === 'vote' && this.voteChoices.includes(mapId) && this.players.has(id)) { this.votes[id] = mapId; this.emit({ t: 'votes' }); } }

  /**
   * Fire. o = muzzle/eye origin [x,y,z]; ds = pellet directions (already spread by the shooter).
   * Server-side checks: alive, round running, fire rate, origin near the shooter, pellet count, then raycasts.
   */
  shoot(id, o, ds, wid) {
    const pl = this.players.get(id);
    if (!pl || !pl.alive || this.phase !== 'round') return false;
    const w = WEAPONS[wid] || WEAPONS[pl.weapon]; pl.weapon = w.id;
    if (this.time - pl.lastShot < w.rate * 0.75) return false;
    if (!Array.isArray(o) || o.length !== 3 || !o.every(Number.isFinite)) return false;
    const eye = [pl.p.x, pl.p.y + PLAYER.eye, pl.p.z];
    if (Math.hypot(o[0] - eye[0], o[1] - eye[1], o[2] - eye[2]) > 5) return false;
    if (!Array.isArray(ds)) return false;
    ds = ds.slice(0, w.pellets).filter(d => Array.isArray(d) && d.length === 3 && d.every(Number.isFinite));
    pl.lastShot = this.time;
    const ends = []; let victim = null, vDir = null;
    for (let d of ds) {
      const L = Math.hypot(...d); if (L < 1e-6) continue; d = d.map(x => x / L);
      const wallT = rayWorld(this.map, o, d, w.range);
      let hitT = wallT, hitP = null;
      for (const other of this.players.values()) {
        if (other === pl || !other.alive) continue;
        const b = playerBox(other.p); b.minX -= 0.1; b.maxX += 0.1; b.minZ -= 0.1; b.maxZ += 0.1; // small lag allowance
        const t = rayAABB(o, d, b, hitT);
        if (t < hitT) { hitT = t; hitP = other; }
      }
      ends.push([o[0] + d[0] * hitT, o[1] + d[1] * hitT, o[2] + d[2] * hitT, hitP ? 1 : 0]);
      if (hitP && !victim && this.time >= hitP.protectUntil) { victim = hitP; vDir = d; }
    }
    this.emit({ t: 'shot', id, o, ends, w: w.id });
    for (const b of this.players.values()) if (b.brain) b.brain.heardShot(pl);
    if (victim) this._kill(pl, victim, w, vDir);
    return true;
  }

  _kill(killer, victim, w, dir) {
    victim.alive = false; victim.deaths++; victim.respawnAt = this.time + this.cfg.respawn;
    killer.kills++;
    victim.brain?.onDeath(killer);
    this.emit({ t: 'kill', k: killer.id, v: victim.id, w: w.id, dir, at: [victim.p.x, victim.p.y, victim.p.z] });
    this.emit({ t: 'coins', id: killer.id, n: KILL_COINS, why: 'kill' });
    const cid = 'c' + (_uid++);
    this.coins.set(cid, { id: cid, x: victim.p.x, y: victim.p.y + 0.6, z: victim.p.z, drop: true, born: this.time });
    if (killer.kills >= this.cfg.killLimit) this._endRound();
  }

  // ---------- phases ----------
  _startVote() {
    this.phase = 'vote';
    const pool = MAP_IDS.slice().sort(() => Math.random() - 0.5);
    this.voteChoices = pool.slice(0, 2);
    this.votes = {};
    this.phaseEnds = this.time + this.cfg.voteTime;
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
    const max = Math.max(...Object.values(tally));
    const top = this.voteChoices.filter(m => tally[m] === max);
    this.mapId = top[Math.floor(Math.random() * top.length)];
    this.phase = 'round';
    this.phaseEnds = this.time + this.cfg.roundTime;
    this.coins.clear(); this._coinTimer = 0;
    for (const p of this.players.values()) { p.kills = 0; p.deaths = 0; p.alive = false; }
    for (const p of this.players.values()) this._spawn(p);
    for (let i = 0; i < 3; i++) this._spawnCoin();
    this.emit({ t: 'phase', phase: 'round', map: this.mapId });
  }
  _endRound() {
    if (this.phase !== 'round') return;
    const ranked = [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    this.phase = 'results';
    this.results = ranked.slice(0, 10).map(p => ({ id: p.id, name: p.name, kills: p.kills, deaths: p.deaths, bot: p.bot }));
    this.phaseEnds = this.time + this.cfg.resultsTime;
    for (const p of this.players.values()) p.alive = false;
    this.emit({ t: 'phase', phase: 'results', results: this.results });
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
    // round
    for (const p of this.players.values()) {
      if (!p.alive) { if (this.time >= p.respawnAt) this._spawn(p); continue; }
      if (p.bot) { p.brain.update(dt); p.grounded = moveBody(this.map, p.p, p.v, dt); }
      if (p.p.y < -5) this._spawn(p);
    }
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
        yw: r(p.yaw), pt: r(p.pitch), w: p.weapon, a: p.alive ? 1 : 0, k: p.kills, d: p.deaths, s: p.seq, pr: this.time < p.protectUntil ? 1 : 0, lk: p.look })),
      coins: [...this.coins.values()].map(c => [c.id, r(c.x), r(c.y), r(c.z)]),
    };
    if (this.phase === 'vote') { s.choices = this.voteChoices; s.votes = this.votes; }
    if (this.phase === 'results') s.results = this.results;
    return s;
  }
}
