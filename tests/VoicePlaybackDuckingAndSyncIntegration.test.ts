import { describe, expect, it } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import type { AudioBackendBufferLike } from '../src/audio/AudioTypes';
import { WebAudioVoiceAdapter } from '../src/audio/WebAudioVoiceAdapter';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { computeDialogueTextRevision } from '../src/narrative/dialogue/VoiceManifest';
import { NarrativeManager } from '../src/narrative/NarrativeManager';
import type { VoiceAssetMetadataRecord } from '../src/narrative/NarrativeTypes';
import { EndingPresentationController } from '../src/narrative/presentation/EndingPresentationController';
import { SubtitleController } from '../src/narrative/presentation/SubtitleController';
import {
  ALL_DIALOGUE_LINES,
  ALL_NARRATIVE_SEQUENCES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
} from '../src/narrative/scripts/NarrativeConfig';
import { buildVoiceAssetManifest } from '../src/narrative/dialogue/VoiceManifest';
import { MockAudioContext } from './MockAudioBackend';

function createStubEl(): any {
  const classes = new Set<string>();
  return {
    textContent: '',
    disabled: false,
    classList: {
      add: (...tokens: string[]) => tokens.forEach((t) => classes.add(t)),
      remove: (...tokens: string[]) => tokens.forEach((t) => classes.delete(t)),
      toggle: (t: string, force?: boolean) => (force ? classes.add(t) : classes.delete(t)),
      contains: (t: string) => classes.has(t),
    },
    replaceChildren: () => {},
    appendChild: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

(globalThis as any).document = (globalThis as any).document ?? {
  hidden: false,
  createElement: () => createStubEl(),
  addEventListener: () => {},
  removeEventListener: () => {},
};

describe('Phase 12B Async Voice Loading, Pause/Resume Offset, Ducking, Archive & Ending Sync', () => {
  it('deduplicates concurrent fetches, enforces LRU byte cache pinning, and blocks stale cancelled async playback', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const audioMgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    await audioMgr.initialize();

    let fetchCount = 0;
    let resolveDelayed!: (bytes: ArrayBuffer) => void;
    const delayedPromise = new Promise<ArrayBuffer>((resolve) => {
      resolveDelayed = resolve;
    });

    const adapter = new WebAudioVoiceAdapter(audioMgr, {
      lines: ALL_DIALOGUE_LINES,
      maxDecodedBytes: 1200, // Tight LRU ceiling forcing eviction of unpinned items
      fetchFn: async (url) => {
        fetchCount += 1;
        if (url.includes('sys-prologue-boot-001')) {
          return delayedPromise;
        }
        if (url.includes('missing')) {
          throw new Error('404');
        }
        return new ArrayBuffer(16);
      },
      decodeFn: async (_ctx): Promise<AudioBackendBufferLike> => {
        const samples = new Float32Array(200); // 800 bytes float32 -> maxDecodedBytes 1200 holds max 1!
        return {
          sampleRate: 44100,
          length: 200,
          numberOfChannels: 1,
          getChannelData: () => samples,
        };
      },
    });

    // Mark prologue + eve lines READY in test registry cleanly.
    const meta = new Map<string, VoiceAssetMetadataRecord>();
    for (const line of ALL_DIALOGUE_LINES.slice(0, 4)) {
      meta.set(line.id, {
        fileSizeBytes: 2048,
        actualDurationSeconds: 2.5,
        checksumSha256: 'test',
        textRevision: computeDialogueTextRevision(line),
        status: 'READY',
        licenseRef: 'TEST_LICENSE',
      });
    }
    adapter.registry.replaceEntries(buildVoiceAssetManifest(ALL_DIALOGUE_LINES, meta));

    // Concurrent calls to same loader URL trigger only 1 network fetch.
    const url2 = adapter.registry.getPlayableAssetUrl('eve_prologue_boot_002')!;
    const [r1, r2] = await Promise.all([
      adapter.loader.load(mockCtx, 'eve_prologue_boot_002', url2),
      adapter.loader.load(mockCtx, 'eve_prologue_boot_002', url2),
    ]);
    expect(r1).not.toBeNull();
    expect(r1).toBe(r2);
    expect(fetchCount).toBe(1);

    // LRU evicts older entry (`eve_prologue_boot_002`) when `eve_prologue_boot_003` arrives (800+800 > 1200).
    const url3 = adapter.registry.getPlayableAssetUrl('eve_prologue_boot_003')!;
    await adapter.loader.load(mockCtx, 'eve_prologue_boot_003', url3);
    expect(adapter.loader.getDecodedMemoryBytes()).toBeLessThanOrEqual(1200);
    expect(adapter.loader.getCached('eve_prologue_boot_002')).toBeNull();

    // Async cancellation test: request delayed `sys_prologue_boot_001`, then stop/reset BEFORE it finishes!
    let unavailableCalled = 0;
    let startedCalled = 0;
    adapter.playVoiceAsset('sys_prologue_boot_001', 'sys.prologue.boot.001', {
      onStarted: () => {
        startedCalled += 1;
      },
      onUnavailable: () => {
        unavailableCalled += 1;
      },
    });
    adapter.stopCurrentVoice();
    resolveDelayed(new ArrayBuffer(16));
    await new Promise((r) => setTimeout(r, 0));
    expect(startedCalled).toBe(0);
    expect(unavailableCalled).toBe(1);
    expect(adapter.duckingController.isActive()).toBe(false);

    audioMgr.dispose();
  });

  it('synchronizes subtitles, ducking, pause offset/resume, archive replay, and ending skip via NarrativeManager', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const audioMgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    await audioMgr.initialize();

    const meta = new Map<string, VoiceAssetMetadataRecord>();
    for (const line of ALL_DIALOGUE_LINES) {
      meta.set(line.id, {
        fileSizeBytes: 4096,
        actualDurationSeconds: 6.2,
        checksumSha256: 'hash',
        textRevision: computeDialogueTextRevision(line),
        status: 'READY',
        licenseRef: 'TEST_CLEARED',
      });
    }

    const adapter = new WebAudioVoiceAdapter(audioMgr, {
      lines: ALL_DIALOGUE_LINES,
      fetchFn: async () => new ArrayBuffer(16),
      decodeFn: async () => {
        const arr = new Float32Array(100);
        return {
          sampleRate: 20, // duration = 100 / 20 = 5.0s!
          length: 100,
          numberOfChannels: 1,
          getChannelData: () => arr,
        };
      },
    });
    adapter.registry.replaceEntries(buildVoiceAssetManifest(ALL_DIALOGUE_LINES, meta));

    // Pre-populate loader cache for synchronous immediate start on test triggers
    const sysEntry = adapter.registry.getByLineId('sys.prologue.boot.001')!;
    const endEntry = adapter.registry.getByLineId('sys.ending.protocol.001')!;
    const arcEntry = adapter.registry.getByLineId('mira.arc01.001')!;
    await adapter.loader.load(mockCtx, sysEntry.voiceAssetId, adapter.registry.getPlayableAssetUrl(sysEntry.voiceAssetId)!);
    await adapter.loader.load(mockCtx, endEntry.voiceAssetId, adapter.registry.getPlayableAssetUrl(endEntry.voiceAssetId)!);
    await adapter.loader.load(mockCtx, arcEntry.voiceAssetId, adapter.registry.getPlayableAssetUrl(arcEntry.voiceAssetId)!);

    const narrative = new NarrativeManager({
      eventBus: bus,
      lines: ALL_DIALOGUE_LINES,
      sequences: ALL_NARRATIVE_SEQUENCES,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });
    narrative.setVoicePlaybackAdapter(adapter);
    narrative.init('phase12b-sync');

    const subtitleTextEl = createStubEl();
    const subtitles = new SubtitleController(bus, {
      container: createStubEl(),
      channelBadge: createStubEl(),
      speakerLabel: createStubEl(),
      textBody: subtitleTextEl,
    });

    // Trigger Prologue boot -> ducks ambience/music/sfx smoothly, uses actual 5.0s duration!
    const sourcesBefore = mockCtx.createdSources.length;
    bus.emit('story:campaignTrigger', {
      sessionId: 'phase12b-sync',
      triggerId: 'prologue:awakening',
      chapterId: 'prologue',
    });
    expect(adapter.duckingController.isActive()).toBe(true);
    expect(narrative.getDialogueManager().getActiveLine()?.targetDurationSeconds).toBe(5.0);
    expect(subtitleTextEl.textContent.length).toBeGreaterThan(0);

    // Pause captures offset and releases ducking cleanly; Resume spawns fresh AudioBufferSourceNode!
    mockCtx.currentTime = 1.8;
    narrative.setPaused(true);
    expect(adapter.playbackController.getActivePlaybackInfo()?.paused).toBe(true);
    expect(adapter.playbackController.getActivePlaybackInfo()?.offsetSeconds).toBeCloseTo(1.8, 2);
    expect(adapter.duckingController.isActive()).toBe(false);

    narrative.setPaused(false);
    expect(adapter.playbackController.getActivePlaybackInfo()?.paused).toBe(false);
    expect(adapter.duckingController.isActive()).toBe(true);
    expect(mockCtx.createdSources.length).toBeGreaterThan(sourcesBefore + 1);

    // Muting skips ducking cleanly on subsequent lines while keeping subtitles readable!
    audioMgr.setMuted(true);
    adapter.stopCurrentVoice();
    expect(adapter.duckingController.isActive()).toBe(false);
    audioMgr.setMuted(false);

    // Archive playback works even while paused via allowWhilePaused = true.
    narrative.setPaused(true);
    adapter.playVoiceAsset(arcEntry.voiceAssetId, arcEntry.lineId, {}, true);
    expect(adapter.playbackController.getActivePlaybackInfo()?.lineId).toBe(arcEntry.lineId);
    adapter.stopCurrentVoice();
    expect(adapter.playbackController.getActivePlaybackInfo()).toBeNull();

    // Clear active prologue dialogue before testing campaign completion + ending voice skip.
    narrative.getDialogueManager().clear('boss-checkpoint');
    narrative.setPaused(false);
    const ending = new EndingPresentationController(
      bus,
      CANONICAL_ENDING_BEATS,
      {
        eyebrow: createStubEl(),
        title: createStubEl(),
        body: createStubEl(),
        beatProgress: createStubEl(),
        storyStage: createStubEl(),
        creditsStage: createStubEl(),
        creditsContent: createStubEl(),
        nextButton: createStubEl(),
        skipButton: createStubEl(),
        replayButton: createStubEl(),
      },
      undefined,
      () => adapter.stopCurrentVoice(),
    );
    bus.emit('campaign:completed', {
      sessionId: 'phase12b-sync',
      completedChapters: ['prologue', 'chapter-01', 'chapter-02', 'chapter-03', 'chapter-04'],
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
    });
    ending.start();
    expect(adapter.playbackController.getActivePlaybackInfo()?.lineId).toBe('sys.ending.protocol.001');
    ending.skipToCredits();
    expect(adapter.playbackController.getActivePlaybackInfo()).toBeNull();
    expect(adapter.duckingController.isActive()).toBe(false);

    ending.dispose();
    subtitles.dispose();
    narrative.dispose();
    audioMgr.dispose();
  });
});
