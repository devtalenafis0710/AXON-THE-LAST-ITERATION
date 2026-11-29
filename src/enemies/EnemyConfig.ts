import type { EnemyArchetypeConfig, EnemyClassId } from './EnemyTypes';

export interface EnemyPerformanceConfig {
  readonly maxActiveEnemies: number;
  readonly aiTickRateHz: number;
  readonly maxActiveProjectiles: number;
}

export const DEFAULT_ENEMY_PERFORMANCE_CONFIG: EnemyPerformanceConfig = {
  maxActiveEnemies: 8,
  aiTickRateHz: 30,
  maxActiveProjectiles: 24,
};

export const FRAGMENT_CONFIG: EnemyArchetypeConfig = {
  classId: 'FRAGMENT',
  displayName: 'FRAGMENT // DRONE',
  maxHealth: 75,
  vulnerabilityPolicy: 'BOTH_REALITIES',
  hasShield: false,
  shieldRequiredReality: 'BOTH',
  perception: {
    detectionRadius: 15.0,
    fovDegrees: 125,
    awarenessDuration: 6.0,
    checkIntervalSeconds: 0.12,
  },
  navigation: {
    moveSpeed: 4.0,
    colliderSize: { x: 0.9, y: 0.95, z: 0.9 },
    hoverHeight: 1.45,
    waypointTolerance: 0.45,
    staggerDuration: 0.65,
  },
  attack: {
    damage: 10,
    attackInterval: 1.8,
    telegraphDuration: 0.45,
    recoveryDuration: 1.35,
    attackRange: 14.0,
    preferredDistance: 6.5,
    projectileSpeed: 13.5,
    projectileLifetime: 2.6,
    projectileRadius: 0.14,
  },
  weakPoint: {
    localOffset: { x: 0, y: 0.0, z: 0.42 },
    size: { x: 0.42, y: 0.42, z: 0.28 },
    config: {
      visibleInDiagnostic: true,
      eligibleInRendered: false,
      eligibleInDiagnostic: true,
      multiplier: 2.0,
    },
  },
};

export const WARDEN_CONFIG: EnemyArchetypeConfig = {
  classId: 'WARDEN',
  displayName: 'WARDEN // ENFORCER',
  maxHealth: 200,
  vulnerabilityPolicy: 'BOTH_REALITIES',
  hasShield: true,
  shieldRequiredReality: 'BOTH',
  perception: {
    detectionRadius: 12.0,
    fovDegrees: 110,
    awarenessDuration: 7.0,
    checkIntervalSeconds: 0.14,
  },
  navigation: {
    moveSpeed: 2.5,
    colliderSize: { x: 1.35, y: 2.25, z: 1.25 },
    hoverHeight: 1.15,
    waypointTolerance: 0.55,
    staggerDuration: 1.6,
  },
  attack: {
    damage: 25,
    attackInterval: 3.0,
    telegraphDuration: 0.85,
    recoveryDuration: 2.15,
    attackRange: 8.5,
    preferredDistance: 4.5,
    projectileSpeed: 10.5,
    projectileLifetime: 1.8,
    projectileRadius: 0.24,
  },
  weakPoint: {
    localOffset: { x: 0, y: 0.25, z: 0.58 },
    size: { x: 0.52, y: 0.52, z: 0.34 },
    config: {
      visibleInDiagnostic: true,
      eligibleInRendered: false,
      eligibleInDiagnostic: true,
      multiplier: 2.0,
    },
  },
};

export const GLITCH_STALKER_CONFIG: EnemyArchetypeConfig = {
  classId: 'GLITCH_STALKER',
  displayName: 'GLITCH STALKER // ANOMALY',
  maxHealth: 100,
  vulnerabilityPolicy: 'RENDERED_ONLY', // Dynamically oscillates between RENDERED_ONLY & DIAGNOSTIC_ONLY
  hasShield: false,
  shieldRequiredReality: 'BOTH',
  perception: {
    detectionRadius: 16.0,
    fovDegrees: 140,
    awarenessDuration: 6.5,
    checkIntervalSeconds: 0.1,
  },
  navigation: {
    moveSpeed: 6.0,
    colliderSize: { x: 0.95, y: 1.9, z: 0.95 },
    hoverHeight: 1.05,
    waypointTolerance: 0.45,
    staggerDuration: 0.85,
  },
  attack: {
    damage: 15,
    attackInterval: 2.0,
    telegraphDuration: 0.42,
    recoveryDuration: 1.58,
    attackRange: 13.0,
    preferredDistance: 5.5,
    projectileSpeed: 15.5,
    projectileLifetime: 2.4,
    projectileRadius: 0.16,
  },
  weakPoint: {
    localOffset: { x: 0, y: 0.22, z: 0.44 },
    size: { x: 0.46, y: 0.46, z: 0.3 },
    config: {
      visibleInDiagnostic: true,
      eligibleInRendered: false,
      eligibleInDiagnostic: true,
      multiplier: 2.0,
    },
  },
  realityShiftInterval: 5.5,
  realityShiftTelegraphDuration: 0.55,
};

export const ENEMY_ARCHETYPE_CONFIGS: Readonly<Record<EnemyClassId, EnemyArchetypeConfig>> = {
  FRAGMENT: FRAGMENT_CONFIG,
  WARDEN: WARDEN_CONFIG,
  GLITCH_STALKER: GLITCH_STALKER_CONFIG,
};
