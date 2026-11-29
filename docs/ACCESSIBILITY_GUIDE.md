# Accessibility Guide — AXON: THE LAST ITERATION

## 1. Supported Accessibility Features
All accessibility preferences are managed by `UserSettingsManager` and persisted locally in browser storage (`axon.ui.settings.v1`) with safe clamping and malformed-data recovery:

| Setting | Default | Behavior |
|---|---|---|
| Subtitles Enabled | `true` | Toggles color-coded speaker subtitles (`SubtitleController`) |
| Subtitle Size | `STANDARD` | Switches between `STANDARD` and `LARGE` typography |
| Subtitle Backdrop Opacity | `88%` (`0.45`–`1.00`) | Sets `--subtitle-bg-opacity` CSS variable on `#subtitle-panel` |
| High-Contrast UI & Borders | `false` | Applies `body.a11y-high-contrast` for high-opacity panels, brighter cyan borders, and pure-white body contrast |
| Reduced Motion | `false` | Applies `body.a11y-reduced-motion`, suppresses rapid Reality/Dash FOV pulses in `SceneManager`, and attenuates animated facility drift and viewmodel bob/sway |
| Reduced Camera Shake | `false` | Suppresses dash/transition camera FOV impulses |
| Reduced Screen Flash | `false` | Applies `body.a11y-reduced-flash` and attenuates peak combat beam/burst/ring flash opacity in `CombatEffectsManager` |
| Invert Vertical Look (Y-Axis) | `false` | Inverts mouse pitch delta in `PlayerController.applyLookDelta()` |
| Mouse Sensitivity | `1.00x` (`0.20x`–`2.50x`) | Scales pointer-lock look speed |

## 2. Keyboard Focus & Modal Navigation
- Every interactive button, `<select>`, and `<input>` renders a high-visibility `:focus-visible` outline (`2px solid #48D7F2`).
- Pressing `Escape` while any sub-modal (`SETTINGS`, `RESEARCH JOURNAL`, `HOW TO PLAY`, `CREDITS`, `CONFIRM`) is open closes the modal cleanly before returning focus to the parent screen.
- Audio controls remain accessible under the unified `SETTINGS → AUDIO` tab with independent Master, SFX, Ambience, Interface, Voice & Dialogue, and Adaptive Music sliders plus Mute All and Reset Audio.
