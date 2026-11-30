// Human-like bot brain. Each bot has a personality (skill, aggression, reaction time) and runs a small
// state machine: roam / grab coins -> spot enemy -> react after a delay -> strafe-fight with imperfect,
// improving aim -> break off to cover -> peek / chase last known position. Bots only see through
// line-of-sight and within a forward field of view, and they "hear" nearby gunfire.
import { WEAPONS } from './weapons.js';
import { PLAYER, los, spreadDir } from './physics.js';
import { findPath, randomCell, buildNav } from './nav.js';

const needsHealB = (p) => !!p.bleedOutAt || Object.values(p.wounds || {}).some(v => v === 1);

export const BOT_NAMES = ['MaxPlays', 'zoe_rocks', 'Captain_Leo', 'pixelpanda', 'Blaze2015', 'sunnyday77', 'TurboTom', 'mia.builds',
  'NinjaNoodle', 'koolkat', 'StarSky12', 'jakeyboy', 'BubbleBeam', 'luna_x', 'FrostByte', 'ollie_gg', 'RocketRyan', 'Peanut_fan'];

const rand = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class BotBrain {
  constructor(sim, pl) {
    this.sim = sim; this.pl = pl;
    this.skill = rand(0.35, 0.9);          // aim + reaction
    this.aggression = rand(0.3, 0.9);      // how often they push vs take cover
    this.reset();
  }
  reset() {
    this.mode = 'roam'; this.target = null; this.lastKnown = null; this.lastSeenAt = -99;
    this.reactAt = 0; this.aimErr = 0.2; this.path = null; this.goal = null; this.thinkAt = 0;
    this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeUntil = 0; this.coverUntil = 0; this.shotsInBurst = 0;
    this.stuckT = 0; this.lastPos = null; this.wantYaw = this.pl.yaw; this.wantPitch = 0; this.spin = 0;
  }
  onDeath(killer) { this.grudge = killer?.id; }
  heardShot(shooter) {
    if (shooter === this.pl || !this.pl.alive || this.target || !this.sim.enemies(this.pl, shooter)) return;
    const d = Math.hypot(shooter.p.x - this.pl.p.x, shooter.p.z - this.pl.p.z);
    if (d < 32 && Math.random() < 0.7) { this.lastKnown = [shooter.p.x, shooter.p.z]; this.lastSeenAt = this.sim.time - 1; }
  }

  eye(p) { return [p.p.x, p.p.y + PLAYER.eye, p.p.z]; }
  chest(p) { return [p.p.x, p.p.y + 1.5, p.p.z]; }

  canSee(o) {
    const me = this.pl, dx = o.p.x - me.p.x, dz = o.p.z - me.p.z, d = Math.hypot(dx, dz);
    if (d > 70) return false;
    const fwdX = -Math.sin(me.yaw), fwdZ = -Math.cos(me.yaw);
    const cos = (dx * fwdX + dz * fwdZ) / (d || 1);
    if (cos < -0.1 && d > 6) return false;  // ~190 deg FOV, plus "sense" anyone very close
    return los(this.sim.map, this.eye(me), this.chest(o)) || los(this.sim.map, this.eye(me), this.eye(o));
  }

  pickTarget() {
    let best = null, bestScore = Infinity;
    for (const o of this.sim.players.values()) {
      if (o === this.pl || !o.alive || !this.sim.enemies(this.pl, o)) continue;
      if (!this.canSee(o)) continue;
      const d = Math.hypot(o.p.x - this.pl.p.x, o.p.z - this.pl.p.z);
      const score = d - (o.id === this.grudge ? 8 : 0) - (o.id === this.target?.id ? 6 : 0);
      if (score < bestScore) { bestScore = score; best = o; }
    }
    return best;
  }

  goTo(x, z) {
    if (this.goal && Math.hypot(this.goal[0] - x, this.goal[1] - z) < 1.5 && this.path?.length) return;
    this.goal = [x, z]; this.path = findPath(this.sim.map, this.pl.p.x, this.pl.p.z, x, z) || [[x, z]];
  }

  findCover(from) {
    const nav = buildNav(this.sim.map), me = this.pl;
    let best = null, bestD = Infinity;
    for (let k = 0; k < 40; k++) {
      const [x, z] = [me.p.x + rand(-12, 12), me.p.z + rand(-12, 12)];
      const [i, j] = nav.cellOf(x, z); if (!nav.ok(i, j)) continue;
      const [cx, cz] = nav.pos(i, j);
      if (los(this.sim.map, [cx, 1.6, cz], this.eye(from))) continue;
      const d = Math.hypot(cx - me.p.x, cz - me.p.z);
      if (d < bestD) { bestD = d; best = [cx, cz]; }
    }
    return best;
  }

  nearestCoin(maxD) {
    let best = null, bd = maxD;
    for (const c of this.sim.coins.values()) {
      const d = Math.hypot(c.x - this.pl.p.x, c.z - this.pl.p.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  nearestItem(kind, maxD) {
    let best = null, bd = maxD;
    for (const it of this.sim.items?.values() || []) {
      if (it.kind !== kind || it.at > this.sim.time) continue;
      const d = Math.hypot(it.x - this.pl.p.x, it.z - this.pl.p.z); if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  healing() { return this.pl.healAt && this.sim.time < this.pl.healAt; }
  think() {
    const sim = this.sim, me = this.pl, w = WEAPONS[me.weapon];
    const seen = this.pickTarget();
    // patch up: use a med kit when hurt and nobody is in sight (or bleeding out: right away)
    if (!this.healing() && me.med > 0 && needsHealB(me) && (!seen || me.bleedOutAt)) { if (sim.heal(me.id)) { this.path = null; this.mode = 'roam'; } }
    if (this.healing()) { this.path = null; return; }
    if (seen) {
      if (seen !== this.target) {
        this.target = seen;
        this.reactAt = sim.time + rand(0.22, 0.55) / (0.6 + this.skill * 0.6);   // human reaction delay
        this.aimErr = rand(0.09, 0.16) * (1.3 - this.skill);
        this.shotsInBurst = 0;
      }
      this.lastKnown = [seen.p.x, seen.p.z]; this.lastSeenAt = sim.time;
      if (this.mode !== 'cover' || sim.time > this.coverUntil) this.mode = 'fight';
    } else if (this.target) {
      this.target = null;
      this.mode = this.lastKnown ? 'hunt' : 'roam';
    }

    if (this.mode === 'fight' && this.target) {
      const d = Math.hypot(this.target.p.x - me.p.x, this.target.p.z - me.p.z);
      const ideal = w.id === 'sniper' ? 28 : w.id === 'shotgun' ? 7 : w.id === 'pistol' ? 14 : 12;
      // tactical extras: lob a frag at mid range (trench war), knife at arm's length
      if (sim.map?.custom === 'trenches' && d > 9 && d < 44 && (me.nades ?? 2) > 0 && Math.random() < 0.03) {
        const h = Math.sqrt(d * 10) * rand(0.92, 1.05), o = [me.p.x, me.p.y + 2.1, me.p.z], t = this.target.p, ux = (t.x - o[0]) / d, uz = (t.z - o[2]) / d;
        sim.grenade(me.id, o, [ux * h, h, uz * h]);          // ~45 degree lob (g = 20)
      }
      if (d < 2.2) { const o = this.eye(me), c = this.chest(this.target); sim.melee(me.id, o, [c[0] - o[0], c[1] - o[1], c[2] - o[2]]); }
      if (d > Math.min(w.range * 0.85, ideal + 8)) this.goTo(this.target.p.x, this.target.p.z);
      else if (d < ideal - 6) { const away = [me.p.x - (this.target.p.x - me.p.x) * 0.5, me.p.z - (this.target.p.z - me.p.z) * 0.5]; this.goTo(...away); }
      else this.path = null;
      // break off to cover after a burst, more often when cautious
      if (this.shotsInBurst >= (w.rate > 0.5 ? 2 : 6) && Math.random() < 1 - this.aggression * 0.7) {
        const c = this.findCover(this.target);
        if (c) { this.mode = 'cover'; this.coverUntil = sim.time + rand(0.9, 2.2); this.goTo(...c); this.shotsInBurst = 0; }
      }
    } else if (this.mode === 'cover') {
      if (sim.time > this.coverUntil) this.mode = this.lastKnown ? 'hunt' : 'roam';
    } else if (this.mode === 'hunt') {
      if (!this.lastKnown || sim.time - this.lastSeenAt > 6) { this.mode = 'roam'; this.lastKnown = null; }
      else {
        this.goTo(...this.lastKnown);
        if (Math.hypot(this.lastKnown[0] - me.p.x, this.lastKnown[1] - me.p.z) < 2) { this.lastKnown = null; this.mode = 'roam'; }
      }
    }
    if (this.mode === 'roam' || (this.mode === 'hunt' && (needsHealB(me) || me.crawl))) {
      // hurt: go for a med kit (bleeding: any distance up to 40) or crutches for a bad leg
      const legBad = !!(me.wounds?.legL || me.wounds?.legR);
      const it = (needsHealB(me) && !(me.med > 0) && this.nearestItem('med', me.bleedOutAt ? 40 : 30)) || (legBad && !me.crutch && this.nearestItem('crutch', 30)) || (!(me.med > 0) && this.nearestItem('med', 12));
      if (it) { this.mode = 'roam'; this.goTo(it.x, it.z); return; }
    }
    if (this.mode === 'roam') {
      const coin = this.nearestCoin(30);
      if (coin) this.goTo(coin.x, coin.z);
      else if (!this.path || !this.path.length) this.goTo(...randomCell(sim.map));
    }
  }

  update(dt) {
    const sim = this.sim, me = this.pl, w = WEAPONS[me.weapon];
    if (sim.time >= this.thinkAt) { this.think(); this.thinkAt = sim.time + rand(0.15, 0.3); }
    // movement
    let mx = 0, mz = 0;
    if (this.path && this.path.length) {
      const [tx, tz] = this.path[0], dx = tx - me.p.x, dz = tz - me.p.z, d = Math.hypot(dx, dz);
      if (d < 0.8) this.path.shift(); else { mx = dx / d; mz = dz / d; }
    }
    const fighting = this.mode === 'fight' && this.target && this.target.alive;
    if (fighting) {
      if (sim.time > this.strafeUntil) { this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeUntil = sim.time + rand(0.35, 1.2); if (Math.random() < 0.12 && me.grounded) me.v.y = PLAYER.jump; }
      const ty = Math.atan2(-(this.target.p.x - me.p.x), -(this.target.p.z - me.p.z));
      const rx = Math.cos(ty), rz = -Math.sin(ty);  // right vector for yaw ty
      mx = mx * 0.6 + rx * this.strafe * 0.8; mz = mz * 0.6 + rz * this.strafe * 0.8;
      this.wantYaw = ty;
      const e = this.eye(me), c = this.chest(this.target);
      this.wantPitch = Math.atan2(c[1] - e[1], Math.hypot(c[0] - e[0], c[2] - e[2]));
    } else if (mx || mz) { this.wantYaw = Math.atan2(-mx, -mz); this.wantPitch = 0; }
    // human-ish turning (not instant)
    const turn = (fighting ? 7 : 5) * dt * (0.7 + this.skill * 0.6);
    me.yaw = wrap(me.yaw + Math.max(-turn, Math.min(turn, wrap(this.wantYaw - me.yaw))));
    me.pitch += (this.wantPitch - me.pitch) * Math.min(1, dt * 8);
    const L = Math.hypot(mx, mz), sp = PLAYER.speed * 0.92 * (w.moveMul || 1) * (me.speedMul ?? 1);
    if (L > 0.01) { me.v.x = (mx / L) * sp; me.v.z = (mz / L) * sp; } else { me.v.x *= 0.5; me.v.z *= 0.5; }
    // stuck detection -> jump / repath
    if (L > 0.01) {
      if (this.lastPos && Math.hypot(me.p.x - this.lastPos[0], me.p.z - this.lastPos[1]) < 0.02) this.stuckT += dt; else this.stuckT = 0;
      if (this.stuckT > 0.6) { if (me.grounded) me.v.y = PLAYER.jump; if (this.stuckT > 1.4) { this.path = null; this.goal = null; this.goTo(...randomCell(sim.map)); this.stuckT = 0; } }
    }
    this.lastPos = [me.p.x, me.p.z];
    // cover: in trench fights, duck below the parapet between bursts, then pop up to shoot; crouched = slow, no fire
    if (fighting && sim.map?.custom === 'trenches') {
      if (sim.time >= (this.coverUntil || 0)) { this.ducked = !this.ducked; this.coverUntil = sim.time + (this.ducked ? rand(0.7, 1.5) : rand(1.6, 3)); }
    } else this.ducked = false;
    if (this.healing()) { me.v.x = 0; me.v.z = 0; }
    me.crouch = !!this.ducked && !me.crawl;
    if (me.crouch) { me.v.x *= 0.45; me.v.z *= 0.45; }
    // shooting
    if (fighting && !this.ducked && sim.time >= this.reactAt && sim.canFire(me)) {
      const aimOff = Math.abs(wrap(this.wantYaw - me.yaw));
      if (w.spinUp) this.spin = Math.min(w.spinUp, this.spin + dt); 
      const ready = sim.time - me.lastShot >= w.rate * rand(1, 1.25) && (!w.spinUp || this.spin >= w.spinUp);
      if (ready && aimOff < 0.25) {
        const o = this.eye(me), c = this.chest(this.target);
        const d = [c[0] - o[0], c[1] - o[1], c[2] - o[2]]; const n = Math.hypot(...d);
        const base = d.map(x => x / n);
        const err = this.aimErr + aimOff * 0.3;
        const aimed = spreadDir(base, err);
        const sp = w.zoom ? w.spread : w.spread;
        const ds = []; for (let i = 0; i < w.pellets; i++) ds.push(spreadDir(aimed, sp));
        if (sim.shoot(me.id, o, ds, w.id)) {
          this.shotsInBurst++;
          this.aimErr = Math.max(0.012 + (1 - this.skill) * 0.03, this.aimErr * 0.72);  // settles in
          if (w.pushBack) { me.v.x += Math.sin(me.yaw) * w.pushBack; me.v.z += Math.cos(me.yaw) * w.pushBack; }
        }
      }
    } else this.spin = Math.max(0, this.spin - dt);
  }
}
