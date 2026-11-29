# Blue Star Blitz (working title) — v1 progress

Kid-friendly third-person R6 arena shooter. Vite + Three.js client, Node `ws` server. Folder: /workspace/r6shooter

## Architecture
- `shared/` — game logic used by BOTH server and offline client: `sim.js` (rounds, vote, hit checks, coins), `bots.js` (bot AI), `nav.js` (auto nav grid + A*), `physics.js`, `maps.js` (3 maps), `weapons.js` (5 weapons).
- `server/` — Node WebSocket server, shared rooms running `Sim` authoritatively.
- `src/` — client (rendering, R6 avatar copied/slimmed from Iceberg, input, touch controls, UI, FX, audio).

## Status
- [x] shared sim + bots + nav (headless test: bots fight, pick up coins)
- [ ] server
- [ ] client
- [ ] build + smoke tests
