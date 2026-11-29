import { describe, expect, it } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import { createWorldLayout } from '../src/world/WorldLayout';
import { WorldRegionRegistry } from '../src/world/WorldRegionRegistry';
import { AWAKENING_CONTAINMENT_CELL_SPAWN } from '../src/world/sectors/AwakeningSector';

const FIXED_DT = 1 / 60;

describe('Phase 04 Continuous Multi-Sector Rapier Traversal & Non-Blocking Props', () => {
  it('walks continuously from Awakening Containment Cell NK-07 through SW bulkhead into Research Sector without jumping', async () => {
    const bundle = createWorldLayout();
    const physics = new PhysicsWorld();
    await physics.init(AWAKENING_CONTAINMENT_CELL_SPAWN);
    physics.addStaticLayout(bundle.layout);

    const eventBus = new TypedEventBus<EngineEventMap>();
    const registry = new WorldRegionRegistry(bundle.regions, eventBus);
    const controller = new PlayerController(physics, 0);

    try {
      registry.updatePlayerPosition(controller.bodyPosition);
      expect(registry.getSnapshot().activeRegionId).toBe('awakening-sector');

      // 1. Walk north out of Containment Cell doorway corridor -> turn west to Emergency Exit lane (x = -14.0)
      controller.applyLookDelta({ x: 0, y: 0 });
      for (let i = 0; i < 65; i++) {
        // Walk north from z = 37.5 -> z ~ 30
        controller.step(FIXED_DT, { forward: 1, right: 0 }, true);
        registry.updatePlayerPosition(controller.bodyPosition);
      }
      expect(controller.bodyPosition.z).toBeLessThan(33.5);
      expect(controller.isGrounded).toBe(true);

      // Move west to x ~ -14.0 along z ~ 32 aisle (clear of cell & storage walls)
      for (let i = 0; i < 160; i++) {
        if (controller.bodyPosition.x <= -14.0) break;
        controller.step(FIXED_DT, { forward: 0, right: -1 }, true);
        registry.updatePlayerPosition(controller.bodyPosition);
      }
      expect(controller.bodyPosition.x).toBeLessThan(-13.2);
      expect(controller.isGrounded).toBe(true);

      // 2. Walk straight north down Emergency Exit Corridor (z ~ 32 -> 18) through wall-south SW portal (z = 20.5)
      for (let i = 0; i < 150; i++) {
        controller.step(FIXED_DT, { forward: 1, right: 0 }, true);
        registry.updatePlayerPosition(controller.bodyPosition);
      }

      expect(controller.bodyPosition.z).toBeLessThan(19.0);
      expect(controller.isGrounded).toBe(true);
      expect(registry.getSnapshot().activeRegionId).toBe('research-sector');
      expect(registry.getSnapshot().visitedRegions).toEqual([
        'awakening-sector',
        'research-sector',
      ]);
    } finally {
      physics.dispose();
    }
  });

  it('walks smoothly up Structural Foundry gantry ramp and traverses Dimensional & Core Access wings cleanly', async () => {
    const bundle = createWorldLayout();
    const physics = new PhysicsWorld();
    // Place just south of SENTINEL -> MASON vestibule crossing into East Structural Foundry
    const vestibuleStart = { x: 0.0, y: 0.9, z: -58.5 };
    await physics.init(vestibuleStart);
    physics.addStaticLayout(bundle.layout);

    const registry = new WorldRegionRegistry(bundle.regions);
    const controller = new PlayerController(physics, 0);

    try {
      registry.updatePlayerPosition(controller.bodyPosition);
      expect(registry.getSnapshot().activeRegionId).toBe('structural-sector');

      // 1. Walk +X from x = 0 through the open portal at z = -58.5 up Structural Foundry ramp onto y = 1.4 gantry
      for (let i = 0; i < 180; i++) {
        if (controller.bodyPosition.x >= 16.0) break;
        controller.step(FIXED_DT, { forward: 0, right: 1 }, true);
        registry.updatePlayerPosition(controller.bodyPosition);
      }

      expect(controller.bodyPosition.x).toBeGreaterThan(15.0);
      // Gantry top surface is y = 1.4 -> body capsule center sits around y ~ 2.3 (1.4 + 0.9)
      expect(controller.bodyPosition.y).toBeGreaterThan(1.9);
      expect(controller.isGrounded).toBe(true);

      // 2. Verify Dimensional Wing entrance & non-blocking prop clearance (prop-dimensional-console sits at x=-13.2, z=-99.6)
      controller.resetTo({ x: 0.0, y: 0.9, z: -97.4 }, 0);
      for (let i = 0; i < 130; i++) {
        controller.step(FIXED_DT, { forward: 0, right: -1 }, true);
      }
      expect(controller.bodyPosition.x).toBeLessThan(-10.5);
      expect(controller.isGrounded).toBe(true);

      // Check split-reality cover inside Dimensional Wing prevents unsafe Diagnostic embed
      controller.resetTo({ x: -20.5, y: 0.9, z: -95.6 }, 0);
      expect(physics.wouldEmbedInReality('DIAGNOSTIC')).toBe(true);
      physics.setActiveReality('DIAGNOSTIC');
      expect(physics.wouldEmbedInReality('RENDERED')).toBe(false);

      // 3. Verify Central Core Atrium entrance from Paradox -> Axon threshold (x = 0 -> x = 19.5 at z = -139.0)
      physics.setActiveReality('RENDERED');
      controller.resetTo({ x: 0.0, y: 0.9, z: -139.0 }, 0);
      for (let i = 0; i < 180; i++) {
        if (controller.bodyPosition.x >= 18.0) break;
        controller.step(FIXED_DT, { forward: 0, right: 1 }, true);
        registry.updatePlayerPosition(controller.bodyPosition);
      }
      expect(controller.bodyPosition.x).toBeGreaterThan(16.0);
      expect(controller.isGrounded).toBe(true);
      expect(registry.getSnapshot().activeRegionId).toBe('central-core-sector');
    } finally {
      physics.dispose();
    }
  });
});
