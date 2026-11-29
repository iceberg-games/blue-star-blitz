# Blue Star Blitz (working title) — v1 progress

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
