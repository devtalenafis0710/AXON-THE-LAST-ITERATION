import * as THREE from 'three';
import type { CombatSystem } from '../../combat/CombatSystem';
import type { EnemyProjectileManager } from '../../enemies/EnemyProjectileManager';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { ArenaReconstructionController } from '../arena/ArenaReconstructionController';
import { MASON_ABILITY_BALANCING } from './MasonConfig';

/**
 * Bounded floor geometric energy wave for MASON's Geometric Energy Burst and
 * Reconstruction Field telegraphing. Shares no runtime allocations.
 */
export class MasonGeometricBurstController {
  readonly group = new THREE.Group();

  private readonly waveGeo: THREE.RingGeometry;
  private readonly waveMat: THREE.MeshBasicMaterial;
  private readonly waveMesh: THREE.Mesh;

  private readonly warningGeo: THREE.RingGeometry;
  private readonly warningMat: THREE.MeshBasicMaterial;
  private readonly warningMesh: THREE.Mesh;

  private active = false;
  private warning = false;
  private currentRadius = MASON_ABILITY_BALANCING.burstStartRadius;
  private origin: Vec3Tuple = { x: 0, y: 0.08, z: -78.0 };
  private ownerId = 'mason';
  private hasHitPlayerThisWave = false;
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-mason-geometric-burst';

    // 4-sided diamond ring matching MASON's architectural identity
    this.waveGeo = new THREE.RingGeometry(0.76, 1.0, 4);
    this.waveGeo.rotateX(-Math.PI * 0.5);
    this.waveMat = new THREE.MeshBasicMaterial({
      color: 0xffb338,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.waveMesh = new THREE.Mesh(this.waveGeo, this.waveMat);
    this.waveMesh.visible = false;
    this.group.add(this.waveMesh);

    this.warningGeo = new THREE.RingGeometry(0.84, 1.0, 4);
    this.warningGeo.rotateX(-Math.PI * 0.5);
    this.warningMat = new THREE.MeshBasicMaterial({
      color: 0x4ae6ff,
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

  beginWarning(centerXZ: Vec3Tuple): void {
    if (this.disposed) return;
    this.warning = true;
    this.origin = { x: centerXZ.x, y: 0.08, z: centerXZ.z };
    this.warningMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.warningMesh.scale.setScalar(MASON_ABILITY_BALANCING.burstStartRadius * 1.45);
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
    this.currentRadius = MASON_ABILITY_BALANCING.burstStartRadius;

    this.waveMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.waveMesh.scale.setScalar(this.currentRadius);
    this.waveMat.opacity = 0.88;
    this.waveMesh.visible = true;
  }

  update(
    deltaSeconds: number,
    playerBodyPos: Vec3Tuple,
    combatSystem: CombatSystem,
  ): void {
    if (this.disposed || deltaSeconds <= 0) return;

    if (this.warning) {
      this.warningMesh.rotation.y += deltaSeconds * 2.4;
    }

    if (!this.active) return;

    this.currentRadius += MASON_ABILITY_BALANCING.burstExpandSpeed * deltaSeconds;
    const progress = this.currentRadius / MASON_ABILITY_BALANCING.burstMaxRadius;

    this.waveMesh.scale.setScalar(this.currentRadius);
    this.waveMesh.rotation.y += deltaSeconds * 0.6;
    this.waveMat.opacity = Math.max(0.15, (1 - progress * 0.7) * 0.9);

    if (!this.hasHitPlayerThisWave) {
      const distXZ = Math.hypot(
        playerBodyPos.x - this.origin.x,
        playerBodyPos.z - this.origin.z,
      );
      if (Math.abs(distXZ - this.currentRadius) <= 0.72 && playerBodyPos.y <= 1.8) {
        const res = combatSystem.damagePlayer(
          MASON_ABILITY_BALANCING.burstDamage,
          this.ownerId,
          'BOSS_HAZARD',
        );
        if (res.applied > 0 || res.blockedByImmunity) {
          this.hasHitPlayerThisWave = true;
        }
      }
    }

    if (this.currentRadius >= MASON_ABILITY_BALANCING.burstMaxRadius) {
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

/** Relocates MASON's temporary cover pylon safely across safe presets without blocking anchors. */
export function executeMasonStructuralDisplacement(
  arenaController: ArenaReconstructionController,
  cycleIndex: number,
): boolean {
  const presets = ['south', 'center', 'north'] as const;
  const presetKey = presets[cycleIndex % presets.length]!;
  const def = arenaController.registry.getStructure('mason-dynamic-cover');
  const pos = def?.presets[presetKey];
  if (!def || !pos) return false;

  const res = arenaController.requestTranslate({
    structureId: 'mason-dynamic-cover',
    targetPresetKey: presetKey,
    targetPosition: pos,
    durationSeconds: def.defaultDurationSeconds,
    temporary: true,
  });
  return res.accepted;
}

/** Fires aimed geometric plasma projectiles during MASON's energy burst. */
export function fireMasonGeometricBolts(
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

  const offsets =
    phaseIndex >= 3
      ? [-0.32, -0.16, 0, 0.16, 0.32]
      : phaseIndex === 2
        ? [-0.22, 0, 0.22]
        : [-0.14, 0.14];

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
      speed: MASON_ABILITY_BALANCING.energyOrbSpeed,
      damage: MASON_ABILITY_BALANCING.energyOrbDamage,
      lifetime: MASON_ABILITY_BALANCING.energyOrbLifetime,
      radius: MASON_ABILITY_BALANCING.energyOrbRadius,
      colorHex: 0xffb338,
    });
    if (ok) spawned += 1;
  }
  return spawned;
}
