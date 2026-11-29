# Deployment & Rollback Guide — AXON: THE LAST ITERATION

**Release Candidate:** `v1.0.0-rc.4`  
**Hosting Model:** 100% Static Browser Application (zero backend servers, zero databases, zero runtime API keys)

---

## 1. Static Hosting Configuration: Vercel
The repository includes a pre-validated [vercel.json](../vercel.json) configured for zero-config static deployment:
- **Framework Preset:** Vite
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Node.js Version:** `22.x`
- **Distribution Footprint:** `130` files (~`47.72 MB` total; `83` voice + `40` music MP3s are streamed on demand with byte/count-bounded LRU caching, not preloaded in full).

### Configured Caching Policy (`vercel.json`)
| Path Pattern | `Cache-Control` | Rationale |
|---|---|---|
| `/assets/(.*)` | `public, max-age=31536000, immutable` | Content-hashed Vite JS/CSS chunks (`index-*.js`, `vendor-three-*.js`, `vendor-rapier-*.js`). |
| `/audio/(.*)` | `public, max-age=3600, must-revalidate` | Non-hashed runtime MP3s revalidate cleanly so manifest/audio updates stay synchronized. |
| `/index.html` | `public, max-age=0, must-revalidate` | Ensures browsers always pick up fresh hashed asset references immediately after deploy. |

### Configured Security Headers (`vercel.json`)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Content-Security-Policy`: Allows `'self'`, `'wasm-unsafe-eval'` (required for Rapier 3D WASM), `'unsafe-inline'` styles, `blob:`/`data:` for CanvasTextures & Web Audio decoding, while blocking external scripts, objects, and clickjacking (`frame-ancestors 'none'`).
- *Note:* Cross-origin isolation (`COOP`/`COEP`) is intentionally omitted because Rapier compat single-threaded WASM does not require `SharedArrayBuffer`.

---

## 2. Portable Hosting Alternatives
Because `vite.config.ts` uses `base: './'`, the `dist/` folder (or extracted `release/axon-the-last-iteration-v1.0.0-rc.4-web.zip`) deploys identically to:
- **Cloudflare Pages / Netlify:** Build command `npm run build`, output directory `dist`.
- **GitHub Pages:** Deploy `dist/` to `gh-pages` branch; relative `./` asset URLs resolve cleanly under subpaths.
- **Local HTTP Verification:** Extract the release ZIP and run `npx serve .` or `python3 -m http.server 4173`. **Never open `index.html` over `file://`.**

---

## 3. Authorized Deployment Workflow
1. Push approved commits to `https://github.com/nafisdevtale/AXON-THE-LAST-ITERATION` (`main` branch) and verify the `Release Validation CI` GitHub Action is green.
2. Import/deploy the repository on Vercel (Framework: Vite, Output: `dist`, Node `22.x`).
3. Verify the live HTTPS URL in an incognito/signed-out desktop browser: loading stages, `UNRENDER`, both Causality Protocol outcomes, pause, audio unlock, zero console/network errors, and restart.
4. Update the `Live Playable Game` section of `README.md` and `docs/FINAL_SUBMISSION_CHECKLIST.md` with the verified public HTTPS URL.

---

## 4. Rollback Strategy
1. **Identify Deployed Release:** Check the Git commit SHA in the Vercel dashboard and verify `RELEASE_ASSET_MANIFEST.json` / Credits version string (`v1.0.0-rc.4`).
2. **Instant Platform Rollback (Vercel):** Open Deployments in Vercel, select the previous verified green deployment, and click **Promote to Production** / **Rollback**.
3. **Rebuild From Known-Good Source Revision:**
   ```bash
   git checkout <known-good-tag-or-sha>
   npm ci
   npm run voice:validate:release
   npm run music:validate:release
   npm run typecheck && npm test && npm run build
   npm run release:validate-dist
   ```
4. **Post-Rollback Verification:** Confirm HTTP `200 OK` on `/index.html`, hashed JS/CSS chunks, and sample `/audio/voice/*.mp3` + `/audio/music/*.mp3`, zero browser console errors, and clean spawn into Containment Wing NK-07.
