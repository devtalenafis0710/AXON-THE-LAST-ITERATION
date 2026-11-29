import type {
  CommunicationChannel,
  NarrativeSpeakerId,
} from '../../narrative/NarrativeTypes';

export interface VoiceProcessingSpec {
  readonly highpassHz: number;
  readonly lowpassHz: number;
  readonly lowShelfDb: number;
  readonly echoDelaySeconds?: number;
  readonly echoMix?: number;
}

export interface CharacterVoiceProfile {
  readonly characterId: NarrativeSpeakerId;
  readonly displayName: string;
  readonly folderName: string;
  readonly approvedVoiceSource:
    | 'KOKORO_82M_V1_0_APACHE_2_0'
    | 'UNASSIGNED_PENDING_STUDIO_OR_LICENSED_TTS';
  readonly voiceId: string;
  readonly baseVoiceIdentity: string;
  readonly performanceDirection: string;
  readonly arcNotesByChapter?: Readonly<Record<string, string>>;
  readonly speakingRate: number;
  readonly pitchOffsetSemitones: number;
  readonly processingProfile: VoiceProcessingSpec;
  readonly primaryChannel: CommunicationChannel;
  readonly defaultGain: number;
  readonly licenseRef: string;
}

export const FORBIDDEN_VOICE_SPEAKERS = ['NK-07', 'NK07', 'NK_07'] as const;

export const CANONICAL_PRONUNCIATION_MAP: Readonly<Record<string, string>> = {
  AXON: 'ACK-son',
  AETHERION: 'eh-THEER-ee-on',
  EVE: 'eev',
  'NK-07': 'en-kay zero-seven',
  NK: 'en-kay',
  SENTINEL: 'SEN-ti-nel',
  MASON: 'MAY-son',
  PARADOX: 'PAR-uh-docks',
  'Dr. Mira Sen': 'Dok-ter MEE-rah SEN',
  RENDERER: 'REN-der-er',
  'Geometry Anchor': 'jee-OM-eh-tree ANK-er',
  'Guardian Core': 'GAR-dee-un KOR',
  'Diagnostic Mode': 'dy-ug-NOS-tik MOHD',
  'Rendered Mode': 'REN-derd MOHD',
  'Core Overload': 'KOR OH-ver-lohd',
  Iteration: 'it-er-AY-shun',
};

export const APPROVED_KOKORO_LICENSE_REF = 'APACHE-2.0-KOKORO-82M-V1.0';

export const CHARACTER_VOICE_PROFILES: Readonly<
  Record<NarrativeSpeakerId, CharacterVoiceProfile>
> = {
  EVE: {
    characterId: 'EVE',
    displayName: 'EVE',
    folderName: 'eve',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'af_heart',
    baseVoiceIdentity:
      'Clear, intelligent feminine AI voice (Kokoro-82M af_heart, Grade A); composed clinical precision evolving toward natural human empathy.',
    performanceDirection:
      'Same core voice identity (af_heart) across all chapters; pacing softens from 1.00x clinical Prologue to 0.94x warm ending closure.',
    arcNotesByChapter: {
      prologue: 'Clinical cognitive assessment & formal procedural guidance (1.00x).',
      'chapter-01': 'Rising analytical curiosity & subtle questioning of restrictions (0.99x).',
      'chapter-02': 'Concerned empathy noticing structural confinement (0.98x).',
      'chapter-03': 'Independent judgment & solidarity after prior-iteration discovery (0.96x).',
      'chapter-04': 'Warm, resolute partner through Core Overload & ending (0.95x -> 0.94x).',
    },
    speakingRate: 1.0,
    pitchOffsetSemitones: 0,
    processingProfile: {
      highpassHz: 180,
      lowpassHz: 11500,
      lowShelfDb: 0,
    },
    primaryChannel: 'EVE_COMMS',
    defaultGain: 0.92,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
  AXON: {
    characterId: 'AXON',
    displayName: 'AXON',
    folderName: 'axon',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'bm_george',
    baseVoiceIdentity:
      'Composed, resonant, deliberate deep British intelligence (Kokoro-82M bm_george); analytical certainty without cartoonish villainy.',
    performanceDirection:
      'THE CREATOR (0.92x calm stewardship) -> THE ARCHITECT -> THE UNRENDERED -> THE LAST ITERATION & Core Overload (0.89x quiet gravitas).',
    arcNotesByChapter: {
      'phase-1': 'THE CREATOR: calm stewardship of consciousness preservation (0.92x).',
      'phase-2': 'THE ARCHITECT: assertive authority over form and invariants (0.92x).',
      'phase-3': 'THE UNRENDERED: stark, exposed precision (0.92x).',
      'phase-4': 'THE LAST ITERATION: resolute, unhurried farewell as rollback fails (0.89x).',
    },
    speakingRate: 0.92,
    pitchOffsetSemitones: -2,
    processingProfile: {
      highpassHz: 75,
      lowpassHz: 10500,
      lowShelfDb: 2.5,
    },
    primaryChannel: 'AXON_TRANSMISSION',
    defaultGain: 0.95,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
  SENTINEL: {
    characterId: 'SENTINEL',
    displayName: 'SENTINEL',
    folderName: 'sentinel',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'am_fenrir',
    baseVoiceIdentity:
      'Formal, precise, procedural security enforcement vocal cadence (Kokoro-82M am_fenrir); clipped & unemotional.',
    performanceDirection: 'Short authoritative declarations with runtime comms bandpass EQ.',
    speakingRate: 0.96,
    pitchOffsetSemitones: -1,
    processingProfile: {
      highpassHz: 260,
      lowpassHz: 7800,
      lowShelfDb: -1,
    },
    primaryChannel: 'GUARDIAN',
    defaultGain: 0.92,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
  MASON: {
    characterId: 'MASON',
    displayName: 'MASON',
    folderName: 'mason',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'am_onyx',
    baseVoiceIdentity:
      'Deep, measured, industrial architectural resonance (Kokoro-82M am_onyx); unhurried weight without muddying syllables.',
    performanceDirection: 'Grounded, rhythmic structural pronouncements at 0.88x.',
    speakingRate: 0.88,
    pitchOffsetSemitones: -4,
    processingProfile: {
      highpassHz: 65,
      lowpassHz: 8500,
      lowShelfDb: 3.5,
    },
    primaryChannel: 'GUARDIAN',
    defaultGain: 0.95,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
  PARADOX: {
    characterId: 'PARADOX',
    displayName: 'PARADOX',
    folderName: 'paradox',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'bm_fable',
    baseVoiceIdentity:
      'Abstract, measured, slightly detached continuity observer (Kokoro-82M bm_fable) with crisp short runtime dimensional doubling.',
    performanceDirection:
      'Keep subtle 18 ms phase-slap mix conservative in runtime Web Audio chain so every word stays cleanly intelligible.',
    speakingRate: 0.95,
    pitchOffsetSemitones: 0.5,
    processingProfile: {
      highpassHz: 150,
      lowpassHz: 12000,
      lowShelfDb: 0,
      echoDelaySeconds: 0.018,
      echoMix: 0.16,
    },
    primaryChannel: 'GUARDIAN',
    defaultGain: 0.9,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
  DR_MIRA_SEN: {
    characterId: 'DR_MIRA_SEN',
    displayName: 'DR. MIRA SEN [ARCHIVE]',
    folderName: 'mira',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'bf_emma',
    baseVoiceIdentity:
      'Natural, warm, thoughtful human scientist voice (Kokoro-82M bf_emma, Grade B-) conveying tired conviction & compassion.',
    performanceDirection:
      'Light archival roll-off (300 Hz - 4.5 kHz) applied at runtime; never smear clarity through heavy tape noise.',
    speakingRate: 0.97,
    pitchOffsetSemitones: 0,
    processingProfile: {
      highpassHz: 300,
      lowpassHz: 4500,
      lowShelfDb: -1.5,
    },
    primaryChannel: 'RESEARCH_ARCHIVE',
    defaultGain: 0.94,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
  SYSTEM: {
    characterId: 'SYSTEM',
    displayName: 'AETHERION SYSTEM',
    folderName: 'system',
    approvedVoiceSource: 'KOKORO_82M_V1_0_APACHE_2_0',
    voiceId: 'af_kore',
    baseVoiceIdentity: 'Dry, neutral facility PA diagnostic voice (Kokoro-82M af_kore).',
    performanceDirection: 'Short crisp automated telemetry notifications at 1.03x.',
    speakingRate: 1.03,
    pitchOffsetSemitones: 0,
    processingProfile: {
      highpassHz: 280,
      lowpassHz: 7200,
      lowShelfDb: -2,
    },
    primaryChannel: 'SYSTEM',
    defaultGain: 0.85,
    licenseRef: APPROVED_KOKORO_LICENSE_REF,
  },
};
