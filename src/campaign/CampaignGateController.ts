import type { AnchorVisualDriver } from '../anchors/AnchorActionExecutor';
import type { ArenaState, BossId, GuardianCoreId } from '../bosses/BossTypes';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { CampaignObjectiveManager } from './CampaignObjectiveManager';
import type { ChapterController } from './ChapterController';
import type { CampaignGateDefinition } from './CampaignTypes';

export interface GatePhysicsAdapter {
  setColliderUnlocked(colliderId: string, unlocked: boolean): void;
  wouldColliderEmbedPlayer(colliderId: string): boolean;
  isColliderUnlocked?(colliderId: string): boolean;
}

export interface GatePrerequisiteStatus {
  readonly gateId: string;
  readonly barrierId: string;
  readonly chapterId: CampaignGateDefinition['chapterId'];
  readonly bossId: BossId;
  readonly authorized: boolean;
  readonly chapterUnlocked: boolean;
  readonly missingObjectiveIds: readonly string[];
  readonly missingCoreIds: readonly GuardianCoreId[];
}

/**
 * Synchronizes physical boss entrance gates with campaign prerequisites
 * without colliding with BossArenaManager ownership once a boss battle is locked/active.
 */
export class CampaignGateController {
  private readonly gates: readonly CampaignGateDefinition[];
  private readonly gateByBoss = new Map<BossId, CampaignGateDefinition>();
  private readonly authorizedStates = new Map<BossId, boolean>();
  private readonly appliedBarrierStates = new Map<string, boolean>();
  private readonly physics: GatePhysicsAdapter | undefined;
  private readonly visualDriver: AnchorVisualDriver | undefined;
  private readonly getArenaState: ((bossId: BossId) => ArenaState | undefined) | undefined;
  private readonly isAdditionalRequirementMet: ((bossId: BossId) => boolean) | undefined;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private sessionId = 'session-0';

  constructor(
    gates: readonly CampaignGateDefinition[],
    options: {
      physics?: GatePhysicsAdapter;
      visualDriver?: AnchorVisualDriver;
      getArenaState?: (bossId: BossId) => ArenaState | undefined;
      isAdditionalRequirementMet?: (bossId: BossId) => boolean;
      eventBus?: TypedEventBus<EngineEventMap>;
    } = {},
  ) {
    this.gates = gates;
    this.physics = options.physics;
    this.visualDriver = options.visualDriver;
    this.getArenaState = options.getArenaState;
    this.isAdditionalRequirementMet = options.isAdditionalRequirementMet;
    this.eventBus = options.eventBus;

    for (const gate of gates) {
      this.gateByBoss.set(gate.bossId, gate);
      this.authorizedStates.set(gate.bossId, false);
    }
  }

  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  /**
   * Composable prerequisite evaluator checked both for physical gate unlocking
   * and by BossArenaManager entry triggers so Dash / Q cannot bypass campaign progression.
   */
  isBossEntryAuthorized(
    bossId: BossId,
    chapters: ChapterController,
    objectives: CampaignObjectiveManager,
    hasCore: (coreId: GuardianCoreId) => boolean,
  ): boolean {
    const status = this.getBossGateStatus(bossId, chapters, objectives, hasCore);
    return status ? status.authorized : true;
  }

  /**
   * Inspect exact authorization breakdown (chapter, objectives, Guardian Cores) for a gate.
   */
  getBossGateStatus(
    bossId: BossId,
    chapters: ChapterController,
    objectives: CampaignObjectiveManager,
    hasCore: (coreId: GuardianCoreId) => boolean,
  ): GatePrerequisiteStatus | null {
    const gate = this.gateByBoss.get(bossId);
    if (!gate) return null;

    const chapterState = chapters.getChapterState(gate.chapterId);
    const chapterUnlocked = chapterState === 'ACTIVE' || chapterState === 'COMPLETED';
    const missingObjectiveIds: string[] = [];
    for (const objId of gate.requiredObjectiveIds) {
      if (objectives.getState(objId) !== 'COMPLETED') {
        missingObjectiveIds.push(objId);
      }
    }

    const missingCoreIds: GuardianCoreId[] = [];
    for (const coreId of gate.requiredCoreIds) {
      if (!hasCore(coreId)) {
        missingCoreIds.push(coreId);
      }
    }

    const extraMet = this.isAdditionalRequirementMet
      ? this.isAdditionalRequirementMet(gate.bossId)
      : true;

    return {
      gateId: gate.id,
      barrierId: gate.barrierId,
      chapterId: gate.chapterId,
      bossId: gate.bossId,
      authorized:
        chapterUnlocked &&
        missingObjectiveIds.length === 0 &&
        missingCoreIds.length === 0 &&
        extraMet,
      chapterUnlocked,
      missingObjectiveIds,
      missingCoreIds,
    };
  }

  getAllGateDefinitions(): readonly CampaignGateDefinition[] {
    return this.gates;
  }

  /**
   * Synchronize AVAILABLE guardian entrance barriers with campaign gate authorization.
   * Applies updates idempotently on actual state changes and respects overlap checks
   * so a barrier never closes directly onto the player capsule.
   */
  syncPhysicalGates(
    chapters: ChapterController,
    objectives: CampaignObjectiveManager,
    hasCore: (coreId: GuardianCoreId) => boolean,
  ): void {
    for (const gate of this.gates) {
      const authorized = this.isBossEntryAuthorized(gate.bossId, chapters, objectives, hasCore);
      const prevAuthorized = this.authorizedStates.get(gate.bossId) ?? false;

      // Defer physical barrier control to BossArenaManager once encounter has locked/completed
      const arenaState = this.getArenaState?.(gate.bossId) ?? 'AVAILABLE';
      if (arenaState !== 'AVAILABLE') {
        this.appliedBarrierStates.delete(gate.barrierId);
      } else if (this.physics && this.visualDriver) {
        if (!authorized && this.physics.wouldColliderEmbedPlayer(gate.barrierId)) {
          // Do not lock barrier directly onto occupying player capsule
          continue;
        }
        const applied = this.appliedBarrierStates.get(gate.barrierId);
        const colliderMatches = this.physics.isColliderUnlocked
          ? this.physics.isColliderUnlocked(gate.barrierId) === authorized
          : applied === authorized;
        if (applied !== authorized || !colliderMatches) {
          this.physics.setColliderUnlocked(gate.barrierId, authorized);
          this.visualDriver.setObjectUnlocked(gate.barrierId, authorized);
          this.appliedBarrierStates.set(gate.barrierId, authorized);
        }
      }

      if (authorized !== prevAuthorized) {
        this.authorizedStates.set(gate.bossId, authorized);
        if (authorized) {
          this.eventBus?.emit('campaign:gateAuthorized', {
            sessionId: this.sessionId,
            gateId: gate.id,
            barrierId: gate.barrierId,
            chapterId: gate.chapterId,
            bossId: gate.bossId,
          });
          this.eventBus?.emit('audio:cue', { cue: 'campaign:gate_authorized' });
        }
      }
    }
  }

  resetAll(): void {
    this.appliedBarrierStates.clear();
    for (const gate of this.gates) {
      this.authorizedStates.set(gate.bossId, false);
      if (this.physics && this.visualDriver) {
        const arenaState = this.getArenaState?.(gate.bossId) ?? 'AVAILABLE';
        if (arenaState === 'AVAILABLE' && !this.physics.wouldColliderEmbedPlayer(gate.barrierId)) {
          this.physics.setColliderUnlocked(gate.barrierId, false);
          this.visualDriver.setObjectUnlocked(gate.barrierId, false);
          this.appliedBarrierStates.set(gate.barrierId, false);
        }
      }
    }
  }
}
