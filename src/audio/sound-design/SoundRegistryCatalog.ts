import type { SoundDefinition } from '../AudioTypes';
import { AXON_SOUND_DEFINITIONS } from './AxonSoundDefinitions';
import { CAMPAIGN_AND_INTERFACE_SOUND_DEFINITIONS } from './CampaignAndInterfaceSoundDefinitions';
import { COMBAT_SOUND_DEFINITIONS } from './CombatSoundDefinitions';
import { ENEMY_SOUND_DEFINITIONS } from './EnemySoundDefinitions';
import { ENVIRONMENT_SOUND_DEFINITIONS } from './EnvironmentSoundDefinitions';
import { GUARDIAN_SOUND_DEFINITIONS } from './GuardianSoundDefinitions';
import { PLAYER_SOUND_DEFINITIONS } from './PlayerSoundDefinitions';
import { REALITY_SOUND_DEFINITIONS } from './RealitySoundDefinitions';
import { WEAPON_SOUND_DEFINITIONS } from './WeaponSoundDefinitions';

export const ALL_SOUND_DEFINITIONS: readonly SoundDefinition[] = [
  ...PLAYER_SOUND_DEFINITIONS,
  ...REALITY_SOUND_DEFINITIONS,
  ...ENVIRONMENT_SOUND_DEFINITIONS,
  ...COMBAT_SOUND_DEFINITIONS,
  ...WEAPON_SOUND_DEFINITIONS,
  ...ENEMY_SOUND_DEFINITIONS,
  ...GUARDIAN_SOUND_DEFINITIONS,
  ...AXON_SOUND_DEFINITIONS,
  ...CAMPAIGN_AND_INTERFACE_SOUND_DEFINITIONS,
];
