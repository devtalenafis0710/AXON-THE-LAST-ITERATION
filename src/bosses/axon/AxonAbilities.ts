import * as THREE from 'three';
import type { CombatSystem } from '../../combat/CombatSystem';
import type { EnemyProjectileManager } from '../../enemies/EnemyProjectileManager';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { FloorWaveAbilityDriver } from '../BossEntity';
import type { ArenaReconstructionController } from '../arena/ArenaReconstructionController';
import type { ParadoxEchoState } from '../paradox/ParadoxEchoManager';
import { AXON_ABILITY_BALANCING } from './AxonConfig';

/**
 * Bounded floor Spatial Shockwave hazard for AXON across all 4 phases.
 * Displays an explicit polygonal warning ring before launching an expanding
 * simulation pulse that respects Phase Dash immunity.
 */
export class AxonShockwaveController implements FloorWaveAbilityDriver {
  readonly group = new THREE.Group();

  private readonly waveGeo: THREE.RingGeometry;
  private readonly waveMat: THREE.MeshBasicMaterial;
  private readonly waveMesh: THREE.Mesh;

  private readonly warningGeo: THREE.RingGeometry;
  private readonly warningMat: THREE.MeshBasicMaterial;
  private readonly warningMesh: THREE.Mesh;

  private active = false;
  private warning = false;
  private currentRadius = AXON_ABILITY_BALANCING.shockwaveStartRadius;
  private origin: Vec3Tuple = { x: 0, y: 0.08, z: -161.0 };
  private ownerId = 'axon';
  private hasHitPlayerThisWave = false;
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-axon-shockwave';

    // Octagonal Core chamber simulation wave geometry
    this.waveGeo = new THREE.RingGeometry(0.76, 1.0, 8);
    this.waveGeo.rotateX(-Math.PI * 0.5);
    this.waveMat = new THREE.MeshBasicMaterial({
      color: 0x7beeff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.waveMesh = new THREE.Mesh(this.waveGeo, this.waveMat);
    this.waveMesh.visible = false;
    this.group.add(this.waveMesh);

    this.warningGeo = new THREE.RingGeometry(0.84, 1.0, 8);
    this.warningGeo.rotateX(-Math.PI * 0.5);
    this.warningMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.warningMesh = new THREE.Mesh(this.warningGeo, this.warningMat);
    this.warningMesh.visible = false;
    this.group.add(this.warningMesh);
  }

  setPhaseTint(phaseIndex: number): void {
    const hex =
      phaseIndex === 4
        ? 0xd6f7ff
        : phaseIndex === 3
          ? 0xb455ff
          : phaseIndex === 2
            ? 0xffb338
            : 0x5be8ff;
    this.waveMat.color.setHex(hex);
  }

  beginWarning(centerXZ: Vec3Tuple): void {
    if (this.disposed) return;
    this.warning = true;
    this.origin = { x: centerXZ.x, y: 0.08, z: centerXZ.z };
    this.warningMesh.position.set(this.origin.x, 0.08, this.origin.z);
    this.warningMesh.scale.setScalar(AXON_ABILITY_BALANCING.shockwaveStartRadius * 1.45);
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
    this.currentRadius = AXON_ABILITY_BALANCING.shockwaveStartRadius;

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
      this.warningMesh.rotation.y += deltaSeconds * 2.0;
    }

    if (!this.active) return;

    this.currentRadius += AXON_ABILITY_BALANCING.shockwaveExpandSpeed * deltaSeconds;
    const progress = this.currentRadius / AXON_ABILITY_BALANCING.shockwaveMaxRadius;

    this.waveMesh.scale.setScalar(this.currentRadius);
    this.waveMesh.rotation.y += deltaSeconds * 0.5;
    this.waveMat.opacity = Math.max(0.15, (1 - progress * 0.7) * 0.9);

    if (!this.hasHitPlayerThisWave) {
      const distXZ = Math.hypot(
        playerBodyPos.x - this.origin.x,
        playerBodyPos.z - this.origin.z,
      );
      if (Math.abs(distXZ - this.currentRadius) <= 0.74 && playerBodyPos.y <= 1.8) {
        const res = combatSystem.damagePlayer(
          AXON_ABILITY_BALANCING.shockwaveDamage,
          this.ownerId,
          'BOSS_HAZARD',
        );
        if (res.applied > 0 || res.blockedByImmunity) {
          this.hasHitPlayerThisWave = true;
        }
      }
    }

    if (this.currentRadius >= AXON_ABILITY_BALANCING.shockwaveMaxRadius) {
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

export function fireAxonCentralPulse(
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
    phaseIndex >= 4
      ? [-0.32, -0.16, 0, 0.16, 0.32]
      : phaseIndex >= 2
        ? [-0.22, 0, 0.22]
        : [-0.14, 0.14];

  const colorHex =
    phaseIndex === 4
      ? 0xd6f8ff
      : phaseIndex === 3
        ? 0xb455ff
        : phaseIndex === 2
          ? 0xffb338
          : 0x5be8ff;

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
      speed: AXON_ABILITY_BALANCING.centralPulseSpeed,
      damage: AXON_ABILITY_BALANCING.centralPulseDamage,
      lifetime: AXON_ABILITY_BALANCING.centralPulseLifetime,
      radius: AXON_ABILITY_BALANCING.centralPulseRadius,
      colorHex,
      requiredReality: 'BOTH',
    });
    if (ok) spawned += 1;
  }
  return spawned;
}

export function executeAxonArchitecturalReconstruction(
  arenaController: ArenaReconstructionController,
  cycleIndex: number,
): boolean {
  const presets = ['west', 'east', 'center'] as const;
  const presetKey = presets[cycleIndex % presets.length]!;
  const def = arenaController.registry.getStructure('axon-dynamic-bastion');
  const pos = def?.presets[presetKey];
  if (!def || !pos) return false;

  const res = arenaController.requestTranslate({
    structureId: 'axon-dynamic-bastion',
    targetPresetKey: presetKey,
    targetPosition: pos,
    durationSeconds: def.defaultDurationSeconds,
    temporary: true,
  });
  return res.accepted;
}

export function fireAxonEchoSupportVolley(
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
      speed: 12.8,
      damage: 12,
      lifetime: 4.0,
      radius: 0.2,
      colorHex: echo.reality === 'DIAGNOSTIC' ? 0x45e6ff : 0xb455ff,
      requiredReality: echo.reality,
    });
    if (ok) spawned += 1;
  }
  return spawned;
}

export function fireAxonCoreResonanceVolley(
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
  const channels: Array<{ off: number; color: number; reality: RealityMode | 'BOTH' }> = [
    { off: -0.28, color: 0x45e6ff, reality: 'BOTH' },
    { off: 0, color: 0xffb338, reality: 'BOTH' },
    { off: 0.28, color: 0xb455ff, reality: 'BOTH' },
  ];

  let spawned = 0;
  for (const ch of channels) {
    const yaw = baseYaw + ch.off;
    const ok = projectiles.spawn({
      ownerId,
      origin,
      target: {
        x: origin.x + Math.sin(yaw) * xzDist,
        y: origin.y + dy,
        z: origin.z + Math.cos(yaw) * xzDist,
      },
      speed: AXON_ABILITY_BALANCING.centralPulseSpeed,
      damage: AXON_ABILITY_BALANCING.resonancePulseDamage,
      lifetime: AXON_ABILITY_BALANCING.centralPulseLifetime,
      radius: 0.26,
      colorHex: ch.color,
      requiredReality: ch.reality,
    });
    if (ok) spawned += 1;
  }
  return spawned;
}
