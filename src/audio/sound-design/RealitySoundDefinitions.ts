import { AudioPriority, type SoundDefinition } from '../AudioTypes';
import { defineSound } from './SoundDefHelpers';

export const REALITY_SOUND_DEFINITIONS: readonly SoundDefinition[] = [
  defineSound({
    id: 'reality.shift.diagnostic',
    category: 'REALITY',
    synthesis: {
      kind: 'tone_layers',
      layers: [
        { type: 'sine', startHz: 280, endHz: 860, gain: 0.42 },
        { type: 'triangle', startHz: 560, endHz: 1420, gain: 0.3 },
      ],
      noise: { color: 'pink', gain: 0.26, bandHz: 520, q: 2.1, sweepToHz: 2600 },
    },
    baseGain: 0.42,
    durationSeconds: 0.24,
    maxInstances: 2,
    minRepeatSeconds: 0.14,
    priority: AudioPriority.IMPORTANT,
    realityTreatment: 'BYPASS_REALITY',
    ownershipPolicy: 'PLAYER',
    eventHint: 'reality:changed (to DIAGNOSTIC)',
  }),
  defineSound({
    id: 'reality.shift.rendered',
    category: 'REALITY',
    synthesis: {
      kind: 'tone_layers',
      layers: [
        { type: 'sine', startHz: 820, endHz: 240, gain: 0.42 },
        { type: 'triangle', startHz: 410, endHz: 140, gain: 0.34 },
      ],
      noise: { color: 'pink', gain: 0.24, bandHz: 2200, q: 1.8, sweepToHz: 360 },
    },
    baseGain: 0.4,
    durationSeconds: 0.22,
    maxInstances: 2,
    minRepeatSeconds: 0.14,
    priority: AudioPriority.IMPORTANT,
    realityTreatment: 'BYPASS_REALITY',
    ownershipPolicy: 'PLAYER',
    eventHint: 'reality:changed (to RENDERED)',
  }),
  defineSound({
    id: 'reality.shift.rejected',
    category: 'REALITY',
    synthesis: {
      kind: 'tone_layers',
      layers: [
        { type: 'sawtooth', startHz: 190, endHz: 150, gain: 0.38 },
        { type: 'sawtooth', startHz: 205, endHz: 158, gain: 0.32, delaySeconds: 0.08 },
      ],
    },
    baseGain: 0.36,
    durationSeconds: 0.24,
    maxInstances: 2,
    minRepeatSeconds: 0.22,
    priority: AudioPriority.IMPORTANT,
    realityTreatment: 'BYPASS_REALITY',
    ownershipPolicy: 'PLAYER',
    eventHint: 'reality:transitionRejected',
  }),
  defineSound({
    id: 'reality.structure.discovered',
    category: 'REALITY',
    synthesis: {
      kind: 'tone_layers',
      layers: [
        { type: 'sine', startHz: 520, endHz: 780, gain: 0.35 },
        { type: 'sine', startHz: 1040, endHz: 1560, gain: 0.25, delaySeconds: 0.06 },
      ],
    },
    baseGain: 0.28,
    durationSeconds: 0.32,
    maxInstances: 2,
    minRepeatSeconds: 0.4,
    priority: AudioPriority.GAMEPLAY,
    realityTreatment: 'DIAGNOSTIC_EMPHASIS',
    ownershipPolicy: 'GLOBAL',
    eventHint: 'anchor/structure first discovered in Diagnostic mode',
  }),
];
