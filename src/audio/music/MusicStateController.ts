import type { BossId } from '../../bosses/BossTypes';
import type { RealityMode } from '../../reality/RealityTypes';
import type { WorldRegionId } from '../../world/WorldTypes';
import {
  BOSS_PHASE_TO_CUE,
  MUSIC_RESOURCE_LIMITS,
  REGION_TO_EXPLORATION_CUE,
} from './MusicConfig';
import type { MusicCueId, MusicResolvedState, MusicStateId } from './MusicTypes';

/**
 * Pure deterministic music state resolver implementing strict gameplay priority:
 * 1. CREDITS / ENDING (post-Core Overload authorized completion)
 * 2. AXON_BATTLE (4-phase unified score + Guardian Core synchronization layering)
 * 3. GUARDIAN_BATTLE / GUARDIAN_INTRODUCTION (SENTINEL, MASON, PARADOX 3-phase layering)
 * 4. COMBAT (regular enemy encounter with post-combat hold hysteresis)
 * 5. DETECTION (confirmed enemy alert with stabilization hysteresis)
 * 6. EXPLORATION (5 regional themes)
 * 7. SILENT
 */
export class MusicStateController {
  private regionId: WorldRegionId = 'awakening-sector';
  private realityMode: RealityMode = 'RENDERED';

  private endingActive = false;
  private creditsActive = false;
  private silentOverride = false;

  private activeBossId: BossId | null = null;
  private bossIntroActive = false;
  private activeBossPhaseIndex = 1;
  private synchronizedCores = 0;
  private coreOverloadReady = false;

  private activeEncounterIds = new Set<string>();
  private alertedEnemyIds = new Set<string>();
  private detectionPendingTimer = 0;
  private detectionConfirmed = false;
  private postCombatHoldTimer = 0;

  private readonly detectionStabilizationSeconds: number;
  private readonly postCombatHoldSeconds: number;

  public constructor(options?: {
    readonly detectionStabilizationSeconds?: number | undefined;
    readonly postCombatHoldSeconds?: number | undefined;
  }) {
    this.detectionStabilizationSeconds =
      options?.detectionStabilizationSeconds ??
      MUSIC_RESOURCE_LIMITS.detectionStabilizationSeconds;
    this.postCombatHoldSeconds =
      options?.postCombatHoldSeconds ?? MUSIC_RESOURCE_LIMITS.postCombatHoldSeconds;
  }

  public setRegion(regionId: WorldRegionId): void {
    this.regionId = regionId;
  }

  public setRealityMode(mode: RealityMode): void {
    this.realityMode = mode;
  }

  public setSilentOverride(silent: boolean): void {
    this.silentOverride = silent;
  }

  public setEnemyDetected(enemyId: string): void {
    this.alertedEnemyIds.add(enemyId);
  }

  public setEnemyAlertState(enemyId: string, hostile: boolean): void {
    if (hostile) {
      this.alertedEnemyIds.add(enemyId);
    } else {
      this.alertedEnemyIds.delete(enemyId);
      if (this.alertedEnemyIds.size === 0) {
        this.detectionPendingTimer = 0;
        this.detectionConfirmed = false;
      }
    }
  }

  public startEncounter(encounterId: string): void {
    this.activeEncounterIds.add(encounterId);
    this.postCombatHoldTimer = 0;
  }

  public completeEncounter(encounterId: string): void {
    const existed = this.activeEncounterIds.delete(encounterId);
    if (existed && this.activeEncounterIds.size === 0) {
      this.postCombatHoldTimer = this.postCombatHoldSeconds;
      this.alertedEnemyIds.clear();
      this.detectionConfirmed = false;
      this.detectionPendingTimer = 0;
    }
  }

  public resetEncounters(): void {
    this.activeEncounterIds.clear();
    this.alertedEnemyIds.clear();
    this.detectionPendingTimer = 0;
    this.detectionConfirmed = false;
    this.postCombatHoldTimer = 0;
  }

  public startBoss(bossId: BossId, phaseIndex = 1, intro = true): void {
    this.activeBossId = bossId;
    this.activeBossPhaseIndex = Math.max(1, phaseIndex);
    this.bossIntroActive = intro;
    if (bossId === 'axon') {
      this.synchronizedCores = 0;
      this.coreOverloadReady = false;
    }
  }

  public completeBossIntro(bossId: BossId): void {
    if (this.activeBossId === bossId) {
      this.bossIntroActive = false;
    }
  }

  public setBossPhase(bossId: BossId, phaseIndex: number): void {
    if (this.activeBossId !== bossId) {
      this.activeBossId = bossId;
    }
    this.bossIntroActive = false;
    this.activeBossPhaseIndex = Math.max(1, phaseIndex);
  }

  public setAxonCoreSynchronizedCount(count: number): void {
    this.synchronizedCores = Math.max(0, Math.min(3, count));
  }

  public setCoreOverloadReady(ready: boolean): void {
    this.coreOverloadReady = ready;
  }

  public clearBoss(bossId?: BossId): void {
    if (!bossId || this.activeBossId === bossId) {
      this.activeBossId = null;
      this.bossIntroActive = false;
      this.activeBossPhaseIndex = 1;
      this.synchronizedCores = 0;
      this.coreOverloadReady = false;
    }
  }

  public startEnding(): void {
    this.clearBoss();
    this.resetEncounters();
    this.endingActive = true;
    this.creditsActive = false;
  }

  public startCredits(): void {
    this.clearBoss();
    this.resetEncounters();
    this.endingActive = true;
    this.creditsActive = true;
  }

  public restoreCampaignCheckpoint(regionId: WorldRegionId, realityMode: RealityMode): void {
    this.endingActive = false;
    this.creditsActive = false;
    this.clearBoss();
    this.resetEncounters();
    this.regionId = regionId;
    this.realityMode = realityMode;
  }

  public restoreBossCheckpoint(bossId: BossId): void {
    this.endingActive = false;
    this.creditsActive = false;
    this.resetEncounters();
    // Reset to initial encounter phase (e.g. Phase 1 THE CREATOR for AXON)
    this.activeBossId = bossId;
    this.bossIntroActive = false;
    this.activeBossPhaseIndex = 1;
    this.synchronizedCores = 0;
    this.coreOverloadReady = false;
  }

  public resetFull(): void {
    this.regionId = 'awakening-sector';
    this.realityMode = 'RENDERED';
    this.endingActive = false;
    this.creditsActive = false;
    this.silentOverride = false;
    this.clearBoss();
    this.resetEncounters();
  }

  public update(dtSeconds: number): void {
    if (dtSeconds <= 0) return;

    if (this.alertedEnemyIds.size > 0 && this.activeEncounterIds.size === 0) {
      this.detectionPendingTimer += dtSeconds;
      if (this.detectionPendingTimer >= this.detectionStabilizationSeconds) {
        this.detectionConfirmed = true;
      }
    } else {
      this.detectionPendingTimer = 0;
      if (this.alertedEnemyIds.size === 0) {
        this.detectionConfirmed = false;
      }
    }

    if (this.postCombatHoldTimer > 0 && this.activeEncounterIds.size === 0) {
      this.postCombatHoldTimer = Math.max(0, this.postCombatHoldTimer - dtSeconds);
    }
  }

  public resolve(): MusicResolvedState {
    if (this.silentOverride) {
      return this.makeSnapshot('SILENT', null, {});
    }

    // Priority 1: Authorized Ending / Credits
    if (this.creditsActive) {
      return this.makeSnapshot('CREDITS', 'end_every_escape', {
        ENDING_INTRO: 0,
        CREDITS_LOOP: 1,
      });
    }
    if (this.endingActive) {
      return this.makeSnapshot('ENDING', 'end_every_escape', {
        ENDING_INTRO: 1,
        CREDITS_LOOP: 0,
      });
    }

    // Priority 2: Active AXON Final Encounter (4 unified phases + core sync layering)
    if (this.activeBossId === 'axon') {
      const cues = BOSS_PHASE_TO_CUE.axon;
      const idx = Math.max(0, Math.min(cues.length - 1, this.activeBossPhaseIndex - 1));
      const cueId = cues[idx]!;
      const stemMix = this.resolveAxonStemMix(cueId);
      return this.makeSnapshot('AXON_BATTLE', cueId, stemMix);
    }

    // Priority 3: Active Guardian Encounter (SENTINEL, MASON, PARADOX)
    if (this.activeBossId) {
      const cueId = BOSS_PHASE_TO_CUE[this.activeBossId][0]!;
      const state: MusicStateId = this.bossIntroActive
        ? 'GUARDIAN_INTRODUCTION'
        : 'GUARDIAN_BATTLE';
      const stemMix = {
        BASE: 1.0,
        ESCALATION: this.activeBossPhaseIndex >= 2 ? 1.0 : 0.0,
        CLIMAX: this.activeBossPhaseIndex >= 3 ? 1.0 : 0.0,
      };
      return this.makeSnapshot(state, cueId, stemMix);
    }

    // Priority 4 & 5: Regular Combat & Confirmed Detection
    const expCue = REGION_TO_EXPLORATION_CUE[this.regionId];
    const inCombat = this.activeEncounterIds.size > 0 || this.postCombatHoldTimer > 0;
    if (inCombat) {
      return this.makeSnapshot('COMBAT', expCue, this.resolveExplorationStemMix(expCue, 'COMBAT'));
    }
    if (this.detectionConfirmed) {
      return this.makeSnapshot(
        'DETECTION',
        expCue,
        this.resolveExplorationStemMix(expCue, 'DETECTION'),
      );
    }

    // Priority 6: Exploration
    return this.makeSnapshot(
      'EXPLORATION',
      expCue,
      this.resolveExplorationStemMix(expCue, 'EXPLORATION'),
    );
  }

  private resolveExplorationStemMix(
    cueId: MusicCueId,
    level: 'EXPLORATION' | 'DETECTION' | 'COMBAT',
  ): Record<string, number> {
    if (cueId === 'exp_wake_up') {
      return {
        ATMOSPHERE: 1.0,
        MELODY: this.realityMode === 'DIAGNOSTIC' ? 0.65 : 1.0,
      };
    }
    const diagBoost = this.realityMode === 'DIAGNOSTIC' ? 0.18 : 0.0;
    if (level === 'COMBAT') {
      return {
        ATMOSPHERE: 0.9,
        PULSE: 1.0,
        PERCUSSION: 1.0,
      };
    }
    if (level === 'DETECTION') {
      return {
        ATMOSPHERE: 0.95,
        PULSE: Math.min(1.0, 0.85 + diagBoost),
        PERCUSSION: 0.0,
      };
    }
    return {
      ATMOSPHERE: 1.0,
      PULSE: this.realityMode === 'DIAGNOSTIC' ? 0.42 : 0.12,
      PERCUSSION: 0.0,
    };
  }

  private resolveAxonStemMix(cueId: MusicCueId): Record<string, number> {
    if (cueId === 'axon_last_iteration') {
      return {
        BASE: 1.0,
        CONVERGENCE: this.synchronizedCores >= 1 ? 1.0 : 0.35,
        OVERLOAD:
          this.coreOverloadReady || this.synchronizedCores >= 3
            ? 1.0
            : this.synchronizedCores >= 2
              ? 0.55
              : 0.0,
      };
    }
    if (cueId === 'axon_architect') {
      return { HARMONY: 1.0, PERCUSSION: 1.0 };
    }
    return { HARMONY: 1.0, PULSE: 1.0 };
  }

  private makeSnapshot(
    state: MusicStateId,
    cueId: MusicCueId | null,
    stemMix: Record<string, number>,
  ): MusicResolvedState {
    return {
      state,
      cueId,
      stemMix,
      regionId: this.regionId,
      activeBossId: this.activeBossId,
      activeBossPhaseIndex: this.activeBossPhaseIndex,
      realityMode: this.realityMode,
      synchronizedCores: this.synchronizedCores,
      coreOverloadReady: this.coreOverloadReady,
    };
  }
}
