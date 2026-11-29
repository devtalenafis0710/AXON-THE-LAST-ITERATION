import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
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
      expect(facility.stats.geometryCount).toBeGreaterThan(15);

      // Verify reality switching toggles demo objects & restores Rendered defaults cleanly
      const renderedBarrier = facility.root.getObjectByName('demo-rendered-barrier');
      const hiddenStruct = facility.root.getObjectByName('demo-diagnostic-structure');
      const inactivePlatform = facility.root.getObjectByName('demo-inactive-platform');
      const anchorBridge = facility.root.getObjectByName('anchor-materialize-bridge');
      const anchorUnlock = facility.root.getObjectByName('anchor-unlock-annex');
      const gateBarrier = facility.root.getObjectByName('calibration-gate-barrier');

      expect(renderedBarrier?.visible).toBe(true);
      expect(hiddenStruct?.visible).toBe(false);
      expect(inactivePlatform?.visible).toBe(false);
      expect(anchorBridge?.visible).toBe(false);
      expect(anchorUnlock?.visible).toBe(false);
      expect(gateBarrier?.visible).toBe(true);

      facility.applyRealityMode('DIAGNOSTIC');
      expect(renderedBarrier?.visible).toBe(false);
      expect(hiddenStruct?.visible).toBe(true);
      expect(inactivePlatform?.visible).toBe(true);
      expect(anchorBridge?.visible).toBe(true);
      expect(anchorUnlock?.visible).toBe(true);
      expect(gateBarrier?.visible).toBe(true);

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
});
