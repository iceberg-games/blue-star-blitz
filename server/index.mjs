// Blue Star Blitz game server: one Node process, many public rooms, authoritative Sim per room.
//   PORT=8850 node server/index.mjs        (also serves ../dist statically if it exists)
// Protocol (JSON): see README / src/net.js.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Sim } from '../shared/sim.js';

const PORT = Number(process.env.PORT || 8850);
const MAX_HUMANS = Number(process.env.MAX_HUMANS || 8);
const TICK_HZ = 60, SNAP_HZ = 20;
const SIM_CFG = {};
for (const k of ['voteTime', 'roundTime', 'resultsTime', 'botFill']) if (process.env[k.toUpperCase()]) SIM_CFG[k] = Number(process.env[k.toUpperCase()]);
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

let nextRoom = 1, nextId = 1;
const rooms = new Map();

function makeRoom() {
  const room = { id: 'r' + nextRoom++, sim: new Sim(SIM_CFG), clients: new Map(), snapAcc: 0 };
  rooms.set(room.id, room);
  console.log(`[room] created ${room.id}`);
  return room;
}
function findRoom() {
  for (const r of rooms.values()) if (r.clients.size < MAX_HUMANS) return r;
  return makeRoom();
}
function send(ws, msg) { if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); }
function broadcast(room, msg) { const s = JSON.stringify(msg); for (const c of room.clients.values()) send(c.ws, s); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.clients.size, 0) }));
  }
  if (!fs.existsSync(DIST)) { res.writeHead(200); return res.end('Blue Star Blitz server'); }
  let f = path.join(DIST, path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
wss.on('connection', (ws) => {
  let client = null, room = null, msgs = 0, msgWindow = Date.now();
  ws.on('message', (data) => {
    const now = Date.now();
    if (now - msgWindow > 1000) { msgWindow = now; msgs = 0; }
    if (++msgs > 120) return;                      // flood guard
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'ping') return send(ws, { t: 'pong', c: m.c, s: Date.now() });
    if (m.t === 'hello' && !client) {
      room = findRoom();
      const id = 'p' + nextId++;
      client = { id, ws };
      room.clients.set(id, client);
      const name = String(m.name || 'Player').replace(/[^\w .-]/g, '').slice(0, 16) || 'Player';
      room.sim.addPlayer(id, { name, look: m.look && typeof m.look === 'object' ? m.look : null, weapon: m.weapon });
      send(ws, { t: 'welcome', id, room: room.id });
      send(ws, { t: 'snap', ...room.sim.snapshot() });
      console.log(`[room ${room.id}] + ${id} ${name} (${room.clients.size} humans)`);
      return;
    }
    if (!client) return;
    const sim = room.sim;
    if (m.t === 'st') sim.setState(client.id, m);
    else if (m.t === 'shoot') sim.shoot(client.id, m.o, m.ds, m.w);
    else if (m.t === 'vote') sim.vote(client.id, m.map);
  });
  ws.on('close', () => {
    if (!client) return;
    room.clients.delete(client.id); room.sim.removePlayer(client.id);
    console.log(`[room ${room.id}] - ${client.id} (${room.clients.size} humans)`);
    if (!room.clients.size) { rooms.delete(room.id); console.log(`[room] closed ${room.id}`); }
  });
});

let last = performance.now();
setInterval(() => {
  const now = performance.now(), dt = (now - last) / 1000; last = now;
  for (const room of rooms.values()) {
    room.sim.tick(dt);
    const ev = room.sim.drain();
    if (ev.length) broadcast(room, { t: 'ev', list: ev });
    room.snapAcc += dt;
    if (room.snapAcc >= 1 / SNAP_HZ) { room.snapAcc = 0; broadcast(room, { t: 'snap', ...room.sim.snapshot() }); }
  }
}, 1000 / TICK_HZ);

server.listen(PORT, () => console.log(`Blue Star Blitz server on :${PORT} (ws + http)`));
