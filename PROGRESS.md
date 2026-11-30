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

## Tactical update (branch feature/tactical; NOT deployed; main = live Pages build)
Leave-off point, updated as work lands. Started 4:06 AM Phoenix, 2026-11-29.
- Done: realistic soldier model (src/soldier.js; olive multicam + plate carrier + helmet/goggles + gloves + tan boots + blue
  star patch; evil team black/charcoal + red patch), free hands, any weapon attaches; procedural walk vs run gait (arm swing,
  weight shift, knee bend), carry weight slows cadence; limp + dangling arm when wounded; static meshes merged for perf.
- Done: all guns re-modelled (src/guns.js: M9, M4 (new free default), MP5, M870, M24, M134) + knife + frag grenade tools.
  Barrel smoke wisps after firing (fx.barrelSmoke), muzzle flash/recoil/sounds kept.
- Done: war mode "Soldiers vs Evil" (MODES.war, 6v6, fixed map) on The Trenches (shared/maps.js buildTrenches: zigzag
  front + support lines, communication trenches, sally-port steps, flanking sap; bots nav the trenches at 1.3 grid).
  Visuals src/trenches.js: plank revetments, posts, sandbags, duckboards, wet mud, puddles, craters, barbed wire, pines,
  fog, overcast, rain.
- Done: first-person default (src/viewmodel.js hands + item, bob, sway, kick, sprint lower), V = third person.
- Done: Roblox-style hotbar (1-5 keys, wheel/Q, click/tap): 2 guns (two hands) + knife + frags + grab tool. Shift / RUN
  sprint; run speed depends on carried guns' weight.
- Done: locational damage (sim hitZone/_hit/_sever): head/torso lethal, arm -> unusable, drop to ONE item, leg -> limp,
  heavy gun or second hit severs (bleed-out). Knife: cuts on the part, 3 slices sever a limb/head, 4 torso kill.
  Grenades: 2 per life on the hip, bounce, blast with cover check, sever/kill. Gore toggle respected.
- Done: sandbox dummies are soldiers (shred/crush/grab/throw/clean up).
- Tests: scripts/smoke-tactical.mjs (new), plus older smoke-launch / smoke-sandbox. Demo: scripts/record-tactical-demo.mjs
  -> /workspace/r6shooter-media/tactical-demo.mp4 (frame-stepped with ?capture).
- Perf note: headless swiftshader runs war mode at ~4 fps (12 soldiers x ~54 draw calls); real GPUs are fine. Use
  ?quality=low for tests. Next perf step if needed: merge soldier parts further / LOD distant soldiers.
- 5:05 AM: gait polish (speed smoothed so remote soldiers don't pop between walk/run, cadence + stride scale with ground
  speed to cut foot sliding, arm swing scales with speed, limp hip-drop on a hurt leg). Leaving a match clears its gore.
  Bots lob frags at 9-44 units in war mode and knife at arm's length. Demo take 1: tactical-demo-take1.mp4.
- Preview: http://localhost:5301 (vite preview of dist built from feature/tactical). War mode = "SOLDIERS VS EVIL" button.
- 5:40 AM: box was replaced mid-run (node_modules, dist, /tmp, servers gone) -> npm install, playwright chromium
  reinstalled, rebuilt, preview 5301 + server 8850 restarted. Tests: smoke-tactical 20/20, smoke-sandbox 8/8 (before the
  reset); smoke-launch + smoke.mjs re-running. Demo: /workspace/r6shooter-media/tactical-demo.mp4 (36 s).

## Sandbox map + trench main game + soldier cosmetics (branch feature/sandbox-map; NOT deployed; main = live bf53648)
Started 5:24 PM Phoenix, 2026-11-29 (Colin t712u + t713u). Leave-off points:
- Plan: sandbox = a real walkable map (MODES.sandbox via LocalHost, no bots) with third person default + V/mobile VIEW,
  grab tool picks/carries/throws dummies; crusher, shredder PIT (grinder rollers, progressive feet-up grind, organs),
  TENTACLE machine (4 tentacles, voice hook public/sounds/tentacle-voice.mp3 + subtitle, tear at the waist).
  PLAY = Soldiers vs Evil on The Trenches (all modes use the trenches); avatar items remapped onto the Soldier.
- Scope checklist (5:32 PM): [A] walkable sandbox map + TP/FP + grab carry/throw  [B] crusher  [C] shredder pit grinder +
  organs  [D] tentacle machine + Colin's voice (public/sounds/tentacle-voice.mp3) synced subtitles  [E] PLAY = trench
  soldier game, all modes on trenches  [F] avatar items on the Soldier  [G] verify/restore soldier gore everywhere
  [H] spinal cord with flying head  [I] gore SFX from gore-sfx-source.wav -> public/sounds/gore/ + manifest + README
  [J] med kits + crutches (hotbar, heal times, bots)  [K] tests + demo video.
- Voice transcript (faster-whisper medium.en, word timings): 0.00-2.22 "Wait, what are you doing with me in here?" |
  2.86-4.68 "Wait, what? What am I doing?" | 5.14-5.54 "Stop!" | 6.56-7.62 "Ow, that hurts!" (8.1 s file)
- 5:33 PM more scope: [L] fall damage by height (big falls break legs)  [M] stormy dark overcast lighting, soft shadows,
  fog, wet specular, bunker lights  [N] real rain: streaks, splashes, rain ambient (muffled in bunker), puddles grow
  over the match  [O] crouch below the trench parapet (hitbox + camera), bots crouch for cover.
- 5:50 PM: [G][H] soldier gore verified in tools-gore.html (stump with bone, spinal cord on the flying head, torso
  spray + wall splatter, knife cuts, pools/drips). Preview clip: /workspace/r6shooter-media/soldier-gore-preview.mp4
  (scripts/record-gore-preview.mjs). Next: src/sandbox.js machines.
