import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossAbilityController } from '../BossAbilityController';
import { AXON_ABILITY_BALANCING } from './AxonConfig';
import { CENTRAL_CORE_CHAMBER_DEFINITION } from './AxonArenaDefinition';

export interface AxonBehaviourContext {
  readonly phaseIndex: number;
  readonly shieldActive: boolean;
  readonly position: Vec3Tuple;
  readonly playerPosition: Vec3Tuple;
  readonly activeReality: RealityMode;
  readonly abilityController: BossAbilityController;
  readonly faceToward: (target: Vec3Tuple, dt: number) => void;
}

/**
 * Collision-safe node selector for AXON's Phase 3/4 dimensional repositioning.
 * Checks Central Core Chamber bounds, >= 5m player clearance, and Rapier occupancy.
 */
export function selectSafeAxonNode(
  currentPos: Vec3Tuple,
  playerPos: Vec3Tuple,
  nodeIndex: number,
  isNodeFree?: (pos: Vec3Tuple) => boolean,
): Vec3Tuple | null {
  const nodes = AXON_ABILITY_BALANCING.relocateNodes;
  const bounds = CENTRAL_CORE_CHAMBER_DEFINITION.bounds;

  for (let i = 0; i < nodes.length; i++) {
    const candidate = nodes[(nodeIndex + i) % nodes.length]!;
    if (
      candidate.x < bounds.minX + 2.5 ||
      candidate.x > bounds.maxX - 2.5 ||
      candidate.z < bounds.minZ + 2.5 ||
      candidate.z > bounds.maxZ - 2.5
    ) {
      continue;
    }

    const distCurrent = Math.hypot(candidate.x - currentPos.x, candidate.z - currentPos.z);
    if (distCurrent < 1.5) continue;

    const distPlayer = Math.hypot(candidate.x - playerPos.x, candidate.z - playerPos.z);
    if (distPlayer < 5.0) continue;

    if (isNodeFree && !isNodeFree(candidate)) continue;
    return { ...candidate };
  }

  return null;
}

/**
 * Four-phase encounter AI strategy for AXON — Central Simulation Intelligence.
 * Progresses calmly from measured pulses & shockwaves (Phase 1) -> arena reconfiguration (Phase 2)
 * -> continuity disruption & echoes (Phase 3) -> combined tri-Guardian resonance (Phase 4).
 */
export class AxonBehaviour {
  private turnStep = 0;

  onUpdate(ctx: AxonBehaviourContext, dt: number): void {
    ctx.faceToward(ctx.playerPosition, dt);

    if (ctx.abilityController.isBusy) {
      return;
    }

    const dist = Math.hypot(
      ctx.playerPosition.x - ctx.position.x,
      ctx.playerPosition.z - ctx.position.z,
    );

    const priorityOrder =
      ctx.phaseIndex === 4
        ? [
            'axon-core-resonance',
            'axon-dimensional-echo',
            'axon-spatial-shockwave',
            'axon-central-pulse',
          ]
        : ctx.phaseIndex === 3
          ? [
              'axon-reality-disruption',
              'axon-dimensional-echo',
              'axon-central-pulse',
              'axon-spatial-shockwave',
            ]
          : ctx.phaseIndex === 2
            ? [
                'axon-architectural-reconstruction',
                'axon-central-pulse',
                'axon-spatial-shockwave',
              ]
            : ['axon-central-pulse', 'axon-spatial-shockwave'];

    for (let i = 0; i < priorityOrder.length; i++) {
      const abilityId = priorityOrder[(this.turnStep + i) % priorityOrder.length]!;
      if (ctx.abilityController.tryStart(abilityId, ctx.phaseIndex, dist)) {
        this.turnStep = (this.turnStep + 1) % priorityOrder.length;
        return;
      }
    }
  }

  onPhaseChanged(): void {
    this.turnStep = 0;
  }

  reset(): void {
    this.turnStep = 0;
  }
}
