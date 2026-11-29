import * as THREE from 'three';
import type { DamageOutcome } from '../combat/CombatTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

interface PooledBeam {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
}

interface PooledBurst {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
}

interface PooledShard {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  readonly velocity: THREE.Vector3;
  active: boolean;
  age: number;
  duration: number;
}

const BEAM_POOL_SIZE = 4;
const BURST_POOL_SIZE = 10;
const SHARD_POOL_SIZE = 18;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Bounded, pooled Three.js VFX manager for Energy Pulse traces, impact bursts,
 * shield/weak-point feedback, and training-target digital fragmentation.
 * Avoids unbounded object creation and per-shot memory growth.
 */
export class CombatEffectsManager {
  readonly group = new THREE.Group();

  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly burstGeo: THREE.SphereGeometry;
  private readonly shardGeo: THREE.BoxGeometry;

  private readonly beams: PooledBeam[] = [];
  private readonly bursts: PooledBurst[] = [];
  private readonly shards: PooledShard[] = [];

  private readonly startVec = new THREE.Vector3();
  private readonly endVec = new THREE.Vector3();
  private readonly dirVec = new THREE.Vector3();
  private readonly midVec = new THREE.Vector3();
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-combat-vfx';

    this.beamGeo = new THREE.CylinderGeometry(0.018, 0.026, 1, 6, 1, true);
    this.burstGeo = new THREE.SphereGeometry(0.18, 10, 8);
    this.shardGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);

    for (let i = 0; i < BEAM_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x62ecff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.beamGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.beams.push({ mesh, material: mat, active: false, age: 0, duration: 0.13 });
    }

    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x62ecff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.bursts.push({ mesh, material: mat, active: false, age: 0, duration: 0.22 });
    }

    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x55e2ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.shards.push({
        mesh,
        material: mat,
        velocity: new THREE.Vector3(),
        active: false,
        age: 0,
        duration: 0.65,
      });
    }
  }

  /** Spawn a pooled Energy Pulse trace from approximate lower-right emitter origin to `impactPoint`. */
  spawnPulseTrace(
    cameraOrigin: Vec3Tuple,
    yaw: number,
    pitch: number,
    impactPoint: Vec3Tuple,
  ): void {
    if (this.disposed) return;

    // Offset start point slightly right and below eye center to match RENDERER barrel visually
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const forwardX = -sinYaw * cosPitch;
    const forwardY = Math.sin(pitch);
    const forwardZ = -cosYaw * cosPitch;

    this.startVec.set(
      cameraOrigin.x + cosYaw * 0.24 + forwardX * 0.42,
      cameraOrigin.y - 0.18 + forwardY * 0.42,
      cameraOrigin.z - sinYaw * 0.24 + forwardZ * 0.42,
    );
    this.endVec.set(impactPoint.x, impactPoint.y, impactPoint.z);

    const distance = this.startVec.distanceTo(this.endVec);
    if (distance < 0.05) return;

    const beam = this.acquireSlot(this.beams);
    this.midVec.addVectors(this.startVec, this.endVec).multiplyScalar(0.5);
    this.dirVec.subVectors(this.endVec, this.startVec).normalize();

    beam.mesh.position.copy(this.midVec);
    beam.mesh.quaternion.setFromUnitVectors(UP_AXIS, this.dirVec);
    beam.mesh.scale.set(1, distance, 1);
    beam.mesh.visible = true;
    beam.material.opacity = 0.92;
    beam.active = true;
    beam.age = 0;
  }

  /** Spawn a pooled impact burst colored by DamageOutcome (cyan / amber / gold-crit). */
  spawnImpact(point: Vec3Tuple, outcome: DamageOutcome | 'MISS'): void {
    if (this.disposed) return;

    const burst = this.acquireSlot(this.bursts);
    burst.mesh.position.set(point.x, point.y, point.z);
    burst.mesh.scale.setScalar(outcome === 'WEAK_POINT_HIT' ? 1.7 : 1.0);
    burst.mesh.visible = true;

    if (outcome === 'SHIELD_BLOCKED' || outcome === 'REALITY_BLOCKED') {
      burst.material.color.setHex(0xffa726);
    } else if (outcome === 'WEAK_POINT_HIT') {
      burst.material.color.setHex(0xffe066);
    } else {
      burst.material.color.setHex(0x5aeaff);
    }

    burst.material.opacity = 0.95;
    burst.active = true;
    burst.age = 0;
  }

  /** Spawn digital fragmentation shards when a training target is neutralized. */
  spawnTargetFragmentation(center: Vec3Tuple): void {
    if (this.disposed) return;

    const directions = [
      [1.8, 2.2, 0.8],
      [-1.7, 2.0, -0.9],
      [0.9, 2.5, -1.6],
      [-1.1, 1.8, 1.5],
      [1.4, 1.2, -1.3],
      [-1.4, 1.4, 0.5],
    ] as const;

    for (let i = 0; i < directions.length; i++) {
      const tuple = directions[i]!;
      const shard = this.acquireSlot(this.shards);
      shard.mesh.position.set(center.x, center.y + 0.2, center.z);
      shard.mesh.rotation.set(i * 0.5, i * 0.7, 0);
      shard.mesh.scale.setScalar(1.0);
      shard.mesh.visible = true;
      shard.material.color.setHex(i % 2 === 0 ? 0x5aeaff : 0xffb020);
      shard.material.opacity = 0.95;
      shard.velocity.set(tuple[0], tuple[1], tuple[2]);
      shard.active = true;
      shard.age = 0;
    }
  }

  update(deltaSeconds: number): void {
    if (this.disposed || deltaSeconds <= 0) return;
    const dt = Math.min(0.05, deltaSeconds);

    for (const beam of this.beams) {
      if (!beam.active) continue;
      beam.age += dt;
      const t = Math.min(1, beam.age / beam.duration);
      beam.material.opacity = (1 - t) * 0.9;
      beam.mesh.scale.x = 1 - t * 0.5;
      beam.mesh.scale.z = 1 - t * 0.5;
      if (t >= 1) {
        beam.active = false;
        beam.mesh.visible = false;
      }
    }

    for (const burst of this.bursts) {
      if (!burst.active) continue;
      burst.age += dt;
      const t = Math.min(1, burst.age / burst.duration);
      burst.material.opacity = (1 - t) * 0.92;
      const s = 0.8 + t * 1.4;
      burst.mesh.scale.setScalar(s);
      if (t >= 1) {
        burst.active = false;
        burst.mesh.visible = false;
      }
    }

    for (const shard of this.shards) {
      if (!shard.active) continue;
      shard.age += dt;
      const t = Math.min(1, shard.age / shard.duration);
      shard.velocity.y -= 9.5 * dt;
      shard.mesh.position.addScaledVector(shard.velocity, dt);
      shard.mesh.rotation.x += 5.0 * dt;
      shard.mesh.rotation.y += 4.2 * dt;
      shard.material.opacity = 1 - t;
      shard.mesh.scale.setScalar(1 - t * 0.75);
      if (t >= 1) {
        shard.active = false;
        shard.mesh.visible = false;
      }
    }
  }

  reset(): void {
    for (const beam of this.beams) {
      beam.active = false;
      beam.mesh.visible = false;
    }
    for (const burst of this.bursts) {
      burst.active = false;
      burst.mesh.visible = false;
    }
    for (const shard of this.shards) {
      shard.active = false;
      shard.mesh.visible = false;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.reset();
    this.group.clear();
    this.beamGeo.dispose();
    this.burstGeo.dispose();
    this.shardGeo.dispose();
    for (const b of this.beams) b.material.dispose();
    for (const b of this.bursts) b.material.dispose();
    for (const s of this.shards) s.material.dispose();
  }

  private acquireSlot<T extends { active: boolean; age: number }>(pool: T[]): T {
    let oldest = pool[0]!;
    for (const item of pool) {
      if (!item.active) return item;
      if (item.age > oldest.age) oldest = item;
    }
    return oldest;
  }
}
