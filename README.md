# Blue Star Blitz (working title)

Kid-friendly third-person R6 arena shooter by Blue Star. Vite + Three.js client, Node `ws` game server.

## Run locally
```
npm install
npm run server                 # game server  -> ws://localhost:8850 (+ /health; also serves dist/ if built)
npm run build && npm run preview   # client -> http://localhost:5301
npm run dev                    # dev client -> http://localhost:5300
npm run smoke                  # headless smoke test (needs preview + a server; WS=ws://localhost:8851 for a bot-free test server)
node scripts/record-demo.mjs   # re-render the effects demo mp4 (needs dev server on 5300)
```
Client server URL: `VITE_WS_URL` (see `.env.example`; `.env.local` points at localhost). `?ws=<url>` overrides, `?offline` forces bots-only.
If the server can't be reached the game drops to offline play with bots automatically.
Test params (offline): `?round=90&vote=5&results=3&bots=6`. Server env: `PORT VOTETIME ROUNDTIME RESULTSTIME BOTFILL MAX_HUMANS`.

## Hosting it would need (not deployed)
- **Game server:** one always-on Node 18+ process with WebSocket support (Fly.io, Railway, Render, a small VPS). Roughly $5–7/month for a small instance; one instance handles many 8-player rooms. Needs TLS (`wss://`), which these hosts provide.
- **Client:** static files from `dist/` on any static host (GitHub Pages, Netlify, Cloudflare Pages: free), built with `VITE_WS_URL=wss://<server>`. Or let the Node server serve `dist/` itself (one service, one URL).
- **Domain:** a short name (about $10–15/year), e.g. bluestarblitz.com, pointing to the client.
- Later: accounts/cloud saves (coins are localStorage only in v1), moderation for names, server-side coin authority.

## Layout
- `shared/` — runs on both server and browser: `sim.js` (rounds/vote/hit checks/coins), `bots.js`, `nav.js`, `physics.js`, `maps.js`, `weapons.js`
- `server/index.mjs` — rooms + authoritative Sim
- `src/` — client. `avatar.js` is the Iceberg R6 rig (copied, slimmed), `input.js` has the Iceberg-style joystick, `fx.js` effects, `audio.js` synthesized sounds, `avatarHook.js` = hook for the future avatar changer.

## Live (GitHub Pages, offline bots-only)
https://iceberg-games.github.io/blue-star-blitz/ — deployed by `.github/workflows/pages.yml` on push to main. Set repo variable `VITE_WS_URL` to a wss:// server to turn on online play.

## Gore sound effects

`public/sounds/gore/*.mp3` were sliced from a 52 s gore-SFX compilation from YouTube that Colin supplied (`r6shooter-media/gore-sfx-source.wav`). `scripts/slice-gore-sfx.py` cuts it at the silences, loudness-normalizes each clip and writes `manifest.json`, which maps each sound type (hit, slice, sever, pop, grind, crush, tear, explode, splat) to its clips. This is third-party audio, so swap the files or edit the manifest to change sounds. They play only while gore is on.
