import { afterEach, describe, expect, it } from 'vitest';
import { AudioAssetRegistry } from '../src/audio/AudioAssetRegistry';
import { AudioBufferCache } from '../src/audio/AudioBufferCache';
import { AudioManager } from '../src/audio/AudioManager';
import { ALL_SOUND_DEFINITIONS } from '../src/audio/sound-design/SoundRegistryCatalog';
import { AudioPriority } from '../src/audio/AudioTypes';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { createWorldLayout } from '../src/world/WorldLayout';
import { MockAudioContext } from './MockAudioBackend';

describe('Phase 12A Registry, Procedural DSP Buffers, Voice Budgeting & Spatial Occlusion', () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  it('validates all SoundDefinitions and verifies procedural PCM output has finite non-silent safe peaks', () => {
    const registry = new AudioAssetRegistry(ALL_SOUND_DEFINITIONS);
    const validation = registry.validateAll();
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);
    expect(validation.totalSounds).toBeGreaterThanOrEqual(75);

    expect(() => registry.register(ALL_SOUND_DEFINITIONS[0]!)).toThrow(/Duplicate SoundDefinition ID/);

    const cache = new AudioBufferCache();
    for (const def of ALL_SOUND_DEFINITIONS) {
      const pcm = cache.synthesizePreviewSamples(def, 22050);
      expect(pcm.length).toBeGreaterThan(64);

      let sumSq = 0;
      let peak = 0;
      let nonFiniteCount = 0;
      for (let i = 0; i < pcm.length; i += 1) {
        const s = pcm[i]!;
        if (!Number.isFinite(s)) {
          nonFiniteCount += 1;
          continue;
        }
        const abs = Math.abs(s);
        if (abs > peak) peak = abs;
        sumSq += s * s;
      }
      expect(nonFiniteCount).toBe(0);
      const rms = Math.sqrt(sumSq / pcm.length);
      expect(rms).toBeGreaterThan(0.001);
      expect(peak).toBeLessThanOrEqual(0.88);
    }
    cache.clear();
  }, 30000);

  it('reuses cached buffers, creates single-use source nodes, enforces voice limits, and disconnects ended sources', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const mgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    cleanups.push(() => mgr.dispose());
    await mgr.initialize();

    expect(mgr.bufferCache.getCachedBufferCount()).toBeGreaterThanOrEqual(15);
    expect(mgr.bufferCache.getEstimatedMemoryBytes()).toBeGreaterThan(100_000);

    // Play a sound twice -> 2 single-use source nodes sharing the same buffer.
    const countBefore = mockCtx.createdSources.length;
    const id1 = mgr.play('combat.pulse.fire');
    mgr.voiceManager.advanceClock(0.15);
    const id2 = mgr.play('combat.pulse.fire');
    expect(id1).not.toBeNull();
    expect(id2).not.toBeNull();
    expect(mockCtx.createdSources.length - countBefore).toBe(2);
    const s1 = mockCtx.createdSources[countBefore]!;
    const s2 = mockCtx.createdSources[countBefore + 1]!;
    expect(s1).not.toBe(s2);
    expect(s1.buffer).toBe(s2.buffer);

    // Repeat interval throttles overly rapid spam of identical non-loop sound.
    const throttled = mgr.play('combat.pulse.fire');
    expect(throttled).toBeNull();

    // Ended callback removes active voice & disconnects nodes cleanly.
    s1.simulateEnded();
    expect(s1.disconnected).toBe(true);

    // Spatial distance culling drops sounds beyond maxDistance*1.15.
    mgr.updateListener({ x: 0, y: 1.5, z: 0 }, 0, 0);
    const culledId = mgr.playSpatial('enemy.fragment.move', { x: 0, y: 1.5, z: 200 });
    expect(culledId).toBeNull();

    // Verify boss-critical priority is strictly higher than routine/ambient.
    expect(AudioPriority.BOSS_CRITICAL).toBeGreaterThan(AudioPriority.ROUTINE);
  });

  it('updates AudioListener from camera transforms and runs throttled reality-aware Rapier occlusion', async () => {
    const bundle = createWorldLayout();
    const physics = new PhysicsWorld();
    await physics.init(bundle.layout.spawnPoint);
    physics.addStaticLayout(bundle.layout);
    cleanups.push(() => physics.dispose());

    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const mgr = new AudioManager({
      eventBus: bus,
      storage: null,
      raycaster: physics,
      backendFactory: { createContext: () => mockCtx },
    });
    cleanups.push(() => mgr.dispose());
    await mgr.initialize();

    mgr.updateListener({ x: -4.2, y: 1.5, z: 37.5 }, 0, 0);
    expect(mockCtx.listener.positionX.value).toBe(-4.2);
    expect(mockCtx.listener.forwardZ.value).toBe(-1);

    // Divider wall `awakening-storage-divider` is at x: -8.6, z: 37.5.
    // Source at x: -12.0 is behind wall from listener at x: -4.2.
    const occluded = mgr.spatialAudio.occlusionController.evaluate(
      'test-storage',
      { x: -4.2, y: 1.5, z: 37.5 },
      { x: -12.0, y: 1.5, z: 37.5 },
      'RENDERED',
      true,
    );
    expect(occluded.obstructed).toBe(true);
    expect(occluded.gainMultiplier).toBeLessThan(1.0);
    expect(occluded.lowpassHz).toBeLessThan(2000);

    // Same X-room unobstructed line-of-sight is clear.
    const clear = mgr.spatialAudio.occlusionController.evaluate(
      'test-obs',
      { x: -4.2, y: 1.5, z: 35.0 },
      { x: -4.2, y: 1.2, z: 39.6 },
      'RENDERED',
      true,
    );
    expect(clear.obstructed).toBe(false);
    expect(clear.gainMultiplier).toBe(1.0);
  });
});
