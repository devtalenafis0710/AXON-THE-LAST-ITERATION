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


---

## 6. Phase 12A Implemented Audio Architecture `[CONFIRMED]`

Phase 12A extends the Phase 00 3-bus concept into an operational 6-channel Web Audio topology inside `src/audio/`:

- **Mixer Topology (`AudioMixer.ts`):** `MASTER` (`0.65`) governing `SFX` (`0.75`), `AMBIENCE` (`0.45`), `UI` (`0.55`), plus reserved buses `DIALOGUE` (`0.85`, Phase 12B) and `MUSIC` (`0.50`, Phase 12C), routed into a conservative `-6 dB` threshold `DynamicsCompressorNode` peak limiter. `SFX` and `AMBIENCE` pass through a reality filter transitioning smoothly between `RENDERED` (`lowpass 19.5 kHz`) and `DIAGNOSTIC` (`highpass 260 Hz`) without coloring `DIALOGUE` or `UI`.
- **Sound Generation & Caching (`ProceduralSoundFactory.ts`, `AudioBufferCache.ts`):** 134 original procedural sounds generated mathematically into reusable single-channel `AudioBuffer`s with smooth envelopes, crossfaded loop boundaries, single-use `AudioBufferSourceNode` disposal, and lazy synthesis for non-startup sounds.
- **Spatial & Ambience Subsystems (`SpatialAudioManager.ts`, `AudioOcclusionController.ts`, `AmbienceManager.ts`):** First-person `AudioListener` camera transform sync, `HRTF`/`equalpower` distance attenuation, throttled (`120 ms`) Rapier occlusion raycasts across active reality geometry, and 5 regional ambience profiles with `1.5 s` idempotent crossfading.
- **Persistence & Controls (`AudioSettingsManager.ts`, `AudioSettingsUIController.ts`):** Validated `0–100%` sliders, mute, and reset persisted cleanly in `localStorage` under `axon.audio.settings.v1`.

---

## 7. Phase 12B Character Voice Acting Architecture `[CONFIRMED]`

Phase 12B completes full character voice acting and runtime integration across `src/audio/voice/`, `src/audio/WebAudioVoiceAdapter.ts`, `public/audio/voice/`, `src/narrative/`, and `scripts/voice/`:

- **Approved Voice Cast & Pronunciation (`CharacterVoiceProfiles.ts`, `docs/VOICE_PRONUNCIATION_GUIDE.md`):** Formal voice direction, pacing arcs, and Web Audio EQ parameters for all 7 speaking entities using verified `hexgrad/Kokoro-82M v1.0` (`Apache-2.0`) English voices (`EVE: af_heart`, `AXON: bm_george`, `SENTINEL: am_fenrir`, `MASON: am_onyx`, `PARADOX: bm_fable`, `DR_MIRA_SEN: bf_emma`, `SYSTEM: af_kore`), strictly enforcing silent `NK-07` and single-pass Misaki IPA pronunciation rules (`AETHERION`, `NK-07`, `AXON`, `Dr. Mira Sen`, `RENDERER`, etc.).
- **Asset Management, Provenance & Release Gate (`VoiceAssetRegistry.ts`, `GeneratedVoiceAssetMetadata.ts`, `VoiceCoverageValidator.ts`, `scripts/voice/voice-pipeline.ts`):** Deterministic FNV-1a text-revision tracking (`textRevision`), normalized `audio/voice/<speaker>/<slug>.mp3` on-demand serving (`9.42 MB` total compressed across `83` MP3s, `611.65 s` / `10.19 min` total duration; zero MP3 bytes embedded in JS), full SHA256 & Apache-2.0 provenance in `audio-production/masters/asset-licenses.json`, and strict release gating (`npm run voice:validate:release`).
- **Caching, Playback, Ducking & UI Sync (`VoiceAssetLoader.ts`, `VoicePlaybackController.ts`, `VoicePreloadManager.ts`, `DialogueDuckingController.ts`):** Byte-bounded (`24 MB`) LRU decode cache with pinned active assets, cancellation tokens guarding async loads, true pause/resume offset continuation via fresh `AudioBufferSourceNode`s, smooth non-stacking bus ducking (`SFX -3 dB`, `AMBIENCE -6 dB`, `MUSIC -8 dB`) skipped when muted or unavailable, subtitle duration sync, Pause Archive `PLAY LOG`/`STOP` previews, and Ending skip cleanup.
- **Anti-Double-EQ Mastering:** Runtime MP3s are cleanly mastered via FFmpeg 2-pass linear `loudnorm` (`-17 LUFS / -1.0 dBTP`, `45 Hz` HP, `10/15 ms` edge fades, `44.1 kHz` mono `128 kbps` CBR) with zero character EQ baked in; live character bandpass/shelf EQ and PARADOX's `18 ms` dimensional delay run inside `VoicePlaybackController`.

---

## 8. Phase 12C Adaptive Music System & Original Soundtrack `[CONFIRMED]`

Phase 12C completes the `MUSIC` bus with an original procedural cinematic sci-fi soundtrack (`13` principal themes / `34` synchronized stereo stems + `6` transition stingers = `40` MP3 files, `32.67 MB` deployed, `1,709.86 s` / `28.50 min` total rendered duration) under `public/audio/music/` and `src/audio/music/`:

- **Centralized Orchestration (`MusicManager.ts`, `MusicStateController.ts`, `MusicTransport.ts`):** Reuses `AudioManager`'s shared `AudioContext`, connects via a lightweight music-specific reality filter (`20 kHz` Rendered / `6.2 kHz` Diagnostic, zero transport restart on `Q`) into `AudioMixer.getBusNode('MUSIC')`, and preserves existing `DialogueDuckingController` (`0.40` MUSIC ducking multiplier) without duplicating ducking or overwriting slider preferences.
- **Adaptive Layering & Beat-Aligned Transitions:** Deterministic priority resolver (`ENDING/CREDITS > AXON_BATTLE > GUARDIAN > COMBAT > DETECTION > EXPLORATION > SILENT`), detection (`0.6 s`) and post-combat (`5.5 s`) hysteresis, 3-phase Guardian vertical stems (`BASE`/`ESCALATION`/`CLIMAX`), unified `116 BPM` D-minor AXON four-phase horizontal transitions + Core Synchronization layering, and post-`COMPLETED` Ending Intro -> Credits Loop progression.
- **Resource Budgets (`MusicAssetLoader.ts`, `MusicConfig.ts`):** Separate `96 MB` byte-bounded decoded stereo music LRU cache (independent of the `24 MB` voice cache), active-cue pinning, startup preload limited to `exp_wake_up` (`1.88 MB`), and bounded sources (`<= 2` overlapping cue groups, `<= 2` concurrent stingers, `<= 8` total music sources).
