import { AWAKENING_CONTAINMENT_CELL_SPAWN } from '../world/sectors/AwakeningSector';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type {
  CampaignCheckpointDefinition,
  CampaignGateDefinition,
  CampaignObjectiveDefinition,
  CampaignTutorialDefinition,
  ChapterDefinition,
} from './CampaignTypes';
import { CHAPTER_01_DEFINITION, CHAPTER_01_OBJECTIVES } from './chapters/Chapter01Definition';
import { CHAPTER_02_DEFINITION, CHAPTER_02_OBJECTIVES } from './chapters/Chapter02Definition';
import { CHAPTER_03_DEFINITION, CHAPTER_03_OBJECTIVES } from './chapters/Chapter03Definition';
import { CHAPTER_04_DEFINITION, CHAPTER_04_OBJECTIVES } from './chapters/Chapter04Definition';
import { PROLOGUE_CHAPTER_DEFINITION, PROLOGUE_OBJECTIVES } from './chapters/PrologueDefinition';

/**
 * Campaign initial production spawn inside Containment Cell NK-07 (Awakening Sector).
 * Leaves GreyboxLabLayout.spawnPoint untouched for standalone physics & arena unit tests.
 */
export const CAMPAIGN_INITIAL_SPAWN: Vec3Tuple = { ...AWAKENING_CONTAINMENT_CELL_SPAWN };
/** Orient NK-07 slightly north-west toward Cell NK-07 signage and the open cell bulkhead. */
export const CAMPAIGN_INITIAL_YAW_RAD = 0.38;

export const CAMPAIGN_CHAPTER_DEFINITIONS: readonly ChapterDefinition[] = [
  PROLOGUE_CHAPTER_DEFINITION,
  CHAPTER_01_DEFINITION,
  CHAPTER_02_DEFINITION,
  CHAPTER_03_DEFINITION,
  CHAPTER_04_DEFINITION,
];

export const CAMPAIGN_OBJECTIVE_DEFINITIONS: readonly CampaignObjectiveDefinition[] = [
  ...PROLOGUE_OBJECTIVES,
  ...CHAPTER_01_OBJECTIVES,
  ...CHAPTER_02_OBJECTIVES,
  ...CHAPTER_03_OBJECTIVES,
  ...CHAPTER_04_OBJECTIVES,
];

export const CAMPAIGN_TUTORIAL_DEFINITIONS: readonly CampaignTutorialDefinition[] = [
  {
    id: 'tut-wasd-look',
    chapterId: 'prologue',
    title: 'LOCOMOTION & POSTURE CALIBRATION',
    prompt: 'Move with [WASD], look with [MOUSE], jump with [SPACE], and crouch with [LEFT CTRL]. Operate physical terminals in Rendered Mode [E].',
    completionAction: 'MOVEMENT_AND_LOOK',
  },
  {
    id: 'tut-reality-shift',
    chapterId: 'prologue',
    title: 'UNRENDER // SIMULATION OVERRIDE',
    prompt: 'Press [Q] to trigger UNRENDER (Diagnostic Mode), inspect hidden structures & energy drain, press [Q] to preserve charge, and recharge at Rendered Reality Energy Terminals [E].',
    completionAction: 'REALITY_SHIFT',
  },
  {
    id: 'tut-interact-anchor',
    chapterId: 'chapter-01',
    title: 'GEOMETRY ANCHOR CONTROL',
    prompt: 'Activate UNRENDER [Q] near amber Geometry Anchors, stabilize them [E] or [LMB], then return to Rendered Mode to conserve UNRENDER energy.',
    completionAction: 'INTERACT_OR_ANCHOR',
  },
  {
    id: 'tut-energy-pulse',
    chapterId: 'chapter-01',
    title: 'AETHER P-01 SIDEARM & OPTICAL AIM',
    prompt: 'Fire [LMB], aim down sights with [RMB], reload with [R], and resupply at Rendered-Mode Ammo Stations [E].',
    completionAction: 'ENERGY_PULSE',
  },
  {
    id: 'tut-sprint-dash',
    chapterId: 'chapter-01',
    title: 'EVASION, CROUCH & VITALITY RECOVERY',
    prompt: 'Hold [SHIFT] to Sprint, [LEFT CTRL] to Crouch, [F] to Phase Dash, [SPACE] to Jump, and [H] to channel Vitality Recovery.',
    completionAction: 'SPRINT_OR_DASH',
  },
  {
    id: 'tut-warden-shield',
    chapterId: 'chapter-02',
    title: 'WARDEN STRUCTURAL SHIELDS',
    prompt: 'WARDEN shields block frontal fire; locate and activate their Diagnostic [Q] shield conduit.',
    completionAction: 'WARDEN_SHIELD_BREAK',
  },
  {
    id: 'tut-glitch-stalker',
    chapterId: 'chapter-03',
    title: 'DIMENSIONAL TRACKING',
    prompt: 'GLITCH STALKERS phase between realities; match their reality with [Q] before striking.',
    completionAction: 'GLITCH_STALKER_NEUTRALIZE',
  },
  {
    id: 'tut-core-sync',
    chapterId: 'chapter-04',
    title: 'GUARDIAN CORE CONVERGENCE',
    prompt: 'Use all three Guardian Cores and stabilize synchronization anchors during AXON’s final phase.',
    completionAction: 'CORE_SYNCHRONIZATION',
  },
];

export const CAMPAIGN_CHECKPOINT_DEFINITIONS: readonly CampaignCheckpointDefinition[] = [
  {
    id: 'cp-prologue-awakening',
    chapterId: 'prologue',
    label: 'Containment Cell NK-07',
    safePosition: { ...AWAKENING_CONTAINMENT_CELL_SPAWN },
    safeYawRad: CAMPAIGN_INITIAL_YAW_RAD,
    restoredHealth: 100,
    defaultReality: 'RENDERED',
  },
  {
    id: 'cp-ch01-research-entry',
    chapterId: 'chapter-01',
    label: 'Research Sector Entry',
    safePosition: { x: -14.0, y: 0.9, z: 16.5 },
    safeYawRad: 0,
    restoredHealth: 100,
    defaultReality: 'RENDERED',
  },
  {
    id: 'cp-ch01-post-calibration',
    chapterId: 'chapter-01',
    label: 'Central Research Lab (Post-Calibration)',
    safePosition: { x: 0, y: 0.9, z: -12.0 },
    safeYawRad: 0,
    restoredHealth: 100,
    defaultReality: 'RENDERED',
    puzzleScopeIds: ['calibration-sequence-01'],
  },
  {
    id: 'cp-ch02-structural-entry',
    chapterId: 'chapter-02',
    label: 'Structural Sector Threshold',
    safePosition: { x: 0, y: 0.9, z: -56.5 },
    safeYawRad: 0,
    restoredHealth: 100,
    defaultReality: 'RENDERED',
  },
  {
    id: 'cp-ch03-dimensional-entry',
    chapterId: 'chapter-03',
    label: 'Dimensional Sector Threshold',
    safePosition: { x: 0, y: 0.9, z: -95.0 },
    safeYawRad: 0,
    restoredHealth: 100,
    defaultReality: 'RENDERED',
  },
  {
    id: 'cp-ch04-core-entry',
    chapterId: 'chapter-04',
    label: 'Central Core Sector Threshold',
    safePosition: { x: 0, y: 0.9, z: -136.8 },
    safeYawRad: 0,
    restoredHealth: 100,
    defaultReality: 'RENDERED',
  },
];

export const CAMPAIGN_PROGRESSION_GATES: readonly CampaignGateDefinition[] = [
  {
    id: 'gate-sentinel-chamber',
    barrierId: 'sentinel-entrance-gate',
    chapterId: 'chapter-01',
    bossId: 'sentinel',
    requiredObjectiveIds: ['C1-01', 'C1-02', 'C1-03', 'C1-04'],
    requiredCoreIds: [],
  },
  {
    id: 'gate-mason-chamber',
    barrierId: 'mason-entrance-gate',
    chapterId: 'chapter-02',
    bossId: 'mason',
    requiredObjectiveIds: ['C2-01', 'C2-02', 'C2-03', 'C2-04'],
    requiredCoreIds: ['sentinel-core'],
  },
  {
    id: 'gate-paradox-chamber',
    barrierId: 'paradox-entrance-gate',
    chapterId: 'chapter-03',
    bossId: 'paradox',
    requiredObjectiveIds: ['C3-01', 'C3-02', 'C3-03', 'C3-04'],
    requiredCoreIds: ['sentinel-core', 'mason-core'],
  },
  {
    id: 'gate-axon-chamber',
    barrierId: 'axon-entrance-gate',
    chapterId: 'chapter-04',
    bossId: 'axon',
    requiredObjectiveIds: ['C4-01', 'C4-02', 'C4-03', 'C4-04'],
    requiredCoreIds: ['sentinel-core', 'mason-core', 'paradox-core'],
  },
];
