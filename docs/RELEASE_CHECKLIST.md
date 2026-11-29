# Release Checklist — AXON: THE LAST ITERATION (`v1.0.0-rc.4`)

## Automated Engineering Gates (Verified 2026-11-29)
- [x] `UNRENDER` exclusive limited-energy simulation ability (`src/reality/Unrender*`), `SAFE_RETURN_PENDING` anti-embed protection, `7` Rendered-Mode `REALITY ENERGY TERMINAL` kiosks, Guardian phase surges & `10.0 s` emergency capacitor, `#hud-unrender-card`, and `7` UNRENDER SFX implemented
- [x] `npm run voice:validate:release` — **PASS** (`83 / 83 READY`, Apache-2.0, SHA256 & script revision verified; zero assets regenerated)
- [x] `npm run music:validate:release` — **PASS** (`40 / 40 READY`, original procedural score, SHA256 & loop aligned; zero assets regenerated)
- [x] `npm run typecheck` — **PASS** (`0` TypeScript errors)
- [x] `npm test` — **PASS** (`52 / 52` test files, `138 / 138` tests passing; all 133 baseline tests preserved + 5 new Phase 21 UNRENDER, safety-return, station, checkpoint & HARD full-campaign E2E tests)
- [x] `npm run build` — **PASS** (`222` modules, 3-chunk split, `sourcemap: false`, `base: './'`)
- [x] `npm run release:validate-dist` — **PASS** (`130` dist files, `47.69 MB`, `0` forbidden dev files, `docs/RELEASE_ASSET_MANIFEST.json` updated)
- [x] `npm run release:package` — **PASS** (`release/axon-the-last-iteration-v1.0.0-rc.4-web.zip` `43.13 MB`, `unzip -t` clean, `SHA256SUMS.txt` generated)
- [x] All 160 procedural Web Audio SFX verified finite, non-silent, safe-peak PCM
- [x] All 7 AETHERION Reality Energy Terminals verified collision-free in Rapier `RENDERED` and `DIAGNOSTIC` worlds across all 5 sectors
- [x] [UNRENDER_SKILL_IMPLEMENTATION_REPORT.md](./history/UNRENDER_SKILL_IMPLEMENTATION_REPORT.md), [CHANGELOG.md](../CHANGELOG.md), [RELEASE_NOTES.md](../RELEASE_NOTES.md), [README.md](../README.md), and all design/architecture/balancing docs updated

## Manual Pre-Public-Release Gates (Required Before Tagging `v1.0.0`)
- [ ] Run `npm run preview` and open `http://localhost:4173` in **Google Chrome (macOS)** and **Safari (macOS)**; confirm `0` console/network errors and clean MIME types.
- [ ] Complete full manual desktop playtest checklist in [MANUAL_PLAYTEST_GUIDE.md](./MANUAL_PLAYTEST_GUIDE.md) covering `UNRENDER` energy drain/conservation, `SAFE_RETURN_PENDING`, `7` Reality Energy Terminals (`[E]`), `AETHER P-01` & `AETHER AK-47` optics, SENTINEL unlock, `Left Ctrl` crouch, and dynamic shadows (`DEF-V01`).
- [ ] Record real GPU FPS, median/p95 frame time, and draw calls in [PERFORMANCE_BENCHMARKS.md](./PERFORMANCE_BENCHMARKS.md) and update [BROWSER_COMPATIBILITY_MATRIX.md](./BROWSER_COMPATIBILITY_MATRIX.md).
- [ ] Perform subjective full-mix listening verification (160 SFX + Ambience + 83 Voice Lines + 40 Adaptive Music assets + dialogue ducking headroom).
- [ ] Run `npm audit --omit=dev` on a networked workstation to verify zero high/critical production advisories.
- [ ] Confirm creator's preferred public credit name and choose/add a root `LICENSE` file if open-source distribution is desired.
- [ ] Capture actual desktop gameplay screenshots for `README.md` (optional visual showcase).
- [ ] Review and commit local changes via GitHub Desktop, push to `origin/main`, deploy preview, and authorize public production release.
