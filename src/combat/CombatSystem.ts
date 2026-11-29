import { computeViewForward, type CameraRayInput } from '../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { DEFAULT_PLAYER_COMBAT_CONFIG, type PlayerCombatConfig } from './CombatConfig';
import { CombatTargetRegistry } from './CombatTargetRegistry';
import { DamageSystem, type AnchorActivationChecker } from './DamageSystem';
import type { CombatTarget, DamageCategory, DamageResult } from './CombatTypes';
import { EnergyPulseAbility } from './EnergyPulseAbility';
import { HealthComponent } from './HealthComponent';
import { TrainingTarget } from './TrainingTarget';

interface ShieldAnchorTarget extends CombatTarget {
  disableShieldFromAnchor(anchorId: string): boolean;
}

function hasShieldAnchorHandler(target: CombatTarget): target is ShieldAnchorTarget {
  return typeof (target as Partial<ShieldAnchorTarget>).disableShieldFromAnchor === 'function';
}

export interface CombatPhysicsDriver {
  castRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
  castCombatRay?(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
}

export interface EnergyPulseFireStatus {
  readonly fired: boolean;
  readonly impactPoint?: Vec3Tuple;
  readonly damageResult?: DamageResult;
}

/**
 * Centralized Combat System coordinating Energy Pulse firing, Rapier camera hit detection,
 * DamageSystem resolution, player HealthComponent (with Phase Dash immunity),
 * anchor-linked shields, and Combat Calibration Sector 01 progression.
 */
export class CombatSystem {
  readonly registry = new CombatTargetRegistry();
  readonly damageSystem: DamageSystem;
  readonly energyPulse: EnergyPulseAbility;
  readonly playerHealth: HealthComponent;

  private readonly physics: CombatPhysicsDriver;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly unsubscribers: Array<() => void> = [];

  private readonly calibrationTargetIds = new Set<string>();
  private readonly destroyedCalibrationIds = new Set<string>();
  private calibrationCompleted = false;

  constructor(
    physics: CombatPhysicsDriver,
    options: {
      readonly eventBus?: TypedEventBus<EngineEventMap>;
      readonly energyPulse?: EnergyPulseAbility;
      readonly playerConfig?: Partial<PlayerCombatConfig>;
      readonly isAnchorActivated?: AnchorActivationChecker;
    } = {},
  ) {
    this.physics = physics;
    this.eventBus = options.eventBus;
    this.energyPulse = options.energyPulse ?? new EnergyPulseAbility();

    const maxPlayerHp = options.playerConfig?.maxHealth ?? DEFAULT_PLAYER_COMBAT_CONFIG.maxHealth;
    this.playerHealth = new HealthComponent({
      entityId: 'nk-07',
      maxHealth: maxPlayerHp,
      onChanged: (payload) => {
        this.eventBus?.emit('health:changed', payload);
      },
    });

    this.damageSystem = new DamageSystem(
      this.registry,
      this.eventBus,
      options.isAnchorActivated,
    );

    this.bindEvents();
  }

  get isCalibrationCompleted(): boolean {
    return this.calibrationCompleted;
  }

  get calibrationProgress(): { readonly destroyed: number; readonly total: number } {
    return {
      destroyed: this.destroyedCalibrationIds.size,
      total: this.calibrationTargetIds.size,
    };
  }

  /** Register a CombatTarget (optionally tracked as part of Combat Calibration Sector 01). */
  registerTarget(target: CombatTarget, isCalibrationObjective = false): void {
    this.registry.registerTarget(target);
    if (isCalibrationObjective) {
      this.calibrationTargetIds.add(target.id);
    }
  }

  bindCollider(colliderHandle: number, targetId: string, isWeakPoint = false): void {
    this.registry.bindCollider(colliderHandle, { targetId, isWeakPoint });
  }

  /** Attempt to discharge an Energy Pulse along the camera centerline. */
  fireEnergyPulse(
    camera: CameraRayInput,
    currentReality: RealityMode,
    gate: { readonly isPlaying: boolean; readonly isPointerLocked: boolean },
  ): EnergyPulseFireStatus {
    const fired = this.energyPulse.tryFire({
      isPlaying: gate.isPlaying,
      isPointerLocked: gate.isPointerLocked,
      isPlayerAlive: !this.playerHealth.isDefeated,
    });

    if (!fired) {
      return { fired: false };
    }

    const direction = computeViewForward(camera.yaw, camera.pitch);
    const maxRange = this.energyPulse.config.maxRange;
    const hit = this.physics.castCombatRay
      ? this.physics.castCombatRay(camera.position, direction, maxRange, currentReality)
      : this.physics.castRay(camera.position, direction, maxRange, currentReality);

    const impactPoint: Vec3Tuple = hit
      ? hit.hitPoint
      : {
          x: camera.position.x + direction.x * maxRange,
          y: camera.position.y + direction.y * maxRange,
          z: camera.position.z + direction.z * maxRange,
        };

    const binding = hit ? this.registry.getBindingByColliderHandle(hit.colliderHandle) : undefined;
    const hitTarget = binding ? this.registry.getById(binding.targetId) : undefined;

    this.eventBus?.emit('combat:pulseFired', {
      origin: { ...camera.position },
      direction,
      impactPoint,
      hitTargetId: hitTarget?.id ?? null,
      reality: currentReality,
    });
    this.eventBus?.emit('audio:cue', { cue: 'combat:pulse_fire' });

    if (!hitTarget || !binding) {
      this.eventBus?.emit('combat:miss', {
        impactPoint,
        hitGeometry: hit !== null,
      });
      if (hit !== null) {
        this.eventBus?.emit('audio:cue', { cue: 'combat:impact' });
      }
      return { fired: true, impactPoint };
    }

    const damageResult = this.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: hitTarget.id,
      baseDamage: this.energyPulse.config.baseDamage,
      category: 'ENERGY_PULSE',
      currentReality,
      impactPoint,
      isWeakPoint: binding.isWeakPoint,
      weakPointMultiplier: this.energyPulse.config.weakPointMultiplier,
    });

    this.eventBus?.emit('combat:hit', damageResult);
    return { fired: true, impactPoint, damageResult };
  }

  /**
   * Apply damage to NK-07, respecting Phase Dash temporary immunity and single-fire defeat.
   */
  damagePlayer(
    amount: number,
    sourceId = 'hazard',
    _category: DamageCategory = 'ENVIRONMENTAL',
  ): { applied: number; defeated: boolean; blockedByImmunity: boolean } {
    if (!Number.isFinite(amount) || amount <= 0 || this.playerHealth.isDefeated) {
      return {
        applied: 0,
        defeated: this.playerHealth.isDefeated,
        blockedByImmunity: false,
      };
    }

    if (this.playerHealth.isImmune) {
      this.eventBus?.emit('combat:playerDamaged', {
        sourceId,
        amount: 0,
        remainingHealth: this.playerHealth.currentHealth,
        maxHealth: this.playerHealth.maxHealth,
        blockedByImmunity: true,
      });
      return { applied: 0, defeated: false, blockedByImmunity: true };
    }

    const applied = this.playerHealth.applyDamage(amount);
    const defeated = this.playerHealth.isDefeated;

    if (applied > 0) {
      this.eventBus?.emit('combat:playerDamaged', {
        sourceId,
        amount: applied,
        remainingHealth: this.playerHealth.currentHealth,
        maxHealth: this.playerHealth.maxHealth,
        blockedByImmunity: false,
      });
      this.eventBus?.emit('audio:cue', { cue: 'combat:player_damaged' });
    }

    if (defeated) {
      this.eventBus?.emit('combat:playerDefeated', { sourceId });
      this.eventBus?.emit('audio:cue', { cue: 'combat:player_defeated' });
    }

    return { applied, defeated, blockedByImmunity: false };
  }

  /** Reset player health, pulse cooldown, all targets, and calibration tracking. */
  reset(): void {
    this.playerHealth.reset();
    this.energyPulse.reset();
    this.registry.resetAll();
    this.destroyedCalibrationIds.clear();
    this.calibrationCompleted = false;

    this.eventBus?.emit('combat:calibrationProgress', {
      destroyed: 0,
      total: this.calibrationTargetIds.size,
      completed: false,
    });
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.registry.clear();
    this.calibrationTargetIds.clear();
    this.destroyedCalibrationIds.clear();
  }

  private bindEvents(): void {
    if (!this.eventBus) return;

    this.unsubscribers.push(
      this.eventBus.on('dash:started', () => {
        this.playerHealth.setImmune(true);
      }),
      this.eventBus.on('dash:ended', () => {
        this.playerHealth.setImmune(false);
      }),
      this.eventBus.on('anchor:actionCompleted', ({ anchorId, actionType, targetIds }) => {
        if (actionType !== 'DISABLE_SHIELD') return;
        for (const targetId of targetIds) {
          const target = this.registry.getById(targetId);
          if (!target) continue;
          const requiredAnchor = target.shield?.disabledByAnchorId;
          if (requiredAnchor && requiredAnchor !== anchorId) continue;

          if (target instanceof TrainingTarget && target.disableShield()) {
            this.eventBus?.emit('combat:shieldDisabled', { targetId, anchorId });
            this.eventBus?.emit('audio:cue', { cue: 'combat:shield_disabled' });
          } else if (hasShieldAnchorHandler(target) && target.disableShieldFromAnchor(anchorId)) {
            this.eventBus?.emit('combat:shieldDisabled', { targetId, anchorId });
            this.eventBus?.emit('audio:cue', { cue: 'combat:shield_disabled' });
          } else if (target.shield && target.shield.disable()) {
            this.eventBus?.emit('combat:shieldDisabled', { targetId, anchorId });
            this.eventBus?.emit('audio:cue', { cue: 'combat:shield_disabled' });
          }
        }
      }),
      this.eventBus.on('combat:targetDestroyed', ({ targetId }) => {
        if (!this.calibrationTargetIds.has(targetId) || this.calibrationCompleted) return;
        this.destroyedCalibrationIds.add(targetId);

        const total = this.calibrationTargetIds.size;
        const destroyed = this.destroyedCalibrationIds.size;
        const completed = total > 0 && destroyed >= total;

        this.eventBus?.emit('combat:calibrationProgress', {
          destroyed,
          total,
          completed,
        });

        if (completed) {
          this.calibrationCompleted = true;
          this.eventBus?.emit('combat:calibrationCompleted', { totalTargets: total });
          this.eventBus?.emit('audio:cue', { cue: 'combat:calibration_completed' });
        }
      }),
    );
  }
}
