import type { CombatSystem } from '../combat/CombatSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import {
  DEFAULT_ENEMY_PERFORMANCE_CONFIG,
  ENEMY_ARCHETYPE_CONFIGS,
  type EnemyPerformanceConfig,
} from './EnemyConfig';
import { EnemyEntity, type EnemyPhysicsDriver } from './EnemyEntity';
import { isWithinPlayableBounds } from './EnemyNavigation';
import type { EnemyProjectileManager } from './EnemyProjectileManager';
import type { EnemySpawnDefinition, EnemyTargetHudInfo } from './EnemyTypes';
import type { EnemyVisualFactory } from './EnemyVisualFactory';

export interface EnemyPhysicsCommitDriver extends EnemyPhysicsDriver {
  commitColliderTransforms(): void;
}

/**
 * Coordinates spawning, budget enforcement, configurable fixed-rate AI updates,
 * Rapier transform syncing, anchor shield routing, and cleanup across all active enemies.
 */
export class EnemyManager {
  readonly performance: EnemyPerformanceConfig;

  private readonly enemies = new Map<string, EnemyEntity>();
  private readonly physics: EnemyPhysicsCommitDriver;
  private readonly combatSystem: CombatSystem;
  private readonly projectiles: EnemyProjectileManager;
  private readonly visualFactory: EnemyVisualFactory | undefined;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private aiAccumSeconds = 0;
  private readonly aiStepInterval: number;
  private difficultyTelegraphMultiplier = 1.0;
  private staggerIndex = 0;

  constructor(options: {
    readonly physics: EnemyPhysicsCommitDriver;
    readonly combatSystem: CombatSystem;
    readonly projectiles: EnemyProjectileManager;
    readonly visualFactory?: EnemyVisualFactory;
    readonly eventBus?: TypedEventBus<EngineEventMap>;
    readonly performance?: Partial<EnemyPerformanceConfig>;
  }) {
    this.physics = options.physics;
    this.combatSystem = options.combatSystem;
    this.projectiles = options.projectiles;
    this.visualFactory = options.visualFactory;
    this.eventBus = options.eventBus;
    this.performance = { ...DEFAULT_ENEMY_PERFORMANCE_CONFIG, ...options.performance };
    this.aiStepInterval = 1 / Math.max(10, this.performance.aiTickRateHz);
  }

  get activeCount(): number {
    let count = 0;
    for (const enemy of this.enemies.values()) {
      if (!enemy.isDead) count += 1;
    }
    return count;
  }

  get totalCount(): number {
    return this.enemies.size;
  }

  getEnemy(enemyId: string): EnemyEntity | undefined {
    return this.enemies.get(enemyId);
  }

  /** Apply Phase 15 difficulty enemy telegraph scaling to all current and future spawned enemies. */
  setDifficultyTelegraphMultiplier(multiplier: number): void {
    this.difficultyTelegraphMultiplier = Math.max(0.75, Math.min(1.6, multiplier));
    for (const enemy of this.enemies.values()) {
      enemy.setTelegraphMultiplier(this.difficultyTelegraphMultiplier);
    }
  }

  getDifficultyTelegraphMultiplier(): number {
    return this.difficultyTelegraphMultiplier;
  }

  getAllEnemies(): readonly EnemyEntity[] {
    return Array.from(this.enemies.values());
  }

  getEnemyValues(): IterableIterator<EnemyEntity> {
    return this.enemies.values();
  }

  validateSpawnPosition(spawn: EnemySpawnDefinition): { readonly valid: boolean; readonly reason?: string } {
    const config = ENEMY_ARCHETYPE_CONFIGS[spawn.classId];
    if (!isWithinPlayableBounds(spawn.spawnPosition, 0.5)) {
      return { valid: false, reason: 'Spawn position is outside playable bounds' };
    }
    const freeRendered = this.physics.isBoxFreeInWorld(
      spawn.spawnPosition,
      config.navigation.colliderSize,
      'RENDERED',
      false,
    );
    const freeDiag = this.physics.isBoxFreeInWorld(
      spawn.spawnPosition,
      config.navigation.colliderSize,
      'DIAGNOSTIC',
      false,
    );
    if (!freeRendered || !freeDiag) {
      return { valid: false, reason: 'Spawn position overlaps solid geometry' };
    }
    return { valid: true };
  }

  spawnEnemy(spawn: EnemySpawnDefinition): EnemyEntity | null {
    if (this.enemies.has(spawn.id)) {
      return this.enemies.get(spawn.id) ?? null;
    }
    if (this.activeCount >= this.performance.maxActiveEnemies) {
      return null;
    }

    const validation = this.validateSpawnPosition(spawn);
    if (!validation.valid) {
      return null;
    }

    const config = ENEMY_ARCHETYPE_CONFIGS[spawn.classId];
    const visual = this.visualFactory?.createVisual(spawn.id, spawn.classId, spawn.spawnPosition);

    const entity = new EnemyEntity(spawn, config, {
      physics: this.physics,
      combatSystem: this.combatSystem,
      projectiles: this.projectiles,
      ...(this.eventBus ? { eventBus: this.eventBus } : {}),
      ...(visual ? { visual } : {}),
    });
    entity.setTelegraphMultiplier(this.difficultyTelegraphMultiplier);
    entity.perception.setInitialStagger((this.staggerIndex++ % 4) * 0.03);

    this.enemies.set(spawn.id, entity);
    this.physics.commitColliderTransforms();

    this.eventBus?.emit('enemy:spawned', {
      enemyId: spawn.id,
      classId: spawn.classId,
      encounterId: spawn.encounterId,
      position: { ...spawn.spawnPosition },
    });

    return entity;
  }

  removeEnemy(enemyId: string): boolean {
    const enemy = this.enemies.get(enemyId);
    if (!enemy) return false;
    this.enemies.delete(enemyId);
    enemy.dispose();
    this.physics.commitColliderTransforms();
    return true;
  }

  removeEnemiesByEncounter(encounterId: string): void {
    let removedAny = false;
    for (const [id, enemy] of this.enemies.entries()) {
      if (enemy.encounterId === encounterId) {
        this.enemies.delete(id);
        enemy.dispose();
        removedAny = true;
      }
    }
    if (removedAny) {
      this.physics.commitColliderTransforms();
    }
  }

  updateFixed(
    fixedDt: number,
    playerEyePos: Vec3Tuple,
    playerBodyPos: Vec3Tuple,
    currentReality: RealityMode,
    isPlaying: boolean,
    playerCrouched = false,
  ): void {
    if (!isPlaying || fixedDt <= 0) return;

    this.aiAccumSeconds += fixedDt;
    if (this.aiAccumSeconds < this.aiStepInterval) {
      return;
    }

    const stepDt = this.aiAccumSeconds;
    this.aiAccumSeconds = 0;

    let anyUpdated = false;
    for (const enemy of this.enemies.values()) {
      if (enemy.isDead) continue;
      enemy.updateAI(stepDt, playerEyePos, playerBodyPos, currentReality, playerCrouched);
      anyUpdated = true;
    }

    if (anyUpdated) {
      this.physics.commitColliderTransforms();
    }
  }

  updateVisuals(frameDelta: number, currentReality: RealityMode, alpha = 1): void {
    for (const enemy of this.enemies.values()) {
      if (enemy.isDead) continue;
      enemy.updateVisuals(frameDelta, currentReality, alpha);
    }
  }

  /**
   * Look up HUD inspection data if NK-07's reticle aims at an active enemy entity.
   */
  getTargetHudInfo(targetId: string): EnemyTargetHudInfo | null {
    const enemy = this.enemies.get(targetId);
    if (!enemy || enemy.isDead) return null;

    return {
      targetId: enemy.id,
      displayName: enemy.displayName,
      currentHealth: enemy.health.currentHealth,
      maxHealth: enemy.health.maxHealth,
      shieldActive: enemy.shieldActive,
      weakPointExposed: enemy.weakPointConfig !== null && !enemy.shieldActive,
      activePhase: enemy.classId === 'GLITCH_STALKER' ? enemy.currentPhase : null,
      vulnerabilityPolicy: enemy.vulnerabilityPolicy,
    };
  }

  clearAll(): void {
    for (const enemy of this.enemies.values()) {
      enemy.dispose();
    }
    this.enemies.clear();
    this.aiAccumSeconds = 0;
    this.physics.commitColliderTransforms();
  }

  dispose(): void {
    this.clearAll();
  }
}
