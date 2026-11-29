import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioEventRouter } from '../src/audio/AudioEventRouter';
import { AudioManager } from '../src/audio/AudioManager';
import { ALL_SOUND_DEFINITIONS } from '../src/audio/sound-design/SoundRegistryCatalog';
import { AxonVisualFactory } from '../src/bosses/axon/AxonVisualFactory';
import { MasonVisualFactory } from '../src/bosses/mason/MasonVisualFactory';
import { ParadoxVisualFactory } from '../src/bosses/paradox/ParadoxVisualFactory';
import { SentinelVisualFactory } from '../src/bosses/sentinel/SentinelVisualFactory';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { EnemyVisualFactory } from '../src/enemies/EnemyVisualFactory';
import { DIFFICULTY_PROFILES } from '../src/gameplay/DifficultyConfig';
import { RECOVERY_STATION_DEFINITIONS } from '../src/healing/HealingConfig';
import { HealingController } from '../src/healing/HealingController';
import { RecoveryStationManager } from '../src/healing/RecoveryStationManager';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import { RealityRenderRegistry } from '../src/reality/RealityRenderRegistry';
import { buildAetherionFacility } from '../src/render/environment/AetherionFacilityBuilder';
import { getSectorLightingProfile } from '../src/render/environment/EnvironmentLightingRegistry';
import { RecoveryStationVisuals } from '../src/render/environment/RecoveryStationVisuals';
import { RendererDeviceViewmodel } from '../src/render/RendererDeviceViewmodel';
import { createWorldLayout } from '../src/world/WorldLayout';
import type { WorldRegionId } from '../src/world/WorldTypes';

function createMockCanvasContext(): CanvasRenderingContext2D {
  return {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '12px monospace',
    textAlign: 'left',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

describe('Post-RC Gameplay Expansion (Jumping, Vitality Recovery & Cinematic Visual Overhaul)', () => {
  const dt = 1 / 60;

  describe('Part A — Physics-Based Jumping, Coyote Time, Buffering & Chasm/Gate Safety (Rapier)', () => {
    it('executes a calibrated ~1.1m jump, rejects double-jumps, handles coyote time, buffering, pause, and ceiling hits', async () => {
      const world = new PhysicsWorld();
      await world.init({ x: 0, y: 0.92, z: 0 });
      try {
        // Build flat floor + elevated step ledge (x in [4, 8], top at y=1.6) + low ceiling (x in [-8, -4], bottom at y=2.1)
        world.addStaticBox({
          id: 'test-floor',
          center: { x: 0, y: -0.5, z: 0 },
          size: { x: 40, y: 1.0, z: 40 },
          material: 'floor',
        });
        world.addStaticBox({
          id: 'test-ledge',
          center: { x: 6, y: 0.8, z: 0 },
          size: { x: 4, y: 1.6, z: 4 },
          material: 'platform',
        });
        world.addStaticBox({
          id: 'test-low-ceiling',
          center: { x: -6, y: 2.35, z: 0 },
          size: { x: 4, y: 0.5, z: 4 },
          material: 'trim',
        });

        const bus = new TypedEventBus<EngineEventMap>();
        const jumpedEvents: Array<{ takeoffVelocityY: number; coyoteUsed: boolean }> = [];
        const landedEvents: Array<{ impactSpeed: number; heavy: boolean }> = [];
        bus.on('player:jumped', (e) => jumpedEvents.push(e));
        bus.on('player:landed', (e) => landedEvents.push(e));

        const player = new PlayerController(world, 0, {}, bus);

        // Settle onto ground
        for (let i = 0; i < 6; i++) player.step(dt, { forward: 0, right: 0 });
        expect(player.isGrounded).toBe(true);
        expect(player.jumpState).toBe('GROUNDED');
        const restY = player.bodyPosition.y;

        // Pause rejects jump cleanly
        expect(player.requestJump(false)).toBe(false);

        // Grounded jump -> tracks exact ~1.1m rise and rejects mid-air double jump
        expect(player.requestJump(true)).toBe(true);
        player.step(dt, { forward: 0, right: 0 });
        expect(player.jumpState).toBe('ASCENDING');
        expect(jumpedEvents.length).toBe(1);
        expect(jumpedEvents[0]!.coyoteUsed).toBe(false);

        // Mid-ascent double-jump MUST be rejected
        expect(player.requestJump(true)).toBe(false);

        // Mid-jump Phase Dash MUST be rejected (prevents jump+dash chasm stacking)
        expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(false);

        let peakY = player.bodyPosition.y;
        let sawAirborne = false;
        let sawLanding = false;
        for (let i = 0; i < 60; i++) {
          player.step(dt, { forward: 0, right: 0 });
          peakY = Math.max(peakY, player.bodyPosition.y);
          if (player.jumpState === 'AIRBORNE') sawAirborne = true;
          if (player.jumpState === 'LANDING') sawLanding = true;
        }
        const jumpHeight = peakY - restY;
        expect(jumpHeight).toBeGreaterThanOrEqual(1.0);
        expect(jumpHeight).toBeLessThanOrEqual(1.18);
        expect(sawAirborne).toBe(true);
        expect(sawLanding).toBe(true);
        expect(player.isGrounded).toBe(true);
        expect(landedEvents.length).toBeGreaterThanOrEqual(1);

        // Jump buffering: queue jump 60ms before touchdown -> automatically jumps on landing
        expect(player.requestJump(true)).toBe(true);
        player.step(dt, { forward: 0, right: 0 });
        // Advance until descending near floor (vy < -4.5)
        for (let i = 0; i < 36; i++) {
          player.step(dt, { forward: 0, right: 0 });
          if (!player.isGrounded && player.currentVelocity.y < -4.5) {
            expect(player.requestJump(true)).toBe(true);
            break;
          }
        }
        const jumpsBeforeLanding = jumpedEvents.length;
        for (let i = 0; i < 20; i++) player.step(dt, { forward: 0, right: 0 });
        expect(jumpedEvents.length).toBe(jumpsBeforeLanding + 1);

        // Coyote time (100ms): walk off elevated ledge at x=6 (edge at x=8), press Space within 67ms
        player.resetTo({ x: 7.85, y: 2.52, z: 0 }, -Math.PI / 2); // facing +X
        for (let i = 0; i < 5; i++) player.step(dt, { forward: 0, right: 0 });
        expect(player.isGrounded).toBe(true);
        // Step off edge
        for (let i = 0; i < 20; i++) {
          player.step(dt, { forward: 1, right: 0 });
          if (!player.isGrounded) break;
        }
        expect(player.isGrounded).toBe(false);
        // 2 frames (~33ms) after stepping off -> still inside 100ms coyote window
        player.step(dt, { forward: 1, right: 0 });
        player.step(dt, { forward: 1, right: 0 });
        const countBeforeCoyote = jumpedEvents.length;
        expect(player.requestJump(true)).toBe(true);
        player.step(dt, { forward: 1, right: 0 });
        expect(jumpedEvents.length).toBe(countBeforeCoyote + 1);
        expect(jumpedEvents[jumpedEvents.length - 1]!.coyoteUsed).toBe(true);

        // Ceiling collision: standing under low ceiling (bottom at y=2.1, capsule top ~1.82 -> 0.28m clearance)
        player.resetTo({ x: -6, y: 0.92, z: 0 }, 0);
        for (let i = 0; i < 5; i++) player.step(dt, { forward: 0, right: 0 });
        const underCeilingStartY = player.bodyPosition.y;
        expect(player.requestJump(true)).toBe(true);
        let maxCeilingY = underCeilingStartY;
        for (let i = 0; i < 30; i++) {
          player.step(dt, { forward: 0, right: 0 });
          maxCeilingY = Math.max(maxCeilingY, player.bodyPosition.y);
        }
        // Must stop well below ceiling (bottom 2.1 - half capsule 0.9 = center 1.2) and never clip above
        expect(maxCeilingY).toBeLessThan(1.35);
      } finally {
        world.dispose();
      }
    });

    it('prevents jumping or jump-dashing over locked Guardian gates or across unmaterialized 6.0m puzzle chasms', async () => {
      const bundle = createWorldLayout();
      const world = new PhysicsWorld();
      await world.init({ x: 0, y: 0.92, z: -18.5 });
      try {
        world.addStaticLayout(bundle.layout);
        const player = new PlayerController(world, 0);

        // 1. Attempt to sprint-jump over locked sentinel-entrance-gate (z = -20.5, 4.0m tall under lintel)
        for (let i = 0; i < 10; i++) player.step(dt, { forward: 0, right: 0 });
        for (let i = 0; i < 20; i++) {
          if (i === 6) player.requestJump(true);
          player.step(dt, { forward: 1, right: 0 }, true);
        }
        // Must remain south of sentinel-entrance-gate (z > -20.5)
        expect(player.bodyPosition.z).toBeGreaterThan(-20.4);

        // 2. Attempt to sprint-jump across the 6.0m Calibration Sequence 01 chasm (x=-10.6 -> x=-16.6 at y=1.6)
        //    with demo-inactive-platform unmaterialized!
        player.resetTo({ x: -7.5, y: 2.52, z: -11.0 }, Math.PI / 2); // facing -X toward annex
        for (let i = 0; i < 8; i++) player.step(dt, { forward: 0, right: 0 });
        expect(player.isGrounded).toBe(true);

        // Sprint west toward ledge x=-10.6, jump right at edge, try air-dash
        for (let i = 0; i < 80; i++) {
          if (player.bodyPosition.x <= -10.2 && player.isGrounded) {
            player.requestJump(true);
          }
          if (!player.isGrounded) {
            // Attempting Phase Dash mid-jump must be rejected
            expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(false);
          }
          player.step(dt, { forward: 1, right: 0 }, true);
        }
        // Player must fall to ground floor (y < 1.5) and NEVER reach the elevated calibration-annex-deck (x <= -16.6, y >= 2.2)
        const reachedAnnexDeck = player.bodyPosition.x <= -16.4 && player.bodyPosition.y >= 2.1;
        expect(reachedAnnexDeck).toBe(false);
      } finally {
        world.dispose();
      }
    });
  });

  describe('Part B — Vitality Recovery System (H), Difficulty Scaling & AETHERION Recovery Stations (E)', () => {
    it('enforces 1.0s channel, atomic +35 HP heal, 100 HP clamp, 5.0s cooldown, charge depletion, interruption, pause, and difficulty scaling', () => {
      const bus = new TypedEventBus<EngineEventMap>();
      const fakePhysics = { castRay: () => null, castCombatRay: () => null };
      const combat = new CombatSystem(fakePhysics, { eventBus: bus });
      const healing = new HealingController(combat.playerHealth, { eventBus: bus });

      const events: string[] = [];
      bus.on('healing:started', () => events.push('started'));
      bus.on('healing:completed', () => events.push('completed'));
      bus.on('healing:interrupted', ({ reason }) => events.push(`interrupted:${reason}`));

      // Reject at full health
      expect(healing.getSnapshot(true).hudStatus).toBe('VITALITY FULL');
      expect(healing.tryStartHeal(true)).toBe(false);

      // Damage player to 40 HP
      combat.damagePlayer(60, 'test-hazard');
      expect(combat.playerHealth.currentHealth).toBe(40);
      expect(healing.getSnapshot(true).hudStatus).toBe('RECOVERY AVAILABLE');

      // Pause blocks healing start & freezes active channel
      expect(healing.tryStartHeal(false)).toBe(false);
      expect(healing.tryStartHeal(true)).toBe(true);
      expect(healing.currentState).toBe('HEALING');
      // Duplicate H rejected while channeling
      expect(healing.tryStartHeal(true)).toBe(false);
      healing.update(0.5, false); // paused -> no progress!
      expect(healing.getSnapshot(false).channelProgress).toBe(0);

      // Damage interrupts channel cleanly (0 HP restored, charge preserved atomically)
      healing.update(0.45, true);
      combat.damagePlayer(10, 'enemy-bolt'); // drops 40 -> 30 HP & interrupts
      expect(combat.playerHealth.currentHealth).toBe(30);
      expect(healing.currentState).toBe('READY');
      expect(healing.remainingCharges).toBe(3);

      // Phase Dash also interrupts incomplete channel cleanly
      expect(healing.tryStartHeal(true)).toBe(true);
      healing.update(0.4, true);
      bus.emit('dash:started', { direction: { x: 0, y: 0, z: -1 }, duration: 0.2, distance: 5 });
      bus.emit('dash:ended', { distanceMoved: 5, obstructed: false });
      expect(healing.currentState).toBe('READY');
      expect(healing.remainingCharges).toBe(3);
      expect(combat.playerHealth.currentHealth).toBe(30);

      // Complete valid channel (1.0s) -> atomic +35 HP (30 -> 65) & 5.0s cooldown
      expect(healing.tryStartHeal(true)).toBe(true);
      healing.update(1.0, true);
      expect(combat.playerHealth.currentHealth).toBe(65);
      expect(healing.remainingCharges).toBe(2);
      expect(healing.currentState).toBe('COOLDOWN');
      expect(healing.getSnapshot(true).hudStatus).toBe('RECOVERY COOLDOWN');
      // Rejected during cooldown
      expect(healing.tryStartHeal(true)).toBe(false);

      // Wait 5.0s cooldown -> READY
      healing.update(5.0, true);
      expect(healing.currentState).toBe('READY');

      // Second heal clamps cleanly at 100 HP (65 + 35 = 100)
      expect(healing.tryStartHeal(true)).toBe(true);
      healing.update(1.0, true);
      expect(combat.playerHealth.currentHealth).toBe(100);
      expect(healing.remainingCharges).toBe(1);
      healing.update(5.0, true);

      // Difficulty scaling check: STORY 40 HP, STANDARD 35 HP, HARD 30 HP
      expect(DIFFICULTY_PROFILES.STORY.healAmountPerCharge).toBe(40);
      expect(DIFFICULTY_PROFILES.STANDARD.healAmountPerCharge).toBe(35);
      expect(DIFFICULTY_PROFILES.HARD.healAmountPerCharge).toBe(30);

      healing.setHealAmount(DIFFICULTY_PROFILES.HARD.healAmountPerCharge);
      combat.damagePlayer(50, 'boss');
      expect(healing.tryStartHeal(true)).toBe(true);
      healing.update(1.0, true);
      expect(combat.playerHealth.currentHealth).toBe(80); // 50 + 30
      expect(healing.remainingCharges).toBe(0);
      expect(healing.currentState).toBe('DEPLETED');
      expect(healing.getSnapshot(true).hudStatus).toBe('NO CHARGES');
      expect(healing.tryStartHeal(true)).toBe(false);

      // Checkpoint recovery restores >= 2 charges (campaign) and 3/3 (boss)
      healing.restoreForCheckpoint(false);
      expect(healing.remainingCharges).toBe(2);
      expect(healing.currentState).toBe('READY');
      healing.restoreForCheckpoint(true);
      expect(healing.remainingCharges).toBe(3);

      // Defeat prevents healing
      combat.damagePlayer(200, 'lethal');
      expect(combat.playerHealth.isDefeated).toBe(true);
      expect(healing.tryStartHeal(true)).toBe(false);

      expect(events).toContain('interrupted:damage');
      expect(events).toContain('interrupted:phase_dash');
      expect(events.filter((e) => e === 'completed').length).toBe(3);

      healing.dispose();
      combat.dispose();
    });

    it('verifies all 5 AETHERION Recovery Stations are collision-free in Rapier, refill charges on [E], and lock during active boss battles', async () => {
      const bundle = createWorldLayout();
      const world = new PhysicsWorld();
      await world.init({ x: 0, y: 0.92, z: 0 });
      try {
        world.addStaticLayout(bundle.layout);
        expect(RECOVERY_STATION_DEFINITIONS.length).toBe(5);

        // Every station housing must sit completely clear of walls/obstacles in Rapier!
        for (const station of RECOVERY_STATION_DEFINITIONS) {
          const isFree = world.isBoxFreeInWorld(
            { x: station.position.x, y: station.position.y + 0.95, z: station.position.z },
            { x: 0.8, y: 1.7, z: 0.5 },
            'RENDERED',
            false,
          );
          expect(isFree, `Recovery Station ${station.id} overlaps world geometry!`).toBe(true);
        }

        const bus = new TypedEventBus<EngineEventMap>();
        const combat = new CombatSystem(world, { eventBus: bus });
        const healing = new HealingController(combat.playerHealth, { eventBus: bus });
        const stations = new RecoveryStationManager(RECOVERY_STATION_DEFINITIONS, bus);

        // Spend 1 charge so refill is needed
        combat.damagePlayer(45, 'test');
        healing.tryStartHeal(true);
        healing.update(1.0, true);
        expect(healing.remainingCharges).toBe(2);

        const station = RECOVERY_STATION_DEFINITIONS[1]!; // station-research-hub
        const cameraFacingStation = {
          position: { x: station.position.x, y: 1.6, z: station.position.z + 1.5 },
          yaw: 0, // facing -Z toward station
          pitch: 0,
        };

        // Locked during active boss battle!
        const bossLockedTarget = stations.updateTarget(cameraFacingStation, true, healing);
        expect(bossLockedTarget?.canUse).toBe(false);
        expect(bossLockedTarget?.blockedReason).toBe('boss_active');
        expect(stations.tryUseTargeted(true, true, healing)).toBe(false);
        expect(healing.remainingCharges).toBe(2);

        // Usable outside boss battle -> refills charges cleanly to 3/3
        let refilledStationId = '';
        bus.on('healing:stationRefilled', ({ stationId }) => {
          refilledStationId = stationId;
        });
        const readyTarget = stations.updateTarget(cameraFacingStation, false, healing);
        expect(readyTarget?.canUse).toBe(true);
        expect(stations.tryUseTargeted(true, false, healing)).toBe(true);
        expect(healing.remainingCharges).toBe(3);
        expect(refilledStationId).toBe(station.id);

        // Rejects duplicate refill when charges are already full
        const fullTarget = stations.updateTarget(cameraFacingStation, false, healing);
        expect(fullTarget?.canUse).toBe(false);
        expect(fullTarget?.blockedReason).toBe('charges_full');
        expect(stations.tryUseTargeted(true, false, healing)).toBe(false);

        // Visual kiosk creation, update & disposal
        const registry = new RealityRenderRegistry();
        const visuals = new RecoveryStationVisuals(RECOVERY_STATION_DEFINITIONS, registry);
        expect(visuals.group.children.length).toBe(5);
        visuals.triggerRefillFeedback(station.id);
        visuals.update(0.016, false, false);
        visuals.update(0.016, true, false);
        visuals.update(0.016, false, true);
        visuals.dispose();
        registry.clear();

        healing.dispose();
        combat.dispose();
      } finally {
        world.dispose();
      }
    });
  });

  describe('Parts C–F — Bright Realistic Lighting, Sector Material Identities, Clutter Removal, Animations & Audio', () => {
    const originalDocument = globalThis.document;

    beforeEach(() => {
      vi.stubGlobal('document', {
        createElement: (tag: string) => {
          if (tag === 'canvas') {
            return {
              width: 512,
              height: 512,
              getContext: () => createMockCanvasContext(),
            };
          }
          return {};
        },
      });
    });

    afterEach(() => {
      if (originalDocument) {
        vi.stubGlobal('document', originalDocument);
      } else {
        vi.unstubAllGlobals();
      }
    });

    it('provides bright realistic Rendered lighting with distinct sector material palettes and removes floating neon rings', () => {
      const regions: readonly WorldRegionId[] = [
        'awakening-sector',
        'research-sector',
        'structural-sector',
        'dimensional-sector',
        'central-core-sector',
      ];
      for (const region of regions) {
        const profile = getSectorLightingProfile(region);
        // Brighter, lower-fog Rendered Mode vs dark analytical Diagnostic Mode
        expect(profile.renderedFogDensity).toBeLessThanOrEqual(0.01);
        expect(profile.renderedBgHex).toBeGreaterThan(profile.diagnosticBgHex);
      }

      const bundle = createWorldLayout();
      const facility = buildAetherionFacility(bundle.layout, bundle);
      try {
        // Floating neon rotating rings are completely removed
        expect(facility.root.getObjectByName('kinetic-awakening-halo')).toBeUndefined();
        expect(facility.root.getObjectByName('kinetic-foundry-rotor')).toBeUndefined();
        expect(facility.root.getObjectByName('kinetic-dimensional-ring')).toBeUndefined();
        expect(facility.root.getObjectByName('kinetic-core-crown')).toBeUndefined();

        // Grounded static architectural skylight bays exist
        expect(facility.root.getObjectByName('arch-bay-awakening-skylight')).toBeDefined();
        expect(facility.root.getObjectByName('arch-bay-foundry-gantry')).toBeDefined();
        expect(facility.root.getObjectByName('arch-bay-dimensional-truss')).toBeDefined();
        expect(facility.root.getObjectByName('arch-bay-central-core-canopy')).toBeDefined();

        // Distinct material families assigned across sectors
        const shell = facility.root.getObjectByName('aetherion-structural-shell')!;
        const awakeningFloor = (shell.getObjectByName('awakening-floor-main') as THREE.Mesh).material;
        const researchFloor = (shell.getObjectByName('ground-main') as THREE.Mesh).material;
        const foundryFloor = (shell.getObjectByName('mason-chamber-floor') as THREE.Mesh).material;
        const dimensionalFloor = (shell.getObjectByName('paradox-chamber-floor') as THREE.Mesh).material;
        const coreFloor = (shell.getObjectByName('axon-chamber-floor') as THREE.Mesh).material;

        const uniqueFloors = new Set([
          awakeningFloor,
          researchFloor,
          foundryFloor,
          dimensionalFloor,
          coreFloor,
        ]);
        expect(uniqueFloors.size).toBe(5);

        // Neon zone floor wireframes stay hidden in Rendered Mode and appear strictly in Diagnostic Mode
        const encounterZone = facility.root.getObjectByName('aetherion-encounter-01-zone')!;
        expect(encounterZone.visible).toBe(false);
        facility.applyRealityMode('DIAGNOSTIC');
        expect(encounterZone.visible).toBe(true);
        facility.applyRealityMode('RENDERED');
        expect(encounterZone.visible).toBe(false);
      } finally {
        facility.dispose();
      }
    });

    it('animates RendererDeviceViewmodel, enemies, and bosses across jump/heal states and freezes cleanly on pause (dt=0)', () => {
      const vm = new RendererDeviceViewmodel(16 / 9);
      vm.triggerJumpTakeoff();
      vm.update(0.016, {
        isMoving: true,
        isSprinting: false,
        isDashing: false,
        realityMode: 'RENDERED',
        visible: true,
        jumpState: 'ASCENDING',
        landingCompression: 0,
        isHealing: false,
      });
      vm.update(0.016, {
        isMoving: false,
        isSprinting: false,
        isDashing: false,
        realityMode: 'RENDERED',
        visible: true,
        jumpState: 'LANDING',
        landingCompression: 0.7,
        isHealing: true,
        healProgress: 0.65,
      });
      // Pause freeze (dt = 0) must not mutate or throw
      expect(() =>
        vm.update(0, {
          isMoving: false,
          isSprinting: false,
          isDashing: false,
          realityMode: 'RENDERED',
          visible: true,
        }),
      ).not.toThrow();
      vm.dispose();

      // Verify pause freeze (dt=0) on EnemyVisualFactory & all 4 boss factories
      const ef = new EnemyVisualFactory();
      const ev = ef.createVisual('e-pause', 'GLITCH_STALKER', { x: 0, y: 1.5, z: 0 });
      ev.updateVisuals(
        {
          state: 'TELEGRAPH',
          phase: 'RENDERED',
          activeReality: 'RENDERED',
          shieldActive: false,
          isCharging: true,
          chargeProgress: 0.5,
          isDimensionalTransitioning: false,
          transitionAlpha: 1,
          velocitySpeed: 0,
          timeSeconds: 1.0,
        },
        0,
      );
      ef.dispose();

      const sf = new SentinelVisualFactory();
      sf.createSentinelVisual({ x: 0, y: 2, z: -40 }).updateVisuals(
        {
          lifecycleState: 'ACTIVE',
          phaseIndex: 1,
          activeReality: 'RENDERED',
          shieldActive: true,
          activeAbilityId: null,
          abilityPhaseState: 'IDLE',
          windupProgress: 0,
          timeSeconds: 1.0,
        },
        0,
      );
      sf.dispose();

      const mf = new MasonVisualFactory();
      mf.createMasonVisual({ x: 0, y: 2, z: -78 }).updateVisuals(
        {
          lifecycleState: 'ACTIVE',
          phaseIndex: 1,
          activeReality: 'RENDERED',
          shieldActive: true,
          activeAbilityId: null,
          abilityPhaseState: 'IDLE',
          windupProgress: 0,
          timeSeconds: 1.0,
        },
        0,
      );
      mf.dispose();

      const pf = new ParadoxVisualFactory();
      pf.createParadoxVisual({ x: 0, y: 2, z: -117 }).updateVisuals(
        {
          lifecycleState: 'ACTIVE',
          phaseIndex: 1,
          activeReality: 'RENDERED',
          shieldActive: false,
          activeAbilityId: null,
          abilityPhaseState: 'IDLE',
          windupProgress: 0,
          timeSeconds: 1.0,
        },
        0,
      );
      pf.dispose();

      const af = new AxonVisualFactory();
      af.createAxonVisual({ x: 0, y: 3, z: -161 }).updateVisuals(
        {
          lifecycleState: 'ACTIVE',
          phaseIndex: 4,
          activeReality: 'RENDERED',
          shieldActive: false,
          activeAbilityId: null,
          abilityPhaseState: 'IDLE',
          windupProgress: 0,
          timeSeconds: 1.0,
        },
        0,
      );
      af.dispose();
    });

    it('registers and routes all 7 new jump, landing, and healing procedural SFX definitions', () => {
      const expectedIds = [
        'player.jump',
        'player.land.soft',
        'player.land.heavy',
        'healing.start',
        'healing.complete',
        'healing.interrupt',
        'healing.station.refill',
      ];
      const catalogIds = new Set(ALL_SOUND_DEFINITIONS.map((d) => d.id));
      for (const id of expectedIds) {
        expect(catalogIds.has(id), `Missing sound definition: ${id}`).toBe(true);
      }
      expect(ALL_SOUND_DEFINITIONS.length).toBeGreaterThanOrEqual(141);

      const bus = new TypedEventBus<EngineEventMap>();
      const audio = new AudioManager({ eventBus: bus });
      const playSpy = vi.spyOn(audio, 'play');
      const router = new AudioEventRouter(bus, audio);

      bus.emit('player:jumped', { takeoffVelocityY: 6.63, coyoteUsed: false });
      bus.emit('player:landed', { impactSpeed: 5.5, heavy: false });
      bus.emit('player:landed', { impactSpeed: 9.2, heavy: true });
      bus.emit('healing:started', { chargesRemaining: 3, maxCharges: 3, durationSeconds: 1.0 });
      bus.emit('healing:completed', { restoredHealth: 35, chargesRemaining: 2, maxCharges: 3 });
      bus.emit('healing:interrupted', { reason: 'damage', chargesRemaining: 2, maxCharges: 3 });
      bus.emit('healing:stationRefilled', {
        stationId: 'station-research-hub',
        stationName: 'RESEARCH SECTOR RECOVERY STATION',
        charges: 3,
        maxCharges: 3,
      });

      const playedIds = playSpy.mock.calls.map((c) => c[0]);
      for (const id of expectedIds) {
        expect(playedIds).toContain(id);
      }

      router.dispose();
      audio.dispose();
    });
  });
});
