import * as THREE from 'three';
import type { DamageOutcome } from '../combat/CombatTypes';
import type { EffectsQualityLevel, GraphicsSettingsSnapshot } from '../ui/UITypes';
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
  baseScale: number;
}

interface PooledShard {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  readonly velocity: THREE.Vector3;
  active: boolean;
  age: number;
  duration: number;
}

interface PooledRing {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  maxScale: number;
}

export interface CombatEffectsPoolStats {
  readonly activeBeams: number;
  readonly activeBursts: number;
  readonly activeShards: number;
  readonly activeRings: number;
  readonly maxBeams: number;
  readonly maxBursts: number;
  readonly maxShards: number;
  readonly maxRings: number;
  readonly particleDensity: number;
  readonly effectsQuality: EffectsQualityLevel;
  readonly reducedFlash: boolean;
}

const BEAM_POOL_SIZE = 4;
const BURST_POOL_SIZE = 8;
const SHARD_POOL_SIZE = 14;
const RING_POOL_SIZE = 6;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Bounded 32-mesh pooled Three.js VFX manager for crisp, localized Energy Pulse
 * traces, impact sparks, compact shockwave rings, and composite debris shards.
 * Restrained opacity and tight spatial radii keep combat readable without neon glare.
 */
export class CombatEffectsManager {
  readonly group = new THREE.Group();

  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly burstGeo: THREE.SphereGeometry;
  private readonly shardGeo: THREE.BoxGeometry;
  private readonly ringGeo: THREE.RingGeometry;

  private readonly beams: PooledBeam[] = [];
  private readonly bursts: PooledBurst[] = [];
  private readonly shards: PooledShard[] = [];
  private readonly rings: PooledRing[] = [];

  private readonly startVec = new THREE.Vector3();
  private readonly endVec = new THREE.Vector3();
  private readonly dirVec = new THREE.Vector3();
  private readonly midVec = new THREE.Vector3();
  private particleDensity = 1.0;
  private effectsQuality: EffectsQualityLevel = 'HIGH';
  private reducedFlash = false;
  private hasActiveEffects = false;
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-combat-vfx';

    this.beamGeo = new THREE.CylinderGeometry(0.011, 0.018, 1, 8, 1, true);
    this.burstGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.shardGeo = new THREE.BoxGeometry(0.095, 0.095, 0.095);
    this.ringGeo = new THREE.RingGeometry(0.16, 0.22, 20);

    for (let i = 0; i < BEAM_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc2effc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.beamGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.beams.push({ mesh, material: mat, active: false, age: 0, duration: 0.11 });
    }

    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc2effc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.bursts.push({
        mesh,
        material: mat,
        active: false,
        age: 0,
        duration: 0.18,
        baseScale: 1.0,
      });
    }

    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9aa8b8,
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
        duration: 0.56,
      });
    }

    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9edff2,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push({
        mesh,
        material: mat,
        active: false,
        age: 0,
        duration: 0.24,
        maxScale: 1.75,
      });
    }
  }

  /** Apply validated graphics quality settings (particle density and secondary VFX detail). */
  applyGraphicsSettings(settings: GraphicsSettingsSnapshot): void {
    this.particleDensity = Math.max(0.25, Math.min(1.25, settings.particleDensity));
    this.effectsQuality = settings.effectsQuality;
  }

  /** Attenuate peak flash opacity under Reduced Screen Flash accessibility mode. */
  setReducedScreenFlash(reduced: boolean): void {
    this.reducedFlash = reduced;
  }

  getPoolStats(): CombatEffectsPoolStats {
    return {
      activeBeams: this.beams.filter((b) => b.active).length,
      activeBursts: this.bursts.filter((b) => b.active).length,
      activeShards: this.shards.filter((s) => s.active).length,
      activeRings: this.rings.filter((r) => r.active).length,
      maxBeams: BEAM_POOL_SIZE,
      maxBursts: BURST_POOL_SIZE,
      maxShards: SHARD_POOL_SIZE,
      maxRings: RING_POOL_SIZE,
      particleDensity: this.particleDensity,
      effectsQuality: this.effectsQuality,
      reducedFlash: this.reducedFlash,
    };
  }

  /** Spawn a crisp pooled Energy Pulse beam from the RENDERER emitter to `impactPoint`. */
  spawnPulseTrace(
    cameraOrigin: Vec3Tuple,
    yaw: number,
    pitch: number,
    impactPoint: Vec3Tuple,
  ): void {
    if (this.disposed) return;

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
    beam.material.opacity = this.reducedFlash ? 0.44 : 0.78;
    beam.active = true;
    beam.age = 0;
    this.hasActiveEffects = true;
  }

  /** Spawn a localized impact burst and compact shock ring colored by DamageOutcome. */
  spawnImpact(point: Vec3Tuple, outcome: DamageOutcome | 'MISS'): void {
    if (this.disposed) return;

    const burst = this.acquireSlot(this.bursts);
    const baseScale = outcome === 'WEAK_POINT_HIT' ? 1.35 : 0.85;
    burst.baseScale = baseScale;
    burst.mesh.position.set(point.x, point.y, point.z);
    burst.mesh.scale.setScalar(baseScale);
    burst.mesh.visible = true;

    let colorHex = 0xa8e6f7;
    if (outcome === 'SHIELD_BLOCKED') {
      colorHex = 0xe5a23e;
    } else if (outcome === 'REALITY_BLOCKED') {
      colorHex = 0xa88ee6;
    } else if (outcome === 'WEAK_POINT_HIT') {
      colorHex = 0xf5d678;
    }
    burst.material.color.setHex(colorHex);
    burst.material.opacity = this.reducedFlash ? 0.45 : 0.8;
    burst.active = true;
    burst.age = 0;
    this.hasActiveEffects = true;

    if (this.effectsQuality !== 'LOW' && outcome !== 'MISS') {
      this.spawnPulseRing(point, colorHex, outcome === 'WEAK_POINT_HIT' ? 1.8 : 1.3);
    }
  }

  /** Spawn a compact localized shockwave ring for anchors, shields, or weak-point crits. */
  spawnPulseRing(center: Vec3Tuple, colorHex = 0x8ad6eb, maxScale = 1.75): void {
    if (this.disposed || this.effectsQuality === 'LOW') return;
    const clampedScale = Math.min(2.1, Math.max(0.9, maxScale * 0.55));
    const ring = this.acquireSlot(this.rings);
    ring.mesh.position.set(center.x, center.y, center.z);
    ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.scale.setScalar(0.35);
    ring.mesh.visible = true;
    ring.material.color.setHex(colorHex);
    ring.material.opacity = this.reducedFlash ? 0.32 : 0.62;
    ring.maxScale = clampedScale;
    ring.active = true;
    ring.age = 0;
    this.hasActiveEffects = true;
  }

  /** Spawn grounded metallic/ceramic debris shards when a target is neutralized. */
  spawnTargetFragmentation(center: Vec3Tuple): void {
    if (this.disposed) return;

    const directions = [
      [1.8, 2.2, 0.8],
      [-1.7, 2.0, -0.9],
      [0.9, 2.5, -1.6],
      [-1.1, 1.8, 1.5],
      [1.4, 1.2, -1.3],
      [-1.4, 1.4, 0.5],
      [0.4, 2.7, 1.7],
      [-0.6, 2.3, -1.8],
    ] as const;

    const maxCount = Math.max(2, Math.round(directions.length * this.particleDensity));
    for (let i = 0; i < maxCount; i++) {
      const tuple = directions[i]!;
      const shard = this.acquireSlot(this.shards);
      shard.mesh.position.set(center.x, center.y + 0.2, center.z);
      shard.mesh.rotation.set(i * 0.5, i * 0.7, 0);
      shard.mesh.scale.setScalar(1.0);
      shard.mesh.visible = true;
      shard.material.color.setHex(i % 2 === 0 ? 0xb4c0cc : 0xd99e42);
      shard.material.opacity = this.reducedFlash ? 0.55 : 0.85;
      shard.velocity.set(tuple[0], tuple[1], tuple[2]);
      shard.active = true;
      shard.age = 0;
      this.hasActiveEffects = true;
    }

    if (this.effectsQuality !== 'LOW') {
      this.spawnPulseRing(center, 0xa8e0f0, 2.1);
    }
  }

  update(deltaSeconds: number): void {
    if (this.disposed || deltaSeconds <= 0 || !this.hasActiveEffects) return;
    const dt = Math.min(0.05, deltaSeconds);
    const flashMult = this.reducedFlash ? 0.55 : 1.0;
    let anyActive = false;

    for (const beam of this.beams) {
      if (!beam.active) continue;
      beam.age += dt;
      const t = Math.min(1, beam.age / beam.duration);
      beam.material.opacity = (1 - t) * 0.78 * flashMult;
      beam.mesh.scale.x = 1 - t * 0.45;
      beam.mesh.scale.z = 1 - t * 0.45;
      if (t >= 1) {
        beam.active = false;
        beam.mesh.visible = false;
      } else {
        anyActive = true;
      }
    }

    for (const burst of this.bursts) {
      if (!burst.active) continue;
      burst.age += dt;
      const t = Math.min(1, burst.age / burst.duration);
      burst.material.opacity = (1 - t) * 0.8 * flashMult;
      const s = burst.baseScale * (0.75 + t * 1.1);
      burst.mesh.scale.setScalar(s);
      if (t >= 1) {
        burst.active = false;
        burst.mesh.visible = false;
      } else {
        anyActive = true;
      }
    }

    for (const shard of this.shards) {
      if (!shard.active) continue;
      shard.age += dt;
      const t = Math.min(1, shard.age / shard.duration);
      shard.velocity.y -= 10.5 * dt;
      shard.mesh.position.addScaledVector(shard.velocity, dt);
      shard.mesh.rotation.x += 4.2 * dt;
      shard.mesh.rotation.y += 3.6 * dt;
      shard.material.opacity = (1 - t) * 0.85 * flashMult;
      shard.mesh.scale.setScalar(1 - t * 0.7);
      if (t >= 1) {
        shard.active = false;
        shard.mesh.visible = false;
      } else {
        anyActive = true;
      }
    }

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.age += dt;
      const t = Math.min(1, ring.age / ring.duration);
      ring.material.opacity = (1 - t) * 0.62 * flashMult;
      const s = 0.35 + t * ring.maxScale;
      ring.mesh.scale.setScalar(s);
      if (t >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
      } else {
        anyActive = true;
      }
    }

    this.hasActiveEffects = anyActive;
  }

  reset(): void {
    this.hasActiveEffects = false;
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
    for (const ring of this.rings) {
      ring.active = false;
      ring.mesh.visible = false;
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
    this.ringGeo.dispose();
    for (const b of this.beams) b.material.dispose();
    for (const b of this.bursts) b.material.dispose();
    for (const s of this.shards) s.material.dispose();
    for (const r of this.rings) r.material.dispose();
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
