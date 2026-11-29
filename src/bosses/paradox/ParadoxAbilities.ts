import * as THREE from 'three';
import type { CombatSystem } from '../../combat/CombatSystem';
import type { EnemyProjectileManager } from '../../enemies/EnemyProjectileManager';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { FloorWaveAbilityDriver } from '../BossEntity';
import { PARADOX_ABILITY_BALANCING } from './ParadoxConfig';
import type { ParadoxEchoState } from './ParadoxEchoManager';

/**
 * Bounded floor Continuity Rift hazard for PARADOX.
 * Displays an explicit polygonal warning telegraph before launching a reality-associated
 * expanding distortion ring that respects Phase Dash immunity and resets cleanly.
 */
export class ParadoxContinuityRiftController implements FloorWaveAbilityDriver {
  readonly group = new THREE.Group();

  private readonly waveGeo: THREE.RingGeometry;
  private readonly waveMat: THREE.MeshBasicMaterial;
  private readonly waveMesh: THREE.Mesh;

  private readonly warningGeo: THREE.RingGeometry;
  private readonly warningMat: THREE.MeshBasicMaterial;
  private readonly warningMesh: THREE.Mesh;

  private active = false;
  private warning = false;
  private currentRadius = PARADOX_ABILITY_BALANCING.riftStartRadius;
  private origin: Vec3Tuple = { x: 0, y: 0.08, z: -117.0 };
  private ownerId = 'paradox';
  private requiredReality: RealityMode | 'BOTH' = 'BOTH';
  private hasHitPlayerThisWave = false;
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-paradox-continuity-rift';

    // Hexagonal continuity ring visual signature
    this.waveGeo = new THREE.RingGeometry(0.76, 1.0, 6);
    this.waveGeo.rotateX(-Math.PI * 0.5);
    this.waveMat = new THREE.MeshBasicMaterial({
      color: 0xb455ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.waveMesh = new THREE.Mesh(this.waveGeo, this.waveMat);
    this.waveMesh.visible = false;
    this.group.add(this.waveMesh);

    this.warningGeo = new THREE.RingGeometry(0.84, 1.0, 6);
    this.warningGeo.rotateX(-Math.PI * 0.5);
    this.warningMat = new THREE.MeshBasicMaterial({
      color: 0x5be8ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.warningMesh = new THREE.Mesh(this.warningGeo, this.warningMat);
    this.warningMesh.visible = false;
    this.group.add(this.warningMesh);
  }

  get isWaveActive(): boolean {
    return this.active;
  }

  get isWarningActive(): boolean {
    return this.warning;
  }

  setAssociatedReality(reality: RealityMode | 'BOTH'): void {
    this.requiredReality = reality;
    const hex =
      reality === 'DIAGNOSTIC' ? 0x45e6ff : reality === 'RENDERED' ? 0xb455ff : 0xe09eff;
    this.waveMat.color.setHex(hex);
  }

  beginWarning(centerXZ: Vec3Tuple): void {
    if (this.disposed) return;
    this.warning = true;
    this.origin = { x: centerXZ.x, y: 0.08, z: centerXZ.z };
    this.warningMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.warningMesh.scale.setScalar(PARADOX_ABILITY_BALANCING.riftStartRadius * 1.45);
    this.warningMesh.visible = true;
  }

  launch(ownerId: string, centerXZ: Vec3Tuple): void {
    if (this.disposed) return;
    this.warning = false;
    this.warningMesh.visible = false;

    this.ownerId = ownerId;
    this.origin = { x: centerXZ.x, y: 0.08, z: centerXZ.z };
    this.active = true;
    this.hasHitPlayerThisWave = false;
    this.currentRadius = PARADOX_ABILITY_BALANCING.riftStartRadius;

    this.waveMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.waveMesh.scale.setScalar(this.currentRadius);
    this.waveMat.opacity = 0.85;
    this.waveMesh.visible = true;
  }

  update(
    deltaSeconds: number,
    playerBodyPos: Vec3Tuple,
    combatSystem: CombatSystem,
    playerReality: RealityMode = 'RENDERED',
  ): void {
    if (this.disposed || deltaSeconds <= 0) return;

    if (this.warning) {
      this.warningMesh.rotation.y += deltaSeconds * 2.2;
    }

    if (!this.active) return;

    this.currentRadius += PARADOX_ABILITY_BALANCING.riftExpandSpeed * deltaSeconds;
    const progress = this.currentRadius / PARADOX_ABILITY_BALANCING.riftMaxRadius;
    const realityMatches =
      this.requiredReality === 'BOTH' || this.requiredReality === playerReality;

    this.waveMesh.scale.setScalar(this.currentRadius);
    this.waveMesh.rotation.y -= deltaSeconds * 0.7;
    this.waveMat.opacity =
      (realityMatches ? 0.9 : 0.25) * Math.max(0.15, 1 - progress * 0.7);

    if (!this.hasHitPlayerThisWave && realityMatches) {
      const distXZ = Math.hypot(
        playerBodyPos.x - this.origin.x,
        playerBodyPos.z - this.origin.z,
      );
      if (Math.abs(distXZ - this.currentRadius) <= 0.7 && playerBodyPos.y <= 1.8) {
        const res = combatSystem.damagePlayer(
          PARADOX_ABILITY_BALANCING.riftDamage,
          this.ownerId,
          'BOSS_HAZARD',
        );
        if (res.applied > 0 || res.blockedByImmunity) {
          this.hasHitPlayerThisWave = true;
        }
      }
    }

    if (this.currentRadius >= PARADOX_ABILITY_BALANCING.riftMaxRadius) {
      this.cancel();
    }
  }

  cancel(): void {
    this.active = false;
    this.warning = false;
    this.hasHitPlayerThisWave = false;
    this.waveMesh.visible = false;
    this.warningMesh.visible = false;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancel();
    this.group.clear();
    this.waveGeo.dispose();
    this.waveMat.dispose();
    this.warningGeo.dispose();
    this.warningMat.dispose();
  }
}

/** Fire reality-tagged Dimensional Pulse bolts aligned with PARADOX's dimensional state. */
export function fireParadoxDimensionalPulse(
  ownerId: string,
  origin: Vec3Tuple,
  target: Vec3Tuple,
  phaseIndex: number,
  associatedReality: RealityMode | 'BOTH',
  projectiles: EnemyProjectileManager,
): number {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const baseYaw = Math.atan2(dx, dz);
  const xzDist = Math.max(0.5, Math.hypot(dx, dz));

  const offsets =
    phaseIndex >= 3
      ? [-0.3, -0.15, 0, 0.15, 0.3]
      : phaseIndex === 2
        ? [-0.2, 0, 0.2]
        : [-0.14, 0.14];

  const colorHex =
    associatedReality === 'DIAGNOSTIC'
      ? 0x45e6ff
      : associatedReality === 'RENDERED'
        ? 0xb455ff
        : 0xe6a8ff;

  let spawned = 0;
  for (const off of offsets) {
    const yaw = baseYaw + off;
    const ok = projectiles.spawn({
      ownerId,
      origin,
      target: {
        x: origin.x + Math.sin(yaw) * xzDist,
        y: origin.y + dy,
        z: origin.z + Math.cos(yaw) * xzDist,
      },
      speed: PARADOX_ABILITY_BALANCING.dimensionalPulseSpeed,
      damage: PARADOX_ABILITY_BALANCING.dimensionalPulseDamage,
      lifetime: PARADOX_ABILITY_BALANCING.dimensionalPulseLifetime,
      radius: PARADOX_ABILITY_BALANCING.dimensionalPulseRadius,
      colorHex,
      requiredReality: associatedReality,
    });
    if (ok) spawned += 1;
  }
  return spawned;
}

/** Fire visually distinct echo energy pulses from active dimensional echoes. */
export function fireParadoxEchoPulse(
  echoes: readonly ParadoxEchoState[],
  target: Vec3Tuple,
  projectiles: EnemyProjectileManager,
): number {
  let spawned = 0;
  for (const echo of echoes) {
    if (!echo.active) continue;
    const ok = projectiles.spawn({
      ownerId: echo.echoId,
      origin: echo.position,
      target,
      speed: PARADOX_ABILITY_BALANCING.echoPulseSpeed,
      damage: PARADOX_ABILITY_BALANCING.echoPulseDamage,
      lifetime: PARADOX_ABILITY_BALANCING.echoPulseLifetime,
      radius: PARADOX_ABILITY_BALANCING.echoPulseRadius,
      colorHex: echo.reality === 'DIAGNOSTIC' ? 0x2c9ec9 : 0x7c4dff,
      requiredReality: echo.reality,
    });
    if (ok) spawned += 1;
  }
  return spawned;
}

/** Phase 3 Reality Convergence volley interleaving Rendered & Diagnostic vectors. */
export function fireParadoxConvergenceVolley(
  ownerId: string,
  origin: Vec3Tuple,
  target: Vec3Tuple,
  projectiles: EnemyProjectileManager,
): number {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const baseYaw = Math.atan2(dx, dz);
  const xzDist = Math.max(0.5, Math.hypot(dx, dz));
  const specs: Array<{ off: number; reality: RealityMode }> = [
    { off: -0.34, reality: 'RENDERED' },
    { off: -0.17, reality: 'DIAGNOSTIC' },
    { off: 0, reality: 'RENDERED' },
    { off: 0.17, reality: 'DIAGNOSTIC' },
    { off: 0.34, reality: 'RENDERED' },
  ];

  let spawned = 0;
  for (const spec of specs) {
    const yaw = baseYaw + spec.off;
    const ok = projectiles.spawn({
      ownerId,
      origin,
      target: {
        x: origin.x + Math.sin(yaw) * xzDist,
        y: origin.y + dy,
        z: origin.z + Math.cos(yaw) * xzDist,
      },
      speed: PARADOX_ABILITY_BALANCING.convergenceSpeed,
      damage: PARADOX_ABILITY_BALANCING.convergenceDamage,
      lifetime: PARADOX_ABILITY_BALANCING.convergenceLifetime,
      radius: 0.25,
      colorHex: spec.reality === 'DIAGNOSTIC' ? 0x45e6ff : 0xd57dff,
      requiredReality: spec.reality,
    });
    if (ok) spawned += 1;
  }
  return spawned;
}
