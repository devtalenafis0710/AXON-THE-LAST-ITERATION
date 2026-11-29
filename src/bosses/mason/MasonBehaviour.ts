import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossAbilityController } from '../BossAbilityController';

export interface MasonBehaviourContext {
  readonly phaseIndex: number;
  readonly shieldActive: boolean;
  readonly position: Vec3Tuple;
  readonly playerPosition: Vec3Tuple;
  readonly abilityController: BossAbilityController;
  readonly faceToward: (target: Vec3Tuple, dt: number) => void;
}

/**
 * Deliberate architectural combat strategy for MASON — Guardian of Form.
 * Cycles geometric energy bursts, structural cover displacements, and
 * temporary reconstruction fields in simulation time.
 */
export class MasonBehaviour {
  private turnStep = 0;

  onUpdate(ctx: MasonBehaviourContext, dt: number): void {
    ctx.faceToward(ctx.playerPosition, dt);

    if (ctx.abilityController.isBusy) {
      return;
    }

    const dist = Math.hypot(
      ctx.playerPosition.x - ctx.position.x,
      ctx.playerPosition.z - ctx.position.z,
    );

    const priorityOrder =
      ctx.phaseIndex >= 2
        ? ['mason-geometric-burst', 'mason-displacement', 'mason-reconstruction-field']
        : ['mason-geometric-burst', 'mason-displacement'];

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
