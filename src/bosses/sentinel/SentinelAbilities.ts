import * as THREE from 'three';
import type { CombatSystem } from '../../combat/CombatSystem';
import type { EnemyProjectileManager } from '../../enemies/EnemyProjectileManager';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import { SENTINEL_ABILITY_BALANCING } from './SentinelConfig';

/**
 * Pooled Three.js + simulation-time expanding floor shockwave controller for SENTINEL.
 * Guarantees clear pre-activation warning, visual/hitbox alignment, single hit per
 * activation, Phase Dash immunity compatibility, and full cleanup on cancel/reset.
 */
export class SentinelShockwaveController {
  readonly group = new THREE.Group();

  private readonly ringGeo: THREE.RingGeometry;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly ringMesh: THREE.Mesh;

  private readonly warningGeo: THREE.RingGeometry;
  private readonly warningMat: THREE.MeshBasicMaterial;
  private readonly warningMesh: THREE.Mesh;

  private active = false;
  private warning = false;
  private currentRadius = SENTINEL_ABILITY_BALANCING.shockwaveStartRadius;
  private origin: Vec3Tuple = { x: 0, y: 0.08, z: -40.0 };
  private ownerId = 'sentinel';
  private hasHitPlayerThisWave = false;
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-sentinel-shockwave';

    this.ringGeo = new THREE.RingGeometry(0.75, 1.0, 48);
    this.ringGeo.rotateX(-Math.PI * 0.5);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ae6ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.visible = false;
    this.group.add(this.ringMesh);

    this.warningGeo = new THREE.RingGeometry(0.86, 1.0, 40);
    this.warningGeo.rotateX(-Math.PI * 0.5);
    this.warningMat = new THREE.MeshBasicMaterial({
      color: 0xffa726,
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

  get radius(): number {
    return this.currentRadius;
  }

  beginWarning(centerXZ: Vec3Tuple): void {
    if (this.disposed) return;
    this.warning = true;
    this.origin = { x: centerXZ.x, y: 0.08, z: centerXZ.z };
    this.warningMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.warningMesh.scale.setScalar(SENTINEL_ABILITY_BALANCING.shockwaveStartRadius * 1.4);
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
    this.currentRadius = SENTINEL_ABILITY_BALANCING.shockwaveStartRadius;

    this.ringMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.ringMesh.scale.setScalar(this.currentRadius);
    this.ringMat.opacity = 0.88;
    this.ringMesh.visible = true;
  }

  update(
    deltaSeconds: number,
    playerBodyPos: Vec3Tuple,
    combatSystem: CombatSystem,
  ): void {
    if (this.disposed || deltaSeconds <= 0) return;

    if (this.warning) {
      const pulse = 1.15 + Math.sin(performance.now() * 0.015) * 0.12;
      this.warningMesh.scale.setScalar(
        SENTINEL_ABILITY_BALANCING.shockwaveStartRadius * pulse,
      );
    }

    if (!this.active) return;

    this.currentRadius += SENTINEL_ABILITY_BALANCING.shockwaveExpandSpeed * deltaSeconds;
    const progress =
      this.currentRadius / SENTINEL_ABILITY_BALANCING.shockwaveMaxRadius;

    this.ringMesh.scale.setScalar(this.currentRadius);
    this.ringMat.opacity = Math.max(0.15, (1 - progress * 0.7) * 0.9);

    if (!this.hasHitPlayerThisWave) {
      const distXZ = Math.hypot(
        playerBodyPos.x - this.origin.x,
        playerBodyPos.z - this.origin.z,
      );
      const halfThick = SENTINEL_ABILITY_BALANCING.shockwaveRingHalfThickness;
      if (
        Math.abs(distXZ - this.currentRadius) <= halfThick &&
        playerBodyPos.y <= this.origin.y + SENTINEL_ABILITY_BALANCING.shockwaveMaxHitHeight
      ) {
        const res = combatSystem.damagePlayer(
          SENTINEL_ABILITY_BALANCING.shockwaveDamage,
          this.ownerId,
          'BOSS_HAZARD',
        );
        if (res.applied > 0 || res.blockedByImmunity) {
          this.hasHitPlayerThisWave = true;
        }
      }
    }

    if (this.currentRadius >= SENTINEL_ABILITY_BALANCING.shockwaveMaxRadius) {
      this.cancel();
    }
  }

  cancel(): void {
    this.active = false;
    this.warning = false;
    this.hasHitPlayerThisWave = false;
    this.ringMesh.visible = false;
    this.warningMesh.visible = false;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancel();
    this.group.clear();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.warningGeo.dispose();
    this.warningMat.dispose();
  }
}

/** Spawns SENTINEL's directional Energy Orb spreads into the boss projectile pool. */
export function fireSentinelEnergyOrbs(
  ownerId: string,
  origin: Vec3Tuple,
  target: Vec3Tuple,
  phaseIndex: number,
  projectiles: EnemyProjectileManager,
): number {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const baseYaw = Math.atan2(dx, dz);
  const xzDist = Math.max(0.5, Math.hypot(dx, dz));

  const angles =
    phaseIndex >= 3
      ? [-0.26, -0.12, 0, 0.12, 0.26]
      : phaseIndex === 2
        ? [-0.22, 0, 0.22]
        : [-0.12, 0.12];

  let spawnedCount = 0;
  for (const offset of angles) {
    const yaw = baseYaw + offset;
    const aimTarget: Vec3Tuple = {
      x: origin.x + Math.sin(yaw) * xzDist,
      y: origin.y + dy,
      z: origin.z + Math.cos(yaw) * xzDist,
    };
    const ok = projectiles.spawn({
      ownerId,
      origin,
      target: aimTarget,
      speed: SENTINEL_ABILITY_BALANCING.energyOrbSpeed,
      damage: SENTINEL_ABILITY_BALANCING.energyOrbDamage,
      lifetime: SENTINEL_ABILITY_BALANCING.energyOrbLifetime,
      radius: SENTINEL_ABILITY_BALANCING.energyOrbRadius,
      colorHex: phaseIndex >= 2 ? 0xffb338 : 0x4ae6ff,
    });
    if (ok) spawnedCount += 1;
  }
  return spawnedCount;
}
