# Accessibility Guide — AXON: THE LAST ITERATION

## 1. Supported Accessibility Features
All accessibility preferences are managed by `UserSettingsManager` and persisted locally in browser storage (`axon.ui.settings.v1`) with safe clamping and malformed-data recovery:

| Setting | Default | Behavior |
|---|---|---|
| Subtitles Enabled | `true` | Toggles color-coded speaker subtitles (`SubtitleController`) |
| Compact Subtitles | `true` | Uses compact max-2-line bottom-centered pill sizing (`<= 560px` desktop, responsive mobile wrap) without truncating text |
| Show Speaker Name | `true` | Shows or hides the speaker attribution label on subtitles while keeping speech clear |
| Subtitle Size | `STANDARD` | Switches between `STANDARD` and `LARGE` typography |
| Subtitle Backdrop Opacity | `72%` (`0.45`–`0.98`) | Sets `--subtitle-bg-opacity` CSS variable on `#subtitle-panel` |
| High-Contrast UI & Borders | `false` | Applies `body.a11y-high-contrast` for high-opacity panels, brighter cyan borders, and pure-white body contrast |
| Reduced Motion | `false` | Applies `body.a11y-reduced-motion`, suppresses rapid Reality/Dash FOV pulses in `SceneManager`, attenuates animated facility drift and viewmodel bob/sway, and switches Cinematic End Credits to a static paginated reader (`PREV`/`NEXT`) |
| Reduced Camera Shake | `false` | Suppresses dash/transition camera FOV impulses |
| Reduced Screen Flash | `false` | Applies `body.a11y-reduced-flash` and attenuates peak combat beam/burst/ring flash opacity in `CombatEffectsManager` |
| Desktop Key & Mouse Bindings | Standard defaults | Customizable Primary/Secondary keyboard & mouse bindings (`SETTINGS → CONTROLS`), conflict protection, and full reset |
| Touch Layout Customization | Right-Handed defaults | Visual drag-and-drop touch editor for separate Portrait/Landscape layouts, Left/Right-Handed mirroring, `>=44px` sizing, opacity, and tray visibility |
| Invert Vertical Look (Y-Axis) | `false` | Inverts mouse & touch vertical pitch delta in `PlayerController.applyLookDelta()` |
| Mouse / Touch Sensitivity | `1.00x` (`0.20x`–`2.50x`) | Scales desktop Pointer Lock and touch-drag camera look speeds independently |
| Input Mode Preference | `AUTO` | Switches automatically between `DESKTOP` and `TOUCH`, or forces either mode manually |
| HUD Display Mode | `MINIMAL` | Selects `MINIMAL` (clean gameplay), `DETAILED` (full telemetry), or `IMMERSIVE` (critical warnings/prompts only) |

## 2. Keyboard Focus & Modal Navigation
- Every interactive button, `<select>`, and `<input>` renders a high-visibility `:focus-visible` outline (`2px solid #48D7F2`).
- Pressing `Escape` while any sub-modal (`SETTINGS`, `RESEARCH JOURNAL`, `HOW TO PLAY`, `CREDITS`, `CONFIRM`) is open closes the modal cleanly before returning focus to the parent screen.
- Audio controls remain accessible under the unified `SETTINGS → AUDIO` tab with independent Master, SFX, Ambience, Interface, Voice & Dialogue, and Adaptive Music sliders plus Mute All and Reset Audio.
