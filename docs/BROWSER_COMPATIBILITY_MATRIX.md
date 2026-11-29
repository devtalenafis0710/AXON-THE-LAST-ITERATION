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
| **Mobile iOS Safari & Android Chrome (Phones / Tablets)** | N/A | `IMPLEMENTED / UNTESTED` | `IMPLEMENTED / UNTESTED` | Not required (Touch Mode) | `IMPLEMENTED / UNTESTED` | **`PENDING DEVICE QA`** | Full multi-touch virtual joystick, camera look drag, contextual `ACT`, expandable tray, Safari `interrupted` audio resume, `100dvh` & safe-area support implemented; real physical-device verification pending. |
| **Hybrid Touchscreen Laptops** | N/A | `UNTESTED` | `UNTESTED` | Supported (Desktop) | `UNTESTED` | **`PENDING QA`** | `InputModeManager` (`AUTO`) switches seamlessly between keyboard/mouse and touch input; manual override available in Settings. |

## Code-Level Compatibility Safeguards Implemented
- **Relative Asset Base Path (`base: './'`):** Ensures static assets, WASM chunks, and 123 audio MP3s resolve cleanly across root and nested paths.
- **Unified Desktop & Touch Input (`InputManager`, `InputModeManager`, `TouchInputController`):** Capability-based detection + `AUTO / DESKTOP / TOUCH` setting; touch mode runs without Pointer Lock while preserving Pointer Lock on desktop.
- **Mobile Viewport & Safe Areas (`index.html`, `main.css`, `RenderSystem.ts`):** `viewport-fit=cover`, `100dvh`, `env(safe-area-inset-*)`, `visualViewport` resize + `orientationchange` aspect updates, and `touch-action: none` isolated to gameplay touch surfaces.
- **Explicit WebGL Fallback Error (`RenderSystem.ts`):** Catches missing WebGL context and displays clear cross-platform guidance rather than an uncaught crash.
- **Device-Aware DPR & Mobile Defaults (`RenderSystem.ts`, `PerformanceConfig.ts`):** Tighter DPR caps (`1.0x–1.5x`) and `AUTO` mobile defaults (`0.85x` scale, `512px` shadows) on primary touch devices; desktop presets (`1.0x–1.75x`) preserved.
- **Tab Visibility / Orientation Pause & Clock Reset (`GameEngine.ts`, `InputManager.ts`):** Handles `visibilitychange`, `blur`, `pagehide`, `orientationchange`, `pointercancel`, and `lostpointercapture` cleanly to prevent stuck inputs or frame spikes.
- **Safari & Mobile Web Audio Resilience (`AudioContextController.ts`, `AudioManager.ts`):** Defers `AudioContext` creation/resume until explicit user gesture, handles iOS Safari `'interrupted'` state, and suspends/resumes cleanly on `visibilitychange` / `pagehide` / `pageshow`.
- **Safe `localStorage` Access (`UserSettingsManager.ts`, `AudioSettingsManager.ts`, `DifficultyManager.ts`):** Catches private-browsing / quota exceptions and malformed JSON cleanly.
