export type DifficultyId = 'STORY' | 'STANDARD' | 'HARD';

export interface DifficultyProfile {
  readonly id: DifficultyId;
  readonly label: string;
  readonly subtitle: string;
  readonly incomingDamageMultiplier: number;
  readonly playerDamageMultiplier: number;
  readonly enemyTelegraphMultiplier: number;
  readonly bossRecoveryMultiplier: number;
  readonly healAmountPerCharge: number;
  readonly ammoReserveMultiplier: number;
  readonly unrenderDrainPerSecond: number;
  readonly preservesCanonicalMechanics: true;
  readonly preservesBossPhaseCounts: true;
  readonly preservesPuzzleSolutions: true;
}

export const DEFAULT_DIFFICULTY_ID: DifficultyId = 'STANDARD';

export const DIFFICULTY_STORAGE_KEY = 'axon.difficulty.v1';

/**
 * Canonical Phase 15+ difficulty balance profiles.
 * STANDARD preserves 1.0x baseline across all combat, Vitality Recovery (35 HP),
 * enemy, and Guardian parameters. STORY and HARD scale threat/output fairly without
 * modifying puzzles, boss phase counts, Guardian Cores, or canonical narrative progression.
 */
export const DIFFICULTY_PROFILES: Readonly<Record<DifficultyId, DifficultyProfile>> = {
  STORY: {
    id: 'STORY',
    label: 'STORY',
    subtitle: 'Narrative Focus — 60% incoming damage, 125% Energy Pulse output, 40 HP per Recovery charge.',
    incomingDamageMultiplier: 0.6,
    playerDamageMultiplier: 1.25,
    enemyTelegraphMultiplier: 1.25,
    bossRecoveryMultiplier: 1.2,
    healAmountPerCharge: 40,
    ammoReserveMultiplier: 1.25,
    unrenderDrainPerSecond: 3.5,
    preservesCanonicalMechanics: true,
    preservesBossPhaseCounts: true,
    preservesPuzzleSolutions: true,
  },
  STANDARD: {
    id: 'STANDARD',
    label: 'STANDARD',
    subtitle: 'Canonical Balance — Intended tactical pacing across AETHERION sectors, Guardians, and 35 HP Recovery.',
    incomingDamageMultiplier: 1.0,
    playerDamageMultiplier: 1.0,
    enemyTelegraphMultiplier: 1.0,
    bossRecoveryMultiplier: 1.0,
    healAmountPerCharge: 35,
    ammoReserveMultiplier: 1.0,
    unrenderDrainPerSecond: 5.0,
    preservesCanonicalMechanics: true,
    preservesBossPhaseCounts: true,
    preservesPuzzleSolutions: true,
  },
  HARD: {
    id: 'HARD',
    label: 'HARD',
    subtitle: 'Escalated Security — 135% incoming damage, 90% Energy Pulse output, 30 HP per Recovery charge.',
    incomingDamageMultiplier: 1.35,
    playerDamageMultiplier: 0.9,
    enemyTelegraphMultiplier: 0.9,
    bossRecoveryMultiplier: 0.88,
    healAmountPerCharge: 30,
    ammoReserveMultiplier: 0.85,
    unrenderDrainPerSecond: 6.25,
    preservesCanonicalMechanics: true,
    preservesBossPhaseCounts: true,
    preservesPuzzleSolutions: true,
  },
};

export function isDifficultyId(value: unknown): value is DifficultyId {
  return value === 'STORY' || value === 'STANDARD' || value === 'HARD';
}
