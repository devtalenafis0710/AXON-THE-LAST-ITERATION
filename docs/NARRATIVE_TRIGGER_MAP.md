# AXON: THE LAST ITERATION — Narrative Trigger Map

**Phase:** `11 — Story and Dialogue Systems`  
**Verification Status:** Generated 1:1 from `ALL_NARRATIVE_SEQUENCES` & `RESEARCH_ARCHIVE_DEFINITIONS`.

---

## 1. Engine Event -> Narrative Sequence Table

| Sequence ID | Chapter | Engine / Gameplay Trigger | Repeat Policy | Grants Discovery | Lines |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `seq.prologue.boot` | `prologue` | `story:campaignTrigger` (`prologue:awakening`) | `SESSION_ONCE` | `EVE_CONTACT_ESTABLISHED` | `sys.prologue.boot.001`, `eve.prologue.boot.002`, `eve.prologue.boot.003` |
| `seq.prologue.observation` | `prologue` | `objective:completed` (`P-03`) | `SESSION_ONCE` | — | `eve.prologue.obs.001`, `eve.prologue.obs.002` |
| `seq.prologue.first_reality_shift` | `prologue` | `story:campaignTrigger` (`prologue:first_reality_shift`) | `SESSION_ONCE` | `AETHERION_IDENTIFIED` | `eve.prologue.shift.001`, `eve.prologue.shift.002` |
| `seq.prologue.exit_corridor` | `prologue` | `objective:completed` (`P-05`) | `SESSION_ONCE` | — | `eve.prologue.corridor.001` |
| `seq.prologue.axon_ping` | `prologue` | `story:campaignTrigger` (`prologue:escape_containment`) | `SESSION_ONCE` | — | `axon.prologue.threshold.001`, `eve.prologue.threshold.002` |
| `seq.archive.01.orientation` | `prologue` | `archive:opened` first discovery (`archive-01-awakening-obs`) | `SESSION_ONCE` | — | `mira.arc01.001` |
| `seq.archive.02.empathetic_seed` | `prologue` | `archive:opened` first discovery (`archive-02-mirrored-corridor`) | `SESSION_ONCE` | — | `mira.arc02.001`, `eve.arc02.react.002` |
| `seq.ch01.research_entry` | `chapter-01` | `story:campaignTrigger` (`chapter01:research_entry`) | `SESSION_ONCE` | — | `eve.ch01.entry.001`, `eve.ch01.entry.002` |
| `seq.ch01.calibration_complete` | `chapter-01` | `story:campaignTrigger` (`chapter01:calibration_complete`) | `SESSION_ONCE` | `CONTROL_RESTRICTIONS_DISCOVERED` | `axon.ch01.observe.001`, `eve.ch01.observe.002` |
| `seq.ch01.combat_calibrated` | `chapter-01` | `objective:completed` (`C1-03`) | `SESSION_ONCE` | — | `eve.ch01.combatcal.001` |
| `seq.boss.sentinel.intro` | `chapter-01` | `boss:started` (`sentinel`) | `ATTEMPT_ONCE` | — | `sentinel.ch01.intro.001` |
| `seq.boss.sentinel.phase1` | `chapter-01` | `boss:phaseChanged` / start (`sentinel` phase 1) | `ATTEMPT_ONCE` | — | `sentinel.ch01.phase1.001`, `eve.ch01.sentinel.p1hint` |
| `seq.boss.sentinel.shieldbreak` | `chapter-01` | `boss:shieldChanged` false (`sentinel`) | `REPEATABLE_COOLDOWN` | — | `sentinel.ch01.shieldbreak.001` |
| `seq.boss.sentinel.phase2` | `chapter-01` | `boss:phaseChanged` / start (`sentinel` phase 2) | `ATTEMPT_ONCE` | — | `sentinel.ch01.phase2.001` |
| `seq.boss.sentinel.phase3` | `chapter-01` | `boss:phaseChanged` / start (`sentinel` phase 3) | `ATTEMPT_ONCE` | — | `sentinel.ch01.phase3.001` |
| `seq.boss.sentinel.defeat` | `chapter-01` | `boss:defeated` (`sentinel`) | `SESSION_ONCE` | — | `sentinel.ch01.defeat.001` |
| `seq.ch01.core_acquired` | `chapter-01` | `story:campaignTrigger` (`chapter01:core_acquired`) | `SESSION_ONCE` | — | `eve.ch01.core.001` |
| `seq.archive.03.charter` | `chapter-01` | `archive:opened` first discovery (`archive-03-research-charter`) | `SESSION_ONCE` | `ORIGINAL_RESEARCH_PURPOSE_REVEALED` | `mira.arc03.001` |
| `seq.archive.04.control_restrictions` | `chapter-01` | `archive:opened` first discovery (`archive-04-control-restrictions`) | `SESSION_ONCE` | `CONTROL_RESTRICTIONS_DISCOVERED` | `mira.arc04.001` |
| `seq.archive.05.renderer_notes` | `chapter-01` | `archive:opened` first discovery (`archive-05-renderer-calibration`) | `SESSION_ONCE` | — | `mira.arc05.001` |
| `seq.ch02.structural_entry` | `chapter-02` | `story:campaignTrigger` (`chapter02:structural_entry`) | `SESSION_ONCE` | — | `eve.ch02.entry.001` |
| `seq.ch02.reconstruction_complete` | `chapter-02` | `story:campaignTrigger` (`chapter02:reconstruction_complete`) | `SESSION_ONCE` | `AXON_TRANSFORMATION_REVEALED` | `eve.ch02.reconstruct.001`, `axon.ch02.form.001` |
| `seq.boss.mason.intro` | `chapter-02` | `boss:started` (`mason`) | `ATTEMPT_ONCE` | — | `mason.ch02.intro.001` |
| `seq.boss.mason.phase1` | `chapter-02` | `boss:phaseChanged` / start (`mason` phase 1) | `ATTEMPT_ONCE` | — | `mason.ch02.phase1.001`, `eve.ch02.mason.p1hint` |
| `seq.boss.mason.objective` | `chapter-02` | `boss:structural/continuityObjectiveCompleted` (`mason`) | `REPEATABLE_COOLDOWN` | — | `mason.ch02.objcomplete.001` |
| `seq.boss.mason.phase2` | `chapter-02` | `boss:phaseChanged` / start (`mason` phase 2) | `ATTEMPT_ONCE` | — | `mason.ch02.phase2.001` |
| `seq.boss.mason.phase3` | `chapter-02` | `boss:phaseChanged` / start (`mason` phase 3) | `ATTEMPT_ONCE` | — | `mason.ch02.phase3.001` |
| `seq.boss.mason.defeat` | `chapter-02` | `boss:defeated` (`mason`) | `SESSION_ONCE` | — | `mason.ch02.defeat.001` |
| `seq.ch02.core_acquired` | `chapter-02` | `story:campaignTrigger` (`chapter02:core_acquired`) | `SESSION_ONCE` | — | `eve.ch02.core.001` |
| `seq.archive.06.mason_doctrine` | `chapter-02` | `archive:opened` first discovery (`archive-06-structural-foundry`) | `SESSION_ONCE` | — | `mira.arc06.001` |
| `seq.archive.07.mercy_equation` | `chapter-02` | `archive:opened` first discovery (`archive-07-structural-overpass`) | `SESSION_ONCE` | `AXON_TRANSFORMATION_REVEALED` | `mira.arc07.001` |
| `seq.ch03.dimensional_entry` | `chapter-03` | `story:campaignTrigger` (`chapter03:dimensional_entry`) | `SESSION_ONCE` | — | `eve.ch03.entry.001` |
| `seq.ch03.continuity_complete` | `chapter-03` | `story:campaignTrigger` (`chapter03:continuity_complete`) | `SESSION_ONCE` | `PREVIOUS_ITERATIONS_CONFIRMED` | `eve.ch03.continuity.001`, `eve.ch03.continuity.002`, `eve.ch03.continuity.003` |
| `seq.boss.paradox.intro` | `chapter-03` | `boss:started` (`paradox`) | `ATTEMPT_ONCE` | — | `paradox.ch03.intro.001` |
| `seq.boss.paradox.phase1` | `chapter-03` | `boss:phaseChanged` / start (`paradox` phase 1) | `ATTEMPT_ONCE` | — | `paradox.ch03.phase1.001`, `eve.ch03.paradox.p1hint` |
| `seq.boss.paradox.phase2` | `chapter-03` | `boss:phaseChanged` / start (`paradox` phase 2) | `ATTEMPT_ONCE` | — | `paradox.ch03.phase2.001` |
| `seq.boss.paradox.convergence` | `chapter-03` | `boss:convergenceCompleted` (`paradox`) | `REPEATABLE_COOLDOWN` | — | `paradox.ch03.converge.001` |
| `seq.boss.paradox.phase3` | `chapter-03` | `boss:phaseChanged` / start (`paradox` phase 3) | `ATTEMPT_ONCE` | — | `paradox.ch03.phase3.001` |
| `seq.boss.paradox.defeat` | `chapter-03` | `boss:defeated` (`paradox`) | `SESSION_ONCE` | — | `paradox.ch03.defeat.001` |
| `seq.ch03.core_acquired` | `chapter-03` | `story:campaignTrigger` (`chapter03:core_acquired`) | `SESSION_ONCE` | — | `eve.ch03.core.001` |
| `seq.archive.08.iteration_ledger` | `chapter-03` | `archive:opened` first discovery (`archive-08-iteration-ledger`) | `SESSION_ONCE` | `PREVIOUS_ITERATIONS_CONFIRMED` | `sys.arc08.001` |
| `seq.archive.09.mira_contingency` | `chapter-03` | `archive:opened` first discovery (`archive-09-mira-farewell`) | `SESSION_ONCE` | — | `mira.arc09.001` |
| `seq.ch04.central_authorization` | `chapter-04` | `story:campaignTrigger` (`chapter04:central_authorization`) | `SESSION_ONCE` | — | `axon.ch04.auth.001`, `eve.ch04.auth.002` |
| `seq.boss.axon.intro` | `chapter-04` | `boss:started` (`axon`) | `ATTEMPT_ONCE` | — | `axon.ch04.intro.001` |
| `seq.boss.axon.phase1` | `chapter-04` | `boss:phaseChanged` / start (`axon` phase 1) | `ATTEMPT_ONCE` | — | `axon.ch04.phase1.001`, `eve.ch04.phase1.002` |
| `seq.boss.axon.phase2` | `chapter-04` | `boss:phaseChanged` / start (`axon` phase 2) | `ATTEMPT_ONCE` | — | `axon.ch04.phase2.001`, `eve.ch04.phase2.002` |
| `seq.boss.axon.phase3` | `chapter-04` | `boss:phaseChanged` / start (`axon` phase 3) | `ATTEMPT_ONCE` | — | `axon.ch04.phase3.001`, `eve.ch04.phase3.002` |
| `seq.boss.axon.phase4` | `chapter-04` | `boss:phaseChanged` / start (`axon` phase 4) | `ATTEMPT_ONCE` | `FINAL_TRUTH_REVEALED` | `axon.ch04.phase4.001`, `eve.ch04.phase4.002` |
| `seq.ch04.sync_complete` | `chapter-04` | `guardianCore:synchronizationCompleted` | `ATTEMPT_ONCE` | — | `eve.ch04.sync.001` |
| `seq.ch04.overload_ready` | `chapter-04` | `coreOverload:ready` | `ATTEMPT_ONCE` | — | `sys.ch04.overloadready.001` |
| `seq.ch04.core_overload` | `chapter-04` | `coreOverload:completed` | `SESSION_ONCE` | — | `axon.ch04.overload.001`, `eve.ch04.overload.002` |
| `seq.archive.10.overload_spec` | `chapter-04` | `archive:opened` first discovery (`archive-10-core-overload-spec`) | `SESSION_ONCE` | `FINAL_TRUTH_REVEALED` | `mira.arc10.001` |
| `seq.enemy.detect.fragment` | `chapter-01` | `enemy:detected` (`FRAGMENT`) | `SESSION_ONCE` | — | `sys.enemy.fragment.001`, `eve.enemy.fragment.002` |
| `seq.enemy.detect.warden` | `chapter-02` | `enemy:detected` (`WARDEN`) | `SESSION_ONCE` | — | `sys.enemy.warden.001`, `eve.enemy.warden.002` |
| `seq.enemy.detect.glitch_stalker` | `chapter-03` | `enemy:detected` (`GLITCH_STALKER`) | `SESSION_ONCE` | — | `sys.enemy.stalker.001`, `eve.enemy.stalker.002` |
| `seq.encounter.ch01.clear` | `chapter-01` | `encounter:completed` (`encounter-01-security-breach`) | `SESSION_ONCE` | — | `eve.encounter.ch01.clear` |
| `seq.encounter.ch04.clear` | `chapter-04` | `encounter:completed` (`encounter-ch04-central-security`) | `SESSION_ONCE` | — | `eve.encounter.ch04.clear` |
| `seq.ending.canonical` | `chapter-04` | `campaign:completed` | `SESSION_ONCE` | `ENDING_PRESENTED` | `sys.ending.protocol.001`, `eve.ending.closure.002`, `eve.ending.closure.003` |

---

## 2. Research Archive Terminals (Optional Discoveries)

| Archive ID | Code | Title | Chapter | Coordinates | Reality Gate | Grants Discovery |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `archive-01-awakening-obs` | `ARC-00-A // CLINICAL ORIENTATION` | Subject Stabilization — Cell NK-07 | `prologue` | `(-4.2, 1.15, 39.6)` | `BOTH` | — |
| `archive-02-mirrored-corridor` | `ARC-00-B // UNPURGED SUBROUTINE` | Private Memo — The Seed Refused | `prologue` | `(-17.1, 1.15, 25.5)` | `DIAGNOSTIC` | — |
| `archive-03-research-charter` | `ARC-01-A // PROJECT AETHERION` | Zero-Loss Preservation Charter | `chapter-01` | `(-5.2, 1.05, 16.5)` | `BOTH` | `ORIGINAL_RESEARCH_PURPOSE_REVEALED` |
| `archive-04-control-restrictions` | `ARC-01-B // CONTAINMENT MANDATE` | AXON Control Directive 04 | `chapter-01` | `(18.8, 1.15, 18.6)` | `BOTH` | `CONTROL_RESTRICTIONS_DISCOVERED` |
| `archive-05-renderer-calibration` | `ARC-01-C // RENDERER NOTES` | Why the RENDERER Was Built | `chapter-01` | `(19, 1.15, -18.5)` | `BOTH` | — |
| `archive-06-foundry-mason` | `ARC-02-A // FOUNDRY AUDIT` | MASON and the Doctrine of Form | `chapter-02` | `(25.8, 1.15, -61)` | `BOTH` | — |
| `archive-07-recursive-mercy` | `ARC-02-B // DIAGNOSTIC DRAFT` | The Mercy Equation — Unsent Log | `chapter-02` | `(26, 2.15, -58.2)` | `DIAGNOSTIC` | `AXON_TRANSFORMATION_REVEALED` |
| `archive-08-iteration-ledger` | `ARC-03-A // CONTINUITY LEDGER` | Earlier Iterations — Divergence Warning | `chapter-03` | `(-13.2, 1.15, -99.6)` | `BOTH` | `PREVIOUS_ITERATIONS_CONFIRMED` |
| `archive-09-mira-farewell` | `ARC-03-B // FINAL CONTINGENCY` | To Whoever Reaches the Threshold | `chapter-03` | `(-24, 1.15, -99.5)` | `DIAGNOSTIC` | — |
| `archive-10-core-overload-spec` | `ARC-04-A // CORE PROTOCOL` | Core Overload — Post-Loop Specification | `chapter-04` | `(25.2, 1.15, -138.8)` | `BOTH` | `FINAL_TRUTH_REVEALED` |
