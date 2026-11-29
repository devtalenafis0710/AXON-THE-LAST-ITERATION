import * as THREE from 'three';
import type { CombatSystem } from '../../combat/CombatSystem';
import type {
  CombatTarget,
  DamageResult,
  RealityVulnerabilityPolicy,
  WeakPointConfig,
} from '../../combat/CombatTypes';
import { HealthComponent } from '../../combat/HealthComponent';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossPhysicsDriver } from '../BossEntity';
import type { BossId } from '../BossTypes';
import { PARADOX_ABILITY_BALANCING } from './ParadoxConfig';

export type EchoRemovalReason = 'EXPIRED' | 'PHASE_ENDED' | 'DEFEATED' | 'RESET';

export interface ParadoxEchoState {
  readonly echoId: string;
  readonly parentBossId: BossId;
  readonly reality: RealityMode;
  readonly position: Vec3Tuple;
  readonly yaw: number;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly active: boolean;
}

class EchoTarget implements CombatTarget {
  readonly id: string;
  readonly displayName = 'DIMENSIONAL ECHO';
  readonly category = 'TRAINING_TARGET' as const;
  readonly health: HealthComponent;
  readonly shield = null;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy = 'BOTH_REALITIES';
  readonly weakPointConfig: WeakPointConfig | null = null;
  readonly requiredAnchorIds: readonly string[] = [];

  private readonly onHitFlash: () => void;

  constructor(id: string, onHitFlash: () => void) {
    this.id = id;
    this.onHitFlash = onHitFlash;
    this.health = new HealthComponent({ entityId: id, maxHealth: 100 });
  }

  onDamageResolved(result: DamageResult): void {
    if (result.appliedDamage > 0) {
      this.health.reset();
      this.onHitFlash();
    }
  }

  reset(): void {
    this.health.reset();
  }
}

interface PooledEchoSlot {
  readonly id: string;
  readonly group: THREE.Group;
  readonly shellMesh: THREE.Mesh;
  readonly shellMat: THREE.MeshBasicMaterial;
  readonly ringMesh: THREE.LineSegments;
  readonly ringMat: THREE.LineBasicMaterial;
  readonly target: EchoTarget;
  readonly colliderHandle: number;
  active: boolean;
  reality: RealityMode;
  pos: Vec3Tuple;
  yaw: number;
  createdAt: number;
  expiresAt: number;
  flashRemaining: number;
}

/**
 * Bounded 2-slot dimensional echo pool for PARADOX.
 * Echoes are non-solid visual/combat decoys without boss cores or shared HP:
 * Diagnostic Mode strips their opaque violet mirage so NK-07 clearly spots the
 * true violet core signature on PARADOX.
 */
export class ParadoxEchoManager {
  readonly group = new THREE.Group();

  private readonly parentBossId: BossId;
  private readonly physics: BossPhysicsDriver;
  private readonly combatSystem: CombatSystem;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly slots: PooledEchoSlot[] = [];

  private readonly shellGeo: THREE.OctahedronGeometry;
  private readonly ringGeo: THREE.EdgesGeometry;
  private simTimeSeconds = 0;
  private disposed = false;

  constructor(options: {
    readonly parentBossId?: BossId;
    readonly maxEchoes?: number;
    readonly physics: BossPhysicsDriver;
    readonly combatSystem: CombatSystem;
    readonly eventBus?: TypedEventBus<EngineEventMap>;
  }) {
    this.parentBossId = options.parentBossId ?? 'paradox';
    this.physics = options.physics;
    this.combatSystem = options.combatSystem;
    this.eventBus = options.eventBus;
    this.group.name = 'aetherion-paradox-echoes';

    this.shellGeo = new THREE.OctahedronGeometry(0.95, 0);
    this.ringGeo = new THREE.EdgesGeometry(new THREE.TorusGeometry(1.28, 0.05, 6, 16));

    const maxEchoes = Math.max(1, options.maxEchoes ?? PARADOX_ABILITY_BALANCING.maxEchoes);
    for (let i = 0; i < maxEchoes; i++) {
      const id = `echo-${this.parentBossId}-${i + 1}`;
      const slotGroup = new THREE.Group();
      slotGroup.name = id;
      slotGroup.visible = false;

      const shellMat = new THREE.MeshBasicMaterial({
        color: 0xa458ff,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      });
      const ringMat = new THREE.LineBasicMaterial({
        color: 0x58e2ff,
        transparent: true,
        opacity: 0.55,
      });
      const shellMesh = new THREE.Mesh(this.shellGeo, shellMat);
      const ringMesh = new THREE.LineSegments(this.ringGeo, ringMat);
      slotGroup.add(shellMesh, ringMesh);
      this.group.add(slotGroup);

      const colliderHandle = this.physics.addEnemyCollider({ x: 0, y: -20, z: 0 }, { x: 1.6, y: 2.2, z: 1.6 });
      this.physics.setColliderEnabledByHandle(colliderHandle, false);

      let slotRef: PooledEchoSlot | null = null;
      const target = new EchoTarget(id, () => {
        if (slotRef) slotRef.flashRemaining = 0.22;
      });
      this.combatSystem.registerTarget(target, false);
      this.combatSystem.bindCollider(colliderHandle, id, false);

      slotRef = {
        id,
        group: slotGroup,
        shellMesh,
        shellMat,
        ringMesh,
        ringMat,
        target,
        colliderHandle,
        active: false,
        reality: 'RENDERED',
        pos: { x: 0, y: -20, z: 0 },
        yaw: 0,
        createdAt: 0,
        expiresAt: 0,
        flashRemaining: 0,
      };
      this.slots.push(slotRef);
    }
  }

  get activeCount(): number {
    let count = 0;
    for (const s of this.slots) {
      if (s.active) count += 1;
    }
    return count;
  }

  getActiveEchoes(): readonly ParadoxEchoState[] {
    return this.slots
      .filter((s) => s.active)
      .map((s) => ({
        echoId: s.id,
        parentBossId: this.parentBossId,
        reality: s.reality,
        position: { ...s.pos },
        yaw: s.yaw,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        active: s.active,
      }));
  }

  spawnEcho(options: {
    readonly position: Vec3Tuple;
    readonly yaw: number;
    readonly reality: RealityMode;
    readonly lifetimeSeconds?: number;
  }): ParadoxEchoState | null {
    if (this.disposed) return null;

    // Enforce hard pool limit cleanly by acquiring free slot or failing safely if full
    const slot = this.slots.find((s) => !s.active);
    if (!slot) return null;

    const lifetime = Math.max(0.5, options.lifetimeSeconds ?? PARADOX_ABILITY_BALANCING.echoLifetimeSeconds);
    slot.active = true;
    slot.reality = options.reality;
    slot.pos = { ...options.position };
    slot.yaw = options.yaw;
    slot.createdAt = this.simTimeSeconds;
    slot.expiresAt = this.simTimeSeconds + lifetime;
    slot.flashRemaining = 0;
    slot.target.reset();

    slot.group.position.set(slot.pos.x, slot.pos.y, slot.pos.z);
    slot.group.rotation.y = slot.yaw;
    slot.group.visible = true;

    this.physics.setColliderTransformByHandle(slot.colliderHandle, slot.pos, slot.yaw);
    this.physics.setColliderEnabledByHandle(slot.colliderHandle, true);

    this.eventBus?.emit('boss:echoCreated', {
      echoId: slot.id,
      parentBossId: this.parentBossId,
      reality: slot.reality,
      position: { ...slot.pos },
    });
    this.eventBus?.emit('audio:cue', { cue: 'paradox:echo_created' });

    return {
      echoId: slot.id,
      parentBossId: this.parentBossId,
      reality: slot.reality,
      position: { ...slot.pos },
      yaw: slot.yaw,
      createdAt: slot.createdAt,
      expiresAt: slot.expiresAt,
      active: true,
    };
  }

  updateFixed(deltaSeconds: number, playerReality: RealityMode, isPlaying: boolean): void {
    if (this.disposed || !isPlaying || deltaSeconds <= 0) return;

    this.simTimeSeconds += deltaSeconds;
    for (const slot of this.slots) {
      if (!slot.active) continue;

      if (this.simTimeSeconds >= slot.expiresAt) {
        this.deactivateSlot(slot, 'EXPIRED');
        continue;
      }

      if (slot.flashRemaining > 0) {
        slot.flashRemaining = Math.max(0, slot.flashRemaining - deltaSeconds);
      }

      slot.shellMesh.rotation.y += deltaSeconds * 1.4;
      slot.ringMesh.rotation.x += deltaSeconds * 1.1;

      if (playerReality === 'DIAGNOSTIC') {
        // True PARADOX carries the solid violet Continuity Core; echoes expose hollow dim cyan lattice
        slot.shellMat.color.setHex(slot.flashRemaining > 0 ? 0xffffff : 0x2c6b8e);
        slot.shellMat.opacity = 0.36;
        slot.ringMat.opacity = 0.28;
      } else {
        slot.shellMat.color.setHex(
          slot.flashRemaining > 0
            ? 0xffffff
            : slot.reality === 'DIAGNOSTIC'
              ? 0x45e6ff
              : 0xb455ff,
        );
        slot.shellMat.opacity = 0.72;
        slot.ringMat.opacity = 0.62;
      }
    }
  }

  clearAll(reason: EchoRemovalReason = 'RESET'): void {
    for (const slot of this.slots) {
      if (slot.active) {
        this.deactivateSlot(slot, reason);
      }
    }
    if (reason === 'RESET') {
      this.simTimeSeconds = 0;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearAll('RESET');
    for (const slot of this.slots) {
      this.combatSystem.registry.unregisterTarget(slot.id);
      this.physics.removeColliderByHandle(slot.colliderHandle);
      slot.shellMat.dispose();
      slot.ringMat.dispose();
    }
    this.slots.length = 0;
    this.group.clear();
    this.shellGeo.dispose();
    this.ringGeo.dispose();
  }

  private deactivateSlot(slot: PooledEchoSlot, reason: EchoRemovalReason): void {
    slot.active = false;
    slot.group.visible = false;
    this.physics.setColliderEnabledByHandle(slot.colliderHandle, false);
    this.eventBus?.emit('boss:echoRemoved', {
      echoId: slot.id,
      parentBossId: this.parentBossId,
      reason,
    });
  }
}
