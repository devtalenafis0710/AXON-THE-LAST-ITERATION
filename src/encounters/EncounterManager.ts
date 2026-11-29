import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { EnemyManager } from '../enemies/EnemyManager';
import type { EnemyProjectileManager } from '../enemies/EnemyProjectileManager';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type {
  EncounterDefinition,
  EncounterProgressSnapshot,
  EncounterState,
  EncounterZoneBox,
} from './EncounterTypes';

interface ManagedEncounter {
  readonly definition: EncounterDefinition;
  state: EncounterState;
  readonly spawnedIds: Set<string>;
  readonly defeatedIds: Set<string>;
}

function isPointInsideZone(point: Vec3Tuple, zone: EncounterZoneBox): boolean {
  return (
    Math.abs(point.x - zone.center.x) <= zone.halfExtents.x &&
    Math.abs(point.y - zone.center.y) <= zone.halfExtents.y &&
    Math.abs(point.z - zone.center.z) <= zone.halfExtents.z
  );
}

/**
 * Configuration-driven manager owning combat encounter triggers, duplicate-spawn
 * protection, alive enemy tracking, completion events, projectile cleanup, and resets.
 */
export class EncounterManager {
  private readonly encounters = new Map<string, ManagedEncounter>();
  private readonly enemyManager: EnemyManager;
  private readonly projectiles: EnemyProjectileManager;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly unsubscribers: Array<() => void> = [];

  constructor(
    enemyManager: EnemyManager,
    projectiles: EnemyProjectileManager,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.enemyManager = enemyManager;
    this.projectiles = projectiles;
    this.eventBus = eventBus;

    if (this.eventBus) {
      this.unsubscribers.push(
        this.eventBus.on('enemy:defeated', ({ enemyId, encounterId }) => {
          this.handleEnemyDefeated(encounterId, enemyId);
        }),
      );
    }
  }

  register(definition: EncounterDefinition): void {
    if (this.encounters.has(definition.id)) {
      throw new Error(`Duplicate encounter registration: ${definition.id}`);
    }
    this.encounters.set(definition.id, {
      definition,
      state: 'INACTIVE',
      spawnedIds: new Set<string>(),
      defeatedIds: new Set<string>(),
    });
  }

  registerAll(definitions: readonly EncounterDefinition[]): void {
    for (const def of definitions) {
      this.register(def);
    }
  }

  getState(encounterId: string): EncounterState | undefined {
    return this.encounters.get(encounterId)?.state;
  }

  getActiveEncounter(): EncounterProgressSnapshot | null {
    for (const record of this.encounters.values()) {
      if (record.state === 'ACTIVE') {
        const total = record.spawnedIds.size;
        return {
          encounterId: record.definition.id,
          name: record.definition.name,
          state: record.state,
          remainingEnemies: Math.max(0, total - record.defeatedIds.size),
          totalEnemies: total,
        };
      }
    }
    return null;
  }

  getProgress(encounterId: string): EncounterProgressSnapshot | undefined {
    const record = this.encounters.get(encounterId);
    if (!record) return undefined;
    const total = record.state === 'INACTIVE' ? record.definition.enemies.length : record.spawnedIds.size;
    return {
      encounterId: record.definition.id,
      name: record.definition.name,
      state: record.state,
      remainingEnemies:
        record.state === 'COMPLETED'
          ? 0
          : Math.max(0, total - record.defeatedIds.size),
      totalEnemies: total,
    };
  }

  checkPlayerPosition(playerBodyPos: Vec3Tuple): void {
    for (const record of this.encounters.values()) {
      if (record.state !== 'INACTIVE') continue;
      if (!this.arePrerequisitesMet(record.definition)) continue;
      if (isPointInsideZone(playerBodyPos, record.definition.activationZone)) {
        this.activateEncounter(record.definition.id);
      }
    }
  }

  activateEncounter(encounterId: string): boolean {
    const record = this.encounters.get(encounterId);
    if (!record || record.state !== 'INACTIVE') return false;
    if (!this.arePrerequisitesMet(record.definition)) return false;

    record.state = 'ACTIVE';
    record.spawnedIds.clear();
    record.defeatedIds.clear();

    for (const enemyDef of record.definition.enemies) {
      const entity = this.enemyManager.spawnEnemy(enemyDef);
      if (entity) {
        record.spawnedIds.add(entity.id);
      }
    }

    const total = record.spawnedIds.size;
    this.eventBus?.emit('encounter:started', {
      encounterId,
      name: record.definition.name,
      totalEnemies: total,
    });
    this.eventBus?.emit('encounter:progressChanged', {
      encounterId,
      name: record.definition.name,
      remainingEnemies: total,
      totalEnemies: total,
    });

    if (total === 0) {
      this.completeEncounter(record);
    }

    return true;
  }

  resetEncounter(encounterId: string): void {
    const record = this.encounters.get(encounterId);
    if (!record) return;

    this.enemyManager.removeEnemiesByEncounter(encounterId);
    record.state = 'INACTIVE';
    record.spawnedIds.clear();
    record.defeatedIds.clear();
    this.eventBus?.emit('encounter:reset', { encounterId });
  }

  /** Reset only unfinished (`ACTIVE`) encounters on non-boss checkpoint recovery, keeping completed ones. */
  resetActiveEncounters(): void {
    this.projectiles.clearAll();
    for (const record of this.encounters.values()) {
      if (record.state === 'ACTIVE') {
        this.enemyManager.removeEnemiesByEncounter(record.definition.id);
        record.state = 'INACTIVE';
        record.spawnedIds.clear();
        record.defeatedIds.clear();
        this.eventBus?.emit('encounter:reset', { encounterId: record.definition.id });
      }
    }
  }

  getCompletedEncounterIds(): readonly string[] {
    const completed: string[] = [];
    for (const record of this.encounters.values()) {
      if (record.state === 'COMPLETED') {
        completed.push(record.definition.id);
      }
    }
    return completed;
  }

  resetAll(): void {
    this.projectiles.clearAll();
    this.enemyManager.clearAll();

    for (const record of this.encounters.values()) {
      record.state = 'INACTIVE';
      record.spawnedIds.clear();
      record.defeatedIds.clear();
      this.eventBus?.emit('encounter:reset', { encounterId: record.definition.id });
    }
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.resetAll();
    this.encounters.clear();
  }

  private arePrerequisitesMet(def: EncounterDefinition): boolean {
    if (!def.prerequisiteEncounterIds || def.prerequisiteEncounterIds.length === 0) {
      return true;
    }
    return def.prerequisiteEncounterIds.every((id) => this.getState(id) === 'COMPLETED');
  }

  private handleEnemyDefeated(encounterId: string, enemyId: string): void {
    const record = this.encounters.get(encounterId);
    if (!record || record.state !== 'ACTIVE') return;
    if (!record.spawnedIds.has(enemyId) || record.defeatedIds.has(enemyId)) return;

    record.defeatedIds.add(enemyId);
    const total = record.spawnedIds.size;
    const remaining = Math.max(0, total - record.defeatedIds.size);

    this.eventBus?.emit('encounter:progressChanged', {
      encounterId,
      name: record.definition.name,
      remainingEnemies: remaining,
      totalEnemies: total,
    });

    if (remaining === 0) {
      this.completeEncounter(record);
    }
  }

  private completeEncounter(record: ManagedEncounter): void {
    if (record.state === 'COMPLETED') return;
    record.state = 'COMPLETED';
    this.eventBus?.emit('encounter:completed', {
      encounterId: record.definition.id,
      name: record.definition.name,
    });
    this.eventBus?.emit('audio:cue', { cue: 'encounter:completed' });
  }
}
