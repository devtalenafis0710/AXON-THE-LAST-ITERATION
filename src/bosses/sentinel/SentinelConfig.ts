import type { GeometryAnchorDefinition } from '../../anchors/AnchorTypes';
import type { BossDefinition } from '../BossTypes';

export const SENTINEL_ANCHOR_IDS = [
  'anchor-sentinel-01',
  'anchor-sentinel-02',
  'anchor-sentinel-03',
] as const;

export const SENTINEL_ANCHOR_DEFINITIONS: readonly GeometryAnchorDefinition[] = [
  {
    id: 'anchor-sentinel-01',
    displayName: 'Access Pylon Alpha',
    position: { x: -11.5, y: 1.6, z: -34.5 },
    interactionRange: 3.6,
    interactionRadius: 0.75,
    targetIds: ['sentinel'],
    requiredReality: 'DIAGNOSTIC',
    initialState: 'AVAILABLE',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['sentinel'],
    },
    resettable: true,
  },
  {
    id: 'anchor-sentinel-02',
    displayName: 'Access Pylon Beta',
    position: { x: 11.5, y: 1.6, z: -34.5 },
    interactionRange: 3.6,
    interactionRadius: 0.75,
    targetIds: ['sentinel'],
    requiredReality: 'DIAGNOSTIC',
    initialState: 'LOCKED',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['sentinel'],
    },
    resettable: true,
  },
  {
    id: 'anchor-sentinel-03',
    displayName: 'Access Pylon Apex',
    position: { x: 0.0, y: 1.6, z: -49.5 },
    interactionRange: 3.6,
    interactionRadius: 0.75,
    targetIds: ['sentinel'],
    requiredReality: 'DIAGNOSTIC',
    initialState: 'LOCKED',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['sentinel'],
    },
    resettable: true,
  },
];

export const SENTINEL_ABILITY_BALANCING = {
  energyOrbSpeed: 14.5,
  energyOrbDamage: 15,
  energyOrbLifetime: 4.2,
  energyOrbRadius: 0.24,
  shockwaveStartRadius: 1.6,
  shockwaveMaxRadius: 15.5,
  shockwaveExpandSpeed: 10.5,
  shockwaveDamage: 25,
  shockwaveRingHalfThickness: 0.65,
  shockwaveMaxHitHeight: 1.8,
} as const;

/**
 * Canonical Phase 09A declaration for SENTINEL — Guardian of Access.
 * Uses existing player Energy Pulse values (25 HP / 2.0x Diagnostic weak point).
 */
export const SENTINEL_DEFINITION: BossDefinition = {
  id: 'sentinel',
  displayName: 'SENTINEL',
  title: 'GUARDIAN OF ACCESS',
  maxHealth: 600,
  colliderSize: { x: 2.2, y: 3.0, z: 2.2 },
  coreId: 'sentinel-core',
  coreDisplayName: 'ACCESS CORE',
  coreDropPosition: { x: 0, y: 1.35, z: -40.0 },
  introductionDuration: 1.8,
  staggerDuration: 2.2,
  weakPoint: {
    localOffset: { x: 0, y: 0.0, z: 0.92 },
    size: { x: 0.78, y: 0.78, z: 0.54 },
    config: {
      visibleInDiagnostic: true,
      eligibleInRendered: false,
      eligibleInDiagnostic: true,
      multiplier: 2.0,
    },
  },
  requiredAnchorIds: SENTINEL_ANCHOR_IDS,
  phases: [
    {
      phaseIndex: 1,
      phaseId: 'sentinel-phase-1',
      displayName: 'PHASE 1 // ACCESS DENIED',
      nextPhaseHealthThreshold: 420,
      clampExcessDamageAtThreshold: true,
      transitionDuration: 1.6,
      shieldActiveAtStart: true,
      shieldRequiredReality: 'BOTH',
      shieldAnchorId: 'anchor-sentinel-01',
      vulnerabilityPolicy: 'BOTH_REALITIES',
      availableAbilityIds: ['sentinel-energy-orbs'],
      unlockAnchorIds: ['anchor-sentinel-01'],
    },
    {
      phaseIndex: 2,
      phaseId: 'sentinel-phase-2',
      displayName: 'PHASE 2 // SECURITY ESCALATION',
      nextPhaseHealthThreshold: 210,
      clampExcessDamageAtThreshold: true,
      transitionDuration: 1.6,
      shieldActiveAtStart: true,
      shieldRequiredReality: 'BOTH',
      shieldAnchorId: 'anchor-sentinel-02',
      vulnerabilityPolicy: 'BOTH_REALITIES',
      availableAbilityIds: ['sentinel-energy-orbs', 'sentinel-shockwave'],
      unlockAnchorIds: ['anchor-sentinel-02'],
    },
    {
      phaseIndex: 3,
      phaseId: 'sentinel-phase-3',
      displayName: 'PHASE 3 // CORE EXPOSURE',
      nextPhaseHealthThreshold: 0,
      clampExcessDamageAtThreshold: false,
      transitionDuration: 1.0,
      shieldActiveAtStart: true,
      shieldRequiredReality: 'BOTH',
      shieldAnchorId: 'anchor-sentinel-03',
      vulnerabilityPolicy: 'BOTH_REALITIES',
      availableAbilityIds: ['sentinel-energy-orbs', 'sentinel-shockwave'],
      unlockAnchorIds: ['anchor-sentinel-03'],
    },
  ],
  abilities: [
    {
      id: 'sentinel-energy-orbs',
      displayName: 'ACCESS PULSE VOLLEY',
      windupDuration: 0.55,
      executionDuration: 0.15,
      recoveryDuration: 0.9,
      cooldownDuration: 1.9,
      allowedPhaseIndices: [1, 2, 3],
      maxRange: 30,
    },
    {
      id: 'sentinel-shockwave',
      displayName: 'STRUCTURAL SHOCKWAVE',
      windupDuration: 1.05,
      executionDuration: 0.25,
      recoveryDuration: 1.1,
      cooldownDuration: 4.8,
      allowedPhaseIndices: [2, 3],
      maxRange: 30,
    },
  ],
};
