# AXON: THE LAST ITERATION — Sound Effects Catalog

**Phase:** `12A + v1.0.0-rc.2 Gameplay Expansion + v1.0.0-rc.3 Two-Weapon & Crouch Expansion`  
**Registered Sound Definitions:** 153  
**Regional Ambience Profiles:** 5  
**Estimated Buffer Footprint (@ 44.1 kHz Mono Float32):** ~17.7 MB (including 7 jump/landing/healing + 12 weapon/crouch/terminal definitions)

---

## 1. Procedural Sound Inventory

| Sound ID | Category | Channel | Trigger Event | Spatial | Looping | Duration | Ownership | Priority | Provenance |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `player.footstep.metal` | `PLAYER` | `SFX` | PlayerController grounded step on metal facility surface | No | No | 0.11s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.footstep.composite` | `PLAYER` | `SFX` | PlayerController grounded step on composite corridor surface | No | No | 0.10s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.footstep.industrial` | `PLAYER` | `SFX` | PlayerController grounded step on heavy industrial platform | No | No | 0.13s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.footstep.diagnostic` | `PLAYER` | `SFX` | PlayerController grounded step on Diagnostic materialized structure | No | No | 0.09s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.dash.start` | `PLAYER` | `SFX` | dash:started | No | No | 0.22s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.dash.active` | `PLAYER` | `SFX` | dash:started active traversal loop | No | Yes | 0.35s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.dash.blocked` | `PLAYER` | `SFX` | dash:blocked | No | No | 0.18s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.dash.end` | `PLAYER` | `SFX` | dash:ended | No | No | 0.16s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.dash.ready` | `PLAYER` | `SFX` | dash:ready | No | No | 0.14s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.damage.hit` | `PLAYER` | `SFX` | combat:playerDamaged (unblocked) | No | No | 0.22s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.damage.immune` | `PLAYER` | `SFX` | combat:playerDamaged (blockedByImmunity) | No | No | 0.14s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.health.low` | `PLAYER` | `SFX` | health:changed (< 25 HP threshold crossing) | No | No | 0.36s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.health.defeat` | `PLAYER` | `SFX` | combat:playerDefeated | No | No | 0.72s | `PLAYER` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.checkpoint.restore` | `PLAYER` | `SFX` | checkpoint restore health & stabilization | No | No | 0.42s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.jump` | `PLAYER` | `SFX` | player:jumped grounded/coyote takeoff | No | No | 0.14s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.land.soft` | `PLAYER` | `SFX` | player:landed standard landing impact | No | No | 0.13s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.land.heavy` | `PLAYER` | `SFX` | player:landed heavy drop impact | No | No | 0.18s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `healing.start` | `PLAYER` | `SFX` | healing:started suit stabilization channel | No | No | 0.32s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `healing.complete` | `PLAYER` | `SFX` | healing:completed vitality restored | No | No | 0.38s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `healing.interrupt` | `PLAYER` | `SFX` | healing:interrupted by damage or Phase Dash | No | No | 0.20s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `healing.station.refill` | `PLAYER` | `SFX` | healing:stationRefilled Recovery Station charge refill | No | No | 0.48s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `reality.shift.diagnostic` | `REALITY` | `SFX` | reality:changed (to DIAGNOSTIC) | No | No | 0.24s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `reality.shift.rendered` | `REALITY` | `SFX` | reality:changed (to RENDERED) | No | No | 0.22s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `reality.shift.rejected` | `REALITY` | `SFX` | reality:transitionRejected | No | No | 0.24s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `reality.structure.discovered` | `REALITY` | `SFX` | anchor/structure first discovered in Diagnostic mode | No | No | 0.32s | `GLOBAL` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.targeted` | `ENVIRONMENT` | `SFX` | anchor:targeted (first enter) | No | No | 0.07s | `ANCHOR` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.activate` | `ENVIRONMENT` | `SFX` | anchor:activated | Yes (2.5m–28m) | No | 0.24s | `ANCHOR` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.materialize` | `ENVIRONMENT` | `SFX` | anchor:activated (MATERIALIZE) | Yes (3m–34m) | No | 0.45s | `ANCHOR` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.translate` | `ENVIRONMENT` | `SFX` | anchor:activated (TRANSLATE) | Yes (3m–34m) | No | 0.48s | `ANCHOR` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.unlock` | `ENVIRONMENT` | `SFX` | anchor:activated (UNLOCK) | Yes (3m–34m) | No | 0.34s | `ANCHOR` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.shieldDisabled` | `ENVIRONMENT` | `SFX` | anchor:activated (DISABLE_SHIELD) | Yes (3m–36m) | No | 0.38s | `ANCHOR` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.rejected` | `ENVIRONMENT` | `SFX` | anchor:activationRejected | No | No | 0.22s | `ANCHOR` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `anchor.completed` | `ENVIRONMENT` | `SFX` | anchor:actionCompleted | Yes (3m–34m) | No | 0.26s | `ANCHOR` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `env.structure.moveStart` | `ENVIRONMENT` | `SFX` | arena:structureTransformStarted | Yes (4m–48m) | No | 0.28s | `STRUCTURE` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `env.structure.moveLoop` | `ENVIRONMENT` | `SFX` | arena:structureTransformStarted ongoing loop | Yes (4m–46m) | Yes | 1.20s | `STRUCTURE` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `env.structure.moveComplete` | `ENVIRONMENT` | `SFX` | arena:structureTransformCompleted | Yes (4m–48m) | No | 0.26s | `STRUCTURE` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `env.structure.blocked` | `ENVIRONMENT` | `SFX` | arena:structureTransformBlocked | Yes (4m–45m) | No | 0.22s | `STRUCTURE` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `puzzle.progress` | `ENVIRONMENT` | `SFX` | puzzle:progressChanged | No | No | 0.24s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `puzzle.completed` | `ENVIRONMENT` | `SFX` | puzzle:completed | No | No | 0.56s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.awakening.base` | `AMBIENCE` | `AMBIENCE` | awakening-sector base layer | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.awakening.ventilation` | `AMBIENCE` | `AMBIENCE` | awakening-sector ventilation | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.awakening.containment` | `AMBIENCE` | `AMBIENCE` | awakening-sector spatial console emitter | Yes (2.5m–18m) | Yes | 2.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.research.base` | `AMBIENCE` | `AMBIENCE` | research-sector base machinery | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.research.equipment` | `AMBIENCE` | `AMBIENCE` | research-sector equipment emitter | Yes (3m–22m) | Yes | 2.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.research.ventilation` | `AMBIENCE` | `AMBIENCE` | research-sector ventilation layer | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.structural.base` | `AMBIENCE` | `AMBIENCE` | structural-sector foundry rumble | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.structural.machinery` | `AMBIENCE` | `AMBIENCE` | structural-sector gantry machinery emitter | Yes (3.5m–28m) | Yes | 2.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.structural.resonance` | `AMBIENCE` | `AMBIENCE` | structural-sector tectonic bed | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.dimensional.base` | `AMBIENCE` | `AMBIENCE` | dimensional-sector base phase resonance | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.dimensional.anomaly` | `AMBIENCE` | `AMBIENCE` | dimensional-sector anomaly shard emitter | Yes (3m–26m) | Yes | 2.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.dimensional.resonance` | `AMBIENCE` | `AMBIENCE` | dimensional-sector shimmer layer | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.core.base` | `AMBIENCE` | `AMBIENCE` | central-core-sector deep infrastructure | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.core.infrastructure` | `AMBIENCE` | `AMBIENCE` | central-core-sector intelligence hum | No | Yes | 4.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ambience.core.energy` | `AMBIENCE` | `AMBIENCE` | central-core-sector synchronized conduit emitter | Yes (4m–32m) | Yes | 2.00s | `REGION` | `1` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.pulse.fire` | `COMBAT` | `SFX` | combat:pulseFired | No | No | 0.17s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.pulse.impact` | `COMBAT` | `SFX` | combat:miss with geometry impact | Yes (2.5m–36m) | No | 0.14s | `GLOBAL` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.hit.normal` | `COMBAT` | `SFX` | combat:damageApplied (STANDARD_HIT) | Yes (3m–42m) | No | 0.16s | `GLOBAL` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.hit.weakPoint` | `COMBAT` | `SFX` | combat:damageApplied (WEAK_POINT_HIT) | Yes (3.5m–48m) | No | 0.24s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.hit.shieldBlocked` | `COMBAT` | `SFX` | combat:damageBlocked (SHIELD_BLOCKED) | Yes (3m–44m) | No | 0.18s | `GLOBAL` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.hit.realityBlocked` | `COMBAT` | `SFX` | combat:damageBlocked (REALITY_BLOCKED) | Yes (3m–44m) | No | 0.20s | `GLOBAL` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.target.destroyed` | `COMBAT` | `SFX` | combat:targetDestroyed | Yes (3.5m–48m) | No | 0.36s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `combat.shield.disabled` | `COMBAT` | `SFX` | combat:shieldDisabled | Yes (3.5m–48m) | No | 0.32s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.fragment.move` | `ENEMY` | `SFX` | FRAGMENT patrol/hover movement | Yes (2.5m–26m) | No | 0.24s | `ENEMY` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.fragment.detect` | `ENEMY` | `SFX` | enemy:detected (FRAGMENT) | Yes (3m–34m) | No | 0.22s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.fragment.charge` | `ENEMY` | `SFX` | FRAGMENT telegraph windup | Yes (3m–34m) | No | 0.32s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.fragment.attack` | `ENEMY` | `SFX` | FRAGMENT energy attack | Yes (3m–36m) | No | 0.16s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.fragment.stagger` | `ENEMY` | `SFX` | FRAGMENT stagger | Yes (3m–32m) | No | 0.24s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.fragment.defeat` | `ENEMY` | `SFX` | enemy:defeated (FRAGMENT) | Yes (3m–38m) | No | 0.34s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.move` | `ENEMY` | `SFX` | WARDEN heavy mechanical step | Yes (3m–32m) | No | 0.22s | `ENEMY` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.detect` | `ENEMY` | `SFX` | enemy:detected (WARDEN) | Yes (3.5m–38m) | No | 0.34s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.shieldHum` | `ENEMY` | `SFX` | WARDEN active shield loop | Yes (3m–24m) | Yes | 1.00s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.charge` | `ENEMY` | `SFX` | WARDEN ability telegraph | Yes (3.5m–38m) | No | 0.42s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.attack` | `ENEMY` | `SFX` | WARDEN energy attack | Yes (3.5m–40m) | No | 0.24s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.shieldBreak` | `ENEMY` | `SFX` | enemy:shieldDisabled (WARDEN) | Yes (3.5m–42m) | No | 0.42s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.stagger` | `ENEMY` | `SFX` | WARDEN stagger | Yes (3.5m–38m) | No | 0.32s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.warden.defeat` | `ENEMY` | `SFX` | enemy:defeated (WARDEN) | Yes (4m–42m) | No | 0.52s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.detect` | `ENEMY` | `SFX` | enemy:detected (GLITCH_STALKER) | Yes (3.5m–38m) | No | 0.26s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.phaseOut` | `ENEMY` | `SFX` | enemy:realityChanged (GLITCH_STALKER vanish/shift) | Yes (3.5m–38m) | No | 0.22s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.phaseIn` | `ENEMY` | `SFX` | GLITCH_STALKER reappearance crackle | Yes (3.5m–38m) | No | 0.22s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.charge` | `ENEMY` | `SFX` | GLITCH_STALKER attack preparation | Yes (3.5m–38m) | No | 0.30s | `ENEMY` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.attack` | `ENEMY` | `SFX` | GLITCH_STALKER attack | Yes (3.5m–38m) | No | 0.18s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.vulnerable` | `ENEMY` | `SFX` | GLITCH_STALKER vulnerability exposed | Yes (3.5m–38m) | No | 0.24s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `enemy.stalker.defeat` | `ENEMY` | `SFX` | enemy:defeated (GLITCH_STALKER) | Yes (3.5m–40m) | No | 0.42s | `ENEMY` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `encounter.activated` | `ENEMY` | `SFX` | encounter:started (security lockdown active) | No | No | 0.36s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `encounter.completed` | `ENEMY` | `SFX` | encounter:completed (exit unlocked) | No | No | 0.48s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.phase.transition` | `BOSS` | `SFX` | boss:phaseChanged | No | No | 0.58s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.staggered` | `BOSS` | `SFX` | boss:staggered | Yes (6m–60m) | No | 0.42s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.ability.cancelled` | `BOSS` | `SFX` | boss ability cancelled on interrupt/checkpoint | Yes (5m–55m) | No | 0.24s | `BOSS` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.gate.unlocked` | `BOSS` | `SFX` | arena:gate_unlocked | Yes (5m–55m) | No | 0.50s | `BOSS` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `guardian.core.available` | `BOSS` | `SFX` | guardianCore:available | Yes (4m–45m) | No | 0.55s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `guardian.core.collected.1` | `CAMPAIGN` | `SFX` | guardianCore:collected (Core 1 — sentinel-core) | No | No | 0.62s | `GLOBAL` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `guardian.core.collected.2` | `CAMPAIGN` | `SFX` | guardianCore:collected (Core 2 — mason-core) | No | No | 0.64s | `GLOBAL` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `guardian.core.collected.3` | `CAMPAIGN` | `SFX` | guardianCore:collected (Core 3 — paradox-core) | No | No | 0.72s | `GLOBAL` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `progression.central.authorized` | `CAMPAIGN` | `SFX` | progression:centralCoreAuthorized | No | No | 0.78s | `GLOBAL` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.intro` | `BOSS` | `SFX` | SENTINEL introduction | Yes (6m–64m) | No | 0.72s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.shieldLoop` | `BOSS` | `SFX` | SENTINEL rotating structural shield loop | Yes (5m–46m) | Yes | 1.00s | `BOSS` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.orbPrepare` | `BOSS` | `SFX` | SENTINEL energy orb windup | Yes (6m–60m) | No | 0.45s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.orbFire` | `BOSS` | `SFX` | SENTINEL energy orb execution | Yes (6m–64m) | No | 0.24s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.shockwavePrepare` | `BOSS` | `SFX` | SENTINEL shockwave windup | Yes (6m–64m) | No | 0.56s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.shockwave` | `BOSS` | `SFX` | SENTINEL shockwave activation | Yes (7m–70m) | No | 0.54s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.coreExposed` | `BOSS` | `SFX` | SENTINEL shield anchor disabled / core exposed | Yes (6m–64m) | No | 0.42s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.sentinel.defeat` | `BOSS` | `SFX` | SENTINEL deactivation | Yes (7m–68m) | No | 0.85s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.mason.intro` | `BOSS` | `SFX` | MASON introduction | Yes (6m–66m) | No | 0.78s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.mason.burst` | `BOSS` | `SFX` | MASON geometric energy burst / reconstruction warn | Yes (6m–66m) | No | 0.48s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.mason.objectiveComplete` | `BOSS` | `SFX` | MASON structural objective complete | Yes (6m–66m) | No | 0.44s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.mason.defeat` | `BOSS` | `SFX` | MASON deactivation | Yes (7m–68m) | No | 0.88s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.paradox.intro` | `BOSS` | `SFX` | PARADOX introduction | Yes (6m–66m) | No | 0.74s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.paradox.echoCreate` | `BOSS` | `SFX` | boss:echoCreated | Yes (4.5m–54m) | No | 0.30s | `BOSS` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.paradox.echoExpire` | `BOSS` | `SFX` | boss:echoRemoved | Yes (4.5m–52m) | No | 0.24s | `BOSS` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.paradox.dimensionalShift` | `BOSS` | `SFX` | PARADOX reality alignment change / Continuity Rift | Yes (6m–66m) | No | 0.42s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.paradox.convergence` | `BOSS` | `SFX` | PARADOX convergence / continuity stabilization | Yes (7m–68m) | No | 0.62s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.paradox.defeat` | `BOSS` | `SFX` | PARADOX deactivation | Yes (7m–68m) | No | 0.85s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.intro` | `BOSS` | `SFX` | AXON Phase 1 (THE CREATOR) introduction | Yes (8m–76m) | No | 0.92s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.centralEnergy` | `BOSS` | `SFX` | AXON Central Energy Pulse / ability windup | Yes (7m–74m) | No | 0.42s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.shockwave` | `BOSS` | `SFX` | AXON Spatial Shockwave | Yes (8m–76m) | No | 0.62s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.architect` | `BOSS` | `SFX` | AXON Phase 2 (THE ARCHITECT) & structural reconstruction | Yes (8m–74m) | No | 0.58s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.unrendered` | `BOSS` | `SFX` | AXON Phase 3 (THE UNRENDERED) & Dimensional Echo / Disruption | Yes (8m–74m) | No | 0.56s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.lastIteration` | `BOSS` | `SFX` | AXON Phase 4 (THE LAST ITERATION) final phase start | Yes (8m–78m) | No | 0.88s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.coreSync` | `BOSS` | `SFX` | guardianCore:synchronized / axon:core_sync | Yes (6m–70m) | No | 0.48s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.allSynced` | `BOSS` | `SFX` | guardianCore:synchronizationCompleted | No | No | 0.72s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.coreOverloadReady` | `BOSS` | `SFX` | coreOverload:ready | No | No | 0.58s | `BOSS` | `5` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.coreOverloadActivate` | `BOSS` | `SFX` | coreOverload:activated build-up | No | No | 1.10s | `BOSS` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `boss.axon.coreOverloadRelease` | `BOSS` | `SFX` | coreOverload:completed / AXON deactivation release | No | No | 1.25s | `BOSS` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `campaign.chapter.started` | `CAMPAIGN` | `SFX` | chapter:started | No | No | 0.68s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `campaign.objective.completed` | `CAMPAIGN` | `SFX` | objective:completed | No | No | 0.38s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `campaign.checkpoint.saved` | `CAMPAIGN` | `SFX` | campaign:checkpointCreated | No | No | 0.26s | `GLOBAL` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `campaign.checkpoint.restored` | `CAMPAIGN` | `SFX` | campaign/boss checkpoint restored | No | No | 0.42s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.channel.eve` | `NARRATIVE` | `UI` | narrative:channel_eve / sequence open | No | No | 0.22s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.channel.axon` | `NARRATIVE` | `UI` | narrative:channel_axon | No | No | 0.34s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.archive.discovered` | `NARRATIVE` | `UI` | archive:discovered | No | No | 0.36s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.archive.open` | `NARRATIVE` | `UI` | archive:opened | No | No | 0.18s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.archive.close` | `NARRATIVE` | `UI` | archive:closed | No | No | 0.16s | `GLOBAL` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.discovery.important` | `NARRATIVE` | `UI` | narrative:discoveryRecorded / revelation | No | No | 0.48s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.ending.transition` | `NARRATIVE` | `UI` | narrative:endingStarted / game:completed transition | No | No | 0.92s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `narrative.credits.transition` | `NARRATIVE` | `UI` | narrative:endingCompleted / credits started | No | No | 0.68s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ui.button.activate` | `UI` | `UI` | UI button activation | No | No | 0.09s | `UI` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ui.selection.valid` | `UI` | `UI` | UI valid selection / confirm | No | No | 0.08s | `UI` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ui.action.invalid` | `UI` | `UI` | UI invalid action | No | No | 0.14s | `UI` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ui.pause.open` | `UI` | `UI` | GameStateMachine -> PAUSED | No | No | 0.14s | `UI` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ui.pause.resume` | `UI` | `UI` | GameStateMachine PAUSED -> PLAYING | No | No | 0.14s | `UI` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `ui.settings.confirm` | `UI` | `UI` | audio settings update confirmation | No | No | 0.14s | `UI` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.p01.fire` | `COMBAT` | `SFX` | combat:pulseFired (aether-p01) | No | No | 0.15s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.ak47.fire` | `COMBAT` | `SFX` | combat:pulseFired (aether-ak47) | No | No | 0.13s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.p01.reload` | `COMBAT` | `SFX` | weapon:reloadStarted (aether-p01) | No | No | 0.55s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.ak47.reload` | `COMBAT` | `SFX` | weapon:reloadStarted (aether-ak47) | No | No | 0.72s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.equip` | `PLAYER` | `SFX` | weapon:switched (equip) | No | No | 0.16s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.holster` | `PLAYER` | `SFX` | weapon:stateChanged (UNEQUIPPING) | No | No | 0.14s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.empty` | `COMBAT` | `SFX` | weapon:empty | No | No | 0.08s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.ammo.pickup` | `PLAYER` | `SFX` | ammo:pickedUp | No | No | 0.22s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `weapon.acquired` | `UI` | `UI` | weapon:unlocked (AETHER AK-47 acquired) | No | No | 0.62s | `GLOBAL` | `6` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.crouch.down` | `PLAYER` | `SFX` | player:crouchChanged (crouched=true) | No | No | 0.14s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `player.crouch.up` | `PLAYER` | `SFX` | player:crouchChanged (crouched=false) | No | No | 0.14s | `PLAYER` | `2` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `terminal.physical.activate` | `ENVIRONMENT` | `SFX` | terminal:activated (Rendered-Mode physical terminal) | No | No | 0.36s | `GLOBAL` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.low` | `REALITY` | `SFX` | unrender:lowEnergy (`<= 25%`) | No | No | 0.24s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.critical` | `REALITY` | `SFX` | unrender:criticalEnergy (`<= 10%`) | No | No | 0.26s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.depleted` | `REALITY` | `SFX` | unrender:depleted (`0%`) | No | No | 0.34s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.safeReturnPending` | `REALITY` | `SFX` | unrender:safeReturnPending (obstructed return) | No | No | 0.28s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.recharge.start` | `REALITY` | `SFX` | unrender:rechargeStarted (Terminal `[E]`) | No | No | 0.26s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.recharge.complete` | `REALITY` | `SFX` | unrender:rechargeCompleted (`100%`) | No | No | 0.34s | `PLAYER` | `4` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |
| `unrender.recharge.cancel` | `REALITY` | `SFX` | unrender:rechargeCancelled | No | No | 0.20s | `PLAYER` | `3` | `ORIGINAL_PROCEDURAL_SYNTHESIS` |

---

## 2. Regional Ambience Profiles

### Awakening Sector (`awakening-sector`)
- **Base Layers:** `ambience.awakening.base`, `ambience.awakening.ventilation`
- **Spatial Equipment Emitters:** `amb-emit-awakening-obs` (`ambience.awakening.containment`, `BOTH`), `amb-emit-awakening-mirror` (`ambience.awakening.containment`, `DIAGNOSTIC`)

### Research Sector (`research-sector`)
- **Base Layers:** `ambience.research.base`, `ambience.research.ventilation`
- **Spatial Equipment Emitters:** `amb-emit-research-rack-se` (`ambience.research.equipment`, `BOTH`), `amb-emit-research-rack-ne` (`ambience.research.equipment`, `BOTH`)

### Structural Foundry Sector (`structural-sector`)
- **Base Layers:** `ambience.structural.base`, `ambience.structural.resonance`
- **Spatial Equipment Emitters:** `amb-emit-structural-gantry` (`ambience.structural.machinery`, `BOTH`)

### Dimensional Research Sector (`dimensional-sector`)
- **Base Layers:** `ambience.dimensional.base`, `ambience.dimensional.resonance`
- **Spatial Equipment Emitters:** `amb-emit-dimensional-shard` (`ambience.dimensional.anomaly`, `BOTH`)

### Central Core Sector (`central-core-sector`)
- **Base Layers:** `ambience.core.base`, `ambience.core.infrastructure`
- **Spatial Equipment Emitters:** `amb-emit-core-console` (`ambience.core.energy`, `BOTH`)

