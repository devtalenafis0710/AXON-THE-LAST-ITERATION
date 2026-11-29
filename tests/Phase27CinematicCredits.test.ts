import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import type {
  AudioBackendBiquadFilterLike,
  AudioBackendBufferLike,
  AudioBackendBufferSourceLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
} from '../src/audio/AudioTypes';
import { MusicManager } from '../src/audio/music/MusicManager';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { NarrativeManager } from '../src/narrative/NarrativeManager';
import {
  CINEMATIC_CREDITS_CONFIG,
  computeNominalCreditsDurationSeconds,
} from '../src/narrative/presentation/CinematicCreditsConfig';
import {
  CinematicCreditsController,
  type CinematicCreditsDom,
} from '../src/narrative/presentation/CinematicCreditsController';
import { EndingPresentationController } from '../src/narrative/presentation/EndingPresentationController';
import {
  ALL_DIALOGUE_LINES,
  ALL_NARRATIVE_SEQUENCES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
} from '../src/narrative/scripts/NarrativeConfig';
import {
  assignDesktopBinding,
  DEFAULT_DESKTOP_KEYBINDINGS,
} from '../src/player/input/KeybindingConfig';

interface StubElement {
  tagName: string;
  textContent: string;
  className: string;
  disabled: boolean;
  dataset: Record<string, string>;
  style: Record<string, string>;
  children: StubElement[];
  focused: boolean;
  classList: {
    add: (...cls: string[]) => void;
    remove: (...cls: string[]) => void;
    toggle: (cls: string, force?: boolean) => boolean;
    contains: (cls: string) => boolean;
  };
  appendChild: (child: StubElement) => StubElement;
  replaceChildren: (...nodes: StubElement[]) => void;
  setAttribute: (k: string, v: string) => void;
  addEventListener: (ev: string, fn: (e: unknown) => void) => void;
  removeEventListener: (ev: string, fn: (e: unknown) => void) => void;
  getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
  focus: () => void;
  click: () => void;
  dispatch: (ev: string, payload?: Record<string, unknown>) => void;
}

function makeStubEl(
  initialClasses: string[] = [],
  rect = { left: 0, top: 0, width: 1280, height: 720 },
  tagName = 'div',
): StubElement {
  const cls = new Set(initialClasses);
  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const el: StubElement = {
    tagName: tagName.toUpperCase(),
    textContent: '',
    className: initialClasses.join(' '),
    disabled: false,
    dataset: {},
    style: {},
    children: [],
    focused: false,
    classList: {
      add: (...c: string[]) => c.forEach((k) => cls.add(k)),
      remove: (...c: string[]) => c.forEach((k) => cls.delete(k)),
      toggle: (c: string, force?: boolean) => {
        if (force === undefined) {
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
        if (force) cls.add(c);
        else cls.delete(c);
        return force;
      },
      contains: (c: string) => cls.has(c),
    },
    appendChild: (child: StubElement) => {
      el.children.push(child);
      return child;
    },
    replaceChildren: (...nodes: StubElement[]) => {
      el.children = [...nodes];
    },
    setAttribute: () => {},
    addEventListener: (ev: string, fn: (e: unknown) => void) => {
      let set = listeners.get(ev);
      if (!set) {
        set = new Set();
        listeners.set(ev, set);
      }
      set.add(fn);
    },
    removeEventListener: (ev: string, fn: (e: unknown) => void) => {
      listeners.get(ev)?.delete(fn);
    },
    getBoundingClientRect: () => ({ ...rect }),
    focus: () => {
      el.focused = true;
    },
    click: () => {
      el.dispatch('click', {});
    },
    dispatch: (ev: string, payload: Record<string, unknown> = {}) => {
      const event = {
        preventDefault: () => {},
        stopPropagation: () => {},
        target: el,
        ...payload,
      };
      for (const fn of listeners.get(ev) ?? []) {
        fn(event);
      }
    },
  };
  return el;
}

function createCinematicDom(viewport = { width: 1280, height: 720 }): {
  readonly dom: CinematicCreditsDom;
  readonly raw: Record<keyof CinematicCreditsDom, StubElement>;
} {
  const raw = {
    overlay: makeStubEl(['hidden'], { left: 0, top: 0, ...viewport }),
    curtain: makeStubEl(),
    titleStage: makeStubEl(['hidden']),
    titleMain: makeStubEl(),
    titleSub: makeStubEl(),
    titleTagline: makeStubEl(),
    scrollViewport: makeStubEl(['hidden'], { left: 0, top: 0, ...viewport }),
    scrollTrack: makeStubEl([], { left: 0, top: 0, width: 680, height: 1850 }),
    paginatedStage: makeStubEl(['hidden']),
    paginatedHeading: makeStubEl(),
    paginatedItems: makeStubEl(),
    paginatedProgress: makeStubEl(),
    devStage: makeStubEl(['hidden']),
    devHeading: makeStubEl(),
    devNamePrimary: makeStubEl(['cinematic-dev-name']),
    devNameSecondary: makeStubEl(['cinematic-dev-name']),
    closingStage: makeStubEl(['hidden']),
    closingHeading: makeStubEl(),
    closingSubheading: makeStubEl(),
    returnMenuBtn: makeStubEl([], { left: 0, top: 0, width: 220, height: 48 }, 'button'),
    controlsBar: makeStubEl(['hidden']),
    pauseBtn: makeStubEl([], { left: 0, top: 0, width: 100, height: 44 }, 'button'),
    skipBtn: makeStubEl([], { left: 0, top: 0, width: 120, height: 44 }, 'button'),
    prevPageBtn: makeStubEl(['hidden'], { left: 0, top: 0, width: 90, height: 44 }, 'button'),
    nextPageBtn: makeStubEl(['hidden'], { left: 0, top: 0, width: 90, height: 44 }, 'button'),
    pausedBadge: makeStubEl(['hidden']),
    keyHint: makeStubEl(),
  };
  return {
    dom: raw as unknown as CinematicCreditsDom,
    raw,
  };
}

function createMockAudioContext() {
  const createdSources: Array<{
    buffer: AudioBackendBufferLike | null;
    loop: boolean;
    loopStart?: number | undefined;
    loopEnd?: number | undefined;
    stopped: boolean;
    playbackRate: { value: number };
    onended: (() => void) | null;
    connect: () => void;
    disconnect: () => void;
    start: (when?: number, offset?: number) => void;
    stop: (when?: number) => void;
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
  } = {
    sampleRate: 44100,
    currentTime: 0,
    state: 'running',
    destination: { connect: () => {}, disconnect: () => {} },
    createdSources,
    resume: async () => {},
    suspend: async () => {},
    close: async () => {},
    createGain(): AudioBackendGainNodeLike {
      return { gain: makeParam(1), connect: () => {}, disconnect: () => {} };
    },
    createBiquadFilter(): AudioBackendBiquadFilterLike {
      return {
        type: 'lowpass',
        frequency: makeParam(20000),
        Q: makeParam(0.707),
        connect: () => {},
        disconnect: () => {},
      };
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
      const ch = Array.from({ length: channels }, () => new Float32Array(length));
      return { sampleRate, length, numberOfChannels: channels, getChannelData: (c) => ch[c]! };
    },
    createBufferSource(): AudioBackendBufferSourceLike {
      const s = {
        buffer: null as AudioBackendBufferLike | null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        stopped: false,
        playbackRate: makeParam(1),
        onended: null as (() => void) | null,
        connect: () => {},
        disconnect: () => {},
        start() {},
        stop() {
          this.stopped = true;
        },
      };
      createdSources.push(s);
      return s;
    },
    listener: {},
  };

  return ctx;
}

describe('Phase 27 — Cinematic End Credits Presentation & Audio Lifecycle', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      innerWidth: 1280,
      innerHeight: 720,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    vi.stubGlobal('document', {
      createElement: (tag: string) => makeStubEl([], { left: 0, top: 0, width: 680, height: 120 }, tag),
      activeElement: null,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('triggers after canonical ending dialogue & beats finish, enforces exact-once per campaign, and allows Main Menu replay', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const narrative = new NarrativeManager({
      eventBus: bus,
      lines: ALL_DIALOGUE_LINES,
      sequences: ALL_NARRATIVE_SEQUENCES,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });
    narrative.init('phase27-ending');

    const { dom } = createCinematicDom();
    const creditsStartedSpy = vi.fn();
    bus.on('credits:started', creditsStartedSpy);

    const credits = new CinematicCreditsController(bus, dom);
    const ending = new EndingPresentationController(
      bus,
      CANONICAL_ENDING_BEATS,
      {
        eyebrow: makeStubEl() as unknown as HTMLElement,
        title: makeStubEl() as unknown as HTMLElement,
        body: makeStubEl() as unknown as HTMLElement,
        beatProgress: makeStubEl() as unknown as HTMLElement,
        storyStage: makeStubEl() as unknown as HTMLElement,
        creditsStage: makeStubEl(['hidden']) as unknown as HTMLElement,
        creditsContent: makeStubEl() as unknown as HTMLElement,
        nextButton: makeStubEl() as unknown as HTMLButtonElement,
        skipButton: makeStubEl() as unknown as HTMLButtonElement,
        replayButton: makeStubEl(['hidden']) as unknown as HTMLButtonElement,
      },
      undefined,
      undefined,
      {
        canAutoAdvanceToCredits: () => !narrative.getDialogueManager().isPlaying(),
        onCreditsRequested: () => {
          credits.start({ source: 'CAMPAIGN_COMPLETION' });
        },
      },
    );

    bus.emit('campaign:completed', {
      sessionId: 'phase27-ending',
      completedChapters: ['prologue', 'chapter-01', 'chapter-02', 'chapter-03', 'chapter-04'],
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
    });
    ending.start();

    // Even before all beats finish, canonical ending dialogue is active and credits have NOT started
    expect(narrative.getDialogueManager().isPlaying()).toBe(true);
    expect(credits.isActive).toBe(false);

    // Advance beats & narrative until dialogue + Beat 4 finish cleanly
    for (let i = 0; i < 600; i += 1) {
      narrative.update(0.05);
      ending.update(0.05, false);
    }

    expect(narrative.getDialogueManager().isPlaying()).toBe(false);
    expect(ending.getPhase()).toBe('CREDITS');
    expect(credits.isActive).toBe(true);
    expect(creditsStartedSpy).toHaveBeenCalledTimes(1);

    // Duplicate campaign-completion trigger in the same campaign is rejected strictly
    expect(credits.start({ source: 'CAMPAIGN_COMPLETION' })).toBe(false);
    expect(creditsStartedSpy).toHaveBeenCalledTimes(1);

    // Stopping & resetting campaign trigger permits a fresh campaign completion run; MAIN_MENU allows anytime replay
    credits.stop(true);
    expect(credits.start({ source: 'MAIN_MENU' })).toBe(true);
    expect(creditsStartedSpy).toHaveBeenCalledTimes(2);
    expect(credits.start({ source: 'CAMPAIGN_COMPLETION' })).toBe(false);

    credits.resetCampaignTrigger();
    credits.stop(true);
    expect(credits.start({ source: 'CAMPAIGN_COMPLETION' })).toBe(true);
    expect(creditsStartedSpy).toHaveBeenCalledTimes(3);

    ending.dispose();
    credits.dispose();
    narrative.dispose();
  });

  it('plays the exact 60-90s Hollywood sequence, all required sections, and equal-prominence Final Developer Reveal + Closing card', () => {
    const nominalDuration = computeNominalCreditsDurationSeconds(CINEMATIC_CREDITS_CONFIG);
    expect(nominalDuration).toBeGreaterThanOrEqual(60);
    expect(nominalDuration).toBeLessThanOrEqual(90);

    const bus = new TypedEventBus<EngineEventMap>();
    const { dom, raw } = createCinematicDom();
    const completedSpy = vi.fn();
    const credits = new CinematicCreditsController(bus, dom, {
      onCreditsCompleted: completedSpy,
    });

    // Validate exact requested content & equal developer prominence classes
    expect(raw.titleMain.textContent).toBe('AXON');
    expect(raw.titleSub.textContent).toBe('THE LAST ITERATION');
    expect(raw.titleTagline.textContent).toBe('Every escape has happened before.');
    expect(raw.devHeading.textContent).toBe('DEVELOPED BY');
    expect(raw.devNamePrimary.textContent).toBe('Nafis Devtale');
    expect(raw.devNameSecondary.textContent).toBe('Keshiraj Dhamanse');
    expect(raw.devNamePrimary.className).toBe(raw.devNameSecondary.className);
    expect(raw.closingHeading.textContent).toBe('THANK YOU FOR PLAYING');
    expect(raw.closingSubheading.textContent).toBe('Reality remembers what you change.');

    // Verify all 7 requested sections rendered in scrollTrack without invented roles
    const renderedHeadings = raw.scrollTrack.children.map((sec) => sec.children[0]?.textContent);
    expect(renderedHeadings).toEqual([
      'A GAME BY',
      'GAME DESIGN & DEVELOPMENT',
      'THE WORLD OF AXON',
      'NARRATIVE & SOUND',
      'TECHNOLOGY',
      'DEVELOPMENT TOOLS & AI ASSISTANCE',
      'THIRD-PARTY & ASSET ATTRIBUTIONS',
    ]);
    const aiItems = raw.scrollTrack.children[5]!.children[1]!.children.map((li) => li.textContent);
    expect(aiItems).toEqual(['Google Antigravity', 'ChatGPT', 'Kokoro-82M']);

    credits.start({ source: 'CAMPAIGN_COMPLETION' });
    expect(credits.getPhase()).toBe('FADE_TO_BLACK');
    expect(raw.overlay.classList.contains('hidden')).toBe(false);

    // Step through FADE_TO_BLACK -> TITLE_CARD
    for (let i = 0; i < 40; i += 1) credits.update(0.05, false);
    expect(credits.getPhase()).toBe('TITLE_CARD');
    expect(raw.titleStage.classList.contains('hidden')).toBe(false);

    // Advance past TITLE_CARD -> SCROLLING
    for (let i = 0; i < 140; i += 1) credits.update(0.05, false);
    expect(credits.getPhase()).toBe('SCROLLING');
    const yStart = credits.getScrollYOffsetPx();
    credits.update(0.05, false);
    credits.update(0.05, false);
    expect(credits.getScrollYOffsetPx()).toBeLessThan(yStart);

    // Advance through remainder of 52s scroll + 1.5s pre-reveal black -> DEV_REVEAL
    for (let i = 0; i < 1080; i += 1) credits.update(0.05, false);
    expect(credits.getPhase()).toBe('DEV_REVEAL');
    expect(raw.devStage.classList.contains('hidden')).toBe(false);

    // Verify Developer Reveal holds (~6s steady hold + 1.8s in + 1.4s out) cleanly before Closing
    for (let i = 0; i < 120; i += 1) credits.update(0.05, false);
    expect(credits.getPhase()).toBe('DEV_REVEAL');

    for (let i = 0; i < 90; i += 1) credits.update(0.05, false);
    expect(credits.getPhase()).toBe('CLOSING');
    expect(raw.closingStage.classList.contains('hidden')).toBe(false);
    expect(raw.returnMenuBtn.focused).toBe(true);
    expect(completedSpy).toHaveBeenCalledTimes(1);
    expect(completedSpy).toHaveBeenCalledWith({
      source: 'CAMPAIGN_COMPLETION',
      skipped: false,
    });

    credits.dispose();
  });

  it('supports Pause/Resume, Skip, configured keybindings, Reduced Motion pagination, Return to Menu, and mobile viewports', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const { dom, raw } = createCinematicDom({ width: 390, height: 844 }); // Mobile portrait
    const returnSpy = vi.fn();
    const completedSpy = vi.fn();
    const pauseChangedSpy = vi.fn();

    const credits = new CinematicCreditsController(bus, dom, {
      onPauseStateChanged: pauseChangedSpy,
      onCreditsCompleted: completedSpy,
      onReturnToMainMenu: returnSpy,
    });

    // Apply customized PAUSE binding (KeyP) in Desktop mode first
    const customKb = assignDesktopBinding(DEFAULT_DESKTOP_KEYBINDINGS, 'PAUSE', 0, 'KeyP', 'REJECT_CONFLICT').map;
    credits.setKeybindings(customKb);
    credits.setInputMode('DESKTOP');
    expect(raw.pauseBtn.textContent).toBe('PAUSE [P]');

    // Enable Reduced Motion before starting -> static paginated flow
    credits.setReducedMotion(true);
    credits.start({ source: 'MAIN_MENU' });

    for (let i = 0; i < 200; i += 1) credits.update(0.05, false);
    expect(credits.getPhase()).toBe('PAGINATED');
    expect(raw.paginatedStage.classList.contains('hidden')).toBe(false);
    expect(raw.prevPageBtn.classList.contains('hidden')).toBe(false);
    expect(raw.nextPageBtn.classList.contains('hidden')).toBe(false);
    expect(credits.getPaginatedIndex()).toBe(0);

    // Keyboard next/prev & button click
    raw.nextPageBtn.click();
    expect(credits.getPaginatedIndex()).toBe(1);
    credits.handleKeyDown({ code: 'ArrowRight', preventDefault: () => {} } as KeyboardEvent);
    expect(credits.getPaginatedIndex()).toBe(2);
    credits.handleKeyDown({ code: 'ArrowLeft', preventDefault: () => {} } as KeyboardEvent);
    expect(credits.getPaginatedIndex()).toBe(1);

    // Pause via configured custom KeyP stops elapsed timer; hidden tab also pauses progression
    credits.handleKeyDown({ code: 'KeyP', preventDefault: () => {} } as KeyboardEvent);
    expect(credits.isPaused).toBe(true);
    expect(raw.pauseBtn.textContent).toBe('RESUME [P]');
    expect(raw.pausedBadge.classList.contains('hidden')).toBe(false);
    const frozenElapsed = credits.getTotalElapsedSeconds();
    for (let i = 0; i < 30; i += 1) credits.update(0.05, false);
    expect(credits.getTotalElapsedSeconds()).toBeCloseTo(frozenElapsed, 4);

    // Touch mode strips desktop key labels while keeping buttons usable
    credits.setInputMode('TOUCH');
    expect(raw.pauseBtn.textContent).toBe('RESUME');

    // Resume via Pause button, then test Scroll toggle back -> Skip -> Return to Main Menu
    raw.pauseBtn.click();
    expect(credits.isPaused).toBe(false);
    expect(pauseChangedSpy).toHaveBeenCalledWith(true);
    expect(pauseChangedSpy).toHaveBeenCalledWith(false);

    credits.setReducedMotion(false);
    expect(credits.getPhase()).toBe('SCROLLING');
    credits.update(0.05, true); // hidden document does not advance scroll
    const yBeforeHidden = credits.getScrollYOffsetPx();
    credits.update(0.05, true);
    expect(credits.getScrollYOffsetPx()).toBe(yBeforeHidden);

    raw.skipBtn.click();
    expect(credits.getPhase()).toBe('CLOSING');
    expect(completedSpy).toHaveBeenCalledTimes(1);
    expect(completedSpy).toHaveBeenCalledWith({ source: 'MAIN_MENU', skipped: true });

    raw.returnMenuBtn.click();
    expect(credits.isActive).toBe(false);
    expect(raw.overlay.classList.contains('hidden')).toBe(true);
    expect(returnSpy).toHaveBeenCalledWith('MAIN_MENU');

    credits.dispose();
  });

  it('integrates original ending/credits music crossfades, pause/resume, fade-out on completion, and clean teardown without altering user volume', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const ctx = createMockAudioContext();
    const audio = new AudioManager({
      eventBus: bus,
      backendFactory: { createContext: () => ctx },
    });
    await audio.initialize();
    audio.setVolume('MUSIC', 0.68);
    const savedMusicVolume = audio.getSettings().music;

    const music = new MusicManager({
      eventBus: bus,
      audioManager: audio,
      fetchFn: async () => new ArrayBuffer(32),
      decodeFn: async (audioCtx) => audioCtx.createBuffer(2, 44100 * 4, 44100),
    });

    const { dom } = createCinematicDom();
    const credits = new CinematicCreditsController(bus, dom, {
      onPauseStateChanged: (paused) => music.setPaused(paused),
      onCreditsCompleted: () => music.fadeOutEndingMusic(2.6),
      onReturnToMainMenu: () => music.resetFull(),
    });

    // Ending -> Credits sound lifecycle
    bus.emit('game:completed', {
      bossId: 'axon',
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
      iterationComplete: true,
    });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getCurrentState()).toBe('ENDING');
    expect(music.getActiveCueId()).toBe('end_every_escape');

    bus.emit('narrative:endingCompleted', { skipped: false });
    credits.start({ source: 'CAMPAIGN_COMPLETION' });
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getCurrentState()).toBe('CREDITS');
    expect(music.getActiveSourceCount()).toBeGreaterThan(0);

    // Pausing credits cleanly pauses active WebAudio sources; resuming restarts cleanly
    credits.pause();
    expect(music.getActiveSourceCount()).toBe(0);
    credits.resume();
    expect(music.getActiveSourceCount()).toBeGreaterThan(0);

    // Skipping/Completing fades out ending music cleanly & tears down outgoing sources once ramp finishes
    credits.skip();
    expect(music.getActiveCueId()).toBeNull();
    ctx.currentTime += 3.0;
    music.update(0.05);
    expect(music.getActiveSourceCount()).toBe(0);
    credits.requestReturnToMainMenu();
    await new Promise((r) => setTimeout(r, 15));
    expect(music.getCurrentState()).toBe('EXPLORATION');
    expect(audio.getSettings().music).toBeCloseTo(savedMusicVolume, 4);

    credits.dispose();
    music.dispose();
    audio.dispose();
  });
});
