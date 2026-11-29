import { describe, expect, it, vi } from 'vitest';
import {
  AnchorActionExecutor,
  type AnchorPhysicsDriver,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';

function createMockDrivers() {
  const physics: AnchorPhysicsDriver = {
    wouldColliderEmbedPlayer: vi.fn(() => false),
    setAnchorColliderActivated: vi.fn(),
    setColliderUnlocked: vi.fn(),
    moveKinematicBoxSafely: vi.fn((_id, pos) => ({ moved: true, position: pos })),
    setKinematicBoxPosition: vi.fn(),
  };
  const visuals: AnchorVisualDriver = {
    setObjectMaterialized: vi.fn(),
    setObjectUnlocked: vi.fn(),
    setObjectPosition: vi.fn(),
    setAnchorVisualState: vi.fn(),
  };
  return { physics, visuals };
}

describe('GeometryAnchorManager lifecycle & prerequisites', () => {
  it('registers anchors, rejects duplicates, and enforces Diagnostic Mode + prerequisite locks', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const { physics, visuals } = createMockDrivers();
    const executor = new AnchorActionExecutor(physics, visuals);
    const manager = new GeometryAnchorManager(executor, visuals, bus);

    manager.registerAll([
      {
        id: 'a1',
        displayName: 'Primary Anchor',
        position: { x: 0, y: 2, z: 0 },
        targetIds: ['plat-1'],
        action: { type: 'MATERIALIZE', targetIds: ['plat-1'] },
      },
      {
        id: 'a2',
        displayName: 'Secondary Lock',
        position: { x: 2, y: 2, z: 0 },
        targetIds: ['gate-1'],
        prerequisites: ['a1'],
        action: { type: 'UNLOCK', targetIds: ['gate-1'] },
      },
    ]);

    expect(() =>
      manager.register({
        id: 'a1',
        displayName: 'Dup',
        position: { x: 0, y: 0, z: 0 },
        targetIds: [],
        action: { type: 'UNLOCK', targetIds: [] },
      }),
    ).toThrow(/Duplicate GeometryAnchor/);

    expect(manager.getState('a1')).toBe('AVAILABLE');
    expect(manager.getState('a2')).toBe('LOCKED');

    // Rendered mode activation rejected
    const renderedAttempt = manager.activate('a1', 'RENDERED');
    expect(renderedAttempt.activated).toBe(false);
    expect(manager.getState('a1')).toBe('AVAILABLE');

    // Locked prerequisite activation rejected
    const lockedAttempt = manager.activate('a2', 'DIAGNOSTIC');
    expect(lockedAttempt.activated).toBe(false);
    expect(lockedAttempt.reason).toBe('ANCHOR LOCKED');

    // Valid Diagnostic activation completes a1 and unlocks a2 -> AVAILABLE
    const ok1 = manager.activate('a1', 'DIAGNOSTIC');
    expect(ok1.activated).toBe(true);
    expect(manager.getState('a1')).toBe('ACTIVATED');
    expect(manager.getState('a2')).toBe('AVAILABLE');

    // Duplicate activation of a1 prevented
    const dupAttempt = manager.activate('a1', 'DIAGNOSTIC');
    expect(dupAttempt.activated).toBe(false);
    expect(dupAttempt.reason).toBe('ANCHOR ALREADY ACTIVATED');

    // Now a2 activates cleanly
    const ok2 = manager.activate('a2', 'DIAGNOSTIC');
    expect(ok2.activated).toBe(true);
    expect(manager.getState('a2')).toBe('ACTIVATED');

    // Reset restores initial states & prerequisite locks
    manager.resetAll();
    expect(manager.getState('a1')).toBe('AVAILABLE');
    expect(manager.getState('a2')).toBe('LOCKED');
    expect(physics.setAnchorColliderActivated).toHaveBeenLastCalledWith('plat-1', false);
    expect(physics.setColliderUnlocked).toHaveBeenLastCalledWith('gate-1', false);
  });
});
