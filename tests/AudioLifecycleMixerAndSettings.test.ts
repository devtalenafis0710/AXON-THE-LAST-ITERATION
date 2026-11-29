import { describe, expect, it } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import { DEFAULT_AUDIO_SETTINGS } from '../src/audio/AudioConfig';
import type { AudioBackendFactory } from '../src/audio/AudioTypes';
import { WebAudioVoiceAdapter } from '../src/audio/WebAudioVoiceAdapter';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { DialogueManager } from '../src/narrative/dialogue/DialogueManager';
import { DialoguePriority } from '../src/narrative/NarrativeTypes';
import { MockAudioContext } from './MockAudioBackend';

describe('Phase 12A Audio Lifecycle, Mixer, Settings & Voice Adapter', () => {
  it('enforces single AudioContext creation on gesture, handles unavailable Web Audio silently, and cleans up on dispose', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const unavailableMgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => null },
    });

    expect(unavailableMgr.getState()).toBe('UNINITIALIZED');
    const ok = await unavailableMgr.initialize();
    expect(ok).toBe(false);
    expect(unavailableMgr.getState()).toBe('UNAVAILABLE');
    // Playback remains completely safe and non-throwing when audio hardware is unavailable.
    expect(unavailableMgr.play('combat.pulse.fire')).toBeNull();
    unavailableMgr.dispose();

    let createdCount = 0;
    const mockCtx = new MockAudioContext();
    const factory: AudioBackendFactory = {
      createContext: () => {
        createdCount += 1;
        return mockCtx;
      },
    };

    const mgr = new AudioManager({ eventBus: bus, storage: null, backendFactory: factory });
    expect(createdCount).toBe(0);
    expect(mgr.getState()).toBe('UNINITIALIZED');

    await mgr.initialize();
    expect(createdCount).toBe(1);
    expect(mgr.getState()).toBe('RUNNING');

    // Re-initializing or resetting session preserves the single shared AudioContext.
    await mgr.initialize();
    mgr.resetSession({ x: 0, y: 1, z: 0 }, 0);
    expect(createdCount).toBe(1);

    await mgr.suspend();
    expect(mockCtx.state).toBe('suspended');
    await mgr.resume();
    expect(mockCtx.state).toBe('running');

    mgr.dispose();
    expect(mockCtx.closeCount).toBe(1);
    expect(mgr.getState()).toBe('DISPOSED');
  });

  it('persists, validates, clamps, mutes cleanly without losing channel levels, and decouples gameplay pause from UI bus', async () => {
    const store = new Map<string, string>();
    store.set(
      'axon.audio.settings.v1',
      JSON.stringify({ master: 4.2, sfx: -0.5, ambience: 0.3, dialogue: 'bad', muted: true }),
    );
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const mgr = new AudioManager({
      eventBus: bus,
      storage: mockStorage,
      backendFactory: { createContext: () => mockCtx },
    });

    const restored = mgr.getSettings();
    expect(restored.master).toBe(1);
    expect(restored.sfx).toBe(0);
    expect(restored.ambience).toBe(0.3);
    expect(restored.dialogue).toBe(DEFAULT_AUDIO_SETTINGS.dialogue);
    expect(restored.muted).toBe(true);

    await mgr.initialize();

    // Unmuting restores channel sliders cleanly.
    mgr.setMuted(false);
    mgr.setVolume('SFX', 0.8);
    expect(mgr.getMixer().getMasterNode()?.gain.value).toBe(1);
    expect(mgr.getMixer().getBusNode('SFX')?.gain.value).toBe(0.8);

    // Muting drops master gain to 0 without overwriting SFX level.
    mgr.setMuted(true);
    expect(mgr.getMixer().getMasterNode()?.gain.value).toBe(0);
    expect(mgr.getSettings().sfx).toBe(0.8);

    mgr.setMuted(false);
    mgr.setVolume('SFX', 0.8);
    // Gameplay pause attenuates SFX/AMBIENCE while leaving UI bus audible for pause buttons!
    mgr.setGameplayPaused(true);
    expect(mgr.getMixer().getBusNode('SFX')?.gain.value).toBe(0);
    expect(mgr.getMixer().getBusNode('AMBIENCE')?.gain.value).toBe(0);
    expect(mgr.getMixer().getBusNode('UI')?.gain.value).toBe(DEFAULT_AUDIO_SETTINGS.ui);
    expect(mgr.play('combat.pulse.fire')).toBeNull();
    expect(mgr.play('ui.button.activate')).not.toBeNull();

    const resetSettings = mgr.resetSettingsToDefaults();
    expect(resetSettings).toEqual(DEFAULT_AUDIO_SETTINGS);
    mgr.dispose();
  });

  it('connects WebAudioVoiceAdapter safely to DialogueManager without blocking missing Phase 12B clips', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const mockCtx = new MockAudioContext();
    const audioMgr = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    await audioMgr.initialize();

    const voiceAdapter = new WebAudioVoiceAdapter(audioMgr);
    const dialogueMgr = new DialogueManager(bus, [
      {
        id: 'eve.test.001',
        sequenceId: 'seq.test',
        chapterId: 'prologue',
        speakerId: 'EVE',
        speakerDisplayName: 'EVE',
        channel: 'EVE_COMMS',
        text: 'Subtitle still runs smoothly when voice audio is absent.',
        durationSeconds: 2.0,
        minDisplaySeconds: 1.0,
        priority: DialoguePriority.STORY,
        interruptible: true,
        repeatPolicy: 'SESSION_ONCE',
        voiceAssetId: 'eve_test_001',
        futureVoiceAssetPath: 'assets/voice/eve/eve_test_001.wav',
        performanceDirection: 'Clinical',
      },
    ]);
    dialogueMgr.setVoicePlaybackAdapter(voiceAdapter);
    dialogueMgr.enqueueSequence({
      id: 'seq.test',
      chapterId: 'prologue',
      trigger: { kind: 'CAMPAIGN_STARTED' },
      lineIds: ['eve.test.001'],
      priority: DialoguePriority.STORY,
      storyCritical: true,
      repeatPolicy: 'SESSION_ONCE',
      interruptible: true,
    });

    expect(dialogueMgr.getActiveLine()?.line.id).toBe('eve.test.001');
    for (let i = 0; i < 45; i += 1) {
      dialogueMgr.update(0.05);
    }
    expect(dialogueMgr.getActiveLine()).toBeNull();
    audioMgr.dispose();
  });
});
