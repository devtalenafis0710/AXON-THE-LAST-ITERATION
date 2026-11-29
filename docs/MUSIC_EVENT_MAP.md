# AXON: THE LAST ITERATION — Adaptive Music Event Map

**Phase:** `12C — Adaptive Music System`  
**Orchestrator:** `src/audio/music/MusicManager.ts` + `src/audio/music/MusicStateController.ts`

---

## 1. Strict Priority Order (Deterministic & Idempotent)

1. `CREDITS` / `ENDING` *(authorized post-Core Overload completion)*
2. `AXON_BATTLE` *(Phases 1–4 + Guardian Core synchronization)*
3. `GUARDIAN_BATTLE` / `GUARDIAN_INTRODUCTION` *(SENTINEL, MASON, PARADOX Phases 1–3)*
4. `COMBAT` *(regular enemy encounters + `5.5 s` post-combat hold hysteresis)*
5. `DETECTION` *(confirmed hostile enemy alert after `0.6 s` stabilization hysteresis)*
6. `EXPLORATION` *(active `WorldRegionId` exploration theme)*
7. `SILENT`

---

## 2. Authoritative Event Bindings

| TypedEventBus Event | MusicStateController / MusicManager Action | Transition / Stinger |
| :--- | :--- | :--- |
| `audio:initialized` | Binds music reality filter into `AudioMixer.getBusNode('MUSIC')`, preloads `exp_wake_up`, reconciles | Starts `WAKE UP` |
| `world:regionChanged` | Updates active region (`awakening-sector` .. `central-core-sector`); preloads incoming region cue | Crossfades only when no higher-priority boss/ending is active |
| `reality:changed` | Updates reality treatment (`RENDERED`: `20 kHz` LP; `DIAGNOSTIC`: `6.2 kHz` LP + subtle `PULSE` emphasis) | Vertical gain/filter ramp; **zero transport restart** (`reality:transitionRejected` ignored) |
| `enemy:detected` / `enemy:stateChanged` | Tracks hostile states (`DETECT`, `CHASE`, `TELEGRAPH`, `ATTACK`) with `0.6 s` stabilization | Vertical fade-in of `PULSE` stem on shared transport |
| `encounter:started` / `encounter:completed` | Activates `COMBAT` (`PERCUSSION` stem); starts `5.5 s` hold timer on completion before fading back | Vertical stem ramps on shared transport |
| `boss:started` / `boss:introductionCompleted` | Enters `GUARDIAN_INTRODUCTION` -> `GUARDIAN_BATTLE` (or `AXON_BATTLE` Phase 1) | Plays `stinger_guardian_intro` (Guardians); preloads `axon_architect` (AXON) |
| `boss:phaseChanged` | Guardians: vertical stems (`ESCALATION` at Phase 2, `CLIMAX` at Phase 3); AXON: beat-aligned horizontal transition (`axon-dm-116` grid!) | Plays `stinger_axon_phase` on AXON phase transitions |
| `boss:defeated` | Clears active boss, reconciles back to exploration | Plays `stinger_guardian_defeat` (Guardians) |
| `guardianCore:collected` | Preserves exploration cue | Plays `stinger_core_acquired` |
| `guardianCore:synchronized` / `synchronizationCompleted` | Raises `axon_last_iteration` vertical layers (`CONVERGENCE` at `1+`, `OVERLOAD` partial at `2`, full at `3`) | Plays `stinger_core_sync` |
| `coreOverload:ready` | Locks `OVERLOAD` stem to `1.0`; preloads `end_every_escape` | Vertical stem swell |
| `coreOverload:completed` | Fades out hostile AXON battle cue (`0.9 s`) | Plays `stinger_overload_resolution` |
| `game:completed` / `narrative:endingStarted` | Enters `ENDING` (`end_every_escape` -> `ENDING_INTRO`); driven by `GameEngine` render loop after `COMPLETED` | `1.8 s` crossfade into Ending |
| `narrative:endingCompleted` (or `ENDING_INTRO` `onended`) | Enters `CREDITS` (`CREDITS_LOOP` seamless D-major loop) | Smooth handoff without duplicating completion |
| `boss:checkpointRestored` | Cancels stale loads/stingers; resets boss music cleanly to Phase 1 (e.g., AXON -> `THE CREATOR`) | Immediate clean reset |
| `campaign:checkpointRestored` | Cancels stale transitions & encounter intensity; reconciles current region & reality | Clean state reconciliation |
| `campaign:reset` | Cancels all active sources, stingers, transitions & pins; resets transport to `WAKE UP` | Full session reset |
| `audio:adaptiveStateHint` | Consumed without re-emission or overriding higher-priority state | Zero recursion |
