# Browser Compatibility Matrix — AXON: THE LAST ITERATION

**Last Updated:** 2026-11-29  
**Host Environment:** macOS 26.6.2 (Apple Silicon `arm64`)

> **Verification Policy:** No untested browser is marked `VERIFIED`. Because automated `chrome_devtools` attachment was blocked by missing `DevToolsActivePort` (`chrome://inspect/#remote-debugging` disabled) and no Playwright package is installed, live desktop browser sessions remain `UNTESTED` pending manual desktop playtesting (`docs/MANUAL_PLAYTEST_GUIDE.md`).

| Platform & Browser | Detected Locally | WebGL / Three.js | Rapier WASM | Pointer Lock | Web Audio / MP3 | Overall Status | Notes |
|---|---|---|---|---|---|---|---|
| **Google Chrome (macOS `158.0.8127.38`)** | Yes (`/Applications/Google Chrome.app`) | `UNTESTED` | `UNTESTED` | `UNTESTED` | `UNTESTED` | **`UNTESTED`** | Primary desktop target; live attachment blocked by `DevToolsActivePort` (`QA-BLOCK-01`). |
| **Safari (macOS System)** | Yes (`/Applications/Safari.app`) | `UNTESTED` | `UNTESTED` | `UNTESTED` | `UNTESTED` | **`UNTESTED`** | Secondary macOS target; verify Pointer Lock + Web Audio unlock gesture manually. |
| **Brave Browser (macOS)** | Yes (`/Applications/Brave Browser.app`) | `UNTESTED` | `UNTESTED` | `UNTESTED` | `UNTESTED` | **`UNTESTED`** | Chromium-based; verify Brave Shields do not block local audio fetches or `localStorage`. |
| **Firefox (Desktop)** | Not installed | `UNTESTED` | `UNTESTED` | `UNTESTED` | `UNTESTED` | **`UNTESTED`** | Target desktop browser; requires manual testing on machine with Firefox installed. |
| **Microsoft Edge (Desktop / Windows)** | Not installed | `UNTESTED` | `UNTESTED` | `UNTESTED` | `UNTESTED` | **`UNTESTED`** | Target Chromium desktop browser on Windows. |
| **Mobile iOS / Android Touch Browsers** | N/A | N/A | N/A | Unsupported | N/A | **`UNSUPPORTED`** | Honest desktop-browser-only requirement displayed on Title Screen (`#title-screen .mobile-notice`). |

## Code-Level Compatibility Safeguards Implemented
- **Relative Asset Base Path (`base: './'`):** Ensures static assets, WASM chunks, and 123 audio MP3s resolve cleanly across root and nested paths.
- **Explicit WebGL Fallback Error (`RenderSystem.ts`):** Catches missing WebGL context and displays clear guidance rather than an uncaught crash.
- **Retina DPR Scaling Cap (`RenderSystem.ts`, `PerformanceConfig.ts`):** Caps WebGL backbuffer DPR (`LOW: 1.0x`, `MEDIUM/HIGH/AUTO: 1.5x`, `ULTRA: 1.75x`) to prevent excessive pixel fill load on high-DPI macOS Retina displays while leaving CSS HUD sharp.
- **Tab Visibility Pause & Clock Reset (`GameEngine.ts`):** Handles `visibilitychange` pauses cleanly with `GameLoop.resetClock()` to prevent frame spikes upon tab reactivation.
- **WebGL Context Loss Hooks (`RenderSystem.ts`):** Prevents default browser termination on `webglcontextlost`, pauses gameplay safely, and restores projection/shadows on `webglcontextrestored`.
- **Gesture-Gated AudioContext (`AudioManager.ts`):** Defers `AudioContext` creation/resume until explicit user click gesture (`NEW GAME` / `CONTINUE` / `RESUME` / UI click), satisfying Chrome and Safari autoplay policies.
- **Safe `localStorage` Access (`UserSettingsManager.ts`, `AudioSettingsManager.ts`, `DifficultyManager.ts`):** Catches private-browsing / quota exceptions and malformed JSON cleanly.
