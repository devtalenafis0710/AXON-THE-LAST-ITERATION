import { computeViewForward, type CameraRayInput } from '../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { WeaponController } from '../weapons/WeaponController';
import type {
  PhysicalTerminalDefinition,
  PhysicalTerminalTargetInfo,
} from './PhysicalSystemsTypes';

/**
 * Five physically grounded Rendered-Mode Control Terminals across every campaign
 * sector. Each complements Diagnostic-Mode Geometry Anchors and hidden structures
 * so BOTH Rendered and Diagnostic realities carry indispensable mechanical roles
 * without adding artificial timers or cooldowns to Reality Shift (`Q`).
 */
export const PHYSICAL_TERMINAL_DEFINITIONS: readonly PhysicalTerminalDefinition[] = [
  {
    id: 'term-prologue-egress',
    displayName: 'CONTAINMENT EGRESS TELEMETRY CONSOLE',
    regionId: 'awakening-sector',
    position: { x: -2.6, y: 0, z: 24.4 },
    facingYawRad: Math.PI,
    interactionRadius: 3.1,
    requiredReality: 'RENDERED',
    effectDescription: 'Physical egress telemetry restored (+12 P-01 reserve)',
    handgunAmmoBonus: 12,
    rifleAmmoBonus: 0,
  },
  {
    id: 'term-ch01-security-power',
    displayName: 'RESEARCH SECURITY POWER RELAY',
    regionId: 'research-sector',
    position: { x: -5.4, y: 0, z: 4.8 },
    facingYawRad: 0,
    interactionRadius: 3.1,
    requiredReality: 'RENDERED',
    effectDescription: 'Research security power bus stabilized (+24 P-01 reserve)',
    handgunAmmoBonus: 24,
    rifleAmmoBonus: 0,
  },
  {
    id: 'term-ch02-foundry-hydraulics',
    displayName: 'FOUNDRY GANTRY HYDRAULIC CONSOLE',
    regionId: 'structural-sector',
    position: { x: 11.4, y: 0, z: -61.8 },
    facingYawRad: -Math.PI * 0.5,
    interactionRadius: 3.2,
    requiredReality: 'RENDERED',
    effectDescription: 'Foundry hydraulic pressure balanced (+12 P-01 / +30 AK-47 reserve)',
    handgunAmmoBonus: 12,
    rifleAmmoBonus: 30,
  },
  {
    id: 'term-ch03-phase-stabilizer',
    displayName: 'DIMENSIONAL PHASE CONDENSER PANEL',
    regionId: 'dimensional-sector',
    position: { x: -6.4, y: 0, z: -100.8 },
    facingYawRad: 0,
    interactionRadius: 3.2,
    requiredReality: 'RENDERED',
    effectDescription: 'Physical phase condenser aligned via crouch baffle (+18 P-01 / +45 AK-47 reserve)',
    handgunAmmoBonus: 18,
    rifleAmmoBonus: 45,
    requiresCrouchAccess: true,
  },
  {
    id: 'term-ch04-core-breaker',
    displayName: 'CENTRAL CORE HIGH-VOLTAGE BREAKER',
    regionId: 'central-core-sector',
    position: { x: 11.2, y: 0, z: -140.4 },
    facingYawRad: -Math.PI * 0.5,
    interactionRadius: 3.2,
    requiredReality: 'RENDERED',
    effectDescription: 'Core thermal breaker engaged (+24 P-01 / +60 AK-47 reserve)',
    handgunAmmoBonus: 24,
    rifleAmmoBonus: 60,
  },
];

/**
 * Manages physical Rendered-Mode control panels across all five sectors, enforcing
 * Rendered-mode interaction, clear wrong-reality prompts, single-use activation
 * state, and tactile weapon supply bonuses.
 */
export class PhysicalSystemsManager {
  readonly definitions: readonly PhysicalTerminalDefinition[];
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly activatedIds = new Set<string>();
  private targeted: PhysicalTerminalTargetInfo | null = null;

  constructor(
    definitions: readonly PhysicalTerminalDefinition[] = PHYSICAL_TERMINAL_DEFINITIONS,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.definitions = definitions;
    this.eventBus = eventBus;
  }

  get currentTarget(): PhysicalTerminalTargetInfo | null {
    return this.targeted;
  }

  get activatedCount(): number {
    return this.activatedIds.size;
  }

  isActivated(terminalId: string): boolean {
    return this.activatedIds.has(terminalId);
  }

  getActivatedIds(): readonly string[] {
    return Array.from(this.activatedIds);
  }

  updateTarget(
    camera: CameraRayInput,
    currentReality: RealityMode,
    isBossActive: boolean,
  ): PhysicalTerminalTargetInfo | null {
    const forward = computeViewForward(camera.yaw, camera.pitch);
    let best: PhysicalTerminalTargetInfo | null = null;
    let bestScore = Infinity;

    for (const def of this.definitions) {
      const dx = def.position.x - camera.position.x;
      const dy = def.position.y + 1.15 - camera.position.y;
      const dz = def.position.z - camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > def.interactionRadius) continue;

      const inv = dist > 1e-5 ? 1 / dist : 1;
      const dot = (dx * forward.x + dy * forward.y + dz * forward.z) * inv;
      if (dot < 0.42 && dist > 1.75) continue;

      const score = dist - dot * 0.8;
      if (score >= bestScore) continue;
      bestScore = score;

      if (this.activatedIds.has(def.id)) {
        best = {
          terminalId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `${def.displayName} — SYSTEM ONLINE`,
          canUse: false,
          blockedReason: 'already_activated',
        };
      } else if (isBossActive) {
        best = {
          terminalId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `${def.displayName} — LOCKED DURING GUARDIAN ENGAGEMENT`,
          canUse: false,
          blockedReason: 'boss_active',
        };
      } else if (currentReality !== def.requiredReality) {
        best = {
          terminalId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `SWITCH TO RENDERED MODE [Q] TO OPERATE ${def.displayName}`,
          canUse: false,
          blockedReason: 'wrong_reality',
        };
      } else {
        best = {
          terminalId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `[E] OPERATE ${def.displayName}`,
          canUse: true,
        };
      }
    }

    this.targeted = best;
    return best;
  }

  /** Activate the currently targeted Rendered-Mode terminal (`[E]`) idempotently. */
  tryActivateTargeted(
    isPlaying: boolean,
    currentReality: RealityMode,
    isBossActive: boolean,
    weapons?: WeaponController,
  ): PhysicalTerminalDefinition | null {
    if (!isPlaying || isBossActive || !this.targeted || !this.targeted.canUse) {
      return null;
    }

    const def = this.definitions.find((d) => d.id === this.targeted?.terminalId);
    if (!def || currentReality !== def.requiredReality || this.activatedIds.has(def.id)) {
      return null;
    }

    this.activatedIds.add(def.id);

    if (weapons) {
      if (def.handgunAmmoBonus > 0) {
        weapons.ammo.addReserveAmmo('aether-p01', def.handgunAmmoBonus);
      }
      if (def.rifleAmmoBonus > 0 && weapons.inventory.hasWeapon('aether-ak47')) {
        weapons.ammo.addReserveAmmo('aether-ak47', def.rifleAmmoBonus);
      }
    }

    this.eventBus?.emit('terminal:activated', {
      terminalId: def.id,
      displayName: def.displayName,
      regionId: def.regionId,
      effectDescription: def.effectDescription,
    });
    return def;
  }

  resetAll(): void {
    this.activatedIds.clear();
    this.targeted = null;
  }
}
