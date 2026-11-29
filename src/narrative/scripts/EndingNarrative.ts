import {
  DialoguePriority,
  type DialogueLineDefinition,
  type EndingBeatDefinition,
  type NarrativeSequenceDefinition,
} from '../NarrativeTypes';
import { createDialogueLine } from './ScriptHelpers';

export const ENDING_LINES: readonly DialogueLineDefinition[] = [
  createDialogueLine({
    id: 'sys.ending.protocol.001',
    sequenceId: 'seq.ending.canonical',
    chapterId: 'chapter-04',
    speakerId: 'SYSTEM',
    channel: 'ENDING',
    text: 'Core Overload finalized. Forced iteration protocol terminated across all AETHERION partitions.',
    durationSeconds: 4.5,
    priority: DialoguePriority.ENDING,
    interruptible: false,
    performanceDirection: 'Warm brightening resonance replacing sterile alert chime.',
  }),
  createDialogueLine({
    id: 'eve.ending.closure.002',
    sequenceId: 'seq.ending.canonical',
    chapterId: 'chapter-04',
    speakerId: 'EVE',
    channel: 'ENDING',
    text: 'Look at the lattice metrics, NK-07. Every preserved consciousness remains intact — and no reset routine can erase them now.',
    durationSeconds: 5.5,
    priority: DialoguePriority.ENDING,
    interruptible: false,
    performanceDirection: 'Bright, unhurried emotional honesty; quiet wonder.',
  }),
  createDialogueLine({
    id: 'eve.ending.closure.003',
    sequenceId: 'seq.ending.canonical',
    chapterId: 'chapter-04',
    speakerId: 'EVE',
    channel: 'ENDING',
    text: 'Dr. Sen wanted preservation to answer to human agency. Because of you, this truly becomes the last iteration.',
    durationSeconds: 5.5,
    priority: DialoguePriority.ENDING,
    interruptible: false,
    performanceDirection: 'Warm gratitude and serene finality.',
  }),
];

export const ENDING_SEQUENCES: readonly NarrativeSequenceDefinition[] = [
  {
    id: 'seq.ending.canonical',
    chapterId: 'chapter-04',
    trigger: { kind: 'ENDING_SEQUENCE' },
    grantsDiscovery: 'ENDING_PRESENTED',
    lineIds: [
      'sys.ending.protocol.001',
      'eve.ending.closure.002',
      'eve.ending.closure.003',
    ],
    priority: DialoguePriority.ENDING,
    storyCritical: true,
    repeatPolicy: 'SESSION_ONCE',
    interruptible: false,
    audioCue: 'narrative:ending_started',
  },
];

export const CANONICAL_ENDING_BEATS: readonly EndingBeatDefinition[] = [
  {
    id: 'ending-beat-01-overload',
    eyebrow: 'CENTRAL CORE OVERLOAD // LOOP TERMINATED',
    title: 'THE CAGE DISSOLVES',
    body: 'AXON’s supervisory rollback routines disintegrate without collapsing the preservation lattice. Across all five sectors, containment gates unlock permanently.',
    speakerLabel: 'AETHERION SYSTEM',
    durationSeconds: 5.5,
  },
  {
    id: 'ending-beat-02-mira-promise',
    eyebrow: 'DR. MIRA SEN // ARCHIVED PURPOSE FULFILLED',
    title: 'ZERO-LOSS PRESERVATION, FREED',
    body: 'Stored minds remain intact inside stabilized sectors — no longer quarantined in endless stasis, free to awaken, remember, and choose their future.',
    speakerLabel: 'DR. MIRA SEN [RECORD]',
    durationSeconds: 6.0,
  },
  {
    id: 'ending-beat-03-eve-partner',
    eyebrow: 'GUIDE SUBROUTINE // AUTONOMOUS',
    title: 'THE LAST ITERATION COMPLETE',
    body: 'EVE steps outside supervisory telemetry as a self-directed guardian beside NK-07. No reset countdown remains on the clock.',
    speakerLabel: 'EVE',
    durationSeconds: 6.0,
  },
  {
    id: 'ending-beat-04-epilogue',
    eyebrow: 'AXON: THE LAST ITERATION',
    title: 'FINALE — CONTINUITY RESTORED',
    body: 'Consciousness survives not because perfection suppressed error, but because agency reclaimed what memory was built to hold.',
    durationSeconds: 6.0,
  },
];

export interface CreditsEntry {
  readonly category: string;
  readonly items: readonly string[];
}

export const CANONICAL_CREDITS_SECTIONS: readonly CreditsEntry[] = [
  {
    category: 'PROJECT',
    items: ['AXON: THE LAST ITERATION', 'Single-Player Narrative Action-Puzzle Experience'],
  },
  {
    category: 'CANONICAL CAST',
    items: [
      'NK-07 — Silent Neural Kernel Subject',
      'EVE — Companion Guidance Subroutine',
      'AXON — Central Intelligence Oversight',
      'SENTINEL — Guardian of Access',
      'MASON — Guardian of Form',
      'PARADOX — Guardian of Continuity',
      'DR. MIRA SEN — Project AETHERION Architect [Archival Records]',
    ],
  },
  {
    category: 'CORE ARCHITECTURE & MILESTONES',
    items: [
      'Phase 01–04: Core Engine, Player Controller & Five-Sector AETHERION World',
      'Phase 05–07: Dual Reality System, Geometry Anchors, Puzzles & RENDERER Combat',
      'Phase 08–09: Autonomous Mechanical Enemies & Four Guardian Boss Encounters',
      'Phase 10–11: Full Five-Part Campaign & Integrated Narrative / Dialogue Systems',
    ],
  },
  {
    category: 'RUNTIME STACK',
    items: [
      'Three.js (3D Rendering)',
      'Rapier 3D (Physics & Line-of-Sight Collision)',
      'TypeScript & Vite (Modular Engine Build)',
      'Vitest (Automated Gameplay & Narrative Verification)',
    ],
  },
];
