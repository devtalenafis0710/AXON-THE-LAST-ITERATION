import type { CombatColliderBinding, CombatTarget } from './CombatTypes';

/**
 * Central registry mapping stable target IDs and Rapier collider handles
 * to CombatTarget instances and optional weak-point regions.
 */
export class CombatTargetRegistry {
  private readonly targets = new Map<string, CombatTarget>();
  private readonly colliderBindings = new Map<number, CombatColliderBinding>();

  registerTarget(target: CombatTarget): void {
    if (this.targets.has(target.id)) {
      throw new Error(`Duplicate combat target registration: ${target.id}`);
    }
    this.targets.set(target.id, target);
  }

  bindCollider(colliderHandle: number, binding: CombatColliderBinding): void {
    this.colliderBindings.set(colliderHandle, binding);
  }

  unbindCollider(colliderHandle: number): void {
    this.colliderBindings.delete(colliderHandle);
  }

  unregisterTarget(targetId: string): void {
    this.targets.delete(targetId);
    for (const [handle, binding] of this.colliderBindings.entries()) {
      if (binding.targetId === targetId) {
        this.colliderBindings.delete(handle);
      }
    }
  }

  getById(targetId: string): CombatTarget | undefined {
    return this.targets.get(targetId);
  }

  getByColliderHandle(colliderHandle: number): CombatTarget | undefined {
    const binding = this.colliderBindings.get(colliderHandle);
    return binding ? this.targets.get(binding.targetId) : undefined;
  }

  getBindingByColliderHandle(colliderHandle: number): CombatColliderBinding | undefined {
    return this.colliderBindings.get(colliderHandle);
  }

  getAllTargets(): readonly CombatTarget[] {
    return Array.from(this.targets.values());
  }

  resetAll(): void {
    for (const target of this.targets.values()) {
      target.reset();
    }
  }

  clear(): void {
    this.targets.clear();
    this.colliderBindings.clear();
  }
}
