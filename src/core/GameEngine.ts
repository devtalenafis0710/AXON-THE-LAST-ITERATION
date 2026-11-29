import { AbilityController } from '../abilities/AbilityController';
import { PhaseDashAbility } from '../abilities/PhaseDashAbility';
import { AnchorActionExecutor } from '../anchors/AnchorActionExecutor';
import { computeViewForward, AnchorInteractionSystem } from '../anchors/AnchorInteractionSystem';
import { GeometryAnchorManager } from '../anchors/GeometryAnchorManager';
import type { BossId } from '../bosses/BossTypes';
import { BossManager } from '../bosses/BossManager';
import { AXON_ANCHOR_DEFINITIONS } from '../bosses/axon/AxonConfig';
import { MASON_ANCHOR_DEFINITIONS } from '../bosses/mason/MasonConfig';
import { PARADOX_ANCHOR_DEFINITIONS } from '../bosses/paradox/ParadoxConfig';
import { SENTINEL_ANCHOR_DEFINITIONS } from '../bosses/sentinel/SentinelConfig';
import {
  COMBAT_CALIBRATION_ANCHORS,
  COMBAT_CALIBRATION_TARGET_DEFS,
} from '../combat/CombatConfig';
import { CAMPAIGN_ANCHOR_DEFINITIONS } from '../campaign/CampaignAnchorDefinitions';
import {
  CAMPAIGN_INITIAL_SPAWN,
  CAMPAIGN_INITIAL_YAW_RAD,
} from '../campaign/CampaignConfig';
import { CAMPAIGN_ENCOUNTER_DEFINITIONS } from '../campaign/CampaignEncounterDefinitions';
import { CampaignManager } from '../campaign/CampaignManager';
import { CAMPAIGN_PUZZLE_DEFINITIONS } from '../campaign/CampaignPuzzleDefinitions';
import { CombatSystem } from '../combat/CombatSystem';
import { EnergyPulseAbility } from '../combat/EnergyPulseAbility';
import { TrainingTarget } from '../combat/TrainingTarget';
import {
  ENCOUNTER_ANCHOR_DEFINITIONS,
  PHASE_08_ENCOUNTERS,
} from '../encounters/EncounterDefinitions';
import { EncounterManager } from '../encounters/EncounterManager';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { EnemyManager } from '../enemies/EnemyManager';
import { EnemyProjectileManager } from '../enemies/EnemyProjectileManager';
import { EnemyVisualFactory } from '../enemies/EnemyVisualFactory';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { InputManager } from '../player/InputManager';
import { PlayerController } from '../player/PlayerController';
import { AudioEventRouter } from '../audio/AudioEventRouter';
import { AudioManager } from '../audio/AudioManager';
import { AudioSettingsUIController } from '../audio/AudioSettingsUIController';
import { MusicManager } from '../audio/music/MusicManager';
import { WebAudioVoiceAdapter } from '../audio/WebAudioVoiceAdapter';
import { ArchiveBeaconRenderer } from '../narrative/archives/ArchiveBeaconRenderer';
import { ArchiveInteractionController } from '../narrative/archives/ArchiveInteractionController';
import { ArchivePresentationController } from '../narrative/presentation/ArchivePresentationController';
import { EndingPresentationController } from '../narrative/presentation/EndingPresentationController';
import { SubtitleController } from '../narrative/presentation/SubtitleController';
import { NarrativeManager } from '../narrative/NarrativeManager';
import {
  ALL_DIALOGUE_LINES,
  ALL_NARRATIVE_SEQUENCES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
} from '../narrative/scripts/NarrativeConfig';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../puzzles/CalibrationSequence01';
import { PuzzleManager } from '../puzzles/PuzzleManager';
import { RealityManager } from '../reality/RealityManager';
import type { RealityMode } from '../reality/RealityTypes';
import { CombatEffectsManager } from '../render/CombatEffectsManager';
import { RendererDeviceViewmodel } from '../render/RendererDeviceViewmodel';
import { RenderSystem } from '../render/RenderSystem';
import { SceneManager } from '../render/SceneManager';
import { type GreyboxLabLayout } from '../world/GreyboxLabLayout';
import { createWorldLayout } from '../world/WorldLayout';
import { WorldRegionRegistry } from '../world/WorldRegionRegistry';
import type { WorldRegionId } from '../world/WorldTypes';
import { GameLoop } from './GameLoop';
import { GameStateMachine } from './GameStateMachine';
import { TimeManager } from './TimeManager';
import { TypedEventBus, type EngineEventMap, type GameState } from './TypedEventBus';

export interface EngineUIDom {
  readonly canvas: HTMLCanvasElement;
  readonly hud: HTMLElement;
  readonly hudStatus: HTMLElement;
  readonly hudReality: HTMLElement;
  readonly hudHealthValue: HTMLElement;
  readonly hudHealthBar: HTMLElement;
  readonly hudPuzzle: HTMLElement;
  readonly hudCombat: HTMLElement;
  readonly hudEncounter: HTMLElement;
  readonly hudCores: HTMLElement;
  readonly hudCampaignChapter: HTMLElement;
  readonly hudCampaignObjective: HTMLElement;
  readonly hudCampaignDetail: HTMLElement;
  readonly hudCampaignOptional: HTMLElement;
  readonly hudArchiveCount: HTMLElement;
  readonly hudCampaignCheckpoint: HTMLElement;
  readonly hudArchiveCard: HTMLElement;
  readonly hudArchiveCode: HTMLElement;
  readonly hudArchiveTitle: HTMLElement;
  readonly hudArchiveSpeaker: HTMLElement;
  readonly hudArchiveBody: HTMLElement;
  readonly hudChapterBanner: HTMLElement;
  readonly hudChapterBannerEyebrow: HTMLElement;
  readonly hudChapterBannerTitle: HTMLElement;
  readonly hudChapterBannerSub: HTMLElement;
  readonly hudTutorial: HTMLElement;
  readonly hudTutorialTitle: HTMLElement;
  readonly hudTutorialPrompt: HTMLElement;
  readonly hudBoss: HTMLElement;
  readonly hudBossName: HTMLElement;
  readonly hudBossTitle: HTMLElement;
  readonly hudBossPhase: HTMLElement;
  readonly hudBossBar: HTMLElement;
  readonly hudBossHp: HTMLElement;
  readonly hudBossStatus: HTMLElement;
  readonly hudBossObjective: HTMLElement;
  readonly hudWarning: HTMLElement;
  readonly hudTarget: HTMLElement;
  readonly hudTargetName: HTMLElement;
  readonly hudTargetHealth: HTMLElement;
  readonly hudTargetBar: HTMLElement;
  readonly hudTargetTag: HTMLElement;
  readonly hudPrompt: HTMLElement;
  readonly hudReticle: HTMLElement;
  readonly realityFx: HTMLElement;
  readonly dashFx: HTMLElement;
  readonly damageFx: HTMLElement;
  readonly hudDashState: HTMLElement;
  readonly hudDashBar: HTMLElement;
  readonly hudWeaponState: HTMLElement;
  readonly hudWeaponBar: HTMLElement;
  readonly overlay: HTMLElement;
  readonly overlayTitle: HTMLElement;
  readonly overlaySubtitle: HTMLElement;
  readonly startButton: HTMLButtonElement;
  readonly defeatOverlay: HTMLElement;
  readonly restartButton: HTMLButtonElement;
  readonly completeOverlay: HTMLElement;
  readonly completeRestartButton: HTMLButtonElement;
  readonly completeMenuButton: HTMLButtonElement;
  readonly sensitivitySlider: HTMLInputElement;
  readonly sensitivityValue: HTMLElement;
  readonly subtitleEnabledToggle: HTMLInputElement;
  readonly subtitleSizeButton: HTMLButtonElement;
  readonly audioMasterSlider: HTMLInputElement;
  readonly audioMasterValue: HTMLElement;
  readonly audioSfxSlider: HTMLInputElement;
  readonly audioSfxValue: HTMLElement;
  readonly audioAmbienceSlider: HTMLInputElement;
  readonly audioAmbienceValue: HTMLElement;
  readonly audioDialogueSlider: HTMLInputElement;
  readonly audioDialogueValue: HTMLElement;
  readonly audioMusicSlider: HTMLInputElement;
  readonly audioMusicValue: HTMLElement;
  readonly audioUiSlider: HTMLInputElement;
  readonly audioUiValue: HTMLElement;
  readonly audioMuteToggle: HTMLInputElement;
  readonly audioResetButton: HTMLButtonElement;
  readonly pauseArchiveSection: HTMLElement;
  readonly pauseArchiveSummary: HTMLElement;
  readonly pauseArchiveList: HTMLElement;
  readonly pauseArchiveReader: HTMLElement;
  readonly archivePlayButton: HTMLButtonElement;
  readonly archiveStopButton: HTMLButtonElement;
  readonly endingStoryStage: HTMLElement;
  readonly endingEyebrow: HTMLElement;
  readonly endingTitle: HTMLElement;
  readonly endingBody: HTMLElement;
  readonly endingProgress: HTMLElement;
  readonly endingCreditsStage: HTMLElement;
  readonly endingCreditsContent: HTMLElement;
  readonly endingNextButton: HTMLButtonElement;
  readonly endingSkipButton: HTMLButtonElement;
  readonly endingReplayButton: HTMLButtonElement;
  readonly subtitlePanel: HTMLElement;
  readonly subtitleChannel: HTMLElement;
  readonly subtitleSpeaker: HTMLElement;
  readonly subtitleText: HTMLElement;
  readonly overlayError: HTMLElement;
}

/**
 * Top-level orchestrator binding Core Loop, State Machine, Input,
 * Dual Reality Manager, Geometry Anchors, Puzzle Manager, Abilities (Phase Dash & Energy Pulse),
 * Combat System, RENDERER Viewmodel, Rapier PhysicsWorld, NK-07 PlayerController, and HUD.
 */
export class GameEngine {
  readonly eventBus = new TypedEventBus<EngineEventMap>();
  readonly stateMachine: GameStateMachine;
  readonly timeManager = new TimeManager({ fixedDt: 1 / 60, maxFrameDelta: 0.05, maxSubStepsPerFrame: 4 });
  readonly loop: GameLoop;
  readonly physics = new PhysicsWorld();
  readonly realityManager: RealityManager;
  readonly abilityController = new AbilityController();
  readonly phaseDash: PhaseDashAbility;
  readonly energyPulse: EnergyPulseAbility;

  private readonly dom: EngineUIDom;
  private readonly renderSystem: RenderSystem;
  private readonly sceneManager: SceneManager;
  private readonly viewmodel: RendererDeviceViewmodel;
  private readonly combatEffects: CombatEffectsManager;
  private readonly enemyVisualFactory = new EnemyVisualFactory();
  private readonly enemyProjectiles = new EnemyProjectileManager();
  private readonly input: InputManager;

  private layout: GreyboxLabLayout | null = null;
  private playerController: PlayerController | null = null;
  private anchorManager: GeometryAnchorManager | null = null;
  private anchorInteraction: AnchorInteractionSystem | null = null;
  private puzzleManager: PuzzleManager | null = null;
  private combatSystem: CombatSystem | null = null;
  private enemyManager: EnemyManager | null = null;
  private encounterManager: EncounterManager | null = null;
  private bossManager: BossManager | null = null;
  private regionRegistry: WorldRegionRegistry | null = null;
  private campaignManager: CampaignManager | null = null;
  private narrativeManager: NarrativeManager | null = null;
  private archiveInteraction: ArchiveInteractionController | null = null;
  private archiveBeacons: ArchiveBeaconRenderer | null = null;
  private subtitleController: SubtitleController | null = null;
  private archivePresentation: ArchivePresentationController | null = null;
  private endingPresentation: EndingPresentationController | null = null;
  private audioManager: AudioManager | null = null;
  private audioEventRouter: AudioEventRouter | null = null;
  private audioSettingsUI: AudioSettingsUIController | null = null;
  private voiceAdapter: WebAudioVoiceAdapter | null = null;
  private musicManager: MusicManager | null = null;
  private readonly visitedRegions = new Set<WorldRegionId>();
  private defeatedDuringBossId: BossId | null = null;

  private readonly unsubscribers: Array<() => void> = [];
  private reticleScanAccum = 0;
  private statusTimerId: number | null = null;
  private disposed = false;

  constructor(dom: EngineUIDom) {
    this.dom = dom;
    this.stateMachine = new GameStateMachine('BOOT', this.eventBus);
    this.phaseDash = this.abilityController.register(new PhaseDashAbility({}, this.eventBus));
    this.energyPulse = this.abilityController.register(new EnergyPulseAbility());

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.sceneManager = new SceneManager(aspect);
    this.viewmodel = new RendererDeviceViewmodel(aspect);
    this.combatEffects = new CombatEffectsManager();
    this.sceneManager.scene.add(this.combatEffects.group);
    this.sceneManager.scene.add(this.enemyVisualFactory.group);
    this.sceneManager.scene.add(this.enemyProjectiles.group);

    this.renderSystem = new RenderSystem(dom.canvas, (width, height) => {
      this.sceneManager.setAspect(width, height);
      this.viewmodel.setAspect(width, height);
    });
    this.input = new InputManager(dom.canvas, this.eventBus, Number(dom.sensitivitySlider.value) || 1.0);

    this.realityManager = new RealityManager({
      eventBus: this.eventBus,
      canSwitch: () => this.stateMachine.isPlaying(),
      validateTransition: (targetMode) => {
        if (!this.physics.isInitialized) {
          return { allowed: false, reason: 'Physics world not ready' };
        }
        if (this.physics.wouldEmbedInReality(targetMode)) {
          return {
            allowed: false,
            reason: 'TRANSITION BLOCKED // OBSTRUCTION DETECTED',
          };
        }
        return { allowed: true };
      },
    });

    this.loop = new GameLoop(
      {
        onFixedUpdate: (dt) => this.handleFixedUpdate(dt),
        onRender: (_alpha, frameDelta) => this.handleRender(frameDelta),
        isPaused: () => !this.stateMachine.isPlaying(),
      },
      this.timeManager,
    );

    this.bindEvents();
  }

  /** Asynchronously initialize Rapier physics, facility, anchors, puzzles, combat, campaign, and enter READY. */
  async init(): Promise<void> {
    try {
      const worldBundle = createWorldLayout();
      const layout = worldBundle.layout;
      this.layout = layout;
      this.sceneManager.buildGreyboxLab(layout, worldBundle);
      this.regionRegistry = new WorldRegionRegistry(worldBundle.regions, this.eventBus);
      const startRegion = this.regionRegistry.updatePlayerPosition(CAMPAIGN_INITIAL_SPAWN);
      if (startRegion.activeRegionId) {
        this.visitedRegions.add(startRegion.activeRegionId);
      }

      await this.physics.init(CAMPAIGN_INITIAL_SPAWN);
      this.physics.addStaticLayout(layout);

      const executor = new AnchorActionExecutor(
        this.physics,
        this.sceneManager.getAnchorVisualDriver(),
      );
      this.anchorManager = new GeometryAnchorManager(
        executor,
        this.sceneManager.getAnchorVisualDriver(),
        this.eventBus,
      );
      this.anchorManager.registerAll([
        ...CALIBRATION_SEQUENCE_01_ANCHORS,
        ...COMBAT_CALIBRATION_ANCHORS,
        ...ENCOUNTER_ANCHOR_DEFINITIONS,
        ...SENTINEL_ANCHOR_DEFINITIONS,
        ...MASON_ANCHOR_DEFINITIONS,
        ...PARADOX_ANCHOR_DEFINITIONS,
        ...AXON_ANCHOR_DEFINITIONS,
        ...CAMPAIGN_ANCHOR_DEFINITIONS,
      ]);

      this.anchorInteraction = new AnchorInteractionSystem(
        this.anchorManager,
        this.physics,
        this.eventBus,
      );

      this.puzzleManager = new PuzzleManager(this.anchorManager, this.eventBus);
      this.puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);
      for (const puzzleDef of CAMPAIGN_PUZZLE_DEFINITIONS) {
        this.puzzleManager.register(puzzleDef);
      }

      this.combatSystem = new CombatSystem(this.physics, {
        eventBus: this.eventBus,
        energyPulse: this.energyPulse,
        isAnchorActivated: (anchorId) => this.anchorManager?.getState(anchorId) === 'ACTIVATED',
      });
      this.registerCombatCalibrationTargets();

      this.enemyManager = new EnemyManager({
        physics: this.physics,
        combatSystem: this.combatSystem,
        projectiles: this.enemyProjectiles,
        visualFactory: this.enemyVisualFactory,
        eventBus: this.eventBus,
      });

      this.encounterManager = new EncounterManager(
        this.enemyManager,
        this.enemyProjectiles,
        this.eventBus,
      );
      this.encounterManager.registerAll(PHASE_08_ENCOUNTERS);
      this.encounterManager.registerAll(CAMPAIGN_ENCOUNTER_DEFINITIONS);

      this.bossManager = new BossManager({
        physics: this.physics,
        combatSystem: this.combatSystem,
        anchorManager: this.anchorManager,
        anchorVisualDriver: this.sceneManager.getAnchorVisualDriver(),
        realityRegistry: this.sceneManager.getRealityRegistry(),
        eventBus: this.eventBus,
        canEnterArena: (bossId) => this.campaignManager?.canEnterBossArena(bossId) ?? true,
      });
      this.sceneManager.scene.add(this.bossManager.sentinelVisuals.group);
      this.sceneManager.scene.add(this.bossManager.masonVisuals.group);
      this.sceneManager.scene.add(this.bossManager.paradoxVisuals.group);
      this.sceneManager.scene.add(this.bossManager.paradoxEchos.group);
      this.sceneManager.scene.add(this.bossManager.axonVisuals.group);
      this.sceneManager.scene.add(this.bossManager.axonEchos.group);
      this.sceneManager.scene.add(this.bossManager.projectiles.group);
      this.sceneManager.scene.add(this.bossManager.shockwave.group);
      this.sceneManager.scene.add(this.bossManager.masonBurst.group);
      this.sceneManager.scene.add(this.bossManager.paradoxRift.group);
      this.sceneManager.scene.add(this.bossManager.axonShockwave.group);
      this.sceneManager.scene.add(this.bossManager.axonFinalSequence.group);
      this.sceneManager.scene.add(this.bossManager.coreManager.group);

      this.physics.setActiveReality(this.realityManager.mode);
      this.sceneManager.applyRealityMode(this.realityManager.mode, false);
      this.updateRealityHud(this.realityManager.mode);
      this.updateHealthHud();
      this.updateDashHud();
      this.updateWeaponHud();

      this.playerController = new PlayerController(
        this.physics,
        CAMPAIGN_INITIAL_YAW_RAD,
        {},
        this.eventBus,
        this.phaseDash,
      );
      this.syncCameraPose();

      const registeredPuzzleIds = new Set<string>([
        CALIBRATION_SEQUENCE_01_PUZZLE.id,
        ...CAMPAIGN_PUZZLE_DEFINITIONS.map((p) => p.id),
      ]);
      const registeredEncounterIds = new Set<string>([
        ...PHASE_08_ENCOUNTERS.map((e) => e.id),
        ...CAMPAIGN_ENCOUNTER_DEFINITIONS.map((e) => e.id),
      ]);
      const registeredAnchorIds = new Set<string>(
        this.anchorManager.getAllAnchors().map((a) => a.definition.id),
      );
      const registeredRegionIds = new Set<string>(worldBundle.regions.map((r) => r.id));

      this.campaignManager = new CampaignManager({
        eventBus: this.eventBus,
        entityValidation: {
          knownAnchorIds: registeredAnchorIds,
          knownPuzzleIds: registeredPuzzleIds,
          knownEncounterIds: registeredEncounterIds,
          knownRegionIds: registeredRegionIds,
        },
        bridge: {
          physics: this.physics,
          visualDriver: this.sceneManager.getAnchorVisualDriver(),
          getArenaState: (bossId) => this.bossManager?.getArenaState(bossId),
          getPlayerPosition: () => this.playerController?.bodyPosition ?? CAMPAIGN_INITIAL_SPAWN,
          getActiveRegionId: () => this.regionRegistry?.getSnapshot().activeRegionId ?? null,
          hasVisitedRegion: (regionId) => this.visitedRegions.has(regionId),
          isTutorialCompleted: (tutorialId) =>
            this.campaignManager?.tutorials.isCompleted(tutorialId) ?? false,
          getAnchorState: (anchorId) => this.anchorManager?.getState(anchorId),
          getPuzzleState: (puzzleId) => this.puzzleManager?.getPuzzleState(puzzleId),
          getPuzzleProgress: (puzzleId) => this.puzzleManager?.getPuzzleProgress(puzzleId),
          getCombatCalibrationProgress: () => {
            const p = this.combatSystem?.calibrationProgress ?? { destroyed: 0, total: 3 };
            return {
              destroyed: p.destroyed,
              total: p.total,
              completed: this.combatSystem?.isCalibrationCompleted ?? false,
            };
          },
          getEncounterState: (encounterId) => this.encounterManager?.getState(encounterId),
          getEncounterProgress: (encounterId) => {
            const snap = this.encounterManager?.getProgress(encounterId);
            return snap
              ? { remaining: snap.remainingEnemies, total: snap.totalEnemies }
              : undefined;
          },
          getBossState: (bossId) => {
            const b =
              bossId === 'sentinel'
                ? this.bossManager?.sentinel
                : bossId === 'mason'
                  ? this.bossManager?.mason
                  : bossId === 'paradox'
                    ? this.bossManager?.paradox
                    : this.bossManager?.axon;
            return b
              ? { lifecycleState: b.fsm.state, phaseIndex: b.phaseController.currentPhase.phaseIndex }
              : undefined;
          },
          hasGuardianCore: (coreId) => this.bossManager?.coreManager.hasCore(coreId) ?? false,
          getCollectedCoreCount: () => this.bossManager?.coreManager.getCollectedCores().length ?? 0,
          getAxonSynchronizationCount: () => {
            const sync = this.bossManager?.axonCoreSync;
            return {
              synchronized: sync?.synchronizedCount ?? 0,
              total: 3,
              completed: sync?.isAllSynchronized ?? false,
            };
          },
          isCoreOverloadCompleted: () =>
            this.bossManager?.axonFinalSequence.isCompleted ?? false,
          getCompletedEncounterIds: () => this.encounterManager?.getCompletedEncounterIds() ?? [],
          getCompletedPuzzleIds: () =>
            [...registeredPuzzleIds].filter(
              (id) => this.puzzleManager?.getPuzzleState(id) === 'COMPLETED',
            ),
          getCollectedCoreIds: () => this.bossManager?.coreManager.getCollectedCores() ?? [],
          getCurrentRealityMode: () => this.realityManager.mode,
        },
      });
      this.narrativeManager = new NarrativeManager({
        eventBus: this.eventBus,
        lines: ALL_DIALOGUE_LINES,
        sequences: ALL_NARRATIVE_SEQUENCES,
        archives: RESEARCH_ARCHIVE_DEFINITIONS,
        endingBeats: CANONICAL_ENDING_BEATS,
      });
      this.narrativeManager.init('campaign-session');
      this.archiveInteraction = new ArchiveInteractionController(
        this.narrativeManager.getArchiveManager(),
        this.physics,
      );
      this.archiveBeacons = new ArchiveBeaconRenderer(
        this.sceneManager.scene,
        this.narrativeManager.getArchiveManager().getAllArchives(),
      );
      this.subtitleController = new SubtitleController(this.eventBus, {
        container: this.dom.subtitlePanel,
        channelBadge: this.dom.subtitleChannel,
        speakerLabel: this.dom.subtitleSpeaker,
        textBody: this.dom.subtitleText,
      });
      this.archivePresentation = new ArchivePresentationController(
        this.eventBus,
        this.narrativeManager.getArchiveManager(),
        {
          hudArchiveCard: this.dom.hudArchiveCard,
          hudArchiveCode: this.dom.hudArchiveCode,
          hudArchiveTitle: this.dom.hudArchiveTitle,
          hudArchiveSpeaker: this.dom.hudArchiveSpeaker,
          hudArchiveBody: this.dom.hudArchiveBody,
          hudArchiveCount: this.dom.hudArchiveCount,
          pauseArchiveSection: this.dom.pauseArchiveSection,
          pauseArchiveSummary: this.dom.pauseArchiveSummary,
          pauseArchiveList: this.dom.pauseArchiveList,
          pauseArchiveReader: this.dom.pauseArchiveReader,
          archivePlayButton: this.dom.archivePlayButton,
          archiveStopButton: this.dom.archiveStopButton,
        },
        {
          onPlayArchiveAudio: (archive) => {
            if (!archive.relatedSequenceId) return;
            const seq = ALL_NARRATIVE_SEQUENCES.find((s) => s.id === archive.relatedSequenceId);
            const firstLineId = seq?.lineIds[0];
            if (!firstLineId) return;
            const voiceId = firstLineId.replace(/\./g, '_');
            void this.audioManager?.initialize().then(() => {
              this.voiceAdapter?.playVoiceAsset(voiceId, firstLineId, {}, true);
            });
          },
          onStopArchiveAudio: () => {
            this.voiceAdapter?.stopCurrentVoice();
          },
        },
      );
      this.endingPresentation = new EndingPresentationController(
        this.eventBus,
        this.narrativeManager.getEndingBeats(),
        {
          eyebrow: this.dom.endingEyebrow,
          title: this.dom.endingTitle,
          body: this.dom.endingBody,
          beatProgress: this.dom.endingProgress,
          storyStage: this.dom.endingStoryStage,
          creditsStage: this.dom.endingCreditsStage,
          creditsContent: this.dom.endingCreditsContent,
          nextButton: this.dom.endingNextButton,
          skipButton: this.dom.endingSkipButton,
          replayButton: this.dom.endingReplayButton,
        },
        undefined,
        () => {
          this.voiceAdapter?.stopCurrentVoice();
        },
      );

      this.audioManager = new AudioManager({
        eventBus: this.eventBus,
        raycaster: this.physics,
      });
      this.voiceAdapter = new WebAudioVoiceAdapter(this.audioManager, {
        baseUrl: import.meta.env.BASE_URL ?? '/',
      });
      this.narrativeManager.setVoicePlaybackAdapter(this.voiceAdapter);
      this.musicManager = new MusicManager({
        eventBus: this.eventBus,
        audioManager: this.audioManager,
        baseUrl: import.meta.env.BASE_URL ?? '/',
      });
      this.audioEventRouter = new AudioEventRouter(this.eventBus, this.audioManager, {
        getEnemyInfo: (enemyId) => {
          const enemy = this.enemyManager?.getEnemy(enemyId);
          return enemy ? { classId: enemy.classId, position: enemy.position } : null;
        },
        getBossPosition: (bossId) => {
          const boss =
            bossId === 'sentinel'
              ? this.bossManager?.sentinel
              : bossId === 'mason'
                ? this.bossManager?.mason
                : bossId === 'paradox'
                  ? this.bossManager?.paradox
                  : this.bossManager?.axon;
          return boss ? boss.worldPosition : null;
        },
        getAnchorPosition: (anchorId) =>
          this.anchorManager?.getAnchor(anchorId)?.definition.position ?? null,
      });
      this.audioSettingsUI = new AudioSettingsUIController(this.eventBus, this.audioManager, {
        masterSlider: this.dom.audioMasterSlider,
        masterValue: this.dom.audioMasterValue,
        sfxSlider: this.dom.audioSfxSlider,
        sfxValue: this.dom.audioSfxValue,
        ambienceSlider: this.dom.audioAmbienceSlider,
        ambienceValue: this.dom.audioAmbienceValue,
        dialogueSlider: this.dom.audioDialogueSlider,
        dialogueValue: this.dom.audioDialogueValue,
        musicSlider: this.dom.audioMusicSlider,
        musicValue: this.dom.audioMusicValue,
        uiSlider: this.dom.audioUiSlider,
        uiValue: this.dom.audioUiValue,
        muteToggle: this.dom.audioMuteToggle,
        resetButton: this.dom.audioResetButton,
      });

      this.campaignManager.startCampaign(true);
      this.updateCampaignHud();

      this.input.setRealityToggleHandler(() => {
        this.realityManager.toggle();
      });
      this.input.setInteractHandler(() => {
        if (this.stateMachine.state === 'COMPLETED') {
          this.endingPresentation?.advanceBeat();
          return;
        }
        const isPlaying = this.stateMachine.isPlaying();
        if (
          this.playerController &&
          this.bossManager?.tryTriggerCoreOverload(
            this.playerController.getCameraPose(),
            this.realityManager.mode,
            isPlaying,
          ).activated
        ) {
          return;
        }
        if (
          this.playerController &&
          this.bossManager?.tryInteractWithCore(this.playerController.bodyPosition, isPlaying)
        ) {
          return;
        }
        if (this.anchorInteraction?.targetedAnchor) {
          this.anchorInteraction.tryInteract(this.realityManager.mode, isPlaying);
          return;
        }
        if (this.playerController && isPlaying && this.archiveInteraction) {
          const opened = this.archiveInteraction.tryInteract(
            this.playerController.getCameraPose(),
            this.realityManager.mode,
          );
          if (opened) {
            return;
          }
        }
        if (this.archivePresentation?.isHudCardOpen()) {
          this.archivePresentation.closeHudCard();
        }
      });
      this.input.setPhaseDashHandler(() => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.playerController?.triggerPhaseDash(
          this.input.getMovementAxes(),
          this.stateMachine.isPlaying(),
        );
      });
      this.input.setPrimaryFireHandler(() => {
        if (!this.playerController || !this.combatSystem) return;
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        const shot = this.combatSystem.fireEnergyPulse(
          this.playerController.getCameraPose(),
          this.realityManager.mode,
          {
            isPlaying: this.stateMachine.isPlaying(),
            isPointerLocked: this.input.isPointerLocked,
          },
        );
        if (shot.fired) {
          this.campaignManager?.notifyPrimaryFire();
        }
      });

      this.input.attach();
      this.stateMachine.transition('READY');
      this.loop.start();
    } catch (error) {
      this.stateMachine.transition('ERROR');
      const message = error instanceof Error ? error.message : 'Failed to initialize engine';
      this.dom.overlayError.textContent = message;
      this.dom.overlayError.classList.remove('hidden');
      this.eventBus.emit('engine:error', { message, error });
    }
  }

  get worldRegionRegistry(): WorldRegionRegistry | null {
    return this.regionRegistry;
  }

  get campaign(): CampaignManager | null {
    return this.campaignManager;
  }

  /**
   * Internal harness API for applying player damage in automated tests or dev verification
   * without introducing a permanent public debug keybind.
   */
  applyPlayerDamage(amount: number, sourceId = 'environment'): void {
    this.combatSystem?.damagePlayer(amount, sourceId);
  }

  /** Full game-session reset API restoring initial player, health, combat, enemies, encounters, abilities, reality, anchors, and puzzles. */
  resetSession(): void {
    if (!this.layout || !this.playerController) return;
    this.clearStatusTimer();
    this.dom.dashFx.classList.remove('is-active');
    this.dom.damageFx.classList.remove('is-hit');
    this.dom.hudEncounter.classList.add('hidden');
    this.dom.hudBoss.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');
    this.dom.hudCores.textContent = 'GUARDIAN CORES // 0/3';
    this.dom.hudCores.classList.remove('is-completed');
    this.sceneManager.setDashFovActive(false);
    this.combatEffects.reset();
    this.viewmodel.reset();
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.bossManager?.resetAll();
    this.encounterManager?.resetAll();
    this.enemyProjectiles.clearAll();
    this.combatSystem?.reset();
    this.anchorManager?.resetAll();
    this.puzzleManager?.resetAll();
    this.realityManager.resetToDefault();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(CAMPAIGN_INITIAL_SPAWN, CAMPAIGN_INITIAL_YAW_RAD);
    this.visitedRegions.clear();
    this.regionRegistry?.reset();
    const startSnap = this.regionRegistry?.updatePlayerPosition(CAMPAIGN_INITIAL_SPAWN);
    if (startSnap?.activeRegionId) {
      this.visitedRegions.add(startSnap.activeRegionId);
    }
    this.defeatedDuringBossId = null;
    this.endingPresentation?.reset();
    this.archivePresentation?.reset();
    this.subtitleController?.clear();
    this.narrativeManager?.resetFull();
    this.audioEventRouter?.resetSession();
    this.audioManager?.resetSession(CAMPAIGN_INITIAL_SPAWN, CAMPAIGN_INITIAL_YAW_RAD);
    this.musicManager?.resetFull();
    this.campaignManager?.resetSession(true);
    this.syncCameraPose();
    this.updateRealityHud('RENDERED');
    this.updateHealthHud();
    this.updateDashHud();
    this.updateWeaponHud();
    this.updateCampaignHud();
  }

  /** Restore player and SENTINEL from active pre-boss runtime checkpoint, keeping unrelated progress intact. */
  restoreFromBossCheckpoint(): boolean {
    const ck = this.bossManager?.checkpointManager.currentCheckpoint;
    if (!ck || !this.playerController || !this.bossManager) return false;

    this.clearStatusTimer();
    this.dom.dashFx.classList.remove('is-active');
    this.dom.damageFx.classList.remove('is-hit');
    this.dom.hudBoss.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');
    this.sceneManager.setDashFovActive(false);
    this.combatEffects.reset();
    this.viewmodel.reset();
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.enemyProjectiles.clearAll();
    this.combatSystem?.playerHealth.reset();
    this.combatSystem?.energyPulse.reset();

    this.bossManager.restoreCheckpointEncounter();
    const coreCount = this.bossManager.coreManager.getCollectedCores().length;
    this.dom.hudCores.textContent = `GUARDIAN CORES // ${coreCount}/3`;
    this.dom.hudCores.classList.toggle('is-completed', coreCount >= 3);

    this.realityManager.resetToDefault();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(ck.safePlayerPosition, ck.safePlayerYaw);
    this.regionRegistry?.updatePlayerPosition(ck.safePlayerPosition);
    this.defeatedDuringBossId = null;
    this.archivePresentation?.closeHudCard();
    this.narrativeManager?.resetForBossCheckpoint(ck.bossId);
    this.audioManager?.resetForBossCheckpoint(
      ck.bossId,
      this.regionRegistry?.getSnapshot().activeRegionId ?? 'awakening-sector',
      ck.safePlayerPosition,
      ck.safePlayerYaw,
    );
    this.campaignManager?.reconcileAfterBossCheckpoint(ck.bossId);
    this.syncCameraPose();
    this.updateRealityHud('RENDERED');
    this.updateHealthHud();
    this.updateDashHud();
    this.updateWeaponHud();
    this.updateCampaignHud();
    return true;
  }

  /** Restore player and local unfinished encounter state from latest non-boss campaign checkpoint. */
  restoreFromCampaignCheckpoint(): boolean {
    if (!this.playerController || !this.campaignManager) return false;
    const ck = this.campaignManager.restoreCampaignCheckpoint();
    if (!ck) return false;

    this.clearStatusTimer();
    this.dom.dashFx.classList.remove('is-active');
    this.dom.damageFx.classList.remove('is-hit');
    this.dom.hudBoss.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');
    this.sceneManager.setDashFovActive(false);
    this.combatEffects.reset();
    this.viewmodel.reset();
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.encounterManager?.resetActiveEncounters();
    this.enemyProjectiles.clearAll();
    this.combatSystem?.playerHealth.reset();
    this.combatSystem?.energyPulse.reset();

    this.realityManager.resetToDefault();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(ck.safePosition, ck.safeYawRad);
    this.regionRegistry?.updatePlayerPosition(ck.safePosition);
    this.defeatedDuringBossId = null;
    this.archivePresentation?.closeHudCard();
    this.audioManager?.resetForCampaignCheckpoint(
      this.regionRegistry?.getSnapshot().activeRegionId ?? 'awakening-sector',
      ck.safePosition,
      ck.safeYawRad,
    );
    this.syncCameraPose();
    this.updateRealityHud('RENDERED');
    this.updateHealthHud();
    this.updateDashHud();
    this.updateWeaponHud();
    this.updateCampaignHud();
    this.showStatusBanner(`CHECKPOINT RESTORED // ${ck.label.toUpperCase()}`);
    return true;
  }

  /** Clean up loops, listeners, timers, GPU resources, and Rapier WASM memory. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.clearStatusTimer();
    this.loop.stop();
    this.input.setRealityToggleHandler(undefined);
    this.input.setInteractHandler(undefined);
    this.input.setPhaseDashHandler(undefined);
    this.input.setPrimaryFireHandler(undefined);
    this.input.detach();

    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    this.dom.startButton.removeEventListener('click', this.handleStartClick);
    this.dom.restartButton.removeEventListener('click', this.handleRestartClick);
    this.dom.completeRestartButton.removeEventListener('click', this.handleCompleteRestartClick);
    this.dom.completeMenuButton.removeEventListener('click', this.handleCompleteMenuClick);
    this.dom.sensitivitySlider.removeEventListener('input', this.handleSensitivityInput);
    this.dom.subtitleEnabledToggle.removeEventListener('change', this.handleSubtitleToggle);
    this.dom.subtitleSizeButton.removeEventListener('click', this.handleSubtitleSizeClick);

    this.audioSettingsUI?.dispose();
    this.musicManager?.dispose();
    this.musicManager = null;
    this.audioEventRouter?.dispose();
    this.audioManager?.dispose();
    this.endingPresentation?.dispose();
    this.archivePresentation?.dispose();
    this.subtitleController?.dispose();
    this.archiveBeacons?.dispose();
    this.narrativeManager?.dispose();
    this.campaignManager?.dispose();
    this.encounterManager?.dispose();
    this.bossManager?.dispose();
    this.enemyManager?.dispose();
    this.enemyProjectiles.dispose();
    this.enemyVisualFactory.dispose();
    this.combatSystem?.dispose();
    this.puzzleManager?.dispose();
    this.physics.dispose();
    this.combatEffects.dispose();
    this.viewmodel.dispose();
    this.sceneManager.dispose();
    this.renderSystem.dispose();
    this.eventBus.clear();
  }

  private registerCombatCalibrationTargets(): void {
    if (!this.combatSystem) return;
    const visualHandles = this.sceneManager.getCombatTargetVisualHandles();

    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      const bodyHandle = this.physics.addCombatCollider(def.position, def.size);
      const wpHandle = def.weakPoint
        ? this.physics.addCombatCollider(
            {
              x: def.position.x + def.weakPoint.localOffset.x,
              y: def.position.y + def.weakPoint.localOffset.y,
              z: def.position.z + def.weakPoint.localOffset.z,
            },
            def.weakPoint.size,
          )
        : null;

      const visual = visualHandles.get(def.id);
      const target = new TrainingTarget(def, {
        onSetCollidersEnabled: (enabled) => {
          this.physics.setColliderEnabledByHandle(bodyHandle, enabled);
          if (wpHandle !== null) {
            this.physics.setColliderEnabledByHandle(wpHandle, enabled);
          }
        },
        onSetShieldVisual: (active) => {
          visual?.setShieldActive(active);
        },
        onSetDestroyedVisual: (destroyed) => {
          visual?.setDestroyed(destroyed);
        },
        onDamageFlash: (result) => {
          if (result.outcome === 'NORMAL_HIT' || result.outcome === 'WEAK_POINT_HIT') {
            visual?.flashHit();
          }
        },
      });

      this.combatSystem.registerTarget(target, true);
      this.combatSystem.bindCollider(bodyHandle, target.id, false);
      if (wpHandle !== null) {
        this.combatSystem.bindCollider(wpHandle, target.id, true);
      }
    }
  }

  private bindEvents(): void {
    this.dom.startButton.addEventListener('click', this.handleStartClick);
    this.dom.restartButton.addEventListener('click', this.handleRestartClick);
    this.dom.completeRestartButton.addEventListener('click', this.handleCompleteRestartClick);
    this.dom.completeMenuButton.addEventListener('click', this.handleCompleteMenuClick);
    this.dom.sensitivitySlider.addEventListener('input', this.handleSensitivityInput);
    this.dom.subtitleEnabledToggle.addEventListener('change', this.handleSubtitleToggle);
    this.dom.subtitleSizeButton.addEventListener('click', this.handleSubtitleSizeClick);

    this.unsubscribers.push(
      this.eventBus.on('state:changed', ({ to }) => {
        this.updateUIForState(to);
      }),
      this.eventBus.on('input:pointerlock', ({ locked }) => {
        if (locked) {
          if (
            this.stateMachine.state === 'READY' ||
            this.stateMachine.state === 'PAUSED' ||
            this.stateMachine.state === 'DEFEATED'
          ) {
            this.loop.resetClock();
            this.stateMachine.transition('PLAYING');
          }
        } else if (this.stateMachine.state === 'PLAYING') {
          this.stateMachine.transition('PAUSED');
        }
      }),
      this.eventBus.on('player:grounded', ({ grounded }) => {
        this.dom.hudStatus.textContent = grounded ? 'GROUNDED' : 'AIRBORNE';
      }),
      this.eventBus.on('reality:changed', ({ to }) => {
        this.physics.setActiveReality(to);
        this.sceneManager.applyRealityMode(to, true);
        this.updateRealityHud(to);
        this.triggerRealityFx('is-sweeping');
      }),
      this.eventBus.on('reality:transitionRejected', ({ reason }) => {
        this.showStatusBanner(reason);
        this.triggerRealityFx('is-rejected');
      }),
      this.eventBus.on('dash:started', () => {
        this.dom.dashFx.classList.add('is-active');
        this.sceneManager.setDashFovActive(true);
        this.updateDashHud();
      }),
      this.eventBus.on('dash:ended', () => {
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.updateDashHud();
      }),
      this.eventBus.on('dash:ready', () => {
        this.updateDashHud();
      }),
      this.eventBus.on('combat:pulseFired', ({ origin, impactPoint }) => {
        this.viewmodel.triggerPulseRecoil();
        const pose = this.playerController?.getCameraPose();
        this.combatEffects.spawnPulseTrace(
          origin,
          pose?.yaw ?? 0,
          pose?.pitch ?? 0,
          impactPoint,
        );
        this.updateWeaponHud();
      }),
      this.eventBus.on('combat:miss', ({ impactPoint, hitGeometry }) => {
        if (hitGeometry) {
          this.combatEffects.spawnImpact(impactPoint, 'MISS');
        }
      }),
      this.eventBus.on('combat:damageApplied', (result) => {
        this.combatEffects.spawnImpact(result.impactPoint, result.outcome);
        if (result.outcome === 'WEAK_POINT_HIT') {
          this.showStatusBanner('WEAK POINT EXPOSED // CRITICAL HIT');
        } else if (!result.targetDestroyed) {
          this.showStatusBanner('TARGET HIT');
        }
      }),
      this.eventBus.on('combat:damageBlocked', (result) => {
        this.combatEffects.spawnImpact(result.impactPoint, result.outcome);
        if (result.outcome === 'SHIELD_BLOCKED') {
          this.showStatusBanner('SHIELD ACTIVE');
        } else if (result.outcome === 'REALITY_BLOCKED') {
          this.showStatusBanner('REALITY MISMATCH');
        }
      }),
      this.eventBus.on('combat:shieldDisabled', () => {
        this.showStatusBanner('SHIELD DEACTIVATED');
      }),
      this.eventBus.on('combat:targetDestroyed', ({ position }) => {
        this.combatEffects.spawnTargetFragmentation(position);
        this.showStatusBanner('TARGET NEUTRALIZED');
      }),
      this.eventBus.on('combat:calibrationProgress', ({ destroyed, total, completed }) => {
        if (completed) {
          this.dom.hudCombat.textContent = 'COMBAT SECTOR 01 // COMPLETED';
          this.dom.hudCombat.classList.add('is-completed');
        } else {
          this.dom.hudCombat.textContent = `COMBAT SECTOR 01 // ${destroyed}/${total} TARGETS`;
          this.dom.hudCombat.classList.remove('is-completed');
        }
      }),
      this.eventBus.on('combat:calibrationCompleted', () => {
        this.showStatusBanner('COMBAT CALIBRATION SECTOR 01 // COMPLETED');
      }),
      this.eventBus.on('health:changed', () => {
        this.updateHealthHud();
      }),
      this.eventBus.on('combat:playerDamaged', ({ blockedByImmunity }) => {
        if (blockedByImmunity) return;
        const fx = this.dom.damageFx;
        fx.classList.remove('is-hit');
        void fx.offsetWidth;
        fx.classList.add('is-hit');
      }),
      this.eventBus.on('combat:playerDefeated', () => {
        this.defeatedDuringBossId = this.bossManager?.hasActiveBoss
          ? this.bossManager.currentBossId
          : null;
        this.enemyProjectiles.clearAll();
        this.bossManager?.projectiles.clearAll();
        this.bossManager?.shockwave.cancel();
        this.bossManager?.masonBurst.cancel();
        this.bossManager?.paradoxRift.cancel();
        this.bossManager?.axonShockwave.cancel();
        this.bossManager?.masonArenaController.cancelPendingTransformations(true);
        this.bossManager?.paradoxArenaController.cancelPendingTransformations(true);
        this.bossManager?.axonArenaController.cancelPendingTransformations(true);
        this.bossManager?.paradoxContinuity.cancelPendingTransition();
        this.bossManager?.axonContinuity.cancelPendingTransition();
        this.bossManager?.paradoxEchos.clearAll('RESET');
        this.bossManager?.axonEchos.clearAll('RESET');
        this.bossManager?.axonFinalSequence.reset();
        this.bossManager?.sentinel.abilityController.cancelActive();
        this.bossManager?.mason.abilityController.cancelActive();
        this.bossManager?.paradox.abilityController.cancelActive();
        this.bossManager?.axon.abilityController.cancelActive();
        this.dom.hudTarget.classList.add('hidden');
        this.dom.hudBoss.classList.add('hidden');
        if (this.stateMachine.canTransition('DEFEATED')) {
          this.stateMachine.transition('DEFEATED');
        }
        this.input.exitPointerLock();
      }),
      this.eventBus.on('arena:structureTransformBlocked', ({ reason }) => {
        this.showStatusBanner(reason);
      }),
      this.eventBus.on('boss:structuralObjectiveCompleted', () => {
        this.showStatusBanner('STRUCTURAL OBJECTIVE COMPLETE // CORE EXPOSED');
      }),
      this.eventBus.on('boss:continuityObjectiveCompleted', () => {
        this.showStatusBanner('STABILIZATION COMPLETE');
      }),
      this.eventBus.on('boss:dimensionalStateChanged', ({ to }) => {
        if (to === 'TRANSITIONING') {
          this.showStatusBanner('DIMENSIONAL TRANSITION');
        } else if (to === 'RENDERED_ALIGNED') {
          this.showStatusBanner('RENDERED ALIGNMENT');
        } else if (to === 'DIAGNOSTIC_ALIGNED') {
          this.showStatusBanner('DIAGNOSTIC ALIGNMENT');
        } else if (to === 'CONVERGED') {
          this.showStatusBanner('REALITY CONVERGED // CONTINUITY CORE EXPOSED');
        }
      }),
      this.eventBus.on('boss:introductionStarted', ({ displayName, title }) => {
        this.showStatusBanner(`${displayName} // ${title}`);
      }),
      this.eventBus.on('boss:phaseChanged', ({ phaseName }) => {
        this.showStatusBanner(`SECURITY ESCALATION // ${phaseName}`);
      }),
      this.eventBus.on('boss:shieldChanged', ({ active }) => {
        if (!active) {
          this.showStatusBanner('STRUCTURAL PROTECTION DISABLED // CORE EXPOSED');
        }
      }),
      this.eventBus.on('boss:defeated', ({ displayName }) => {
        this.showStatusBanner(`${displayName} // GUARDIAN NEUTRALIZED`);
      }),
      this.eventBus.on('guardianCore:collected', ({ displayName }) => {
        const count = this.bossManager?.coreManager.getCollectedCores().length ?? 1;
        this.dom.hudCores.textContent = `GUARDIAN CORES // ${count}/3`;
        this.dom.hudCores.classList.toggle('is-completed', count >= 3);
        if (count < 3) {
          this.showStatusBanner(
            `GUARDIAN CORE ACQUIRED // ${displayName} (${count} / 3 GUARDIAN CORES COLLECTED)`,
          );
        }
      }),
      this.eventBus.on('progression:centralCoreAuthorized', () => {
        this.showStatusBanner('ALL GUARDIAN CORES ACQUIRED // CENTRAL CORE ACCESS AUTHORIZED');
      }),
      this.eventBus.on('guardianCore:synchronized', ({ synchronizedCount, totalCount }) => {
        this.showStatusBanner(`GUARDIAN CORE SYNCHRONIZED (${synchronizedCount}/${totalCount})`);
      }),
      this.eventBus.on('guardianCore:synchronizationCompleted', () => {
        this.showStatusBanner('CORE SYNCHRONIZATION 3/3 // FINAL CORE EXPOSED');
      }),
      this.eventBus.on('coreOverload:ready', () => {
        this.showStatusBanner('CORE OVERLOAD READY // [E] INITIATE CORE OVERLOAD');
      }),
      this.eventBus.on('coreOverload:activated', () => {
        this.showStatusBanner('INITIATING CORE OVERLOAD...');
      }),
      this.eventBus.on('game:completed', () => {
        this.abilityController.resetAll();
        this.enemyProjectiles.clearAll();
        this.bossManager?.projectiles.clearAll();
        this.bossManager?.axonShockwave.cancel();
        this.bossManager?.axonArenaController.cancelPendingTransformations(false);
        this.bossManager?.axonEchos.clearAll('DEFEATED');
        if (this.stateMachine.canTransition('COMPLETED')) {
          this.stateMachine.transition('COMPLETED');
        }
        this.input.exitPointerLock();
      }),
      this.eventBus.on('enemy:detected', () => {
        this.showStatusBanner('SECURITY ENTITY DETECTED');
      }),
      this.eventBus.on('enemy:shieldDisabled', () => {
        this.showStatusBanner('STRUCTURAL SHIELD DEACTIVATED');
      }),
      this.eventBus.on('enemy:realityChanged', () => {
        this.showStatusBanner('DIMENSIONAL TRANSITION');
      }),
      this.eventBus.on('encounter:started', ({ name }) => {
        this.showStatusBanner(name);
      }),
      this.eventBus.on('encounter:progressChanged', ({ name, remainingEnemies, totalEnemies }) => {
        if (remainingEnemies === 0) {
          this.dom.hudEncounter.textContent = `${name} // CLEARED`;
          this.dom.hudEncounter.classList.add('is-completed');
          this.dom.hudEncounter.classList.remove('hidden');
        } else {
          this.dom.hudEncounter.textContent = `${name} // ${remainingEnemies}/${totalEnemies} ACTIVE`;
          this.dom.hudEncounter.classList.remove('is-completed');
          this.dom.hudEncounter.classList.remove('hidden');
        }
      }),
      this.eventBus.on('encounter:completed', ({ encounterId }) => {
        const msg =
          PHASE_08_ENCOUNTERS.find((e) => e.id === encounterId)?.completionMessage ??
          'ENCOUNTER COMPLETE';
        this.showStatusBanner(msg);
      }),
      this.eventBus.on('encounter:reset', () => {
        this.dom.hudEncounter.classList.add('hidden');
        this.dom.hudEncounter.classList.remove('is-completed');
      }),
      this.eventBus.on('anchor:targeted', (target) => {
        if (!target || !this.stateMachine.isPlaying()) {
          this.dom.hudPrompt.classList.add('hidden');
          this.dom.hudPrompt.classList.remove('is-locked');
          this.dom.hudReticle.classList.remove('is-anchor-targeted');
          return;
        }
        this.dom.hudPrompt.textContent = target.prompt;
        this.dom.hudPrompt.classList.remove('hidden');
        this.dom.hudPrompt.classList.toggle('is-locked', !target.canActivate);
        this.dom.hudReticle.classList.toggle('is-anchor-targeted', target.canActivate);
      }),
      this.eventBus.on('anchor:actionCompleted', ({ actionType }) => {
        if (actionType === 'MATERIALIZE') {
          this.showStatusBanner('ANCHOR ACTIVATED // STRUCTURE MATERIALIZED');
        } else if (actionType === 'UNLOCK') {
          this.showStatusBanner('ANCHOR ACTIVATED // PATHWAY UNLOCKED');
        } else if (actionType === 'TRANSLATE') {
          this.showStatusBanner('ANCHOR ACTIVATED // STRUCTURE REPOSITIONED');
        }
      }),
      this.eventBus.on('anchor:activationRejected', ({ reason }) => {
        this.showStatusBanner(reason);
        this.triggerRealityFx('is-rejected');
      }),
      this.eventBus.on('puzzle:progressChanged', ({ state, progress }) => {
        if (state === 'COMPLETED') {
          this.dom.hudPuzzle.textContent = 'CALIBRATION SEQUENCE 01 // COMPLETED';
          this.dom.hudPuzzle.classList.add('is-completed');
        } else {
          this.dom.hudPuzzle.textContent = `CALIBRATION SEQUENCE 01 // ${progress.completedSteps}/${progress.totalSteps}`;
          this.dom.hudPuzzle.classList.remove('is-completed');
        }
      }),
      this.eventBus.on('puzzle:completed', ({ name }) => {
        this.showStatusBanner(`${name} // COMPLETED`);
      }),
      this.eventBus.on('puzzle:reset', () => {
        this.dom.hudPuzzle.textContent = 'CALIBRATION SEQUENCE 01 // 0/3';
        this.dom.hudPuzzle.classList.remove('is-completed');
      }),
      this.eventBus.on('world:regionEntered', ({ regionId }) => {
        this.visitedRegions.add(regionId);
      }),
      this.eventBus.on('world:regionChanged', ({ to, displayName }) => {
        this.sceneManager.applyRegionLightingProfile(to, this.realityManager.mode);
        if (this.stateMachine.isPlaying()) {
          this.showStatusBanner(displayName.toUpperCase());
        }
      }),
      this.eventBus.on('campaign:checkpointCreated', ({ label }) => {
        if (this.stateMachine.isPlaying()) {
          this.showStatusBanner(`CHECKPOINT SAVED // ${label.toUpperCase()}`);
        }
      }),
    );
  }

  private handleFixedUpdate(fixedDt: number): void {
    if (!this.playerController || !this.combatSystem || !this.stateMachine.isPlaying()) return;
    const axes = this.input.getMovementAxes();
    const sprinting = this.input.isSprinting();
    this.playerController.step(fixedDt, axes, sprinting);
    if (sprinting && (axes.forward !== 0 || axes.right !== 0)) {
      this.campaignManager?.notifySprint();
    }
    this.energyPulse.update(fixedDt);
    this.anchorManager?.update(fixedDt);

    const bodyPos = this.playerController.bodyPosition;
    const camPose = this.playerController.getCameraPose();
    const realityMode = this.realityManager.mode;

    this.regionRegistry?.updatePlayerPosition(bodyPos);
    this.puzzleManager?.checkPlayerPosition(bodyPos);
    this.encounterManager?.checkPlayerPosition(bodyPos);
    this.campaignManager?.updateFixed(fixedDt, false);
    this.narrativeManager?.update(fixedDt);
    this.subtitleController?.update(fixedDt);
    this.archivePresentation?.update(fixedDt);
    this.bossManager?.tryTriggerArenaEntry(bodyPos, () => ({
      playerMaxHealth: this.combatSystem?.playerHealth.maxHealth ?? 100,
      currentReality: realityMode,
      completedEncounterIds: [...(this.encounterManager?.getCompletedEncounterIds() ?? [])],
      completedPuzzleIds:
        this.puzzleManager?.getPuzzleState('calibration-sequence-01') === 'COMPLETED'
          ? ['calibration-sequence-01']
          : [],
      activatedEnvironmentAnchorIds: [],
      collectedCoreIds: this.bossManager?.coreManager.getCollectedCores() ?? [],
    }));
    this.bossManager?.updateFixed(fixedDt, bodyPos, camPose.position, realityMode, true);
    this.enemyManager?.updateFixed(fixedDt, camPose.position, bodyPos, realityMode, true);
    this.enemyProjectiles.update(fixedDt, this.physics, this.combatSystem, realityMode);

    if (this.audioManager) {
      this.audioManager.updateListener(camPose.position, camPose.yaw, camPose.pitch);
      this.audioManager.footsteps.update({
        position: bodyPos,
        grounded: this.playerController.isGrounded,
        isSprinting: this.playerController.isSprinting,
        isDashing: this.playerController.isDashing,
        isPlaying: true,
        realityMode,
        regionId: this.regionRegistry?.getSnapshot().activeRegionId ?? null,
        onStep: (surface, pitchMultiplier) => {
          this.audioManager?.play(`player.footstep.${surface}`, {
            ownerId: 'player',
            pitchMultiplier,
          });
        },
      });
      for (const enemy of this.enemyManager?.getAllEnemies() ?? []) {
        if (!enemy.isDead) {
          this.audioManager.updateOwnerPosition(`enemy:${enemy.id}`, enemy.position);
        }
      }
      this.audioManager.update(fixedDt);
      this.musicManager?.update(fixedDt);
    }

    this.anchorInteraction?.update(camPose, realityMode, true);
    const archivePrompt = this.archiveInteraction?.update(camPose, realityMode) ?? null;
    const overloadPrompt =
      this.bossManager?.getCoreOverloadInteractPrompt(camPose, realityMode, true) ?? null;
    const corePrompt = this.bossManager?.getCoreInteractPrompt(bodyPos) ?? null;
    if (overloadPrompt) {
      this.dom.hudPrompt.textContent = overloadPrompt;
      this.dom.hudPrompt.classList.remove('hidden', 'is-locked');
      this.dom.hudReticle.classList.add('is-anchor-targeted');
    } else if (corePrompt && !this.anchorInteraction?.targetedAnchor) {
      this.dom.hudPrompt.textContent = corePrompt;
      this.dom.hudPrompt.classList.remove('hidden', 'is-locked');
      this.dom.hudReticle.classList.add('is-anchor-targeted');
    } else if (!this.anchorInteraction?.targetedAnchor && archivePrompt?.visible) {
      this.dom.hudPrompt.textContent = archivePrompt.alreadyDiscovered
        ? `[E] REPLAY ARCHIVE // ${archivePrompt.title}`
        : `[E] ACCESS ARCHIVE // ${archivePrompt.title}`;
      this.dom.hudPrompt.classList.remove('hidden', 'is-locked');
      this.dom.hudReticle.classList.add('is-anchor-targeted');
    }
    this.updateBossHud();
    this.updateCampaignHud();
    this.updateReticleTargetHud(fixedDt, camPose.position, camPose.yaw, camPose.pitch, realityMode);
    this.updateDashHud();
    this.updateWeaponHud();
  }

  private handleRender(frameDelta: number): void {
    const isPlaying = this.stateMachine.isPlaying();
    if (this.playerController && isPlaying) {
      const lookDelta = this.input.consumeLookDelta();
      if (lookDelta.x !== 0 || lookDelta.y !== 0) {
        this.playerController.applyLookDelta(lookDelta);
        this.campaignManager?.notifyLookDelta(lookDelta.x, lookDelta.y);
      }
      this.syncCameraPose();
      this.sceneManager.update(frameDelta);
      this.combatEffects.update(frameDelta);
      this.enemyManager?.updateVisuals(frameDelta, this.realityManager.mode);
      this.bossManager?.updateVisuals(frameDelta, this.realityManager.mode, true);
      this.archiveBeacons?.update(
        frameDelta,
        this.realityManager.mode,
        (id) => this.narrativeManager?.getArchiveManager().isDiscovered(id) ?? false,
      );

      const vel = this.playerController.currentVelocity;
      const moving = Math.hypot(vel.x, vel.z) > 0.35;
      this.viewmodel.update(frameDelta, {
        isMoving: moving,
        isSprinting: this.playerController.isSprinting,
        isDashing: this.playerController.isDashing,
        realityMode: this.realityManager.mode,
        visible: true,
      });
    } else {
      this.enemyManager?.updateVisuals(0, this.realityManager.mode);
      this.bossManager?.updateVisuals(0, this.realityManager.mode, false);
      this.viewmodel.update(0, {
        isMoving: false,
        isSprinting: false,
        isDashing: false,
        realityMode: this.realityManager.mode,
        visible: isPlaying,
      });
      if (this.stateMachine.state === 'COMPLETED') {
        const pausedByHiddenTab = typeof document !== 'undefined' && document.hidden;
        if (!pausedByHiddenTab) {
          this.narrativeManager?.update(frameDelta);
          this.subtitleController?.update(frameDelta);
          this.audioManager?.update(frameDelta);
          this.musicManager?.update(frameDelta);
        }
        this.endingPresentation?.update(frameDelta, pausedByHiddenTab);
      }
    }

    this.renderSystem.render(
      this.sceneManager.scene,
      this.sceneManager.camera,
      isPlaying ? this.viewmodel.scene : undefined,
      isPlaying ? this.viewmodel.camera : undefined,
    );
  }

  private syncCameraPose(): void {
    if (!this.playerController) return;
    const pose = this.playerController.getCameraPose();
    this.sceneManager.camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    this.sceneManager.camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
  }

  private updateRealityHud(mode: RealityMode): void {
    const isDiagnostic = mode === 'DIAGNOSTIC';
    this.dom.hudReality.textContent = isDiagnostic ? 'DIAGNOSTIC MODE' : 'RENDERED MODE';
    this.dom.hudReality.classList.toggle('is-diagnostic', isDiagnostic);
    this.dom.hudReality.classList.toggle('is-rendered', !isDiagnostic);
    this.dom.hudReticle.classList.toggle('is-diagnostic', isDiagnostic);
  }

  private updateHealthHud(): void {
    const hp = this.combatSystem?.playerHealth;
    if (!hp) return;
    const current = Math.ceil(hp.currentHealth);
    const pct = Math.max(0, Math.min(100, hp.normalizedHealth * 100));
    const isLow = current <= 30;

    this.dom.hudHealthValue.textContent = `${current} / ${hp.maxHealth} HP`;
    this.dom.hudHealthBar.style.width = `${pct.toFixed(1)}%`;
    this.dom.hudHealthBar.classList.toggle('is-low', isLow);
    this.dom.hudHealthBar.parentElement?.parentElement?.classList.toggle('is-low', isLow);
  }

  private updateDashHud(): void {
    const snap = this.phaseDash.getSnapshot();
    const stateEl = this.dom.hudDashState;
    const barEl = this.dom.hudDashBar;

    stateEl.classList.remove('is-ready', 'is-active', 'is-cooldown');
    barEl.classList.remove('is-cooldown');

    if (snap.state === 'READY') {
      stateEl.textContent = 'READY';
      stateEl.classList.add('is-ready');
      barEl.style.width = '100%';
    } else if (snap.state === 'ACTIVE') {
      stateEl.textContent = 'ACTIVE';
      stateEl.classList.add('is-active');
      barEl.style.width = '100%';
    } else {
      stateEl.textContent = `COOLDOWN ${snap.remainingCooldown.toFixed(1)}s`;
      stateEl.classList.add('is-cooldown');
      barEl.classList.add('is-cooldown');
      barEl.style.width = `${(snap.cooldownProgress * 100).toFixed(1)}%`;
    }
  }

  private updateWeaponHud(): void {
    const snap = this.energyPulse.getSnapshot();
    const stateEl = this.dom.hudWeaponState;
    const barEl = this.dom.hudWeaponBar;

    stateEl.classList.remove('is-ready', 'is-cooldown');
    barEl.classList.remove('is-cooldown');

    if (snap.state === 'READY') {
      stateEl.textContent = 'ENERGY PULSE READY';
      stateEl.classList.add('is-ready');
      barEl.style.width = '100%';
    } else {
      stateEl.textContent = 'RECHARGING';
      stateEl.classList.add('is-cooldown');
      barEl.classList.add('is-cooldown');
      barEl.style.width = `${(snap.cooldownProgress * 100).toFixed(1)}%`;
    }
  }

  private updateBossHud(): void {
    const snap = this.bossManager?.getActiveHudSnapshot();
    if (!snap || !snap.visible) {
      this.dom.hudBoss.classList.add('hidden');
      return;
    }

    // Prevent regular encounter banner clutter while Guardian HUD is active
    this.dom.hudEncounter.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');

    const pct = Math.max(0, Math.min(100, (snap.currentHealth / Math.max(1, snap.maxHealth)) * 100));
    this.dom.hudBossName.textContent = snap.displayName;
    this.dom.hudBossTitle.textContent = snap.title;
    this.dom.hudBossPhase.textContent = snap.phaseName;
    this.dom.hudBossHp.textContent = `${snap.currentHealth} / ${snap.maxHealth} HP`;
    this.dom.hudBossBar.style.width = `${pct.toFixed(1)}%`;
    this.dom.hudBossBar.classList.toggle('is-shielded', snap.shieldActive);
    this.dom.hudBoss.classList.toggle('is-paradox', snap.bossId === 'paradox');
    this.dom.hudBoss.classList.toggle('is-axon', snap.bossId === 'axon');

    const statusSuffix =
      (snap.bossId === 'paradox' || (snap.bossId === 'axon' && snap.dimensionalState)) &&
      snap.vulnerableReality &&
      !snap.shieldActive
        ? ` [${snap.vulnerableReality === 'BOTH' ? 'CONVERGED' : `${snap.vulnerableReality} VULNERABLE`}]`
        : '';
    this.dom.hudBossStatus.textContent = `${snap.statusMessage}${statusSuffix}`;
    this.dom.hudBossStatus.classList.toggle('is-exposed', !snap.shieldActive);
    this.dom.hudBossStatus.classList.toggle('is-paradox-dim', snap.bossId === 'paradox');

    const echoSuffix =
      (snap.bossId === 'paradox' || snap.bossId === 'axon') &&
      snap.activeEchoCount &&
      snap.activeEchoCount > 0
        ? ` // ECHOES: ${snap.activeEchoCount}`
        : '';
    if (snap.syncProgressText) {
      this.dom.hudBossObjective.textContent = `${snap.syncProgressText}${echoSuffix}`;
      this.dom.hudBossObjective.classList.remove('hidden');
    } else if (snap.coreOverloadReady) {
      this.dom.hudBossObjective.textContent = '[E] INITIATE CORE OVERLOAD AT CENTRAL TERMINAL';
      this.dom.hudBossObjective.classList.remove('hidden');
    } else if (snap.objectiveText || echoSuffix) {
      this.dom.hudBossObjective.textContent = snap.objectiveText
        ? `OBJECTIVE // ${snap.objectiveText}${echoSuffix}`
        : `CONTINUITY SIGNATURE DETECTED${echoSuffix}`;
      this.dom.hudBossObjective.classList.remove('hidden');
    } else {
      this.dom.hudBossObjective.classList.add('hidden');
    }
    this.dom.hudBoss.classList.remove('hidden');
  }

  private updateReticleTargetHud(
    fixedDt: number,
    origin: { x: number; y: number; z: number },
    yaw: number,
    pitch: number,
    realityMode: RealityMode,
  ): void {
    if (!this.combatSystem || !this.physics.isInitialized) return;
    this.reticleScanAccum += fixedDt;
    if (this.reticleScanAccum < 0.06) return;
    this.reticleScanAccum = 0;

    const dir = computeViewForward(yaw, pitch);
    const hit = this.physics.castCombatRay(origin, dir, 40, realityMode);
    const binding = hit ? this.combatSystem.registry.getBindingByColliderHandle(hit.colliderHandle) : undefined;
    const target = binding ? this.combatSystem.registry.getById(binding.targetId) : undefined;

    if (!target || target.health.isDefeated) {
      this.dom.hudTarget.classList.add('hidden');
      return;
    }

    const hp = Math.ceil(target.health.currentHealth);
    const maxHp = target.health.maxHealth;
    const pct = Math.max(0, Math.min(100, target.health.normalizedHealth * 100));
    const shielded = target.shield?.isActive ?? false;

    this.dom.hudTargetName.textContent = target.displayName;
    this.dom.hudTargetHealth.textContent = `${hp} / ${maxHp} HP`;
    this.dom.hudTargetBar.style.width = `${pct.toFixed(1)}%`;
    this.dom.hudTargetBar.classList.toggle('is-shielded', shielded);

    let tag = '';
    let isDiagTag = false;
    if (shielded) {
      tag = 'STRUCTURAL SHIELD ACTIVE';
    } else if (
      (target.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY' && realityMode === 'RENDERED') ||
      (target.vulnerabilityPolicy === 'RENDERED_ONLY' && realityMode === 'DIAGNOSTIC')
    ) {
      tag = 'REALITY MISMATCH';
    } else if (
      (target instanceof EnemyEntity && target.classId === 'GLITCH_STALKER') ||
      (target.weakPointConfig?.eligibleInDiagnostic && realityMode === 'DIAGNOSTIC')
    ) {
      tag = realityMode === 'DIAGNOSTIC' ? 'DIAGNOSTIC VULNERABILITY' : '';
      isDiagTag = true;
    }

    if (tag) {
      this.dom.hudTargetTag.textContent = tag;
      this.dom.hudTargetTag.classList.toggle('is-diagnostic', isDiagTag);
      this.dom.hudTargetTag.classList.remove('hidden');
    } else {
      this.dom.hudTargetTag.classList.add('hidden');
    }

    this.dom.hudTarget.classList.remove('hidden');
  }

  private triggerRealityFx(cssClass: 'is-sweeping' | 'is-rejected'): void {
    const fx = this.dom.realityFx;
    fx.classList.remove('is-sweeping', 'is-rejected');
    void fx.offsetWidth;
    fx.classList.add(cssClass);
  }

  private showStatusBanner(message: string): void {
    this.clearStatusTimer();
    this.dom.hudWarning.textContent = message;
    this.dom.hudWarning.classList.remove('hidden');
    this.statusTimerId = window.setTimeout(() => {
      this.dom.hudWarning.classList.add('hidden');
      this.statusTimerId = null;
    }, 2200);
  }

  private clearStatusTimer(): void {
    if (this.statusTimerId !== null) {
      window.clearTimeout(this.statusTimerId);
      this.statusTimerId = null;
    }
  }

  private updateUIForState(state: GameState): void {
    this.narrativeManager?.setPaused(state !== 'PLAYING' && state !== 'COMPLETED');
    this.audioManager?.setGameplayPaused(state === 'PAUSED' || state === 'DEFEATED' || state === 'READY');
    this.musicManager?.setPaused(state === 'PAUSED' || state === 'DEFEATED' || state === 'READY');
    this.archivePresentation?.syncPauseView(state === 'PAUSED');
    if (state !== 'PLAYING') {
      this.archivePresentation?.closeHudCard();
    }
    switch (state) {
      case 'READY':
        this.dom.hud.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        this.dom.overlayTitle.textContent = 'AXON: THE LAST ITERATION';
        this.dom.overlaySubtitle.textContent = 'Every escape has happened before.';
        this.dom.startButton.textContent = 'ENTER SIMULATION';
        break;
      case 'PLAYING':
        this.dom.overlay.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.hud.classList.remove('hidden');
    this.dom.hudStatus.textContent = this.playerController?.isGrounded ? 'GROUNDED' : 'AIRBORNE';
    this.updateHealthHud();
    this.updateDashHud();
    this.updateWeaponHud();
    this.updateCampaignHud();
    break;
      case 'PAUSED':
        this.clearStatusTimer();
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.dom.hudTarget.classList.add('hidden');
        this.dom.hudPrompt.classList.add('hidden');
        this.dom.hudWarning.classList.add('hidden');
        this.dom.hudChapterBanner.classList.add('hidden');
        this.dom.hudTutorial.classList.add('hidden');
        this.dom.hud.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        this.dom.overlayTitle.textContent = 'SIMULATION PAUSED';
        this.dom.overlaySubtitle.textContent = 'Pointer lock released. Resume when ready.';
        this.dom.startButton.textContent = 'RESUME SIMULATION';
        break;
      case 'DEFEATED':
        this.clearStatusTimer();
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.input.clearState();
        this.dom.hudTarget.classList.add('hidden');
        this.dom.hudBoss.classList.add('hidden');
        this.dom.hudPrompt.classList.add('hidden');
        this.dom.hudWarning.classList.add('hidden');
        this.dom.hudChapterBanner.classList.add('hidden');
        this.dom.hudTutorial.classList.add('hidden');
        this.dom.hud.classList.add('hidden');
        this.dom.overlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.restartButton.textContent =
          this.defeatedDuringBossId !== null && this.bossManager?.checkpointManager.hasCheckpoint
            ? 'RESTART FROM GUARDIAN CHECKPOINT'
            : this.campaignManager?.checkpoints.hasCheckpoint
              ? 'RESTART FROM CAMPAIGN CHECKPOINT'
              : 'RESTART SIMULATION';
        this.dom.defeatOverlay.classList.remove('hidden');
        break;
      case 'COMPLETED':
        this.clearStatusTimer();
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.input.clearState();
        this.dom.hudTarget.classList.add('hidden');
        this.dom.hudBoss.classList.add('hidden');
        this.dom.hudPrompt.classList.add('hidden');
        this.dom.hudWarning.classList.add('hidden');
        this.dom.hudChapterBanner.classList.add('hidden');
        this.dom.hudTutorial.classList.add('hidden');
        this.dom.hud.classList.add('hidden');
        this.dom.overlay.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.remove('hidden');
        this.endingPresentation?.start();
        break;
      case 'BOOT':
      case 'ERROR':
        this.dom.hud.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        break;
    }
  }

  private updateCampaignHud(): void {
    const snap = this.campaignManager?.getProgressSnapshot();
    if (!snap) return;

    this.dom.hudCampaignChapter.textContent = snap.activeChapterTitle ?? 'CAMPAIGN COMPLETED';

    if (snap.activePrimaryObjective) {
      const progressSuffix =
        snap.activePrimaryObjective.total > 1
          ? ` (${snap.activePrimaryObjective.progress}/${snap.activePrimaryObjective.total})`
          : '';
      this.dom.hudCampaignObjective.textContent = `${snap.activePrimaryObjective.title}${progressSuffix}`;
      this.dom.hudCampaignDetail.textContent = snap.activePrimaryObjective.description;
    } else {
      this.dom.hudCampaignObjective.textContent =
        snap.state === 'COMPLETED' ? 'ITERATION COMPLETE' : 'PROCEED';
      this.dom.hudCampaignDetail.textContent =
        snap.state === 'COMPLETED'
          ? 'Core continuity stabilized.'
          : 'Awaiting next sector objective.';
    }

    const chapterOptCompleted = snap.activeOptionalObjectives.filter(
      (o) => o.state === 'COMPLETED',
    ).length;
    const chapterOptTotal = snap.activeOptionalObjectives.length;
    this.dom.hudCampaignOptional.textContent =
      chapterOptTotal > 0
        ? `OPTIONAL OBJECTIVES: ${chapterOptCompleted}/${chapterOptTotal}`
        : `OPTIONAL OBJECTIVES: ${snap.optionalCompletedCount}/${snap.optionalTotalCount}`;
    this.dom.hudCampaignCheckpoint.textContent = snap.activeCheckpointLabel
      ? `CHECKPOINT: ${snap.activeCheckpointLabel}`
      : 'CHECKPOINT: NONE';

    const banner = snap.activeChapterPresentation;
    if (banner && this.stateMachine.isPlaying()) {
      this.dom.hudChapterBannerEyebrow.textContent = banner.headerLabel;
      this.dom.hudChapterBannerTitle.textContent = banner.title;
      this.dom.hudChapterBannerSub.textContent = banner.subtitle;
      this.dom.hudChapterBanner.classList.remove('hidden');
    } else {
      this.dom.hudChapterBanner.classList.add('hidden');
    }

    const tutorial = snap.activeTutorial;
    if (tutorial && this.stateMachine.isPlaying()) {
      this.dom.hudTutorialTitle.textContent = tutorial.title;
      this.dom.hudTutorialPrompt.textContent = tutorial.prompt;
      this.dom.hudTutorial.classList.remove('hidden');
    } else {
      this.dom.hudTutorial.classList.add('hidden');
    }
  }

  private readonly handleStartClick = (): void => {
    if (this.stateMachine.state !== 'READY' && this.stateMachine.state !== 'PAUSED') return;
    this.dom.startButton.blur();
    void this.audioManager?.initialize().then(() => {
      this.audioManager?.play('ui.button.activate');
      this.voiceAdapter?.preloadPrologue();
      this.musicManager?.preloadStartupEssentials();
      this.musicManager?.reconcile('gesture_unlock');
      void this.audioManager?.resume();
    });
    this.input.requestPointerLock();
  };

  private readonly handleRestartClick = (): void => {
    if (this.stateMachine.state !== 'DEFEATED') return;
    this.dom.restartButton.blur();
    void this.audioManager?.initialize().then(() => {
      this.audioManager?.play('ui.button.activate');
    });
    if (this.defeatedDuringBossId !== null && this.restoreFromBossCheckpoint()) {
      this.input.requestPointerLock();
      return;
    }
    if (!this.restoreFromCampaignCheckpoint()) {
      this.resetSession();
    }
    this.input.requestPointerLock();
  };

  private readonly handleCompleteRestartClick = (): void => {
    if (this.stateMachine.state !== 'COMPLETED') return;
    this.dom.completeRestartButton.blur();
    this.audioManager?.play('ui.button.activate');
    this.resetSession();
    this.stateMachine.transition('READY');
    this.input.requestPointerLock();
  };

  private readonly handleCompleteMenuClick = (): void => {
    if (this.stateMachine.state !== 'COMPLETED') return;
    this.dom.completeMenuButton.blur();
    this.audioManager?.play('ui.button.activate');
    this.resetSession();
    this.stateMachine.transition('READY');
  };

  private readonly handleSensitivityInput = (): void => {
    const val = Number(this.dom.sensitivitySlider.value);
    if (!Number.isFinite(val)) return;
    this.input.setMouseSensitivity(val);
    this.dom.sensitivityValue.textContent = `${val.toFixed(2)}x`;
  };

  private readonly handleSubtitleToggle = (): void => {
    this.subtitleController?.updateSettings({
      enabled: this.dom.subtitleEnabledToggle.checked,
    });
  };

  private readonly handleSubtitleSizeClick = (): void => {
    const current = this.subtitleController?.getSettings().size ?? 'STANDARD';
    const next = current === 'STANDARD' ? 'LARGE' : 'STANDARD';
    this.subtitleController?.updateSettings({ size: next });
    this.dom.subtitleSizeButton.textContent = `SUBTITLE SIZE: ${next}`;
  };
}
