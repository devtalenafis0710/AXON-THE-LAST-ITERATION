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
import { ObjectiveNavigationController } from '../campaign/ObjectiveNavigationController';
import { CAMPAIGN_PUZZLE_DEFINITIONS } from '../campaign/CampaignPuzzleDefinitions';
import { CombatSystem } from '../combat/CombatSystem';
import { EnergyPulseAbility } from '../combat/EnergyPulseAbility';
import { TrainingTarget } from '../combat/TrainingTarget';
import { HealingController } from '../healing/HealingController';
import { RecoveryStationManager } from '../healing/RecoveryStationManager';
import { RecoveryStationVisuals } from '../render/environment/RecoveryStationVisuals';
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
import {
  DEFAULT_DESKTOP_KEYBINDINGS,
  getMovementGroupLabel,
  getPrimaryBindingLabel,
  type DesktopKeybindingMap,
} from '../player/input/KeybindingConfig';
import { DEFAULT_TOUCH_LAYOUT_PROFILE } from '../player/input/TouchLayoutConfig';
import { PlayerController } from '../player/PlayerController';
import { AudioEventRouter } from '../audio/AudioEventRouter';
import { AudioManager } from '../audio/AudioManager';
import { AudioSettingsUIController } from '../audio/AudioSettingsUIController';
import { MusicManager } from '../audio/music/MusicManager';
import { WebAudioVoiceAdapter } from '../audio/WebAudioVoiceAdapter';
import { ArchiveBeaconRenderer } from '../narrative/archives/ArchiveBeaconRenderer';
import { ArchiveInteractionController } from '../narrative/archives/ArchiveInteractionController';
import { ArchivePresentationController } from '../narrative/presentation/ArchivePresentationController';
import {
  CinematicCreditsController,
  type CinematicCreditsDom,
  type CreditsLaunchSource,
} from '../narrative/presentation/CinematicCreditsController';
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
import { UNRENDER_POWER_STATION_DEFINITIONS } from '../reality/UnrenderConfig';
import { UnrenderController } from '../reality/UnrenderController';
import { UnrenderPowerStationManager } from '../reality/UnrenderPowerStationManager';
import { UnrenderPowerStationVisuals } from '../render/environment/UnrenderPowerStationVisuals';
import {
  CAUSALITY_EMERGENCY_STATION_DEF,
  CAUSALITY_EMERGENCY_STATION_ID,
} from '../causality/CausalityConfig';
import { CausalityController } from '../causality/CausalityController';
import { CausalityVisualController } from '../causality/CausalityVisualController';
import { CombatEffectsManager } from '../render/CombatEffectsManager';
import { RendererDeviceViewmodel } from '../render/RendererDeviceViewmodel';
import { RenderSystem } from '../render/RenderSystem';
import { SceneManager } from '../render/SceneManager';
import { CampaignTelemetry } from '../gameplay/CampaignTelemetry';
import type { DifficultyId } from '../gameplay/DifficultyConfig';
import { DifficultyManager } from '../gameplay/DifficultyManager';
import {
  UIScreenController,
  type UIScreenDomElements,
} from '../ui/UIScreenController';
import {
  NotificationController,
  type NotificationPriority,
} from '../ui/hud/NotificationController';
import {
  formatPromptForInputMode,
  formatTutorialForInputMode,
} from '../ui/hud/PromptFormatter';
import {
  MobileControlsOverlay,
  type MobileControlsDom,
} from '../ui/mobile/MobileControlsOverlay';
import {
  TouchLayoutEditor,
  type TouchLayoutEditorDom,
} from '../ui/mobile/TouchLayoutEditor';
import type { UserSettingsSnapshot } from '../ui/UITypes';
import { UserSettingsManager } from '../ui/UserSettingsManager';
import { type GreyboxLabLayout } from '../world/GreyboxLabLayout';
import { PhysicalSystemsManager } from '../world/PhysicalSystemsManager';
import { PhysicalSystemsVisuals } from '../render/environment/PhysicalSystemsVisuals';
import { createWorldLayout } from '../world/WorldLayout';
import { WorldRegionRegistry } from '../world/WorldRegionRegistry';
import type { WorldRegionId } from '../world/WorldTypes';
import { AmmoSupplyManager } from '../weapons/AmmoSupplyManager';
import { AmmoSupplyVisuals } from '../weapons/AmmoSupplyVisuals';
import { WeaponController } from '../weapons/WeaponController';
import { AdaptiveQualityController } from '../performance/AdaptiveQualityController';
import { PerformanceMonitor } from '../performance/PerformanceMonitor';
import type { PerformanceMetricsSnapshot } from '../performance/PerformanceTypes';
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
  readonly hudNavWaypoint?: HTMLElement;
  readonly hudNavArrow?: HTMLElement;
  readonly hudNavLabel?: HTMLElement;
  readonly hudNavDistance?: HTMLElement;
  readonly hudNavHint?: HTMLElement;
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
  readonly hudScopeOverlay?: HTMLElement;
  readonly realityFx: HTMLElement;
  readonly dashFx: HTMLElement;
  readonly damageFx: HTMLElement;
  readonly hudDashState: HTMLElement;
  readonly hudDashBar: HTMLElement;
  readonly hudWeaponName?: HTMLElement;
  readonly hudWeaponAmmo?: HTMLElement;
  readonly hudWeaponState: HTMLElement;
  readonly hudWeaponBar: HTMLElement;
  readonly hudSlotP01?: HTMLElement;
  readonly hudSlotAk47?: HTMLElement;
  readonly hudHealingCard?: HTMLElement;
  readonly hudHealingState?: HTMLElement;
  readonly hudHealingCharges?: HTMLElement;
  readonly hudHealingBar?: HTMLElement;
  readonly hudUnrenderCard?: HTMLElement;
  readonly hudUnrenderState?: HTMLElement;
  readonly hudUnrenderEnergy?: HTMLElement;
  readonly hudUnrenderBar?: HTMLElement;
  readonly hudCausalityCard?: HTMLElement;
  readonly hudCausalityCircuit?: HTMLElement;
  readonly hudCausalityPower?: HTMLElement;
  readonly hudCausalityRoute?: HTMLElement;
  readonly hudCausalityConsequence?: HTMLElement;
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
  readonly uiScreenDom?: UIScreenDomElements;
  readonly mobileControlsDom?: MobileControlsDom;
  readonly touchEditorDom?: TouchLayoutEditorDom;
  readonly cinematicCreditsDom?: CinematicCreditsDom;
  readonly hudBottomLeftLegend?: HTMLElement | null;
  readonly titleInputModeNote?: HTMLElement | null;
  readonly hudDifficultyBadge?: HTMLElement;
  readonly defeatHint?: HTMLElement;
  readonly defeatTitleButton?: HTMLButtonElement;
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
  readonly unrenderController: UnrenderController;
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
  private weaponController: WeaponController | null = null;
  private ammoSupplyManager: AmmoSupplyManager | null = null;
  private ammoSupplyVisuals: AmmoSupplyVisuals | null = null;
  private physicalSystemsManager: PhysicalSystemsManager | null = null;
  private physicalSystemsVisuals: PhysicalSystemsVisuals | null = null;
  private healingController: HealingController | null = null;
  private recoveryStationManager: RecoveryStationManager | null = null;
  private recoveryStationVisuals: RecoveryStationVisuals | null = null;
  private unrenderPowerStationManager: UnrenderPowerStationManager | null = null;
  private unrenderPowerStationVisuals: UnrenderPowerStationVisuals | null = null;
  private causalityVisuals: CausalityVisualController | null = null;
  private causalityController: CausalityController | null = null;
  private enemyManager: EnemyManager | null = null;
  private encounterManager: EncounterManager | null = null;
  private bossManager: BossManager | null = null;
  private regionRegistry: WorldRegionRegistry | null = null;
  private campaignManager: CampaignManager | null = null;
  private objectiveNav: ObjectiveNavigationController | null = null;
  private narrativeManager: NarrativeManager | null = null;
  private archiveInteraction: ArchiveInteractionController | null = null;
  private archiveBeacons: ArchiveBeaconRenderer | null = null;
  private subtitleController: SubtitleController | null = null;
  private archivePresentation: ArchivePresentationController | null = null;
  private endingPresentation: EndingPresentationController | null = null;
  private cinematicCredits: CinematicCreditsController | null = null;
  private audioManager: AudioManager | null = null;
  private audioEventRouter: AudioEventRouter | null = null;
  private audioSettingsUI: AudioSettingsUIController | null = null;
  private voiceAdapter: WebAudioVoiceAdapter | null = null;
  private musicManager: MusicManager | null = null;
  private readonly userSettings = new UserSettingsManager();
  private cachedUserSettings: UserSettingsSnapshot;
  private readonly performanceMonitor = new PerformanceMonitor();
  private readonly adaptiveQuality = new AdaptiveQualityController();
  private readonly difficultyManager = new DifficultyManager();
  private readonly campaignTelemetry: CampaignTelemetry;
  private uiScreenController: UIScreenController | null = null;
  private mobileControls: MobileControlsOverlay | null = null;
  private touchLayoutEditor: TouchLayoutEditor | null = null;
  private readonly notifications: NotificationController;
  private hasStartedSession = false;
  private readonly visitedRegions = new Set<WorldRegionId>();
  private defeatedDuringBossId: BossId | null = null;

  private readonly unsubscribers: Array<() => void> = [];
  private readonly hudTextCache = new WeakMap<HTMLElement, string>();
  private readonly hudWidthCache = new WeakMap<HTMLElement, string>();
  private readonly hudFlagCache = new WeakMap<HTMLElement, Map<string, boolean>>();
  private physicsTimeMsAccum = 0;
  private lastShadowPlayerX = 0;
  private lastShadowPlayerZ = 0;
  private reticleScanAccum = 0;
  private lockedGatePromptActive = false;
  private lastNavArrowTransform = '';
  private disposed = false;

  constructor(dom: EngineUIDom) {
    this.dom = dom;
    this.notifications = new NotificationController(dom.hudWarning);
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

    this.renderSystem = new RenderSystem(dom.canvas, {
      onResize: (width, height) => {
        this.sceneManager.setAspect(width, height);
        this.viewmodel.setAspect(width, height);
      },
      onContextLost: () => {
        if (this.stateMachine.state === 'PLAYING') {
          this.stateMachine.transition('PAUSED');
        }
        this.showStatusBanner('WEBGL CONTEXT LOST // ATTEMPTING RECOVERY...');
      },
      onContextRestored: () => {
        this.applyUserSettings(this.userSettings.getSnapshot());
        this.showStatusBanner('WEBGL CONTEXT RESTORED');
      },
    });
    this.performanceMonitor.attachWebGLContext(this.renderSystem.getWebGLContext());
    this.input = new InputManager(dom.canvas, this.eventBus, Number(dom.sensitivitySlider.value) || 1.0);
    if (dom.mobileControlsDom) {
      this.mobileControls = new MobileControlsOverlay(dom.mobileControlsDom, this.input.touch);
    }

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
    this.unrenderController = new UnrenderController({
      realityManager: this.realityManager,
      eventBus: this.eventBus,
      difficultyId: this.difficultyManager.getSnapshot().activeDifficulty,
    });

    this.loop = new GameLoop(
      {
        onFixedUpdate: (dt) => this.handleFixedUpdate(dt),
        onRender: (alpha, frameDelta) => this.handleRender(alpha, frameDelta),
        isPaused: () => !this.stateMachine.isPlaying(),
      },
      this.timeManager,
    );

    this.cachedUserSettings = this.userSettings.getSnapshot();
    this.bindEvents();
    this.campaignTelemetry = new CampaignTelemetry(
      this.eventBus,
      this.difficultyManager.getSnapshot().activeDifficulty,
    );
    this.initPhase13UI();
    this.applyUserSettings(this.cachedUserSettings);
    this.applyDifficultySnapshot();
  }

  /** Asynchronously initialize Rapier physics, facility, anchors, puzzles, combat, campaign, and enter READY. */
  async init(): Promise<void> {
    try {
      this.uiScreenController?.setLoadingStage('core');
      const worldBundle = createWorldLayout();
      const layout = worldBundle.layout;
      this.layout = layout;
      this.uiScreenController?.setLoadingStage('environment');
      this.sceneManager.buildGreyboxLab(layout, worldBundle);
      this.regionRegistry = new WorldRegionRegistry(worldBundle.regions, this.eventBus);
      const startRegion = this.regionRegistry.updatePlayerPosition(CAMPAIGN_INITIAL_SPAWN);
      if (startRegion.activeRegionId) {
        this.visitedRegions.add(startRegion.activeRegionId);
        this.sceneManager.applyRegionLightingProfile(startRegion.activeRegionId, this.realityManager.mode);
      }
      this.sceneManager.setVisibleRegions(this.regionRegistry.getVisibleRegionSet());

      this.uiScreenController?.setLoadingStage('physics');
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
        () => this.unrenderController.canInteractWithDiagnosticElements(),
        (anchorId) => {
          if (
            anchorId === 'anchor-ch02-foundry-span' &&
            this.causalityController &&
            !this.causalityController.isMainRouteAccessible
          ) {
            return {
              allowed: false,
              reason: 'MAIN FOUNDRY POWER OFFLINE — ACTIVATE POWER TERMINAL',
            };
          }
          return { allowed: true };
        },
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
      this.weaponController = new WeaponController(this.combatSystem, this.eventBus);
      this.ammoSupplyManager = new AmmoSupplyManager(undefined, undefined, this.eventBus);
      this.ammoSupplyVisuals = new AmmoSupplyVisuals(
        this.ammoSupplyManager.stations,
        this.ammoSupplyManager.armoryDisplay,
      );
      this.sceneManager.scene.add(this.ammoSupplyVisuals.group);
      this.physicalSystemsManager = new PhysicalSystemsManager(undefined, this.eventBus);
      this.physicalSystemsVisuals = new PhysicalSystemsVisuals(
        this.physicalSystemsManager.definitions,
      );
      this.sceneManager.scene.add(this.physicalSystemsVisuals.group);

      this.healingController = new HealingController(this.combatSystem.playerHealth, {
        eventBus: this.eventBus,
      });
      this.recoveryStationManager = new RecoveryStationManager(undefined, this.eventBus);
      this.recoveryStationVisuals = new RecoveryStationVisuals(
        this.recoveryStationManager.definitions,
        this.sceneManager.getRealityRegistry(),
      );
      this.sceneManager.scene.add(this.recoveryStationVisuals.group);
      this.causalityVisuals = new CausalityVisualController();
      this.sceneManager.scene.add(this.causalityVisuals.group);
      this.causalityController = new CausalityController({
        physics: this.physics,
        raycaster: this.physics,
        eventBus: this.eventBus,
        visualDriver: this.causalityVisuals,
        objectDriver: this.sceneManager.getAnchorVisualDriver(),
      });
      this.unrenderPowerStationManager = new UnrenderPowerStationManager({
        definitions: [...UNRENDER_POWER_STATION_DEFINITIONS, CAUSALITY_EMERGENCY_STATION_DEF],
        raycaster: this.physics,
        unrenderController: this.unrenderController,
        eventBus: this.eventBus,
        isStationUnlocked: (def) =>
          def.id !== CAUSALITY_EMERGENCY_STATION_ID ||
          (this.causalityController?.isEmergencyRechargeAvailable ?? false),
      });
      this.unrenderPowerStationVisuals = new UnrenderPowerStationVisuals(
        this.unrenderPowerStationManager.getDefinitions(),
        this.sceneManager.getRealityRegistry(),
      );
      this.sceneManager.scene.add(this.unrenderPowerStationVisuals.group);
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
      this.updateHealingHud();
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
          isCausalityMainRouteRestored: () =>
            this.causalityController?.isMainRouteAccessible ?? true,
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
      this.objectiveNav = new ObjectiveNavigationController({
        isTargetDestroyed: (targetId) =>
          this.combatSystem?.registry.getById(targetId)?.health.isDefeated ?? false,
        isTargetShieldActive: (targetId) =>
          this.combatSystem?.registry.getById(targetId)?.shield?.isActive ?? false,
        getAnchorState: (anchorId) => this.anchorManager?.getState(anchorId),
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
        getAvailableCoreInfo: () => this.bossManager?.coreManager.currentAvailableCore ?? null,
        getCoreOverloadPosition: () => this.bossManager?.axonFinalSequence.terminalPos ?? null,
        getCausalityState: () => {
          const cSnap = this.causalityController?.getSnapshot();
          return cSnap
            ? {
                mainRouteRestored: cSnap.mainRouteAccessible,
                circuitRepaired: cSnap.circuitCondition === 'REPAIRED',
              }
            : null;
        },
        getBossGateStatus: (bossId) =>
          this.campaignManager
            ? this.campaignManager.gates.getBossGateStatus(
                bossId,
                this.campaignManager.chapters,
                this.campaignManager.objectives,
                (coreId) => this.bossManager?.coreManager.hasCore(coreId) ?? false,
              )
            : null,
        isBossDefeated: (bossId) => {
          const boss =
            bossId === 'sentinel'
              ? this.bossManager?.sentinel
              : bossId === 'mason'
                ? this.bossManager?.mason
                : bossId === 'paradox'
                  ? this.bossManager?.paradox
                  : this.bossManager?.axon;
          return boss ? boss.fsm.state === 'DEFEATED' || boss.fsm.state === 'COMPLETED' : false;
        },
        hasGuardianCore: (coreId) => this.bossManager?.coreManager.hasCore(coreId) ?? false,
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
      if (this.dom.cinematicCreditsDom) {
        this.cinematicCredits = new CinematicCreditsController(
          this.eventBus,
          this.dom.cinematicCreditsDom,
          {
            onPauseStateChanged: (paused) => {
              this.musicManager?.setPaused(paused);
            },
            onCreditsCompleted: () => {
              this.musicManager?.fadeOutEndingMusic(3.0);
            },
            onReturnToMainMenu: (source) => {
              this.handleCinematicCreditsReturn(source);
            },
            onUiClickSound: () => {
              void this.audioManager?.initialize().then(() => {
                this.audioManager?.play('ui.button.activate');
              });
            },
          },
        );
      }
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
        {
          canAutoAdvanceToCredits: () =>
            !(this.narrativeManager?.getDialogueManager().isPlaying() ?? false),
          onCreditsRequested: () => {
            this.launchCinematicCredits('CAMPAIGN_COMPLETION');
          },
        },
      );

      this.uiScreenController?.setLoadingStage('audio');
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

      this.uiScreenController?.setLoadingStage('campaign');
      this.campaignManager.startCampaign(true);
      this.updateCampaignHud();
      this.applyUserSettings(this.userSettings.getSnapshot());
      this.applyDifficultySnapshot();

      this.input.setRealityToggleHandler(() => {
        this.unrenderController.toggle();
      });
      this.input.setInteractHandler(() => {
        if (this.stateMachine.state === 'COMPLETED') {
          this.endingPresentation?.advanceBeat();
          return;
        }
        const isPlaying = this.stateMachine.isPlaying();
        const isBossActive = this.bossManager?.hasActiveBoss ?? false;
        const currentReality = this.realityManager.mode;

        if (
          this.playerController &&
          this.bossManager?.tryTriggerCoreOverload(
            this.playerController.getCameraPose(),
            currentReality,
            isPlaying,
          ).activated
        ) {
          return;
        }
        if (
          this.weaponController &&
          this.ammoSupplyManager?.tryClaimTargetedArmory(isPlaying, this.weaponController)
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
          this.anchorInteraction.tryInteract(currentReality, isPlaying);
          return;
        }
        if (
          this.causalityController?.targetedTerminal &&
          this.causalityController.activatePowerDistribution(
            currentReality,
            isPlaying,
            isBossActive,
          ).triggered
        ) {
          return;
        }
        if (
          this.physicalSystemsManager?.tryActivateTargeted(
            isPlaying,
            currentReality,
            isBossActive,
            this.weaponController ?? undefined,
          )
        ) {
          return;
        }
        if (
          this.weaponController &&
          this.ammoSupplyManager?.tryUseTargetedSupply(
            isPlaying,
            currentReality,
            isBossActive,
            this.weaponController,
          )
        ) {
          return;
        }
        if (
          this.healingController &&
          this.recoveryStationManager?.tryUseTargeted(
            isPlaying,
            isBossActive,
            this.healingController,
          )
        ) {
          return;
        }
        if (
          this.playerController &&
          this.unrenderPowerStationManager?.tryInteract(
            this.playerController.bodyPosition,
            currentReality,
            isPlaying,
            isBossActive,
          )
        ) {
          return;
        }
        if (this.playerController && isPlaying && this.archiveInteraction) {
          const opened = this.archiveInteraction.tryInteract(
            this.playerController.getCameraPose(),
            currentReality,
          );
          if (opened) {
            return;
          }
        }
        if (this.archivePresentation?.isHudCardOpen()) {
          this.archivePresentation.closeHudCard();
        }
      });
      this.input.setJumpHandler(() => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.playerController?.requestJump(this.stateMachine.isPlaying());
      });
      this.input.setHealHandler(() => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.healingController?.tryStartHeal(this.stateMachine.isPlaying());
      });
      this.input.setPhaseDashHandler(() => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.playerController?.triggerPhaseDash(
          this.input.getMovementAxes(),
          this.stateMachine.isPlaying(),
        );
      });
      this.input.setPrimaryFireHandler(() => {
        if (!this.playerController || !this.combatSystem || !this.weaponController) return;
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        const shot = this.weaponController.triggerPrimaryPress(
          this.playerController.getCameraPose(),
          this.realityManager.mode,
          {
            isPlaying: this.stateMachine.isPlaying(),
            isPointerLocked: this.input.isGameplayInputActive(),
            isDashing: this.playerController.isDashing,
            isHealing: this.healingController?.isHealing ?? false,
          },
        );
        if (shot.fired) {
          this.campaignManager?.notifyPrimaryFire();
        }
      });
      this.input.setPauseHandler(() => {
        if (this.stateMachine.state === 'PLAYING' && this.stateMachine.canTransition('PAUSED')) {
          this.input.exitPointerLock();
          this.stateMachine.transition('PAUSED');
        }
      });
      this.input.setReloadHandler(() => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.weaponController?.requestReload(
          this.stateMachine.isPlaying(),
          this.playerController?.isDashing ?? false,
          this.healingController?.isHealing ?? false,
        );
      });
      this.input.setWeaponSlotHandler((slot) => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.weaponController?.requestSelectSlot(slot, this.stateMachine.isPlaying());
      });
      this.input.setWeaponCycleHandler((direction) => {
        if (this.bossManager?.axonFinalSequence.isActivating) return;
        this.weaponController?.requestCycleWeapon(direction, this.stateMachine.isPlaying());
      });

      this.input.attach();
      this.stateMachine.transition('READY');
      this.uiScreenController?.setLoadingStage('ready');
      this.loop.start();
    } catch (error) {
      this.stateMachine.transition('ERROR');
      const message = error instanceof Error ? error.message : 'Failed to initialize engine';
      this.dom.overlayError.textContent = message;
      this.dom.overlayError.classList.remove('hidden');
      this.uiScreenController?.showLoadingError(message);
      this.eventBus.emit('engine:error', { message, error });
    }
  }

  get worldRegionRegistry(): WorldRegionRegistry | null {
    return this.regionRegistry;
  }

  get campaign(): CampaignManager | null {
    return this.campaignManager;
  }

  getDifficultySnapshot() {
    return this.difficultyManager.getSnapshot();
  }

  getTelemetrySummary() {
    return this.campaignTelemetry.getSummary();
  }

  getPerformanceSnapshot(): PerformanceMetricsSnapshot {
    return this.performanceMonitor.getSnapshot();
  }

  togglePerformanceOverlay(): boolean {
    return this.performanceMonitor.toggleOverlay();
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
    this.notifications.reset();
    this.input.clearState();
    this.dom.dashFx.classList.remove('is-active');
    this.dom.damageFx.classList.remove('is-hit');
    this.dom.hudEncounter.classList.add('hidden');
    this.dom.hudBoss.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');
    this.dom.hudCores.textContent = 'GUARDIAN CORES // 0/3';
    this.dom.hudCores.classList.remove('is-completed');
    this.sceneManager.setDashFovActive(false);
    this.sceneManager.setAimFovDelta(0);
    this.input.setTransientSensitivityMultiplier(1.0);
    this.input.resetCrouchToggle();
    this.dom.hudScopeOverlay?.classList.add('hidden');
    this.dom.hudReticle.classList.remove('is-aiming', 'is-scoped');
    this.dom.hudStatus.classList.remove('is-crouched');
    this.combatEffects.reset();
    this.viewmodel.reset();
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.bossManager?.resetAll();
    this.encounterManager?.resetAll();
    this.enemyProjectiles.clearAll();
    this.combatSystem?.reset();
    this.weaponController?.resetNewCampaign();
    this.ammoSupplyManager?.resetAll();
    this.physicalSystemsManager?.resetAll();
    this.healingController?.reset();
    this.recoveryStationManager?.reset();
    this.unrenderPowerStationManager?.reset();
    this.anchorManager?.resetAll();
    this.puzzleManager?.resetAll();
    this.causalityController?.resetNewCampaign();
    this.unrenderController.resetNewCampaign();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(CAMPAIGN_INITIAL_SPAWN, CAMPAIGN_INITIAL_YAW_RAD);
    this.visitedRegions.clear();
    this.regionRegistry?.reset();
    const startSnap = this.regionRegistry?.updatePlayerPosition(CAMPAIGN_INITIAL_SPAWN);
    if (startSnap?.activeRegionId) {
      this.visitedRegions.add(startSnap.activeRegionId);
      this.sceneManager.applyRegionLightingProfile(startSnap.activeRegionId, 'RENDERED');
    }
    if (this.regionRegistry) {
      this.sceneManager.setVisibleRegions(this.regionRegistry.getVisibleRegionSet());
    }
    this.defeatedDuringBossId = null;
    this.cinematicCredits?.stop(true);
    this.cinematicCredits?.resetCampaignTrigger();
    this.input.setGameplayActionsSuspended(false);
    this.dom.hud.classList.remove('is-ending-fading');
    this.dom.completeOverlay.classList.remove('is-fading-out');
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('cinematic-credits-active', 'is-ending-transition');
    }
    this.performanceMonitor.setOverlayEnabled(
      this.cachedUserSettings.graphics.showPerformanceStats ?? false,
    );
    this.endingPresentation?.reset();
    this.archivePresentation?.reset();
    this.subtitleController?.clear();
    this.narrativeManager?.resetFull();
    this.audioEventRouter?.resetSession();
    this.audioManager?.resetSession(CAMPAIGN_INITIAL_SPAWN, CAMPAIGN_INITIAL_YAW_RAD);
    this.musicManager?.resetFull();
    this.difficultyManager.commitPendingOnSafeBoundary();
    this.applyDifficultySnapshot();
    this.campaignTelemetry.reset(this.difficultyManager.getSnapshot().activeDifficulty);
    this.campaignManager?.resetSession(true);
    this.objectiveNav?.clear();
    this.lockedGatePromptActive = false;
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

    this.notifications.clearActiveAndQueue();
    this.input.clearState();
    this.dom.dashFx.classList.remove('is-active');
    this.dom.damageFx.classList.remove('is-hit');
    this.dom.hudBoss.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');
    this.sceneManager.setDashFovActive(false);
    this.sceneManager.setAimFovDelta(0);
    this.input.setTransientSensitivityMultiplier(1.0);
    this.input.resetCrouchToggle();
    this.dom.hudScopeOverlay?.classList.add('hidden');
    this.dom.hudReticle.classList.remove('is-aiming', 'is-scoped');
    this.dom.hudStatus.classList.remove('is-crouched');
    this.combatEffects.reset();
    this.viewmodel.reset();
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.enemyProjectiles.clearAll();
    this.combatSystem?.playerHealth.reset();
    this.combatSystem?.energyPulse.reset();
    this.healingController?.restoreForCheckpoint(true);

    this.bossManager.restoreCheckpointEncounter();
    const sentinelClearedForBossCk =
      ck.bossId !== 'sentinel' &&
      (this.bossManager.coreManager.hasCore('sentinel-core') ||
        this.bossManager.sentinel.fsm.state === 'DEFEATED');
    this.weaponController?.restoreForCheckpoint(sentinelClearedForBossCk);
    this.ammoSupplyManager?.resetCooldownsForCheckpoint(
      sentinelClearedForBossCk,
      this.weaponController?.inventory.hasWeapon('aether-ak47') ?? false,
    );
    const coreCount = this.bossManager.coreManager.getCollectedCores().length;
    this.dom.hudCores.textContent = `GUARDIAN CORES // ${coreCount}/3`;
    this.dom.hudCores.classList.toggle('is-completed', coreCount >= 3);

    this.unrenderPowerStationManager?.reset();
    this.causalityController?.reconcileAfterCheckpointRestore();
    this.unrenderController.restoreForBossRetry();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(ck.safePlayerPosition, ck.safePlayerYaw);
    this.regionRegistry?.updatePlayerPosition(ck.safePlayerPosition);
    if (this.regionRegistry) {
      const ckRegion = this.regionRegistry.getActiveRegionId();
      if (ckRegion) {
        this.sceneManager.applyRegionLightingProfile(ckRegion, 'RENDERED');
      }
      this.sceneManager.setVisibleRegions(this.regionRegistry.getVisibleRegionSet());
    }
    this.defeatedDuringBossId = null;
    this.archivePresentation?.closeHudCard();
    this.narrativeManager?.resetForBossCheckpoint(ck.bossId);
    this.audioManager?.resetForBossCheckpoint(
      ck.bossId,
      this.regionRegistry?.getSnapshot().activeRegionId ?? 'awakening-sector',
      ck.safePlayerPosition,
      ck.safePlayerYaw,
    );
    this.difficultyManager.commitPendingOnSafeBoundary();
    this.applyDifficultySnapshot();
    this.campaignTelemetry.recordCheckpointRestore();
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

    this.notifications.clearActiveAndQueue();
    this.input.clearState();
    this.dom.dashFx.classList.remove('is-active');
    this.dom.damageFx.classList.remove('is-hit');
    this.dom.hudBoss.classList.add('hidden');
    this.dom.hudTarget.classList.add('hidden');
    this.sceneManager.setDashFovActive(false);
    this.sceneManager.setAimFovDelta(0);
    this.input.setTransientSensitivityMultiplier(1.0);
    this.input.resetCrouchToggle();
    this.dom.hudScopeOverlay?.classList.add('hidden');
    this.dom.hudReticle.classList.remove('is-aiming', 'is-scoped');
    this.dom.hudStatus.classList.remove('is-crouched');
    this.combatEffects.reset();
    this.viewmodel.reset();
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.encounterManager?.resetActiveEncounters();
    this.enemyProjectiles.clearAll();
    this.combatSystem?.playerHealth.reset();
    this.combatSystem?.energyPulse.reset();
    this.healingController?.restoreForCheckpoint(false);
    const sentinelClearedForCampaignCk =
      ck.chapterId === 'chapter-02' ||
      ck.chapterId === 'chapter-03' ||
      ck.chapterId === 'chapter-04' ||
      (this.bossManager?.coreManager.hasCore('sentinel-core') ?? false) ||
      this.bossManager?.sentinel.fsm.state === 'DEFEATED';
    this.weaponController?.restoreForCheckpoint(sentinelClearedForCampaignCk);
    this.ammoSupplyManager?.resetCooldownsForCheckpoint(
      sentinelClearedForCampaignCk,
      this.weaponController?.inventory.hasWeapon('aether-ak47') ?? false,
    );

    this.unrenderPowerStationManager?.reset();
    this.causalityController?.reconcileAfterCheckpointRestore();
    this.unrenderController.restoreForCampaignCheckpoint();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(ck.safePosition, ck.safeYawRad);
    this.regionRegistry?.updatePlayerPosition(ck.safePosition);
    if (this.regionRegistry) {
      const ckRegion = this.regionRegistry.getActiveRegionId();
      if (ckRegion) {
        this.sceneManager.applyRegionLightingProfile(ckRegion, 'RENDERED');
      }
      this.sceneManager.setVisibleRegions(this.regionRegistry.getVisibleRegionSet());
    }
    this.defeatedDuringBossId = null;
    this.archivePresentation?.closeHudCard();
    this.audioManager?.resetForCampaignCheckpoint(
      this.regionRegistry?.getSnapshot().activeRegionId ?? 'awakening-sector',
      ck.safePosition,
      ck.safeYawRad,
    );
    this.difficultyManager.commitPendingOnSafeBoundary();
    this.applyDifficultySnapshot();
    this.campaignTelemetry.recordCheckpointRestore();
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

    this.notifications.reset();
    this.loop.stop();
    this.input.setRealityToggleHandler(undefined);
    this.input.setInteractHandler(undefined);
    this.input.setJumpHandler(undefined);
    this.input.setHealHandler(undefined);
    this.input.setPhaseDashHandler(undefined);
    this.input.setPrimaryFireHandler(undefined);
    this.input.setReloadHandler(undefined);
    this.input.setWeaponSlotHandler(undefined);
    this.input.setWeaponCycleHandler(undefined);
    this.input.setPauseHandler(undefined);
    this.input.detach();
    this.mobileControls?.dispose();
    this.mobileControls = null;
    this.touchLayoutEditor?.dispose();
    this.touchLayoutEditor = null;

    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    this.dom.startButton.removeEventListener('click', this.handleStartClick);
    this.dom.restartButton.removeEventListener('click', this.handleRestartClick);
    this.dom.defeatTitleButton?.removeEventListener('click', this.handleDefeatTitleClick);
    this.dom.completeRestartButton.removeEventListener('click', this.handleCompleteRestartClick);
    this.dom.completeMenuButton.removeEventListener('click', this.handleCompleteMenuClick);
    this.dom.sensitivitySlider.removeEventListener('input', this.handleSensitivityInput);
    this.dom.subtitleEnabledToggle.removeEventListener('change', this.handleSubtitleToggle);
    this.dom.subtitleSizeButton.removeEventListener('click', this.handleSubtitleSizeClick);
    window.removeEventListener('keydown', this.handleWindowKeyDown);
    window.removeEventListener('resize', this.handleViewportResize);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.uiScreenController?.dispose();
    this.uiScreenController = null;
    this.campaignTelemetry.dispose();

    this.audioSettingsUI?.dispose();
    this.musicManager?.dispose();
    this.musicManager = null;
    this.audioEventRouter?.dispose();
    this.audioManager?.dispose();
    this.cinematicCredits?.dispose();
    this.cinematicCredits = null;
    this.endingPresentation?.dispose();
    this.archivePresentation?.dispose();
    this.subtitleController?.dispose();
    this.archiveBeacons?.dispose();
    this.narrativeManager?.dispose();
    this.objectiveNav?.clear();
    this.objectiveNav = null;
    this.campaignManager?.dispose();
    this.encounterManager?.dispose();
    this.bossManager?.dispose();
    this.enemyManager?.dispose();
    this.enemyProjectiles.dispose();
    this.enemyVisualFactory.dispose();
    this.healingController?.dispose();
    this.recoveryStationVisuals?.dispose();
    this.unrenderPowerStationVisuals?.dispose();
    this.causalityController?.dispose();
    this.ammoSupplyVisuals?.dispose();
    this.physicalSystemsVisuals?.dispose();
    this.combatSystem?.dispose();
    this.puzzleManager?.dispose();
    this.physics.dispose();
    this.combatEffects.dispose();
    this.viewmodel.dispose();
    this.sceneManager.dispose();
    this.renderSystem.dispose();
    this.performanceMonitor.dispose();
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
    if (!this.dom.uiScreenDom) {
      this.dom.startButton.addEventListener('click', this.handleStartClick);
    }
    this.dom.restartButton.addEventListener('click', this.handleRestartClick);
    this.dom.defeatTitleButton?.addEventListener('click', this.handleDefeatTitleClick);
    this.dom.completeRestartButton.addEventListener('click', this.handleCompleteRestartClick);
    this.dom.completeMenuButton.addEventListener('click', this.handleCompleteMenuClick);
    this.dom.sensitivitySlider.addEventListener('input', this.handleSensitivityInput);
    this.dom.subtitleEnabledToggle.addEventListener('change', this.handleSubtitleToggle);
    this.dom.subtitleSizeButton.addEventListener('click', this.handleSubtitleSizeClick);
    window.addEventListener('keydown', this.handleWindowKeyDown);
    window.addEventListener('resize', this.handleViewportResize);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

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
        } else if (
          this.stateMachine.state === 'PLAYING' &&
          !this.input.isTouchModeActive()
        ) {
          this.stateMachine.transition('PAUSED');
        }
      }),
      this.eventBus.on('input:modeChanged', ({ to }) => {
        this.syncInputModePresentation(to);
      }),
      this.eventBus.on('player:grounded', ({ grounded }) => {
        if (!this.playerController?.isCrouched) {
          this.dom.hudStatus.textContent = grounded ? 'GROUNDED' : 'AIRBORNE';
        }
      }),
      this.eventBus.on('player:jumped', () => {
        this.dom.hudStatus.textContent = 'AIRBORNE';
        this.dom.hudStatus.classList.remove('is-crouched');
        this.viewmodel.triggerJumpTakeoff();
      }),
      this.eventBus.on('player:landed', () => {
        this.dom.hudStatus.textContent = this.playerController?.isCrouched ? 'CROUCHED' : 'GROUNDED';
      }),
      this.eventBus.on('player:crouchChanged', ({ crouched }) => {
        this.dom.hudStatus.textContent = crouched
          ? 'CROUCHED'
          : this.playerController?.isGrounded
            ? 'GROUNDED'
            : 'AIRBORNE';
        this.dom.hudStatus.classList.toggle('is-crouched', crouched);
      }),
      this.eventBus.on('player:standBlocked', () => {
        this.showStatusBanner('LOW CLEARANCE — REMAIN CROUCHED', 'CRITICAL', 'stand-blocked');
      }),
      this.eventBus.on('weapon:fired', ({ weaponId }) => {
        const profile = this.weaponController?.activeProfile;
        this.viewmodel.triggerWeaponRecoil(
          profile?.recoilKick ?? 0.052,
          profile?.recoilPitch ?? 0.072,
          weaponId,
        );
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:empty', ({ reserveRemaining }) => {
        this.showStatusBanner(
          reserveRemaining > 0
            ? this.formatPrompt('MAGAZINE EMPTY — [R] TO RELOAD')
            : this.formatPrompt('OUT OF AMMUNITION — RESUPPLY IN RENDERED MODE [Q]'),
          'HIGH',
          'weapon-empty',
        );
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:reloadStarted', ({ weaponId }) => {
        const label = weaponId === 'aether-ak47' ? 'AETHER AK-47' : 'AETHER P-01';
        this.showStatusBanner(`RELOADING ${label}...`, 'LOW', 'weapon-reload');
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:reloadCompleted', () => {
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:reloadCancelled', () => {
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:switched', ({ toWeaponId }) => {
        this.viewmodel.setActiveWeapon(toWeaponId);
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:ammoChanged', () => {
        this.updateWeaponHud();
      }),
      this.eventBus.on('weapon:unlocked', ({ displayName }) => {
        this.ammoSupplyManager?.markArmoryClaimed();
        this.showStatusBanner(
          `NEW WEAPON ACQUIRED // ${displayName} — PRESS [1] P-01 / [2] AK-47 / [WHEEL]`,
        );
        this.updateWeaponHud();
      }),
      this.eventBus.on('ammo:pickedUp', ({ handgunAdded, rifleAdded }) => {
        const parts: string[] = [];
        if (handgunAdded > 0) parts.push(`+${handgunAdded} P-01`);
        if (rifleAdded > 0) parts.push(`+${rifleAdded} AK-47`);
        this.showStatusBanner(`AMMUNITION RESUPPLIED // ${parts.join(' / ')}`);
        this.updateWeaponHud();
      }),
      this.eventBus.on('terminal:activated', ({ effectDescription }) => {
        this.showStatusBanner(`PHYSICAL TERMINAL ONLINE // ${effectDescription.toUpperCase()}`);
        this.updateWeaponHud();
      }),
      this.eventBus.on('healing:started', () => {
        this.showStatusBanner('VITALITY RECOVERY // STABILIZING...');
        this.updateHealingHud();
      }),
      this.eventBus.on('healing:completed', ({ restoredHealth }) => {
        if (restoredHealth > 0) {
          this.showStatusBanner(`VITALITY RESTORED (+${Math.round(restoredHealth)} HP)`);
        }
        this.updateHealthHud();
        this.updateHealingHud();
      }),
      this.eventBus.on('healing:interrupted', ({ reason }) => {
        const label = reason === 'damage' ? 'IMPACT' : reason === 'phase_dash' ? 'PHASE DASH' : 'CANCELLED';
        this.showStatusBanner(`VITALITY RECOVERY INTERRUPTED // ${label}`);
        this.updateHealingHud();
      }),
      this.eventBus.on('healing:chargesChanged', () => {
        this.updateHealingHud();
      }),
      this.eventBus.on('healing:stationRefilled', ({ stationId, charges, maxCharges }) => {
        this.recoveryStationVisuals?.triggerRefillFeedback(stationId);
        this.showStatusBanner(`RECOVERY CHARGES RESTORED (${charges} / ${maxCharges})`);
        this.updateHealingHud();
      }),
      this.eventBus.on('reality:changed', ({ to }) => {
        this.physics.setActiveReality(to);
        this.sceneManager.applyRealityMode(to, true);
        this.updateRealityHud(to);
        this.triggerRealityFx('is-sweeping');
      }),
      this.eventBus.on('reality:transitionRejected', ({ reason }) => {
        this.showStatusBanner(reason, 'CRITICAL', 'reality-rejected');
        this.triggerRealityFx('is-rejected');
      }),
      this.eventBus.on('unrender:lowEnergy', () => {
        this.showStatusBanner('UNRENDER ENERGY LOW (<= 25%)', 'NORMAL', 'unrender-low');
      }),
      this.eventBus.on('unrender:criticalEnergy', () => {
        this.showStatusBanner('UNRENDER ENERGY CRITICAL (<= 10%)', 'CRITICAL', 'unrender-critical');
      }),
      this.eventBus.on('unrender:depleted', ({ safeReturnPending }) => {
        if (!safeReturnPending) {
          this.showStatusBanner('UNRENDER DEPLETED — RETURNED TO RENDERED REALITY', 'HIGH', 'unrender-depleted');
        }
      }),
      this.eventBus.on('unrender:safeReturnPending', ({ reason }) => {
        this.showStatusBanner(reason, 'CRITICAL', 'unrender-safe-return');
      }),
      this.eventBus.on('unrender:safeReturnCompleted', () => {
        this.showStatusBanner('CLEARANCE CONFIRMED — UNRENDER DEPLETED', 'HIGH', 'unrender-cleared');
      }),
      this.eventBus.on('unrender:rechargeStarted', ({ durationSeconds }) => {
        this.showStatusBanner(`RECHARGING UNRENDER (${durationSeconds.toFixed(1)}s)...`, 'LOW', 'unrender-recharge');
      }),
      this.eventBus.on('unrender:rechargeCompleted', ({ stationId }) => {
        this.unrenderPowerStationVisuals?.triggerRechargePulse(stationId);
        this.showStatusBanner('UNRENDER ENERGY RESTORED (100%)', 'NORMAL', 'unrender-full');
      }),
      this.eventBus.on('unrender:rechargeCancelled', () => {
        this.showStatusBanner('UNRENDER RECHARGE INTERRUPTED', 'NORMAL', 'unrender-cancelled');
      }),
      this.eventBus.on('causality:powerIsolated', () => {
        this.showStatusBanner('MAIN CIRCUIT ISOLATED — MAINTENANCE ROUTE OPEN', 'HIGH', 'causality-isolated');
      }),
      this.eventBus.on('causality:circuitResolved', ({ source }) => {
        if (source === 'ANCHOR_REPAIR') {
          this.showStatusBanner(
            this.formatPrompt('CIRCUIT REPAIRED — ACTIVATE POWER TERMINAL [E]'),
            'HIGH',
            'causality-repaired',
          );
        }
      }),
      this.eventBus.on('causality:objectiveResolved', ({ outcome }) => {
        if (outcome === 'STABLE_RESTORATION') {
          this.showStatusBanner('FOUNDRY POWER RESTORED — MAIN ROUTE UNLOCKED', 'HIGH', 'causality-restored');
        }
      }),
      this.eventBus.on('causality:stateChanged', () => {
        this.updateCausalityHud();
      }),
      this.eventBus.on('unrender:emergencySurge', ({ amount, source }) => {
        if (source === 'BOSS_EMERGENCY_CAPACITOR') {
          this.showStatusBanner(`SUIT CAPACITOR EMERGENCY SURGE (+${Math.round(amount)}% UNRENDER)`);
        }
      }),
      this.eventBus.on('dash:started', () => {
        this.unrenderPowerStationManager?.cancelChannel('PHASE_DASH');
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
      this.eventBus.on('combat:pulseFired', ({ origin, impactPoint, weaponId }) => {
        if (!weaponId) {
          this.viewmodel.triggerPulseRecoil();
        }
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
          this.showStatusBanner('WEAK POINT CRITICAL', 'LOW', 'weak-point');
        }
      }),
      this.eventBus.on('combat:damageBlocked', (result) => {
        this.combatEffects.spawnImpact(result.impactPoint, result.outcome);
        if (result.outcome === 'SHIELD_BLOCKED') {
          this.showStatusBanner('SHIELD ACTIVE', 'NORMAL', 'shield-blocked');
        } else if (result.outcome === 'REALITY_BLOCKED') {
          this.showStatusBanner('REALITY MISMATCH', 'NORMAL', 'reality-blocked');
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
      this.eventBus.on('boss:phaseChanged', ({ bossId, toPhase, phaseName }) => {
        this.unrenderController.notifyBossPhaseTransition(bossId, toPhase);
        this.showStatusBanner(`SECURITY ESCALATION // ${phaseName}`);
      }),
      this.eventBus.on('boss:shieldChanged', ({ active }) => {
        if (!active) {
          this.showStatusBanner('STRUCTURAL PROTECTION DISABLED // CORE EXPOSED');
        }
      }),
      this.eventBus.on('boss:defeated', ({ bossId, displayName }) => {
        this.difficultyManager.commitPendingOnSafeBoundary();
        this.applyDifficultySnapshot();
        if (bossId === 'sentinel') {
          this.ammoSupplyManager?.setSentinelDefeated(
            true,
            this.weaponController?.inventory.hasWeapon('aether-ak47') ?? false,
          );
          this.showStatusBanner(
            'GUARDIAN OF ACCESS DEACTIVATED // SECURITY ARMORY AUTHORIZED — CLAIM AETHER AK-47',
          );
        } else {
          this.showStatusBanner(`${displayName} // GUARDIAN NEUTRALIZED`);
        }
      }),
      this.eventBus.on('guardianCore:collected', ({ coreId, displayName }) => {
        if (coreId === 'sentinel-core' && !this.weaponController?.inventory.hasWeapon('aether-ak47')) {
          this.weaponController?.unlockRifle('SENTINEL_FALLBACK');
        }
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
        this.showStatusBanner(
          this.formatPrompt('CORE OVERLOAD READY — [E] INITIATE'),
          'HIGH',
          'core-overload-ready',
        );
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
          this.setHudFlag(this.dom.hudPrompt, 'hidden', true);
          this.setHudFlag(this.dom.hudPrompt, 'is-locked', false);
          this.setHudFlag(this.dom.hudReticle, 'is-anchor-targeted', false);
          this.mobileControls?.setInteractContext(false, 'ACT');
          return;
        }
        const formatted = this.formatPrompt(target.prompt);
        this.setHudText(this.dom.hudPrompt, formatted);
        this.setHudFlag(this.dom.hudPrompt, 'hidden', false);
        this.setHudFlag(this.dom.hudPrompt, 'is-locked', !target.canActivate);
        this.setHudFlag(this.dom.hudReticle, 'is-anchor-targeted', target.canActivate);
        this.mobileControls?.setInteractContext(target.canActivate, target.canActivate ? 'ACT' : 'LOCKED');
      }),
      this.eventBus.on('anchor:actionCompleted', ({ anchorId, actionType }) => {
        const pos = this.anchorManager?.getAnchor(anchorId)?.definition.position;
        if (pos) {
          this.combatEffects.spawnPulseRing(
            pos,
            actionType === 'MATERIALIZE' ? 0x48d7f2 : actionType === 'UNLOCK' ? 0xf3b45b : 0xa78bfa,
            3.6,
          );
        }
        if (actionType === 'MATERIALIZE') {
          this.showStatusBanner('STRUCTURE MATERIALIZED', 'NORMAL', 'anchor-materialize');
        } else if (actionType === 'UNLOCK') {
          this.showStatusBanner('PATHWAY UNLOCKED', 'NORMAL', 'anchor-unlock');
        } else if (actionType === 'TRANSLATE') {
          this.showStatusBanner('STRUCTURE REPOSITIONED', 'NORMAL', 'anchor-translate');
        }
      }),
      this.eventBus.on('anchor:activationRejected', ({ reason }) => {
        this.showStatusBanner(reason, 'CRITICAL', 'anchor-rejected');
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
        if (this.regionRegistry) {
          this.sceneManager.setVisibleRegions(this.regionRegistry.getVisibleRegionSet());
        }
        if (this.stateMachine.isPlaying()) {
          this.showStatusBanner(displayName.toUpperCase());
        }
      }),
      this.eventBus.on('campaign:checkpointCreated', ({ label }) => {
        if (this.stateMachine.isPlaying()) {
          this.showStatusBanner(`CHECKPOINT SAVED // ${label.toUpperCase()}`);
        }
      }),
      this.eventBus.on('campaign:gateAuthorized', ({ gateId, bossId }) => {
        if (!this.stateMachine.isPlaying()) return;
        const chamberLabel =
          bossId === 'sentinel'
            ? 'GUARDIAN CHAMBER 01 UNLOCKED (NORTH)'
            : bossId === 'mason'
              ? 'GUARDIAN CHAMBER 02 UNLOCKED (NORTH)'
              : bossId === 'paradox'
                ? 'GUARDIAN CHAMBER 03 UNLOCKED (NORTH)'
                : 'CENTRAL CORE CHAMBER UNLOCKED (NORTH)';
        this.notifications.notify({
          key: `gate-authorized-${gateId}`,
          message: `ACCESS GRANTED — ${chamberLabel}`,
          priority: 'HIGH',
          durationMs: 4200,
          cooldownMs: 4000,
        });
      }),
    );
  }

  private handleFixedUpdate(fixedDt: number): void {
    if (!this.playerController || !this.combatSystem || !this.stateMachine.isPlaying()) return;
    const simStartMs = performance.now();
    const axes = this.input.getMovementAxes();
    const sprinting = this.input.isSprinting();
    this.playerController.setCrouchDesired(this.input.isCrouchDesired());
    const aimSpeedMult = this.weaponController
      ? this.weaponController.aim.getMoveSpeedMultiplier(this.weaponController.activeProfile)
      : 1.0;
    this.playerController.step(fixedDt, axes, sprinting, aimSpeedMult);
    if (sprinting && !this.playerController.isCrouched && (axes.forward !== 0 || axes.right !== 0)) {
      this.campaignManager?.notifySprint();
    }
    this.energyPulse.update(fixedDt);
    this.healingController?.update(fixedDt, true);
    this.anchorManager?.update(fixedDt);

    const bodyPos = this.playerController.bodyPosition;
    const camPose = this.playerController.getCameraPose();
    const realityMode = this.realityManager.mode;
    const a11y = this.cachedUserSettings.accessibility;

    // Update two-weapon state machine (reload, ADS, switch timing, frame-rate-independent auto-fire)
    if (this.weaponController) {
      const autoShot = this.weaponController.update({
        deltaSeconds: fixedDt,
        isPlaying: true,
        isPointerLocked: this.input.isGameplayInputActive(),
        isPlayerAlive: !this.combatSystem.playerHealth.isDefeated,
        isDashing: this.playerController.isDashing,
        isHealing: this.healingController?.isHealing ?? false,
        primaryFireHeld:
          this.input.isPrimaryFireHeld() && !(this.bossManager?.axonFinalSequence.isActivating ?? false),
        aimHeld:
          this.input.isAimHeld() && !(this.bossManager?.axonFinalSequence.isActivating ?? false),
        reducedMotion: a11y.reducedMotion,
        camera: camPose,
        currentReality: realityMode,
      });
      if (autoShot?.fired) {
        this.campaignManager?.notifyPrimaryFire();
      }
      this.input.setTransientSensitivityMultiplier(
        this.weaponController.aim.getSensitivityMultiplier(this.weaponController.activeProfile),
      );
      this.sceneManager.setAimFovDelta(
        this.weaponController.aim.computeFovDelta(
          this.sceneManager.getBaseFov(),
          this.weaponController.activeProfile,
          a11y.reducedMotion,
        ),
      );
    }

    // Non-missable SENTINEL reward fallback if NK-07 exits SENTINEL chamber without clicking the display
    if (
      this.bossManager?.sentinel.fsm.state === 'DEFEATED' &&
      bodyPos.z < -53.0 &&
      this.weaponController &&
      !this.weaponController.inventory.hasWeapon('aether-ak47')
    ) {
      this.weaponController.unlockRifle('SENTINEL_FALLBACK');
    }

    // Keep directional shadow frustum anchored around NK-07 across all five campaign sectors
    this.sceneManager.updateShadowAnchor(bodyPos);

    this.regionRegistry?.updatePlayerPosition(bodyPos);
    this.puzzleManager?.checkPlayerPosition(bodyPos);
    this.encounterManager?.checkPlayerPosition(bodyPos);
    this.campaignManager?.updateFixed(fixedDt, false);
    this.campaignTelemetry.update(fixedDt);
    this.narrativeManager?.update(fixedDt);
    this.subtitleController?.update(fixedDt);
    this.archivePresentation?.update(fixedDt);
    this.bossManager?.tryTriggerArenaEntry(bodyPos, () => ({
      playerMaxHealth: this.combatSystem?.playerHealth.maxHealth ?? 100,
      currentReality: realityMode,
      completedEncounterIds: [...(this.encounterManager?.getCompletedEncounterIds() ?? [])],
      completedPuzzleIds: [
        CALIBRATION_SEQUENCE_01_PUZZLE.id,
        ...CAMPAIGN_PUZZLE_DEFINITIONS.map((p) => p.id),
      ].filter((id) => this.puzzleManager?.getPuzzleState(id) === 'COMPLETED'),
      activatedEnvironmentAnchorIds: [],
      collectedCoreIds: this.bossManager?.coreManager.getCollectedCores() ?? [],
    }));
    this.bossManager?.updateFixed(fixedDt, bodyPos, camPose.position, realityMode, true);
    this.enemyManager?.updateFixed(
      fixedDt,
      camPose.position,
      bodyPos,
      realityMode,
      true,
      this.playerController.isCrouched,
    );
    this.enemyProjectiles.update(fixedDt, this.physics, this.combatSystem, realityMode);
    this.ammoSupplyManager?.updateCooldowns(fixedDt, true);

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
      for (const enemy of this.enemyManager?.getEnemyValues() ?? []) {
        if (!enemy.isDead) {
          this.audioManager.updateOwnerPosition(`enemy:${enemy.id}`, enemy.position);
        }
      }
      this.audioManager.update(fixedDt);
      this.musicManager?.update(fixedDt);
    }

    this.anchorInteraction?.update(camPose, realityMode, true);
    const isBossActive = this.bossManager?.hasActiveBoss ?? false;
    this.unrenderController.update(fixedDt, {
      isPlaying: true,
      isBossActive,
      hasRemainingDiagnosticBossObjective: isBossActive,
    });
    const postUnrenderReality = this.realityManager.mode;
    this.unrenderPowerStationManager?.updateChannel(
      fixedDt,
      bodyPos,
      postUnrenderReality,
      true,
      isBossActive,
    );
    const unrenderStationTarget =
      this.unrenderPowerStationManager?.updateTargeting(
        camPose,
        postUnrenderReality,
        true,
        isBossActive,
      ) ?? null;
    this.causalityController?.update(fixedDt);
    const causalityTarget =
      this.causalityController?.updateTarget(camPose, postUnrenderReality, true, isBossActive) ??
      null;
    const supplyTargets = this.weaponController
      ? this.ammoSupplyManager?.updateTargets(
          camPose,
          postUnrenderReality,
          isBossActive,
          this.weaponController,
        ) ?? { armory: null, supply: null }
      : { armory: null, supply: null };
    const terminalTarget =
      this.physicalSystemsManager?.updateTarget(camPose, postUnrenderReality, isBossActive) ?? null;
    const stationTarget = this.healingController
      ? this.recoveryStationManager?.updateTarget(
          camPose,
          isBossActive,
          this.healingController,
        ) ?? null
      : null;
    const archivePrompt = this.archiveInteraction?.update(camPose, postUnrenderReality) ?? null;
    const overloadPrompt =
      this.bossManager?.getCoreOverloadInteractPrompt(camPose, postUnrenderReality, true) ?? null;
    const corePrompt = this.bossManager?.getCoreInteractPrompt(bodyPos) ?? null;

    let nextPromptText: string | null = null;
    let promptLocked = false;
    let reticleTargeted = false;

    if (overloadPrompt) {
      nextPromptText = overloadPrompt;
      reticleTargeted = true;
    } else if (supplyTargets.armory) {
      nextPromptText = supplyTargets.armory.prompt;
      reticleTargeted = true;
    } else if (corePrompt && !this.anchorInteraction?.targetedAnchor) {
      nextPromptText = corePrompt;
      reticleTargeted = true;
    } else if (!this.anchorInteraction?.targetedAnchor && causalityTarget) {
      nextPromptText = causalityTarget.prompt;
      promptLocked = !causalityTarget.canInteract;
      reticleTargeted = causalityTarget.canInteract;
    } else if (!this.anchorInteraction?.targetedAnchor && terminalTarget) {
      nextPromptText = terminalTarget.prompt;
      promptLocked = !terminalTarget.canUse;
      reticleTargeted = terminalTarget.canUse;
    } else if (!this.anchorInteraction?.targetedAnchor && supplyTargets.supply) {
      nextPromptText = supplyTargets.supply.prompt;
      promptLocked = !supplyTargets.supply.canUse;
      reticleTargeted = supplyTargets.supply.canUse;
    } else if (!this.anchorInteraction?.targetedAnchor && stationTarget) {
      nextPromptText = stationTarget.prompt;
      promptLocked = !stationTarget.canUse;
      reticleTargeted = stationTarget.canUse;
    } else if (!this.anchorInteraction?.targetedAnchor && unrenderStationTarget) {
      nextPromptText = unrenderStationTarget.statusMessage;
      promptLocked = !unrenderStationTarget.canInteract;
      reticleTargeted = unrenderStationTarget.canInteract;
    } else if (!this.anchorInteraction?.targetedAnchor && archivePrompt?.visible) {
      nextPromptText = archivePrompt.alreadyDiscovered
        ? `[E] REPLAY ARCHIVE // ${archivePrompt.title}`
        : `[E] ACCESS ARCHIVE // ${archivePrompt.title}`;
      reticleTargeted = true;
    }

    if (nextPromptText) {
      this.lockedGatePromptActive = false;
      this.setHudText(this.dom.hudPrompt, this.formatPrompt(nextPromptText));
      this.setHudFlag(this.dom.hudPrompt, 'hidden', false);
      this.setHudFlag(this.dom.hudPrompt, 'is-locked', promptLocked);
      this.setHudFlag(this.dom.hudReticle, 'is-anchor-targeted', reticleTargeted);
      this.mobileControls?.setInteractContext(!promptLocked, promptLocked ? 'LOCKED' : 'ACT');
    } else if (!this.anchorInteraction?.targetedAnchor) {
      this.mobileControls?.setInteractContext(false, 'ACT');
    } else {
      this.lockedGatePromptActive = false;
    }
    this.mobileControls?.syncAbilityStatus({
      unrenderActive: this.realityManager.mode === 'DIAGNOSTIC',
      unrenderPercent: this.unrenderController.getSnapshot().normalizedEnergy * 100,
      dashReady: this.phaseDash.state === 'READY',
      healCharges: this.healingController?.remainingCharges ?? 0,
      hasSecondWeapon: this.weaponController?.inventory.hasWeapon('aether-ak47') ?? false,
      sprintButtonVisible: this.input.touch.getSprintMode() === 'HOLD_BUTTON',
    });
    this.updateBossHud();
    this.updateCampaignHud();

    const gateAlert = this.objectiveNav?.getSnapshot().lockedGateAlert ?? null;
    if (gateAlert) {
      this.notifications.notify({
        key: `gate-locked-${gateAlert.gateId}`,
        message: this.formatPrompt(gateAlert.notificationMessage),
        priority: 'HIGH',
        durationMs: 3600,
        cooldownMs: 6500,
      });
    }
    if (!nextPromptText && !this.anchorInteraction?.targetedAnchor) {
      if (gateAlert) {
        this.setHudText(this.dom.hudPrompt, this.formatPrompt(gateAlert.promptMessage));
        this.setHudFlag(this.dom.hudPrompt, 'hidden', false);
        this.setHudFlag(this.dom.hudPrompt, 'is-locked', true);
        this.lockedGatePromptActive = true;
      } else if (this.lockedGatePromptActive) {
        this.setHudFlag(this.dom.hudPrompt, 'hidden', true);
        this.setHudFlag(this.dom.hudPrompt, 'is-locked', false);
        this.lockedGatePromptActive = false;
      }
    }
    this.updateReticleTargetHud(fixedDt, camPose.position, camPose.yaw, camPose.pitch, postUnrenderReality);
    this.updateUnrenderHud();
    this.updateCausalityHud();
    this.updateHealingHud();
    this.updateDashHud();
    this.updateWeaponHud();

    const movedSq =
      (bodyPos.x - this.lastShadowPlayerX) * (bodyPos.x - this.lastShadowPlayerX) +
      (bodyPos.z - this.lastShadowPlayerZ) * (bodyPos.z - this.lastShadowPlayerZ);
    if (
      movedSq > 0.002 ||
      isBossActive ||
      (this.enemyManager?.activeCount ?? 0) > 0 ||
      this.causalityController?.hasActiveMachineryMotion
    ) {
      this.lastShadowPlayerX = bodyPos.x;
      this.lastShadowPlayerZ = bodyPos.z;
      this.sceneManager.markShadowsDirty();
    }
    this.physicsTimeMsAccum += performance.now() - simStartMs;
  }

  private handleRender(alpha: number, frameDelta: number): void {
    const renderStartMs = performance.now();
    const isPlaying = this.stateMachine.isPlaying();
    this.notifications.update();
    const adaptiveDecision = this.adaptiveQuality.observeFrame(frameDelta, isPlaying);
    if (adaptiveDecision.changed) {
      const effectiveGraphics = this.adaptiveQuality.buildEffectiveSettings(
        this.cachedUserSettings.graphics,
      );
      this.renderSystem.applyGraphicsSettings(effectiveGraphics);
      this.sceneManager.applyGraphicsSettings(effectiveGraphics);
      this.combatEffects.applyGraphicsSettings(effectiveGraphics);
    }
    const decorativeCadenceHz = this.adaptiveQuality.isEnabled
      ? this.adaptiveQuality.currentTier.decorativeAnimationCadenceHz
      : 60;

    if (this.playerController && isPlaying) {
      const lookDelta = this.input.consumeLookDelta();
      if (lookDelta.x !== 0 || lookDelta.y !== 0) {
        this.playerController.applyLookDelta(lookDelta);
        this.campaignManager?.notifyLookDelta(lookDelta.x, lookDelta.y);
      }
      this.syncCameraPose(alpha);
      this.anchorManager?.syncInterpolatedVisuals(alpha);
      this.causalityController?.syncInterpolatedVisuals(alpha);
      this.sceneManager.update(frameDelta, decorativeCadenceHz);
      this.combatEffects.update(frameDelta);
      this.enemyManager?.updateVisuals(frameDelta, this.realityManager.mode, alpha);
      this.bossManager?.updateVisuals(frameDelta, this.realityManager.mode, true, alpha);
      this.archiveBeacons?.update(
        frameDelta,
        this.realityManager.mode,
        (id) => this.narrativeManager?.getArchiveManager().isDiscovered(id) ?? false,
      );
      this.recoveryStationVisuals?.update(
        frameDelta,
        (this.healingController?.remainingCharges ?? 3) >= (this.healingController?.maxCharges ?? 3),
        this.bossManager?.hasActiveBoss ?? false,
      );
      this.unrenderPowerStationVisuals?.update(
        frameDelta,
        this.unrenderController.getSnapshot(),
        this.bossManager?.hasActiveBoss ?? false,
      );
      this.ammoSupplyVisuals?.update(
        frameDelta,
        this.realityManager.mode,
        this.bossManager?.hasActiveBoss ?? false,
        this.ammoSupplyManager?.isArmoryActive ?? false,
        (id) => this.ammoSupplyManager?.getStationCooldown(id) ?? 0,
      );
      this.physicalSystemsVisuals?.update(
        this.realityManager.mode,
        (id) => this.physicalSystemsManager?.isActivated(id) ?? false,
      );

      const vel = this.playerController.currentVelocity;
      const moving = Math.hypot(vel.x, vel.z) > 0.35;
      const a11y = this.cachedUserSettings.accessibility;
      const healSnap = this.healingController?.getSnapshot(true);
      const weaponSnap = this.weaponController?.getSnapshot();
      const aimAlpha = weaponSnap?.aimAlpha ?? 0;
      const scopedOptical =
        weaponSnap?.activeWeaponId === 'aether-ak47' &&
        aimAlpha > 0.72 &&
        !weaponSnap.isReloading &&
        !weaponSnap.isSwitching;

      if (this.dom.hudScopeOverlay) {
        this.setHudFlag(this.dom.hudScopeOverlay, 'hidden', !scopedOptical);
      }
      this.setHudFlag(this.dom.hudReticle, 'is-aiming', aimAlpha > 0.35 && !scopedOptical);
      this.setHudFlag(this.dom.hudReticle, 'is-scoped', scopedOptical);

      this.viewmodel.update(frameDelta, {
        isMoving: moving,
        isSprinting: this.playerController.isSprinting,
        isDashing: this.playerController.isDashing,
        realityMode: this.realityManager.mode,
        visible: !scopedOptical,
        reducedMotion: a11y.reducedMotion,
        chargeRatio: this.energyPulse.getSnapshot().cooldownProgress,
        jumpState: this.playerController.jumpState,
        landingCompression: this.playerController.landingCompression,
        isHealing: healSnap?.state === 'HEALING',
        healProgress: healSnap?.channelProgress ?? 0,
        activeWeaponId: weaponSnap?.activeWeaponId ?? 'aether-p01',
        aimAlpha,
        isReloading: weaponSnap?.isReloading ?? false,
        reloadProgress: weaponSnap?.reloadProgress ?? 0,
        switchOffset: this.weaponController?.switchVisualOffset ?? 0,
        isCrouched: this.playerController.isCrouched,
      });
    } else {
      if (this.dom.hudScopeOverlay) {
        this.setHudFlag(this.dom.hudScopeOverlay, 'hidden', true);
      }
      this.setHudFlag(this.dom.hudReticle, 'is-aiming', false);
      this.setHudFlag(this.dom.hudReticle, 'is-scoped', false);
      this.enemyManager?.updateVisuals(0, this.realityManager.mode, 1);
      this.bossManager?.updateVisuals(0, this.realityManager.mode, false, 1);
      this.unrenderPowerStationVisuals?.update(
        0,
        this.unrenderController.getSnapshot(),
        this.bossManager?.hasActiveBoss ?? false,
      );
      this.ammoSupplyVisuals?.update(
        0,
        this.realityManager.mode,
        this.bossManager?.hasActiveBoss ?? false,
        this.ammoSupplyManager?.isArmoryActive ?? false,
        (id) => this.ammoSupplyManager?.getStationCooldown(id) ?? 0,
      );
      this.viewmodel.update(0, {
        isMoving: false,
        isSprinting: false,
        isDashing: false,
        realityMode: this.realityManager.mode,
        visible: isPlaying,
        activeWeaponId: this.weaponController?.activeWeaponId ?? 'aether-p01',
      });
      const pausedByHiddenTab = typeof document !== 'undefined' && document.hidden;
      if (this.stateMachine.state === 'COMPLETED') {
        if (!pausedByHiddenTab) {
          this.narrativeManager?.update(frameDelta);
          this.subtitleController?.update(frameDelta);
          this.audioManager?.update(frameDelta);
          this.musicManager?.update(frameDelta);
        }
        this.endingPresentation?.update(frameDelta, pausedByHiddenTab);
      } else if (this.cinematicCredits?.isActive && !pausedByHiddenTab) {
        this.audioManager?.update(frameDelta);
        this.musicManager?.update(frameDelta);
      }
      if (this.cinematicCredits?.isActive) {
        this.cinematicCredits.update(frameDelta, pausedByHiddenTab);
        if (this.cinematicCredits.getPhase() !== 'FADE_TO_BLACK') {
          this.dom.completeOverlay.classList.add('hidden');
          this.dom.hud.classList.add('hidden');
        }
      }
    }

    if (this.sceneManager.consumeShadowsDirty()) {
      this.renderSystem.invalidateShadows();
    }

    this.performanceMonitor.beginGpuFrame();
    this.renderSystem.render(
      this.sceneManager.scene,
      this.sceneManager.camera,
      isPlaying ? this.viewmodel.scene : undefined,
      isPlaying ? this.viewmodel.camera : undefined,
    );
    this.performanceMonitor.endGpuFrame();

    const renderSubmitMs = performance.now() - renderStartMs;
    if (frameDelta > 0) {
      const renderStats = this.renderSystem.getRenderStats();
      this.performanceMonitor.recordFrame({
        frameTimeMs: frameDelta * 1000,
        physicsTimeMs: this.physicsTimeMsAccum,
        renderSubmitTimeMs: renderSubmitMs,
        drawCalls: renderStats.drawCalls,
        triangles: renderStats.triangles,
        geometries: renderStats.geometries,
        textures: renderStats.textures,
        activeEntities: (this.enemyManager?.activeCount ?? 0) + (this.bossManager?.hasActiveBoss ? 1 : 0),
        internalWidth: renderStats.internalWidth,
        internalHeight: renderStats.internalHeight,
        pixelRatio: renderStats.pixelRatio,
        graphicsPreset: this.cachedUserSettings.graphics.preset,
        adaptiveTierIndex: this.adaptiveQuality.tierIndex,
        adaptiveScale: this.adaptiveQuality.currentTier.renderScale,
        decorativeAnimationCadenceHz: decorativeCadenceHz,
      });
    }
    this.physicsTimeMsAccum = 0;
  }

  private syncCameraPose(alpha = 1): void {
    if (!this.playerController) return;
    const pose = this.playerController.getInterpolatedCameraPose(alpha);
    const a11y = this.cachedUserSettings.accessibility;
    const landDip =
      a11y.reducedMotion || a11y.reducedCameraShake
        ? 0
        : this.playerController.landingCompression * 0.065;
    this.sceneManager.camera.position.set(
      pose.position.x,
      pose.position.y - landDip,
      pose.position.z,
    );
    this.sceneManager.camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
  }

  private updateRealityHud(mode: RealityMode): void {
    const isDiagnostic = mode === 'DIAGNOSTIC';
    this.setHudText(this.dom.hudReality, isDiagnostic ? 'DIAGNOSTIC MODE' : 'RENDERED MODE');
    this.setHudFlag(this.dom.hudReality, 'is-diagnostic', isDiagnostic);
    this.setHudFlag(this.dom.hudReality, 'is-rendered', !isDiagnostic);
    this.setHudFlag(this.dom.hudReticle, 'is-diagnostic', isDiagnostic);
    this.updateUnrenderHud();
    this.updateCausalityHud();
  }

  private updateCausalityHud(): void {
    const cardEl = this.dom.hudCausalityCard;
    const circuitEl = this.dom.hudCausalityCircuit;
    const powerEl = this.dom.hudCausalityPower;
    const routeEl = this.dom.hudCausalityRoute;
    const conseqEl = this.dom.hudCausalityConsequence;
    if (!cardEl || !circuitEl || !powerEl || !routeEl || !conseqEl || !this.causalityController) {
      return;
    }

    const activeRegion = this.regionRegistry?.getActiveRegionId() ?? null;
    const showCard =
      activeRegion === 'structural-sector' && this.stateMachine.isPlaying();
    this.setHudFlag(cardEl, 'hidden', !showCard);
    if (!showCard) return;

    const snap = this.causalityController.getSnapshot();
    let circuitText = '';
    let circuitState: 'is-fault' | 'is-isolated' | 'is-restored' = 'is-fault';
    if (snap.gridCondition === 'MAIN_RESTORED') {
      circuitText = 'SYSTEM RESTORED';
      circuitState = 'is-restored';
    } else if (snap.gridCondition === 'ISOLATED_BACKUP') {
      circuitText =
        snap.circuitCondition === 'REPAIRED' ? 'REPAIRED — REACTIVATE [E]' : 'CIRCUIT ISOLATED';
      circuitState = snap.circuitCondition === 'REPAIRED' ? 'is-restored' : 'is-isolated';
    } else {
      circuitText = snap.circuitCondition === 'REPAIRED' ? 'CIRCUIT REPAIRED' : 'CIRCUIT FAULTY';
      circuitState = snap.circuitCondition === 'REPAIRED' ? 'is-restored' : 'is-fault';
    }

    this.setHudText(circuitEl, circuitText);
    this.setHudFlag(circuitEl, 'is-fault', circuitState === 'is-fault');
    this.setHudFlag(circuitEl, 'is-isolated', circuitState === 'is-isolated');
    this.setHudFlag(circuitEl, 'is-restored', circuitState === 'is-restored');

    this.setHudText(
      powerEl,
      `GRID: ${snap.gridCondition.replace('_', ' ')} // MAIN: ${snap.mainMachineryState}`,
    );
    this.setHudText(
      routeEl,
      `MAIN: ${snap.mainRouteAccessible ? 'OPEN' : 'SEALED'} // MAINT: ${snap.maintenanceRouteAccessible ? 'OPEN' : 'SEALED'}`,
    );
    const latest = snap.consequenceHistory[snap.consequenceHistory.length - 1];
    this.setHudText(
      conseqEl,
      latest
        ? latest.label
        : this.formatPrompt('Inspect Power Terminal [E] or Circuit [Q]'),
    );
  }

  private updateUnrenderHud(): void {
    const snap = this.unrenderController.getSnapshot();
    const cardEl = this.dom.hudUnrenderCard;
    const stateEl = this.dom.hudUnrenderState;
    const energyEl = this.dom.hudUnrenderEnergy;
    const barEl = this.dom.hudUnrenderBar;
    if (!stateEl || !energyEl || !barEl) return;

    const pct = Math.max(0, Math.min(100, snap.normalizedEnergy * 100));
    this.setHudText(energyEl, `${Math.round(pct)}% (${snap.estimatedSecondsRemaining.toFixed(1)}s)`);

    let modeKey = 'ready';
    let stateText = 'READY';
    let widthStr = `${pct.toFixed(1)}%`;

    if (snap.state === 'RECHARGING') {
      const chPct = Math.round(snap.rechargeProgress * 100);
      modeKey = 'recharging';
      stateText = `RECHARGING ${chPct}%`;
      widthStr = `${Math.max(5, chPct)}%`;
    } else if (snap.state === 'SAFE_RETURN_PENDING') {
      modeKey = 'safe-return';
      stateText = 'SAFE RETURN PENDING — MOVE CLEAR';
      widthStr = '0%';
    } else if (snap.state === 'DEPLETED') {
      modeKey = 'depleted';
      stateText =
        snap.emergencySurgeSecondsRemaining !== null
          ? `CAPACITOR SURGE (${snap.emergencySurgeSecondsRemaining.toFixed(1)}s)`
          : 'DEPLETED — RECHARGE';
      widthStr = '0%';
    } else if (snap.state === 'LOCKED') {
      modeKey = 'locked';
      stateText = 'LOCKED';
      widthStr = '0%';
    } else if (snap.isCriticalEnergy) {
      modeKey = 'critical';
      stateText = snap.isDiagnosticActive ? 'CRITICAL' : 'CRITICAL — RECHARGE';
    } else if (snap.isLowEnergy) {
      modeKey = 'low';
      stateText = 'LOW ENERGY';
    } else if (snap.isDiagnosticActive) {
      modeKey = 'active';
      stateText = 'ACTIVE';
    }

    this.setHudText(stateEl, stateText);
    this.setHudWidth(barEl, widthStr);
    if (cardEl) {
      this.setHudFlag(cardEl, 'is-active', modeKey === 'active');
      this.setHudFlag(cardEl, 'is-low', modeKey === 'low');
      this.setHudFlag(cardEl, 'is-critical', modeKey === 'critical');
      this.setHudFlag(cardEl, 'is-depleted', modeKey === 'depleted');
      this.setHudFlag(cardEl, 'is-recharging', modeKey === 'recharging');
      this.setHudFlag(cardEl, 'is-safe-return', modeKey === 'safe-return');
    }
    this.setHudFlag(stateEl, 'is-ready', modeKey === 'ready');
    this.setHudFlag(stateEl, 'is-active', modeKey === 'active');
    this.setHudFlag(stateEl, 'is-low', modeKey === 'low');
    this.setHudFlag(stateEl, 'is-critical', modeKey === 'critical');
    this.setHudFlag(stateEl, 'is-depleted', modeKey === 'depleted');
    this.setHudFlag(stateEl, 'is-recharging', modeKey === 'recharging');
    this.setHudFlag(stateEl, 'is-safe-return', modeKey === 'safe-return');
    this.setHudFlag(stateEl, 'is-muted', modeKey === 'locked');
  }

  private updateHealthHud(): void {
    const hp = this.combatSystem?.playerHealth;
    if (!hp) return;
    const current = Math.ceil(hp.currentHealth);
    const pct = Math.max(0, Math.min(100, hp.normalizedHealth * 100));
    const isLow = current <= 30;

    this.setHudText(this.dom.hudHealthValue, `${current} / ${hp.maxHealth} HP`);
    this.setHudWidth(this.dom.hudHealthBar, `${pct.toFixed(1)}%`);
    this.setHudFlag(this.dom.hudHealthBar, 'is-low', isLow);
    const parentBox = this.dom.hudHealthBar.parentElement?.parentElement;
    if (parentBox) {
      this.setHudFlag(parentBox, 'is-low', isLow);
    }
    this.updateHealingHud();
  }

  private updateHealingHud(): void {
    const snap = this.healingController?.getSnapshot(this.stateMachine.isPlaying());
    if (!snap) return;
    const cardEl = this.dom.hudHealingCard;
    const stateEl = this.dom.hudHealingState;
    const chargesEl = this.dom.hudHealingCharges;
    const barEl = this.dom.hudHealingBar;
    if (!stateEl || !chargesEl || !barEl) return;

    this.setHudText(chargesEl, `${snap.charges} / ${snap.maxCharges}`);
    if (cardEl) {
      this.setHudFlag(cardEl, 'is-healing', snap.state === 'HEALING');
      this.setHudFlag(cardEl, 'is-depleted', snap.charges === 0);
    }

    let statusKey: 'healing' | 'cooldown' | 'depleted' | 'muted' | 'ready' = 'ready';
    let stateText = `RECOVERY AVAILABLE (+${snap.healAmount} HP)`;
    let barKey: 'is-healing' | 'is-cooldown' | 'is-depleted' = 'is-healing';
    let widthStr = '100%';

    if (snap.state === 'HEALING') {
      statusKey = 'healing';
      stateText = `RECOVERING ${Math.round(snap.channelProgress * 100)}%`;
      barKey = 'is-healing';
      widthStr = `${(snap.channelProgress * 100).toFixed(1)}%`;
    } else if (snap.state === 'COOLDOWN') {
      statusKey = 'cooldown';
      stateText = `RECOVERY COOLDOWN ${snap.cooldownRemaining.toFixed(1)}s`;
      barKey = 'is-cooldown';
      widthStr = `${(snap.cooldownProgress * 100).toFixed(1)}%`;
    } else if (snap.hudStatus === 'NO CHARGES') {
      statusKey = 'depleted';
      stateText = 'NO CHARGES';
      barKey = 'is-depleted';
      widthStr = '0%';
    } else if (snap.hudStatus === 'VITALITY FULL') {
      statusKey = 'muted';
      stateText = 'VITALITY FULL';
      barKey = 'is-healing';
      widthStr = '100%';
    }

    this.setHudText(stateEl, stateText);
    this.setHudWidth(barEl, widthStr);
    this.setHudFlag(stateEl, 'is-ready', false);
    this.setHudFlag(stateEl, 'is-healing', statusKey === 'healing' || statusKey === 'ready');
    this.setHudFlag(stateEl, 'is-cooldown', statusKey === 'cooldown');
    this.setHudFlag(stateEl, 'is-depleted', statusKey === 'depleted');
    this.setHudFlag(stateEl, 'is-muted', statusKey === 'muted');
    this.setHudFlag(barEl, 'is-healing', barKey === 'is-healing');
    this.setHudFlag(barEl, 'is-cooldown', barKey === 'is-cooldown');
    this.setHudFlag(barEl, 'is-depleted', barKey === 'is-depleted');
  }

  private updateDashHud(): void {
    const snap = this.phaseDash.getSnapshot();
    const stateEl = this.dom.hudDashState;
    const barEl = this.dom.hudDashBar;

    let text = 'READY';
    let mode: 'ready' | 'active' | 'cooldown' = 'ready';
    let widthStr = '100%';
    if (snap.state === 'ACTIVE') {
      text = 'ACTIVE';
      mode = 'active';
    } else if (snap.state !== 'READY') {
      text = `COOLDOWN ${snap.remainingCooldown.toFixed(1)}s`;
      mode = 'cooldown';
      widthStr = `${(snap.cooldownProgress * 100).toFixed(1)}%`;
    }

    this.setHudText(stateEl, text);
    this.setHudWidth(barEl, widthStr);
    this.setHudFlag(stateEl, 'is-ready', mode === 'ready');
    this.setHudFlag(stateEl, 'is-active', mode === 'active');
    this.setHudFlag(stateEl, 'is-cooldown', mode === 'cooldown');
    this.setHudFlag(barEl, 'is-cooldown', mode === 'cooldown');
  }

  private updateWeaponHud(): void {
    const stateEl = this.dom.hudWeaponState;
    const barEl = this.dom.hudWeaponBar;

    if (!this.weaponController) {
      const snap = this.energyPulse.getSnapshot();
      const ready = snap.state === 'READY';
      this.setHudText(stateEl, ready ? 'READY' : 'RECHARGING');
      this.setHudFlag(stateEl, 'is-ready', ready);
      this.setHudFlag(stateEl, 'is-cooldown', !ready);
      this.setHudFlag(barEl, 'is-cooldown', !ready);
      this.setHudWidth(barEl, `${(snap.cooldownProgress * 100).toFixed(1)}%`);
      return;
    }

    const snap = this.weaponController.getSnapshot();
    const { activeProfile, activeAmmo } = snap;
    const hasAk47 = snap.unlockedWeapons.includes('aether-ak47');

    if (this.dom.hudWeaponName) {
      this.setHudText(this.dom.hudWeaponName, activeProfile.displayName);
    }
    if (this.dom.hudWeaponAmmo) {
      this.setHudText(this.dom.hudWeaponAmmo, `${activeAmmo.magazine} / ${activeAmmo.reserve}`);
      const lowThreshold = Math.max(2, Math.ceil(activeAmmo.magazineCapacity * 0.25));
      this.setHudFlag(this.dom.hudWeaponAmmo, 'is-empty', activeAmmo.magazine === 0);
      this.setHudFlag(
        this.dom.hudWeaponAmmo,
        'is-low',
        activeAmmo.magazine > 0 && activeAmmo.magazine <= lowThreshold,
      );
    }
    if (this.dom.hudSlotP01) {
      this.setHudFlag(this.dom.hudSlotP01, 'is-active', snap.activeWeaponId === 'aether-p01');
    }
    if (this.dom.hudSlotAk47) {
      this.setHudFlag(this.dom.hudSlotAk47, 'hidden', !hasAk47);
      this.setHudFlag(this.dom.hudSlotAk47, 'is-active', snap.activeWeaponId === 'aether-ak47');
    }

    let stateText = activeProfile.firingMode === 'AUTO' ? 'AUTO // READY' : 'SEMI // READY';
    let isReady = true;
    let widthStr = `${((activeAmmo.magazine / Math.max(1, activeAmmo.magazineCapacity)) * 100).toFixed(1)}%`;

    if (snap.isReloading) {
      stateText = `RELOADING ${Math.round(snap.reloadProgress * 100)}%`;
      isReady = false;
      widthStr = `${(snap.reloadProgress * 100).toFixed(1)}%`;
    } else if (snap.isSwitching) {
      stateText = snap.state === 'UNEQUIPPING' ? 'HOLSTERING' : 'EQUIPPING';
      isReady = false;
      widthStr = `${(snap.switchProgress * 100).toFixed(1)}%`;
    } else if (activeAmmo.isEmpty) {
      stateText = activeAmmo.reserve > 0 ? 'EMPTY // [R] RELOAD' : 'NO AMMO';
      isReady = false;
      widthStr = '0%';
    } else if (snap.isAiming) {
      stateText = activeProfile.hasOpticalSight ? 'OPTICAL SIGHT' : 'AIMING';
    }

    this.setHudText(stateEl, stateText);
    this.setHudWidth(barEl, widthStr);
    this.setHudFlag(stateEl, 'is-ready', isReady);
    this.setHudFlag(stateEl, 'is-cooldown', !isReady);
    this.setHudFlag(barEl, 'is-cooldown', !isReady);
  }

  private updateBossHud(): void {
    const snap = this.bossManager?.getActiveHudSnapshot();
    if (!snap || !snap.visible) {
      this.setHudFlag(this.dom.hudBoss, 'hidden', true);
      return;
    }

    // Prevent regular encounter banner clutter while Guardian HUD is active
    this.setHudFlag(this.dom.hudEncounter, 'hidden', true);
    this.setHudFlag(this.dom.hudTarget, 'hidden', true);

    const pct = Math.max(0, Math.min(100, (snap.currentHealth / Math.max(1, snap.maxHealth)) * 100));
    this.setHudText(this.dom.hudBossName, snap.displayName);
    this.setHudText(this.dom.hudBossTitle, snap.title);
    this.setHudText(this.dom.hudBossPhase, snap.phaseName);
    this.setHudText(this.dom.hudBossHp, `${snap.currentHealth} / ${snap.maxHealth} HP`);
    this.setHudWidth(this.dom.hudBossBar, `${pct.toFixed(1)}%`);
    this.setHudFlag(this.dom.hudBossBar, 'is-shielded', snap.shieldActive);
    this.setHudFlag(this.dom.hudBoss, 'is-paradox', snap.bossId === 'paradox');
    this.setHudFlag(this.dom.hudBoss, 'is-axon', snap.bossId === 'axon');
    this.setHudFlag(this.dom.hudBoss, 'boss-theme-sentinel', snap.bossId === 'sentinel');
    this.setHudFlag(this.dom.hudBoss, 'boss-theme-mason', snap.bossId === 'mason');
    this.setHudFlag(this.dom.hudBoss, 'boss-theme-paradox', snap.bossId === 'paradox');
    this.setHudFlag(this.dom.hudBoss, 'boss-theme-axon', snap.bossId === 'axon');

    const statusSuffix =
      (snap.bossId === 'paradox' || (snap.bossId === 'axon' && snap.dimensionalState)) &&
      snap.vulnerableReality &&
      !snap.shieldActive
        ? ` [${snap.vulnerableReality === 'BOTH' ? 'CONVERGED' : `${snap.vulnerableReality} VULNERABLE`}]`
        : '';
    this.setHudText(this.dom.hudBossStatus, `${snap.statusMessage}${statusSuffix}`);
    this.setHudFlag(this.dom.hudBossStatus, 'is-exposed', !snap.shieldActive);
    this.setHudFlag(this.dom.hudBossStatus, 'is-paradox-dim', snap.bossId === 'paradox');

    const echoSuffix =
      (snap.bossId === 'paradox' || snap.bossId === 'axon') &&
      snap.activeEchoCount &&
      snap.activeEchoCount > 0
        ? ` // ECHOES: ${snap.activeEchoCount}`
        : '';
    if (snap.syncProgressText) {
      this.setHudText(this.dom.hudBossObjective, `${snap.syncProgressText}${echoSuffix}`);
      this.setHudFlag(this.dom.hudBossObjective, 'hidden', false);
    } else if (snap.coreOverloadReady) {
      this.setHudText(this.dom.hudBossObjective, '[E] INITIATE CORE OVERLOAD AT CENTRAL TERMINAL');
      this.setHudFlag(this.dom.hudBossObjective, 'hidden', false);
    } else if (snap.objectiveText || echoSuffix) {
      this.setHudText(
        this.dom.hudBossObjective,
        snap.objectiveText
          ? `OBJECTIVE // ${snap.objectiveText}${echoSuffix}`
          : `CONTINUITY SIGNATURE DETECTED${echoSuffix}`,
      );
      this.setHudFlag(this.dom.hudBossObjective, 'hidden', false);
    } else {
      this.setHudFlag(this.dom.hudBossObjective, 'hidden', true);
    }
    this.setHudFlag(this.dom.hudBoss, 'hidden', false);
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
      this.setHudFlag(this.dom.hudTarget, 'hidden', true);
      return;
    }

    const hp = Math.ceil(target.health.currentHealth);
    const maxHp = target.health.maxHealth;
    const pct = Math.max(0, Math.min(100, target.health.normalizedHealth * 100));
    const shielded = target.shield?.isActive ?? false;

    this.setHudText(this.dom.hudTargetName, target.displayName);
    this.setHudText(this.dom.hudTargetHealth, `${hp} / ${maxHp} HP`);
    this.setHudWidth(this.dom.hudTargetBar, `${pct.toFixed(1)}%`);
    this.setHudFlag(this.dom.hudTargetBar, 'is-shielded', shielded);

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
      this.setHudText(this.dom.hudTargetTag, tag);
      this.setHudFlag(this.dom.hudTargetTag, 'is-diagnostic', isDiagTag);
      this.setHudFlag(this.dom.hudTargetTag, 'hidden', false);
    } else {
      this.setHudFlag(this.dom.hudTargetTag, 'hidden', true);
    }

    this.setHudFlag(this.dom.hudTarget, 'hidden', false);
  }

  private triggerRealityFx(cssClass: 'is-sweeping' | 'is-rejected'): void {
    const fx = this.dom.realityFx;
    fx.classList.remove('is-sweeping', 'is-rejected');
    void fx.offsetWidth;
    fx.classList.add(cssClass);
  }

  private showStatusBanner(
    message: string,
    priority: NotificationPriority = 'NORMAL',
    key?: string,
  ): void {
    this.notifications.notify({
      message,
      priority,
      ...(key ? { key } : {}),
    });
  }

  private updateUIForState(state: GameState): void {
    this.narrativeManager?.setPaused(state !== 'PLAYING' && state !== 'COMPLETED');
    this.audioManager?.setGameplayPaused(state === 'PAUSED' || state === 'DEFEATED' || state === 'READY');
    this.musicManager?.setPaused(state === 'PAUSED' || state === 'DEFEATED' || state === 'READY');
    this.notifications.setPaused(state !== 'PLAYING');
    this.mobileControls?.setVisible(state === 'PLAYING' && this.input.isTouchModeActive());
    this.archivePresentation?.syncPauseView(state === 'PAUSED');
    if (state !== 'PLAYING') {
      this.archivePresentation?.closeHudCard();
    }
    switch (state) {
      case 'READY':
        this.input.setGameplayActionsSuspended(false);
        this.dom.hud.classList.remove('is-ending-fading');
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.remove('is-ending-transition');
        }
        this.dom.hud.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        this.dom.overlayTitle.textContent = 'AXON: THE LAST ITERATION';
        this.dom.overlaySubtitle.textContent = 'Every escape has happened before.';
        this.uiScreenController?.setSessionStatus(
          this.hasStartedSession,
          this.hasAnyCheckpoint(),
        );
        this.uiScreenController?.showTitleScreen();
        if (!this.uiScreenController) {
          this.dom.startButton.textContent = 'ENTER SIMULATION';
        }
        break;
      case 'PLAYING':
        this.hasStartedSession = true;
        this.dom.overlay.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.hud.classList.remove('hidden');
        this.uiScreenController?.setSessionStatus(true, this.hasAnyCheckpoint());
        this.uiScreenController?.showGameplay();
        this.dom.hudStatus.textContent = this.playerController?.isGrounded ? 'GROUNDED' : 'AIRBORNE';
        this.updateHealthHud();
        this.updateUnrenderHud();
        this.updateDashHud();
        this.updateWeaponHud();
        this.updateCampaignHud();
        break;
      case 'PAUSED':
        this.notifications.clearActiveAndQueue();
        this.input.clearState();
        this.playerController?.clearTransientInputs();
        this.weaponController?.aim.forceRelease(this.weaponController.activeWeaponId);
        this.sceneManager.setAimFovDelta(0);
        this.input.setTransientSensitivityMultiplier(1.0);
        if (this.dom.hudScopeOverlay) this.setHudFlag(this.dom.hudScopeOverlay, 'hidden', true);
        this.setHudFlag(this.dom.hudReticle, 'is-aiming', false);
        this.setHudFlag(this.dom.hudReticle, 'is-scoped', false);
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.unrenderPowerStationManager?.cancelChannel('PAUSED');
        this.setHudFlag(this.dom.hudTarget, 'hidden', true);
        this.setHudFlag(this.dom.hudPrompt, 'hidden', true);
        this.dom.hudWarning.classList.add('hidden');
        this.setHudFlag(this.dom.hudChapterBanner, 'hidden', true);
        this.setHudFlag(this.dom.hudTutorial, 'hidden', true);
        this.dom.hud.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        this.uiScreenController?.setSessionStatus(
          this.hasStartedSession,
          this.hasAnyCheckpoint(),
        );
        this.uiScreenController?.setPauseSubtitle(
          this.input.isTouchModeActive()
            ? 'Touch controls paused. Select an action to resume.'
            : 'Pointer lock released. Select an action to resume.',
        );
        this.uiScreenController?.showPauseMenu();
        if (!this.uiScreenController) {
          this.dom.overlayTitle.textContent = 'SIMULATION PAUSED';
          this.dom.overlaySubtitle.textContent = 'Pointer lock released. Resume when ready.';
          this.dom.startButton.textContent = 'RESUME SIMULATION';
        }
        break;
      case 'DEFEATED':
        this.notifications.clearActiveAndQueue();
        this.playerController?.clearTransientInputs();
        this.weaponController?.cancelActiveReload('DEFEATED');
        this.weaponController?.aim.forceRelease(this.weaponController.activeWeaponId);
        this.sceneManager.setAimFovDelta(0);
        this.input.setTransientSensitivityMultiplier(1.0);
        if (this.dom.hudScopeOverlay) this.setHudFlag(this.dom.hudScopeOverlay, 'hidden', true);
        this.setHudFlag(this.dom.hudReticle, 'is-aiming', false);
        this.setHudFlag(this.dom.hudReticle, 'is-scoped', false);
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.unrenderPowerStationManager?.cancelChannel('DEFEATED');
        this.input.clearState();
        this.setHudFlag(this.dom.hudTarget, 'hidden', true);
        this.setHudFlag(this.dom.hudBoss, 'hidden', true);
        this.setHudFlag(this.dom.hudPrompt, 'hidden', true);
        this.dom.hudWarning.classList.add('hidden');
        this.setHudFlag(this.dom.hudChapterBanner, 'hidden', true);
        this.setHudFlag(this.dom.hudTutorial, 'hidden', true);
        this.dom.hud.classList.add('hidden');
        this.dom.overlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.restartButton.textContent =
          this.defeatedDuringBossId !== null && this.bossManager?.checkpointManager.hasCheckpoint
            ? 'RESTART FROM GUARDIAN CHECKPOINT'
            : this.campaignManager?.checkpoints.hasCheckpoint
              ? 'RESTART FROM CAMPAIGN CHECKPOINT'
              : 'RESTART SIMULATION';
        if (this.dom.defeatHint) {
          this.dom.defeatHint.textContent = this.computeDefeatHint();
        }
        this.uiScreenController?.showEndOverlay('DEFEAT');
        this.dom.defeatOverlay.classList.remove('hidden');
        break;
      case 'COMPLETED':
        this.notifications.clearActiveAndQueue();
        this.weaponController?.cancelActiveReload('RESET');
        this.weaponController?.aim.forceRelease(this.weaponController.activeWeaponId);
        this.sceneManager.setAimFovDelta(0);
        this.input.setTransientSensitivityMultiplier(1.0);
        this.input.setGameplayActionsSuspended(true);
        if (this.dom.hudScopeOverlay) this.setHudFlag(this.dom.hudScopeOverlay, 'hidden', true);
        this.setHudFlag(this.dom.hudReticle, 'is-aiming', false);
        this.setHudFlag(this.dom.hudReticle, 'is-scoped', false);
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.unrenderPowerStationManager?.cancelChannel('COMPLETED');
        this.input.clearState();
        this.performanceMonitor.setOverlayEnabled(false);
        this.setHudFlag(this.dom.hudTarget, 'hidden', true);
        this.setHudFlag(this.dom.hudBoss, 'hidden', true);
        this.setHudFlag(this.dom.hudPrompt, 'hidden', true);
        this.dom.hudWarning.classList.add('hidden');
        this.setHudFlag(this.dom.hudChapterBanner, 'hidden', true);
        this.setHudFlag(this.dom.hudTutorial, 'hidden', true);
        this.dom.hud.classList.add('is-ending-fading');
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.add('is-ending-transition');
        }
        this.dom.overlay.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.uiScreenController?.showEndOverlay('COMPLETE');
        this.dom.completeOverlay.classList.remove('hidden', 'is-fading-out');
        this.endingPresentation?.start();
        break;
      case 'BOOT':
      case 'ERROR':
        this.dom.hud.classList.add('hidden');
        this.dom.defeatOverlay.classList.add('hidden');
        this.dom.completeOverlay.classList.add('hidden');
        this.dom.overlay.classList.add('hidden');
        break;
    }
  }

  private updateCampaignHud(): void {
    const snap = this.campaignManager?.getProgressSnapshot();
    if (!snap) return;

    this.setHudText(this.dom.hudCampaignChapter, snap.activeChapterTitle ?? 'CAMPAIGN COMPLETED');

    if (snap.activePrimaryObjective) {
      const progressSuffix =
        snap.activePrimaryObjective.total > 1
          ? ` (${snap.activePrimaryObjective.progress}/${snap.activePrimaryObjective.total})`
          : '';
      this.setHudText(
        this.dom.hudCampaignObjective,
        `${snap.activePrimaryObjective.title}${progressSuffix}`,
      );
      this.setHudText(this.dom.hudCampaignDetail, snap.activePrimaryObjective.description);
    } else {
      this.setHudText(
        this.dom.hudCampaignObjective,
        snap.state === 'COMPLETED' ? 'ITERATION COMPLETE' : 'PROCEED',
      );
      this.setHudText(
        this.dom.hudCampaignDetail,
        snap.state === 'COMPLETED'
          ? 'Core continuity stabilized.'
          : 'Awaiting next sector objective.',
      );
    }

    const camPose = this.playerController?.getCameraPose();
    const nav = this.objectiveNav?.update({
      isPlaying: this.stateMachine.isPlaying(),
      snapshot: snap,
      playerPosition: this.playerController?.bodyPosition ?? CAMPAIGN_INITIAL_SPAWN,
      playerYawRad: camPose?.yaw ?? CAMPAIGN_INITIAL_YAW_RAD,
      realityMode: this.realityManager.mode,
      hasActiveBoss: this.bossManager?.hasActiveBoss ?? false,
    });

    if (this.dom.hudNavWaypoint) {
      if (nav?.visible) {
        this.setHudFlag(this.dom.hudNavWaypoint, 'hidden', false);
        if (this.dom.hudNavLabel) {
          this.setHudText(this.dom.hudNavLabel, nav.destinationLabel);
        }
        if (this.dom.hudNavDistance) {
          this.setHudText(this.dom.hudNavDistance, `${nav.distanceMeters}m`);
        }
        if (this.dom.hudNavArrow) {
          const nextTransform = `rotate(${nav.relativeBearingDeg}deg)`;
          if (nextTransform !== this.lastNavArrowTransform) {
            this.lastNavArrowTransform = nextTransform;
            this.dom.hudNavArrow.style.transform = nextTransform;
          }
        }
      } else {
        this.setHudFlag(this.dom.hudNavWaypoint, 'hidden', true);
      }
    }

    if (this.dom.hudNavHint) {
      if (nav?.guidanceHint && this.stateMachine.isPlaying()) {
        this.setHudText(this.dom.hudNavHint, this.formatPrompt(nav.guidanceHint));
        this.setHudFlag(this.dom.hudNavHint, 'hidden', false);
      } else {
        this.setHudFlag(this.dom.hudNavHint, 'hidden', true);
      }
    }

    let chapterOptCompleted = 0;
    const chapterOptTotal = snap.activeOptionalObjectives.length;
    for (let i = 0; i < chapterOptTotal; i++) {
      if (snap.activeOptionalObjectives[i]!.state === 'COMPLETED') {
        chapterOptCompleted += 1;
      }
    }
    this.setHudText(
      this.dom.hudCampaignOptional,
      chapterOptTotal > 0
        ? `OPTIONAL OBJECTIVES: ${chapterOptCompleted}/${chapterOptTotal}`
        : `OPTIONAL OBJECTIVES: ${snap.optionalCompletedCount}/${snap.optionalTotalCount}`,
    );
    this.setHudText(
      this.dom.hudCampaignCheckpoint,
      snap.activeCheckpointLabel
        ? `CHECKPOINT: ${snap.activeCheckpointLabel}`
        : 'CHECKPOINT: NONE',
    );

    const banner = snap.activeChapterPresentation;
    if (banner && this.stateMachine.isPlaying()) {
      this.setHudText(this.dom.hudChapterBannerEyebrow, banner.headerLabel);
      this.setHudText(this.dom.hudChapterBannerTitle, banner.title);
      this.setHudText(this.dom.hudChapterBannerSub, banner.subtitle);
      this.setHudFlag(this.dom.hudChapterBanner, 'hidden', false);
    } else {
      this.setHudFlag(this.dom.hudChapterBanner, 'hidden', true);
    }

    const tutorial = snap.activeTutorial;
    if (tutorial && this.stateMachine.isPlaying()) {
      const formattedTutorial = formatTutorialForInputMode(
        tutorial,
        this.input.modeManager.getResolvedMode(),
        this.input.getKeybindings(),
      );
      this.setHudText(this.dom.hudTutorialTitle, formattedTutorial.title);
      this.setHudText(this.dom.hudTutorialPrompt, formattedTutorial.prompt);
      this.setHudFlag(this.dom.hudTutorial, 'hidden', false);
    } else {
      this.setHudFlag(this.dom.hudTutorial, 'hidden', true);
    }
  }

  private readonly handleStartClick = (): void => {
    if (this.stateMachine.state !== 'READY' && this.stateMachine.state !== 'PAUSED') return;
    this.dom.startButton.blur();
    this.startOrResumeGameplay();
  };

  private readonly handleRestartClick = (): void => {
    if (this.stateMachine.state !== 'DEFEATED') return;
    this.dom.restartButton.blur();
    void this.audioManager?.initialize().then(() => {
      this.audioManager?.play('ui.button.activate');
      void this.audioManager?.resume();
    });
    if (this.defeatedDuringBossId !== null && this.restoreFromBossCheckpoint()) {
      this.enterActiveGameplay();
      return;
    }
    if (!this.restoreFromCampaignCheckpoint()) {
      this.resetSession();
    }
    this.enterActiveGameplay();
  };

  private readonly handleCompleteRestartClick = (): void => {
    if (this.stateMachine.state !== 'COMPLETED') return;
    this.dom.completeRestartButton.blur();
    this.audioManager?.play('ui.button.activate');
    this.resetSession();
    this.stateMachine.transition('READY');
    this.enterActiveGameplay();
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
    this.userSettings.updateControls({ mouseSensitivity: val });
  };

  private readonly handleSubtitleToggle = (): void => {
    this.userSettings.updateAccessibility({
      subtitlesEnabled: this.dom.subtitleEnabledToggle.checked,
    });
  };

  private readonly handleSubtitleSizeClick = (): void => {
    const current = this.userSettings.getSnapshot().accessibility.subtitleSize;
    const next = current === 'STANDARD' ? 'LARGE' : 'STANDARD';
    this.userSettings.updateAccessibility({ subtitleSize: next });
  };

  private readonly handleDefeatTitleClick = (): void => {
    if (this.stateMachine.state !== 'DEFEATED') return;
    this.audioManager?.play('ui.button.activate');
    this.stateMachine.transition('READY');
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.loop.resetClock();
      this.input.clearState();
      this.playerController?.clearTransientInputs();
      if (this.stateMachine.state === 'PLAYING' && this.stateMachine.canTransition('PAUSED')) {
        this.stateMachine.transition('PAUSED');
        this.input.exitPointerLock();
      }
    } else {
      this.loop.resetClock();
    }
  };

  private readonly handleViewportResize = (): void => {
    this.syncResponsivePresentation();
  };

  private readonly handleWindowKeyDown = (event: KeyboardEvent): void => {
    if (this.cinematicCredits?.isActive) {
      this.cinematicCredits.handleKeyDown(event);
      return;
    }
    if (event.code === 'F3') {
      event.preventDefault();
      this.togglePerformanceOverlay();
      return;
    }
    if (event.code === 'Tab' && this.uiScreenController?.getActiveSubModal() !== 'NONE') {
      this.uiScreenController?.handleTabKey(event);
      return;
    }
    if (event.code !== 'Escape') return;
    if (this.touchLayoutEditor?.isOpen) {
      event.preventDefault();
      this.touchLayoutEditor.cancelAndClose();
      return;
    }
    if (this.uiScreenController?.handleEscapeKey()) {
      event.preventDefault();
    }
  };

  private initPhase13UI(): void {
    this.unsubscribers.push(
      this.userSettings.subscribe((snap) => {
        this.applyUserSettings(snap);
      }),
      this.difficultyManager.subscribe(() => {
        this.applyDifficultySnapshot();
      }),
    );

    if (this.dom.touchEditorDom) {
      this.touchLayoutEditor = new TouchLayoutEditor(this.dom.touchEditorDom, {
        onSave: (profile) => {
          this.userSettings.updateControls({ touchLayout: profile });
          this.input.setGameplayActionsSuspended(false);
        },
        onCancel: () => {
          this.input.setGameplayActionsSuspended(false);
        },
        onUiClickSound: () => {
          void this.audioManager?.initialize().then(() => {
            this.audioManager?.play('ui.button.activate');
          });
        },
      });
    }

    if (!this.dom.uiScreenDom) return;
    if (this.dom.uiScreenDom.titleDifficultySelect) {
      this.dom.uiScreenDom.titleDifficultySelect.value =
        this.difficultyManager.getSnapshot().activeDifficulty;
    }
    this.uiScreenController = new UIScreenController(this.dom.uiScreenDom, this.userSettings, {
      onNewGame: () => {
        if (this.hasStartedSession) {
          this.resetSession();
        }
        this.startOrResumeGameplay();
      },
      onContinueSession: () => {
        if (this.hasStartedSession) {
          this.startOrResumeGameplay();
        }
      },
      onResumeGame: () => {
        this.startOrResumeGameplay();
      },
      onRestartCheckpoint: () => {
        if (this.bossManager?.hasActiveBoss && this.restoreFromBossCheckpoint()) {
          this.startOrResumeGameplay();
          return;
        }
        if (this.restoreFromCampaignCheckpoint()) {
          this.startOrResumeGameplay();
          return;
        }
        this.resetSession();
        this.startOrResumeGameplay();
      },
      onReturnToTitle: () => {
        if (this.stateMachine.canTransition('READY')) {
          this.stateMachine.transition('READY');
        }
      },
      onRetryInit: () => {
        window.location.reload();
      },
      onDifficultyChange: (difficulty: DifficultyId) => {
        const res = this.difficultyManager.requestDifficulty(
          difficulty,
          this.bossManager?.hasActiveBoss ?? false,
        );
        if (!res.appliedImmediately) {
          this.showStatusBanner(`DIFFICULTY QUEUED (${difficulty}) // APPLIES AT NEXT CHECKPOINT`);
        }
      },
      onJournalClosed: () => {
        this.voiceAdapter?.stopCurrentVoice();
      },
      onResetTutorials: () => {
        this.campaignManager?.tutorials.resetAll();
        this.updateCampaignHud();
        this.eventBus.emit('tutorial:reset', {});
        this.showStatusBanner('TUTORIALS RESET', 'NORMAL', 'tutorials-reset');
      },
      onOpenTouchEditor: () => {
        if (!this.touchLayoutEditor) return;
        this.input.setGameplayActionsSuspended(true);
        this.touchLayoutEditor.open(
          this.cachedUserSettings.controls.touchLayout ?? DEFAULT_TOUCH_LAYOUT_PROFILE,
        );
      },
      onOpenCinematicCredits: () => {
        if (this.cinematicCredits) {
          this.launchCinematicCredits('MAIN_MENU');
        } else {
          this.uiScreenController?.openStandaloneCredits();
        }
      },
      onCaptureStateChanged: (capturing) => {
        this.input.setGameplayActionsSuspended(capturing);
      },
      onToggleFullscreen: () => {
        if (typeof document === 'undefined' || !document.fullscreenEnabled) return;
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        } else {
          void document.documentElement?.requestFullscreen?.().catch(() => {});
        }
      },
      getJournalContext: () => this.buildJournalContext(),
      onUiClickSound: () => {
        void this.audioManager?.initialize().then(() => {
          this.audioManager?.play('ui.button.activate');
        });
      },
    });
  }

  private applyDifficultySnapshot(): void {
    const snap = this.difficultyManager.getSnapshot();
    this.combatSystem?.setDifficultyScaling(
      snap.profile.incomingDamageMultiplier,
      snap.profile.playerDamageMultiplier,
    );
    this.healingController?.setHealAmount(snap.profile.healAmountPerCharge);
    this.weaponController?.ammo.setDifficultyReserveMultiplier(snap.profile.ammoReserveMultiplier);
    this.unrenderController.setDifficulty(snap.activeDifficulty);
    this.updateHealingHud();
    this.updateUnrenderHud();
    this.enemyManager?.setDifficultyTelegraphMultiplier(snap.profile.enemyTelegraphMultiplier);
    this.bossManager?.setDifficultyRecoveryMultiplier(snap.profile.bossRecoveryMultiplier);
    this.campaignTelemetry.setDifficulty(snap.activeDifficulty);
    if (this.dom.uiScreenDom?.titleDifficultySelect) {
      this.dom.uiScreenDom.titleDifficultySelect.value =
        snap.pendingDifficulty ?? snap.activeDifficulty;
    }
    if (this.dom.hudDifficultyBadge) {
      this.dom.hudDifficultyBadge.textContent = snap.activeDifficulty;
      this.dom.hudDifficultyBadge.classList.toggle('is-story', snap.activeDifficulty === 'STORY');
      this.dom.hudDifficultyBadge.classList.toggle('is-hard', snap.activeDifficulty === 'HARD');
    }
  }

  private startOrResumeGameplay(): void {
    if (
      this.stateMachine.state !== 'READY' &&
      this.stateMachine.state !== 'PAUSED' &&
      this.stateMachine.state !== 'DEFEATED'
    ) {
      return;
    }
    void this.audioManager?.initialize().then(() => {
      this.audioManager?.play('ui.button.activate');
      this.voiceAdapter?.preloadPrologue();
      this.musicManager?.preloadStartupEssentials();
      this.musicManager?.reconcile('gesture_unlock');
      void this.audioManager?.resume();
    });
    this.enterActiveGameplay();
  }

  private enterActiveGameplay(): void {
    if (this.input.shouldUsePointerLock()) {
      this.input.requestPointerLock();
    } else if (
      this.stateMachine.state === 'READY' ||
      this.stateMachine.state === 'PAUSED' ||
      this.stateMachine.state === 'DEFEATED'
    ) {
      this.loop.resetClock();
      this.stateMachine.transition('PLAYING');
    }
  }

  private syncInputModePresentation(mode: 'DESKTOP' | 'TOUCH'): void {
    const isTouch = mode === 'TOUCH';
    this.mobileControls?.setVisible(isTouch && this.stateMachine.isPlaying());
    if (this.dom.titleInputModeNote) {
      this.dom.titleInputModeNote.textContent = isTouch
        ? 'Touch Controls Active — Switchable anytime in Settings'
        : 'Keyboard & Mouse Ready — Touch Controls Supported';
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('input-mode-touch', isTouch);
    }
    this.cinematicCredits?.setInputMode(mode);
    this.updateCampaignHud();
    this.updateCausalityHud();
  }

  private applyUserSettings(snap: UserSettingsSnapshot): void {
    this.cachedUserSettings = snap;
    this.adaptiveQuality.setPreset(snap.graphics.preset);
    const effectiveGraphics = this.adaptiveQuality.buildEffectiveSettings(snap.graphics);
    this.renderSystem.applyGraphicsSettings(effectiveGraphics);
    this.sceneManager.applyGraphicsSettings(effectiveGraphics);
    this.combatEffects.applyGraphicsSettings(effectiveGraphics);
    if (typeof snap.graphics.showPerformanceStats === 'boolean') {
      this.performanceMonitor.setOverlayEnabled(snap.graphics.showPerformanceStats);
    }

    this.input.setInputModePreference(snap.controls.inputModePreference ?? 'AUTO');
    this.input.setMouseSensitivity(snap.controls.mouseSensitivity);
    this.input.setTouchSensitivity(snap.controls.touchSensitivity ?? 1.0);
    this.input.setTouchJoystickMode(snap.controls.touchJoystickMode ?? 'FLOATING');
    this.input.setTouchSprintMode(snap.controls.touchSprintMode ?? 'HOLD_BUTTON');
    this.input.setKeybindings(snap.controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS);
    this.cinematicCredits?.setKeybindings(
      snap.controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS,
    );
    this.mobileControls?.applyTouchLayout(
      snap.controls.touchLayout ?? DEFAULT_TOUCH_LAYOUT_PROFILE,
    );
    this.updateHudBottomLeftLegend(snap.controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS);
    this.input.setToggleCrouch(snap.controls.toggleCrouch);
    this.playerController?.setInvertY(snap.controls.invertY);
    this.dom.sensitivitySlider.value = snap.controls.mouseSensitivity.toFixed(2);
    this.dom.sensitivityValue.textContent = `${snap.controls.mouseSensitivity.toFixed(2)}x`;
    this.syncInputModePresentation(this.input.modeManager.getResolvedMode());

    this.dom.subtitleEnabledToggle.checked = snap.accessibility.subtitlesEnabled;
    this.dom.subtitleSizeButton.textContent = `SUBTITLE SIZE: ${snap.accessibility.subtitleSize}`;
    this.subtitleController?.updateSettings({
      enabled: snap.accessibility.subtitlesEnabled,
      size: snap.accessibility.subtitleSize,
      highContrastBg: true,
    });
    this.subtitleController?.applyAccessibility({
      opacity: snap.accessibility.subtitleOpacity,
      highContrast: snap.accessibility.highContrast,
      compactMode: snap.accessibility.subtitleCompact ?? true,
      showSpeaker: snap.accessibility.subtitleShowSpeaker ?? true,
    });
    this.syncResponsivePresentation();

    this.sceneManager.setReducedMotion(
      snap.accessibility.reducedMotion || snap.accessibility.reducedCameraShake,
    );
    this.cinematicCredits?.setReducedMotion(snap.accessibility.reducedMotion);
    this.combatEffects.setReducedScreenFlash(snap.accessibility.reducedScreenFlash);

    const hudMode = snap.accessibility.hudMode ?? 'MINIMAL';
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('a11y-high-contrast', snap.accessibility.highContrast);
      document.body.classList.toggle('a11y-reduced-motion', snap.accessibility.reducedMotion);
      document.body.classList.toggle('a11y-reduced-flash', snap.accessibility.reducedScreenFlash);
      document.body.classList.toggle('hud-mode-detailed', hudMode === 'DETAILED');
      document.body.classList.toggle('hud-mode-immersive', hudMode === 'IMMERSIVE');
    }
  }

  private launchCinematicCredits(source: CreditsLaunchSource): void {
    if (!this.cinematicCredits) return;
    if (!this.cinematicCredits.start({ source })) {
      return;
    }

    this.notifications.clearActiveAndQueue();
    this.input.setGameplayActionsSuspended(true);
    this.input.clearState();
    this.input.exitPointerLock();
    this.mobileControls?.setVisible(false);
    this.subtitleController?.clear();
    this.performanceMonitor.setOverlayEnabled(false);

    this.dom.hud.classList.add('is-ending-fading');
    this.dom.overlay.classList.add('hidden');
    if (source === 'CAMPAIGN_COMPLETION') {
      this.dom.completeOverlay.classList.add('is-fading-out');
    } else {
      this.uiScreenController?.closeSubModal(false);
    }

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('cinematic-credits-active', 'is-ending-transition');
    }

    this.cinematicCredits.setReducedMotion(this.cachedUserSettings.accessibility.reducedMotion);
    this.cinematicCredits.setKeybindings(this.input.getKeybindings());
    this.cinematicCredits.setInputMode(this.input.modeManager.getResolvedMode());

    if (source === 'MAIN_MENU') {
      void this.audioManager?.initialize().then(() => {
        this.musicManager?.startCreditsCue('main_menu_credits');
        void this.audioManager?.resume();
      });
    }
  }

  private handleCinematicCreditsReturn(source: CreditsLaunchSource): void {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('cinematic-credits-active', 'is-ending-transition');
    }
    this.dom.hud.classList.remove('is-ending-fading');
    this.dom.completeOverlay.classList.remove('is-fading-out');
    this.performanceMonitor.setOverlayEnabled(
      this.cachedUserSettings.graphics.showPerformanceStats ?? false,
    );

    if (source === 'CAMPAIGN_COMPLETION') {
      this.resetSession();
      if (this.stateMachine.canTransition('READY')) {
        this.stateMachine.transition('READY');
      } else {
        this.updateUIForState('READY');
      }
      return;
    }

    this.musicManager?.resetFull();
    const activeReg = this.regionRegistry?.getActiveRegionId();
    if (activeReg) {
      this.musicManager?.stateController.setRegion(activeReg);
    }
    this.musicManager?.setPaused(this.stateMachine.state === 'READY');
    this.input.setGameplayActionsSuspended(false);
    this.dom.overlay.classList.remove('hidden');
    this.uiScreenController?.showTitleScreen();
  }

  private hasAnyCheckpoint(): boolean {
    return Boolean(
      this.bossManager?.checkpointManager.hasCheckpoint ||
        this.campaignManager?.checkpoints.hasCheckpoint,
    );
  }

  private buildJournalContext() {
    const snap = this.campaignManager?.getProgressSnapshot();
    const navSnap = this.objectiveNav?.getSnapshot();
    const history = this.narrativeManager?.getDialogueManager().getHistory() ?? [];
    const collectedCores = new Set(this.bossManager?.coreManager.getCollectedCores() ?? []);
    const causal = this.causalityController?.getSnapshot();

    return {
      chapterLabel: snap?.activeChapterTitle ?? 'PROLOGUE — WAKE UP',
      chapterSummary: snap?.activeCheckpointLabel
        ? `Active Checkpoint: ${snap.activeCheckpointLabel}.`
        : 'Containment Wing NK-07 active.',
      objectiveTitle: snap?.activePrimaryObjective?.title ?? 'PROCEED',
      objectiveDetail: snap?.activePrimaryObjective?.description ?? '',
      ...(navSnap?.destinationLabel ? { destinationLabel: navSnap.destinationLabel } : {}),
      ...(navSnap?.guidanceHint
        ? { navigationHint: this.formatPrompt(navSnap.guidanceHint) }
        : {}),
      discoveredRecords: history.map((entry) => ({
        speaker: entry.speakerDisplayName,
        text: entry.text,
        chapterId: entry.chapterId,
      })),
      cores: [
        {
          id: 'sentinel-core',
          name: 'ACCESS CORE (SENTINEL)',
          collected: collectedCores.has('sentinel-core'),
        },
        {
          id: 'mason-core',
          name: 'STRUCTURE CORE (MASON)',
          collected: collectedCores.has('mason-core'),
        },
        {
          id: 'paradox-core',
          name: 'CONTINUITY CORE (PARADOX)',
          collected: collectedCores.has('paradox-core'),
        },
      ],
      ...(causal
        ? {
            causality: {
              activeInFoundry: this.regionRegistry?.getActiveRegionId() === 'structural-sector',
              circuitStatus:
                causal.gridCondition === 'MAIN_RESTORED'
                  ? 'SYSTEM RESTORED'
                  : causal.circuitCondition === 'REPAIRED'
                    ? 'CIRCUIT REPAIRED'
                    : 'CIRCUIT FAULTY',
              gridStatus: `GRID: ${causal.gridCondition.replace('_', ' ')} (${causal.mainMachineryState})`,
              routeStatus: `MAIN: ${causal.mainRouteAccessible ? 'OPEN' : 'SEALED'} · MAINT: ${causal.maintenanceRouteAccessible ? 'OPEN' : 'SEALED'}`,
              latestConsequence:
                causal.consequenceHistory[causal.consequenceHistory.length - 1]?.label ??
                'Awaiting Foundry terminal inspection.',
              consequenceLog: causal.consequenceHistory.map(
                (step) => `${step.sequenceIndex}. ${step.label}`,
              ),
            },
          }
        : {}),
    };
  }

  private formatPrompt(rawPrompt: string): string {
    return formatPromptForInputMode(
      rawPrompt,
      this.input.modeManager.getResolvedMode(),
      this.input.getKeybindings(),
    );
  }

  private syncResponsivePresentation(): void {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    this.subtitleController?.setResponsiveWrapChars(w < 640 ? 40 : 50);
    this.mobileControls?.applyTouchLayout(
      this.cachedUserSettings.controls.touchLayout ?? DEFAULT_TOUCH_LAYOUT_PROFILE,
      w,
      h,
    );
  }

  private updateHudBottomLeftLegend(kb: DesktopKeybindingMap): void {
    const el = this.dom.hudBottomLeftLegend;
    if (!el || typeof document === 'undefined' || typeof el.replaceChildren !== 'function') return;
    const entries: readonly [string, string][] = [
      [getMovementGroupLabel(kb), 'Move'],
      [getPrimaryBindingLabel(kb, 'SPRINT'), 'Sprint'],
      [getPrimaryBindingLabel(kb, 'CROUCH'), 'Crouch'],
      [getPrimaryBindingLabel(kb, 'JUMP'), 'Jump'],
      [getPrimaryBindingLabel(kb, 'PHASE_DASH'), 'Dash'],
      [getPrimaryBindingLabel(kb, 'HEAL'), 'Heal'],
      [getPrimaryBindingLabel(kb, 'PRIMARY_FIRE'), 'Fire'],
      [getPrimaryBindingLabel(kb, 'SECONDARY_AIM'), 'Aim'],
      [getPrimaryBindingLabel(kb, 'RELOAD'), 'Reload'],
      [`${getPrimaryBindingLabel(kb, 'WEAPON_SLOT_1')}/${getPrimaryBindingLabel(kb, 'WEAPON_SLOT_2')}`, 'Weapon'],
      [getPrimaryBindingLabel(kb, 'UNRENDER'), 'Unrender'],
      [getPrimaryBindingLabel(kb, 'INTERACT'), 'Interact'],
      [getPrimaryBindingLabel(kb, 'PAUSE'), 'Menu'],
    ];
    const nodes: Node[] = [];
    for (const [keyCap, actionName] of entries) {
      const kbd = document.createElement('span');
      kbd.className = 'key-hint';
      kbd.textContent = keyCap;
      nodes.push(kbd, document.createTextNode(` ${actionName} `));
    }
    el.replaceChildren(...nodes);
  }

  private computeDefeatHint(): string {
    let raw: string;
    switch (this.defeatedDuringBossId) {
      case 'sentinel':
        raw = 'TIP: Activate Diagnostic Mode [Q] to locate SENTINEL shield relays, use [F] Phase Dash across shockwaves, and [H] Vitality Recovery behind cover.';
        break;
      case 'mason':
        raw = 'TIP: Use elevated cover and [SPACE] Jump for clear sightlines when MASON reshapes pillars, disable Diagnostic conduits [Q], and heal with [H].';
        break;
      case 'paradox':
        raw = 'TIP: Match PARADOX dimensional alignment using [Q] to strike the true entity and channel [H] Vitality Recovery behind cover.';
        break;
      case 'axon':
        raw = 'TIP: Switch realities [Q], synchronize all three Guardian Cores, use [F] Phase Dash clear of convergence rings, and conserve [H] Recovery.';
        break;
      default:
        raw = 'TIP: Toggle Diagnostic Mode [Q] for weak points, [F] Phase Dash to evade, [SPACE] Jump, and [H] Vitality Recovery.';
        break;
    }
    return this.formatPrompt(raw);
  }

  private setHudText(el: HTMLElement, nextText: string): void {
    if (this.hudTextCache.get(el) === nextText) return;
    this.hudTextCache.set(el, nextText);
    el.textContent = nextText;
  }

  private setHudWidth(el: HTMLElement, nextWidth: string): void {
    if (this.hudWidthCache.get(el) === nextWidth) return;
    this.hudWidthCache.set(el, nextWidth);
    el.style.width = nextWidth;
  }

  private setHudFlag(el: HTMLElement, cls: string, active: boolean): void {
    let flags = this.hudFlagCache.get(el);
    if (!flags) {
      flags = new Map<string, boolean>();
      this.hudFlagCache.set(el, flags);
    }
    if (flags.get(cls) === active) return;
    flags.set(cls, active);
    el.classList.toggle(cls, active);
  }
}
