import type { AbilitySnapshot, ManagedAbility } from './AbilityTypes';

/**
 * Lightweight, reusable coordinator for player abilities (`READY`, `ACTIVE`, `COOLDOWN`).
 * Exposes uniform update, reset, and snapshot inspection without unnecessary abstraction.
 */
export class AbilityController {
  private readonly abilities = new Map<string, ManagedAbility>();

  register<T extends ManagedAbility>(ability: T): T {
    if (this.abilities.has(ability.id)) {
      throw new Error(`Duplicate ability registration: ${ability.id}`);
    }
    this.abilities.set(ability.id, ability);
    return ability;
  }

  get<T extends ManagedAbility = ManagedAbility>(id: string): T | undefined {
    return this.abilities.get(id) as T | undefined;
  }

  getSnapshot(id: string): AbilitySnapshot | undefined {
    return this.abilities.get(id)?.getSnapshot();
  }

  getAllSnapshots(): readonly AbilitySnapshot[] {
    return Array.from(this.abilities.values(), (ability) => ability.getSnapshot());
  }

  updateAll(deltaSeconds: number): void {
    if (deltaSeconds <= 0) return;
    for (const ability of this.abilities.values()) {
      ability.update(deltaSeconds);
    }
  }

  resetAll(): void {
    for (const ability of this.abilities.values()) {
      ability.reset();
    }
  }
}
