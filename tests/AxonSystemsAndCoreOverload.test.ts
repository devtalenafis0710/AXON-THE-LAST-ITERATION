import { describe, expect, it } from 'vitest';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { BossPhaseController } from '../src/bosses/BossPhaseController';
import { ArenaConfigurationRegistry } from '../src/bosses/arena/ArenaConfigurationRegistry';
import { ArenaReconstructionController } from '../src/bosses/arena/ArenaReconstructionController';
import {
  AXON_ANCHOR_DEFINITIONS,
  AXON_ARENA_CONFIGURATIONS,
  AXON_ARENA_STRUCTURES,
  AXON_DEFINITION,
} from '../src/bosses/axon/AxonConfig';
import { AxonContinuityController } from '../src/bosses/axon/AxonContinuityController';
import { AxonCoreSynchronizationController } from '../src/bosses/axon/AxonCoreSynchronization';
import { AxonFinalSequence } from '../src/bosses/axon/AxonFinalSequence';
import { CENTRAL_CORE_CHAMBER_DEFINITION } from '../src/bosses/axon/AxonArenaDefinition';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

const NOOP_VISUAL: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

describe('Phase 09D AXON 4-Phase Controller, Synchronization Stations & Core Overload', () => {
  it('supports 4 canonical AXON phases, 1 HP Phase-4 floor clamp, and continuity Phase-3 switching', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const phases = new BossPhaseController(AXON_DEFINITION.phases);

    expect(phases.totalPhases).toBe(4);
    expect(phases.currentPhase.displayName).toBe('THE CREATOR');
    expect(phases.currentPhase.nextPhaseHealthThreshold).toBe(1200);

    // Clamp massive overkill from 1600 down to Phase 1 threshold (1200) -> max allowed 400
    expect(phases.clampDamageForCurrentPhase(1600, 9999)).toBe(400);
    expect(phases.shouldTriggerTransition(1200)).toBe(true);

    const p2 = phases.advanceToNextPhase()!;
    expect(p2.displayName).toBe('THE ARCHITECT');
    expect(phases.clampDamageForCurrentPhase(1200, 9999)).toBe(400);

    const p3 = phases.advanceToNextPhase()!;
    expect(p3.displayName).toBe('THE UNRENDERED');
    expect(phases.clampDamageForCurrentPhase(800, 9999)).toBe(400);

    const p4 = phases.advanceToNextPhase()!;
    expect(p4.displayName).toBe('THE LAST ITERATION');
    expect(p4.minHealthFloor).toBe(1);

    // Phase 4 ordinary attacks clamp strictly at 1 HP so AXON cannot die prematurely
    expect(phases.clampDamageForCurrentPhase(400, 1000)).toBe(399);
    expect(phases.clampDamageForCurrentPhase(1, 50)).toBe(0);

    // Continuity controller stays inactive in Phases 1/2, active in Phase 3, and converges cleanly
    const continuity = new AxonContinuityController(bus);
    expect(continuity.getVulnerabilityPolicy()).toBe('BOTH_REALITIES');
    continuity.update(10, true);
    expect(continuity.getVulnerabilityPolicy()).toBe('BOTH_REALITIES');

    continuity.setEnabled(true);
    expect(continuity.state).toBe('RENDERED_ALIGNED');
    continuity.update(6.1, true);
    expect(continuity.state).toBe('TRANSITIONING');
    continuity.update(0.65, true);
    expect(continuity.state).toBe('DIAGNOSTIC_ALIGNED');
    expect(continuity.getVulnerabilityPolicy()).toBe('DIAGNOSTIC_ONLY');

    expect(continuity.enterConverged()).toBe(true);
    expect(continuity.getVulnerabilityPolicy()).toBe('BOTH_REALITIES');
  });

  it('enforces unique Guardian Core sync prerequisites, rejects duplicate sync, and completes Core Overload + COMPLETED game state once', async () => {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);

    try {
      const executor = new AnchorActionExecutor(physics, NOOP_VISUAL);
      const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL, bus);
      anchorManager.registerAll(AXON_ANCHOR_DEFINITIONS);

      const registry = new ArenaConfigurationRegistry();
      registry.registerStructures(AXON_ARENA_STRUCTURES);
      registry.registerConfigurations(AXON_ARENA_CONFIGURATIONS);
      const arenaCtrl = new ArenaReconstructionController(
        CENTRAL_CORE_CHAMBER_DEFINITION.id,
        'axon',
        registry,
        physics,
        NOOP_VISUAL,
        bus,
      );

      let ownedCores = new Set(['sentinel-core', 'mason-core']); // Missing paradox-core!
      const syncCtrl = new AxonCoreSynchronizationController({
        anchorManager,
        arenaController: arenaCtrl,
        hasCore: (id) => ownedCores.has(id),
        eventBus: bus,
      });

      arenaCtrl.applyConfiguration('axon-last-iteration');
      for (const id of [
        'anchor-axon-final-access',
        'anchor-axon-final-form',
        'anchor-axon-final-continuity',
      ]) {
        anchorManager.setAnchorState(id, 'AVAILABLE');
      }
      syncCtrl.activatePhase4Stations();

      // Activate all 3 anchors & physically complete structures
      expect(anchorManager.activate('anchor-axon-final-access', 'DIAGNOSTIC').activated).toBe(true);
      arenaCtrl.syncStateFromExternal('axon-sync-access-gate', { barrierUnlocked: true });
      expect(anchorManager.activate('anchor-axon-final-form', 'DIAGNOSTIC').activated).toBe(true);
      for (let i = 0; i < 30; i++) anchorManager.update(0.05);
      const formPos = physics.getKinematicBoxPosition('axon-sync-form-block')!;
      arenaCtrl.syncStateFromExternal('axon-sync-form-block', { position: formPos });
      expect(anchorManager.activate('anchor-axon-final-continuity', 'DIAGNOSTIC').activated).toBe(true);
      arenaCtrl.syncStateFromExternal('axon-sync-continuity-relay', { materialized: true });

      // Without paradox-core, sync stays at 2/3!
      expect(syncCtrl.evaluate()).toBe(false);
      expect(syncCtrl.synchronizedCount).toBe(2);

      // Granting 3rd core finishes 3/3 sync deterministically once
      let syncCompletedEvents = 0;
      bus.on('guardianCore:synchronizationCompleted', () => {
        syncCompletedEvents += 1;
      });
      ownedCores.add('paradox-core');
      expect(syncCtrl.evaluate()).toBe(true);
      expect(syncCtrl.synchronizedCount).toBe(3);
      expect(syncCtrl.evaluate()).toBe(true);
      expect(syncCompletedEvents).toBe(1);

      // Core Overload prerequisite & targeting validation
      const finalSeq = new AxonFinalSequence(physics, bus);
      const badPrereq = finalSeq.tryTrigger(
        { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 },
        'RENDERED',
        {
          isPhaseFour: true,
          hasAllThreeCores: true,
          isAllSynchronized: true,
          coreExposed: true,
          axonHealth: 25, // Must be <= 1 HP
          isPlaying: true,
          playerAlive: true,
        },
      );
      expect(badPrereq.activated).toBe(false);

      // Too far away (> 4.2m) is rejected
      const tooFar = finalSeq.tryTrigger(
        { position: { x: 0, y: 1.5, z: -145.0 }, yaw: 0, pitch: 0 },
        'RENDERED',
        {
          isPhaseFour: true,
          hasAllThreeCores: true,
          isAllSynchronized: true,
          coreExposed: true,
          axonHealth: 1,
          isPlaying: true,
          playerAlive: true,
        },
      );
      expect(tooFar.activated).toBe(false);

      // Valid range + facing north toward terminal (0, 1.35, -156.2) -> ACTIVATING!
      const okTrig = finalSeq.tryTrigger(
        { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 },
        'RENDERED',
        {
          isPhaseFour: true,
          hasAllThreeCores: true,
          isAllSynchronized: true,
          coreExposed: true,
          axonHealth: 1,
          isPlaying: true,
          playerAlive: true,
        },
      );
      expect(okTrig.activated).toBe(true);
      expect(finalSeq.isActivating).toBe(true);

      // Duplicate trigger while activating is rejected cleanly
      const dupTrig = finalSeq.tryTrigger(
        { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 },
        'RENDERED',
        {
          isPhaseFour: true,
          hasAllThreeCores: true,
          isAllSynchronized: true,
          coreExposed: true,
          axonHealth: 1,
          isPlaying: true,
          playerAlive: true,
        },
      );
      expect(dupTrig.activated).toBe(false);

      // Commit completion -> emits game:completed once and advances GameStateMachine to COMPLETED
      const gsm = new GameStateMachine('PLAYING', bus);
      let completedCount = 0;
      let commitCount = 0;
      bus.on('game:completed', () => {
        completedCount += 1;
        if (gsm.canTransition('COMPLETED')) gsm.transition('COMPLETED');
      });

      finalSeq.update(1.1, true, ['sentinel-core', 'mason-core', 'paradox-core'], () => {
        commitCount += 1;
      });
      finalSeq.update(0.5, true, ['sentinel-core', 'mason-core', 'paradox-core'], () => {
        commitCount += 1;
      });

      expect(commitCount).toBe(1);
      expect(completedCount).toBe(1);
      expect(finalSeq.isCompleted).toBe(true);
      expect(gsm.state).toBe('COMPLETED');

      // Supports replay reset cleanly
      gsm.transition('READY');
      expect(gsm.state).toBe('READY');
      finalSeq.dispose();
    } finally {
      physics.dispose();
    }
  });
});
