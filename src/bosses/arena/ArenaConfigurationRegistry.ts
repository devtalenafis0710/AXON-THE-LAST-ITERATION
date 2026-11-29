import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { ArenaConfigurationDefinition, ArenaStructureDefinition } from './ArenaStructureTypes';

/**
 * Configuration registry for modular transformable arena architectures.
 * Stores structure manifests, named layout configurations, and validates safe zones.
 */
export class ArenaConfigurationRegistry {
  private readonly structures = new Map<string, ArenaStructureDefinition>();
  private readonly configurations = new Map<string, ArenaConfigurationDefinition>();

  registerStructure(def: ArenaStructureDefinition): void {
    if (this.structures.has(def.id)) {
      throw new Error(`Duplicate ArenaStructure registration: ${def.id}`);
    }
    this.structures.set(def.id, def);
  }

  registerStructures(defs: readonly ArenaStructureDefinition[]): void {
    for (const d of defs) this.registerStructure(d);
  }

  registerConfiguration(config: ArenaConfigurationDefinition): void {
    if (this.configurations.has(config.id)) {
      throw new Error(`Duplicate ArenaConfiguration registration: ${config.id}`);
    }
    this.configurations.set(config.id, config);
  }

  registerConfigurations(configs: readonly ArenaConfigurationDefinition[]): void {
    for (const c of configs) this.registerConfiguration(c);
  }

  getStructure(id: string): ArenaStructureDefinition | undefined {
    return this.structures.get(id);
  }

  getAllStructures(): readonly ArenaStructureDefinition[] {
    return Array.from(this.structures.values());
  }

  getConfiguration(id: string): ArenaConfigurationDefinition | undefined {
    return this.configurations.get(id);
  }

  isPointInSafeRegion(configId: string, point: Vec3Tuple): boolean {
    const config = this.configurations.get(configId);
    if (!config) return false;
    for (const region of config.safeRegions) {
      if (
        Math.abs(point.x - region.center.x) <= region.halfExtents.x &&
        Math.abs(point.y - region.center.y) <= region.halfExtents.y &&
        Math.abs(point.z - region.center.z) <= region.halfExtents.z
      ) {
        return true;
      }
    }
    return false;
  }

  clear(): void {
    this.structures.clear();
    this.configurations.clear();
  }
}
