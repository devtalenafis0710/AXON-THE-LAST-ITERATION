import type { RealityMode } from '../reality/RealityTypes';
import type { ShieldState } from './CombatTypes';

export interface ShieldComponentConfig {
  readonly initialState?: ShieldState;
  readonly requiredReality?: RealityMode | 'BOTH';
  readonly disabledByAnchorId?: string;
}

/**
 * Reusable protection component supporting reality-bound shields and
 * anchor-controlled deactivation that persists across reality transitions.
 */
export class ShieldComponent {
  readonly requiredReality: RealityMode | 'BOTH';

  private readonly initialState: ShieldState;
  private currentState: ShieldState;
  private anchorId: string | undefined;

  constructor(config: ShieldComponentConfig = {}) {
    this.initialState = config.initialState ?? 'ACTIVE';
    this.currentState = this.initialState;
    this.requiredReality = config.requiredReality ?? 'BOTH';
    this.anchorId = config.disabledByAnchorId;
  }

  get disabledByAnchorId(): string | undefined {
    return this.anchorId;
  }

  setDisabledByAnchorId(anchorId: string | undefined): void {
    this.anchorId = anchorId;
  }

  get state(): ShieldState {
    return this.currentState;
  }

  get isActive(): boolean {
    return this.currentState === 'ACTIVE';
  }

  /** Check whether this shield currently absorbs incoming attacks in `currentReality`. */
  blocksAttack(currentReality: RealityMode): boolean {
    if (this.currentState !== 'ACTIVE') return false;
    if (this.requiredReality === 'BOTH') return true;
    return this.requiredReality === currentReality;
  }

  disable(): boolean {
    if (this.currentState !== 'ACTIVE') return false;
    this.currentState = 'DISABLED';
    return true;
  }

  destroy(): boolean {
    if (this.currentState === 'DESTROYED') return false;
    this.currentState = 'DESTROYED';
    return true;
  }

  enable(): void {
    this.currentState = 'ACTIVE';
  }

  reset(): void {
    this.currentState = this.initialState;
  }
}
