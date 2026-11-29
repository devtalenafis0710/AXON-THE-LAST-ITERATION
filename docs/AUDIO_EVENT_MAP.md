# AXON: THE LAST ITERATION — Audio Event Map

**Phase:** `12A — Audio Engine and Sound Design`  
**Router:** `src/audio/AudioEventRouter.ts`

---

## 1. Authoritative Event Routing Table

| Engine Event / Hook | Sound ID(s) Played | Channel | Spatial | Deduplication / Ownership Policy |
| :--- | :--- | :--- | :--- | :--- |
| `PlayerController` grounded displacement | `player.footstep.metal`, `.composite`, `.industrial`, `.diagnostic` | `SFX` | No | Driven by collision-resolved XZ displacement while grounded & !dashing |
| `dash:started` | `player.dash.start` + loop `player.dash.active` | `SFX` | No | Owner `player`; loop cancelled cleanly on `dash:ended` |
| `dash:blocked` / `dash:ended` / `dash:ready` | `player.dash.blocked` / `.end` / `.ready` | `SFX` | No | Repeat interval throttled |
| `reality:changed` | `reality.shift.diagnostic` / `reality.shift.rendered` + `AudioMixer` filter ramp | `SFX` / `AMBIENCE` | No | Fires post-validation only; DIALOGUE & UI bypass filter |
| `reality:transitionRejected` | `reality.shift.rejected` | `SFX` | No | Rejected transition never alters active reality audio profile |
| `anchor:targeted` / `anchor:activated` / `anchor:actionCompleted` | `anchor.targeted`, `anchor.materialize`/`.translate`/`.unlock`/`.shieldDisabled`, `anchor.completed` | `SFX` | Yes | Owner `anchor:<id>`; Diagnostic first target emits `reality.structure.discovered` |
| `arena:structureTransformStarted/Completed/Blocked` | `env.structure.moveStart`, loop `.moveLoop`, `.moveComplete`, `.blocked` | `SFX` | Yes | Owner `struct:<id>`; loop stopped on completion/block/checkpoint |
| `puzzle:progressChanged` / `puzzle:completed` | `puzzle.progress`, `puzzle.completed` | `SFX` | No | Only emits `puzzle.progress` on `ACTIVE` step advancement |
| `combat:pulseFired` / `combat:miss` | `combat.pulse.fire`, `combat.pulse.impact` | `SFX` | Mixed | Spatial impact emitted on geometry hit |
| `combat:damageApplied` / `combat:damageBlocked` | `combat.hit.normal`, `.weakPoint`, `.shieldBlocked`, `.realityBlocked` | `SFX` | Yes | Distinct critical vs blocked feedback |
| `combat:targetDestroyed` | `combat.target.destroyed` | `SFX` | Yes | Deduplicated for `ENEMY` targets (`enemy:defeated` owns enemy death SFX) |
| `combat:playerDamaged` / `health:changed` / `combat:playerDefeated` | `player.damage.hit`, `.immune`, `player.health.low`, `player.health.defeat` | `SFX` | No | Low-health `<= 25` edge-triggered + cooldown; stops hostile loops on defeat |
| `enemy:spawned/detected/stateChanged/attackStarted/shieldDisabled/realityChanged/defeated/removed` | `enemy.<fragment|warden|stalker>.*` | `SFX` | Yes | Owner `enemy:<enemyId>`; loops/emitters purged immediately on defeat/removal |
| `encounter:started/completed/reset` | `encounter.activated`, `encounter.completed` | `SFX` | No | Clears `ENEMY` owned sounds on reset |
| `boss:started/phaseChanged/abilityStarted/shieldChanged/staggered/defeated` | `boss.<sentinel|mason|paradox|axon>.*` | `SFX` | Yes | Owner `boss:<bossId>`; covers all 4 bosses & all 13 canonical phases |
| `guardianCore:available/collected` / `progression:centralCoreAuthorized` | `guardian.core.available`, `.collected.1..3`, `progression.central.authorized` | `SFX` | Mixed | Distinct variation across Core 1, 2, and 3 |
| `guardianCore:synchronized/synchronizationCompleted` / `coreOverload:*` | `boss.axon.coreSync`, `.allSynced`, `.coreOverloadReady`, `.coreOverloadActivate`, `.coreOverloadRelease` | `SFX` | Mixed | Core Overload completion silences hostile audio without stopping ending cues |
| `world:regionChanged` | Region crossfade across `awakening`, `research`, `structural`, `dimensional`, `central-core` | `AMBIENCE` | Mixed | Idempotent same-region guard; stops faded-out region loops |
| `chapter:started` / `objective:completed` / `campaign:checkpoint*` | `campaign.chapter.started`, `.objective.completed`, `.checkpoint.saved`, `.checkpoint.restored` | `SFX` | No | Required objective prioritization |
| `archive:*` / `dialogue:line*` / `narrative:ending*` | `narrative.archive.*`, `.channel.eve`, `.channel.axon`, `.ending.transition`, `.credits.transition` | `UI` | No | Ambience/Music duck softly during active dialogue |
| Pause / Buttons / Audio Settings | `ui.button.activate`, `.selection.valid`, `.pause.open`, `.pause.resume`, `.settings.confirm` | `UI` | No | Pause keeps UI channel active while silencing gameplay SFX/Ambience |
| Adaptive Music Readiness Hooks | `audio:adaptiveStateHint` (`EXPLORATION`, `ENEMY_DETECTED`, `COMBAT`, `GUARDIAN_INTRO`, `GUARDIAN_BATTLE`, `BOSS_PHASE_TRANSITION`, `FINAL_BOSS`, `ENDING`, `CREDITS`) | `MUSIC` (12C) | No | Read-only event hook prepared for Phase 12C |
