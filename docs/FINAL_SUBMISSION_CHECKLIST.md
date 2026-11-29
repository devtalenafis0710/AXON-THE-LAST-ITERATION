# FINAL SUBMISSION CHECKLIST

**Project:** AXON: THE LAST ITERATION  
**Version:** `v1.0.0-rc.4`  
**Competition:** OUT OF BOUNDS — Web Game Development Hackathon (Code Variant, 29 November 2026)  
**Target Submission Window:** `9:00 PM IST` conservative target (`9:30 PM IST` hard deadline)  
**Overall Readiness Status:** **`RELEASE CANDIDATE`**

---

## 1. Submission Form Metadata (Confirm Before Submitting)

| Field | Current Value / Status | Action Required |
| --- | --- | --- |
| **Game Title** | AXON: THE LAST ITERATION | Ready |
| **Tagline** | *Every escape has happened before.* | Ready |
| **Special Mechanism Path** | Path A — *The Domino Protocol* (**THE CAUSALITY PROTOCOL**) | Ready |
| **Repository Owner / Author Handle** | `nafisdevtale` | Confirm exact full name(s) & team member list on form (never auto-inferred) |
| **GitHub Repository URL** | `https://github.com/nafisdevtale/AXON-THE-LAST-ITERATION` | Verify public visibility |
| **Latest Pushed Commit URL** | `https://github.com/nafisdevtale/AXON-THE-LAST-ITERATION/commit/<FINAL_PUSHED_SHA>` | Currently `53da469` on `origin/main`; replace with new HEAD SHA after pushing final audit commits |
| **Publicly Hosted Game URL (HTTPS)** | **`PENDING`** | Deploy via Vercel (`vercel --prod`) and test in incognito before pasting URL |

---

## 2. Pre-Submission Engineering Verification

- [x] **TypeScript Compilation:** `npm run typecheck` — `0` errors
- [x] **Automated Test Suite:** `npm test` — `53/53` files, `141/141` tests passing, `0` skipped (`5.46s`)
- [x] **Path A Special Mechanism (`Tests A–K`):** `3/3` test blocks passing in `tests/Phase22DominoCausalityProtocol.test.ts` (including Rapier wall LOS check & `1.1 s` shuttle-to-gate synchronization)
- [x] **Voice Assets (`83/83` READY):** `npm run voice:validate:release` — `PROVISIONAL=0, MISSING=0, STALE=0, INVALID=0` (`100%` coverage)
- [x] **Music Assets (`40/40` READY):** `npm run music:validate:release` — `PROVISIONAL=0, MISSING=0, STALE=0, INVALID=0` (`100%` coverage)
- [x] **Production Bundle:** `npm run build` — `225` modules transformed (`dist/index.html 37.21 kB`, `vendor-three 549.02 kB`, `index.js 951.71 kB`, `vendor-rapier 4,332.81 kB`)
- [x] **Dist Validation:** `npm run release:validate-dist` — `130` files (`47.72 MB`), `0` forbidden files, SHA256-verified against updated `docs/RELEASE_ASSET_MANIFEST.json`
- [x] **Web Release ZIP Package:** `npm run release:package` — `release/axon-the-last-iteration-v1.0.0-rc.4-web.zip` (`43.13 MB` / `45,227,995` bytes; `unzip -t` clean; SHA256 `620b93619649e1303b007a8c73dd3d427f7293a89bac1ce649361483e55fb304`)
- [x] **Documentation & Disclosures:**
  - `README.md` rewritten with 29 competition/judge/player sections & AI Transparency statement
  - `DOMINO_PROTOCOL_IMPLEMENTATION_REPORT.md` updated with post-15:00 IST timeline & verified audit fixes
  - `THIRD_PARTY_NOTICES.md` & `docs/ASSET_LICENSING_REPORT.md` reconciled to `v1.0.0-rc.4`
  - `26` historical milestone logs organized in `docs/history/`, `41` preview MP3s untracked cleanly (`590 -> 549` baseline tracked files prior to adding 3 final audit reports)
  - Zero secrets/tokens in tracked files; host path in `docs/BUG_TRACKER.md:79` sanitized

---

## 3. Manual Owner Gates Required to Transition `RELEASE CANDIDATE` → `RELEASE READY`

- [ ] **Dependency Security Audit (Online):** Run `npm audit --omit=dev` (failed offline with `ENOTFOUND registry.npmjs.org`).
- [ ] **Commit & Push Audit Changes:** Group changes logically (`fix(gameplay): ...`, `chore(repo): ...`, `docs: ...`, `chore(release): ...`) and run `git push origin main`.
- [ ] **Verify Remote CI Workflow:** Confirm GitHub Actions `ci-release-validation.yml` passes completely on the newly pushed commit SHA.
- [ ] **Deploy to Public HTTPS Host (Vercel):** Publish via Vercel CLI or connected Git integration and confirm `https://` endpoint serves `dist/` with CSP headers.
- [ ] **Desktop Browser Incognito Playtest (Chrome / Safari):**
  - Confirm game boots cleanly without WebGL/WASM console errors
  - Confirm Pointer Lock engagement, HUD scaling, weapon switching, UNRENDER toggle, and audio ducking/playback
  - Confirm **THE CAUSALITY PROTOCOL** terminal LOS obstruction, shuttle transit, and synchronized gate unlock in live 3D gameplay
- [ ] **Submit Official Hackathon Form:** Submit GitHub repo URL, exact final pushed commit URL, live HTTPS URL, and confirm author/team details before **9:00 PM IST** (hard cutoff **9:30 PM IST**).
