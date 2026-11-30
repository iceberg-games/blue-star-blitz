// Blue Star Blitz game server: public FFA rooms, 1v1/2v2 matchmaking with bot fallback, private rooms by code,
// authoritative Sim per room (server-side hit checks with lag compensation), signed server-checked wallets.
//   PORT=8850 node server/index.mjs        (also serves ../dist statically if it exists)
// Protocol (JSON): see src/net.js header.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Sim, MODES } from '../shared/sim.js';
import { MAPS } from '../shared/maps.js';
import { checkName } from '../shared/names.js';
import { cleanLook } from '../shared/cosmetics.js';
import { openWallet, pack, buy } from './wallet.mjs';

const env = process.env;
const PORT = Number(env.PORT || 8850);
const PUBLIC_FFA_MAX = Number(env.MAX_HUMANS || 8);
const QUEUE_WAIT = Number(env.QUEUE_WAIT || 8);          // seconds before 1v1/2v2 falls back to bots
const TICK_HZ = 60, SNAP_HZ = 20;
const SIM_CFG = {};
for (const k of ['voteTime', 'roundTime', 'resultsTime', 'botFill']) if (env[k.toUpperCase()]) SIM_CFG[k] = Number(env[k.toUpperCase()]);
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

let nextRoom = 1, nextId = 1;
const rooms = new Map(), codes = new Map(), clients = new Set();
const queues = { '1v1': [], '2v2': [] };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function send(ws, msg) { if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); }
function broadcast(room, msg) { const s = JSON.stringify(msg); for (const c of room.clients.values()) send(c.ws, s); }
function makeCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from(crypto.randomBytes(5), b => A[b % A.length]).join(''); } while (codes.has(c)); return c; }

function makeRoom({ mode = 'ffa', priv = false, map = null, bots = true, matched = false } = {}) {
  const cfg = { ...SIM_CFG, mode, fixedMap: map && MAPS[map] && MAPS[map].custom === 'trenches' ? map : null, bots };
  const room = { id: 'r' + nextRoom++, mode, priv, matched, code: priv ? makeCode() : null, sim: new Sim(cfg), clients: new Map(), snapAcc: 0,
    max: mode === 'ffa' ? (priv ? 10 : PUBLIC_FFA_MAX) : MODES[mode].maxPlayers };
  rooms.set(room.id, room); if (room.code) codes.set(room.code, room);
  log(`[room ${room.id}] created mode=${mode}${priv ? ' private code=' + room.code : ''}${matched ? ' matched' : ''}${cfg.fixedMap ? ' map=' + cfg.fixedMap : ''}`);
  return room;
}
function closeRoom(room) { rooms.delete(room.id); if (room.code) codes.delete(room.code); log(`[room ${room.id}] closed`); }

function joinRoom(c, room) {
  leaveRoom(c);
  c.room = room; room.clients.set(c.id, c);
  room.sim.addPlayer(c.id, { name: c.name, look: c.look, weapon: c.weapon });
  const pl = room.sim.players.get(c.id);
  send(c.ws, { t: 'welcome', id: c.id, room: room.id, mode: room.mode, code: room.code, priv: room.priv, team: pl?.team ?? -1 });
  send(c.ws, { t: 'snap', snap: room.sim.snapshot() });
  log(`[room ${room.id}] + ${c.id} ${c.name} (${room.clients.size}/${room.max})`);
}
function leaveRoom(c) {
  dequeue(c);
  const room = c.room; if (!room) return;
  room.clients.delete(c.id); room.sim.removePlayer(c.id); c.room = null;
  log(`[room ${room.id}] - ${c.id} (${room.clients.size})`);
  if (!room.clients.size) closeRoom(room);
}
function dequeue(c) { for (const q of Object.values(queues)) { const i = q.indexOf(c); if (i >= 0) q.splice(i, 1); } c.queue = null; }

function play(c, mode) {
  if (!MODES[mode] || mode === 'sandbox') mode = 'war';
  leaveRoom(c);
  if (mode === 'ffa' || mode === 'war') {   // open rooms: join one with space (bots fill the rest)
    const room = [...rooms.values()].find(r => !r.priv && r.mode === mode && r.clients.size < r.max) || makeRoom({ mode });
    return joinRoom(c, room);
  }
  c.queue = mode; c.queuedAt = Date.now(); queues[mode].push(c);
  sendQueue(mode);
}
function sendQueue(mode) {
  const q = queues[mode], need = MODES[mode].teamSize * 2;
  for (const c of q) send(c.ws, { t: 'queue', mode, n: q.length, need, waited: Math.floor((Date.now() - c.queuedAt) / 1000), fallback: QUEUE_WAIT });
}
function matchmake() {
  for (const [mode, q] of Object.entries(queues)) {
    if (!q.length) continue;
    const need = MODES[mode].teamSize * 2;
    const oldest = (Date.now() - q[0].queuedAt) / 1000;
    if (q.length >= need || oldest >= QUEUE_WAIT) {
      const group = q.splice(0, need);
      const room = makeRoom({ mode, matched: true });
      for (const c of group) { c.queue = null; joinRoom(c, room); }
      log(`[match ${mode}] ${group.length} human(s)${group.length < need ? ' + bots' : ''}`);
    } else sendQueue(mode);
  }
}
setInterval(matchmake, 500);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size, online: clients.size, playing: [...rooms.values()].reduce((n, r) => n + r.clients.size, 0) }));
  }
  if (!fs.existsSync(DIST)) { res.writeHead(200); return res.end('Blue Star Blitz server'); }
  let f = path.join(DIST, path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const wss = new WebSocketServer({ server, maxPayload: 32 * 1024 });
wss.on('connection', (ws) => {
  const c = { id: 'p' + nextId++, ws, name: 'Player', look: null, weapon: 'pistol', wallet: null, room: null, queue: null };
  let msgs = 0, msgWindow = Date.now();
  const sendWallet = () => send(ws, { t: 'wallet', wallet: pack(c.wallet) });
  ws.on('message', (data) => {
    const now = Date.now();
    if (now - msgWindow > 1000) { msgWindow = now; msgs = 0; }
    if (++msgs > 150) return;                      // flood guard
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'ping') return send(ws, { t: 'pong', c: m.c, s: Date.now() });
    if (m.t === 'hello') {
      if (c.wallet) return;
      clients.add(c);
      c.wallet = openWallet(m.wallet, m.pending);
      const owned = new Set(c.wallet.owned);
      c.name = checkName(m.name) ? 'Player' + Math.floor(1000 + Math.random() * 9000) : String(m.name);
      c.look = cleanLook(m.look, owned);
      c.weapon = owned.has(m.weapon) ? m.weapon : 'pistol';
      send(ws, { t: 'hi', id: c.id, name: c.name, wallet: pack(c.wallet), online: clients.size });
      return;
    }
    if (!c.wallet) return;
    const sim = c.room?.sim;
    switch (m.t) {
      case 'st': if (sim) { if (m.w && !c.wallet.owned.includes(m.w)) m.w = 'pistol'; sim.setState(c.id, m); } break;
      case 'fall': if (sim) sim.fall(c.id, Number(m.h)); break;
      case 'heal': if (sim) sim.heal(c.id); break;
      case 'melee': if (sim && Array.isArray(m.o) && Array.isArray(m.d)) sim.melee(c.id, m.o.map(Number), m.d.map(Number)); break;
      case 'nade': if (sim && Array.isArray(m.o) && Array.isArray(m.v)) sim.grenade(c.id, m.o.map(Number), m.v.map(Number)); break;
      case 'shoot': if (sim && c.wallet.owned.includes(m.w)) sim.shoot(c.id, m.o, m.ds, m.w, Number(m.vt)); break;
      case 'vote': if (sim) sim.vote(c.id, m.map); break;
      case 'play': play(c, m.mode); break;
      case 'cancel': dequeue(c); send(ws, { t: 'left' }); break;
      case 'create': {
        const mode = MODES[m.mode] ? m.mode : 'ffa';
        const room = makeRoom({ mode, priv: true, map: m.map, bots: m.bots !== false });
        joinRoom(c, room); break;
      }
      case 'join': {
        const room = codes.get(String(m.code || '').toUpperCase().trim());
        if (!room) send(ws, { t: 'err', for: 'join', msg: 'No private server with that code' });
        else if (room.clients.size >= room.max) send(ws, { t: 'err', for: 'join', msg: 'That server is full' });
        else joinRoom(c, room);
        break;
      }
      case 'leave': leaveRoom(c); send(ws, { t: 'left' }); break;
      case 'rename': {
        const err = checkName(m.name);
        if (err) { send(ws, { t: 'err', for: 'rename', msg: err }); break; }
        c.name = String(m.name).trim(); sim?.rename(c.id, c.name); send(ws, { t: 'name', name: c.name }); break;
      }
      case 'look': c.look = cleanLook(m.look, new Set(c.wallet.owned)); sim?.setLook(c.id, c.look); break;
      case 'buy': { const err = buy(c.wallet, String(m.item)); if (err) send(ws, { t: 'err', for: 'buy', msg: err, item: m.item }); else { sendWallet(); send(ws, { t: 'bought', item: m.item }); } break; }
    }
  });
  ws.on('close', () => { leaveRoom(c); clients.delete(c); });
  ws.on('error', () => {});
  c.sendWallet = sendWallet;
});

let last = performance.now();
setInterval(() => {
  const now = performance.now(), dt = (now - last) / 1000; last = now;
  for (const room of rooms.values()) {
    room.sim.tick(dt);
    const ev = room.sim.drain();
    if (ev.length) {
      broadcast(room, { t: 'ev', list: ev });
      for (const e of ev) if (e.t === 'coins') { const c = room.clients.get(e.id); if (c) { c.wallet.coins += e.n; c.sendWallet(); } }   // server-checked coins
    }
    room.snapAcc += dt;
    if (room.snapAcc >= 1 / SNAP_HZ) { room.snapAcc = 0; broadcast(room, { t: 'snap', snap: room.sim.snapshot() }); }
  }
}, 1000 / TICK_HZ);
setInterval(() => { const s = JSON.stringify({ t: 'online', n: clients.size }); for (const c of clients) if (!c.room) send(c.ws, s); }, 5000);

server.listen(PORT, () => log(`Blue Star Blitz server on :${PORT} (ws + http)`));
