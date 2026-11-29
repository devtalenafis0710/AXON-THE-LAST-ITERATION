import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossAbilityController } from '../BossAbilityController';
import { PARADOX_ABILITY_BALANCING } from './ParadoxConfig';
import { GUARDIAN_CHAMBER_03_DEFINITION } from './ParadoxArenaDefinition';

export interface ParadoxBehaviourContext {
  readonly phaseIndex: number;
  readonly shieldActive: boolean;
  readonly position: Vec3Tuple;
  readonly playerPosition: Vec3Tuple;
  readonly activeReality: RealityMode;
  readonly abilityController: BossAbilityController;
  readonly faceToward: (target: Vec3Tuple, dt: number) => void;
}

/**
 * Validates candidate guardian relocation coordinates against Chamber 03 bounds,
 * safe distance from NK-07, and optional Rapier world clearance.
 */
export function selectSafeParadoxNode(
  currentPos: Vec3Tuple,
  playerPos: Vec3Tuple,
  nodeIndex: number,
  isNodeFree?: (pos: Vec3Tuple) => boolean,
): Vec3Tuple | null {
  const nodes = PARADOX_ABILITY_BALANCING.guardianRelocateNodes;
  const bounds = GUARDIAN_CHAMBER_03_DEFINITION.bounds;

  for (let i = 0; i < nodes.length; i++) {
    const candidate = nodes[(nodeIndex + i) % nodes.length]!;
    if (
      candidate.x < bounds.minX + 2.0 ||
      candidate.x > bounds.maxX - 2.0 ||
      candidate.z < bounds.minZ + 2.0 ||
      candidate.z > bounds.maxZ - 2.0
    ) {
      continue;
    }

    const distFromCurrent = Math.hypot(candidate.x - currentPos.x, candidate.z - currentPos.z);
    if (distFromCurrent < 1.5) continue;

    const distToPlayer = Math.hypot(candidate.x - playerPos.x, candidate.z - playerPos.z);
    if (distToPlayer < 4.5) continue;

    if (isNodeFree && !isNodeFree(candidate)) continue;
    return { ...candidate };
  }

  return null;
}

/**
 * Deterministic dimensional combat AI for PARADOX — Guardian of Continuity.
 * Escalates across all 3 phases, interleaving Dimensional Pulses, bounded Echo Pulses,
 * and Continuity Rifts with Phase 3 Reality Convergence volleys.
 */
export class ParadoxBehaviour {
  private turnStep = 0;

  onUpdate(ctx: ParadoxBehaviourContext, dt: number): void {
    ctx.faceToward(ctx.playerPosition, dt);

    if (ctx.abilityController.isBusy) {
      return;
    }

    const dist = Math.hypot(
      ctx.playerPosition.x - ctx.position.x,
      ctx.playerPosition.z - ctx.position.z,
    );

    const priorityOrder =
      ctx.phaseIndex >= 3
        ? [
            'paradox-reality-convergence',
            'paradox-echo-pulse',
            'paradox-dimensional-pulse',
            'paradox-continuity-rift',
          ]
        : ctx.phaseIndex === 2
          ? ['paradox-echo-pulse', 'paradox-dimensional-pulse', 'paradox-continuity-rift']
          : ['paradox-dimensional-pulse', 'paradox-continuity-rift'];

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
