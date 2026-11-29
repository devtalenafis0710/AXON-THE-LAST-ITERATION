import type { BossId } from '../../bosses/BossTypes';
import type { TypedEventBus } from '../../core/TypedEventBus';
import type { RealityMode } from '../../reality/RealityTypes';
import type { WorldRegionId } from '../../world/WorldTypes';
import type { AudioManager } from '../AudioManager';
import type {
  AudioBackendBiquadFilterLike,
  AudioBackendBufferSourceLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
} from '../AudioTypes';
import { GENERATED_MUSIC_ASSET_METADATA } from './GeneratedMusicAssetMetadata';
import {
  MusicAssetLoader,
  type DecodedMusicBufferRecord,
  type MusicDecodeFn,
  type MusicFetchFn,
} from './MusicAssetLoader';
import { MusicAssetRegistry, buildMusicAssetManifest } from './MusicAssetRegistry';
import {
  ALL_MUSIC_CUES,
  MUSIC_CUE_MAP,
  MUSIC_RESOURCE_LIMITS,
} from './MusicConfig';
import { MusicStateController } from './MusicStateController';
import { MusicTransport } from './MusicTransport';
import type {
  MusicAssetManifestEntry,
  MusicAssetMetadataRecord,
  MusicCueId,
  MusicResolvedState,
  MusicStateId,
} from './MusicTypes';

interface ActiveStemNode {
  readonly stemId: string;
  readonly entry: MusicAssetManifestEntry;
  readonly record: DecodedMusicBufferRecord;
  readonly layerGain: AudioBackendGainNodeLike;
  source: AudioBackendBufferSourceLike | null;
}

interface ActiveCueGroup {
  readonly cueId: MusicCueId;
  readonly transitionGroup: string;
  readonly cueGain: AudioBackendGainNodeLike;
  readonly stems: Map<string, ActiveStemNode>;
  fadingOut: boolean;
  fadeOutCompleteAudioTime: number;
}

interface ActiveStingerNode {
  readonly cueId: MusicCueId;
  readonly source: AudioBackendBufferSourceLike;
  readonly gainNode: AudioBackendGainNodeLike;
}

export interface MusicManagerOptions {
  readonly eventBus: TypedEventBus;
  readonly audioManager: AudioManager;
  readonly baseUrl?: string;
  readonly assetMetadata?: ReadonlyMap<string, MusicAssetMetadataRecord>;
  readonly maxDecodedBytes?: number;
  readonly fetchFn?: MusicFetchFn;
  readonly decodeFn?: MusicDecodeFn;
  readonly detectionStabilizationSeconds?: number;
  readonly postCombatHoldSeconds?: number;
}

function rampParam(
  param: {
    value: number;
    setValueAtTime?: ((v: number, t: number) => void) | undefined;
    linearRampToValueAtTime?: ((v: number, t: number) => void) | undefined;
    setTargetAtTime?: ((v: number, t: number, tc: number) => void) | undefined;
  },
  target: number,
  now: number,
  durationSeconds: number,
): void {
  const safe = Number.isFinite(target) ? Math.max(0, target) : 0;
  if (durationSeconds <= 0.005 || typeof param.linearRampToValueAtTime !== 'function') {
    if (typeof param.setTargetAtTime === 'function' && durationSeconds > 0.005) {
      param.setTargetAtTime(safe, now, Math.max(0.02, durationSeconds / 3));
    } else {
      param.value = safe;
    }
    return;
  }
  param.setValueAtTime?.(param.value, now);
  param.linearRampToValueAtTime(safe, now + durationSeconds);
}

/**
 * Centralized Phase 12C Adaptive Music Manager.
 * Reuses AudioManager's shared AudioContext and routes strictly through AudioMixer's MUSIC bus
 * (preserving MASTER, MUSIC slider, global mute, and existing 0.40 DialogueDuckingController).
 */
export class MusicManager {
  public readonly registry: MusicAssetRegistry;
  public readonly loader: MusicAssetLoader;
  public readonly stateController: MusicStateController;
  public readonly transport = new MusicTransport();

  private readonly eventBus: TypedEventBus;
  private readonly audio: AudioManager;
  private readonly unsubscribers: Array<() => void> = [];

  private realityFilter: AudioBackendBiquadFilterLike | null = null;
  private boundCtx: AudioBackendContextLike | null = null;

  private activeGroup: ActiveCueGroup | null = null;
  private outgoingGroup: ActiveCueGroup | null = null;
  private activeStingers: ActiveStingerNode[] = [];

  private lastResolvedState: MusicStateId = 'SILENT';
  private activeCueId: MusicCueId | null = null;
  private activeTargetStemMix: Readonly<Record<string, number>> = {};
  private transitionToken = 0;
  private paused = false;
  private disposed = false;

  public constructor(options: MusicManagerOptions) {
    this.eventBus = options.eventBus;
    this.audio = options.audioManager;

    const entries = buildMusicAssetManifest(
      ALL_MUSIC_CUES,
      options.assetMetadata ?? GENERATED_MUSIC_ASSET_METADATA,
    );
    this.registry = new MusicAssetRegistry(entries, options.baseUrl ?? '/');
    this.loader = new MusicAssetLoader({
      maxDecodedBytes: options.maxDecodedBytes,
      fetchFn: options.fetchFn,
      decodeFn: options.decodeFn,
    });
    this.stateController = new MusicStateController({
      detectionStabilizationSeconds: options.detectionStabilizationSeconds,
      postCombatHoldSeconds: options.postCombatHoldSeconds,
    });

    this.bindEvents();
  }

  public getActiveCueId(): MusicCueId | null {
    return this.activeCueId;
  }

  public getCurrentState(): MusicStateId {
    return this.lastResolvedState;
  }

  public getActiveSourceCount(): number {
    let count = this.activeStingers.length;
    if (this.activeGroup) {
      for (const s of this.activeGroup.stems.values()) {
        if (s.source) count += 1;
      }
    }
    if (this.outgoingGroup) {
      for (const s of this.outgoingGroup.stems.values()) {
        if (s.source) count += 1;
      }
    }
    return count;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public preloadStartupEssentials(): void {
    const ctx = this.audio.getContext();
    if (!ctx) return;
    this.preloadCue('exp_wake_up');
  }

  public preloadCue(cueId: MusicCueId): void {
    const ctx = this.audio.getContext();
    if (!ctx) return;
    for (const entry of this.registry.getEntriesForCue(cueId)) {
      const url = this.registry.getPlayableAssetUrl(entry.assetId);
      if (url && !this.loader.getCached(entry.assetId) && !this.loader.isKnownMissing(entry.assetId)) {
        void this.loader.load(ctx, entry.assetId, url);
      }
    }
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;

    const ctx = this.audio.getContext();
    if (!ctx) return;

    if (paused) {
      // Cancel pending async cue loads and freeze exact transport position
      this.transitionToken += 1;
      this.transport.pause(ctx.currentTime);
      this.stopStingers();
      this.teardownGroup(this.outgoingGroup);
      this.outgoingGroup = null;
      if (this.activeGroup) {
        for (const stem of this.activeGroup.stems.values()) {
          this.stopStemSource(stem);
        }
      }
      return;
    }

    // Resume: recreate fresh synchronized AudioBufferSourceNodes at preserved loop offset
    const resumedOffset = this.transport.resume(ctx.currentTime);
    if (this.activeGroup) {
      const startAt = ctx.currentTime + 0.02;
      for (const stem of this.activeGroup.stems.values()) {
        const stemGain = this.activeTargetStemMix[stem.stemId] ?? 0;
        if (stem.entry.loop || stemGain > 0) {
          this.spawnStemSource(ctx, stem, startAt, stem.entry.loop ? resumedOffset : resumedOffset);
        }
      }
    }
    this.reconcile('resume');
  }

  public update(dtSeconds: number): void {
    if (this.disposed) return;
    if (!this.paused && dtSeconds > 0) {
      const prevState = this.stateController.resolve().state;
      this.stateController.update(dtSeconds);
      const next = this.stateController.resolve();
      if (next.state !== prevState) {
        this.reconcile('hysteresis');
      }
    }

    const ctx = this.audio.getContext();
    if (ctx && this.outgoingGroup && ctx.currentTime >= this.outgoingGroup.fadeOutCompleteAudioTime) {
      this.teardownGroup(this.outgoingGroup);
      this.outgoingGroup = null;
    }
  }

  public playStinger(cueId: MusicCueId): void {
    if (this.disposed || this.paused) return;
    const ctx = this.ensureMusicBusBound();
    if (!ctx || !this.realityFilter) return;

    const entries = this.registry.getEntriesForCue(cueId);
    const entry = entries[0];
    if (!entry) return;
    const url = this.registry.getPlayableAssetUrl(entry.assetId);
    if (!url) return;

    const capturedToken = this.transitionToken;
    const startStinger = (record: DecodedMusicBufferRecord) => {
      if (this.disposed || this.paused || capturedToken !== this.transitionToken) return;
      const musicBus = this.audio.getMixer().getBusNode('MUSIC');
      if (!musicBus) return;

      // Enforce bounded stinger polyphony
      while (this.activeStingers.length >= MUSIC_RESOURCE_LIMITS.maxConcurrentStingers) {
        const oldest = this.activeStingers.shift();
        if (oldest) {
          try { oldest.source.stop(); } catch { /* ignore */ }
          try { oldest.source.disconnect(); } catch { /* ignore */ }
          try { oldest.gainNode.disconnect(); } catch { /* ignore */ }
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = record.buffer;
      source.loop = false;
      const gainNode = ctx.createGain();
      gainNode.gain.value = Math.min(0.85, entry.baseGain * 0.82);

      source.connect(gainNode);
      gainNode.connect(musicBus);

      const node: ActiveStingerNode = { cueId, source, gainNode };
      this.activeStingers.push(node);
      source.onended = () => {
        this.activeStingers = this.activeStingers.filter((s) => s !== node);
        try { source.disconnect(); } catch { /* ignore */ }
        try { gainNode.disconnect(); } catch { /* ignore */ }
      };
      try {
        source.start(ctx.currentTime + 0.01);
      } catch {
        this.activeStingers = this.activeStingers.filter((s) => s !== node);
      }
    };

    const cached = this.loader.getCached(entry.assetId);
    if (cached) {
      startStinger(cached);
    } else {
      void this.loader.load(ctx, entry.assetId, url).then((rec) => {
        if (rec) startStinger(rec);
      });
    }
  }

  public restoreCampaignCheckpoint(regionId: WorldRegionId, realityMode: RealityMode): void {
    this.transitionToken += 1;
    this.stopStingers();
    this.stateController.restoreCampaignCheckpoint(regionId, realityMode);
    this.applyRealityFilter(realityMode, false);
    this.reconcile('campaign_checkpoint');
  }

  public restoreBossCheckpoint(bossId: BossId): void {
    this.transitionToken += 1;
    this.stopStingers();
    this.stateController.restoreBossCheckpoint(bossId);
    this.reconcile('boss_checkpoint');
  }

  /** Start or crossfade cleanly into the original CREDITS theme (`end_every_escape` credits loop). */
  public startCreditsCue(reason = 'credits_started'): void {
    if (this.disposed) return;
    this.paused = false;
    this.stateController.startCredits();
    this.reconcile(reason);
  }

  /** Gently fade out ending/credits music (e.g., on Closing Thank You screen or Skip) without mutating user settings. */
  public fadeOutEndingMusic(durationSeconds = 2.6): void {
    if (this.disposed) return;
    if (this.lastResolvedState !== 'ENDING' && this.lastResolvedState !== 'CREDITS') {
      return;
    }
    this.transitionToken += 1;
    this.stopStingers();
    this.fadeOutActiveCue(Math.max(0.4, durationSeconds));
  }

  public resetFull(): void {
    this.transitionToken += 1;
    this.paused = false;
    this.stopStingers();
    this.teardownGroup(this.outgoingGroup);
    this.outgoingGroup = null;
    this.teardownGroup(this.activeGroup);
    this.activeGroup = null;
    this.activeCueId = null;
    this.activeTargetStemMix = {};
    this.transport.stop();
    this.loader.clearPins();
    this.stateController.resetFull();
    this.applyRealityFilter('RENDERED', true);
    this.lastResolvedState = 'SILENT';
    this.reconcile('full_reset');
  }

  public reconcile(reason = 'state_update'): void {
    if (this.disposed) return;

    const resolved = this.stateController.resolve();
    if (resolved.state !== this.lastResolvedState) {
      const prev = this.lastResolvedState;
      this.lastResolvedState = resolved.state;
      this.eventBus.emit('music:stateChanged', {
        from: prev,
        to: resolved.state,
        cueId: resolved.cueId,
        reason,
      });
    }

    this.activeTargetStemMix = resolved.stemMix;

    if (!resolved.cueId) {
      this.fadeOutActiveCue(0.6);
      return;
    }

    const ctx = this.ensureMusicBusBound();
    if (!ctx) {
      this.activeCueId = resolved.cueId;
      return;
    }

    if (this.paused && resolved.state !== 'ENDING' && resolved.state !== 'CREDITS') {
      this.activeCueId = resolved.cueId;
      return;
    }

    // Same cue already active: apply vertical stem layer gains smoothly (zero transport restart!)
    if (this.activeGroup && this.activeGroup.cueId === resolved.cueId && !this.activeGroup.fadingOut) {
      this.applyVerticalStemMix(ctx, this.activeGroup, resolved);
      return;
    }

    // Horizontal transition to a new cue
    this.transitionToCue(ctx, resolved);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.transitionToken += 1;
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.stopStingers();
    this.teardownGroup(this.outgoingGroup);
    this.outgoingGroup = null;
    this.teardownGroup(this.activeGroup);
    this.activeGroup = null;
    this.transport.stop();
    this.loader.clear();
    if (this.realityFilter) {
      try { this.realityFilter.disconnect(); } catch { /* ignore */ }
      this.realityFilter = null;
    }
    this.boundCtx = null;
  }

  private ensureMusicBusBound(): AudioBackendContextLike | null {
    const ctx = this.audio.getContext();
    const musicBus = this.audio.getMixer().getBusNode('MUSIC');
    if (!ctx || !musicBus) return null;

    if (this.boundCtx !== ctx || !this.realityFilter) {
      if (this.realityFilter) {
        try { this.realityFilter.disconnect(); } catch { /* ignore */ }
      }
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.707;
      filter.connect(musicBus);
      this.realityFilter = filter;
      this.boundCtx = ctx;
      this.applyRealityFilter(this.stateController.resolve().realityMode, true);
    }
    return ctx;
  }

  private applyRealityFilter(mode: RealityMode, immediate: boolean): void {
    const ctx = this.audio.getContext();
    if (!ctx || !this.realityFilter) return;
    // Rendered = transparent 20 kHz; Diagnostic = subtle crisp acoustic sheen (6.2 kHz LP) without double-filtering SFX
    const targetHz = mode === 'DIAGNOSTIC' ? 6200 : 20000;
    rampParam(this.realityFilter.frequency, targetHz, ctx.currentTime, immediate ? 0 : 0.25);
  }

  private applyVerticalStemMix(
    ctx: AudioBackendContextLike,
    group: ActiveCueGroup,
    resolved: MusicResolvedState,
  ): void {
    const now = ctx.currentTime;
    const ramp = MUSIC_RESOURCE_LIMITS.layerRampSeconds;
    const currentOffset = this.transport.getLoopOffsetSeconds(now);

    for (const stem of group.stems.values()) {
      const targetMult = resolved.stemMix[stem.stemId] ?? 0;
      const targetGain = stem.entry.baseGain * targetMult;
      // For sequential Ending -> Credits on the same cue, spawn Credits loop when activated!
      if (!stem.source && targetMult > 0) {
        this.spawnStemSource(ctx, stem, now + 0.02, stem.entry.loop ? currentOffset : 0);
      }
      rampParam(stem.layerGain.gain, targetGain, now, ramp);
    }
  }

  private transitionToCue(
    ctx: AudioBackendContextLike,
    resolved: MusicResolvedState,
  ): void {
    const targetCueId = resolved.cueId!;
    const cueDef = MUSIC_CUE_MAP.get(targetCueId);
    const entries = this.registry.getEntriesForCue(targetCueId);
    if (!cueDef || entries.length === 0) {
      this.eventBus.emit('music:unavailable', { cueId: targetCueId, reason: 'missing' });
      return;
    }

    const token = ++this.transitionToken;
    this.activeCueId = targetCueId;

    const loadedRecords = new Map<string, DecodedMusicBufferRecord>();
    let missingCount = 0;

    const loadPromises = entries.map(async (entry) => {
      const url = this.registry.getPlayableAssetUrl(entry.assetId);
      if (!url) {
        missingCount += 1;
        return;
      }
      const cached = this.loader.getCached(entry.assetId);
      if (cached) {
        loadedRecords.set(entry.stemId, cached);
        return;
      }
      const rec = await this.loader.load(ctx, entry.assetId, url);
      if (rec) {
        loadedRecords.set(entry.stemId, rec);
      } else {
        missingCount += 1;
      }
    });

    const finalize = () => {
      if (this.disposed || token !== this.transitionToken) {
        return;
      }
      if (this.paused && resolved.state !== 'ENDING' && resolved.state !== 'CREDITS') {
        return;
      }
      if (loadedRecords.size === 0) {
        this.eventBus.emit('music:unavailable', {
          cueId: targetCueId,
          reason: missingCount > 0 ? 'missing' : 'decode_failed',
        });
        return;
      }

      const liveCtx = this.ensureMusicBusBound();
      if (!liveCtx || !this.realityFilter) return;

      const now = liveCtx.currentTime;
      const prevCueId = this.activeGroup?.cueId ?? null;
      const compatibleGrid =
        this.activeGroup !== null &&
        this.activeGroup.transitionGroup === cueDef.transitionGroup;

      const { scheduledTime, beatAligned } = compatibleGrid
        ? this.transport.getNextBeatAudioTime(now, MUSIC_RESOURCE_LIMITS.maxBeatAlignWaitSeconds)
        : { scheduledTime: now + 0.02, beatAligned: false };

      this.eventBus.emit('music:transitionScheduled', {
        fromCueId: prevCueId,
        toCueId: targetCueId,
        scheduledAudioTime: scheduledTime,
        beatAligned,
      });

      const fadeDur =
        resolved.state === 'ENDING' || resolved.state === 'CREDITS'
          ? 1.8
          : compatibleGrid
            ? 0.9
            : MUSIC_RESOURCE_LIMITS.defaultCrossfadeSeconds;

      // Bound concurrent cue groups strictly to <= 2 (outgoing + incoming)
      if (this.outgoingGroup) {
        this.teardownGroup(this.outgoingGroup);
        this.outgoingGroup = null;
      }
      if (this.activeGroup) {
        this.outgoingGroup = this.activeGroup;
        this.outgoingGroup.fadingOut = true;
        this.outgoingGroup.fadeOutCompleteAudioTime = scheduledTime + fadeDur + 0.1;
        rampParam(this.outgoingGroup.cueGain.gain, 0, scheduledTime, fadeDur);
        for (const s of this.outgoingGroup.stems.values()) {
          if (s.source) {
            try { s.source.stop(scheduledTime + fadeDur + 0.05); } catch { /* ignore */ }
          }
        }
        this.activeGroup = null;
      }

      const cueGain = liveCtx.createGain();
      cueGain.gain.value = 0;
      cueGain.connect(this.realityFilter);
      rampParam(cueGain.gain, 1.0, scheduledTime, prevCueId ? fadeDur : 0.35);

      const stemMap = new Map<string, ActiveStemNode>();
      const primaryEntry = entries[0]!;
      const primaryLoopSec = primaryEntry.loopEndSeconds > 0
        ? primaryEntry.loopEndSeconds
        : (loadedRecords.get(primaryEntry.stemId)?.durationSeconds ?? 16);

      this.loader.clearPins();
      const startedStemIds: string[] = [];

      for (const entry of entries) {
        const rec = loadedRecords.get(entry.stemId);
        if (!rec) continue;
        this.loader.setPinned(entry.assetId, true);

        const layerGain = liveCtx.createGain();
        const mult = this.activeTargetStemMix[entry.stemId] ?? 0;
        layerGain.gain.value = entry.baseGain * mult;
        layerGain.connect(cueGain);

        const stemNode: ActiveStemNode = {
          stemId: entry.stemId,
          entry,
          record: rec,
          layerGain,
          source: null,
        };

        // Start all looping stems together at one shared scheduledTime so vertical fade-ins stay sample-locked;
        // for sequential non-looping Ending Intro vs Credits Loop, start only the active section.
        const shouldStartNow =
          targetCueId === 'end_every_escape' ? mult > 0 : true;
        if (shouldStartNow) {
          this.spawnStemSource(liveCtx, stemNode, scheduledTime, 0);
          startedStemIds.push(entry.stemId);
        }
        stemMap.set(entry.stemId, stemNode);
      }

      this.activeGroup = {
        cueId: targetCueId,
        transitionGroup: cueDef.transitionGroup,
        cueGain,
        stems: stemMap,
        fadingOut: false,
        fadeOutCompleteAudioTime: Number.POSITIVE_INFINITY,
      };

      this.transport.startCue({
        cueId: targetCueId,
        bpm: cueDef.bpm,
        beatsPerBar: cueDef.beatsPerBar,
        loopDurationSeconds: primaryLoopSec,
        loop: cueDef.loop,
        startAudioTime: scheduledTime,
      });

      this.eventBus.emit('music:cueStarted', {
        cueId: targetCueId,
        title: cueDef.title,
        bpm: cueDef.bpm,
        stemIds: startedStemIds,
        startAudioTime: scheduledTime,
      });
      this.eventBus.emit('music:transitionCompleted', {
        cueId: targetCueId,
        state: resolved.state,
      });
    };

    // Fast synchronous path if all stems are already cached!
    const allCached = entries.every(
      (e) =>
        this.loader.getCached(e.assetId) !== null ||
        !this.registry.getPlayableAssetUrl(e.assetId),
    );
    if (allCached) {
      for (const entry of entries) {
        const rec = this.loader.getCached(entry.assetId);
        if (rec) loadedRecords.set(entry.stemId, rec);
      }
      finalize();
      return;
    }

    void Promise.all(loadPromises).then(finalize);
  }

  private spawnStemSource(
    ctx: AudioBackendContextLike,
    stem: ActiveStemNode,
    startAudioTime: number,
    offsetSeconds: number,
  ): void {
    this.stopStemSource(stem);
    const source = ctx.createBufferSource();
    source.buffer = stem.record.buffer;
    source.loop = stem.entry.loop;
    if (stem.entry.loop) {
      source.loopStart = stem.entry.loopStartSeconds;
      source.loopEnd = Math.min(stem.record.durationSeconds, stem.entry.loopEndSeconds);
    }
    source.connect(stem.layerGain);

    source.onended = () => {
      if (stem.source === source) {
        stem.source = null;
      }
      try { source.disconnect(); } catch { /* ignore */ }
      // Auto-segue from Ending Intro into seamless Credits Loop when Ending Intro finishes naturally
      if (
        stem.entry.cueId === 'end_every_escape' &&
        stem.stemId === 'ENDING_INTRO' &&
        !this.disposed &&
        !this.paused &&
        this.lastResolvedState === 'ENDING'
      ) {
        this.stateController.startCredits();
        this.reconcile('ending_intro_finished');
      }
    };

    const clampedOffset = Math.max(
      0,
      Math.min(Math.max(0, stem.record.durationSeconds - 0.05), offsetSeconds),
    );
    try {
      source.start(startAudioTime, clampedOffset);
      stem.source = source;
    } catch {
      try { source.disconnect(); } catch { /* ignore */ }
    }
  }

  private stopStemSource(stem: ActiveStemNode): void {
    if (!stem.source) return;
    const s = stem.source;
    stem.source = null;
    s.onended = null;
    try { s.stop(); } catch { /* ignore */ }
    try { s.disconnect(); } catch { /* ignore */ }
  }

  private fadeOutActiveCue(durationSeconds: number): void {
    const ctx = this.audio.getContext();
    if (!ctx || !this.activeGroup) {
      this.activeCueId = null;
      this.transport.stop();
      return;
    }
    this.teardownGroup(this.outgoingGroup);
    this.outgoingGroup = this.activeGroup;
    this.outgoingGroup.fadingOut = true;
    this.outgoingGroup.fadeOutCompleteAudioTime = ctx.currentTime + durationSeconds + 0.1;
    rampParam(this.outgoingGroup.cueGain.gain, 0, ctx.currentTime, durationSeconds);
    for (const s of this.outgoingGroup.stems.values()) {
      if (s.source) {
        try { s.source.stop(ctx.currentTime + durationSeconds + 0.05); } catch { /* ignore */ }
      }
    }
    this.activeGroup = null;
    this.activeCueId = null;
    this.transport.stop();
  }

  private teardownGroup(group: ActiveCueGroup | null): void {
    if (!group) return;
    for (const stem of group.stems.values()) {
      this.stopStemSource(stem);
      try { stem.layerGain.disconnect(); } catch { /* ignore */ }
    }
    try { group.cueGain.disconnect(); } catch { /* ignore */ }
  }

  private stopStingers(): void {
    for (const st of this.activeStingers) {
      st.source.onended = null;
      try { st.source.stop(); } catch { /* ignore */ }
      try { st.source.disconnect(); } catch { /* ignore */ }
      try { st.gainNode.disconnect(); } catch { /* ignore */ }
    }
    this.activeStingers = [];
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('audio:initialized', ({ available }) => {
        if (!available) return;
        this.ensureMusicBusBound();
        this.preloadStartupEssentials();
        this.reconcile('audio_initialized');
      }),

      this.eventBus.on('world:regionChanged', ({ to }) => {
        this.stateController.setRegion(to);
        // Proactively preload the incoming region theme
        if (to === 'research-sector') this.preloadCue('exp_initialization');
        else if (to === 'structural-sector') this.preloadCue('exp_reconstruction');
        else if (to === 'dimensional-sector') this.preloadCue('exp_the_collapse');
        else if (to === 'central-core-sector') this.preloadCue('exp_the_core');
        this.reconcile('world_region_changed');
      }),

      // Only valid post-validation Reality Shifts modify musical treatment (never rejected shifts!)
      this.eventBus.on('reality:changed', ({ to }) => {
        this.stateController.setRealityMode(to);
        this.applyRealityFilter(to, false);
        this.reconcile('reality_changed');
      }),

      // Detection & Regular Encounters
      this.eventBus.on('enemy:detected', ({ enemyId }) => {
        this.stateController.setEnemyDetected(enemyId);
      }),
      this.eventBus.on('enemy:stateChanged', ({ enemyId, to }) => {
        const hostile = to === 'DETECT' || to === 'CHASE' || to === 'TELEGRAPH' || to === 'ATTACK';
        this.stateController.setEnemyAlertState(enemyId, hostile);
      }),
      this.eventBus.on('enemy:defeated', ({ enemyId }) => {
        this.stateController.setEnemyAlertState(enemyId, false);
      }),
      this.eventBus.on('encounter:started', ({ encounterId }) => {
        this.stateController.startEncounter(encounterId);
        this.reconcile('encounter_started');
      }),
      this.eventBus.on('encounter:completed', ({ encounterId }) => {
        this.stateController.completeEncounter(encounterId);
        this.reconcile('encounter_completed');
      }),
      this.eventBus.on('encounter:reset', () => {
        this.stateController.resetEncounters();
        this.reconcile('encounter_reset');
      }),

      // Bosses (SENTINEL, MASON, PARADOX, AXON) & 13 Phases
      this.eventBus.on('boss:started', ({ bossId }) => {
        this.stateController.startBoss(bossId, 1, true);
        if (bossId === 'axon') {
          this.preloadCue('axon_architect');
        } else {
          this.playStinger('stinger_guardian_intro');
        }
        this.reconcile('boss_started');
      }),
      this.eventBus.on('boss:introductionCompleted', ({ bossId }) => {
        this.stateController.completeBossIntro(bossId);
        this.reconcile('boss_intro_completed');
      }),
      this.eventBus.on('boss:phaseChanged', ({ bossId, toPhase }) => {
        this.stateController.setBossPhase(bossId, toPhase);
        if (bossId === 'axon') {
          this.playStinger('stinger_axon_phase');
          if (toPhase === 2) this.preloadCue('axon_unrendered');
          else if (toPhase === 3) this.preloadCue('axon_last_iteration');
        }
        this.reconcile('boss_phase_changed');
      }),
      this.eventBus.on('boss:defeated', ({ bossId }) => {
        this.stateController.clearBoss(bossId);
        if (bossId !== 'axon') {
          this.playStinger('stinger_guardian_defeat');
        }
        this.reconcile('boss_defeated');
      }),
      this.eventBus.on('boss:reset', ({ bossId }) => {
        this.stateController.clearBoss(bossId);
        this.reconcile('boss_reset');
      }),
      this.eventBus.on('boss:checkpointRestored', ({ bossId }) => {
        this.restoreBossCheckpoint(bossId);
      }),

      // Guardian Cores & AXON Final Convergence / Core Overload
      this.eventBus.on('guardianCore:collected', () => {
        this.playStinger('stinger_core_acquired');
      }),
      this.eventBus.on('guardianCore:synchronized', ({ synchronizedCount }) => {
        this.stateController.setAxonCoreSynchronizedCount(synchronizedCount);
        this.playStinger('stinger_core_sync');
        this.reconcile('core_synchronized');
      }),
      this.eventBus.on('guardianCore:synchronizationCompleted', () => {
        this.stateController.setAxonCoreSynchronizedCount(3);
        this.reconcile('core_sync_completed');
      }),
      this.eventBus.on('coreOverload:ready', () => {
        this.stateController.setCoreOverloadReady(true);
        this.preloadCue('end_every_escape');
        this.reconcile('core_overload_ready');
      }),
      this.eventBus.on('coreOverload:completed', () => {
        this.stateController.clearBoss('axon');
        this.fadeOutActiveCue(0.9);
        this.playStinger('stinger_overload_resolution');
      }),

      // Authorized Completion, Ending Beats & Credits
      this.eventBus.on('game:completed', () => {
        this.stateController.startEnding();
        this.reconcile('game_completed');
      }),
      this.eventBus.on('narrative:endingStarted', () => {
        this.stateController.startEnding();
        this.reconcile('ending_started');
      }),
      this.eventBus.on('narrative:endingCompleted', () => {
        this.stateController.startCredits();
        this.reconcile('credits_started');
      }),

      // Campaign Checkpoint & Full Restart
      this.eventBus.on('campaign:checkpointRestored', () => {
        this.restoreCampaignCheckpoint(
          this.stateController.resolve().regionId,
          this.audio.mixer.getRealityMode(),
        );
      }),
      this.eventBus.on('campaign:reset', () => {
        this.resetFull();
      }),

      // Consume existing adaptiveStateHint without recursion or priority inversion
      this.eventBus.on('audio:adaptiveStateHint', ({ hint, bossId, phaseIndex }) => {
        if (hint === 'ENDING') {
          this.stateController.startEnding();
          this.reconcile('hint_ending');
        } else if (hint === 'CREDITS') {
          this.stateController.startCredits();
          this.reconcile('hint_credits');
        } else if (hint === 'FINAL_BOSS' && bossId === 'axon') {
          this.stateController.startBoss('axon', phaseIndex ?? 1, false);
          this.reconcile('hint_final_boss');
        } else if (hint === 'GUARDIAN_BATTLE' && bossId) {
          this.stateController.startBoss(bossId, phaseIndex ?? 1, false);
          this.reconcile('hint_guardian_battle');
        }
      }),
    );
  }
}
