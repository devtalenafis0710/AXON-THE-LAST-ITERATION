import type { ChapterId } from '../../campaign/CampaignTypes';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { NarrativeDiscoveryFlag, NarrativeSpeakerId } from '../NarrativeTypes';

export interface ResearchArchiveEntry {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly chapterId: ChapterId;
  readonly regionId: string;
  readonly speakerId: NarrativeSpeakerId;
  readonly speakerDisplayName: string;
  readonly dateStamp: string;
  readonly facilityLocationLabel: string;
  readonly terminalPosition: Vec3Tuple;
  readonly interactRadiusMeters: number;
  readonly requiredReality: RealityMode | 'BOTH';
  readonly optionalDiscovery: true;
  readonly summary: string;
  readonly transcriptParagraphs: readonly string[];
  readonly relatedSequenceId?: string;
  readonly grantsDiscovery?: NarrativeDiscoveryFlag;
  readonly worldPropId?: string;
}

export interface ArchivePromptState {
  readonly visible: boolean;
  readonly archiveId: string | null;
  readonly title: string | null;
  readonly code: string | null;
  readonly alreadyDiscovered: boolean;
}
