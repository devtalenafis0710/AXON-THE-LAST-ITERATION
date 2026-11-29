import type { SoundDefinition } from './AudioTypes';

export interface AudioRegistryValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly totalSounds: number;
}

/**
 * Validated lookup table of all registered SoundDefinitions across player, reality,
 * environment, combat, enemies, guardians, AXON, campaign, narrative, and UI.
 */
export class AudioAssetRegistry {
  private readonly definitions = new Map<string, SoundDefinition>();

  public constructor(initialDefinitions: readonly SoundDefinition[] = []) {
    for (const def of initialDefinitions) {
      this.register(def);
    }
  }

  public register(definition: SoundDefinition): void {
    if (this.definitions.has(definition.id)) {
      throw new Error(`Duplicate SoundDefinition ID: ${definition.id}`);
    }
    this.definitions.set(definition.id, definition);
  }

  public get(soundId: string): SoundDefinition | undefined {
    return this.definitions.get(soundId);
  }

  public has(soundId: string): boolean {
    return this.definitions.has(soundId);
  }

  public getAll(): readonly SoundDefinition[] {
    return Array.from(this.definitions.values());
  }

  public size(): number {
    return this.definitions.size;
  }

  public validateAll(): AudioRegistryValidationResult {
    const errors: string[] = [];
    for (const def of this.definitions.values()) {
      if (!def.id.trim()) {
        errors.push('Empty SoundDefinition ID.');
      }
      if (def.durationSeconds <= 0 || !Number.isFinite(def.durationSeconds)) {
        errors.push(`Invalid durationSeconds on ${def.id}: ${def.durationSeconds}`);
      }
      if (def.baseGain < 0 || def.baseGain > 1.5 || !Number.isFinite(def.baseGain)) {
        errors.push(`Invalid baseGain on ${def.id}: ${def.baseGain}`);
      }
      if (def.maxInstances < 1) {
        errors.push(`Invalid maxInstances on ${def.id}: ${def.maxInstances}`);
      }
      if (def.minRepeatSeconds < 0) {
        errors.push(`Negative minRepeatSeconds on ${def.id}`);
      }
      if (def.spatial && def.maxDistance <= def.refDistance) {
        errors.push(`Spatial maxDistance <= refDistance on ${def.id}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      totalSounds: this.definitions.size,
    };
  }
}
