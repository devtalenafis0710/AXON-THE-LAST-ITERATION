import { afterEach, describe, expect, it } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { ArchiveInteractionController } from '../src/narrative/archives/ArchiveInteractionController';
import { NarrativeManager } from '../src/narrative/NarrativeManager';
import { ArchivePresentationController } from '../src/narrative/presentation/ArchivePresentationController';
import { EndingPresentationController } from '../src/narrative/presentation/EndingPresentationController';
import { SubtitleController } from '../src/narrative/presentation/SubtitleController';
import {
  ALL_DIALOGUE_LINES,
  ALL_NARRATIVE_SEQUENCES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
} from '../src/narrative/scripts/NarrativeConfig';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { createWorldLayout } from '../src/world/WorldLayout';

class MockClassList {
  private readonly set = new Set<string>();
  constructor(initial: string[] = []) {
    for (const c of initial) this.set.add(c);
  }
  add(...tokens: string[]) {
    for (const t of tokens) this.set.add(t);
  }
  remove(...tokens: string[]) {
    for (const t of tokens) this.set.delete(t);
  }
  toggle(token: string, force?: boolean) {
    if (force === undefined) {
      if (this.set.has(token)) this.set.delete(token);
      else this.set.add(token);
    } else if (force) {
      this.set.add(token);
    } else {
      this.set.delete(token);
    }
  }
  contains(token: string) {
    return this.set.has(token);
  }
}

function createFakeEl(initialClasses: string[] = []): any {
  const listeners = new Map<string, Array<() => void>>();
  return {
    classList: new MockClassList(initialClasses),
    textContent: '',
    disabled: false,
    children: [] as any[],
    appendChild(child: any) {
      this.children.push(child);
    },
    replaceChildren() {
      this.children = [];
    },
    addEventListener(type: string, fn: () => void) {
      const arr = listeners.get(type) ?? [];
      arr.push(fn);
      listeners.set(type, arr);
    },
    removeEventListener(type: string, fn: () => void) {
      const arr = listeners.get(type) ?? [];
      listeners.set(
        type,
        arr.filter((f) => f !== fn),
      );
    },
    click() {
      for (const fn of listeners.get('click') ?? []) fn();
    },
  };
}

// Install minimal document.createElement shim for pause-list rendering in node environment.
(globalThis as any).document = (globalThis as any).document ?? {
  hidden: false,
  createElement: () => createFakeEl(),
};

describe('Phase 11 Research Archives, Reality Gates & Ending Presentation', () => {
  const physicsList: PhysicsWorld[] = [];

  afterEach(() => {
    while (physicsList.length > 0) {
      physicsList.pop()?.dispose();
    }
  });

  it('discovers rendered & diagnostic archives with real Rapier line-of-sight and tracks replays cleanly', async () => {
    const bundle = createWorldLayout();
    const physics = new PhysicsWorld();
    await physics.init(bundle.layout.spawnPoint);
    physicsList.push(physics);

    physics.addStaticLayout(bundle.layout);

    const eventBus = new TypedEventBus<EngineEventMap>();
    const narrative = new NarrativeManager({
      eventBus,
      lines: ALL_DIALOGUE_LINES,
      sequences: ALL_NARRATIVE_SEQUENCES,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });
    narrative.init('archive-test');

    const interactor = new ArchiveInteractionController(
      narrative.getArchiveManager(),
      physics,
    );

    // 1. Archive 02 is DIAGNOSTIC-only at (-17.1, 1.15, 25.5). Facing north/west toward it:
    const nearbyDiagPose = { position: { x: -15.4, y: 1.5, z: 25.5 }, yaw: Math.PI * 0.5, pitch: -0.1 };
    expect(interactor.update(nearbyDiagPose, 'RENDERED').visible).toBe(false);
    const diagPrompt = interactor.update(nearbyDiagPose, 'DIAGNOSTIC');
    expect(diagPrompt.visible).toBe(true);
    expect(diagPrompt.archiveId).toBe('archive-02-mirrored-corridor');
    expect(diagPrompt.alreadyDiscovered).toBe(false);

    // Interact -> opens archive & triggers Mira Sen + EVE archive commentary.
    const opened = interactor.tryInteract(nearbyDiagPose, 'DIAGNOSTIC');
    expect(opened?.id).toBe('archive-02-mirrored-corridor');
    expect(narrative.getArchiveManager().getDiscoveredCount()).toBe(1);
    expect(narrative.getDialogueManager().getActiveLine()?.line.speakerId).toBe('DR_MIRA_SEN');

    // Wait out active dialogue then replay same archive -> discovered count stays 1, no duplicate audio spam.
    for (let i = 0; i < 300; i += 1) {
      narrative.update(0.05);
    }
    const replayPrompt = interactor.update(nearbyDiagPose, 'DIAGNOSTIC');
    expect(replayPrompt.alreadyDiscovered).toBe(true);
    interactor.tryInteract(nearbyDiagPose, 'DIAGNOSTIC');
    expect(narrative.getArchiveManager().getDiscoveredCount()).toBe(1);
    expect(narrative.getDialogueManager().getActiveLine()).toBeNull();

    // Looking away from archive (-Z when console is +Z at 39.6) fails view-cone check cleanly.
    const lookingAway = { position: { x: -4.2, y: 1.5, z: 37.8 }, yaw: 0, pitch: 0 };
    expect(interactor.update(lookingAway, 'RENDERED').visible).toBe(false);

    // Line-of-sight obstruction by a solid wall collider blocks interaction even within interactRadiusMeters.
    physics.addStaticLayout({
      spawnPoint: { x: 0, y: 1, z: 0 },
      spawnYawRad: 0,
      boxes: [
        {
          id: 'test-archive-occluder',
          center: { x: -16.1, y: 1.5, z: 25.5 },
          size: { x: 0.4, y: 3.0, z: 3.0 },
          material: 'wall',
        },
      ],
      realityBoxes: [],
      anchorMarkers: [],
    });
    expect(interactor.update(nearbyDiagPose, 'DIAGNOSTIC').visible).toBe(false);

    narrative.dispose();
  });

  it('drives Subtitle, Archive, and Ending Presentation controllers cleanly during COMPLETED state', () => {
    const eventBus = new TypedEventBus<EngineEventMap>();
    const narrative = new NarrativeManager({
      eventBus,
      lines: ALL_DIALOGUE_LINES,
      sequences: ALL_NARRATIVE_SEQUENCES,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });
    narrative.init('ui-test');

    const subtitleContainer = createFakeEl(['hidden']);
    const subtitleChannel = createFakeEl();
    const subtitleSpeaker = createFakeEl();
    const subtitleText = createFakeEl();
    const subtitles = new SubtitleController(eventBus, {
      container: subtitleContainer,
      channelBadge: subtitleChannel,
      speakerLabel: subtitleSpeaker,
      textBody: subtitleText,
    });

    const hudArchiveCard = createFakeEl(['hidden']);
    const archivePresentation = new ArchivePresentationController(
      eventBus,
      narrative.getArchiveManager(),
      {
        hudArchiveCard,
        hudArchiveCode: createFakeEl(),
        hudArchiveTitle: createFakeEl(),
        hudArchiveSpeaker: createFakeEl(),
        hudArchiveBody: createFakeEl(),
        hudArchiveCount: createFakeEl(),
        pauseArchiveSection: createFakeEl(['hidden']),
        pauseArchiveSummary: createFakeEl(),
        pauseArchiveList: createFakeEl(),
        pauseArchiveReader: createFakeEl(),
      },
    );

    const nextBtn = createFakeEl();
    const skipBtn = createFakeEl();
    const replayBtn = createFakeEl(['hidden']);
    const storyStage = createFakeEl();
    const creditsStage = createFakeEl(['hidden']);
    const ending = new EndingPresentationController(
      eventBus,
      CANONICAL_ENDING_BEATS,
      {
        eyebrow: createFakeEl(),
        title: createFakeEl(),
        body: createFakeEl(),
        beatProgress: createFakeEl(),
        storyStage,
        creditsStage,
        creditsContent: createFakeEl(),
        nextButton: nextBtn,
        skipButton: skipBtn,
        replayButton: replayBtn,
      },
    );

    // Emit campaign completion + start ending clock independently (simulating COMPLETED render ticks).
    eventBus.emit('campaign:completed', {
      sessionId: 'ui-test',
      completedChapters: ['prologue', 'chapter-01', 'chapter-02', 'chapter-03', 'chapter-04'],
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
    });
    ending.start();

    expect(ending.getPhase()).toBe('BEATS');
    expect(ending.getCurrentBeatIndex()).toBe(0);
    expect(subtitleContainer.classList.contains('hidden')).toBe(false);
    expect(subtitleText.textContent.length).toBeGreaterThan(0);

    // Hidden tab pauses ending beat progression.
    for (let i = 0; i < 200; i += 1) {
      ending.update(0.05, true);
    }
    expect(ending.getCurrentBeatIndex()).toBe(0);

    // Clamped active render steps advance automatically across beats -> credits.
    for (let i = 0; i < 500; i += 1) {
      ending.update(0.05, false);
      narrative.update(0.05);
      subtitles.update(0.05);
    }
    expect(ending.getPhase()).toBe('CREDITS');
    expect(creditsStage.classList.contains('hidden')).toBe(false);

    // Replay returns cleanly to Beat 0, Skip goes straight back to Credits.
    replayBtn.click();
    expect(ending.getPhase()).toBe('BEATS');
    expect(ending.getCurrentBeatIndex()).toBe(0);
    skipBtn.click();
    expect(ending.getPhase()).toBe('CREDITS');

    // Clean disposal resets listeners & hides elements.
    ending.dispose();
    archivePresentation.dispose();
    subtitles.dispose();
    narrative.dispose();
  });
});
