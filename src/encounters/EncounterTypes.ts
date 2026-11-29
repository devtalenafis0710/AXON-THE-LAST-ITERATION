import type { EnemySpawnDefinition } from '../enemies/EnemyTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type EncounterState = 'INACTIVE' | 'ACTIVE' | 'COMPLETED';

export interface EncounterZoneBox {
  readonly center: Vec3Tuple;
  readonly halfExtents: Vec3Tuple;
}

export interface EncounterDefinition {
  readonly id: string;
  readonly name: string;
  readonly activationZone: EncounterZoneBox;
  readonly enemies: readonly EnemySpawnDefinition[];
  readonly prerequisiteEncounterIds?: readonly string[];
  readonly barrierColliderIds?: readonly string[];
  readonly completionMessage: string;
}

export interface EncounterProgressSnapshot {
  readonly encounterId: string;
  readonly name: string;
  readonly state: EncounterState;
  readonly remainingEnemies: number;
  readonly totalEnemies: number;
}
