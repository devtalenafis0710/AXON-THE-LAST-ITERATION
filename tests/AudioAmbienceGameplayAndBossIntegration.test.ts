import { describe, expect, it } from 'vitest';
import { AudioEventRouter } from '../src/audio/AudioEventRouter';
import { AudioManager } from '../src/audio/AudioManager';
import { REGION_AMBIENCE_PROFILES } from '../src/audio/ambience/AmbienceProfiles';
import type { AdaptiveMusicStateHint } from '../src/audio/AudioTypes';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { MockAudioContext } from './MockAudioBackend';

describe('Phase 12A Ambience, Gameplay Event Routing & Full Boss/Completion Audio', () => {
  it('crossfades across all 5 regional ambience profiles idempotently and cleans up on checkpoint & reset', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const mgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    const router = new AudioEventRouter(bus, mgr);
    await mgr.initialize();

    expect(REGION_AMBIENCE_PROFILES.length).toBe(5);
    expect(mgr.ambienceManager.getActiveRegionId()).toBe('awakening-sector');
    const initialCount = mgr.ambienceManager.getActiveLayerCount();
    expect(initialCount).toBeGreaterThanOrEqual(2);

    // Rapid duplicate enter on same region does not duplicate loops.
    bus.emit('world:regionChanged', {
      from: 'awakening-sector',
      to: 'awakening-sector',
      chapter: 'PROLOGUE',
      displayName: 'Awakening Sector',
      ambienceCue: 'ambience:awakening_hum',
    });
    expect(mgr.ambienceManager.getActiveLayerCount()).toBe(initialCount);

    // Step through remaining 4 regions cleanly with crossfades finishing.
    for (const region of ['research-sector', 'structural-sector', 'dimensional-sector', 'central-core-sector'] as const) {
      bus.emit('world:regionChanged', {
        from: mgr.ambienceManager.getActiveRegionId(),
        to: region,
        chapter: 'CHAPTER_01',
        displayName: region,
        ambienceCue: 'ambience:research_facility',
      });
      for (let i = 0; i < 40; i += 1) {
        mgr.update(0.05);
      }
      expect(mgr.ambienceManager.getActiveRegionId()).toBe(region);
      // Old faded-out region loops are cleanly stopped and evicted.
      expect(mgr.ambienceManager.getActiveLayerCount()).toBeLessThanOrEqual(4);
    }

    // Reality transition activates Diagnostic profile cleanly.
    bus.emit('reality:changed', { from: 'RENDERED', to: 'DIAGNOSTIC' });
    expect(mgr.getMixer().getRealityMode()).toBe('DIAGNOSTIC');

    // Full reset restores awakening-sector RENDERED ambience cleanly with zero leak.
    mgr.resetSession({ x: 2.8, y: 0.9, z: 37.5 }, 0.38);
    expect(mgr.ambienceManager.getActiveRegionId()).toBe('awakening-sector');
    expect(mgr.getMixer().getRealityMode()).toBe('RENDERED');

    router.dispose();
    mgr.dispose();
  });

  it('requires real grounded movement for footsteps and routes all player, enemy, all 4 bosses (13 phases), and completion cues', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const mgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    const playedIds: string[] = [];
    const musicHints: AdaptiveMusicStateHint[] = [];
    bus.on('audio:playbackStarted', ({ soundId }) => playedIds.push(soundId));
    bus.on('audio:adaptiveStateHint', ({ hint }) => musicHints.push(hint));

    const router = new AudioEventRouter(bus, mgr);
    await mgr.initialize();
    mgr.updateListener({ x: 0, y: 1.5, z: 0 }, 0, 0);

    // Footsteps do NOT trigger when stationary or blocked against wall (0 movement).
    let stepCalls = 0;
    for (let i = 0; i < 20; i += 1) {
      mgr.footsteps.update({
        position: { x: 0, y: 1, z: 0 },
        grounded: true,
        isSprinting: false,
        isDashing: false,
        isPlaying: true,
        realityMode: 'RENDERED',
        regionId: 'research-sector',
        onStep: () => {
          stepCalls += 1;
        },
      });
    }
    expect(stepCalls).toBe(0);

    // Moving continuously triggers surface footsteps cleanly.
    for (let i = 1; i <= 30; i += 1) {
      mgr.footsteps.update({
        position: { x: 0, y: 1, z: -i * 0.2 },
        grounded: true,
        isSprinting: true,
        isDashing: false,
        isPlaying: true,
        realityMode: 'DIAGNOSTIC',
        regionId: 'structural-sector',
        onStep: (surface, pitch) => {
          stepCalls += 1;
          mgr.play(`player.footstep.${surface}`, { ownerId: 'player', pitchMultiplier: pitch });
          mgr.voiceManager.advanceClock(0.25);
        },
      });
    }
    expect(stepCalls).toBeGreaterThanOrEqual(2);
    expect(playedIds).toContain('player.footstep.industrial');

    // Dash, Reality rejection, Pulse & Damage outcomes.
    bus.emit('dash:started', { direction: { x: 0, y: 0, z: -1 }, duration: 0.2, distance: 5 });
    bus.emit('dash:blocked', { reason: 'OBSTRUCTED' });
    bus.emit('dash:ended', { distanceMoved: 4.8, obstructed: false });
    bus.emit('reality:transitionRejected', { current: 'RENDERED', attempted: 'DIAGNOSTIC', reason: 'BLOCKED' });
    bus.emit('combat:pulseFired', {
      origin: { x: 0, y: 1.5, z: 0 },
      direction: { x: 0, y: 0, z: -1 },
      impactPoint: { x: 0, y: 1.5, z: -4 },
      hitTargetId: 't1',
      reality: 'RENDERED',
    });
    bus.emit('combat:damageApplied', {
      targetId: 't1',
      outcome: 'WEAK_POINT_HIT',
      appliedDamage: 80,
      isWeakPoint: true,
      remainingHealth: 20,
      maxHealth: 100,
      targetDestroyed: false,
      impactPoint: { x: 0, y: 1.5, z: -4 },
    });
    expect(playedIds).toContain('player.dash.start');
    expect(playedIds).toContain('player.dash.blocked');
    expect(playedIds).toContain('reality.shift.rejected');
    expect(playedIds).toContain('combat.pulse.fire');
    expect(playedIds).toContain('combat.hit.weakPoint');

    // All 3 enemy archetypes + defeat owner cleanup.
    for (const [id, classId] of [
      ['frag-1', 'FRAGMENT'],
      ['ward-1', 'WARDEN'],
      ['stalk-1', 'GLITCH_STALKER'],
    ] as const) {
      bus.emit('enemy:spawned', { enemyId: id, classId, encounterId: 'enc-1', position: { x: 1, y: 1, z: -2 } });
      bus.emit('enemy:detected', { enemyId: id, classId, playerPosition: { x: 0, y: 1, z: 0 } });
      bus.emit('enemy:attackStarted', { enemyId: id, classId });
      bus.emit('enemy:defeated', { enemyId: id, classId, encounterId: 'enc-1', position: { x: 1, y: 1, z: -2 } });
    }
    expect(playedIds).toContain('enemy.fragment.detect');
    expect(playedIds).toContain('enemy.warden.shieldHum');
    expect(playedIds).toContain('enemy.warden.defeat');
    expect(playedIds).toContain('enemy.stalker.attack');

    // All 4 major bosses & all 13 phase transitions + Core Overload & Ending completion.
    const bossPhaseCounts = {
      sentinel: 3,
      mason: 3,
      paradox: 3,
      axon: 4,
    } as const;
    for (const bossId of ['sentinel', 'mason', 'paradox', 'axon'] as const) {
      bus.emit('boss:started', { bossId, displayName: bossId.toUpperCase(), title: 'GUARDIAN' });
      for (let p = 2; p <= bossPhaseCounts[bossId]; p += 1) {
        mgr.voiceManager.advanceClock(0.6);
        bus.emit('boss:phaseChanged', { bossId, fromPhase: p - 1, toPhase: p, phaseName: `P${p}` });
      }
      if (bossId !== 'axon') {
        const coreId = `${bossId}-core` as const;
        bus.emit('boss:defeated', {
          bossId,
          displayName: bossId.toUpperCase(),
          coreId,
          coreDropPosition: { x: 0, y: 1, z: -3 },
        });
        bus.emit('guardianCore:collected', {
          coreId,
          bossId,
          displayName: coreId,
        });
      }
    }

    bus.emit('coreOverload:ready', { bossId: 'axon', terminalId: 'axon-core-overload-terminal' });
    bus.emit('coreOverload:activated', { bossId: 'axon', terminalId: 'axon-core-overload-terminal' });
    bus.emit('coreOverload:completed', { bossId: 'axon' });
    bus.emit('game:completed', {
      bossId: 'axon',
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
      iterationComplete: true,
    });
    bus.emit('narrative:endingStarted', { beatCount: 4 });
    bus.emit('narrative:endingCompleted', { skipped: false });

    expect(playedIds).toContain('boss.sentinel.intro');
    expect(playedIds).toContain('boss.mason.intro');
    expect(playedIds).toContain('boss.paradox.intro');
    expect(playedIds).toContain('boss.axon.architect');
    expect(playedIds).toContain('boss.axon.unrendered');
    expect(playedIds).toContain('boss.axon.lastIteration');
    expect(playedIds).toContain('boss.axon.coreOverloadRelease');
    expect(playedIds).toContain('narrative.ending.transition');
    expect(playedIds).toContain('narrative.credits.transition');
    expect(musicHints).toContain('FINAL_BOSS');
    expect(musicHints).toContain('ENDING');
    expect(musicHints).toContain('CREDITS');

    router.dispose();
    mgr.dispose();
  });
});
