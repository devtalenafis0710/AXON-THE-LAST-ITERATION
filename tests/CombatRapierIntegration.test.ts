import { afterEach, describe, expect, it } from 'vitest';
import { AbilityController } from '../src/abilities/AbilityController';
import { PhaseDashAbility } from '../src/abilities/PhaseDashAbility';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import {
  COMBAT_CALIBRATION_ANCHORS,
  COMBAT_CALIBRATION_TARGET_DEFS,
} from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../src/puzzles/CalibrationSequence01';
import { PuzzleManager } from '../src/puzzles/PuzzleManager';
import { RealityManager } from '../src/reality/RealityManager';
import { createGreyboxLabLayout, type Vec3Tuple } from '../src/world/GreyboxLabLayout';

const GATE = { isPlaying: true, isPointerLocked: true } as const;

const NOOP_VISUAL_DRIVER: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

describe('Phase 07 Rapier Combat Integration', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupCombatHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const realityManager = new RealityManager({ eventBus: bus });
    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...COMBAT_CALIBRATION_ANCHORS,
    ]);

    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });

    const abilityController = new AbilityController();
    const phaseDash = abilityController.register(new PhaseDashAbility({}, bus));

    const targets = new Map<string, TrainingTarget>();
    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      const handles: number[] = [];
      const target = new TrainingTarget(def, {
        onSetCollidersEnabled: (enabled) => {
          for (const handle of handles) {
            physics.setColliderEnabledByHandle(handle, enabled);
          }
        },
      });
      combat.registerTarget(target, true);
      targets.set(target.id, target);

      const bodyHandle = physics.addCombatCollider(def.position, def.size);
      handles.push(bodyHandle);
      combat.bindCollider(bodyHandle, target.id, false);

      if (def.weakPoint) {
        const wpHandle = physics.addCombatCollider(
          {
            x: def.position.x + def.weakPoint.localOffset.x,
            y: def.position.y + def.weakPoint.localOffset.y,
            z: def.position.z + def.weakPoint.localOffset.z,
          },
          def.weakPoint.size,
        );
        handles.push(wpHandle);
        combat.bindCollider(wpHandle, target.id, true);
      }
    }

    return {
      bus,
      physics,
      realityManager,
      anchorManager,
      puzzleManager,
      combat,
      abilityController,
      phaseDash,
      targets,
    };
  }

  function advanceDash(controller: AbilityController, dt = 1 / 60, steps = 20): void {
    for (let i = 0; i < steps; i++) {
      controller.updateAll(dt);
    }
  }

  function fireWithCooldownReset(
    combat: CombatSystem,
    cameraPos: Vec3Tuple,
    yaw: number,
    pitch: number,
    reality: 'RENDERED' | 'DIAGNOSTIC',
  ) {
    const res = combat.fireEnergyPulse({ position: cameraPos, yaw, pitch }, reality, GATE);
    combat.energyPulse.update(1.0);
    return res;
  }

  it('enforces 40m max range, wall occlusion, weak-point hits, destroyed collider clearing, and health persistence across Q', async () => {
    const { physics, realityManager, combat, targets } = await setupCombatHarness();

    // 1. Firing from south bay toward target-diagnostic-02 (x=13, z=-17.6) is occluded by doorwall-right (z=4.0)
    const occludedShot = fireWithCooldownReset(
      combat,
      { x: 13.0, y: 1.4, z: 8.0 },
      0,
      0,
      'DIAGNOSTIC',
    );
    expect(occludedShot.fired).toBe(true);
    expect(occludedShot.damageResult).toBeUndefined();
    expect(occludedShot.impactPoint?.z).toBeGreaterThan(4.0);
    expect(targets.get('target-diagnostic-02')!.health.currentHealth).toBe(100);

    // 2. Shots exceeding 40m max range miss cleanly, while shots within 40m hit (above y=6 walls)
    const distantHandle = physics.addCombatCollider({ x: 1.5, y: 8.0, z: -28.0 }, { x: 2, y: 2, z: 2 });
    const distantTarget = new TrainingTarget({
      id: 'distant-unit',
      displayName: 'DISTANT UNIT',
      position: { x: 1.5, y: 8.0, z: -28.0 },
      size: { x: 2, y: 2, z: 2 },
      maxHealth: 100,
      vulnerabilityPolicy: 'BOTH_REALITIES',
      weakPoint: null,
      shield: null,
    });
    combat.registerTarget(distantTarget, false);
    combat.bindCollider(distantHandle, 'distant-unit', false);

    const outOfRange = fireWithCooldownReset(combat, { x: 1.5, y: 8.0, z: 18.0 }, 0, 0, 'RENDERED');
    expect(outOfRange.fired).toBe(true);
    expect(outOfRange.damageResult).toBeUndefined();
    expect(distantTarget.health.currentHealth).toBe(100);

    const withinRange = fireWithCooldownReset(combat, { x: 1.5, y: 8.0, z: 0.0 }, 0, 0, 'RENDERED');
    expect(withinRange.damageResult?.outcome).toBe('NORMAL_HIT');
    expect(distantTarget.health.currentHealth).toBe(75);
    physics.setColliderEnabledByHandle(distantHandle, false);

    // 3. Diagnostic-only target blocks RENDERED shot cleanly without changing HP
    const renderedBlocked = fireWithCooldownReset(
      combat,
      { x: 13.0, y: 1.15, z: -13.0 },
      0,
      0,
      'RENDERED',
    );
    expect(renderedBlocked.damageResult?.outcome).toBe('REALITY_BLOCKED');
    expect(targets.get('target-diagnostic-02')!.health.currentHealth).toBe(100);

    // 4. Switch to DIAGNOSTIC and hit weak point (y = 1.15, z = -17.18) for 2.0x = 50 HP
    realityManager.toggle();
    expect(realityManager.mode).toBe('DIAGNOSTIC');

    const wpHit = fireWithCooldownReset(
      combat,
      { x: 13.0, y: 1.15, z: -13.0 },
      0,
      0,
      'DIAGNOSTIC',
    );
    expect(wpHit.damageResult?.outcome).toBe('WEAK_POINT_HIT');
    expect(wpHit.damageResult?.appliedDamage).toBe(50);
    expect(targets.get('target-diagnostic-02')!.health.currentHealth).toBe(50);

    // 5. Partial health (50/100) persists when switching back to RENDERED and back to DIAGNOSTIC
    realityManager.toggle();
    expect(realityManager.mode).toBe('RENDERED');
    expect(targets.get('target-diagnostic-02')!.health.currentHealth).toBe(50);

    realityManager.toggle();
    expect(realityManager.mode).toBe('DIAGNOSTIC');
    const wpKill = fireWithCooldownReset(
      combat,
      { x: 13.0, y: 1.15, z: -13.0 },
      0,
      0,
      'DIAGNOSTIC',
    );
    expect(wpKill.damageResult?.targetDestroyed).toBe(true);

    // 6. Destroyed target collider is disabled and ray passes cleanly through to back wall
    const throughDestroyed = fireWithCooldownReset(
      combat,
      { x: 13.0, y: 1.15, z: -13.0 },
      0,
      0,
      'DIAGNOSTIC',
    );
    expect(throughDestroyed.damageResult).toBeUndefined();
    expect(throughDestroyed.impactPoint!.z).toBeLessThan(-18.5);
  });

  it('completes Combat Calibration Sector 01 via anchor shield disable & handles Phase Dash immunity + full defeat reset', async () => {
    const {
      bus,
      physics,
      realityManager,
      anchorManager,
      puzzleManager,
      combat,
      abilityController,
      phaseDash,
      targets,
    } = await setupCombatHarness();

    // 1. Shielded target blocks direct shots before anchor activation
    const shieldedBlocked = fireWithCooldownReset(
      combat,
      { x: 17.4, y: 1.2, z: -12.5 },
      0,
      0,
      'RENDERED',
    );
    expect(shieldedBlocked.damageResult?.outcome).toBe('SHIELD_BLOCKED');
    expect(targets.get('target-shielded-03')!.health.currentHealth).toBe(150);

    // 2. Activate anchor-combat-shield in DIAGNOSTIC mode & confirm persistence across Q switch
    realityManager.toggle();
    const anchorResult = anchorManager.activate('anchor-combat-shield', realityManager.mode);
    expect(anchorResult.activated).toBe(true);
    expect(targets.get('target-shielded-03')!.shield?.state).toBe('DISABLED');

    realityManager.toggle();
    expect(targets.get('target-shielded-03')!.shield?.state).toBe('DISABLED');

    // 3. Destroy all 3 calibration units -> completes calibration (3/3)
    for (let i = 0; i < 4; i++) {
      fireWithCooldownReset(combat, { x: 8.6, y: 1.2, z: -13.0 }, 0, 0, 'RENDERED');
    }
    expect(targets.get('target-standard-01')!.health.isDefeated).toBe(true);

    realityManager.toggle();
    for (let i = 0; i < 2; i++) {
      fireWithCooldownReset(combat, { x: 13.0, y: 1.15, z: -13.0 }, 0, 0, 'DIAGNOSTIC');
    }
    expect(targets.get('target-diagnostic-02')!.health.isDefeated).toBe(true);

    realityManager.toggle();
    for (let i = 0; i < 6; i++) {
      fireWithCooldownReset(combat, { x: 17.4, y: 1.2, z: -12.5 }, 0, 0, 'RENDERED');
    }
    expect(targets.get('target-shielded-03')!.health.isDefeated).toBe(true);
    expect(combat.isCalibrationCompleted).toBe(true);
    expect(combat.calibrationProgress).toEqual({ destroyed: 3, total: 3 });

    // 4. Phase Dash grants temporary immunity during ACTIVE state and removes it once ended
    physics.setPlayerPosition({ x: 0, y: 0.9, z: 2 });
    const started = phaseDash.tryActivate({ x: 0, z: -1 }, true);
    expect(started).toBe(true);
    expect(combat.playerHealth.isImmune).toBe(true);
    const immuneHit = combat.damagePlayer(50, 'hazard-pulse');
    expect(immuneHit).toEqual({ applied: 0, defeated: false, blockedByImmunity: true });
    expect(combat.playerHealth.currentHealth).toBe(100);

    advanceDash(abilityController, 1 / 60, 15);
    expect(combat.playerHealth.isImmune).toBe(false);

    // 5. Lethal player damage emits combat:playerDefeated, and reset restores player & targets
    let defeatedCount = 0;
    bus.on('combat:playerDefeated', () => {
      defeatedCount += 1;
    });
    const fatalHit = combat.damagePlayer(100, 'hazard-overload');
    expect(fatalHit).toEqual({ applied: 100, defeated: true, blockedByImmunity: false });
    expect(defeatedCount).toBe(1);
    expect(combat.playerHealth.isDefeated).toBe(true);

    anchorManager.resetAll();
    puzzleManager.resetAll();
    combat.reset();
    expect(combat.playerHealth.currentHealth).toBe(100);
    expect(combat.playerHealth.isDefeated).toBe(false);
    expect(combat.isCalibrationCompleted).toBe(false);
    expect(combat.calibrationProgress).toEqual({ destroyed: 0, total: 3 });
    expect(targets.get('target-shielded-03')!.shield?.state).toBe('ACTIVE');
    expect(targets.get('target-standard-01')!.health.currentHealth).toBe(100);

    // 6. Existing Calibration Sequence 01 remains registered and functional alongside Combat Sector 01
    expect(puzzleManager.getPuzzleState('calibration-sequence-01')).toBe('ACTIVE');
    const firstSeqAnchorId = CALIBRATION_SEQUENCE_01_ANCHORS[0]!.id;
    realityManager.switchTo('DIAGNOSTIC');
    const seq1Anchor = anchorManager.activate(firstSeqAnchorId, realityManager.mode);
    expect(seq1Anchor.activated).toBe(true);
    expect(puzzleManager.getPuzzleProgress('calibration-sequence-01')?.completedSteps).toBe(1);
  });
});
