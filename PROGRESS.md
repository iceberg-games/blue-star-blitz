# Blue Star Blitz — progress

Folder: /workspace/r6shooter (local git). See README.md for run/hosting.

## Done (v1)
- Shared authoritative Sim (server + offline): FFA rounds, map vote (2 of 3 maps; humans decide, bots break ties), round timer, kill limit 25, respawns w/ spawn protection, one-shot kills, server-side ray hit checks (rate limit, origin check, pellet cap, anti-teleport), gold coin pickups + coins dropped by fallen players.
- Bots: personalities, nav grid + A*, FOV/LOS vision, hearing gunfire, reaction delay, imperfect aim that settles, strafing, jumping, cover-seeking, hunting last known position, coin grabbing, unstick logic.
- Node ws server (server/index.mjs): public rooms (8 humans max, bot fill to 6), 60 Hz sim, 20 Hz snapshots, /health, can serve dist/.
- Client: menu (Play/Shop/Settings) with 3D avatar, shop (5 guns: pistol free, SMG 150, shotgun 300, sniper 500, minigun 900), settings (name, sensitivity, volume, graphics, invert, FPS), vote screen, HUD (timer, kills, coins, mini board, Tab scoreboard, kill feed, coin popups), results screen, pause.
- R6 avatar copied from Iceberg; arms raised two-handed holding the gun; recoil arm/gun kick; nameplates.
- Weapons: per-gun recoil (camera kick + arm kick), synthesized sound per gun, animated muzzle flash particles + tracers + impact dust, sniper right-click scope, minigun spin-up + motor sound + small push-back.
- Hit FX per Colin: spiky crimson splatter bursts (modeled on his Roblox reference), sequential bursts + drips along the ragdoll fall, dark red floor drip cylinders, all fade in ~5 s. Ragdoll (tip-over + floppy limbs).
- Mobile: joystick, drag-to-look, SHOOT, ZOOM (sniper), JUMP, GUN switch, scoreboard button.
- Offline fallback when the server is unreachable.
- Tests: `scripts/smoke.mjs` ALL PASS (menu→vote→round w/ bots→kill+coins→shop buy→persist; mobile viewport; 2-client MP kill on local server).
- Effects demo: /workspace/r6shooter-media/effects-demo.mp4 (scripts/record-demo.mjs). Smoke screenshots in /workspace/r6shooter-media/smoke/.

## Running in the background (box)
- Preview: http://localhost:5301 (vite preview of dist/) — open in box Chrome
- Game server: ws://localhost:8850 (default settings, log /workspace/r6shooter-media/server.log)
- Test server: ws://localhost:8851 (BOTFILL=0, fast vote) for smoke tests

## Next / ideas
- Colin to pick the final name. Avatar changer (hook in src/avatarHook.js). Real ragdoll physics if wanted. Server-side coin authority + accounts.
- Lag compensation (rewind) for hits; client prediction smoothing for remote players; more maps; sounds polish; aim assist on mobile.

## Launch update (local only, NOT pushed/deployed; Early Access on GitHub Pages unchanged)
- Content warning screen on first load ("Warning: this game contains some gore and blood"), remembered in localStorage.
- Gore toggle in Settings (ON by default). Off = no blood, no cuts, no chunks; shredder/crusher just poof dummies away.
- Matchmaking bar at the bottom of the menu: 1v1, 2v2, Free-for-all (main). 1v1/2v2 queue with real players online, fall back to bots after QUEUE_WAIT (default 8 s). Teams (blue/red), no friendly fire, team score HUD, team-colored nameplates, team winner on results.
- Private servers: create (mode, map or vote, bots on/off) -> 5-char code shown in HUD; friends join by code; errors for bad/full codes.
- Username change in Settings, filtered (bad words incl. leetspeak/squashed, phone/email/address-like info), server re-checks, persists, shows to others live.
- Avatar editor (Colors, Shirts, Pants, Hats, Accessories, Gun charms) via src/avatarHook.js; synced to other players live (server validates ownership).
- Shop tabs: Guns, Gun charms, Hats, Accessories, Shirts, Pants (thumbnails rendered in 3D). Charms dangle on the side of the gun with swing physics, visible to everyone.
- Server: lag compensation (1 s position history, rewinds up to 300 ms to the shooter's view time), server-checked coins + purchases via HMAC-signed wallets (no database; first link imports up to 500 local coins, offline earnings capped at 300).
- Headshots + hit zones (top of head, lower arms, lower legs). Stylized blocky cuts matching half-head-ref.jpg: shortened block, pale pink flesh cap with dark red rim, drips running down the sides, droplets spraying. Same cap on arm/leg cuts and on the piece that falls off. Directional blood bursts, spreading pools, wall/floor splatter decals. Kill feed headshot icon. Head-swap hook: public/models/head-gore.glb used on headshot kills if the file exists.
- Sandbox (menu -> SANDBOX): +DUMMY, SHREDDER (dummies chopped into small capped blocky chunks, heavy blood, pools, decals), CRUSHER (press slams, body flattens, heavy bleeding, big pool), CLEAN UP, EXIT. Drag to orbit.
- Wake-up UX for sleeping free servers: "Waking up the server… (try n of 8)" + "Play offline with bots" button.

### Tests (all pass, Nov 29 ~3:45 AM MST)
- scripts/smoke-launch.mjs: 25/25 (warning, gore toggle, name filter + persist + seen by other client, 1v1 two-client match, avatar sync + live change, charm on gun seen by other client, 2v2 bot fill + team HUD, private room by code + host map, server-checked buy, shredder/crusher/clean up, gore-off poof, no page errors). Screens: /workspace/r6shooter-media/launch-shots/
- scripts/smoke.mjs (v1 regression): see final report.
- Demo video: /workspace/r6shooter-media/launch-demo.mp4 (20.5 s; scripts/record-launch-demo.mjs + demo2.html). Contact sheet: launch-demo-contact.png. Cut look sheet: wound-looks.png.

### Hosting recommendation (no account created, nothing spent)
- Render free web service: $0. Needs a Render account (GitHub sign-in works, no card needed). Supports WebSockets + TLS (wss://). Sleeps after 15 min with no HTTP requests or WebSocket messages, wakes in about 1 min on the next request (the client already pokes /health and retries with a "Waking up the server" screen). 750 free instance hours per month per workspace, enough for one service running all month. Without a card, going over the bandwidth allowance suspends it until next month (no surprise bill). Set WALLET_SECRET as an env var so coins survive restarts.
- Others: Fly.io has no free tier for new accounts (card + pay as you go). Glitch stopped hosting projects in 2025. Deno Deploy / Cloudflare Workers would need the 60 Hz room loop ported to Durable Objects (a big rewrite). Always-on paid option: Render Starter about $7/month.
- Client stays on GitHub Pages, built with VITE_WS_URL=wss://<service>.onrender.com.
- Sandbox additions (3:50 AM): + STILL DUMMY / + MOVING DUMMY (moving ones wander around the yard). Grab tool with mouse and touch: press on a dummy to pick it up, drag to carry, let go to throw. Letting go over the shredder drops it in (chopped); landing on the crusher plate triggers the press. Hard throws splat blood on landing. Test: scripts/smoke-sandbox.mjs, 8/8 pass (mouse + touch).
