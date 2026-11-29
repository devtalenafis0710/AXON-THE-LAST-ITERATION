import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { MasonVisualFactory } from '../src/bosses/mason/MasonVisualFactory';
import { ParadoxVisualFactory } from '../src/bosses/paradox/ParadoxVisualFactory';
import { AxonVisualFactory } from '../src/bosses/axon/AxonVisualFactory';
import { EnemyVisualFactory } from '../src/enemies/EnemyVisualFactory';
import { CombatEffectsManager } from '../src/render/CombatEffectsManager';
import { buildAetherionFacility } from '../src/render/environment/AetherionFacilityBuilder';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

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

describe('AetherionFacilityBuilder visual & physics alignment', () => {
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

  it('builds visual shell meshes aligned 1:1 with every GreyboxLabLayout collider', () => {
    const layout = createGreyboxLabLayout();
    const facility = buildAetherionFacility(layout);

    try {
      const shell = facility.root.getObjectByName('aetherion-structural-shell');
      expect(shell).toBeDefined();

      for (const box of layout.boxes) {
        const mesh = shell?.getObjectByName(box.id) as THREE.Mesh | undefined;
        expect(mesh, `Missing visual mesh for collider ${box.id}`).toBeDefined();
        expect(mesh!.position.x).toBeCloseTo(box.center.x, 5);
        expect(mesh!.position.y).toBeCloseTo(box.center.y, 5);
        expect(mesh!.position.z).toBeCloseTo(box.center.z, 5);

        if (box.rotation) {
          expect(mesh!.quaternion.x).toBeCloseTo(box.rotation.x, 5);
          expect(mesh!.quaternion.y).toBeCloseTo(box.rotation.y, 5);
          expect(mesh!.quaternion.z).toBeCloseTo(box.rotation.z, 5);
          expect(mesh!.quaternion.w).toBeCloseTo(box.rotation.w, 5);
        }
      }

      expect(facility.root.getObjectByName('aetherion-ceiling')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-doorway-bulkhead')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-east-corridor')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-environmental-details')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-reality-demo-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-combat-calibration-sector')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-encounter-01-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-encounter-02-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-encounter-03-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-guardian-chamber-01-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-guardian-chamber-02-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-guardian-chamber-03-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-central-core-chamber-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-awakening-sector-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-structural-foundry-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-dimensional-wing-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-core-atrium-zone')).toBeDefined();
      expect(facility.root.getObjectByName('aetherion-sector-structural-columns')).toBeDefined();
      expect(facility.root.getObjectByName('sign-awakening-cell')).toBeDefined();
      expect(facility.root.getObjectByName('sign-core-axon-gate')).toBeDefined();
      expect(facility.stats.sectorPropCount).toBeGreaterThan(15);
      expect(facility.stats.signageCount).toBeGreaterThanOrEqual(11);
      expect(facility.root.getObjectByName('anchor-combat-shield')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-warden-02-shield')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-sentinel-01')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-sentinel-02')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-sentinel-03')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-mason-foundation-translate')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-mason-core-access')).toBeDefined();
      expect(facility.root.getObjectByName('mason-foundation-pylon')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-paradox-continuity-bridge')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-paradox-convergence-right')).toBeDefined();
      expect(facility.root.getObjectByName('paradox-stabilizer-pylon')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-axon-architect-bridge')).toBeDefined();
      expect(facility.root.getObjectByName('anchor-axon-final-continuity')).toBeDefined();
      expect(facility.root.getObjectByName('axon-architect-monolith')).toBeDefined();
      expect(facility.combatTargetVisuals.has('target-standard-01')).toBe(true);
      expect(facility.combatTargetVisuals.has('target-diagnostic-02')).toBe(true);
      expect(facility.combatTargetVisuals.has('target-shielded-03')).toBe(true);
      expect(facility.stats.geometryCount).toBeGreaterThan(15);

      // Verify reality switching toggles demo objects & restores Rendered defaults cleanly
      const renderedBarrier = facility.root.getObjectByName('demo-rendered-barrier');
      const hiddenStruct = facility.root.getObjectByName('demo-diagnostic-structure');
      const inactivePlatform = facility.root.getObjectByName('demo-inactive-platform');
      const anchorBridge = facility.root.getObjectByName('anchor-materialize-bridge');
      const anchorUnlock = facility.root.getObjectByName('anchor-unlock-annex');
      const gateBarrier = facility.root.getObjectByName('calibration-gate-barrier');
      const mirroredArchive = facility.root.getObjectByName('awakening-mirrored-archive-wall');
      const dimRenderedPartition = facility.root.getObjectByName('dimensional-rendered-partition');
      const dimDiagnosticBridge = facility.root.getObjectByName('dimensional-diagnostic-bridge');

      expect(renderedBarrier?.visible).toBe(true);
      expect(hiddenStruct?.visible).toBe(false);
      expect(inactivePlatform?.visible).toBe(false);
      expect(anchorBridge?.visible).toBe(false);
      expect(anchorUnlock?.visible).toBe(false);
      expect(gateBarrier?.visible).toBe(true);
      expect(mirroredArchive?.visible).toBe(false);
      expect(dimRenderedPartition?.visible).toBe(true);
      expect(dimDiagnosticBridge?.visible).toBe(false);

      facility.applyRealityMode('DIAGNOSTIC');
      expect(renderedBarrier?.visible).toBe(false);
      expect(hiddenStruct?.visible).toBe(true);
      expect(inactivePlatform?.visible).toBe(true);
      expect(anchorBridge?.visible).toBe(true);
      expect(anchorUnlock?.visible).toBe(true);
      expect(gateBarrier?.visible).toBe(true);
      expect(mirroredArchive?.visible).toBe(true);
      expect(dimRenderedPartition?.visible).toBe(false);
      expect(dimDiagnosticBridge?.visible).toBe(true);

      // Materialized platform becomes visible in BOTH realities
      facility.anchorVisualDriver.setObjectMaterialized('demo-inactive-platform', true);
      facility.applyRealityMode('RENDERED');
      expect(inactivePlatform?.visible).toBe(true);
      expect(renderedBarrier?.visible).toBe(true);
      expect(hiddenStruct?.visible).toBe(false);
      expect(anchorBridge?.visible).toBe(false);
    } finally {
      facility.dispose();
    }
  });

  it('updates subtle animations and disposes GPU resources idempotently', () => {
    const layout = createGreyboxLabLayout();
    const facility = buildAetherionFacility(layout);

    expect(() => facility.update(1 / 60)).not.toThrow();
    expect(() => facility.update(1 / 60)).not.toThrow();
    expect(facility.root.children.length).toBeGreaterThan(0);

    facility.dispose();
    expect(facility.root.children.length).toBe(0);

    // Calling update or dispose again after disposal must be safe no-ops
    expect(() => facility.update(1 / 60)).not.toThrow();
    expect(() => facility.dispose()).not.toThrow();
  });

  it('pools CombatEffectsManager beams/bursts/shards cleanly without unbounded allocations', () => {
    const vfx = new CombatEffectsManager();
    const initialChildCount = vfx.group.children.length;
    expect(initialChildCount).toBe(32); // 4 beams + 10 bursts + 18 shards

    for (let i = 0; i < 12; i++) {
      vfx.spawnPulseTrace(
        { x: 0, y: 1.7, z: 0 },
        0,
        0,
        { x: 0, y: 1.7, z: -10 - i },
      );
      vfx.spawnImpact({ x: 0, y: 1.7, z: -10 }, 'WEAK_POINT_HIT');
    }
    vfx.spawnTargetFragmentation({ x: 8.6, y: 1.0, z: -17.6 });
    expect(vfx.group.children.length).toBe(initialChildCount);

    expect(() => vfx.update(0.1)).not.toThrow();
    vfx.reset();
    expect(vfx.group.children.every((child) => child.visible === false)).toBe(true);

    vfx.dispose();
    expect(vfx.group.children.length).toBe(0);
    expect(() => vfx.dispose()).not.toThrow();

    // Verify procedural EnemyVisualFactory creates all 3 distinct enemy classes & disposes cleanly
    const factory = new EnemyVisualFactory();
    const fragVis = factory.createVisual('f1', 'FRAGMENT', { x: 0, y: 1.45, z: 0 });
    const wardenVis = factory.createVisual('w1', 'WARDEN', { x: 2, y: 1.15, z: 0 });
    const stalkerVis = factory.createVisual('s1', 'GLITCH_STALKER', { x: 4, y: 1.05, z: 0 });
    expect(factory.group.children.length).toBe(3);

    fragVis.updateVisuals(
      {
        state: 'TELEGRAPH',
        phase: 'RENDERED',
        activeReality: 'DIAGNOSTIC',
        shieldActive: false,
        isCharging: true,
        chargeProgress: 0.7,
        isDimensionalTransitioning: false,
        transitionAlpha: 1,
        velocitySpeed: 3.0,
        timeSeconds: 1.2,
      },
      1 / 60,
    );
    wardenVis.setDead(true);
    stalkerVis.resetVisuals();
    factory.dispose();
    expect(factory.group.children.length).toBe(0);
    expect(() => factory.dispose()).not.toThrow();

    // Verify MasonVisualFactory lifecycle & GPU cleanup
    const masonFactory = new MasonVisualFactory();
    const masonVis = masonFactory.createMasonVisual({ x: 0, y: 2.55, z: -78 });
    masonVis.updateVisuals(
      {
        lifecycleState: 'ACTIVE',
        phaseIndex: 1,
        activeReality: 'DIAGNOSTIC',
        shieldActive: true,
        activeAbilityId: null,
        abilityPhaseState: 'IDLE',
        windupProgress: 0,
        timeSeconds: 0.5,
      },
      1 / 60,
    );
    masonVis.resetVisuals();
    masonFactory.dispose();
    expect(masonFactory.group.children.length).toBe(0);
    expect(() => masonFactory.dispose()).not.toThrow();

    // Verify ParadoxVisualFactory lifecycle & GPU cleanup
    const paradoxFactory = new ParadoxVisualFactory();
    const paradoxVis = paradoxFactory.createParadoxVisual({ x: 0, y: 2.55, z: -117 });
    paradoxVis.updateVisuals(
      {
        lifecycleState: 'ACTIVE',
        phaseIndex: 3,
        activeReality: 'DIAGNOSTIC',
        shieldActive: false,
        activeAbilityId: null,
        abilityPhaseState: 'IDLE',
        windupProgress: 0,
        timeSeconds: 1.0,
        dimensionalState: 'CONVERGED',
        activeEchoCount: 2,
        converged: true,
      },
      1 / 60,
    );
    paradoxVis.resetVisuals();
    paradoxFactory.dispose();
    expect(paradoxFactory.group.children.length).toBe(0);
    expect(() => paradoxFactory.dispose()).not.toThrow();

    // Verify AxonVisualFactory 4-phase configurations & GPU cleanup
    const axonFactory = new AxonVisualFactory();
    const axonVis = axonFactory.createAxonVisual({ x: 0, y: 2.85, z: -161 });
    for (const p of [1, 2, 3, 4]) {
      axonVis.updateVisuals(
        {
          lifecycleState: 'ACTIVE',
          phaseIndex: p,
          activeReality: p === 3 ? 'DIAGNOSTIC' : 'RENDERED',
          shieldActive: p === 2,
          activeAbilityId: null,
          abilityPhaseState: 'IDLE',
          windupProgress: 0,
          timeSeconds: p * 0.5,
          coreSyncCount: p === 4 ? 3 : 0,
          coreOverloadReady: p === 4,
        },
        1 / 60,
      );
    }
    axonVis.resetVisuals();
    axonFactory.dispose();
    expect(axonFactory.group.children.length).toBe(0);
    expect(() => axonFactory.dispose()).not.toThrow();
  });
});
