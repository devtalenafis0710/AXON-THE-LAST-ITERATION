import type { EnemyBehaviourContext, EnemyBehaviourStrategy } from './EnemyTypes';

/**
 * Dimensional Glitch Stalker behaviour: high-speed hunter that alternates
 * periodically between RENDERED and DIAGNOSTIC simulation phases with a
 * telegraphed fade/transition and validated relocation between safe nodes.
 */
export class GlitchStalkerBehaviour implements EnemyBehaviourStrategy {
  readonly classId = 'GLITCH_STALKER' as const;

  private shiftCooldown = 5.5;
  private transitionTimer = -1;
  private hasShiftedMidWindow = false;

  onUpdate(ctx: EnemyBehaviourContext, dt: number): void {
    if (ctx.state === 'DEAD') {
      ctx.setDimensionalTransitioning(false, 1);
      return;
    }

    const shiftInterval = ctx.config.realityShiftInterval ?? 5.5;
    const telegraphDur = ctx.config.realityShiftTelegraphDuration ?? 0.55;

    // Manage dimensional phase transition lifecycle using simulation dt
    if (this.transitionTimer >= 0) {
      this.transitionTimer += dt;
      const halfDur = telegraphDur * 0.5;
      if (!this.hasShiftedMidWindow && this.transitionTimer >= halfDur) {
        this.hasShiftedMidWindow = true;
        ctx.attemptDimensionalBlink();
        ctx.setPhase(ctx.activePhase === 'RENDERED' ? 'DIAGNOSTIC' : 'RENDERED');
      }

      const norm = Math.min(1, this.transitionTimer / telegraphDur);
      const fadeAlpha = norm < 0.5 ? 1 - norm * 1.7 : (norm - 0.5) * 1.7 + 0.15;
      ctx.setDimensionalTransitioning(true, Math.max(0.12, Math.min(1, fadeAlpha)));

      if (this.transitionTimer >= telegraphDur) {
        this.transitionTimer = -1;
        this.hasShiftedMidWindow = false;
        this.shiftCooldown = shiftInterval;
        ctx.setDimensionalTransitioning(false, 1);
      }
      return;
    }

    if (ctx.state !== 'STAGGER' && ctx.knowsPlayer) {
      this.shiftCooldown -= dt;
      if (this.shiftCooldown <= 0) {
        this.transitionTimer = 0;
        this.hasShiftedMidWindow = false;
        ctx.setDimensionalTransitioning(true, 0.9);
        return;
      }
    }

    switch (ctx.state) {
      case 'IDLE':
        if (ctx.hasLineOfSight) {
          ctx.transitionState('DETECT');
        } else if (ctx.stateElapsed >= 0.25) {
          ctx.transitionState('PATROL');
        }
        break;

      case 'PATROL':
        ctx.stepPatrol(0.8);
        if (ctx.hasLineOfSight) {
          ctx.transitionState('DETECT');
        }
        break;

      case 'DETECT':
        ctx.faceToward(ctx.playerPosition, dt);
        if (!ctx.knowsPlayer) {
          ctx.transitionState('PATROL');
        } else if (ctx.stateElapsed >= 0.18) {
          ctx.transitionState('CHASE');
        }
        break;

      case 'CHASE':
        if (!ctx.knowsPlayer || !ctx.lastKnownPlayerPosition) {
          ctx.transitionState('PATROL');
          break;
        }
        if (ctx.hasLineOfSight) {
          ctx.faceToward(ctx.playerPosition, dt);
          ctx.strafeAround(ctx.playerPosition, 0.92);
          ctx.transitionState('TELEGRAPH');
        } else {
          ctx.moveToward(ctx.lastKnownPlayerPosition, 1.0);
        }
        break;

      case 'TELEGRAPH':
        ctx.faceToward(ctx.playerPosition, dt);
        if (ctx.stateElapsed >= ctx.config.attack.telegraphDuration) {
          ctx.transitionState('ATTACK');
        }
        break;

      case 'ATTACK':
        ctx.faceToward(ctx.playerPosition, dt);
        ctx.fireProjectileAtPlayer();
        ctx.transitionState('RECOVERY');
        break;

      case 'RECOVERY':
        if (ctx.hasLineOfSight) {
          ctx.strafeAround(ctx.playerPosition, 0.65);
        }
        if (ctx.stateElapsed >= ctx.config.attack.recoveryDuration) {
          ctx.transitionState(ctx.knowsPlayer ? 'CHASE' : 'PATROL');
        }
        break;

      case 'STAGGER':
        if (ctx.stateElapsed >= ctx.config.navigation.staggerDuration) {
          ctx.transitionState(ctx.knowsPlayer ? 'CHASE' : 'PATROL');
        }
        break;
    }
  }

  onReset(ctx: EnemyBehaviourContext): void {
    this.shiftCooldown = ctx.config.realityShiftInterval ?? 5.5;
    this.transitionTimer = -1;
    this.hasShiftedMidWindow = false;
    ctx.setDimensionalTransitioning(false, 1);
  }
}
