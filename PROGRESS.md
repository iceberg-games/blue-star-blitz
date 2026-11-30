# Blue Star Blitz — progress / leave-off point

Repo: /workspace/r6shooter (branch feature/sandbox-map; main is fast-forwarded on each deploy -> GitHub Pages
https://iceberg-games.github.io/blue-star-blitz/ via the "Deploy GitHub Pages" workflow). Times: America/Phoenix.

## Live (deployed)
- 7826ca4 (8:03 PM): med kits, crutches, crawling. Backup tag backup-live-pre-medkits = 287b0f4.
- 287b0f4 (7:43 PM): stab rig, blade saw, monster cage + bunker + surgery. Backup backup-live-pre-devices = 6ab7e27.

## In progress: MEGA MACHINE (Colin t758u/t759u)
Goal: second sandbox zone (same 64x64 footprint) east of the sandbox through a gate at x=32, z=0. Glass chambers
linked by conveyors; forced follow-camera cutscene (SKIP, HUD hidden); stations hurt him slowly; finale rips all
limbs, shirt (boxers stay), hair, skull top, claw squishes the brain -> candy drops out, player walks over it to eat.
Gore off -> poof. Clean Up (X) resets. Trigger: MEGA button, throw onto LOAD pad, walk onto LOAD pad.
Files: shared/maps.js (zone boxes, SB.mega), src/mega.js (machine), src/sandbox.js (hooks), src/main.js (cutscene
camera, candy eating), src/sandboxWorld.js (ground/glass), scripts/smoke-sandbox-map.mjs (checks),
scripts/record-mega-demo.mjs (clip -> /workspace/r6shooter-media/mega-machine-demo.mp4).
Deploy: tag backup-live-pre-megamachine on origin/main, push HEAD:main, live checks (smoke-sandbox-map, live-smoke-tactical).

### Status log
- 8:55 PM: started; hair mesh exposed on Soldier (this.hair) for the hair rip.
- 9:20 PM: 10-chamber layout (SB.mega.ch, serpentine path, 3 rows in x 32..96), src/mega.js written (10 stations,
  dream set for the simulation, brain candy), hooks in sandbox.js/main.js (MEGA button, LOAD pad walk-in/throw,
  cutscene camera, SKIP, dream/glitch CSS filter, candy eat -> sim.snack + 10 s speed). scripts/smoke-mega.mjs all PASS
  (QUICK=1 skips the 100 s real-time run). Run length ~103 s.
  NEXT: look at /tmp/mega-shots, polish, run smoke-sandbox-map + smoke-sandbox, record scripts/record-mega-demo.mjs,
  commit, tag backup-live-pre-megamachine (origin/main), push HEAD:main, live checks.
- 9:25 PM: closer station cameras, brain-claw lift fix, candy lands outside the glass. Colin t763u: progress clip
  /workspace/r6shooter-media/mega-machine-progress.mp4 (MONTAGE=1 record-mega-demo: travel skipped, stations 1-6
  trimmed to 3.5 s, sim + finale full). Don't deploy until told. Then full clip (no MONTAGE) -> mega-machine-demo.mp4.
- 9:50 PM: DEPLOYED bfa1e4d to main (backup tag backup-live-pre-megamachine = 7826ca4). Pages run success; live bundle
  has the Mega Machine. Live checks: smoke-mega (QUICK) all real checks PASS, live-smoke-tactical ALL PASS;
  local smoke-sandbox-map ALL PASS. Full clip recording started: /workspace/r6shooter-media/mega-machine-demo.mp4
  (node scripts/record-mega-demo.mjs, log /tmp/rec-full.log, ~12 min).
