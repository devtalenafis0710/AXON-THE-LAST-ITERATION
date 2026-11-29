import type {
  CombatTarget,
  DamageResult,
  RealityVulnerabilityPolicy,
  WeakPointConfig,
} from './CombatTypes';
import type { TrainingTargetDefinition } from './CombatConfig';
import { HealthComponent } from './HealthComponent';
import { ShieldComponent } from './ShieldComponent';

export interface TrainingTargetCallbacks {
  readonly onSetCollidersEnabled?: (enabled: boolean) => void;
  readonly onSetShieldVisual?: (active: boolean) => void;
  readonly onSetDestroyedVisual?: (destroyed: boolean) => void;
  readonly onDamageFlash?: (result: DamageResult) => void;
}

/**
 * Stationary, non-human mechanical training target implementing CombatTarget.
 * Bridges HealthComponent, ShieldComponent, Rapier collider handles, and visual callbacks.
 */
export class TrainingTarget implements CombatTarget {
  readonly id: string;
  readonly displayName: string;
  readonly category = 'TRAINING_TARGET' as const;
  readonly health: HealthComponent;
  readonly shield: ShieldComponent | null;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy;
  readonly weakPointConfig: WeakPointConfig | null;
  readonly requiredAnchorIds: readonly string[];

  private readonly callbacks: TrainingTargetCallbacks;

  constructor(definition: TrainingTargetDefinition, callbacks: TrainingTargetCallbacks = {}) {
    this.id = definition.id;
    this.displayName = definition.displayName;
    this.vulnerabilityPolicy = definition.vulnerabilityPolicy;
    this.weakPointConfig = definition.weakPoint?.config ?? null;
    this.requiredAnchorIds = definition.requiredAnchorIds ?? [];
    this.callbacks = callbacks;

    this.health = new HealthComponent({
      entityId: definition.id,
      maxHealth: definition.maxHealth,
    });

    this.shield = definition.shield
      ? new ShieldComponent({
          initialState: 'ACTIVE',
          requiredReality: definition.shield.requiredReality,
          ...(definition.shield.disabledByAnchorId
            ? { disabledByAnchorId: definition.shield.disabledByAnchorId }
            : {}),
        })
      : null;
  }

  onDamageResolved(result: DamageResult): void {
    this.callbacks.onDamageFlash?.(result);
  }

  onDestroyed(): void {
    this.callbacks.onSetCollidersEnabled?.(false);
    this.callbacks.onSetDestroyedVisual?.(true);
  }

  disableShield(): boolean {
    if (!this.shield) return false;
    const disabled = this.shield.disable();
    if (disabled) {
      this.callbacks.onSetShieldVisual?.(false);
    }
    return disabled;
  }

  reset(): void {
    this.health.reset();
    this.shield?.reset();
    this.callbacks.onSetCollidersEnabled?.(true);
    this.callbacks.onSetShieldVisual?.(this.shield?.isActive ?? false);
    this.callbacks.onSetDestroyedVisual?.(false);
  }
}
