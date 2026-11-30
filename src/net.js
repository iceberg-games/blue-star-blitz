// Networking. One app-level connection (Conn) to the public server, with wake-up retries for free hosts
// that sleep. Game hosts expose the same interface so the game loop doesn't care where the Sim runs:
//   host.myId, host.online, host.update(dt) -> { snaps, events }, host.sendState(s), host.shoot(o, ds, w, vt), host.vote(map), host.close()
// Protocol (JSON over WebSocket):
//   c->s hello{name,look,weapon,wallet,pending} | play{mode} | cancel | create{mode,map,bots} | join{code} | leave
//        rename{name} | look{look} | buy{item} | st{p,yaw,pitch,w,seq} (20 Hz) | shoot{o,ds,w,vt} | vote{map} | ping{c}
//   s->c hi{id,name,wallet,online} | queue{mode,n,need,waited,fallback} | welcome{id,room,mode,code,priv,team} | left
//        snap{snap} (20 Hz) | ev{list} | wallet{wallet} | bought{item} | name{name} | err{for,msg} | online{n} | pong
import { Sim } from '../shared/sim.js';

export class LocalHost {
  constructor(cfg, { name, look, weapon }) {
    this.online = false; this.sim = new Sim(cfg); this.myId = 'me'; this.mode = this.sim.cfg.mode;
    this.sim.addPlayer('me', { name, look, weapon });
  }
  update(dt) { this.sim.tick(dt); return { snaps: [this.sim.snapshot()], events: this.sim.drain() }; }
  sendState(s) { this.sim.setState('me', s); }
  shoot(o, ds, w) { this.sim.shoot('me', o, ds, w); }
  melee(o, d) { this.sim.melee('me', o, d); }
  fall(h) { this.sim.fall('me', h); }
  heal() { return this.sim.heal('me'); }
  snack() { return this.sim.snack('me'); }
  grenade(o, v) { this.sim.grenade('me', o, v); }
  vote(m) { this.sim.vote('me', m); }
  setLook(l) { this.sim.setLook('me', l); }
  rename(n) { this.sim.rename('me', n); }
  close() {}
}

export class Conn {
  constructor(url) { this.url = url; this.ws = null; this.ready = false; this.handlers = new Map(); this.rtt = 0; this.id = null; }
  on(t, f) { (this.handlers.get(t) || this.handlers.set(t, []).get(t)).push(f); return () => { const l = this.handlers.get(t); l.splice(l.indexOf(f), 1); }; }
  _emit(t, m) { for (const f of this.handlers.get(t) || []) { try { f(m); } catch (e) { console.warn(e); } } }
  send(m) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; }
  /** One attempt: open + hello -> hi. */
  _try(hello, timeoutMs) {
    return new Promise((resolve, reject) => {
      let ws; try { ws = new WebSocket(this.url); } catch (e) { return reject(e); }
      const to = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('timeout')); }, timeoutMs);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', ...hello() }));
      ws.onerror = () => { clearTimeout(to); reject(new Error('ws error')); };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t !== 'hi') return;
        clearTimeout(to); this.ws = ws; this.ready = true; this.id = m.id;
        ws.onmessage = (ev) => { let x; try { x = JSON.parse(ev.data); } catch { return; } if (x.t === 'pong') this.rtt = Date.now() - x.c; this._emit(x.t, x); this._emit('*', x); };
        ws.onclose = () => { this.ready = false; this.ws = null; clearInterval(this._ping); this._emit('close', {}); };
        this._ping = setInterval(() => this.send({ t: 'ping', c: Date.now() }), 3000);
        resolve(m);
      };
    });
  }
  /**
   * Connect with retries so a sleeping free server has time to wake (Render free sleeps after ~15 min idle
   * and takes up to ~1 min to start). onStatus(attempt, maxAttempts) lets the UI show "Waking up the server…".
   */
  async connect(hello, { attempts = 8, onStatus = () => {}, shouldStop = () => false } = {}) {
    // poke /health over HTTP too: that is what wakes Render-style hosts
    try { fetch(this.url.replace(/^ws/, 'http').replace(/\/?$/, '/health'), { mode: 'no-cors' }).catch(() => {}); } catch {}
    for (let i = 1; i <= attempts; i++) {
      if (shouldStop()) throw new Error('stopped');
      onStatus(i, attempts);
      try { return await this._try(hello, i === 1 ? 3000 : 7000); }
      catch { if (i < attempts) await new Promise(r => setTimeout(r, Math.min(6000, 1000 * i))); }
    }
    throw new Error('unreachable');
  }
  close() { clearInterval(this._ping); try { this.ws?.close(); } catch {} this.ready = false; }
}

/** Game host bound to a room on the shared connection. */
export class NetHost {
  constructor(conn, welcome) {
    this.conn = conn; this.online = true; this.myId = welcome.id; this.mode = welcome.mode; this.code = welcome.code; this.priv = welcome.priv;
    this.snaps = []; this.events = []; this._lastSt = 0; this.closed = false;
    this.offs = [
      conn.on('snap', (m) => this.snaps.push(m.snap)),
      conn.on('ev', (m) => this.events.push(...m.list)),
      conn.on('close', () => { this.closed = true; this.onClose?.(); }),
    ];
  }
  update() { const out = { snaps: this.snaps, events: this.events }; this.snaps = []; this.events = []; return out; }
  sendState(s) { const now = performance.now(); if (now - this._lastSt < 50) return; this._lastSt = now; this.conn.send({ t: 'st', ...s }); }
  shoot(o, ds, w, vt) { this.conn.send({ t: 'shoot', o, ds, w, vt }); }
  melee(o, d) { this.conn.send({ t: 'melee', o, d }); }
  fall(h) { this.conn.send({ t: 'fall', h }); }
  heal() { this.conn.send({ t: 'heal' }); return true; }
  grenade(o, v) { this.conn.send({ t: 'nade', o, v }); }
  vote(m) { this.conn.send({ t: 'vote', map: m }); }
  setLook(l) { this.conn.send({ t: 'look', look: l }); }
  rename(n) { this.conn.send({ t: 'rename', name: n }); }
  close() { this.offs.forEach(f => f()); if (!this.closed) this.conn.send({ t: 'leave' }); this.closed = true; }
}

/** Server URL: ?ws= override, else VITE_WS_URL. Empty -> offline. */
export function serverUrl() {
  const q = new URLSearchParams(location.search);
  if (q.has('offline')) return '';
  const url = q.get('ws') || import.meta.env.VITE_WS_URL || '';
  // never try a localhost server from a public page (e.g. GitHub Pages) unless explicitly asked via ?ws=
  const localPage = /^(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.)/.test(location.hostname);
  if (!q.get('ws') && !localPage && /\/\/(localhost|127\.0\.0\.1)/.test(url)) return '';
  return url;
}
