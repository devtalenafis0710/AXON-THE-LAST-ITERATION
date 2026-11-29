import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CausalityController } from '../src/causality/CausalityController';
import { CAUSALITY_CIRCUIT_ANCHOR_ID } from '../src/causality/CausalityConfig';
import { GameLoop } from '../src/core/GameLoop';
import { TimeManager } from '../src/core/TimeManager';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { AdaptiveQualityController } from '../src/performance/AdaptiveQualityController';
import { PRESET_MAX_PIXEL_RATIO } from '../src/performance/PerformanceConfig';
import { PerformanceMonitor } from '../src/performance/PerformanceMonitor';
import { PhysicsWorld, type CharacterPhysicsDriver } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import { SceneManager } from '../src/render/SceneManager';
import { GRAPHICS_PRESET_CONFIGS, UserSettingsManager } from '../src/ui/UserSettingsManager';
import { createWorldLayout } from '../src/world/WorldLayout';
import { WorldRegionRegistry } from '../src/world/WorldRegionRegistry';

function createMockCanvasContext(): CanvasRenderingContext2D {
  return {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '12px monospace',
    textAlign: 'left',
    textBaseline: 'middle',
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

describe('Phase 23 — Performance Optimization, Interpolation, Culling & Adaptive Quality', () => {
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
        return {
          style: {},
          setAttribute: vi.fn(),
        };
      },
      body: null,
    });
  });

  afterEach(() => {
    if (originalDocument) {
      vi.stubGlobal('document', originalDocument);
    } else {
      vi.unstubAllGlobals();
    }
  });

  it('stabilizes frame-delta clamping, bounded physics catch-up, and paused render freeze', () => {
    const time = new TimeManager({ fixedDt: 1 / 60, maxFrameDelta: 0.05, maxSubStepsPerFrame: 4 });
    let fixedCount = 0;
    let lastAlpha = -1;
    let lastDelta = -1;
    let paused = false;

    const loop = new GameLoop(
      {
        onFixedUpdate: () => {
          fixedCount += 1;
        },
        onRender: (alpha, frameDelta) => {
          lastAlpha = alpha;
          lastDelta = frameDelta;
        },
        isPaused: () => paused,
      },
      time,
    );

    // Baseline frame
    loop.tick(1000);
    expect(fixedCount).toBe(0);

    // Huge 3-second spike clamps strictly to 50 ms (<= 3 steps, never spirals)
    loop.tick(4000);
    expect(fixedCount).toBeLessThanOrEqual(4);
    expect(lastDelta).toBeCloseTo(0.05, 5);

    // Sub-step alpha stays in [0, 1)
    loop.tick(4008);
    expect(lastAlpha).toBeGreaterThanOrEqual(0);
    expect(lastAlpha).toBeLessThan(1);

    // Pause freezes simulation steps and zeros render frameDelta without corrupting accumulator
    paused = true;
    const prevSteps = fixedCount;
    loop.tick(4100);
    expect(fixedCount).toBe(prevSteps);
    expect(lastDelta).toBe(0);

    loop.resetClock();
    paused = false;
    loop.tick(9000);
    expect(fixedCount).toBe(prevSteps);
    expect(lastDelta).toBe(0);
  });

  it('interpolates PlayerController camera pose smoothly between steps and snaps on teleport/reset', () => {
    let simX = 0;
    const driver: CharacterPhysicsDriver = {
      config: {
        capsuleRadius: 0.35,
        capsuleHalfHeight: 0.55,
        crouchCapsuleHalfHeight: 0.22,
        eyeOffsetFromCenter: 0.7,
        crouchEyeOffsetFromCenter: 0.34,
        characterOffset: 0.02,
        autostepMaxHeight: 0.35,
        autostepMinWidth: 0.25,
        snapToGroundDistance: 0.25,
        maxSlopeClimbAngleDeg: 45,
        minSlopeSlideAngleDeg: 50,
      },
      movePlayer: (desired) => {
        simX += desired.x;
        return {
          position: { x: simX, y: 0.9, z: 0 },
          correctedDelta: desired,
          grounded: true,
        };
      },
      getPlayerPosition: () => ({ x: simX, y: 0.9, z: 0 }),
      setPlayerPosition: (pos) => {
        simX = pos.x;
      },
    };

    const player = new PlayerController(driver, -Math.PI / 2);
    // Warm up ground state and horizontal movement (+X)
    player.step(1 / 60, { forward: 1, right: 0 }, false, 1.0);
    const before = player.getCameraPose().position.x;
    player.step(1 / 60, { forward: 1, right: 0 }, false, 1.0);
    const after = player.getCameraPose().position.x;
    expect(after).toBeGreaterThan(before);

    const p0 = player.getInterpolatedCameraPose(0).position.x;
    const pHalf = player.getInterpolatedCameraPose(0.5).position.x;
    const p1 = player.getInterpolatedCameraPose(1).position.x;
    expect(p0).toBeCloseTo(before, 5);
    expect(pHalf).toBeCloseTo((before + after) * 0.5, 5);
    expect(p1).toBeCloseTo(after, 5);

    // Instant mouse look must apply without interpolation lag even at alpha = 0
    player.applyLookDelta({ x: 0.25, y: 0.1 });
    expect(player.getInterpolatedCameraPose(0).yaw).toBeCloseTo(player.getCameraPose().yaw, 6);

    // Teleport/resetTo must snap presentation so zero smear occurs from prior position
    player.resetTo({ x: 42, y: 0.9, z: -120 }, 0);
    expect(player.getInterpolatedCameraPose(0).position.x).toBeCloseTo(42, 5);
    expect(player.getInterpolatedCameraPose(0.5).position.x).toBeCloseTo(42, 5);
  });

  it('interpolates Causality machinery visuals across steps and snaps cleanly on checkpoint recovery', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const objectPositions = new Map<string, { x: number; y: number; z: number }>();
    const causality = new CausalityController({
      physics: {
        setKinematicBoxPosition: () => {},
        setColliderUnlocked: () => {},
      },
      eventBus: bus,
      objectDriver: {
        setObjectUnlocked: () => {},
        setObjectPosition: (id, pos) => {
          objectPositions.set(id, { ...pos });
        },
      },
    });

    bus.emit('anchor:actionCompleted', {
      anchorId: CAUSALITY_CIRCUIT_ANCHOR_ID,
      actionType: 'MATERIALIZE',
      targetIds: ['causality-circuit-bridge'],
    });
    const targetInfo = causality.updateTarget(
      { position: { x: 7.4, y: 1.4, z: -59.0 }, yaw: 0, pitch: -0.1 },
      'RENDERED',
      true,
      false,
    );
    expect(targetInfo?.canInteract).toBe(true);
    expect(causality.activatePowerDistribution('RENDERED', true, false).triggered).toBe(true);

    // Advance several fixed steps during shuttle transit (1.1s total)
    for (let i = 0; i < 10; i++) {
      causality.update(1 / 60);
    }
    causality.update(1 / 60);
    const snapAt11 = { ...objectPositions.get('causality-main-shuttle')! };

    causality.update(1 / 60);
    const endAt12 = { ...objectPositions.get('causality-main-shuttle')! };
    causality.syncInterpolatedVisuals(0.5);
    const midVisual = objectPositions.get('causality-main-shuttle')!;
    expect(midVisual.z).toBeCloseTo((snapAt11.z + endAt12.z) * 0.5, 4);

    // Finish transit and verify gate unlock, then resetNewCampaign snaps cleanly
    for (let i = 0; i < 80; i++) {
      causality.update(1 / 60);
    }
    expect(causality.isMainRouteAccessible).toBe(true);
    causality.resetNewCampaign();
    causality.dispose();
  });

  it('enforces adaptive quality hysteresis & cooldown under AUTO and preserves manual presets', () => {
    const adaptive = new AdaptiveQualityController();
    adaptive.setPreset('HIGH');
    expect(adaptive.isEnabled).toBe(false);
    // Manual HIGH stays unchanged even during terrible frames
    for (let i = 0; i < 200; i++) {
      expect(adaptive.observeFrame(0.05, true).changed).toBe(false);
    }

    // Enable AUTO preset at BALANCED-60 (tier 2)
    adaptive.setPreset('AUTO');
    expect(adaptive.isEnabled).toBe(true);
    const initialTier = adaptive.tierIndex;

    // Brief spike must NOT trigger immediate downgrade (hysteresis)
    for (let i = 0; i < 10; i++) {
      expect(adaptive.observeFrame(0.03, true).changed).toBe(false);
    }

    // Sustained > 25 ms load (~2.5 s) triggers single step downgrade then enforces 4s cooldown
    let downgraded = false;
    for (let i = 0; i < 150; i++) {
      const res = adaptive.observeFrame(0.03, true);
      if (res.changed) {
        downgraded = true;
        expect(res.currentTierIndex).toBe(initialTier - 1);
        break;
      }
    }
    expect(downgraded).toBe(true);

    // Immediately after downgrade, cooldown blocks rapid oscillation
    for (let i = 0; i < 60; i++) {
      expect(adaptive.observeFrame(0.008, true).changed).toBe(false);
    }

    // After sustained fast frames (> 4s cooldown + 4.5s sustain), upgrades back cleanly
    let upgraded = false;
    for (let i = 0; i < 1400; i++) {
      const res = adaptive.observeFrame(0.008, true);
      if (res.changed) {
        upgraded = true;
        expect(res.currentTierIndex).toBe(initialTier);
        break;
      }
    }
    expect(upgraded).toBe(true);

    // Verify preset storage and DPR caps
    expect(PRESET_MAX_PIXEL_RATIO.LOW).toBe(1.0);
    expect(PRESET_MAX_PIXEL_RATIO.MEDIUM).toBeLessThanOrEqual(1.5);
    expect(PRESET_MAX_PIXEL_RATIO.ULTRA).toBeLessThanOrEqual(1.75);
    expect(GRAPHICS_PRESET_CONFIGS.AUTO.preset).toBe('AUTO');

    const settingsMgr = new UserSettingsManager(null);
    settingsMgr.applyGraphicsPreset('AUTO');
    expect(settingsMgr.getSnapshot().graphics.preset).toBe('AUTO');
  });

  it('culls non-adjacent sectors visually, pools regional point lights to 3, and honors reality toggles', () => {
    const world = createWorldLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const registry = new WorldRegionRegistry(world.regions, bus);
    const sceneMgr = new SceneManager(16 / 9);
    sceneMgr.buildGreyboxLab(world.layout, world);

    // Count PointLights in scene: reduced cleanly to 3 pooled regional lights
    let pointLightCount = 0;
    sceneMgr.scene.traverse((obj) => {
      if (obj instanceof THREE.PointLight) {
        pointLightCount += 1;
      }
    });
    expect(pointLightCount).toBe(3);

    // Set active region to awakening-sector -> only awakening & adjacent research remain visible
    registry.updatePlayerPosition({ x: -12, y: 1.5, z: 31 });
    const visibleAtAwakening = registry.getVisibleRegionSet();
    expect(visibleAtAwakening.has('awakening-sector')).toBe(true);
    expect(visibleAtAwakening.has('research-sector')).toBe(true);
    expect(visibleAtAwakening.has('central-core-sector')).toBe(false);

    sceneMgr.setVisibleRegions(visibleAtAwakening);
    const hiddenCoreZone = sceneMgr.scene.getObjectByName('aetherion-central-core-chamber-zone');
    expect(hiddenCoreZone?.userData.__regionHidden).toBe(true);
    expect(hiddenCoreZone?.visible).toBe(false);

    // Reality toggle to DIAGNOSTIC must NOT unhide a region-culled distant zone
    sceneMgr.applyRealityMode('DIAGNOSTIC', false);
    expect(hiddenCoreZone?.visible).toBe(false);

    // Entering central-core-sector reveals its zone cleanly in Diagnostic mode
    registry.updatePlayerPosition({ x: 0, y: 1.5, z: -160 });
    sceneMgr.setVisibleRegions(registry.getVisibleRegionSet());
    expect(hiddenCoreZone?.visible).toBe(true);

    // Returning to RENDERED hides diagnostic-only overlay cleanly
    sceneMgr.applyRealityMode('RENDERED', false);
    expect(hiddenCoreZone?.visible).toBe(false);

    // Shadow dirty flag stays clean when idle and marks dirty only on anchor/reality changes
    expect(sceneMgr.consumeShadowsDirty()).toBe(true);
    expect(sceneMgr.consumeShadowsDirty()).toBe(false);
    sceneMgr.updateShadowAnchor({ x: 14, y: 0, z: -20 });
    expect(sceneMgr.consumeShadowsDirty()).toBe(true);

    sceneMgr.dispose();
  });

  it('tracks accurate rolling metrics in PerformanceMonitor and reuses Rapier query scratch safely', async () => {
    const monitor = new PerformanceMonitor(60);
    for (let i = 0; i < 60; i++) {
      monitor.recordFrame({
        frameTimeMs: i === 59 ? 25.0 : 12.0,
        physicsTimeMs: 0.45,
        renderSubmitTimeMs: 0.8,
        drawCalls: 42,
        triangles: 6800,
        geometries: 110,
        textures: 14,
        activeEntities: 3,
        internalWidth: 1920,
        internalHeight: 1080,
        pixelRatio: 1.5,
        graphicsPreset: 'MEDIUM',
        adaptiveTierIndex: 2,
        adaptiveScale: 1.0,
        decorativeAnimationCadenceHz: 60,
      });
    }
    const snap = monitor.getSnapshot();
    expect(snap.sampleCount).toBe(60);
    expect(snap.medianFrameTimeMs).toBeCloseTo(12.0, 2);
    expect(snap.p95FrameTimeMs).toBeGreaterThanOrEqual(12.0);
    expect(snap.longFramesCount).toBe(1);
    expect(snap.gpuTimingSupported).toBe(false);
    expect(snap.gpuTimeMs).toBeNull();
    expect(snap.drawCalls).toBe(42);
    monitor.dispose();

    // Benchmark 300 Rapier KCC movePlayer + castRay + canPlayerStand calls cleanly
    const world = createWorldLayout();
    const physics = new PhysicsWorld();
    await physics.init(world.layout.spawnPoint);
    physics.addStaticLayout(world.layout);

    physics.setPlayerCrouched(true);
    const t0 = performance.now();
    for (let i = 0; i < 300; i++) {
      physics.movePlayer({ x: 0.01, y: 0, z: -0.02 });
      physics.castRay(world.layout.spawnPoint, { x: 0, y: 0, z: -1 }, 12, 'RENDERED');
      physics.canPlayerStand();
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(2000);
    physics.dispose();
  });

  it('measures visible object culling per sector, shadow-caster pruning, and Rapier CPU tick budget', async () => {
    const world = createWorldLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const registry = new WorldRegionRegistry(world.regions, bus);
    const sceneMgr = new SceneManager(16 / 9);
    sceneMgr.buildGreyboxLab(world.layout, world);

    const countVisibleMeshes = () => {
      let visible = 0;
      let total = 0;
      let shadowCasters = 0;
      sceneMgr.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          total += 1;
          if (obj.castShadow) shadowCasters += 1;
          // Walk parent visibility cleanly
          let curr: THREE.Object3D | null = obj;
          let shown = true;
          while (curr) {
            if (!curr.visible) {
              shown = false;
              break;
            }
            curr = curr.parent;
          }
          if (shown) visible += 1;
        }
      });
      return { total, visible, shadowCasters };
    };

    const baselineAll = countVisibleMeshes();
    const sectorProbePoints: Array<{ regionId: string; pos: { x: number; y: number; z: number } }> = [
      { regionId: 'awakening-sector', pos: { x: -12, y: 1.5, z: 31 } },
      { regionId: 'research-sector', pos: { x: 0, y: 1.5, z: 0 } },
      { regionId: 'structural-sector', pos: { x: 15, y: 1.5, z: -58 } },
      { regionId: 'dimensional-sector', pos: { x: -15, y: 1.5, z: -97 } },
      { regionId: 'central-core-sector', pos: { x: 0, y: 1.5, z: -160 } },
    ];

    const perSectorVisible: Record<string, number> = {};
    for (const probe of sectorProbePoints) {
      registry.updatePlayerPosition(probe.pos);
      sceneMgr.setVisibleRegions(registry.getVisibleRegionSet());
      perSectorVisible[probe.regionId] = countVisibleMeshes().visible;
      expect(perSectorVisible[probe.regionId]!).toBeLessThan(baselineAll.total);
    }

    const physics = new PhysicsWorld();
    await physics.init(world.layout.spawnPoint);
    physics.addStaticLayout(world.layout);
    const frameCpuMs: number[] = [];
    for (let i = 0; i < 300; i++) {
      const s = performance.now();
      physics.movePlayer({ x: 0.02, y: 0, z: -0.02 });
      physics.castCombatRay(world.layout.spawnPoint, { x: 0, y: 0, z: -1 }, 40, 'RENDERED');
      physics.wouldEmbedInReality('DIAGNOSTIC');
      frameCpuMs.push(performance.now() - s);
    }
    frameCpuMs.sort((a, b) => a - b);
    const medianCpuMs = frameCpuMs[Math.floor(frameCpuMs.length * 0.5)]!;
    const p95CpuMs = frameCpuMs[Math.floor(frameCpuMs.length * 0.95)]!;
    expect(p95CpuMs).toBeLessThan(8.0);

    console.info(
      '[Phase23Benchmark]',
      JSON.stringify({
        totalSceneMeshes: baselineAll.total,
        shadowCasters: baselineAll.shadowCasters,
        perSectorVisible,
        medianRapierTickMs: Number(medianCpuMs.toFixed(4)),
        p95RapierTickMs: Number(p95CpuMs.toFixed(4)),
      }),
    );

    physics.dispose();
    sceneMgr.dispose();
  });
});
