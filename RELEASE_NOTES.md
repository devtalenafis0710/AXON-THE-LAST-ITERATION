# Release Notes — AXON: THE LAST ITERATION `v1.0.0-rc.4`

> *Every escape has happened before.*

**Version:** `v1.0.0-rc.4` (Release Candidate 4 — UNRENDER Exclusive Limited-Energy Skill, Safe Forced Return & Reality Energy Terminals; Pending Final Manual Desktop Playtest & Public Deployment Approval)  
**Date:** `2026-11-29`

---

## What's New in `v1.0.0-rc.4`
- **Primary Rendered Reality & Exclusive `UNRENDER` Ability (`[Q]`):** Supersedes unlimited reality switching. Rendered Mode is now the primary simulation environment (Control Terminals, Ammo Supply Stations, Reality Energy Terminals, clear cover, `+15%` kinetic stability), while pressing **`[Q]`** activates **`UNRENDER`** using finite suit energy (`100` max; `3.5 / 5.0 / 6.25 per sec` across `STORY / STANDARD / HARD`; `0` passive regen) to access Diagnostic Mode. Press `[Q]` early to preserve remaining energy cleanly.
- **Anti-Embed Safety (`SAFE_RETURN_PENDING`) & Permanent World Changes:** Running out of energy while sheltered inside `RENDERED_ONLY` cover never embeds the player in solid walls — the suit safely holds Diagnostic visuals until NK-07 steps into clear space while blocking new Diagnostic Anchor exploits. Stabilized bridges, unlocked doors, and disabled shields stay permanent after returning to Rendered Mode.
- **Seven `REALITY ENERGY TERMINAL` Stations (`[E]`):** Recharges UNRENDER atomically (`2.0 s` channel -> `100%`) across all five sectors outside active Guardian encounters (walking away, pausing, dashing, or shifting cancels without partial credit).
- **Zero-Softlock Guardian Safeguards:** Active Guardian phase transitions restore bounded UNRENDER surges, and a `10.0 s` survival Boss Emergency Suit Capacitor restores `+45` energy if run completely dry mid-boss (`>= 75` energy guaranteed on campaign checkpoints, `100` on boss retry/restart).
- **Audio & HUD Upgrades:** Adds **7 UNRENDER procedural SFX** (`160` total; preserving all `83` Kokoro-82M voice MP3s and `40` soundtrack MP3s untouched) plus a dedicated `#hud-unrender-card` meter showing `%`, estimated active seconds, low/critical warnings (`<=25%` / `<=10%`), recharge progress, and `SAFE RETURN` banners.
- **Performance Optimization & Frame-Pacing Pass (`Phase 23`):** Added `AUTO` adaptive quality preset, Retina DPR caps (`1.0x`–`1.75x`), `12 → 3` pooled facility point lights, dirty-invalidated shadows, `active ∪ adjacent` sector visibility culling, sub-step `alpha` interpolation for player/machinery/AI visuals, Rapier query scratch reuse, `F3` developer telemetry overlay, and HUD compositor/DOM optimizations (`docs/PERFORMANCE_OPTIMIZATION_REPORT.md`).

## Verified Quality Gates (`v1.0.0-rc.4`)
- **TypeScript:** `0` errors (`npm run typecheck`)
- **Automated Tests:** `54 / 54` test files, `148 / 148` tests passing (`npm test`, including HARD difficulty UNRENDER E2E, Domino Causality Protocol Tests A–K, and Phase 23 optimization/benchmark coverage)
- **Audio Production Assets (Preserved Unchanged):** `83 / 83` Kokoro-82M voice MP3s `READY` + `40 / 40` original soundtrack MP3s `READY`
- **Production Bundle (`dist/`):** `228` modules built cleanly; `130` dist files (`47.74 MB`), `0` forbidden files
- **Release Package (`release/`):** `axon-the-last-iteration-v1.0.0-rc.4-web.zip` (`43.14 MB`; SHA-256 verified in `release/SHA256SUMS.txt`)

## Release Candidate Caveats
- **Desktop Browser Only:** Keyboard + Mouse + Pointer Lock + WebGL2 + Web Audio API required; mobile touch devices are unsupported.
- **Serve Over HTTP:** Always run via a static HTTP server (`npx serve .` or `npm run preview`), never via `file://`.
- **Performance & Playtest Verification Status (`PERFORMANCE VERIFICATION PENDING`):** Live Chrome/Safari WebGL2 GPU frame-pacing verification (`F3` telemetry overlay & DevTools Performance trace), subjective audio listening, and interactive full-campaign playtesting remain pending manual desktop execution before tagging `v1.0.0` (see `docs/MANUAL_PLAYTEST_GUIDE.md` and `docs/PERFORMANCE_OPTIMIZATION_REPORT.md`).
