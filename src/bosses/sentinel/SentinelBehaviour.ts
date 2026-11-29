import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossAbilityController } from '../BossAbilityController';

export interface SentinelBehaviourContext {
  readonly phaseIndex: number;
  readonly shieldActive: boolean;
  readonly position: Vec3Tuple;
  readonly playerPosition: Vec3Tuple;
  readonly abilityController: BossAbilityController;
  readonly faceToward: (target: Vec3Tuple, dt: number) => void;
}

/**
 * Phase-escalating AI strategy for SENTINEL — Guardian of Access.
 * Alternates precision Energy Orb volleys in Phase 1 with Structural Shockwaves
 * in Phases 2 and 3 while preserving clear windup/recovery telegraph windows.
 */
export class SentinelBehaviour {
  private preferShockwaveNext = false;

  onUpdate(ctx: SentinelBehaviourContext, dt: number): void {
    ctx.faceToward(ctx.playerPosition, dt);

    if (ctx.abilityController.isBusy) {
      return;
    }

    const dist = Math.hypot(
      ctx.playerPosition.x - ctx.position.x,
      ctx.playerPosition.z - ctx.position.z,
    );

    if (ctx.phaseIndex >= 2 && this.preferShockwaveNext) {
      if (ctx.abilityController.tryStart('sentinel-shockwave', ctx.phaseIndex, dist)) {
        this.preferShockwaveNext = false;
        return;
      }
    }

    if (ctx.abilityController.tryStart('sentinel-energy-orbs', ctx.phaseIndex, dist)) {
      if (ctx.phaseIndex >= 2) {
        this.preferShockwaveNext = true;
      }
      return;
    }

    if (ctx.phaseIndex >= 2) {
      ctx.abilityController.tryStart('sentinel-shockwave', ctx.phaseIndex, dist);
    }
  }

  onPhaseChanged(): void {
    this.preferShockwaveNext = false;
  }

  reset(): void {
    this.preferShockwaveNext = false;
  }
}
