# AXON: THE LAST ITERATION — Original Cinematic Soundtrack Guide

**Phase:** `12C — Adaptive Music System & Original Cinematic Soundtrack`  
**Total Principal Themes:** `13` (`34` synchronized stereo stems) + `6` Transition Stingers = **`40` playable runtime MP3 assets**  
**Total Unique Rendered Duration:** `1,709.86 s` (`28.50 min`)  
**Deployed Size:** `32.67 MB` (`34,254,585` bytes in `public/audio/music/`)  
**Editable Composition Sources:** `audio-production/music/compositions/*.json` + `motifs.json`

---

## 1. Original Recurring Leitmotifs

1. **AETHERION Motif (`D Dorian / D Minor -> D Major`):**
   - **Core MIDI Pitches:** `[62, 69, 65, 64, 60]` (`D4, A4, F4, E4, C4`; intervals `+7, -4, -1, -4`)
   - **Rhythm (beats):** `[1.5, 1.5, 1.0, 1.5, 2.5]` over `Dm9 -> Bbmaj7 -> Csus2 -> Asus4`
   - **Ending Resolution MIDI:** `[62, 69, 66, 69, 74]` (`D4, A4, F#4, A4, D5` — luminous D major dawn)
2. **EVE Motif (`Curiosity -> Agency -> Resolution`):**
   - **Early Incomplete MIDI:** `[65, 67, 69, 64]` (`F4, G4, A4, E4`) — appears subtly in `WAKE UP`
   - **Developed MIDI:** `[65, 67, 69, 72, 70, 69]` (`F4, G4, A4, C5, Bb4, A4`) — emerges in later sectors & AXON Phase 4
   - **Resolved Ending MIDI:** `[66, 67, 69, 74, 76, 78, 74]` (`F#4, G4, A4, D5, E5, F#5, D5`)
3. **Guardian Motif Family (Shared Structural Interval Cell `[0, +7, +6, +3]`):**
   - **SENTINEL (Access — `F# Minor`, `124 BPM`):** `[54, 61, 60, 57]` (`F#3, C#4, C4, A3`) in clipped 16th-note security arpeggios
   - **MASON (Form — `C Minor`, `96 BPM`):** `[36, 43, 42, 39]` (`C2, G2, F#2, Eb2`) in hammered low brass & industrial anvil hits
   - **PARADOX (Continuity — `E Minor/Phrygian`, `112 BPM`):** `[64, 71, 70, 67]` (`E4, B4, Bb4, G4`) in mirrored stereo canon
4. **AXON Motif (`Preservation Through Control` — Unified `D Minor`, `116 BPM` across all 4 phases):**
   - **Core MIDI Pitches:** `[50, 57, 58, 57, 55, 53, 52, 50]` (`D3, A3, Bb3, A3, G3, F3, E3, D3`)
   - **Rhythm (beats):** `[1.0, 0.5, 0.5, 1.0, 0.5, 0.5, 1.0, 3.0]` over `Dm -> Bb -> Gm -> A7 -> Dm5`
   - Integrates MASON's industrial weight in Phase 2 (`THE ARCHITECT`), PARADOX's mirrored canon in Phase 3 (`THE UNRENDERED`), and converges all motifs + EVE's motif across Guardian Core synchronization in Phase 4 (`THE LAST ITERATION`).

---

## 2. Procedural Instrument Bank (`scripts/music/instrument_bank.py`)

- **Analog Supersaw/Triangle Pad (`pad`):** 4-voice detuned stereo pad with slow pitch LFO and FFT Butterworth lowpass.
- **Synthetic Formant Choir (`choir`):** Multi-bandpass harmonic formant stack (`420–900 Hz`, `1050–1750 Hz`, `2200–3100 Hz`); zero sampled human voices.
- **Felt Cinematic Piano / Keys (`piano`):** Decaying natural-partial plucked electro-key for AETHERION and EVE motifs.
- **Crystalline FM Arpeggiator (`arp`):** Band-limited FM bell/pluck paired with tempo-synced dotted-eighth ping-pong delay.
- **Moog-Style Analog Bass (`bass`):** Sub-sine + filtered resonant sawtooth with transient punch.
- **Cinematic Synthetic Brass (`brass`):** 3-voice detuned saw/harmonic ensemble with slow bloom envelope.
- **Electronic & Industrial Percussion (`kick`, `snare`, `hat`, `metal`):** Pitch-envelope sub kick, bandpass noise+body snare, metallic hats, and inharmonic resonant foundry anvil hits.
- **Circular Wrap-Around FX (`apply_circular_fx`):** Multi-tap stereo hall reverb and dotted-eighth ping-pong delay wrapped circularly across loop boundaries so reverb/delay tails carry seamlessly across bar N -> beat 1 without clicks.

---

## 3. Complete 13-Theme + 6-Stinger Inventory

| # | Cue ID | Title | Context | Key / BPM | Bars / Loop | Stems |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `01` | `exp_wake_up` | **WAKE UP** | `awakening-sector` | D Dorian · `78 BPM` | `16` (`49.23 s`, Loop) | `ATMOSPHERE`, `MELODY` |
| `02` | `exp_initialization` | **INITIALIZATION** | `research-sector` | A Minor · `104 BPM` | `24` (`55.38 s`, Loop) | `ATMOSPHERE`, `PULSE`, `PERCUSSION` |
| `03` | `boss_sentinel` | **ACCESS DENIED** | `sentinel` (Phases 1–3) | F# Minor · `124 BPM` | `24` (`46.45 s`, Loop) | `BASE`, `ESCALATION`, `CLIMAX` |
| `04` | `exp_reconstruction` | **RECONSTRUCTION** | `structural-sector` | C Minor · `92 BPM` | `20` (`52.17 s`, Loop) | `ATMOSPHERE`, `PULSE`, `PERCUSSION` |
| `05` | `boss_mason` | **GUARDIAN OF FORM** | `mason` (Phases 1–3) | C Minor · `96 BPM` | `20` (`50.00 s`, Loop) | `BASE`, `ESCALATION`, `CLIMAX` |
| `06` | `exp_the_collapse` | **THE COLLAPSE** | `dimensional-sector` | E Phrygian/Em · `100 BPM` | `20` (`48.00 s`, Loop) | `ATMOSPHERE`, `PULSE`, `PERCUSSION` |
| `07` | `boss_paradox` | **CONTINUITY FAILURE** | `paradox` (Phases 1–3) | E Minor · `112 BPM` | `24` (`51.43 s`, Loop) | `BASE`, `ESCALATION`, `CLIMAX` |
| `08` | `exp_the_core` | **THE CORE** | `central-core-sector` | D Minor · `88 BPM` | `20` (`54.55 s`, Loop) | `ATMOSPHERE`, `PULSE`, `PERCUSSION` |
| `09` | `axon_creator` | **THE CREATOR** | `axon-phase-1` | D Minor · `116 BPM` | `20` (`41.38 s`, Loop) | `HARMONY`, `PULSE` |
| `10` | `axon_architect` | **THE ARCHITECT** | `axon-phase-2` | D Minor · `116 BPM` | `20` (`41.38 s`, Loop) | `HARMONY`, `PERCUSSION` |
| `11` | `axon_unrendered` | **THE UNRENDERED** | `axon-phase-3` | D Minor · `116 BPM` | `20` (`41.38 s`, Loop) | `HARMONY`, `PULSE` |
| `12` | `axon_last_iteration` | **THE LAST ITERATION** | `axon-phase-4` + Core Sync | D Minor · `116 BPM` | `24` (`49.66 s`, Loop) | `BASE`, `CONVERGENCE`, `OVERLOAD` |
| `13` | `end_every_escape` | **EVERY ESCAPE HAS HAPPENED BEFORE** | Ending Beats & Credits | Dm -> D Maj · `76 BPM` | `20` (`63.16 s`) + `16` (`50.53 s` Loop) | `ENDING_INTRO`, `CREDITS_LOOP` |
| `ST` | `stinger_*` (6 cues) | Guardian Intro/Defeat, Core Acquired, AXON Phase, Core Sync, Overload Resolution | Landmark Transitions | `96–120 BPM` | `2` (`4.00–5.00 s`, One-Shot) | `STINGER` (`6` files) |
