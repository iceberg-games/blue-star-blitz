// Game hosts. Both expose the same interface so the client doesn't care where the Sim runs:
//   host.myId, host.online, host.update(dt) -> { snaps:[...], events:[...] }
//   host.sendState({p,yaw,pitch,w,seq}), host.shoot(o, ds, w), host.vote(mapId), host.close()
// NetHost (global public server, VITE_WS_URL) protocol, JSON over WebSocket:
//   c->s hello{name,look,weapon} | st{p,yaw,pitch,w,seq} (20 Hz) | shoot{o,ds,w} | vote{map} | ping{c}
//   s->c welcome{id,room} | snap{...Sim.snapshot()} (20 Hz) | ev{list:[shot|kill|coins|pickup|spawn|phase|votes]} | pong
// Heartbeat/backoff ideas borrowed from Iceberg realtime.js and MOONK NetClient.js.
import { Sim } from '../shared/sim.js';

export class LocalHost {
  constructor(cfg, { name, look, weapon }) {
    this.online = false; this.sim = new Sim(cfg); this.myId = 'me';
    this.sim.addPlayer('me', { name, look, weapon });
    this._acc = 0;
  }
  update(dt) {
    this.sim.tick(dt);
    const events = this.sim.drain();
    this._acc += dt;
    const snaps = [this.sim.snapshot()];
    return { snaps, events };
  }
  sendState(s) { this.sim.setState('me', s); }
  shoot(o, ds, w) { this.sim.shoot('me', o, ds, w); }
  vote(m) { this.sim.vote('me', m); }
  close() {}
}

export class NetHost {
  static connect(url, hello, timeoutMs = 3000) {
    return new Promise((resolve, reject) => {
      let ws; try { ws = new WebSocket(url); } catch (e) { return reject(e); }
      const host = new NetHost(ws);
      const to = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('timeout')); }, timeoutMs);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', ...hello }));
      ws.onerror = () => { clearTimeout(to); reject(new Error('ws error')); };
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.t === 'welcome') { clearTimeout(to); host.myId = m.id; host.room = m.room; host._attach(); resolve(host); }
      };
    });
  }
  constructor(ws) { this.ws = ws; this.online = true; this.snaps = []; this.events = []; this.closed = false; this.rtt = 0; this._lastSt = 0; }
  _attach() {
    this.ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'snap') { delete m.t; this.snaps.push(m); }
      else if (m.t === 'ev') this.events.push(...m.list);
      else if (m.t === 'pong') this.rtt = Date.now() - m.c;
    };
    this.ws.onclose = () => { this.closed = true; this.onClose?.(); };
    this._ping = setInterval(() => this._send({ t: 'ping', c: Date.now() }), 2000);
  }
  _send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  update() { const out = { snaps: this.snaps, events: this.events }; this.snaps = []; this.events = []; return out; }
  sendState(s) { const now = performance.now(); if (now - this._lastSt < 50) return; this._lastSt = now; this._send({ t: 'st', ...s }); }
  shoot(o, ds, w) { this._send({ t: 'shoot', o, ds, w }); }
  vote(m) { this._send({ t: 'vote', map: m }); }
  close() { clearInterval(this._ping); this.closed = true; try { this.ws.close(); } catch {} }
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
