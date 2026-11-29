import {
  computeViewForward,
  type AnchorRaycastDriver,
  type CameraRayInput,
} from '../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import {
  CAUSALITY_BACKUP_PISTON_ID,
  CAUSALITY_CIRCUIT_ANCHOR_ID,
  CAUSALITY_MAIN_ROUTE_GATE_ID,
  CAUSALITY_MAIN_SHUTTLE_ID,
  CAUSALITY_MAINTENANCE_HATCH_ID,
  CAUSALITY_OBJECTIVE_BACKUP,
  CAUSALITY_OBJECTIVE_RESTORED,
  CAUSALITY_PISTON_POSITIONS,
  CAUSALITY_POWER_TERMINAL_DEF,
  CAUSALITY_SHUTTLE_POSITIONS,
  type CausalityTerminalDefinition,
} from './CausalityConfig';
import type {
  CausalBackupPowerState,
  CausalCircuitCondition,
  CausalConsequenceEntry,
  CausalConsequenceStep,
  CausalGridCondition,
  CausalMachineryState,
  CausalOutcomeKind,
  CausalityPhysicsDriver,
  CausalitySnapshot,
  CausalityTargetInfo,
  CausalityVisualDriver,
} from './CausalityTypes';

interface KinematicTranslation {
  readonly boxId: string;
  readonly from: Vec3Tuple;
  readonly to: Vec3Tuple;
  readonly duration: number;
  elapsed: number;
}

export interface CausalityControllerOptions {
  readonly physics: CausalityPhysicsDriver;
  readonly raycaster?: AnchorRaycastDriver;
  readonly eventBus?: TypedEventBus<EngineEventMap>;
  readonly visualDriver?: CausalityVisualDriver;
  readonly objectDriver?: {
    setObjectUnlocked(targetId: string, unlocked: boolean): void;
    setObjectPosition(targetId: string, position: Vec3Tuple): void;
  };
  readonly terminalDef?: CausalityTerminalDefinition;
}

export interface CausalityActivationResult {
  readonly triggered: boolean;
  readonly outcome: CausalOutcomeKind;
  readonly reason: string;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

/**
 * Authoritative coordinator for **THE CAUSALITY PROTOCOL** (Path A — The Domino Protocol)
 * inside AETHERION's Structural Foundry sector.
 *
 * Single identical player interaction (`ACTIVATE POWER DISTRIBUTION` via `[E]` in Rendered Reality)
 * evaluates live structural repair state originating strictly from UNRENDER / Geometry Anchor
 * repair (`anchor-ch02-causality-circuit`) and executes multi-step prerequisite-chained causal
 * consequences across power distribution, physical Rapier machinery/barriers, emergency energy
 * recovery, and campaign progression.
 */
export class CausalityController {
  private readonly physics: CausalityPhysicsDriver;
  private readonly raycaster: AnchorRaycastDriver | undefined;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly visualDriver: CausalityVisualDriver | undefined;
  private readonly objectDriver:
    | {
        setObjectUnlocked(targetId: string, unlocked: boolean): void;
        setObjectPosition(targetId: string, position: Vec3Tuple): void;
      }
    | undefined;
  private readonly terminalDef: CausalityTerminalDefinition;
  private readonly unsubscribers: Array<() => void> = [];

  private circuitCondition: CausalCircuitCondition = 'FAULTY';
  private gridCondition: CausalGridCondition = 'STANDBY';
  private mainMachineryState: CausalMachineryState = 'OFFLINE';
  private backupPowerState: CausalBackupPowerState = 'INACTIVE';
  private mainRouteAccessible = false;
  private maintenanceRouteAccessible = false;
  private emergencyRechargeAvailable = false;
  private readonly completedObjectives = new Set<string>();
  private lastOutcome: CausalOutcomeKind = 'NONE';
  private terminalActivationCount = 0;
  private readonly consequenceHistory: CausalConsequenceEntry[] = [];

  private shuttlePosition: Vec3Tuple = { ...CAUSALITY_SHUTTLE_POSITIONS.disengaged };
  private readonly prevShuttlePosition = { ...CAUSALITY_SHUTTLE_POSITIONS.disengaged };
  private backupPistonPosition: Vec3Tuple = { ...CAUSALITY_PISTON_POSITIONS.stowed };
  private readonly prevBackupPistonPosition = { ...CAUSALITY_PISTON_POSITIONS.stowed };
  private readonly tmpInterpShuttle: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  private readonly tmpInterpPiston: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  private activeTranslations: KinematicTranslation[] = [];
  private currentTarget: CausalityTargetInfo | null = null;
  private lastKnownReality: RealityMode = 'RENDERED';

  constructor(options: CausalityControllerOptions) {
    this.physics = options.physics;
    this.raycaster = options.raycaster;
    this.eventBus = options.eventBus;
    this.visualDriver = options.visualDriver;
    this.objectDriver = options.objectDriver;
    this.terminalDef = options.terminalDef ?? CAUSALITY_POWER_TERMINAL_DEF;

    if (this.eventBus) {
      this.unsubscribers.push(
        this.eventBus.on('anchor:actionCompleted', ({ anchorId }) => {
          if (anchorId === CAUSALITY_CIRCUIT_ANCHOR_ID) {
            this.handleCircuitAnchorRepaired();
          }
        }),
        this.eventBus.on('reality:changed', ({ to }) => {
          this.lastKnownReality = to;
          this.syncVisuals();
        }),
      );
    }

    this.syncPhysicalBarriersAndPositions();
  }

  get targetedTerminal(): CausalityTargetInfo | null {
    return this.currentTarget;
  }

  get isCircuitRepaired(): boolean {
    return this.circuitCondition === 'REPAIRED';
  }

  get isMainRouteAccessible(): boolean {
    return this.mainRouteAccessible;
  }

  get isMaintenanceRouteAccessible(): boolean {
    return this.maintenanceRouteAccessible;
  }

  get isEmergencyRechargeAvailable(): boolean {
    return this.emergencyRechargeAvailable;
  }

  get hasActiveMachineryMotion(): boolean {
    return this.activeTranslations.length > 0;
  }

  /**
   * Update camera targeting for `causality-structural-power-terminal`.
   */
  updateTarget(
    camera: CameraRayInput,
    currentReality: RealityMode,
    isPlaying: boolean,
    isBossActive: boolean,
  ): CausalityTargetInfo | null {
    this.lastKnownReality = currentReality;
    if (!isPlaying) {
      this.setTarget(null);
      return null;
    }

    const forward = computeViewForward(camera.yaw, camera.pitch);
    const dx = this.terminalDef.position.x - camera.position.x;
    const dy = this.terminalDef.position.y + 1.15 - camera.position.y;
    const dz = this.terminalDef.position.z - camera.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > this.terminalDef.interactionRadius) {
      this.setTarget(null);
      return null;
    }

    const inv = dist > 1e-5 ? 1 / dist : 1;
    const toTarget: Vec3Tuple = { x: dx * inv, y: dy * inv, z: dz * inv };
    const dot = toTarget.x * forward.x + toTarget.y * forward.y + toTarget.z * forward.z;
    if (dot < 0.42 && dist > 1.75) {
      this.setTarget(null);
      return null;
    }

    if (this.raycaster) {
      const checkDist = Math.max(0.05, dist - 0.45);
      const wallHit = this.raycaster.castRay(camera.position, toTarget, checkDist, currentReality);
      if (wallHit !== null) {
        this.setTarget(null);
        return null;
      }
    }

    let canInteract = true;
    let prompt = '[E] ACTIVATE POWER DISTRIBUTION';
    let statusMessage =
      this.circuitCondition === 'REPAIRED'
        ? 'STRUCTURAL CIRCUIT REPAIRED // READY FOR MAIN RESTORATION'
        : 'WARNING: STRUCTURAL CIRCUIT FAULT DETECTED // UNRENDER [Q] TO INSPECT';

    if (this.gridCondition === 'MAIN_RESTORED') {
      canInteract = false;
      prompt = 'MAIN SYSTEM OPERATIONAL — CAUSAL RESTORATION COMPLETE';
      statusMessage = 'MAIN FOUNDRY POWER RESTORED';
    } else if (isBossActive) {
      canInteract = false;
      prompt = `${this.terminalDef.displayName} — LOCKED DURING GUARDIAN ENGAGEMENT`;
      statusMessage = 'GUARDIAN LOCKOUT ACTIVE';
    } else if (currentReality !== this.terminalDef.requiredReality) {
      canInteract = false;
      prompt = 'POWER TERMINAL REQUIRES RENDERED MODE ([Q])';
      statusMessage = 'SWITCH TO RENDERED REALITY TO OPERATE HARDWARE';
    } else if (this.gridCondition === 'ISOLATED_BACKUP' && this.circuitCondition === 'FAULTY') {
      canInteract = false;
      prompt = 'CIRCUIT ISOLATED — REPAIR FAULT IN DIAGNOSTIC [Q] BEFORE REACTIVATING';
      statusMessage = 'BACKUP POWER ACTIVE // MAINTENANCE ROUTE OPEN';
    }

    const info: CausalityTargetInfo = {
      terminalId: this.terminalDef.id,
      displayName: this.terminalDef.displayName,
      distance: dist,
      prompt,
      canInteract,
      statusMessage,
    };
    this.setTarget(info);
    return info;
  }

  /**
   * Identical player interaction (`[E]` ACTIVATE POWER DISTRIBUTION) producing Outcome A or
   * Outcome B dynamically based on whether the Diagnostic fault circuit has been repaired.
   */
  activatePowerDistribution(
    currentReality: RealityMode,
    isPlaying: boolean,
    isBossActive: boolean,
  ): CausalityActivationResult {
    this.lastKnownReality = currentReality;
    if (!isPlaying || isBossActive || !this.currentTarget) {
      return { triggered: false, outcome: 'NONE', reason: 'Terminal unavailable' };
    }
    if (currentReality !== this.terminalDef.requiredReality) {
      return {
        triggered: false,
        outcome: 'NONE',
        reason: 'SWITCH TO RENDERED REALITY [Q]',
      };
    }

    // Prevent duplicate execution / duplicate rewards when state has already resolved
    if (this.gridCondition === 'MAIN_RESTORED') {
      return {
        triggered: false,
        outcome: 'NONE',
        reason: 'MAIN SYSTEM ALREADY OPERATIONAL',
      };
    }
    if (this.gridCondition === 'ISOLATED_BACKUP' && this.circuitCondition === 'FAULTY') {
      return {
        triggered: false,
        outcome: 'NONE',
        reason: 'CIRCUIT ISOLATED — REPAIR BUS IN DIAGNOSTIC [Q]',
      };
    }

    this.terminalActivationCount += 1;
    this.eventBus?.emit('causality:terminalActivated', {
      terminalId: this.terminalDef.id,
      circuitCondition: this.circuitCondition,
      activationCount: this.terminalActivationCount,
    });

    if (this.circuitCondition === 'REPAIRED') {
      return this.executeStableRestorationChain();
    }
    return this.executeCircuitIsolationChain();
  }

  /**
   * Advance kinematic machinery interpolation (`causality-main-shuttle`, `causality-backup-piston`)
   * deterministically with `fixedDt`.
   */
  update(fixedDt: number): void {
    this.prevShuttlePosition.x = this.shuttlePosition.x;
    this.prevShuttlePosition.y = this.shuttlePosition.y;
    this.prevShuttlePosition.z = this.shuttlePosition.z;
    this.prevBackupPistonPosition.x = this.backupPistonPosition.x;
    this.prevBackupPistonPosition.y = this.backupPistonPosition.y;
    this.prevBackupPistonPosition.z = this.backupPistonPosition.z;
    if (fixedDt <= 0 || this.activeTranslations.length === 0) return;

    const remaining: KinematicTranslation[] = [];
    let shuttleCompleted = false;
    for (const job of this.activeTranslations) {
      job.elapsed += fixedDt;
      const progress = Math.min(1, job.elapsed / Math.max(1e-4, job.duration));
      const pos = lerpVec3(job.from, job.to, easeInOutCubic(progress));

      if (job.boxId === CAUSALITY_MAIN_SHUTTLE_ID) {
        this.shuttlePosition = pos;
      } else if (job.boxId === CAUSALITY_BACKUP_PISTON_ID) {
        this.backupPistonPosition = pos;
      }

      this.physics.setKinematicBoxPosition(job.boxId, pos);
      this.objectDriver?.setObjectPosition(job.boxId, pos);
      this.visualDriver?.setObjectPosition?.(job.boxId, pos);

      if (progress < 1) {
        remaining.push(job);
      } else if (job.boxId === CAUSALITY_MAIN_SHUTTLE_ID) {
        shuttleCompleted = true;
      }
    }
    this.activeTranslations = remaining;
    if (shuttleCompleted) {
      this.finalizeMainRouteAuthorization();
    } else if (remaining.length === 0) {
      this.syncVisuals();
    }
  }

  clearTarget(): void {
    this.setTarget(null);
  }

  /**
   * Restore causal state cleanly for full new campaign reset.
   */
  resetNewCampaign(): void {
    this.circuitCondition = 'FAULTY';
    this.gridCondition = 'STANDBY';
    this.mainMachineryState = 'OFFLINE';
    this.backupPowerState = 'INACTIVE';
    this.mainRouteAccessible = false;
    this.maintenanceRouteAccessible = false;
    this.emergencyRechargeAvailable = false;
    this.completedObjectives.clear();
    this.lastOutcome = 'NONE';
    this.terminalActivationCount = 0;
    this.consequenceHistory.length = 0;
    this.activeTranslations = [];
    this.shuttlePosition = { ...CAUSALITY_SHUTTLE_POSITIONS.disengaged };
    this.backupPistonPosition = { ...CAUSALITY_PISTON_POSITIONS.stowed };
    this.snapVisualPresentation();
    this.setTarget(null);
    this.syncPhysicalBarriersAndPositions();
    this.emitStateChanged();
  }

  /**
   * Preserves resolved causal state across checkpoint recovery outside New Campaign,
   * re-syncing Rapier colliders and kinematic positions cleanly.
   */
  reconcileAfterCheckpointRestore(): void {
    this.activeTranslations = [];
    this.shuttlePosition =
      this.mainMachineryState === 'OPERATIONAL'
        ? { ...CAUSALITY_SHUTTLE_POSITIONS.operational }
        : { ...CAUSALITY_SHUTTLE_POSITIONS.disengaged };
    this.backupPistonPosition =
      this.backupPowerState === 'ACTIVE'
        ? { ...CAUSALITY_PISTON_POSITIONS.active }
        : { ...CAUSALITY_PISTON_POSITIONS.stowed };
    this.snapVisualPresentation();
    this.setTarget(null);
    this.syncPhysicalBarriersAndPositions();
    if (this.mainMachineryState === 'OPERATIONAL' && !this.mainRouteAccessible) {
      this.finalizeMainRouteAuthorization();
    } else {
      this.emitStateChanged();
    }
  }

  getSnapshot(): CausalitySnapshot {
    return {
      circuitCondition: this.circuitCondition,
      gridCondition: this.gridCondition,
      mainMachineryState: this.mainMachineryState,
      backupPowerState: this.backupPowerState,
      mainRouteAccessible: this.mainRouteAccessible,
      maintenanceRouteAccessible: this.maintenanceRouteAccessible,
      emergencyRechargeAvailable: this.emergencyRechargeAvailable,
      completedCausalObjectives: Array.from(this.completedObjectives),
      lastOutcome: this.lastOutcome,
      terminalActivationCount: this.terminalActivationCount,
      consequenceHistory: [...this.consequenceHistory],
      shuttlePosition: { ...this.shuttlePosition },
      backupPistonPosition: { ...this.backupPistonPosition },
    };
  }

  dispose(): void {
    for (const off of this.unsubscribers.splice(0)) {
      off();
    }
    this.visualDriver?.dispose?.();
  }

  /** Smoothly interpolate Causality machinery visuals between fixed simulation ticks. */
  syncInterpolatedVisuals(alpha: number): void {
    if (this.activeTranslations.length === 0) return;
    const t = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1;
    this.tmpInterpShuttle.x =
      this.prevShuttlePosition.x + (this.shuttlePosition.x - this.prevShuttlePosition.x) * t;
    this.tmpInterpShuttle.y =
      this.prevShuttlePosition.y + (this.shuttlePosition.y - this.prevShuttlePosition.y) * t;
    this.tmpInterpShuttle.z =
      this.prevShuttlePosition.z + (this.shuttlePosition.z - this.prevShuttlePosition.z) * t;
    this.tmpInterpPiston.x =
      this.prevBackupPistonPosition.x +
      (this.backupPistonPosition.x - this.prevBackupPistonPosition.x) * t;
    this.tmpInterpPiston.y =
      this.prevBackupPistonPosition.y +
      (this.backupPistonPosition.y - this.prevBackupPistonPosition.y) * t;
    this.tmpInterpPiston.z =
      this.prevBackupPistonPosition.z +
      (this.backupPistonPosition.z - this.prevBackupPistonPosition.z) * t;

    this.objectDriver?.setObjectPosition(CAUSALITY_MAIN_SHUTTLE_ID, this.tmpInterpShuttle);
    this.visualDriver?.setObjectPosition?.(CAUSALITY_MAIN_SHUTTLE_ID, this.tmpInterpShuttle);
    this.objectDriver?.setObjectPosition(CAUSALITY_BACKUP_PISTON_ID, this.tmpInterpPiston);
    this.visualDriver?.setObjectPosition?.(CAUSALITY_BACKUP_PISTON_ID, this.tmpInterpPiston);
  }

  snapVisualPresentation(): void {
    this.prevShuttlePosition.x = this.shuttlePosition.x;
    this.prevShuttlePosition.y = this.shuttlePosition.y;
    this.prevShuttlePosition.z = this.shuttlePosition.z;
    this.prevBackupPistonPosition.x = this.backupPistonPosition.x;
    this.prevBackupPistonPosition.y = this.backupPistonPosition.y;
    this.prevBackupPistonPosition.z = this.backupPistonPosition.z;
  }

  private handleCircuitAnchorRepaired(): void {
    if (this.circuitCondition === 'REPAIRED') return;
    this.circuitCondition = 'REPAIRED';
    this.pushConsequence('CIRCUIT_REPAIRED', 'STRUCTURAL CONNECTION RESTORED');
    this.eventBus?.emit('causality:circuitResolved', {
      circuitCondition: 'REPAIRED',
      source: 'ANCHOR_REPAIR',
    });
    this.emitStateChanged();
  }

  /**
   * Outcome A: 5-step prerequisite-chained stable restoration sequence.
   */
  private executeStableRestorationChain(): CausalityActivationResult {
    // Consequence 1: Power transfers into repaired structural circuit
    if (this.circuitCondition !== 'REPAIRED') {
      return { triggered: false, outcome: 'NONE', reason: 'Circuit not repaired' };
    }
    this.gridCondition = 'MAIN_RESTORED';
    this.lastOutcome = 'STABLE_RESTORATION';
    this.pushConsequence('POWER_TRANSFERRED', 'POWER TRANSFERRED TO REPAIRED CIRCUIT');
    this.eventBus?.emit('causality:powerTransferred', {
      target: 'MAIN',
      faultDetected: false,
      gridCondition: this.gridCondition,
    });

    // Consequence 2: Operational power enables Foundry transfer machinery & steps down backup demand.
    // Main Route gate unlocking & objective resolution wait until the shuttle physically docks.
    if (this.gridCondition !== 'MAIN_RESTORED') {
      return { triggered: false, outcome: 'NONE', reason: 'Power transfer incomplete' };
    }
    this.mainMachineryState = 'OPERATIONAL';
    if (this.backupPowerState === 'ACTIVE') {
      this.backupPowerState = 'TRANSFERRED_TO_MAIN';
    }
    this.enqueueTranslation(
      CAUSALITY_MAIN_SHUTTLE_ID,
      this.shuttlePosition,
      CAUSALITY_SHUTTLE_POSITIONS.operational,
      CAUSALITY_SHUTTLE_POSITIONS.durationSeconds,
    );
    this.pushConsequence('MAIN_MACHINERY_OPERATIONAL', 'TRANSFER SHUTTLE ENGAGING');
    this.eventBus?.emit('causality:machineryChanged', {
      mainMachineryState: this.mainMachineryState,
      shuttleOperational: true,
      backupPistonActive: false,
    });

    this.emitStateChanged();
    return {
      triggered: true,
      outcome: 'STABLE_RESTORATION',
      reason: 'MAIN TRANSFER SHUTTLE ENGAGED — AUTHORIZING ROUTE',
    };
  }

  /**
   * Consequences 3–5: Executed once the physical Foundry shuttle finishes docking.
   */
  private finalizeMainRouteAuthorization(): void {
    if (this.gridCondition !== 'MAIN_RESTORED' || this.mainMachineryState !== 'OPERATIONAL') {
      return;
    }

    if (!this.mainRouteAccessible) {
      this.physics.setColliderUnlocked(CAUSALITY_MAIN_ROUTE_GATE_ID, true);
      this.objectDriver?.setObjectUnlocked(CAUSALITY_MAIN_ROUTE_GATE_ID, true);
      this.visualDriver?.setObjectUnlocked?.(CAUSALITY_MAIN_ROUTE_GATE_ID, true);
      this.eventBus?.emit('causality:circuitResolved', {
        circuitCondition: 'REPAIRED',
        source: 'SYSTEM_VALIDATION',
      });

      this.mainRouteAccessible = true;
      this.pushConsequence('MAIN_ROUTE_OPENED', 'MAIN FOUNDRY ROUTE AUTHORIZED');
      this.eventBus?.emit('causality:routeChanged', {
        route: 'MAIN',
        accessible: true,
      });
    }

    if (this.mainRouteAccessible && !this.completedObjectives.has(CAUSALITY_OBJECTIVE_RESTORED)) {
      this.completedObjectives.add(CAUSALITY_OBJECTIVE_RESTORED);
      this.pushConsequence('CAUSAL_OBJECTIVE_RESOLVED', 'CAUSALITY PROTOCOL STABILIZED');
      this.eventBus?.emit('causality:objectiveResolved', {
        objectiveId: CAUSALITY_OBJECTIVE_RESTORED,
        outcome: 'STABLE_RESTORATION',
      });
    }

    this.emitStateChanged();
  }

  /**
   * Outcome B: 5-step prerequisite-chained circuit isolation & emergency recovery sequence.
   */
  private executeCircuitIsolationChain(): CausalityActivationResult {
    // Consequence 1: Power surges into unresolved faulty circuit
    this.pushConsequence('CIRCUIT_FAULT_DETECTED', 'STRUCTURAL FAULT DETECTED');
    this.eventBus?.emit('causality:powerTransferred', {
      target: 'MAIN',
      faultDetected: true,
      gridCondition: this.gridCondition,
    });

    // Consequence 2: Protection breaker isolates main bus and keeps main route sealed
    this.gridCondition = 'ISOLATED_BACKUP';
    this.mainMachineryState = 'ISOLATED';
    this.mainRouteAccessible = false;
    this.lastOutcome = 'CIRCUIT_ISOLATION';
    this.physics.setColliderUnlocked(CAUSALITY_MAIN_ROUTE_GATE_ID, false);
    this.objectDriver?.setObjectUnlocked(CAUSALITY_MAIN_ROUTE_GATE_ID, false);
    this.pushConsequence('MAIN_CIRCUIT_ISOLATED', 'MAIN CIRCUIT ISOLATED');
    this.eventBus?.emit('causality:powerIsolated', {
      reason: 'UNRESOLVED STRUCTURAL CIRCUIT FAULT',
      gridCondition: this.gridCondition,
    });

    // Consequence 3: Reroute available load into backup bus & engage backup hydraulic piston
    if (this.mainMachineryState !== 'ISOLATED') {
      return { triggered: false, outcome: 'NONE', reason: 'Circuit isolation failed' };
    }
    this.backupPowerState = 'ACTIVE';
    this.emergencyRechargeAvailable = true;
    this.enqueueTranslation(
      CAUSALITY_BACKUP_PISTON_ID,
      this.backupPistonPosition,
      CAUSALITY_PISTON_POSITIONS.active,
      CAUSALITY_PISTON_POSITIONS.durationSeconds,
    );
    this.pushConsequence('BACKUP_POWER_REDIRECTED', 'BACKUP POWER REDIRECTED');
    this.pushConsequence('EMERGENCY_RECHARGE_ENABLED', 'EMERGENCY REALITY CAPACITOR ONLINE');
    this.eventBus?.emit('causality:backupActivated', {
      backupPowerState: this.backupPowerState,
      emergencyRechargeAvailable: this.emergencyRechargeAvailable,
    });
    this.eventBus?.emit('causality:machineryChanged', {
      mainMachineryState: this.mainMachineryState,
      shuttleOperational: false,
      backupPistonActive: true,
    });

    // Consequence 4: Backup power physically unlocks Maintenance Hatch & Substation
    if (this.backupPowerState !== 'ACTIVE') {
      return { triggered: false, outcome: 'NONE', reason: 'Backup power inactive' };
    }
    this.maintenanceRouteAccessible = true;
    this.physics.setColliderUnlocked(CAUSALITY_MAINTENANCE_HATCH_ID, true);
    this.objectDriver?.setObjectUnlocked(CAUSALITY_MAINTENANCE_HATCH_ID, true);
    this.visualDriver?.setObjectUnlocked?.(CAUSALITY_MAINTENANCE_HATCH_ID, true);
    this.pushConsequence('MAINTENANCE_ROUTE_OPENED', 'MAINTENANCE ROUTE AVAILABLE');
    this.eventBus?.emit('causality:routeChanged', {
      route: 'MAINTENANCE',
      accessible: true,
    });

    // Consequence 5: Resolve backup-isolation branch without opening main route
    if (this.maintenanceRouteAccessible && !this.completedObjectives.has(CAUSALITY_OBJECTIVE_BACKUP)) {
      this.completedObjectives.add(CAUSALITY_OBJECTIVE_BACKUP);
      this.eventBus?.emit('causality:objectiveResolved', {
        objectiveId: CAUSALITY_OBJECTIVE_BACKUP,
        outcome: 'CIRCUIT_ISOLATION',
      });
    }

    this.emitStateChanged();
    return {
      triggered: true,
      outcome: 'CIRCUIT_ISOLATION',
      reason: 'MAIN CIRCUIT ISOLATED // MAINTENANCE ROUTE OPEN',
    };
  }

  private enqueueTranslation(boxId: string, from: Vec3Tuple, to: Vec3Tuple, duration: number): void {
    this.activeTranslations = this.activeTranslations.filter((j) => j.boxId !== boxId);
    this.activeTranslations.push({ boxId, from: { ...from }, to: { ...to }, duration, elapsed: 0 });
  }

  private syncPhysicalBarriersAndPositions(): void {
    this.physics.setColliderUnlocked(CAUSALITY_MAIN_ROUTE_GATE_ID, this.mainRouteAccessible);
    this.physics.setColliderUnlocked(CAUSALITY_MAINTENANCE_HATCH_ID, this.maintenanceRouteAccessible);
    this.physics.setKinematicBoxPosition(CAUSALITY_MAIN_SHUTTLE_ID, this.shuttlePosition);
    this.physics.setKinematicBoxPosition(CAUSALITY_BACKUP_PISTON_ID, this.backupPistonPosition);
    this.objectDriver?.setObjectUnlocked(CAUSALITY_MAIN_ROUTE_GATE_ID, this.mainRouteAccessible);
    this.objectDriver?.setObjectUnlocked(CAUSALITY_MAINTENANCE_HATCH_ID, this.maintenanceRouteAccessible);
    this.objectDriver?.setObjectPosition(CAUSALITY_MAIN_SHUTTLE_ID, this.shuttlePosition);
    this.objectDriver?.setObjectPosition(CAUSALITY_BACKUP_PISTON_ID, this.backupPistonPosition);
    this.syncVisuals();
  }

  private pushConsequence(step: CausalConsequenceStep, label: string): void {
    this.consequenceHistory.push({
      step,
      label,
      sequenceIndex: this.consequenceHistory.length + 1,
    });
    if (this.consequenceHistory.length > 6) {
      this.consequenceHistory.splice(0, this.consequenceHistory.length - 6);
    }
  }

  private syncVisuals(): void {
    this.visualDriver?.syncState(this.getSnapshot(), this.lastKnownReality);
  }

  private emitStateChanged(): void {
    const snapshot = this.getSnapshot();
    this.syncVisuals();
    this.eventBus?.emit('causality:stateChanged', { snapshot });
  }

  private setTarget(next: CausalityTargetInfo | null): void {
    const prev = this.currentTarget;
    if (prev === null && next === null) return;
    if (
      prev !== null &&
      next !== null &&
      prev.terminalId === next.terminalId &&
      prev.canInteract === next.canInteract &&
      prev.prompt === next.prompt
    ) {
      return;
    }
    this.currentTarget = next;
    this.eventBus?.emit('causality:terminalTargeted', next);
  }
}
