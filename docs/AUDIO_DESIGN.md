# AXON: THE LAST ITERATION — Audio Design Document

**Document ID:** `AUD-007`  
**Phase:** `00 — Production Foundation`  
**Status:** Audio Architecture & Mix Specification  

---

## 1. Web Audio API Mix Topology `[CONFIRMED / PROPOSED]`

All game audio routes through a single `AudioContext` unlocked on first user gesture (e.g., clicking `START` / entering Pointer Lock), organized into three user-controllable gain buses `[CONFIRMED]`:

```text
AudioSources
 ├── MusicBus (GainNode) ──────────┐
 ├── SfxBus (GainNode) ──[Reality  ├──▶ MasterLimiter (DynamicsCompressor) ──▶ destination
 │                        Filter]──┤
 └── DialogueBus (GainNode) ───────┘
```

- **Independent Volume Controls `[CONFIRMED]`:** `Music Volume (0–100%)`, `SFX Volume (0–100%)`, `Dialogue Volume (0–100%)` accessible from Title Settings and Pause Menu, persisted in `localStorage` `[PROPOSED]`.
- **Master Dynamics Limiter `[PROPOSED]`:** Soft compressor (`threshold -6 dB`) prevents clipping during dense boss attacks + pulse fire.
- **Ducking Rule `[PROPOSED]`:** When `DialogueBus` is active (`EVE`, `DR. MIRA SEN`, `AXON`), `MusicBus` gently ducks by `-3 dB` to `-5 dB` for vocal clarity without silencing tension.

---

## 2. Audio Pillars & Categories `[CONFIRMED]`

### 2.1 Environmental Ambience
- **Rendered Mode:** Low architectural ventilation drone, subtle electrical hum, distant spatial reverb.
- **Diagnostic Mode:** Upon pressing `Q`, a crisp `180 ms` bandpass sweep transitions ambience into an airy, telemetry-rich harmonic bed (attenuating muddy low-mids so puzzle conduits and enemy weak-point cues pop aurally `[PROPOSED]`).

### 2.2 Footsteps & Movement
- Surface-aware procedural/layered footsteps (`0.38 s` cadence `[PROPOSED]`): crisp metallic/ceramic taps in Rendered Mode, lighter synthetic grid ticks in Diagnostic Mode.
- **Jump / Land:** Subtle servo boost on takeoff; weight-scaled impact thud on landing.
- **Phase Dash (`Shift`):** Fast stereo whoosh + pitch-up phase tear (`~220 ms`), plus subtle ready-chirp when cooldown completes.

### 2.3 Weapon & Combat Effects
- **Energy Pulse Fire (`LMB`):** Punchy transient snap + descending plasma chirp (slight pitch randomization `±5%` to avoid listener fatigue).
- **Normal Hit vs. Weak-Point Crit:** Standard metallic impact vs. bright crystalline chime + sub-thump on Diagnostic weak-point hits.
- **Player Damage & Shield Break:** Low warning thud + brief high-frequency tinnitus ducking only on severe hits (`< 25 HP`).

### 2.4 Enemy Audio
- **Fragments:** Continuous localized hover whine (spatial `PannerNode`), sharp detection chirp on `ALERT`, distinct pre-shot windup hum (`350 ms` telegraph `[PROPOSED]`).
- **Wardens:** Heavy mechanical footsteps, resonant energy hum on Structural Shield, heavy metallic ricochet clang when blocked, glass/capacitor shatter when shield drops.
- **Glitch Stalkers:** Digital phase-tear stutter before spatial blink, directional arrival crackle in stereo field so players can locate flanking blinks by ear.

### 2.5 Boss Sound Design
- **SENTINEL:** Deep gate-lock hydraulic clanks, rising laser-sweep charge whine, resonant shield-break chord.
- **MASON:** Sub-bass tectonic rumbles, scraping monolith shifts, anchor-snap impacts.
- **PARADOX:** Dual-channel phase-chorus pulses, warped clock-tick percussion, spatial reality-rip sweeps.
- **AXON:** Monumental harmonic synth swells synchronized across all 4 phases.

### 2.6 Character Voice Performances `[CONFIRMED / PROPOSED]`
- **EVE:** Radio-filtered calm timbre early; warmer, cleaner stereo presence in later chapters.
- **AXON:** Deep, composed, slightly reverberant synthetic resonance.
- **SENTINEL / MASON / PARADOX:** Distinct tonal processing reflecting Access (clipped protocol), Form (sub-harmonic weight), and Continuity (stereo phase split).
- **DR. MIRA SEN:** Natural human vocal cadence with subtle archival recording hiss and soft bandpass warmth (`300 Hz – 4.5 kHz` roll-off `[PROPOSED]`).

### 2.7 Adaptive Background Music `[CONFIRMED / PROPOSED]`
State-driven multi-layer music engine synced to `GameState` & `CombatState`:
- **`EXPLORATION`:** Sparse ambient synth pads + soft rhythmic pulse (adapts subtly to `RENDERED` vs `DIAGNOSTIC`).
- **`TENSION / PUZZLE`:** Adds delicate arpeggiated diagnostic harmonic motif.
- **`COMBAT`:** Brings in driving low-end bass pulse and crisp electronic percussion.
- **`BOSS (Phases 1–4)`:** Escalating tempo/harmonic layers triggered cleanly on phase transitions, resolving into a quiet reflective motif upon Guardian Core acquisition.

---

## 3. Subtitles & Accessibility `[CONFIRMED / PROPOSED]`

- **Always-Synchronized, Non-Blocking Subtitles `[CONFIRMED]`:** Every original voice clip (`EVE`, `AXON`, `SENTINEL`, `MASON`, `PARADOX`, `DR. MIRA SEN`) is emitted through `DialogueDirector` asynchronously—voice playback must never block gameplay—and pairs with synchronized subtitles.
- **Formatting Standard `[PROPOSED]`:**
  - Speaker prefix color-coded (`[EVE]`, `[DR. MIRA SEN]`, `[AXON]`, `[SENTINEL]`).
  - Maximum 2 lines per subtitle cue (`~42–55 chars/line`), auto-chunked for longer archival logs.
  - Optional subtitle size (`Standard` / `Large`) and background contrast box in Settings.

---

## 4. Competition Build Audio Subset `[CONFIRMED]`

For the 12-hour sprint, the `AudioEngine` implements the full 3-bus mixer (`Music / SFX / Dialogue`), reality filter sweep, procedural/minimal SFX set (footsteps, dash, pulse fire/hit/crit, Fragment alert/shot, Sentinel laser/barrier/stagger, anchor activation), 2-state adaptive music (`Explore` ↔ `Boss/Combat`), and full subtitle-backed EVE + SENTINEL cues. *(Detailed asset list in [ASSET_REGISTER.md](./ASSET_REGISTER.md).)*

---

## 5. Approved & Open Audio Decisions

### Approved `[CONFIRMED]`
- **Original Voice Clips + Non-Blocking Subtitles:** Voice lines use original voice clips paired with subtitles and never block player control or simulation ticks.

### Remaining Open Decisions
1. **`[UNRESOLVED]` Pre-rendered Music Stems vs. Procedural Web Audio Sequencer:** Stems offer richer timbre (at ~3–6 MB asset cost), whereas procedural synthesis gives instant load times and zero licensing risk.
