import { AbilityController } from '../abilities/AbilityController';
import { PhaseDashAbility } from '../abilities/PhaseDashAbility';
import { AnchorActionExecutor } from '../anchors/AnchorActionExecutor';
import { AnchorInteractionSystem } from '../anchors/AnchorInteractionSystem';
import { GeometryAnchorManager } from '../anchors/GeometryAnchorManager';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { InputManager } from '../player/InputManager';
import { PlayerController } from '../player/PlayerController';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../puzzles/CalibrationSequence01';
import { PuzzleManager } from '../puzzles/PuzzleManager';
import { RealityManager } from '../reality/RealityManager';
import type { RealityMode } from '../reality/RealityTypes';
import { RenderSystem } from '../render/RenderSystem';
import { SceneManager } from '../render/SceneManager';
import { createGreyboxLabLayout, type GreyboxLabLayout } from '../world/GreyboxLabLayout';
import { GameLoop } from './GameLoop';
import { GameStateMachine } from './GameStateMachine';
import { TimeManager } from './TimeManager';
import { TypedEventBus, type EngineEventMap, type GameState } from './TypedEventBus';

export interface EngineUIDom {
  readonly canvas: HTMLCanvasElement;
  readonly hud: HTMLElement;
  readonly hudStatus: HTMLElement;
  readonly hudReality: HTMLElement;
  readonly hudPuzzle: HTMLElement;
  readonly hudWarning: HTMLElement;
  readonly hudPrompt: HTMLElement;
  readonly hudReticle: HTMLElement;
  readonly realityFx: HTMLElement;
  readonly dashFx: HTMLElement;
  readonly hudDashState: HTMLElement;
  readonly hudDashBar: HTMLElement;
  readonly overlay: HTMLElement;
  readonly overlayTitle: HTMLElement;
  readonly overlaySubtitle: HTMLElement;
  readonly startButton: HTMLButtonElement;
  readonly sensitivitySlider: HTMLInputElement;
  readonly sensitivityValue: HTMLElement;
  readonly overlayError: HTMLElement;
}

/**
 * Top-level orchestrator binding Core Loop, State Machine, Input,
 * Dual Reality Manager, Geometry Anchors, Puzzle Manager, Abilities (Phase Dash),
 * Rapier PhysicsWorld, NK-07 PlayerController, Three.js Scene/Renderer, and HUD overlay.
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

  private readonly dom: EngineUIDom;
  private readonly renderSystem: RenderSystem;
  private readonly sceneManager: SceneManager;
  private readonly input: InputManager;

  private layout: GreyboxLabLayout | null = null;
  private playerController: PlayerController | null = null;
  private anchorManager: GeometryAnchorManager | null = null;
  private anchorInteraction: AnchorInteractionSystem | null = null;
  private puzzleManager: PuzzleManager | null = null;

  private readonly unsubscribers: Array<() => void> = [];
  private statusTimerId: number | null = null;
  private disposed = false;

  constructor(dom: EngineUIDom) {
    this.dom = dom;
    this.stateMachine = new GameStateMachine('BOOT', this.eventBus);
    this.phaseDash = this.abilityController.register(new PhaseDashAbility({}, this.eventBus));

    this.sceneManager = new SceneManager(window.innerWidth / Math.max(1, window.innerHeight));
    this.renderSystem = new RenderSystem(dom.canvas, (width, height) => {
      this.sceneManager.setAspect(width, height);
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

  /** Asynchronously initialize Rapier physics, facility, anchors, puzzles, and enter READY. */
  async init(): Promise<void> {
    try {
      const layout = createGreyboxLabLayout();
      this.layout = layout;
      this.sceneManager.buildGreyboxLab(layout);

      await this.physics.init(layout.spawnPoint);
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
      this.anchorManager.registerAll(CALIBRATION_SEQUENCE_01_ANCHORS);

      this.anchorInteraction = new AnchorInteractionSystem(
        this.anchorManager,
        this.physics,
        this.eventBus,
      );

      this.puzzleManager = new PuzzleManager(this.anchorManager, this.eventBus);
      this.puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);

      this.physics.setActiveReality(this.realityManager.mode);
      this.sceneManager.applyRealityMode(this.realityManager.mode, false);
      this.updateRealityHud(this.realityManager.mode);
      this.updateDashHud();

      this.playerController = new PlayerController(
        this.physics,
        layout.spawnYawRad,
        {},
        this.eventBus,
        this.phaseDash,
      );
      this.syncCameraPose();

      this.input.setRealityToggleHandler(() => {
        this.realityManager.toggle();
      });
      this.input.setInteractHandler(() => {
        this.anchorInteraction?.tryInteract(
          this.realityManager.mode,
          this.stateMachine.isPlaying(),
        );
      });
      this.input.setPhaseDashHandler(() => {
        this.playerController?.triggerPhaseDash(
          this.input.getMovementAxes(),
          this.stateMachine.isPlaying(),
        );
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

  /** Full game-session reset API restoring initial player, abilities, reality, anchors, and puzzles. */
  resetSession(): void {
    if (!this.layout || !this.playerController) return;
    this.clearStatusTimer();
    this.dom.dashFx.classList.remove('is-active');
    this.sceneManager.setDashFovActive(false);
    this.anchorInteraction?.clearTarget();
    this.abilityController.resetAll();
    this.anchorManager?.resetAll();
    this.puzzleManager?.resetAll();
    this.realityManager.resetToDefault();
    this.physics.setActiveReality('RENDERED');
    this.sceneManager.applyRealityMode('RENDERED', false);
    this.playerController.resetTo(this.layout.spawnPoint, this.layout.spawnYawRad);
    this.syncCameraPose();
    this.updateRealityHud('RENDERED');
    this.updateDashHud();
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
    this.input.detach();

    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    this.dom.startButton.removeEventListener('click', this.handleStartClick);
    this.dom.sensitivitySlider.removeEventListener('input', this.handleSensitivityInput);

    this.puzzleManager?.dispose();
    this.physics.dispose();
    this.sceneManager.dispose();
    this.renderSystem.dispose();
    this.eventBus.clear();
  }

  private bindEvents(): void {
    this.dom.startButton.addEventListener('click', this.handleStartClick);
    this.dom.sensitivitySlider.addEventListener('input', this.handleSensitivityInput);

    this.unsubscribers.push(
      this.eventBus.on('state:changed', ({ to }) => {
        this.updateUIForState(to);
      }),
      this.eventBus.on('input:pointerlock', ({ locked }) => {
        if (locked) {
          if (this.stateMachine.state === 'READY' || this.stateMachine.state === 'PAUSED') {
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
        } else {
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
    );
  }

  private handleFixedUpdate(fixedDt: number): void {
    if (!this.playerController || !this.stateMachine.isPlaying()) return;
    const axes = this.input.getMovementAxes();
    const sprinting = this.input.isSprinting();
    this.playerController.step(fixedDt, axes, sprinting);
    this.anchorManager?.update(fixedDt);
    this.puzzleManager?.checkPlayerPosition(this.playerController.bodyPosition);
    this.anchorInteraction?.update(
      this.playerController.getCameraPose(),
      this.realityManager.mode,
      true,
    );
    this.updateDashHud();
  }

  private handleRender(frameDelta: number): void {
    if (this.playerController && this.stateMachine.isPlaying()) {
      const lookDelta = this.input.consumeLookDelta();
      if (lookDelta.x !== 0 || lookDelta.y !== 0) {
        this.playerController.applyLookDelta(lookDelta);
      }
      this.syncCameraPose();
      this.sceneManager.update(frameDelta);
    }

    this.renderSystem.render(this.sceneManager.scene, this.sceneManager.camera);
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
    switch (state) {
      case 'READY':
        this.dom.hud.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        this.dom.overlayTitle.textContent = 'AXON: THE LAST ITERATION';
        this.dom.overlaySubtitle.textContent = 'Every escape has happened before.';
        this.dom.startButton.textContent = 'ENTER SIMULATION';
        break;
      case 'PLAYING':
        this.dom.overlay.classList.add('hidden');
        this.dom.hud.classList.remove('hidden');
        this.dom.hudStatus.textContent = this.playerController?.isGrounded ? 'GROUNDED' : 'AIRBORNE';
        this.updateDashHud();
        break;
      case 'PAUSED':
        this.clearStatusTimer();
        this.dom.dashFx.classList.remove('is-active');
        this.sceneManager.setDashFovActive(false);
        this.anchorInteraction?.clearTarget();
        this.dom.hudPrompt.classList.add('hidden');
        this.dom.hudWarning.classList.add('hidden');
        this.dom.hud.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        this.dom.overlayTitle.textContent = 'SIMULATION PAUSED';
        this.dom.overlaySubtitle.textContent = 'Pointer lock released. Resume when ready.';
        this.dom.startButton.textContent = 'RESUME SIMULATION';
        break;
      case 'BOOT':
      case 'ERROR':
        this.dom.hud.classList.add('hidden');
        this.dom.overlay.classList.remove('hidden');
        break;
    }
  }

  private readonly handleStartClick = (): void => {
    if (this.stateMachine.state !== 'READY' && this.stateMachine.state !== 'PAUSED') return;
    this.dom.startButton.blur();
    this.input.requestPointerLock();
  };

  private readonly handleSensitivityInput = (): void => {
    const val = Number(this.dom.sensitivitySlider.value);
    if (!Number.isFinite(val)) return;
    this.input.setMouseSensitivity(val);
    this.dom.sensitivityValue.textContent = `${val.toFixed(2)}x`;
  };
}
