import { describe, expect, it } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import type {
  AudioBackendBiquadFilterLike,
  AudioBackendBufferLike,
  AudioBackendBufferSourceLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
} from '../src/audio/AudioTypes';
import { WebAudioVoiceAdapter } from '../src/audio/WebAudioVoiceAdapter';
import { GENERATED_MUSIC_ASSET_METADATA } from '../src/audio/music/GeneratedMusicAssetMetadata';
import { MusicManager } from '../src/audio/music/MusicManager';
import { MusicStateController } from '../src/audio/music/MusicStateController';
import { MusicTransport } from '../src/audio/music/MusicTransport';
import { TypedEventBus } from '../src/core/TypedEventBus';

function createMockAudioContext() {
  const createdSources: Array<{
    buffer: AudioBackendBufferLike | null;
    loop: boolean;
    loopStart?: number | undefined;
    loopEnd?: number | undefined;
    startedAt?: number | undefined;
    startedOffset?: number | undefined;
    stoppedAt?: number | undefined;
    stopped: boolean;
    playbackRate: { value: number };
    onended: (() => void) | null;
    connect: () => void;
    disconnect: () => void;
    start: (when?: number, offset?: number) => void;
    stop: (when?: number) => void;
  }> = [];

  const createdFilters: Array<{
    type: BiquadFilterType;
    frequency: { value: number };
    Q: { value: number };
  }> = [];

  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime(v: number) {
      this.value = v;
    },
    setTargetAtTime(v: number) {
      this.value = v;
    },
    linearRampToValueAtTime(v: number) {
      this.value = v;
    },
  });

  const ctx: AudioBackendContextLike & {
    currentTime: number;
    state: AudioContextState;
    createdSources: typeof createdSources;
    createdFilters: typeof createdFilters;
  } = {
    sampleRate: 44100,
    currentTime: 0,
    state: 'running',
    destination: { connect: () => {}, disconnect: () => {} },
    createdSources,
    createdFilters,
    resume: async () => {},
    suspend: async () => {},
    close: async () => {},
    createGain(): AudioBackendGainNodeLike {
      return {
        gain: makeParam(1),
        connect: () => {},
        disconnect: () => {},
      };
    },
    createBiquadFilter(): AudioBackendBiquadFilterLike {
      const f = {
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(20000),
        Q: makeParam(0.707),
        connect: () => {},
        disconnect: () => {},
      };
      createdFilters.push(f);
      return f;
    },
    createDynamicsCompressor() {
      return {
        threshold: makeParam(-6),
        knee: makeParam(12),
        ratio: makeParam(4),
        attack: makeParam(0.005),
        release: makeParam(0.14),
        connect: () => {},
        disconnect: () => {},
      };
    },
    createPanner() {
      return {
        panningModel: 'equalpower',
        distanceModel: 'inverse',
        refDistance: 2,
        maxDistance: 40,
        rolloffFactor: 1,
        connect: () => {},
        disconnect: () => {},
      };
    },
    createBuffer(channels: number, length: number, sampleRate: number): AudioBackendBufferLike {
      const chData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        sampleRate,
        length,
        numberOfChannels: channels,
        getChannelData: (c) => chData[c]!,
      };
    },
    createBufferSource(): AudioBackendBufferSourceLike {
      const src = {
        buffer: null as AudioBackendBufferLike | null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        startedAt: undefined as number | undefined,
        startedOffset: undefined as number | undefined,
        stoppedAt: undefined as number | undefined,
        stopped: false,
        playbackRate: makeParam(1),
        onended: null as (() => void) | null,
        connect: () => {},
        disconnect: () => {},
        start(when = 0, offset = 0) {
          this.startedAt = when;
          this.startedOffset = offset;
        },
        stop(when?: number) {
          this.stopped = true;
          this.stoppedAt = when;
        },
      };
      createdSources.push(src);
      return src;
    },
    listener: {},
  };

  return ctx;
}

describe('Phase 12C MusicStateController, Beat Transport & Gameplay Integration', () => {
  it('enforces priority hierarchy, hysteresis, 5 regions, all 13 boss phases, AXON core sync, and checkpoint resets', () => {
    const ctrl = new MusicStateController({
      detectionStabilizationSeconds: 0.6,
      postCombatHoldSeconds: 5.0,
    });

    // Initial exploration in Awakening Sector -> WAKE UP
    expect(ctrl.resolve().state).toBe('EXPLORATION');
    expect(ctrl.resolve().cueId).toBe('exp_wake_up');

    // Region progression across all 5 sectors
    ctrl.setRegion('research-sector');
    expect(ctrl.resolve().cueId).toBe('exp_initialization');
    ctrl.setRegion('structural-sector');
    expect(ctrl.resolve().cueId).toBe('exp_reconstruction');
    ctrl.setRegion('dimensional-sector');
    expect(ctrl.resolve().cueId).toBe('exp_the_collapse');
    ctrl.setRegion('central-core-sector');
    expect(ctrl.resolve().cueId).toBe('exp_the_core');

    // Detection hysteresis (0.6s stabilization)
    ctrl.setRegion('research-sector');
    ctrl.setEnemyDetected('frag-1');
    ctrl.update(0.3);
    expect(ctrl.resolve().state).toBe('EXPLORATION');
    ctrl.update(0.4);
    expect(ctrl.resolve().state).toBe('DETECTION');
    expect(ctrl.resolve().stemMix.PULSE).toBeGreaterThan(0.7);
    expect(ctrl.resolve().stemMix.PERCUSSION).toBe(0);

    // Combat & post-combat hold hysteresis (5.0s)
    ctrl.startEncounter('enc-01');
    expect(ctrl.resolve().state).toBe('COMBAT');
    expect(ctrl.resolve().stemMix.PERCUSSION).toBe(1);
    ctrl.completeEncounter('enc-01');
    ctrl.update(2.5);
    expect(ctrl.resolve().state).toBe('COMBAT'); // Still holding cleanly
    ctrl.update(3.0);
    expect(ctrl.resolve().state).toBe('EXPLORATION');

    // Guardian themes & 3-phase vertical layering (SENTINEL, MASON, PARADOX)
    for (const [bossId, cueId] of [
      ['sentinel', 'boss_sentinel'],
      ['mason', 'boss_mason'],
      ['paradox', 'boss_paradox'],
    ] as const) {
      ctrl.startBoss(bossId, 1, true);
      expect(ctrl.resolve().state).toBe('GUARDIAN_INTRODUCTION');
      expect(ctrl.resolve().cueId).toBe(cueId);
      // Stale region event must NOT override active guardian theme
      ctrl.setRegion('awakening-sector');
      expect(ctrl.resolve().cueId).toBe(cueId);
      ctrl.completeBossIntro(bossId);
      expect(ctrl.resolve().state).toBe('GUARDIAN_BATTLE');
      expect(ctrl.resolve().stemMix).toEqual({ BASE: 1, ESCALATION: 0, CLIMAX: 0 });
      ctrl.setBossPhase(bossId, 2);
      expect(ctrl.resolve().stemMix).toEqual({ BASE: 1, ESCALATION: 1, CLIMAX: 0 });
      ctrl.setBossPhase(bossId, 3);
      expect(ctrl.resolve().stemMix).toEqual({ BASE: 1, ESCALATION: 1, CLIMAX: 1 });
      ctrl.clearBoss(bossId);
    }

    // AXON 4-phase progression + Guardian Core Synchronization layering
    ctrl.startBoss('axon', 1, false);
    expect(ctrl.resolve().cueId).toBe('axon_creator');
    ctrl.setBossPhase('axon', 2);
    expect(ctrl.resolve().cueId).toBe('axon_architect');
    ctrl.setBossPhase('axon', 3);
    expect(ctrl.resolve().cueId).toBe('axon_unrendered');
    ctrl.setBossPhase('axon', 4);
    expect(ctrl.resolve().cueId).toBe('axon_last_iteration');
    expect(ctrl.resolve().stemMix.OVERLOAD).toBe(0);
    ctrl.setAxonCoreSynchronizedCount(1);
    expect(ctrl.resolve().stemMix.CONVERGENCE).toBe(1);
    ctrl.setAxonCoreSynchronizedCount(3);
    ctrl.setCoreOverloadReady(true);
    expect(ctrl.resolve().stemMix.OVERLOAD).toBe(1);

    // Boss checkpoint restore resets AXON back to Phase 1 THE CREATOR (never stuck on Phase 4!)
    ctrl.restoreBossCheckpoint('axon');
    expect(ctrl.resolve().cueId).toBe('axon_creator');
    expect(ctrl.resolve().synchronizedCores).toBe(0);

    // Ending & Credits priority + full restart back to WAKE UP
    ctrl.startEnding();
    expect(ctrl.resolve().state).toBe('ENDING');
    expect(ctrl.resolve().cueId).toBe('end_every_escape');
    ctrl.startCredits();
    expect(ctrl.resolve().state).toBe('CREDITS');
    expect(ctrl.resolve().stemMix.CREDITS_LOOP).toBe(1);

    ctrl.resetFull();
    expect(ctrl.resolve().state).toBe('EXPLORATION');
    expect(ctrl.resolve().cueId).toBe('exp_wake_up');
  });

  it('calculates beat/bar/loop offsets accurately and preserves transport position across pause/resume', () => {
    const transport = new MusicTransport();
    transport.startCue({
      cueId: 'axon_creator',
      bpm: 120, // 0.5s per beat, 2.0s per bar
      beatsPerBar: 4,
      loopDurationSeconds: 16.0,
      loop: true,
      startAudioTime: 10.0,
    });

    expect(transport.getBeatDurationSeconds()).toBeCloseTo(0.5, 4);
    expect(transport.getBarDurationSeconds()).toBeCloseTo(2.0, 4);
    expect(transport.getCurrentBeat(11.25)).toBeCloseTo(2.5, 4);
    expect(transport.getCurrentBar(14.0)).toBeCloseTo(2.0, 4);
    expect(transport.getLoopOffsetSeconds(28.5)).toBeCloseTo(2.5, 4);

    // Next beat alignment within latency ceiling
    const align = transport.getNextBeatAudioTime(11.2, 0.75);
    expect(align.beatAligned).toBe(true);
    expect(align.scheduledTime).toBeCloseTo(11.5, 4);

    // Pause captures exact offset; resume shifts origin so time continues seamlessly
    const pausedOff = transport.pause(13.25);
    expect(pausedOff).toBeCloseTo(3.25, 4);
    expect(transport.getLoopOffsetSeconds(50.0)).toBeCloseTo(3.25, 4);
    transport.resume(50.0);
    expect(transport.getLoopOffsetSeconds(51.0)).toBeCloseTo(4.25, 4);
  });

  it('integrates MusicManager on shared AudioContext with reality treatment, dialogue ducking, pause/resume, AXON phases, ending/credits, and reset', async () => {
    const bus = new TypedEventBus();
    const mockCtx = createMockAudioContext();
    const audio = new AudioManager({
      eventBus: bus,
      backendFactory: { createContext: () => mockCtx },
    });
    await audio.initialize();

    const voiceAdapter = new WebAudioVoiceAdapter(audio);
    const music = new MusicManager({
      eventBus: bus,
      audioManager: audio,
      assetMetadata: GENERATED_MUSIC_ASSET_METADATA,
      fetchFn: async () => new ArrayBuffer(32),
      decodeFn: async () => ({
        sampleRate: 100,
        length: 4000, // 40.0s mock stereo buffer
        numberOfChannels: 2,
        getChannelData: () => new Float32Array(4000),
      }),
    });

    // Trigger audio initialized -> loads & starts exp_wake_up (2 synchronized stems at shared startTime!)
    bus.emit('audio:initialized', { sampleRate: 44100, available: true });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getActiveCueId()).toBe('exp_wake_up');
    const wakeSources = mockCtx.createdSources.slice(-2);
    expect(wakeSources.length).toBe(2);
    expect(wakeSources[0]!.startedAt).toBe(wakeSources[1]!.startedAt);
    expect(wakeSources[0]!.loop).toBe(true);

    // Reality shift updates filter without restarting soundtrack; rejected shift does nothing
    const sourcesBeforeShift = mockCtx.createdSources.length;
    bus.emit('reality:changed', { from: 'RENDERED', to: 'DIAGNOSTIC' });
    expect(mockCtx.createdSources.length).toBe(sourcesBeforeShift);
    bus.emit('reality:transitionRejected', {
      current: 'DIAGNOSTIC',
      attempted: 'RENDERED',
      reason: 'obstructed',
    });
    expect(music.stateController.resolve().realityMode).toBe('DIAGNOSTIC');

    // Dialogue ducking uses existing 0.40 MUSIC multiplier without overwriting user MUSIC slider
    const userMusicSetting = audio.getSettings().music;
    voiceAdapter.duckingController.beginDucking(42);
    expect(voiceAdapter.duckingController.isActive()).toBe(true);
    expect(audio.getSettings().music).toBe(userMusicSetting);
    voiceAdapter.duckingController.endDucking(42);
    expect(voiceAdapter.duckingController.isActive()).toBe(false);

    // Pause stops active sources & Resume spawns fresh synchronized sources at exact preserved offset
    mockCtx.currentTime = 4.25;
    music.setPaused(true);
    expect(music.getActiveSourceCount()).toBe(0);
    mockCtx.currentTime = 12.0;
    music.setPaused(false);
    expect(music.getActiveSourceCount()).toBe(2);
    const resumed = mockCtx.createdSources.slice(-2);
    expect(resumed[0]!.startedOffset).toBeCloseTo(4.23, 1);

    // AXON Phases 1 -> 2 -> 3 -> 4 + Core Sync + Core Overload -> Ending -> Credits -> Reset
    bus.emit('boss:started', { bossId: 'axon', displayName: 'AXON', title: 'CENTRAL INTELLIGENCE' });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getActiveCueId()).toBe('axon_creator');

    bus.emit('boss:phaseChanged', { bossId: 'axon', fromPhase: 1, toPhase: 2, phaseName: 'THE ARCHITECT' });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getActiveCueId()).toBe('axon_architect');

    bus.emit('boss:phaseChanged', { bossId: 'axon', fromPhase: 2, toPhase: 4, phaseName: 'THE LAST ITERATION' });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getActiveCueId()).toBe('axon_last_iteration');

    // Core Overload -> Ending -> Credits works cleanly after COMPLETED
    bus.emit('coreOverload:completed', { bossId: 'axon' });
    bus.emit('game:completed', {
      bossId: 'axon',
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
      iterationComplete: true,
    });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getCurrentState()).toBe('ENDING');
    expect(music.getActiveCueId()).toBe('end_every_escape');

    bus.emit('narrative:endingCompleted', { skipped: false });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getCurrentState()).toBe('CREDITS');
    expect(music.getActiveSourceCount()).toBeLessThanOrEqual(8);

    // Full restart cancels ending/credits and returns cleanly to WAKE UP
    bus.emit('campaign:reset', { sessionId: 'restart-1' });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getCurrentState()).toBe('EXPLORATION');
    expect(music.getActiveCueId()).toBe('exp_wake_up');

    music.dispose();
    audio.dispose();
  });
});
