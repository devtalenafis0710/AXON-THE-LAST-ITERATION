import * as THREE from 'three';
import type { CombatSystem } from '../combat/CombatSystem';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { DEFAULT_ENEMY_PERFORMANCE_CONFIG } from './EnemyConfig';

export interface EnemyProjectilePhysicsDriver {
  castWorldRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
  getPlayerPosition(): Vec3Tuple;
  getActiveCapsuleHalfHeight?(): number;
  readonly config: {
    readonly capsuleRadius: number;
    readonly capsuleHalfHeight: number;
  };
}

export interface SpawnProjectileRequest {
  readonly ownerId: string;
  readonly origin: Vec3Tuple;
  readonly target: Vec3Tuple;
  readonly speed: number;
  readonly damage: number;
  readonly lifetime: number;
  readonly radius: number;
  readonly colorHex?: number;
  readonly requiredReality?: RealityMode | 'BOTH';
}

interface PooledProjectile {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  active: boolean;
  ownerId: string;
  damage: number;
  remainingLifetime: number;
  radius: number;
  requiredReality: RealityMode | 'BOTH';
  posX: number;
  posY: number;
  posZ: number;
  velX: number;
  velY: number;
  velZ: number;
  hasImpacted: boolean;
}

function segmentToPointSqDistance(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  px: number,
  py: number,
  pz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 1e-8) {
    const dx = px - ax;
    const dy = py - ay;
    const dz = pz - az;
    return dx * dx + dy * dy + dz * dz;
  }
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / abLenSq),
  );
  const cx = ax + abx * t - px;
  const cy = ay + aby * t - py;
  const cz = az + abz * t - pz;
  return cx * cx + cy * cy + cz * cz;
}

/**
 * Bounded, pooled projectile system decoupled from damage calculation.
 * Checks Rapier reality-aware barriers and NK-07's capsule cleanly with zero
 * runtime mesh allocations and guaranteed cleanup on impact, expiry, or reset.
 */
export class EnemyProjectileManager {
  readonly group = new THREE.Group();

  private readonly pool: PooledProjectile[] = [];
  private readonly sharedGeo: THREE.SphereGeometry;
  private readonly tmpOrigin = { x: 0, y: 0, z: 0 };
  private readonly tmpDir = { x: 0, y: 0, z: 0 };
  private disposed = false;

  constructor(maxProjectiles = DEFAULT_ENEMY_PERFORMANCE_CONFIG.maxActiveProjectiles) {
    this.group.name = 'aetherion-enemy-projectiles';
    this.sharedGeo = new THREE.SphereGeometry(1, 10, 8);

    for (let i = 0; i < maxProjectiles; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xff6b4a,
        transparent: true,
        opacity: 1.0,
      });
      const mesh = new THREE.Mesh(this.sharedGeo, material);
      mesh.visible = false;
      this.group.add(mesh);

      this.pool.push({
        mesh,
        material,
        active: false,
        ownerId: '',
        damage: 0,
        remainingLifetime: 0,
        radius: 0.14,
        requiredReality: 'BOTH',
        posX: 0,
        posY: 0,
        posZ: 0,
        velX: 0,
        velY: 0,
        velZ: 0,
        hasImpacted: false,
      });
    }
  }

  get activeCount(): number {
    let count = 0;
    for (const p of this.pool) {
      if (p.active) count += 1;
    }
    return count;
  }

  spawn(request: SpawnProjectileRequest): boolean {
    if (this.disposed) return false;
    const slot = this.acquireSlot();
    if (!slot) return false;

    const dx = request.target.x - request.origin.x;
    const dy = request.target.y - request.origin.y;
    const dz = request.target.z - request.origin.z;
    const len = Math.max(1e-4, Math.hypot(dx, dy, dz));

    slot.active = true;
    slot.hasImpacted = false;
    slot.ownerId = request.ownerId;
    slot.damage = request.damage;
    slot.remainingLifetime = request.lifetime;
    slot.radius = request.radius;
    slot.requiredReality = request.requiredReality ?? 'BOTH';

    slot.posX = request.origin.x;
    slot.posY = request.origin.y;
    slot.posZ = request.origin.z;

    slot.velX = (dx / len) * request.speed;
    slot.velY = (dy / len) * request.speed;
    slot.velZ = (dz / len) * request.speed;

    slot.material.color.setHex(request.colorHex ?? 0xff6b4a);
    slot.mesh.position.set(slot.posX, slot.posY, slot.posZ);
    slot.mesh.scale.setScalar(request.radius);
    slot.mesh.visible = true;
    return true;
  }

  update(
    deltaSeconds: number,
    physics: EnemyProjectilePhysicsDriver,
    combatSystem: CombatSystem,
    realityMode: RealityMode,
  ): void {
    if (this.disposed || deltaSeconds <= 0) return;

    const dt = Math.min(0.05, deltaSeconds);
    const playerPos = physics.getPlayerPosition();
    const hitRadius = physics.config.capsuleRadius;
    const activeHalfHeight =
      physics.getActiveCapsuleHalfHeight?.() ?? physics.config.capsuleHalfHeight;
    const minY = playerPos.y - activeHalfHeight - hitRadius;
    const maxY = playerPos.y + activeHalfHeight + hitRadius;

    for (const p of this.pool) {
      if (!p.active || p.hasImpacted) continue;

      p.remainingLifetime -= dt;
      if (p.remainingLifetime <= 0) {
        this.deactivate(p);
        continue;
      }

      const nextX = p.posX + p.velX * dt;
      const nextY = p.posY + p.velY * dt;
      const nextZ = p.posZ + p.velZ * dt;

      const stepDx = nextX - p.posX;
      const stepDy = nextY - p.posY;
      const stepDz = nextZ - p.posZ;
      const stepLen = Math.hypot(stepDx, stepDy, stepDz);

      let endX = nextX;
      let endY = nextY;
      let endZ = nextZ;
      let hitWall = false;

      if (stepLen > 1e-5) {
        this.tmpOrigin.x = p.posX;
        this.tmpOrigin.y = p.posY;
        this.tmpOrigin.z = p.posZ;
        this.tmpDir.x = stepDx / stepLen;
        this.tmpDir.y = stepDy / stepLen;
        this.tmpDir.z = stepDz / stepLen;

        const wallHit = physics.castWorldRay(
          this.tmpOrigin,
          this.tmpDir,
          stepLen + p.radius,
          realityMode,
        );
        if (wallHit !== null) {
          hitWall = true;
          endX = wallHit.hitPoint.x;
          endY = wallHit.hitPoint.y;
          endZ = wallHit.hitPoint.z;
        }
      }

      // Check segment against NK-07 vertical capsule core
      const clampedPlayerY = Math.max(
        minY + hitRadius,
        Math.min(maxY - hitRadius, (p.posY + endY) * 0.5),
      );
      const distSq = segmentToPointSqDistance(
        p.posX,
        p.posY,
        p.posZ,
        endX,
        endY,
        endZ,
        playerPos.x,
        clampedPlayerY,
        playerPos.z,
      );
      const combinedRadius = hitRadius + p.radius;
      const realityMatches = p.requiredReality === 'BOTH' || p.requiredReality === realityMode;
      p.material.opacity = realityMatches ? 1.0 : 0.25;

      if (realityMatches && distSq <= combinedRadius * combinedRadius) {
        p.hasImpacted = true;
        combatSystem.damagePlayer(p.damage, p.ownerId, 'ENEMY_ATTACK');
        this.deactivate(p);
        continue;
      }

      if (hitWall) {
        p.hasImpacted = true;
        this.deactivate(p);
        continue;
      }

      p.posX = endX;
      p.posY = endY;
      p.posZ = endZ;
      p.mesh.position.set(endX, endY, endZ);
    }
  }

  clearAll(): void {
    for (const p of this.pool) {
      this.deactivate(p);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearAll();
    this.group.clear();
    this.sharedGeo.dispose();
    for (const p of this.pool) {
      p.material.dispose();
    }
  }

  private acquireSlot(): PooledProjectile | null {
    let oldestActive: PooledProjectile | null = null;
    for (const p of this.pool) {
      if (!p.active) return p;
      if (!oldestActive || p.remainingLifetime < oldestActive.remainingLifetime) {
        oldestActive = p;
      }
    }
    return oldestActive;
  }

  private deactivate(p: PooledProjectile): void {
    p.active = false;
    p.hasImpacted = true;
    p.mesh.visible = false;
  }
}
