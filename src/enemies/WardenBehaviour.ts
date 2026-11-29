import type { EnemyBehaviourContext, EnemyBehaviourStrategy } from './EnemyTypes';

/**
 * Heavy armoured security unit behaviour: deliberate patrol and advance,
 * clearly telegraphed heavy energy burst at short/medium range, meaningful
 * recovery window, and lengthy STAGGER when its shield anchor is disabled.
 */
export class WardenBehaviour implements EnemyBehaviourStrategy {
  readonly classId = 'WARDEN' as const;

  onUpdate(ctx: EnemyBehaviourContext, dt: number): void {
    switch (ctx.state) {
      case 'IDLE':
        if (ctx.hasLineOfSight) {
          ctx.transitionState('DETECT');
        } else if (ctx.stateElapsed >= 0.45) {
          ctx.transitionState('PATROL');
        }
        break;

      case 'PATROL':
        ctx.stepPatrol(0.65);
        if (ctx.hasLineOfSight) {
          ctx.transitionState('DETECT');
        }
        break;

      case 'DETECT':
        ctx.faceToward(ctx.playerPosition, dt);
        if (!ctx.knowsPlayer) {
          ctx.transitionState('PATROL');
        } else if (ctx.stateElapsed >= 0.35) {
          ctx.transitionState('CHASE');
        }
        break;

      case 'CHASE': {
        if (!ctx.knowsPlayer || !ctx.lastKnownPlayerPosition) {
          ctx.transitionState('PATROL');
          break;
        }

        if (ctx.hasLineOfSight) {
          ctx.faceToward(ctx.playerPosition, dt);
          const dist = Math.hypot(
            ctx.playerPosition.x - ctx.lastKnownPlayerPosition.x,
            ctx.playerPosition.z - ctx.lastKnownPlayerPosition.z,
          );
          if (dist > ctx.config.attack.preferredDistance) {
            ctx.moveToward(ctx.playerPosition, 1.0);
          }
          if (dist <= ctx.config.attack.attackRange) {
            ctx.transitionState('TELEGRAPH');
          }
        } else {
          ctx.moveToward(ctx.lastKnownPlayerPosition, 0.85);
        }
        break;
      }

      case 'TELEGRAPH':
        ctx.faceToward(ctx.playerPosition, dt);
        if (ctx.stateElapsed >= ctx.config.attack.telegraphDuration) {
          ctx.transitionState('ATTACK');
        }
        break;

      case 'ATTACK':
        ctx.faceToward(ctx.playerPosition, dt);
        ctx.fireProjectileAtPlayer(ctx.config.attack.attackRange + 2.5);
        ctx.transitionState('RECOVERY');
        break;

      case 'RECOVERY':
        if (ctx.stateElapsed >= ctx.config.attack.recoveryDuration) {
          ctx.transitionState(ctx.knowsPlayer ? 'CHASE' : 'PATROL');
        }
        break;

      case 'STAGGER':
        if (ctx.stateElapsed >= ctx.config.navigation.staggerDuration) {
          ctx.transitionState(ctx.knowsPlayer ? 'CHASE' : 'PATROL');
        }
        break;

      case 'DEAD':
        break;
    }
  }
}
