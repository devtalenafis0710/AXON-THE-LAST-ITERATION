import type { RegionAmbienceProfile } from '../AudioTypes';

export const REGION_AMBIENCE_PROFILES: readonly RegionAmbienceProfile[] = [
  {
    regionId: 'awakening-sector',
    displayName: 'Awakening Sector',
    layers: [
      { soundId: 'ambience.awakening.base', baseGain: 1.0 },
      { soundId: 'ambience.awakening.ventilation', baseGain: 0.9 },
    ],
    spatialEmitters: [
      {
        id: 'amb-emit-awakening-obs',
        soundId: 'ambience.awakening.containment',
        position: { x: -4.2, y: 1.2, z: 39.6 },
        requiredReality: 'BOTH',
      },
      {
        id: 'amb-emit-awakening-mirror',
        soundId: 'ambience.awakening.containment',
        position: { x: -17.1, y: 1.2, z: 25.5 },
        requiredReality: 'DIAGNOSTIC',
        gainMultiplier: 0.9,
      },
    ],
  },
  {
    regionId: 'research-sector',
    displayName: 'Research Sector',
    layers: [
      { soundId: 'ambience.research.base', baseGain: 1.0 },
      { soundId: 'ambience.research.ventilation', baseGain: 0.95 },
    ],
    spatialEmitters: [
      {
        id: 'amb-emit-research-rack-se',
        soundId: 'ambience.research.equipment',
        position: { x: 18.8, y: 1.4, z: 18.6 },
        requiredReality: 'BOTH',
      },
      {
        id: 'amb-emit-research-rack-ne',
        soundId: 'ambience.research.equipment',
        position: { x: 19.0, y: 1.4, z: -18.5 },
        requiredReality: 'BOTH',
      },
    ],
  },
  {
    regionId: 'structural-sector',
    displayName: 'Structural Foundry Sector',
    layers: [
      { soundId: 'ambience.structural.base', baseGain: 1.0 },
      { soundId: 'ambience.structural.resonance', baseGain: 0.95 },
    ],
    spatialEmitters: [
      {
        id: 'amb-emit-structural-gantry',
        soundId: 'ambience.structural.machinery',
        position: { x: 25.8, y: 2.2, z: -55.2 },
        requiredReality: 'BOTH',
      },
    ],
  },
  {
    regionId: 'dimensional-sector',
    displayName: 'Dimensional Research Sector',
    layers: [
      { soundId: 'ambience.dimensional.base', baseGain: 1.0 },
      { soundId: 'ambience.dimensional.resonance', baseGain: 0.9 },
    ],
    spatialEmitters: [
      {
        id: 'amb-emit-dimensional-shard',
        soundId: 'ambience.dimensional.anomaly',
        position: { x: -24.5, y: 2.8, z: -94.8 },
        requiredReality: 'BOTH',
      },
    ],
  },
  {
    regionId: 'central-core-sector',
    displayName: 'Central Core Sector',
    layers: [
      { soundId: 'ambience.core.base', baseGain: 1.0 },
      { soundId: 'ambience.core.infrastructure', baseGain: 0.92 },
    ],
    spatialEmitters: [
      {
        id: 'amb-emit-core-console',
        soundId: 'ambience.core.energy',
        position: { x: 22.5, y: 2.2, z: -141.6 },
        requiredReality: 'BOTH',
      },
    ],
  },
];
