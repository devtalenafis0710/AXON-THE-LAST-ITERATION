import type { EnemyBehaviourContext, EnemyBehaviourStrategy } from './EnemyTypes';

function distanceXZ(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Autonomous security drone behaviour: patrols waypoints, pursues sighted players,
 * strafes around optimal engagement range, telegraphs pulse charges, and enters recovery.
 */
export class FragmentBehaviour implements EnemyBehaviourStrategy {
  readonly classId = 'FRAGMENT' as const;

  onUpdate(ctx: EnemyBehaviourContext, dt: number): void {
    switch (ctx.state) {
      case 'IDLE':
        if (ctx.hasLineOfSight) {
          ctx.transitionState('DETECT');
        } else if (ctx.stateElapsed >= 0.35) {
          ctx.transitionState('PATROL');
        }
        break;

      case 'PATROL':
        ctx.stepPatrol(0.75);
        if (ctx.hasLineOfSight) {
          ctx.transitionState('DETECT');
        }
        break;

      case 'DETECT':
        ctx.faceToward(ctx.playerPosition, dt);
        if (!ctx.knowsPlayer) {
          ctx.transitionState('PATROL');
        } else if (ctx.stateElapsed >= 0.22) {
          ctx.transitionState('CHASE');
        }
        break;

      case 'CHASE': {
        if (!ctx.knowsPlayer || !ctx.lastKnownPlayerPosition) {
          ctx.transitionState('PATROL');
          break;
        }

        const goal = ctx.hasLineOfSight ? ctx.playerPosition : ctx.lastKnownPlayerPosition;
        const dist = distanceXZ(ctx.lastKnownPlayerPosition, goal);

        if (ctx.hasLineOfSight) {
          ctx.faceToward(ctx.playerPosition, dt);
          if (dist > ctx.config.attack.attackRange * 0.88) {
            ctx.moveToward(ctx.playerPosition, 1.0);
          } else {
            ctx.strafeAround(ctx.playerPosition, 0.72);
            if (dist <= ctx.config.attack.attackRange) {
              ctx.transitionState('TELEGRAPH');
            }
          }
        } else {
          ctx.moveToward(ctx.lastKnownPlayerPosition, 0.9);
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
        ctx.fireProjectileAtPlayer();
        ctx.transitionState('RECOVERY');
        break;

      case 'RECOVERY':
        if (ctx.hasLineOfSight) {
          ctx.strafeAround(ctx.playerPosition, 0.45);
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

      case 'DEAD':
        break;
    }
  }
}
